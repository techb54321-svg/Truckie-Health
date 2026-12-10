/**
 * The map on the Stops screen.
 *
 * It is drawn with MapLibre, an open-source map engine, from the map files that ship with
 * the app (public/map): the coast, state borders, highways, towns and stops. Nothing is
 * fetched from anywhere else, so it works with no signal and no one can see where the
 * driver is looking.
 *
 * The one exception is "street detail", which is off until the driver switches it on.
 * Then, when zoomed in close, street pictures are fetched from the map service named in
 * app.settings.ts (links.streetTiles).
 *
 * This file is loaded only when the Stops screen opens, so the rest of the app stays light.
 */
import 'maplibre-gl/dist/maplibre-gl.css'
import type { FeatureCollection } from 'geojson'
import { Map as MapEngine, Marker, setWorkerUrl, type ExpressionSpecification, type GeoJSONSource, type LayerSpecification, type StyleSpecification } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { Minus, Plus } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { appSettings } from '../../../app.settings.ts'
import { unpackLine, type LonLat } from '../../domain/geo.ts'
import type { BaseMapFile, Stop, StopKind } from '../../domain/map-files.ts'
import type { Theme } from '../../lib/prefs.ts'
import { MAX_ZOOM, STREET_ZOOM } from './map-settings.ts'

// The engine does its heavy work in a helper file. This tells it where that file is.
setWorkerUrl(workerUrl)

type MapStyle = StyleSpecification
type MapLayer = LayerSpecification

export interface MapMove {
  at: LonLat
  zoom: number
  /** Changes each time, so asking for the same place twice still moves the map. */
  key: number
}

export interface MapViewProps {
  base: BaseMapFile
  /** The stops to show (after the driver's filters). */
  stops: readonly Stop[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  /** Where the driver is, if they asked for "near me". Shown as a dot. */
  me: LonLat | null
  /** A place to move the map to. */
  moveTo: MapMove | null
  /** How much of the bottom of the map is covered by a card, in pixels. Moves keep clear of it. */
  coveredBottom: () => number
  /** Show street pictures from the online map service when zoomed in close. */
  streetDetail: boolean
  theme: Theme
  /** Read out by screen readers in place of the map picture. */
  label: string
  onZoom: (zoom: number) => void
  /** The phone cannot draw the map (no graphics support). The screen shows a list instead. */
  onFailed: () => void
}

/** The whole country, with room at the edges for the names of the cities on the coast. */
const AUSTRALIA: [[number, number], [number, number]] = [
  [108.5, -44.5],
  [158.5, -9.5],
]
/**
 * How far the map can be dragged away from Australia. It is much taller than the country on purpose:
 * the map engine never shows past this box, so on a tall, narrow phone a shorter box would stop the
 * whole country fitting across the screen.
 */
const FURTHEST: [[number, number], [number, number]] = [
  [94, -64],
  [173, 14],
]
/** The app's own font, read from the page, so place names on the map match the rest of the app. */
function pageFont(): string[] {
  const family = getComputedStyle(document.body).fontFamily.split(',')[0]?.trim().replace(/^["']|["']$/g, '')
  return family ? [family, 'sans-serif'] : ['sans-serif']
}
const KINDS: StopKind[] = ['rest', 'services', 'fuel']

/** Layers that are hidden when street pictures are showing, with the zoom each one starts at. */
const OWN_DETAIL: Record<string, number> = {
  'road-regional': 6.5,
  'road-state': 4.5,
  'road-national': 0,
  'road-motorway': 0,
  'road-names': 8,
  'town-dots': 0,
  'town-0': 0,
  'town-1': 4.2,
  'town-2': 5.8,
  'town-3': 7.2,
  'town-4': 8.6,
}

function colours() {
  const css = getComputedStyle(document.documentElement)
  const read = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback
  return {
    sea: read('--c-map-sea', appSettings.colours.map.sea.dark),
    land: read('--c-map-land', appSettings.colours.map.land.dark),
    edge: read('--c-border', appSettings.colours.dark.border),
    ink: read('--c-text', appSettings.colours.dark.text),
    muted: read('--c-muted', appSettings.colours.dark.textMuted),
    brand: read('--c-brand', appSettings.colours.brand),
    onPin: read('--c-on-light', appSettings.colours.dark.background),
    pins: {
      rest: read('--c-map-rest', appSettings.colours.map.rest.dark),
      services: read('--c-map-services', appSettings.colours.map.services.dark),
      fuel: read('--c-map-fuel', appSettings.colours.map.fuel.dark),
    } satisfies Record<StopKind, string>,
  }
}

type Colours = ReturnType<typeof colours>

// ---- The map files, turned into the shapes the engine draws ---------------------

function landShapes(base: BaseMapFile): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: base.land.map((piece) => ({
      type: 'Feature',
      properties: { state: piece.state },
      geometry: { type: 'Polygon', coordinates: piece.rings.map((ring) => unpackLine(ring).map((p) => [p[0], p[1]])) },
    })),
  }
}

function roadShapes(base: BaseMapFile): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: base.roads.map((road) => ({
      type: 'Feature',
      properties: { kind: road.kind, name: road.name },
      geometry: { type: 'LineString', coordinates: unpackLine(road.line).map((p) => [p[0], p[1]]) },
    })),
  }
}

/** Bigger towns get a lower rank, and their names show from further out. */
function townRank(people: number, capital: boolean): number {
  if (capital) return 0
  if (people >= 50_000) return 1
  if (people >= 10_000) return 2
  if (people >= 2_000) return 3
  return 4
}

function townShapes(base: BaseMapFile): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: base.towns.map((town) => ({
      type: 'Feature',
      properties: { name: town.name, rank: townRank(town.people, town.capital === true), people: town.people },
      geometry: { type: 'Point', coordinates: town.at },
    })),
  }
}

function stopShapes(stops: readonly Stop[]): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: stops.map((stop) => ({
      type: 'Feature',
      // Where pins overlap, service centres sit on top, then truck stops, then the rest.
      properties: { id: stop.id, kind: stop.kind, order: stop.kind === 'services' ? 3 : stop.has.includes('trucks') ? 2 : stop.kind === 'rest' ? 1 : 0 },
      geometry: { type: 'Point', coordinates: stop.at },
    })),
  }
}

// ---- How the map looks -------------------------------------------------------------

function road(id: string, kind: string, colour: string, opacity: number, widths: number[]): MapLayer {
  return {
    id,
    type: 'line',
    source: 'roads',
    minzoom: OWN_DETAIL[id] ?? 0,
    filter: ['==', ['get', 'kind'], kind],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': colour, 'line-opacity': opacity, 'line-width': ['interpolate', ['linear'], ['zoom'], ...widths] },
  }
}

function townNames(rank: number, colour: string, halo: string, size: number, font: string[]): MapLayer {
  return {
    id: `town-${rank}`,
    type: 'symbol',
    source: 'towns',
    minzoom: OWN_DETAIL[`town-${rank}`] ?? 0,
    filter: ['==', ['get', 'rank'], rank],
    layout: {
      'text-field': ['get', 'name'],
      'text-font': font,
      'text-size': ['interpolate', ['linear'], ['zoom'], 3, size, 10, size + 4],
      'text-padding': 4,
      // The name sits beside the town's dot, on whichever side is free.
      'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
      'text-radial-offset': 0.55,
      'text-justify': 'auto',
      // Where names would overlap, the bigger town is kept.
      'symbol-sort-key': ['-', 0, ['get', 'people']],
    },
    paint: { 'text-color': colour, 'text-halo-color': halo, 'text-halo-width': 1.6 },
  }
}

function buildStyle(base: BaseMapFile, c: Colours, dark: boolean): MapStyle {
  const font = pageFont()
  const pinColour: ExpressionSpecification = ['match', ['get', 'kind'], 'services', c.pins.services, 'fuel', c.pins.fuel, c.pins.rest]
  const pinIcon: ExpressionSpecification = ['concat', 'pin-', ['get', 'kind']]
  const layers: MapLayer[] = [
    { id: 'sea', type: 'background', paint: { 'background-color': c.sea } },
    { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': c.land, 'fill-antialias': false } },
    {
      id: 'streets',
      type: 'raster',
      source: 'streets',
      minzoom: STREET_ZOOM,
      layout: { visibility: 'none' },
      // In the night theme the street pictures are dimmed, so the screen does not glare in a dark cab.
      paint: dark ? { 'raster-brightness-max': 0.55, 'raster-saturation': -0.5, 'raster-contrast': 0.1 } : {},
    },
    { id: 'land-edge', type: 'line', source: 'land', paint: { 'line-color': c.edge, 'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.6, 9, 1.2] } },
    road('road-regional', 'regional', c.muted, 0.45, [7, 0.5, 10, 1.4, 13, 3]),
    road('road-state', 'state', c.muted, 0.75, [5, 0.5, 8, 1.1, 10, 2.2, 13, 4.5]),
    road('road-national', 'national', c.ink, 0.75, [3, 0.5, 6, 1.1, 10, 2.8, 13, 5.5]),
    road('road-motorway', 'motorway', c.ink, 0.95, [3, 0.7, 6, 1.6, 10, 3.4, 13, 6.5]),
    {
      id: 'road-names',
      type: 'symbol',
      source: 'roads',
      minzoom: OWN_DETAIL['road-names'] ?? 8,
      filter: ['all', ['!=', ['get', 'name'], ''], ['any', ['!=', ['get', 'kind'], 'regional'], ['>=', ['zoom'], 9.5]]],
      layout: { 'symbol-placement': 'line', 'symbol-spacing': 320, 'text-field': ['get', 'name'], 'text-font': font, 'text-size': 12, 'text-letter-spacing': 0.03 },
      paint: { 'text-color': c.muted, 'text-halo-color': c.land, 'text-halo-width': 1.6 },
    },
    // A dot for each town, showing from the same zoom as its name.
    {
      id: 'town-dots',
      type: 'circle',
      source: 'towns',
      filter: ['<=', ['get', 'rank'], ['step', ['zoom'], 0, 4.2, 1, 5.8, 2, 7.2, 3, 8.6, 4]],
      paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 1.5, 10, 3.5], 'circle-color': c.land, 'circle-stroke-color': c.muted, 'circle-stroke-width': 1.5 },
    },
    // Zoomed out, stops are small dots. Fuel stops only appear from zoom 6, so the whole-country view stays calm.
    {
      id: 'dots-fuel',
      type: 'circle',
      source: 'stops',
      minzoom: 6,
      maxzoom: 8.5,
      filter: ['==', ['get', 'kind'], 'fuel'],
      paint: { 'circle-color': c.pins.fuel, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 1.6, 8.5, 3.2], 'circle-stroke-color': c.land, 'circle-stroke-width': 0.6 },
    },
    {
      id: 'dots-main',
      type: 'circle',
      source: 'stops',
      maxzoom: 7.5,
      filter: ['!=', ['get', 'kind'], 'fuel'],
      paint: {
        'circle-color': pinColour,
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 1.3, 5, 2, 7.5, 4],
        'circle-stroke-color': c.land,
        'circle-stroke-width': 0.6,
      },
    },
    // Town names are drawn over the small dots, so a city's name can always be read, and under the pins.
    townNames(4, c.muted, c.land, 11, font),
    townNames(3, c.muted, c.land, 11, font),
    townNames(2, c.ink, c.land, 12, font),
    townNames(1, c.ink, c.land, 13, font),
    townNames(0, c.ink, c.land, 14, font),
    // Zoomed in, each stop is a pin with its own shape and symbol.
    {
      id: 'pins-fuel',
      type: 'symbol',
      source: 'stops',
      minzoom: 8.5,
      filter: ['==', ['get', 'kind'], 'fuel'],
      layout: {
        'icon-image': 'pin-fuel',
        'icon-size': ['interpolate', ['linear'], ['zoom'], 8.5, 0.5, 11, 0.75, 13, 0.95],
        // In towns, fuel pins that would sit on top of each other are thinned out until the driver zooms in.
        'icon-allow-overlap': ['step', ['zoom'], false, 11, true],
        'icon-padding': 0,
      },
    },
    {
      id: 'pins-main',
      type: 'symbol',
      source: 'stops',
      minzoom: 7.5,
      filter: ['!=', ['get', 'kind'], 'fuel'],
      layout: {
        'icon-image': pinIcon,
        'icon-size': ['interpolate', ['linear'], ['zoom'], 7.5, 0.55, 10, 0.8, 13, 1],
        'icon-allow-overlap': true,
        'symbol-sort-key': ['get', 'order'],
      },
    },
    // The stop that is open: a ring around it, and its pin drawn large at every zoom.
    {
      id: 'picked-ring',
      type: 'circle',
      source: 'stops',
      filter: ['==', ['get', 'id'], ''],
      paint: { 'circle-radius': 24, 'circle-color': c.brand, 'circle-opacity': 0.25, 'circle-stroke-color': c.brand, 'circle-stroke-width': 3 },
    },
    {
      id: 'picked-pin',
      type: 'symbol',
      source: 'stops',
      filter: ['==', ['get', 'id'], ''],
      layout: { 'icon-image': pinIcon, 'icon-size': 1.05, 'icon-allow-overlap': true, 'icon-ignore-placement': true },
    },
  ]
  const empty: FeatureCollection = { type: 'FeatureCollection', features: [] }
  return {
    version: 8,
    sources: {
      land: { type: 'geojson', data: landShapes(base), maxzoom: 11, tolerance: 0.4 },
      roads: { type: 'geojson', data: roadShapes(base), maxzoom: 12, tolerance: 0.4 },
      towns: { type: 'geojson', data: townShapes(base), maxzoom: 10 },
      stops: { type: 'geojson', data: empty, maxzoom: 12 },
      streets: { type: 'raster', tiles: [appSettings.links.streetTiles], tileSize: 256, maxzoom: 19 },
    },
    layers,
  }
}

// ---- The pins: a shape and a symbol for each kind of stop ----------------------------

const PIN_SIZE = 72

/** Draws one pin. rest = a circle with a moon; services = a square with a knife and fork; fuel = a diamond with a drop. */
function drawPin(kind: StopKind, c: Colours): ImageData | null {
  const canvas = document.createElement('canvas')
  canvas.width = PIN_SIZE
  canvas.height = PIN_SIZE
  const g = canvas.getContext('2d')
  if (!g) return null
  const mid = PIN_SIZE / 2
  const r = mid - 8
  g.lineWidth = 5
  g.strokeStyle = c.land
  g.fillStyle = c.pins[kind]
  g.beginPath()
  if (kind === 'rest') g.arc(mid, mid, r, 0, Math.PI * 2)
  else if (kind === 'services') g.roundRect(mid - r + 1, mid - r + 1, 2 * r - 2, 2 * r - 2, 11)
  else {
    // A diamond with softened corners.
    g.moveTo(mid, mid - r - 3)
    g.lineTo(mid + r + 3, mid)
    g.lineTo(mid, mid + r + 3)
    g.lineTo(mid - r - 3, mid)
    g.closePath()
    g.lineJoin = 'round'
  }
  g.fill()
  g.stroke()

  g.fillStyle = c.onPin
  g.strokeStyle = c.onPin
  g.lineCap = 'round'
  g.lineJoin = 'round'
  if (kind === 'rest') {
    // A crescent moon: a full disc with a bite taken out of it.
    g.beginPath()
    g.arc(mid - 1, mid, 14, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = c.pins.rest
    g.beginPath()
    g.arc(mid + 7, mid - 5, 12, 0, Math.PI * 2)
    g.fill()
  } else if (kind === 'services') {
    // A fork (left) and a knife (right).
    g.lineWidth = 3.5
    g.beginPath()
    for (const x of [mid - 13, mid - 8, mid - 3]) {
      g.moveTo(x, mid - 15)
      g.lineTo(x, mid - 5)
    }
    g.moveTo(mid - 13, mid - 5)
    g.lineTo(mid - 3, mid - 5)
    g.moveTo(mid - 8, mid - 5)
    g.lineTo(mid - 8, mid + 16)
    g.stroke()
    g.beginPath()
    g.moveTo(mid + 9, mid + 16)
    g.lineTo(mid + 9, mid - 15)
    g.quadraticCurveTo(mid + 17, mid - 8, mid + 15, mid + 2)
    g.lineTo(mid + 9, mid + 2)
    g.fill()
    g.stroke()
  } else {
    // A drop of fuel.
    g.beginPath()
    g.moveTo(mid, mid - 17)
    g.bezierCurveTo(mid + 4, mid - 8, mid + 12, mid - 1, mid + 12, mid + 6)
    g.arc(mid, mid + 6, 12, 0, Math.PI)
    g.bezierCurveTo(mid - 12, mid - 1, mid - 4, mid - 8, mid, mid - 17)
    g.fill()
  }
  return g.getImageData(0, 0, PIN_SIZE, PIN_SIZE)
}

// ---- The screen part ---------------------------------------------------------------

export default function MapView(props: MapViewProps) {
  const { t } = useTranslation()
  const holder = useRef<HTMLDivElement>(null)
  const engine = useRef<MapEngine | null>(null)
  const loaded = useRef(false)
  const meDot = useRef<Marker | null>(null)
  // What the screen is asking for right now, kept where the map's own events can read it.
  const now = useRef(props)
  now.current = props

  /** Brings each part of the map in line with what the screen is asking for. */
  const show = useRef({
    stops() {
      const source = engine.current?.getSource<GeoJSONSource>('stops')
      source?.setData(stopShapes(now.current.stops))
    },
    picked() {
      const map = engine.current
      if (!map) return
      const filter: ['==', ['get', string], string] = ['==', ['get', 'id'], now.current.selectedId ?? '']
      map.setFilter('picked-ring', filter)
      map.setFilter('picked-pin', filter)
    },
    streets() {
      const map = engine.current
      if (!map) return
      const on = now.current.streetDetail
      map.setLayoutProperty('streets', 'visibility', on ? 'visible' : 'none')
      // With street pictures on, the map's own roads and names step aside when zoomed in close.
      for (const [id, from] of Object.entries(OWN_DETAIL)) map.setLayerZoomRange(id, from, on ? STREET_ZOOM : 24)
      map.setMaxZoom(on ? MAX_ZOOM.streets : MAX_ZOOM.own)
    },
    /** Notes where the picked stop sits, in pixels from the map's top left corner. The tests read it. */
    where() {
      const map = engine.current
      const el = holder.current
      if (!map || !el) return
      const id = now.current.selectedId
      const stop = id ? now.current.stops.find((s) => s.id === id) : undefined
      if (!stop) {
        delete el.dataset.picked
        return
      }
      const spot = map.project([stop.at[0], stop.at[1]])
      el.dataset.picked = `${Math.round(spot.x)},${Math.round(spot.y)}`
    },
    me() {
      const map = engine.current
      if (!map) return
      const at = now.current.me
      if (!at) {
        meDot.current?.remove()
        meDot.current = null
        return
      }
      if (!meDot.current) {
        const dot = document.createElement('div')
        dot.className = 'map-me'
        meDot.current = new Marker({ element: dot }).setLngLat([at[0], at[1]]).addTo(map)
      } else meDot.current.setLngLat([at[0], at[1]])
    },
  }).current

  // Set the map up once (and again if the colours change between night and day).
  useEffect(() => {
    const el = holder.current
    if (!el) return
    const c = colours()
    let map: MapEngine
    try {
      map = new MapEngine({
        container: el,
        style: buildStyle(now.current.base, c, now.current.theme === 'dark'),
        bounds: AUSTRALIA,
        fitBoundsOptions: { padding: 12 },
        maxBounds: FURTHEST,
        minZoom: 2,
        maxZoom: MAX_ZOOM.own,
        // Flat, north-up and simple: no tilting or spinning the map by accident.
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        attributionControl: false,
        // Sharp enough, without making an older phone work too hard.
        pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
      })
    } catch {
      now.current.onFailed()
      return
    }
    engine.current = map
    map.touchZoomRotate.disableRotation()
    map.keyboard.disableRotation()
    map.getCanvas().setAttribute('aria-label', now.current.label)

    // A street picture that cannot be fetched (no signal) is not worth a fuss: the map's own land still shows.
    map.on('error', () => {})
    map.on('load', () => {
      loaded.current = true
      // The pin pictures go in first, so they are there when the stops arrive.
      for (const kind of KINDS) {
        const picture = drawPin(kind, c)
        if (picture && !map.hasImage(`pin-${kind}`)) map.addImage(`pin-${kind}`, picture, { pixelRatio: 2 })
      }
      show.stops()
      show.picked()
      show.where()
      show.streets()
      show.me()
    })
    // The first time the map has finished drawing. The tests wait for this.
    map.once('idle', () => {
      el.dataset.ready = 'true'
    })
    map.on('click', (event) => {
      // A thumb is not a mouse: look in a box around the tap, and take the closest pin.
      const reach = 18
      const hits = map.queryRenderedFeatures(
        [
          [event.point.x - reach, event.point.y - reach],
          [event.point.x + reach, event.point.y + reach],
        ],
        { layers: ['picked-pin', 'pins-main', 'pins-fuel', 'dots-main', 'dots-fuel'] },
      )
      let best: { id: string; gap: number } | null = null
      for (const hit of hits) {
        if (hit.geometry.type !== 'Point') continue
        const [lon, lat] = hit.geometry.coordinates as [number, number]
        const spot = map.project([lon, lat])
        const gap = Math.hypot(spot.x - event.point.x, spot.y - event.point.y)
        const id = String(hit.properties.id)
        if (!best || gap < best.gap) best = { id, gap }
      }
      now.current.onSelect(best ? best.id : null)
    })
    map.on('moveend', () => {
      now.current.onZoom(map.getZoom())
      show.where()
    })

    return () => {
      loaded.current = false
      engine.current = null
      meDot.current = null
      map.remove()
    }
  }, [props.base, props.theme, show])

  useEffect(() => {
    if (loaded.current) show.stops()
  }, [props.stops, show])

  useEffect(() => {
    if (!loaded.current) return
    show.picked()
    show.where()
  }, [props.selectedId, show])

  useEffect(() => {
    if (loaded.current) show.streets()
  }, [props.streetDetail, show])

  useEffect(() => {
    if (loaded.current) show.me()
  }, [props.me, show])

  useEffect(() => {
    engine.current?.getCanvas().setAttribute('aria-label', props.label)
  }, [props.label])

  useEffect(() => {
    const map = engine.current
    const move = props.moveTo
    if (!map || !move) return
    const go = () => {
      // While the list is showing, the map is hidden and loses track of its size. It needs its real
      // size here, or it puts the place in the middle of a screen that is not this one.
      map.resize()
      map.flyTo({ center: [move.at[0], move.at[1]], zoom: Math.min(move.zoom, map.getMaxZoom()), offset: [0, -now.current.coveredBottom() / 2], duration: 900 })
    }
    if (loaded.current) go()
    else void map.once('load').then(go)
    // Only a new request moves the map: its key changes every time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.moveTo?.key])

  const zoomBy = (steps: number) => engine.current?.easeTo({ zoom: engine.current.getZoom() + steps, duration: 250 })
  const zoomButton = 'flex size-14 items-center justify-center rounded-2xl border border-line bg-surface text-ink shadow-lg active:bg-raised'

  return (
    <div className="relative h-full w-full">
      {/* The map engine sets its own "position" on this box, so it is sized by height and width instead. */}
      <div ref={holder} data-testid="stops-map" className="h-full w-full" />
      <div className="absolute right-3 top-3 flex flex-col gap-2">
        <button type="button" aria-label={t('stops.zoomIn')} onClick={() => zoomBy(1)} className={zoomButton}>
          <Plus aria-hidden className="size-7" />
        </button>
        <button type="button" aria-label={t('stops.zoomOut')} onClick={() => zoomBy(-1)} className={zoomButton}>
          <Minus aria-hidden className="size-7" />
        </button>
      </div>
    </div>
  )
}

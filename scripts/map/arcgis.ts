/**
 * Reads open data from an "ArcGIS feature layer", the kind of web address many Australian
 * government map services use. It asks for the data a page at a time, politely, and keeps
 * a copy of every answer in .cache/map so a second run does not ask again.
 */
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

export const CACHE_DIR = path.resolve('.cache/map')

export interface Feature {
  properties: Record<string, string | number | null>
  geometry: { type: string; coordinates: unknown } | null
}

export interface LayerQuery {
  /** Shown in the progress lines. */
  label: string
  /** The layer's address, ending in /FeatureServer/<number>. */
  layer: string
  where: string
  fields: string[]
  /** A field that is different for every row, so the pages come back in a steady order. */
  orderBy: string
  /** false = facts only, no shapes. */
  shapes?: boolean
  /** Ask the server to smooth shapes to about this many degrees (0.001 is roughly 100 metres). */
  smoothDegrees?: number
  pageSize?: number
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function getJson(url: string): Promise<unknown> {
  const file = path.join(CACHE_DIR, `${createHash('sha1').update(url).digest('hex')}.json`)
  if (existsSync(file)) return JSON.parse(await readFile(file, 'utf8')) as unknown
  let lastError: unknown
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(120_000) })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const data = (await response.json()) as { error?: { message?: string } }
      if (data.error) throw new Error(`The map service said: ${JSON.stringify(data.error)}`)
      await mkdir(CACHE_DIR, { recursive: true })
      await writeFile(file, JSON.stringify(data))
      // A short pause between questions, to be polite to a free public service.
      await sleep(250)
      return data
    } catch (error) {
      lastError = error
      await sleep(attempt * 3000)
    }
  }
  throw new Error(`Could not read ${url}\n${String(lastError)}`)
}

/** Every row that matches, fetched a page at a time. */
export async function fetchLayer(query: LayerQuery): Promise<Feature[]> {
  const pageSize = query.pageSize ?? 2000
  const all: Feature[] = []
  for (let offset = 0; ; offset += pageSize) {
    const params = new URLSearchParams({
      where: query.where,
      outFields: query.fields.join(','),
      orderByFields: query.orderBy,
      returnGeometry: String(query.shapes !== false),
      outSR: '4326',
      geometryPrecision: '5',
      resultOffset: String(offset),
      resultRecordCount: String(pageSize),
      f: 'geojson',
    })
    if (query.smoothDegrees) params.set('maxAllowableOffset', String(query.smoothDegrees))
    const page = (await getJson(`${query.layer}/query?${params.toString()}`)) as { features?: Feature[] }
    const features = page.features ?? []
    all.push(...features)
    process.stdout.write(`\r  ${query.label}: ${all.length} rows`)
    if (features.length < pageSize) break
  }
  process.stdout.write('\n')
  return all
}

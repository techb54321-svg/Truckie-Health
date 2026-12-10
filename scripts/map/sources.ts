/**
 * Where the map data comes from. Every source is open data. All but one have a licence that
 * allows re-use with credit: the national list of rest areas has no licence written on it
 * (see the switch below). The credit lines are shown in the app (Stops > About this map).
 */
import type { LayerQuery } from './arcgis.ts'

const ATLAS = 'https://services-ap1.arcgis.com/ypkPEy1AmwPKGNNv/arcgis/rest/services'
const OSM = 'https://services-ap1.arcgis.com/iA7fZQOnjY9D67Zx/arcgis/rest/services'
const TFNSW = 'https://services6.arcgis.com/LHYr6B7cFUs40aCx/arcgis/rest/services'
const FREIGHT_HUB = 'https://spatial.infrastructure.gov.au/server/rest/services/Hosted'

/**
 * The switch for the national list of rest areas ("National Formal Rest Areas", from the
 * Australian Government's National Freight Data Hub).
 *
 * The list is published as open data, but no licence is written on it. Before the app is
 * launched, the Hub has to confirm it can be re-used: see LAUNCH-CHECKLIST.md.
 *
 * To take the list off the map: change true to false, run "npm run map:data", then run
 * "npm test". The tests will point to the stop counts in the documents that need changing.
 */
export const USE_NATIONAL_REST_AREAS: boolean = true

export const QUERIES = {
  /** State and territory outlines. Islands smaller than about 2 square kilometres are left out. */
  states: {
    label: 'State outlines',
    layer: `${ATLAS}/State/FeatureServer/11`,
    where: 'Shape__Area > 0.0002',
    fields: ['state_abbrev', 'Shape__Area'],
    orderBy: 'objectid',
    smoothDegrees: 0.002,
    pageSize: 1000,
  },
  /** National and state highways. */
  highways: {
    label: 'Highways',
    layer: `${ATLAS}/MajorRoads/FeatureServer/0`,
    where: "hierarchy = 'NATIONAL OR STATE HIGHWAY'",
    fields: ['national_route', 'state_route', 'full_street_name', 'feature_type', 'subtype', 'state'],
    orderBy: 'OBJECTID',
    smoothDegrees: 0.0002,
  },
  /** Main regional roads. Some long country highways are filed here rather than under "highway". */
  arterials: {
    label: 'Main regional roads',
    layer: `${ATLAS}/MajorRoads/FeatureServer/0`,
    where: "hierarchy = 'ARTERIAL ROAD'",
    fields: ['national_route', 'state_route', 'full_street_name', 'feature_type', 'subtype', 'state'],
    orderBy: 'OBJECTID',
    smoothDegrees: 0.0002,
  },
  /** Numbered routes filed as minor roads, such as the Stuart Highway on its way into Darwin. */
  routedStreets: {
    label: 'Numbered routes in towns',
    layer: `${ATLAS}/MajorRoads/FeatureServer/0`,
    where: "hierarchy = 'SUB-ARTERIAL ROAD' AND (national_route IS NOT NULL OR state_route IS NOT NULL)",
    fields: ['national_route', 'state_route', 'full_street_name', 'feature_type', 'subtype', 'state'],
    orderBy: 'OBJECTID',
    smoothDegrees: 0.0002,
  },
  towns: {
    label: 'Towns',
    layer: `${ATLAS}/Town_Point/FeatureServer/0`,
    where: '1=1',
    fields: ['town_name', 'population', 'town_class', 'state'],
    orderBy: 'objectid',
    pageSize: 1000,
  },
  nswRestAreas: {
    label: 'NSW rest areas',
    layer: `${TFNSW}/rest_areas_view/FeatureServer/0`,
    where: '1=1',
    fields: ['*'],
    orderBy: 'OBJECTID',
  },
  /** Rest areas in every state, from the road agencies. See scripts/map/national.ts for what is kept. */
  nationalRestAreas: {
    label: 'National list of rest areas',
    layer: `${FREIGHT_HUB}/RADAR_Curated_Prod_restareas/FeatureServer/1`,
    where: '1=1',
    fields: ['*'],
    orderBy: 'id',
  },
  osmRestAreaPoints: {
    label: 'OpenStreetMap rest areas (points)',
    layer: `${OSM}/OSM_AU_POIs/FeatureServer/0`,
    where: "highway IN ('rest_area', 'services')",
    fields: ['osm_id2', 'highway', 'name', 'access', 'fee', 'opening_hours', 'operator', 'brand', 'amenity'],
    orderBy: 'objectid',
  },
  osmRestAreaShapes: {
    label: 'OpenStreetMap rest areas (outlines)',
    layer: `${OSM}/OSM_AU_Highways/FeatureServer/0`,
    where: "highway IN ('rest_area', 'services')",
    fields: ['osm_id2', 'highway', 'name', 'access', 'hgv', 'operator'],
    orderBy: 'objectid',
  },
  osmFuel: {
    label: 'OpenStreetMap fuel stops (points)',
    layer: `${OSM}/OSM_AU_Amenities/FeatureServer/0`,
    where: "amenity = 'fuel'",
    fields: ['osm_id2', 'name', 'brand', 'operator', 'opening_hours', 'access'],
    orderBy: 'objectid',
  },
  /** Fuel stops that mappers drew as the outline of the building or the roof over the pumps. Many roadhouses are drawn this way. */
  osmFuelShapes: {
    label: 'OpenStreetMap fuel stops (outlines)',
    layer: `${OSM}/OSM_AU_Buildings/FeatureServer/0`,
    where: "amenity = 'fuel'",
    fields: ['osm_id2', 'name', 'brand'],
    orderBy: 'objectid',
  },
} satisfies Record<string, LayerQuery>

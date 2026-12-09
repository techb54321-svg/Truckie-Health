/**
 * Where the map data comes from. Every source is open data with a licence that allows
 * re-use with credit. The credit lines are shown in the app (Stops > Map credits).
 */
import type { LayerQuery } from './arcgis.ts'

const ATLAS = 'https://services-ap1.arcgis.com/ypkPEy1AmwPKGNNv/arcgis/rest/services'
const OSM = 'https://services-ap1.arcgis.com/iA7fZQOnjY9D67Zx/arcgis/rest/services'
const TFNSW = 'https://services6.arcgis.com/LHYr6B7cFUs40aCx/arcgis/rest/services'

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
    label: 'OpenStreetMap fuel stops',
    layer: `${OSM}/OSM_AU_Amenities/FeatureServer/0`,
    where: "amenity = 'fuel'",
    fields: ['osm_id2', 'name', 'brand', 'operator', 'opening_hours', 'access'],
    orderBy: 'objectid',
  },
} satisfies Record<string, LayerQuery>

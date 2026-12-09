/** Numbers shared by the Stops screen and the map engine. Kept apart so the screen does not have to load the engine to read them. */

/** Street pictures only show from this zoom level. Further out, the map's own roads are enough. */
export const STREET_ZOOM = 10

/** How far the map zooms in: with its own roads only, and with street pictures. */
export const MAX_ZOOM = { own: 13, streets: 17 } as const

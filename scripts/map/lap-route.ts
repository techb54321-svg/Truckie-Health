/**
 * The lap of Australia: the towns the lap passes through, in driving order.
 *
 * It follows Highway 1 clockwise from Sydney: south to Melbourne, west to Adelaide and Perth,
 * north to Darwin, east across the Gulf to Cairns, then down the coast through Brisbane.
 * The script finds the real road between each pair of towns, so the distances are real.
 *
 * A town with "at" is a roadhouse stop that is not in the government town list. Its
 * position comes from OpenStreetMap (© OpenStreetMap contributors).
 */
import type { StateCode } from '../../src/domain/map-files.ts'

export interface LapStop {
  name: string
  state: StateCode
  /** The name used in the town data, when it is spelled differently there. */
  dataName?: string
  at?: [lon: number, lat: number]
  capital?: true
}

const t = (name: string, state: StateCode, extra: Partial<LapStop> = {}): LapStop => ({ name, state, ...extra })

export const LAP_STOPS: LapStop[] = [
  t('Sydney', 'NSW', { capital: true }),
  t('Wollongong', 'NSW'),
  t('Nowra', 'NSW'),
  t('Batemans Bay', 'NSW'),
  t('Bega', 'NSW'),
  t('Eden', 'NSW'),
  t('Cann River', 'VIC'),
  t('Orbost', 'VIC'),
  t('Bairnsdale', 'VIC'),
  t('Sale', 'VIC'),
  t('Traralgon', 'VIC'),
  t('Melbourne', 'VIC', { capital: true }),
  t('Geelong', 'VIC'),
  t('Colac', 'VIC'),
  t('Warrnambool', 'VIC'),
  t('Portland', 'VIC'),
  t('Mount Gambier', 'SA'),
  t('Kingston SE', 'SA', { dataName: 'Kingston Se' }),
  t('Meningie', 'SA'),
  t('Tailem Bend', 'SA'),
  t('Adelaide', 'SA', { capital: true }),
  t('Port Wakefield', 'SA'),
  t('Port Pirie', 'SA'),
  t('Port Augusta', 'SA'),
  t('Kimba', 'SA'),
  t('Ceduna', 'SA'),
  t('Nundroo', 'SA', { at: [132.22512, -31.79253] }),
  t('Nullarbor Roadhouse', 'SA', { at: [130.89625, -31.45012] }),
  t('Border Village', 'SA', { at: [129.00426, -31.63772] }),
  t('Eucla', 'WA', { at: [128.88439, -31.67634] }),
  t('Mundrabilla', 'WA', { at: [128.2278, -31.81765] }),
  t('Madura', 'WA', { at: [127.02132, -31.90016] }),
  t('Cocklebiddy', 'WA', { at: [126.09553, -32.03718] }),
  t('Balladonia', 'WA', { at: [123.61616, -32.35184] }),
  t('Norseman', 'WA'),
  t('Esperance', 'WA'),
  t('Ravensthorpe', 'WA'),
  t('Albany', 'WA'),
  t('Walpole', 'WA'),
  t('Manjimup', 'WA'),
  t('Bunbury', 'WA'),
  t('Mandurah', 'WA'),
  t('Perth', 'WA', { capital: true }),
  t('Geraldton', 'WA'),
  t('Carnarvon', 'WA'),
  t('Minilya', 'WA', { at: [114.00957, -23.81519] }),
  t('Nanutarra', 'WA', { at: [115.50082, -22.54292] }),
  t('Karratha', 'WA'),
  t('Port Hedland', 'WA'),
  t('Broome', 'WA'),
  t('Willare Bridge', 'WA', { at: [123.65476, -17.72697] }),
  t('Fitzroy Crossing', 'WA'),
  t('Halls Creek', 'WA'),
  t('Kununurra', 'WA'),
  t('Timber Creek', 'NT'),
  t('Katherine', 'NT'),
  t('Pine Creek', 'NT'),
  t('Darwin', 'NT', { capital: true }),
  t('Katherine', 'NT'),
  t('Mataranka', 'NT'),
  t('Dunmarra', 'NT', { at: [133.41244, -16.67957] }),
  t('Elliott', 'NT'),
  t('Threeways', 'NT', { at: [134.20818, -19.43672] }),
  t('Barkly Homestead', 'NT', { at: [135.8277, -19.71086] }),
  t('Camooweal', 'QLD'),
  t('Mount Isa', 'QLD'),
  t('Cloncurry', 'QLD'),
  t('Burke and Wills Roadhouse', 'QLD', { at: [140.34721, -19.22693] }),
  t('Normanton', 'QLD'),
  t('Croydon', 'QLD'),
  t('Georgetown', 'QLD'),
  t('Mount Garnet', 'QLD'),
  t('Ravenshoe', 'QLD'),
  t('Atherton', 'QLD'),
  t('Cairns', 'QLD'),
  t('Innisfail', 'QLD'),
  t('Tully', 'QLD'),
  t('Ingham', 'QLD'),
  t('Townsville', 'QLD'),
  t('Ayr', 'QLD'),
  t('Bowen', 'QLD'),
  t('Proserpine', 'QLD'),
  t('Mackay', 'QLD'),
  t('Rockhampton', 'QLD'),
  t('Miriam Vale', 'QLD'),
  t('Gin Gin', 'QLD'),
  t('Childers', 'QLD'),
  t('Maryborough', 'QLD'),
  t('Gympie', 'QLD'),
  t('Brisbane', 'QLD', { capital: true }),
  t('Gold Coast', 'QLD'),
  t('Tweed Heads', 'NSW'),
  t('Ballina', 'NSW'),
  t('Grafton', 'NSW'),
  t('Coffs Harbour', 'NSW'),
  t('Kempsey', 'NSW'),
  t('Port Macquarie', 'NSW'),
  t('Taree', 'NSW'),
  t('Newcastle', 'NSW'),
  // Back where it began. This last stop closes the loop.
  t('Sydney', 'NSW', { capital: true }),
]

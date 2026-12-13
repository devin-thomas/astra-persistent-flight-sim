import { sound, type WorldDefinition } from '../engine/world.ts'
// OurAirports public-domain airports.csv + runways.csv, 2026-12-13.
// ICAO, city, low end, true heading, midpoint, elevation, length and width (feet).
export const runways: [string, string, string, number, number, number, number, number, number][] = [
  ['KSAT', 'San Antonio', '04', 41, 29.532071, -98.46117, 809, 8505, 150],
  ['KSFO', 'San Francisco', '10L', 118, 37.62114, -122.375285, 13, 11870, 200],
  ['KJFK', 'New York', '13R', 121, 40.638149, -73.794151, 13, 14511, 200],
  ['PHNL', 'Honolulu', '08L', 90, 21.325222, -157.925188, 13, 12360, 200],
  ['BIRK', 'Reykjavík', '01', 355, 64.129002, -21.937549, 48, 5138, 148],
  ['EGLL', 'London', '09L', 90, 51.477586, -0.461333, 83, 12799, 164],
  ['LFPG', 'Paris', '08L', 85, 48.99725, 2.58146, 392, 13829, 148],
  ['LSZH', 'Zürich', '16', 155, 47.4605, 8.54634, 1417, 12139, 197],
  ['FACT', 'Cape Town', '01', 346, -33.973751, 18.60445, 151, 10502, 200],
  ['SBGL', 'Rio de Janeiro', '10', 74, -22.797, -43.23645, 28, 13123, 148],
  ['OMDB', 'Dubai', '12R', 121, 25.244378, 55.379629, 62, 14590, 197],
  ['RJTT', 'Tokyo Haneda', '16L', 150, 35.552796, 139.795844, 35, 11024, 200],
  ['YSSY', 'Sydney', '16R', 168, -33.946805, 151.176118, 21, 12999, 148],
  ['NZQN', 'Queenstown', '05', 76, -45.018282, 168.746643, 1171, 6204, 148],
]
export const airportNames = Object.fromEntries(runways.map(([id, name]) => [id, name + ' / ' + id]))
export function worldAt(code: string): WorldDefinition {
  const item = runways.find((r) => r[0] === code)
  if (!item) throw new Error('Unknown airfield')
  const [id, , end, bearing, lat, lon, height, length, width] = item
  return {
    ...sound,
    kind: 'earth',
    seed: Math.floor((lat + 90) * 300),
    center: { lat, lon },
    elevation: Math.round(height * 0.3048),
    runway: {
      name: id + ' · ' + end,
      bearing,
      length: Math.round(length * 0.3048),
      width: Math.round(width * 0.3048),
    },
  }
}

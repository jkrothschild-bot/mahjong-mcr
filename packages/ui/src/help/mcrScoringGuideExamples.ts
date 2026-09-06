import type { TileTypeId, Wind } from '@mahjong-mcr/engine'

export interface ScoringGuideGroup {
  kind: 'chow' | 'pung'
  tiles: readonly TileTypeId[]
}

export interface ScoringGuideExample {
  id: string
  groups: readonly ScoringGuideGroup[]
  pair: TileTypeId
  context?: { seatWind?: Wind; prevailingWind?: Wind }
  expectedBasicPoints: number
  expectedFanIds: readonly number[]
}

// These are complete, legal hands—not merely illustrative fragments. The UI
// shows only the groups needed to explain a pattern on pages 2–3, then shows
// the complete hands for the combination examples on page 4. The companion
// test allocates real physical tile IDs and runs every fixture through
// scoreHand, so changes to detectors or exclusions cannot silently make this
// lesson inaccurate.
export const MCR_SCORING_EXAMPLES = {
  mixedTripleChow: {
    id: 'mixed-triple-chow',
    groups: [
      { kind: 'chow', tiles: ['B2', 'B3', 'B4'] },
      { kind: 'chow', tiles: ['C2', 'C3', 'C4'] },
      { kind: 'chow', tiles: ['D2', 'D3', 'D4'] },
      { kind: 'pung', tiles: ['C7', 'C7', 'C7'] },
    ],
    pair: 'WE', expectedBasicPoints: 8, expectedFanIds: [41],
  },
  mixedStraight: {
    id: 'mixed-straight',
    groups: [
      { kind: 'chow', tiles: ['B1', 'B2', 'B3'] },
      { kind: 'chow', tiles: ['C4', 'C5', 'C6'] },
      { kind: 'chow', tiles: ['D7', 'D8', 'D9'] },
      { kind: 'pung', tiles: ['C8', 'C8', 'C8'] },
    ],
    pair: 'WE', expectedBasicPoints: 8, expectedFanIds: [39],
  },
  allPungs: {
    id: 'all-pungs',
    groups: [
      { kind: 'pung', tiles: ['B2', 'B2', 'B2'] },
      { kind: 'pung', tiles: ['C5', 'C5', 'C5'] },
      { kind: 'pung', tiles: ['D8', 'D8', 'D8'] },
      { kind: 'pung', tiles: ['C3', 'C3', 'C3'] },
    ],
    pair: 'WE', expectedBasicPoints: 6, expectedFanIds: [49],
  },
  halfFlush: {
    id: 'half-flush',
    groups: [
      { kind: 'chow', tiles: ['B1', 'B2', 'B3'] },
      { kind: 'chow', tiles: ['B6', 'B7', 'B8'] },
      { kind: 'pung', tiles: ['B4', 'B4', 'B4'] },
      { kind: 'pung', tiles: ['B5', 'B5', 'B5'] },
    ],
    pair: 'DR', expectedBasicPoints: 6, expectedFanIds: [50],
  },
  mixedShiftedChows: {
    id: 'mixed-shifted-chows',
    groups: [
      { kind: 'chow', tiles: ['B2', 'B3', 'B4'] },
      { kind: 'chow', tiles: ['C3', 'C4', 'C5'] },
      { kind: 'chow', tiles: ['D4', 'D5', 'D6'] },
      { kind: 'pung', tiles: ['C8', 'C8', 'C8'] },
    ],
    pair: 'WE', expectedBasicPoints: 6, expectedFanIds: [51],
  },
  allTypes: {
    id: 'all-types',
    groups: [
      { kind: 'chow', tiles: ['C1', 'C2', 'C3'] },
      { kind: 'pung', tiles: ['D5', 'D5', 'D5'] },
      { kind: 'pung', tiles: ['B7', 'B7', 'B7'] },
      { kind: 'pung', tiles: ['WE', 'WE', 'WE'] },
    ],
    pair: 'DR', expectedBasicPoints: 7, expectedFanIds: [52, 73],
  },
  allPungsDragon: {
    id: 'all-pungs-dragon-pung',
    groups: [
      { kind: 'pung', tiles: ['B2', 'B2', 'B2'] },
      { kind: 'pung', tiles: ['C5', 'C5', 'C5'] },
      { kind: 'pung', tiles: ['D7', 'D7', 'D7'] },
      { kind: 'pung', tiles: ['DR', 'DR', 'DR'] },
    ],
    pair: 'C4', expectedBasicPoints: 8, expectedFanIds: [49, 59],
  },
  halfFlushSeatWind: {
    id: 'half-flush-seat-wind',
    groups: [
      { kind: 'chow', tiles: ['B2', 'B3', 'B4'] },
      { kind: 'chow', tiles: ['B6', 'B7', 'B8'] },
      { kind: 'pung', tiles: ['B5', 'B5', 'B5'] },
      { kind: 'pung', tiles: ['WS', 'WS', 'WS'] },
    ],
    pair: 'B9', context: { seatWind: 'south' }, expectedBasicPoints: 8, expectedFanIds: [50, 61],
  },
} as const satisfies Record<string, ScoringGuideExample>


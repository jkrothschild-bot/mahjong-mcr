// Shared count-vector utilities for the nearest-wins experiment
// (docs/experiments/nearest-wins-experiment.md). Everything here operates on
// Record<TileTypeId, number> over the 34 standard types only — flowers and
// seasons never participate in hand-shape search, matching win-detection.ts.
//
// Read-only with respect to the rest of the engine: imports ORDERED_STANDARD_TYPE_IDS
// and typeIdOfInstance from the real modules, never copies their logic.
import { ORDERED_STANDARD_TYPE_IDS } from '../win-detection.js'
import { typeIdOfInstance, type TileInstanceId, type TileTypeId } from '../tiles.js'

export type TileCounts = Record<TileTypeId, number>

export function zeroCounts(): TileCounts {
  const counts: TileCounts = {}
  for (const t of ORDERED_STANDARD_TYPE_IDS) counts[t] = 0
  return counts
}

export function get(counts: TileCounts, type: TileTypeId): number {
  return counts[type] ?? 0
}

export function cloneCounts(counts: TileCounts): TileCounts {
  return { ...counts }
}

export function countsFromInstances(tiles: readonly TileInstanceId[]): TileCounts {
  const counts = zeroCounts()
  for (const tile of tiles) {
    const type = typeIdOfInstance(tile)
    counts[type] = (counts[type] ?? 0) + 1
  }
  return counts
}

export function addCounts(a: TileCounts, b: TileCounts): TileCounts {
  const result = zeroCounts()
  for (const t of ORDERED_STANDARD_TYPE_IDS) result[t] = get(a, t) + get(b, t)
  return result
}

export function totalOf(counts: TileCounts): number {
  let sum = 0
  for (const t of ORDERED_STANDARD_TYPE_IDS) sum += get(counts, t)
  return sum
}

// Σ max(0, target[t] - held[t]) — tiles the player still needs to acquire to
// turn `held` into `target`. Per the experiment brief: in the 14-tile
// discard phase this is the number of swaps; in the 13-tile tenpai phase
// it's tiles to win.
export function distanceOf(target: TileCounts, held: TileCounts): number {
  let distance = 0
  for (const t of ORDERED_STANDARD_TYPE_IDS) distance += Math.max(0, get(target, t) - get(held, t))
  return distance
}

export interface NeededTile {
  type: TileTypeId
  count: number // target[t] - held[t], always > 0
}

// The tiles still needed to turn `held` into `target`, one entry per type
// with a positive shortfall. Empty iff distance is 0 (target already held).
export function neededTilesOf(target: TileCounts, held: TileCounts): NeededTile[] {
  const needed: NeededTile[] = []
  for (const t of ORDERED_STANDARD_TYPE_IDS) {
    const count = get(target, t) - get(held, t)
    if (count > 0) needed.push({ type: t, count })
  }
  return needed
}

export function countsEqual(a: TileCounts, b: TileCounts): boolean {
  for (const t of ORDERED_STANDARD_TYPE_IDS) {
    if (get(a, t) !== get(b, t)) return false
  }
  return true
}

// Canonical string key for a count vector — used to dedupe targets that
// different generator branches (e.g. different pair/set orderings for the
// same final shape) produce more than once.
export function countsKey(counts: TileCounts): string {
  return ORDERED_STANDARD_TYPE_IDS.map((t) => get(counts, t)).join(',')
}

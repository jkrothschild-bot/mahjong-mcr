// Target generation for the nearest-wins experiment
// (docs/experiments/nearest-wins-experiment.md, "Generate candidate winning
// hands" section). Generates full winning CONCEALED tile-count vectors —
// never sequences of draws/discards — by construction from the same
// structural pieces win-detection.ts's isWinningHand itself accepts: the 55
// possible sets (34 pungs + 21 chows) plus a pair for the standard shape,
// and one dedicated generator per special shape it recognizes (Seven Pairs,
// Thirteen Orphans, Honors & Knitted Tiles, Knitted Straight).
//
// Every generator here is read-only with respect to win-detection.ts: it
// imports ORDERED_STANDARD_TYPE_IDS/chowNeighbors/THIRTEEN_ORPHAN_TYPE_IDS
// (the exported structural constants) rather than re-deriving or copying
// them, so a change to the real shapes can never silently desync from this
// generator. T5 (completeness.test.ts) is the actual referee: every target
// this module emits must pass the real isWinningHand, and brute force must
// find nothing this module missed.
import {
  chowNeighbors,
  ORDERED_STANDARD_TYPE_IDS,
  THIRTEEN_ORPHAN_TYPE_IDS,
} from '../win-detection.js'
import type { TileTypeId } from '../tiles.js'
import { cloneCounts, countsKey, distanceOf, get, zeroCounts, type TileCounts } from './tile-counts.js'

export type TargetShape = 'standard' | 'sevenPairs' | 'thirteenOrphans' | 'honorsAndKnittedTiles' | 'knittedStraight'

export interface Target {
  counts: TileCounts
  distance: number
  shape: TargetShape
}

export interface GenerateTargetsResult {
  targets: Target[]
  // true iff a time budget cut the search short — per the brief, a bounded
  // result must never be reported as "no route further out", only as "at
  // least this far found within the time given."
  bounded: boolean
}

export interface GenerateTargetsParams {
  held: TileCounts
  meldsLength: number
  maxDepth: number
  timeBudgetMs?: number
}

const MAX_PHYSICAL_COPIES = 4

class Budget {
  private readonly deadline: number | null
  private iterations = 0
  bounded = false

  constructor(timeBudgetMs: number | undefined) {
    this.deadline = timeBudgetMs === undefined ? null : Date.now() + timeBudgetMs
  }

  // Checked on the very first call (so a 0ms/already-expired budget is
  // caught even on a search too small to reach 2000 iterations) and every
  // ~2000 steps after that, so Date.now() overhead doesn't dominate a deep,
  // fast search.
  expired(): boolean {
    if (this.deadline === null) return false
    this.iterations++
    if (this.iterations !== 1 && this.iterations % 2000 !== 0) return false
    if (Date.now() >= this.deadline) {
      this.bounded = true
      return true
    }
    return false
  }
}

// --- Standard shape: pair + (4 - meldsLength) sets from the 55 possible sets ---

interface SetDescriptor {
  tiles: readonly [TileTypeId, TileTypeId, TileTypeId]
}

// Fixed order: all 34 pungs (by ORDERED_STANDARD_TYPE_IDS), then all 21
// chows (by suit/rank, the order chowNeighbors' own domain naturally
// produces) — exactly the "55 possible sets" the brief names. Built once at
// module load.
const ALL_SET_DESCRIPTORS: readonly SetDescriptor[] = (() => {
  const descriptors: SetDescriptor[] = []
  for (const t of ORDERED_STANDARD_TYPE_IDS) descriptors.push({ tiles: [t, t, t] })
  for (const t of ORDERED_STANDARD_TYPE_IDS) {
    const neighbors = chowNeighbors(t)
    if (neighbors) descriptors.push({ tiles: [t, neighbors[0], neighbors[1]] })
  }
  return descriptors
})()

if (ALL_SET_DESCRIPTORS.length !== 55) {
  throw new Error(`Expected 55 set descriptors (34 pungs + 21 chows), got ${ALL_SET_DESCRIPTORS.length}`)
}

// Precomputed once per descriptor (distinct touched types + how many copies
// each contributes: 1 type x3 for a pung, 3 types x1 each for a chow) so the
// hot DFS loop below never allocates a Set/filter per node per candidate —
// this loop runs millions of times at maxDepth 7, so per-iteration
// allocation was the dominant cost before this was precomputed.
interface PrecomputedSet {
  types: readonly TileTypeId[]
  occurrences: readonly number[]
}

const PRECOMPUTED_SETS: readonly PrecomputedSet[] = ALL_SET_DESCRIPTORS.map((d) => {
  const [a, b, c] = d.tiles
  if (a === b) return { types: [a], occurrences: [3] } // pung
  return { types: [a, b, c], occurrences: [1, 1, 1] } // chow
})

// Shared by the standard shape (baseCounts = {}, setsNeeded = 4 - meldsLength)
// and the Knitted Straight remainder (baseCounts = the 9 knitted tiles,
// setsNeeded = 4 - meldsLength - 3). DFS over set descriptors in
// non-decreasing index order (repeats allowed — e.g. two identical chows for
// Pure Triple Chow) so each final count vector is reachable by exactly one
// canonical path, with the 4-physical-copies cap and the running-distance
// bound pruning every infeasible branch as early as possible.
function dfsSetsPlusPair(
  baseCounts: TileCounts,
  baseDistance: number,
  setsNeeded: number,
  held: TileCounts,
  maxDepth: number,
  budget: Budget,
  sink: (counts: TileCounts) => void,
): void {
  for (const pairType of ORDERED_STANDARD_TYPE_IDS) {
    const existing = get(baseCounts, pairType)
    const afterPair = existing + 2
    if (afterPair > MAX_PHYSICAL_COPIES) continue
    const pairDeltaDistance = Math.max(0, afterPair - get(held, pairType)) - Math.max(0, existing - get(held, pairType))
    const distanceWithPair = baseDistance + pairDeltaDistance
    if (distanceWithPair > maxDepth) continue

    const counts = cloneCounts(baseCounts)
    counts[pairType] = afterPair
    dfsSets(counts, distanceWithPair, setsNeeded, 0, held, maxDepth, budget, sink)
    if (budget.expired()) return
  }
}

function dfsSets(
  counts: TileCounts,
  distanceSoFar: number,
  setsRemaining: number,
  minIndex: number,
  held: TileCounts,
  maxDepth: number,
  budget: Budget,
  sink: (counts: TileCounts) => void,
): void {
  if (budget.expired()) return
  if (setsRemaining === 0) {
    sink(cloneCounts(counts))
    return
  }

  for (let i = minIndex; i < PRECOMPUTED_SETS.length; i++) {
    const { types, occurrences } = PRECOMPUTED_SETS[i]!

    let feasible = true
    let deltaDistance = 0
    for (let k = 0; k < types.length; k++) {
      const type = types[k]!
      const before = get(counts, type)
      const after = before + occurrences[k]!
      if (after > MAX_PHYSICAL_COPIES) {
        feasible = false
        break
      }
      deltaDistance += Math.max(0, after - get(held, type)) - Math.max(0, before - get(held, type))
    }

    if (feasible && distanceSoFar + deltaDistance <= maxDepth) {
      for (let k = 0; k < types.length; k++) counts[types[k]!] = get(counts, types[k]!) + occurrences[k]!
      dfsSets(counts, distanceSoFar + deltaDistance, setsRemaining - 1, i, held, maxDepth, budget, sink)
      for (let k = 0; k < types.length; k++) counts[types[k]!] = get(counts, types[k]!) - occurrences[k]!
    }

    if (budget.expired()) return
  }
}

function generateStandard(held: TileCounts, meldsLength: number, maxDepth: number, budget: Budget, sink: (t: Target) => void): void {
  const setsNeeded = 4 - meldsLength
  if (setsNeeded < 0) return
  dfsSetsPlusPair(zeroCounts(), 0, setsNeeded, held, maxDepth, budget, (counts) => {
    sink({ counts, distance: distanceOf(counts, held), shape: 'standard' })
  })
}

// --- Seven Pairs: 7 distinct pair types, melds.length must be 0 ---

function generateSevenPairs(held: TileCounts, meldsLength: number, maxDepth: number, budget: Budget, sink: (t: Target) => void): void {
  if (meldsLength !== 0) return

  function dfs(countsSoFar: TileCounts, distanceSoFar: number, chosen: number, minIndex: number): void {
    if (budget.expired()) return
    if (chosen === 7) {
      sink({ counts: cloneCounts(countsSoFar), distance: distanceSoFar, shape: 'sevenPairs' })
      return
    }
    // Not enough remaining distinct types left to reach 7 — dead branch.
    if (ORDERED_STANDARD_TYPE_IDS.length - minIndex < 7 - chosen) return

    for (let i = minIndex; i < ORDERED_STANDARD_TYPE_IDS.length; i++) {
      const type = ORDERED_STANDARD_TYPE_IDS[i]!
      const pairDistance = Math.max(0, 2 - get(held, type))
      if (distanceSoFar + pairDistance > maxDepth) continue
      countsSoFar[type] = 2
      dfs(countsSoFar, distanceSoFar + pairDistance, chosen + 1, i + 1)
      countsSoFar[type] = 0
      if (budget.expired()) return
    }
  }

  dfs(zeroCounts(), 0, 0, 0)
}

// --- Thirteen Orphans: exactly 13 fixed types, one doubled; melds.length must be 0 ---

function generateThirteenOrphans(held: TileCounts, meldsLength: number, maxDepth: number, sink: (t: Target) => void): void {
  if (meldsLength !== 0) return
  for (const doubled of THIRTEEN_ORPHAN_TYPE_IDS) {
    const counts = zeroCounts()
    for (const type of THIRTEEN_ORPHAN_TYPE_IDS) counts[type] = type === doubled ? 2 : 1
    const distance = distanceOf(counts, held)
    if (distance <= maxDepth) sink({ counts, distance, shape: 'thirteenOrphans' })
  }
}

// --- Honors & Knitted Tiles: 14 distinct singles, no pair, 5-7 honors, 3
// suits each sharing one knitted sequence; melds.length must be 0. Mirrors
// win-detection.ts's isHonorsAndKnittedTiles structural constraints exactly
// (same KNITTED_SEQUENCES values, re-declared here since win-detection.ts
// doesn't export them — T5's brute force is the cross-check that this
// re-declaration stayed faithful). ---

const KNITTED_SEQUENCES: readonly number[][] = [
  [1, 4, 7],
  [2, 5, 8],
  [3, 6, 9],
]
const SUIT_PERMUTATIONS: readonly ('C' | 'D' | 'B')[][] = [
  ['C', 'D', 'B'], ['C', 'B', 'D'], ['D', 'C', 'B'], ['D', 'B', 'C'], ['B', 'C', 'D'], ['B', 'D', 'C'],
]
const SEVEN_HONORS: readonly TileTypeId[] = ['WE', 'WS', 'WW', 'WN', 'DR', 'DG', 'DW']

function choose<T>(items: readonly T[], k: number): T[][] {
  if (k === 0) return [[]]
  if (items.length < k) return []
  const [first, ...rest] = items
  const withFirst = choose(rest, k - 1).map((combo) => [first!, ...combo])
  const withoutFirst = choose(rest, k)
  return [...withFirst, ...withoutFirst]
}

function generateHonorsAndKnittedTiles(held: TileCounts, meldsLength: number, maxDepth: number, sink: (t: Target) => void): void {
  if (meldsLength !== 0) return

  for (const honorCount of [5, 6, 7]) {
    const suitTotal = 14 - honorCount
    // Each of the 3 suits contributes between 1 and 3 distinct ranks from
    // its assigned knitted sequence (isHonorsAndKnittedTiles requires every
    // suit present to contribute >=1, and a sequence has only 3 ranks).
    const partitions: [number, number, number][] = []
    for (let a = 1; a <= 3; a++) {
      for (let b = 1; b <= 3; b++) {
        const c = suitTotal - a - b
        if (c >= 1 && c <= 3) partitions.push([a, b, c])
      }
    }

    for (const honorCombo of choose(SEVEN_HONORS, honorCount)) {
      for (const suitOrder of SUIT_PERMUTATIONS) {
        for (const partition of partitions) {
          // Each suit's rank-subset choice (which `partition[i]` ranks of
          // its assigned knitted sequence) is independent of the other two
          // suits', so take the cartesian product of all three explicitly.
          const rankChoicesPerSuit = [0, 1, 2].map((i) => choose(KNITTED_SEQUENCES[i]!, partition[i]!))
          for (const ranksForSuit0 of rankChoicesPerSuit[0]!) {
            for (const ranksForSuit1 of rankChoicesPerSuit[1]!) {
              for (const ranksForSuit2 of rankChoicesPerSuit[2]!) {
                const counts = zeroCounts()
                for (const honor of honorCombo) counts[honor] = 1
                const allRanks = [ranksForSuit0, ranksForSuit1, ranksForSuit2]
                for (let i = 0; i < 3; i++) {
                  const suit = suitOrder[i]!
                  for (const rank of allRanks[i]!) counts[`${suit}${rank}`] = 1
                }
                const distance = distanceOf(counts, held)
                if (distance <= maxDepth) sink({ counts, distance, shape: 'honorsAndKnittedTiles' })
              }
            }
          }
        }
      }
    }
  }
}

// --- Knitted Straight: 9 fixed knitted tiles (one suit permutation) + a
// decomposed remainder of (4 - meldsLength - 3) sets + 1 pair. Reuses the
// same dfsSetsPlusPair the standard shape uses, seeded with the 9 knitted
// tiles as a base rather than starting from empty. ---

function generateKnittedStraight(held: TileCounts, meldsLength: number, maxDepth: number, budget: Budget, sink: (t: Target) => void): void {
  const additionalSetsNeeded = 4 - meldsLength - 3
  if (additionalSetsNeeded < 0 || additionalSetsNeeded > 1) return

  for (const suitOrder of SUIT_PERMUTATIONS) {
    const base = zeroCounts()
    for (let i = 0; i < 3; i++) {
      const suit = suitOrder[i]!
      for (const rank of KNITTED_SEQUENCES[i]!) base[`${suit}${rank}`] = 1
    }
    const baseDistance = distanceOf(base, held)
    if (baseDistance > maxDepth) continue
    dfsSetsPlusPair(base, baseDistance, additionalSetsNeeded, held, maxDepth, budget, (counts) => {
      sink({ counts, distance: distanceOf(counts, held), shape: 'knittedStraight' })
    })
    if (budget.expired()) return
  }
}

// Generates every winning-hand target (across all 5 structural shapes
// win-detection.ts's isWinningHand accepts) within maxDepth tile-swaps of
// `held`, deduped by shape and final count vector. New kongs are explicitly out of
// scope (see brief's "Out of scope for targets") — meldsLength is the fixed
// count of existing melds, never grown here.
export function generateTargets(params: GenerateTargetsParams): GenerateTargetsResult {
  const { held, meldsLength, maxDepth, timeBudgetMs } = params
  const budget = new Budget(timeBudgetMs)
  const seen = new Set<string>()
  const targets: Target[] = []

  const sink = (target: Target) => {
    // A count vector can satisfy more than one winning structure. Route
    // analysis must retain both labels even though scoring the hand once is
    // enough for a final-score search.
    const key = `${target.shape}:${countsKey(target.counts)}`
    if (seen.has(key)) return
    seen.add(key)
    targets.push(target)
  }

  generateHonorsAndKnittedTiles(held, meldsLength, maxDepth, sink)
  generateThirteenOrphans(held, meldsLength, maxDepth, sink)
  generateKnittedStraight(held, meldsLength, maxDepth, budget, sink)
  generateSevenPairs(held, meldsLength, maxDepth, budget, sink)
  generateStandard(held, meldsLength, maxDepth, budget, sink)

  return { targets, bounded: budget.bounded }
}

// Exhaustive finite families used for exact structural distance even when a
// hand is farther than the scored five-tile horizon. Standard and Seven Pairs
// remain on their established shanten algorithms.
const knittedTemplates = new Map<number, readonly Target[]>()
export function generateAllKnittedTargets(held: TileCounts, meldsLength: number): Target[] {
  const cached = knittedTemplates.get(meldsLength)
  if (cached) return cached.map(target => ({ ...target, counts: cloneCounts(target.counts), distance: distanceOf(target.counts, held) }))
  const targets: Target[] = []
  const seen = new Set<string>()
  const sink = (target: Target) => {
    const key = `${target.shape}:${countsKey(target.counts)}`
    if (seen.has(key)) return
    seen.add(key)
    targets.push(target)
  }
  generateHonorsAndKnittedTiles(held, meldsLength, 14, sink)
  generateKnittedStraight(held, meldsLength, 14, new Budget(undefined), sink)
  // At depth14 these finite template families are complete regardless of
  // the held tiles. Cache only templates; distances and returned objects
  // remain private to each call. There are only five legal meld counts.
  if (meldsLength >= 0 && meldsLength <= 4) knittedTemplates.set(meldsLength, targets.map(target => ({ ...target, counts: cloneCounts(target.counts) })))
  return targets
}

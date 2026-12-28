import type { GameState } from './game-state.js'
import { availabilityPreference, compareAvailabilityPreference } from './strategy/availability-tie.js'
import { computeBestMoveHint } from './hints.js'
import type { Meld, Seat } from './meld.js'
import { computePlayerVisibleTiles } from './player-visible.js'
import { evaluateDiscards } from './tile-efficiency.js'
import { typeIdOfInstance, type TileInstanceId, type TileTypeId } from './tiles.js'
import { ORDERED_STANDARD_TYPE_IDS } from './win-detection.js'
import { generateAllKnittedTargets, generateTargets, type Target, type TargetShape } from './strategy/generate-targets.js'
import { countsFromInstances, countsKey, get, neededTilesOf, type TileCounts } from './strategy/tile-counts.js'
import { scoreTarget, scoreTargetScenariosForWinningTile, type ScenarioScore } from './strategy/score-targets.js'
import type { FanMatch, WinningShape } from './scoring/types.js'
import { bottleneckFor, deriveScoringPlans, supportFor, type MethodSupport, type StrategicScoringPlan } from './strategy/scoring-plans.js'
import { classifyStrategicDiscards, compareStrategicDiscards, type StrategicDiscardComparison } from './strategy/discard-comparison.js'
export type { MethodSupport, StrategicScoringPlan } from './strategy/scoring-plans.js'

// A fixed search horizon and fixed score budget make this analysis repeatable.
// It runs in the UI worker; a hand farther away is described as unsearched.
const SEARCH_DEPTH = 5
const MAX_SCORED_TARGETS = 40
// Keep the established first-pass budget. A small deterministic refinement
// is permitted only for unresolved comparisons; this is not a wall-clock
// cutoff, so equal public positions produce equal results on every machine.
const REFINEMENT_TARGETS = 24
// The shared wait scan frees scoring work for unresolved comparisons.
// Additional targets must also fit the context-work allowance below.
const MAX_PARTIAL_TARGETS = 160
const FULL_SEARCH_TARGETS = 64
// Estimate work from final-tile/method contexts rather than target count
// alone. This scheduling allowance is comparable to the existing64-target
// envelope; actual scoring cost and extra last-copy contexts can vary.
const FULL_SCENARIO_WORK = FULL_SEARCH_TARGETS * 32
const targetKey = (target: Target) => `${target.shape}:${countsKey(target.counts)}`
const ASSUMPTIONS = 'Searches completed hands within five incoming tiles after discard. Verified examples use ordinary self-draw or discard scoring with current winds; unseen tiles may be in opponents’ hands. Scores are examples, not guaranteed outcomes.'
export const MCR_SHAPES: readonly TargetShape[] = [
  'standard', 'sevenPairs', 'thirteenOrphans', 'honorsAndKnittedTiles', 'knittedStraight',
]

export interface StrategicRoute {
  shape: TargetShape
  distance: number | null // incoming tiles after discard; null means no available target was found
  distanceEvidence: 'completedHand' | 'structuralEstimate' | 'unavailable'
  usefulTiles: { type: TileTypeId; unseen: number }[]
  supportingTiles: TileTypeId[]
  missingTiles: { type: TileTypeId; count: number; unseen: number }[]
  completedExamples: number
  pointsRange?: [number, number]
  claimInvalidates: boolean
}

export interface StrategicDiscard {
  tile: TileInstanceId
  tileType: TileTypeId
  routes: StrategicRoute[]
  nearestQualifyingDistance: number | null
  nearestQualifyingExamples: number
  nearestQualifyingUsefulCopies: number
  flexibility: number
  quality?: { robustCopies: number; qualifyingCopies: number; bottleneck: number; planDiversity: number }
  methodSupport?: MethodSupport
  planKeys?: string[]
}

/** Display evidence from an already-scored target, for the selected discard.
 * Tile types and multiplicities describe an example, never physical moves. */
export interface StrategicScoredExample {
  shape: TargetShape
  distance: number
  retainedTiles: { type: TileTypeId; count: number }[]
  missingTiles: { type: TileTypeId; count: number; unseen: number }[]
  scenarios: {
    winMethod: 'discard' | 'selfDraw'
    winningTileType: TileTypeId
    basicPoints: number
    fanMatches: FanMatch[]
    winningShape?: WinningShape | null
    // Set only on a plan's example: this exact method/final tile supports
    // that scoring idea, rather than a different qualifying combination.
    supportsPlan?: boolean
  }[]
  targetCounts?: { type: TileTypeId; count: number }[]
  calls?: Meld[]
}

export interface PreTenpaiOptions {
  /** Diagnostics may request a larger bound or all generated targets. Such
   * a comparison is not a claim of optimal play outside this horizon. */
  scoreBudget?: number | 'all'
  searchDepth?: number
  selection?: 'balanced' | 'legacy'
  includeDiscardExamples?: boolean
}

export interface PreTenpaiAnalysis {
  recommendedDiscard?: TileInstanceId
  discards: StrategicDiscard[]
  searchDepth: number
  scoredTargets: number
  generatedTargets: number
  reachableTargets: number
  scoreBudgetReached: boolean
  assumptions: string
  scoredExamples?: StrategicScoredExample[]
  generationBounded?: boolean
  plans?: StrategicScoringPlan[]
  comparison?: StrategicDiscardComparison
  diagnostics?: {
    scoringComplete: boolean
    generationComplete: boolean
    budgetLimit: number
    refinementUsed: boolean
    scenarioWork?: number
    scoredScenarioWork?: number
    perDiscard: { tileType: TileTypeId; reachableTargets: number; scoredTargets: number; qualifyingTargets: number; unscoredTargets: number }[]
  }
  discardExamples?: { tileType: TileTypeId; examples: StrategicScoredExample[] }[]
  tieBreakExplanation?: string
}

function distanceAfterDiscard(target: Target, held: TileCounts, discarded: TileTypeId): number {
  return target.distance + (get(target.counts, discarded) >= get(held, discarded) ? 1 : 0)
}

function missingAfterDiscard(target: Target, held: TileCounts, discarded: TileTypeId): { type: TileTypeId; count: number }[] {
  const after = { ...held, [discarded]: get(held, discarded) - 1 }
  return neededTilesOf(target.counts, after)
}

function feasible(target: Target, held: TileCounts, discarded: TileTypeId, unseen: Readonly<Record<TileTypeId, number>>, cache?: WeakMap<Target, boolean>): boolean {
  let base = cache?.get(target)
  if (base === undefined) {
    base = ORDERED_STANDARD_TYPE_IDS.every(type => get(target.counts, type) - get(held, type) <= (unseen[type] ?? 0))
    cache?.set(target, base)
  }
  return base && get(target.counts, discarded) - get(held, discarded) + 1 <= (unseen[discarded] ?? 0)
}

function routeFor(
  shape: TargetShape,
  matching: readonly Target[],
  held: TileCounts,
  discarded: TileTypeId,
  unseen: Readonly<Record<TileTypeId, number>>,
  scoring: ReadonlyMap<string, [number, number]>,
  meldsLength: number,
  structuralFallback?: { distance: number; usefulTypes: readonly TileTypeId[] },
  availabilityCache?: WeakMap<Target, boolean>,
): StrategicRoute {
  const available = matching.filter(target => feasible(target, held, discarded, unseen, availabilityCache))
  let min = Infinity
  for (const target of available) min = Math.min(min, distanceAfterDiscard(target, held, discarded))
  const distanceEvidence = Number.isFinite(min) ? 'completedHand' : structuralFallback ? 'structuralEstimate' : 'unavailable'
  if (!Number.isFinite(min) && structuralFallback) min = structuralFallback.distance
  const nearest = available.filter(target => distanceAfterDiscard(target, held, discarded) === min)
  const useful = new Set<TileTypeId>(structuralFallback?.distance === min ? structuralFallback.usefulTypes : [])
  for (const target of nearest) for (const missing of missingAfterDiscard(target, held, discarded)) useful.add(missing.type)
  const usefulTiles = [...useful].sort().map(type => ({ type, unseen: unseen[type] ?? 0 })).filter(item => item.unseen > 0)
  const example = nearest.find(target => scoring.has(targetKey(target))) ?? nearest[0]
  const after = { ...held, [discarded]: get(held, discarded) - 1 }
  const supportingTiles = example ? ORDERED_STANDARD_TYPE_IDS.filter(type => get(example.counts, type) > 0 && get(after, type) > 0) : []
  const missingTiles = example ? neededTilesOf(example.counts, after).map(({ type, count }) => ({ type, count, unseen: unseen[type] ?? 0 })) : []
  const verified = nearest.map(target => scoring.get(targetKey(target))).filter((points): points is [number, number] => points !== undefined)
  const completedExamples = verified.filter(([, max]) => max >= 8).length
  const pointsRange = verified.length > 0 ? [Math.min(...verified.map(([minPoints]) => minPoints)), Math.max(...verified.map(([, maxPoints]) => maxPoints))] as [number, number] : undefined
  return {
    shape, distance: Number.isFinite(min) ? min : null, distanceEvidence, usefulTiles, supportingTiles, missingTiles,
    completedExamples, ...(pointsRange ? { pointsRange } : {}),
    claimInvalidates: shape === 'sevenPairs' || shape === 'thirteenOrphans' || shape === 'honorsAndKnittedTiles' ||
      (shape === 'knittedStraight' && meldsLength >= 1),
  }
}

interface SearchWork {
  target: Target
  aliases: Target[]
  key: string
  profile: string
  order: number
  distances: Map<TileTypeId, number>
  scarcity: Map<TileTypeId, number>
}

function stableOrder(value: string): number {
  let hash = 2166136261
  for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619)
  return hash >>> 0
}

function structuralProfile(target: Target): string {
  const counts = target.counts
  const suits = ['C', 'D', 'B'].map(suit => ORDERED_STANDARD_TYPE_IDS.filter(type => type.startsWith(suit)).reduce((n, type) => n + get(counts, type), 0))
  const pairs = ORDERED_STANDARD_TYPE_IDS.filter(type => get(counts, type) === 2).map(type => type[0]).sort().join('')
  const triplets = ORDERED_STANDARD_TYPE_IDS.filter(type => get(counts, type) >= 3).map(type => type[0]).sort().join('')
  const starts = ['C', 'D', 'B'].map(suit => Array.from({ length: 7 }, (_, rank) => rank + 1)
    .filter(rank => [rank, rank + 1, rank + 2].every(n => get(counts, `${suit}${n}`) > 0)).join('.')).join('/')
  // A distribution signature for scheduling diverse *legal hands*, not a
  // fan detector or a position-specific preference. Actual plan names and
  // points are derived only after those hands pass the production scorer.
  return `${target.shape}:${suits.join('/')}:${pairs}:${triplets}:${starts}`
}

function balancedQueue(work: readonly SearchWork[], discardTypes: readonly TileTypeId[], limit: number): SearchWork[] {
  const buckets = discardTypes.flatMap(type => MCR_SHAPES.map(shape => ({ type, shape,
    candidates: work.filter(item => item.distances.has(type) && item.aliases.some(target => target.shape === shape))
      .sort((a, b) => a.distances.get(type)! - b.distances.get(type)! || a.scarcity.get(type)! - b.scarcity.get(type)! || a.order - b.order || a.key.localeCompare(b.key)),
  }))).filter(bucket => bucket.candidates.length > 0)
  const selected: SearchWork[] = []
  const seen = new Set<string>()
  const profiles = new Set<string>()
  while (selected.length < Math.min(limit, work.length)) {
    let added = false
    for (const bucket of buckets) {
      const available = bucket.candidates.filter(item => !seen.has(item.key))
      const distance = available[0]?.distances.get(bucket.type)
      const next = available.find(item => item.distances.get(bucket.type) === distance && !profiles.has(item.profile)) ?? available[0]
      if (!next) continue
      selected.push(next); seen.add(next.key); profiles.add(next.profile); added = true
      if (selected.length >= limit) break
    }
    if (!added) break
  }
  return selected
}

function qualityFor(examples: readonly StrategicScoredExample[], plans: readonly StrategicScoringPlan[]) {
  const qualified = examples.filter(example => example.scenarios.some(scenario => scenario.basicPoints >= 8))
  const nearest = Math.min(...qualified.map(example => example.distance))
  const useful = new Map<TileTypeId, number>()
  const robust = new Map<TileTypeId, number>()
  for (const example of qualified.filter(item => item.distance === nearest)) for (const tile of example.missingTiles) {
    if (example.scenarios.some(scenario => scenario.winningTileType === tile.type && scenario.basicPoints >= 8)) useful.set(tile.type, tile.unseen)
    if (supportFor(example) === 'bothMethods') robust.set(tile.type, tile.unseen)
  }
  return {
    robustCopies: [...robust.values()].reduce((a, b) => a + b, 0),
    qualifyingCopies: [...useful.values()].reduce((a, b) => a + b, 0),
    bottleneck: qualified.length > 0 ? Math.min(...qualified.filter(example => example.distance === nearest).map(bottleneckFor)) : 1,
    planDiversity: new Set(plans.filter(plan => plan.distance === nearest).map(plan => plan.key)).size,
  }
}

/** Read-only, bounded five-shape analysis. Score claims come only from actual
 * completed hands passed to the production MCR scorer. */
export function analyzePreTenpai(state: GameState, forSeat: Seat, options: PreTenpaiOptions = {}): PreTenpaiAnalysis {
  const searchDepth = Math.max(1, Math.min(7, Math.floor(options.searchDepth ?? SEARCH_DEPTH)))
  if (state.phase !== 'awaitingDiscard' || state.currentSeat !== forSeat) return {
    discards: [], searchDepth, scoredTargets: 0, generatedTargets: 0, reachableTargets: 0,
    scoreBudgetReached: false, assumptions: ASSUMPTIONS, plans: [],
  }
  const player = state.players[forSeat]
  // Canonical local traversal only. Never sort or mutate the player's real
  // hand; returning one existing physical ID preserves all movement rules.
  const hand = { ...player.hand, concealedTiles: player.hand.concealedTiles.toSorted((a, b) => typeIdOfInstance(a).localeCompare(typeIdOfInstance(b)) || a - b) }
  const visible = computePlayerVisibleTiles(state, forSeat)
  const held = countsFromInstances(hand.concealedTiles)
  const availabilityCache = new WeakMap<Target, boolean>()
  const generated = generateTargets({ held, meldsLength: hand.melds.length, maxDepth: searchDepth })
  const allKnitted = generateAllKnittedTargets(held, hand.melds.length)
  const byShape = new Map(MCR_SHAPES.map(shape => [shape, (shape === 'honorsAndKnittedTiles' || shape === 'knittedStraight' ? allKnitted : generated.targets).filter(target => target.shape === shape)]))
  const discardTypes = [...new Set(hand.concealedTiles.map(typeIdOfInstance))]
  const reachableTargets = generated.targets.filter(target => discardTypes.some(type =>
    distanceAfterDiscard(target, held, type) <= searchDepth && feasible(target, held, type, visible.unseenCounts, availabilityCache)))
  const unique = new Map<string, SearchWork>()
  for (const target of reachableTargets) {
    const key = countsKey(target.counts)
    const existing = unique.get(key)
    if (existing) { existing.aliases.push(target); continue }
    const distances = new Map<TileTypeId, number>()
    const scarcity = new Map<TileTypeId, number>()
    for (const type of discardTypes) {
      const distance = distanceAfterDiscard(target, held, type)
      if (distance > searchDepth || !feasible(target, held, type, visible.unseenCounts, availabilityCache)) continue
      distances.set(type, distance)
      scarcity.set(type, Math.max(0, ...missingAfterDiscard(target, held, type).map(tile => tile.count / Math.max(1, visible.unseenCounts[tile.type] ?? 0))))
    }
    unique.set(key, { target, aliases: [target], key, profile: structuralProfile(target), order: stableOrder(key), distances, scarcity })
  }
  const work = [...unique.values()].sort((a, b) => a.target.distance - b.target.distance || a.key.localeCompare(b.key))
  const explicitBudget = options.scoreBudget !== undefined
  const requested = options.scoreBudget === 'all' ? work.length : Math.max(0, Math.floor(options.scoreBudget ?? MAX_SCORED_TARGETS))
  // Count the distinct method/final-tile contexts, not just targets. A
  // nearby family with one missing type can be cheaper to finish than a
  // smaller family of five-type finishes. No scoring shortcut is assumed.
  const workUnits = new Map(work.map(item => [item.key, 2 * new Set([...item.distances.keys()].flatMap(type =>
    missingAfterDiscard(item.target, held, type).map(tile => tile.type))).size]))
  const scoringUnits = [...workUnits.values()].reduce((sum, units) => sum + units, 0)
  const fullAffordable = !explicitBudget && (work.length <= FULL_SEARCH_TARGETS || scoringUnits <= FULL_SCENARIO_WORK)
  const limit = Math.min(work.length, explicitBudget ? requested : fullAffordable ? work.length : MAX_PARTIAL_TARGETS)
  let scoringQueue: SearchWork[]
  if (options.selection === 'legacy') {
    const queue: SearchWork[] = []
    const seen = new Set<string>()
    for (const shape of MCR_SHAPES) for (const target of reachableTargets.filter(target => target.shape === shape).toSorted((a, b) => a.distance - b.distance).slice(0, 8)) {
      const item = unique.get(countsKey(target.counts))!
      if (!seen.has(item.key)) { queue.push(item); seen.add(item.key) }
    }
    scoringQueue = [...queue, ...work.filter(item => !seen.has(item.key))].slice(0, limit)
  } else scoringQueue = limit === work.length ? work : balancedQueue(work, discardTypes, limit)

  const publicCopies = Object.fromEntries(ORDERED_STANDARD_TYPE_IDS.map(type => [type, visible.knownCopies[type]!.publicCopies]))
  const scored = new Map<string, SearchWork>()
  const scenarioScoring = new Map<string, Map<string, ScenarioScore[]>>()
  const scoreParams = { melds: hand.melds, seatWind: player.seatWind, prevailingWind: state.prevailingWind, publicCopiesByType: publicCopies }
  const scoreWork = (item: SearchWork) => {
    const score = scoreTarget({ counts: item.target.counts, held, ...scoreParams })
    const scenarios = new Map<string, ScenarioScore[]>()
    for (const scenario of score.scenarios) {
      const key = `${scenario.winningTileType}:${publicCopies[scenario.winningTileType] === 3}`
      const values = scenarios.get(key) ?? []
      values.push(scenario); scenarios.set(key, values)
    }
    scenarioScoring.set(item.key, scenarios); scored.set(item.key, item)
  }
  const scenariosFor = (item: SearchWork, type: TileTypeId, discarded: TileTypeId): ScenarioScore[] => {
    const publicAfter = publicCopies[type]! + Number(type === discarded)
    const key = `${type}:${publicAfter === 3}`
    const cache = scenarioScoring.get(item.key)!
    let scenarios = cache.get(key)
    if (!scenarios) {
      scenarios = scoreTargetScenariosForWinningTile({ counts: item.target.counts, ...scoreParams, winningTileType: type,
        publicCopiesByType: { ...publicCopies, [type]: publicAfter } })
      cache.set(key, scenarios)
    }
    return scenarios
  }
  const examplesFor = (discarded: TileTypeId): StrategicScoredExample[] => {
    const after = { ...held, [discarded]: get(held, discarded) - 1 }
    return [...scored.values()].filter(item => item.distances.has(discarded)).map(item => {
      const missingTiles = missingAfterDiscard(item.target, held, discarded).map(tile => ({ ...tile, unseen: visible.unseenCounts[tile.type] ?? 0 }))
      const scenarios = missingTiles.flatMap(({ type }) => scenariosFor(item, type, discarded).map(scenario => ({
        winMethod: scenario.winMethod, winningTileType: scenario.winningTileType, basicPoints: scenario.result.basicPoints,
        fanMatches: scenario.result.fanMatches, winningShape: scenario.winningShape,
      })))
      return {
        shape: item.target.shape, distance: item.distances.get(discarded)!,
        retainedTiles: ORDERED_STANDARD_TYPE_IDS.flatMap(type => {
          const count = Math.min(get(item.target.counts, type), get(after, type))
          return count > 0 ? [{ type, count }] : []
        }), missingTiles, scenarios,
        targetCounts: ORDERED_STANDARD_TYPE_IDS.flatMap(type => get(item.target.counts, type) > 0 ? [{ type, count: get(item.target.counts, type) }] : []),
        calls: hand.melds.map(meld => ({ ...meld, tiles: [...meld.tiles], ...(meld.claimedFrom ? { claimedFrom: { ...meld.claimedFrom } } : {}) })),
      }
    })
  }

  const firstPass = fullAffordable || (explicitBudget && (limit <= MAX_SCORED_TARGETS || options.selection === 'legacy'))
    ? scoringQueue.length : Math.min(MAX_SCORED_TARGETS, scoringQueue.length)
  for (const item of scoringQueue.slice(0, firstPass)) scoreWork(item)
  // Refine when checked options are close, or when a candidate/shape still
  // lacks any scored support. The additional work is shared across all
  // discards and never selected by fixture names or specific fan IDs.
  let refinementUsed = false
  if (options.selection !== 'legacy' && !fullAffordable && scoringQueue.length > firstPass) {
    // Refinement needs distance/copy evidence, not fully materialized plan
    // cards. Complete searches need neither this pass nor its allocations.
    const preliminary = discardTypes.map(type => {
      const examples = examplesFor(type)
      const distance = Math.min(...examples.filter(example => example.scenarios.some(scenario => scenario.basicPoints >= 8)).map(example => example.distance))
      return { type, distance, quality: qualityFor(examples, []), examples: examples.length }
    }).sort((a, b) => a.distance - b.distance || b.quality.robustCopies - a.quality.robustCopies || b.quality.qualifyingCopies - a.quality.qualifyingCopies)
    const first = preliminary[0]
    const second = preliminary[1]
    const closerUnchecked = work.some(item => !scored.has(item.key) && [...item.distances.values()].some(distance => distance < (first?.distance ?? Infinity)))
    refinementUsed = closerUnchecked || !first || !Number.isFinite(first.distance) || preliminary.some(item => item.examples === 0) ||
      !!second && second.distance === first.distance && Math.abs(second.quality.robustCopies - first.quality.robustCopies) <= 4
    if (refinementUsed) {
      const contenders = preliminary.filter(item => item.distance === first!.distance &&
        Math.abs(item.quality.robustCopies - first!.quality.robustCopies) <= 4).slice(0, 3).map(item => item.type)
      const remaining = work.filter(item => !scored.has(item.key))
      // The first pass covers all discards. Spend refinement on the close
      // decision itself, retaining shape/profile diversity within that group.
      const refinementTypes = contenders.length > 0 ? contenders : discardTypes
      const closer = remaining.filter(item => [...item.distances.values()].some(distance => distance < (first?.distance ?? Infinity)))
      const refineLimit = Math.min(REFINEMENT_TARGETS, limit - firstPass)
      const closerQueue = closerUnchecked ? balancedQueue(closer, discardTypes, refineLimit) : []
      for (const item of closerQueue) scoreWork(item)
      for (const item of balancedQueue(remaining.filter(item => !scored.has(item.key)), refinementTypes, refineLimit - closerQueue.length)) scoreWork(item)
    }
  }
  if (refinementUsed && !explicitBudget) {
    let used = [...scored.keys()].reduce((sum, key) => sum + workUnits.get(key)!, 0)
    // Keep the established evidence, then add balanced targets while the
    // estimated final-tile/method work fits. This is deterministic, never
    // selected from a fixture or a hardware-dependent time cutoff.
    for (const item of scoringQueue) {
      if (scored.has(item.key)) continue
      const units = workUnits.get(item.key)!
      if (used + units > FULL_SCENARIO_WORK || scored.size >= limit) continue
      scoreWork(item); used += units
    }
  }
  // A larger diagnostic keeps all production evidence, then adds work.
  // Comparing unrelated samples can otherwise manufacture disagreements.
  if (explicitBudget) for (const item of scoringQueue) {
    if (scored.size >= limit) break
    if (!scored.has(item.key)) scoreWork(item)
  }

  const partial = scored.size < work.length || generated.bounded
  const structural = new Map(evaluateDiscards(hand).map(item => [item.tile, item]))
  const evaluated = new Map<TileTypeId, StrategicDiscard>()
  const examplesByDiscard = new Map<TileTypeId, StrategicScoredExample[]>()
  const plansByDiscard = new Map<TileTypeId, StrategicScoringPlan[]>()
  for (const tile of hand.concealedTiles) {
    const tileType = typeIdOfInstance(tile)
    if (evaluated.has(tileType)) continue
    const old = structural.get(tile)!
    const examples = examplesFor(tileType)
    examplesByDiscard.set(tileType, examples)
    const plans = deriveScoringPlans(examples, partial, hand.melds.length)
    plansByDiscard.set(tileType, plans)
    const candidateScoring = new Map<string, [number, number]>()
    for (const item of scored.values()) {
      if (!item.distances.has(tileType)) continue
      const values = missingAfterDiscard(item.target, held, tileType).flatMap(({ type }) => scenariosFor(item, type, tileType).map(scenario => scenario.result.basicPoints))
      if (values.length > 0) for (const alias of item.aliases) candidateScoring.set(targetKey(alias), [Math.min(...values), Math.max(...values)])
    }
    const routes = MCR_SHAPES.map(shape => {
      const fallback = old.routes.find(route => route.shape === shape)
      return routeFor(shape, byShape.get(shape)!, held, tileType, visible.unseenCounts, candidateScoring, hand.melds.length,
        fallback && Number.isFinite(fallback.shanten)
          ? { distance: fallback.shanten + 1, usefulTypes: fallback.usefulTileTypes.filter(type => (visible.unseenCounts[type] ?? 0) > 0) } : undefined, availabilityCache)
    })
    const qualified = examples.filter(example => example.scenarios.some(scenario => scenario.basicPoints >= 8))
    const nearestQualifyingDistance = Math.min(...qualified.map(example => example.distance))
    const nearestQualifyingExamples = qualified.filter(example => example.distance === nearestQualifyingDistance).length
    const quality = qualityFor(examples, plans)
    const flexibility = routes.reduce((sum, route) => {
      if (route.distance === null || route.usefulTiles.length === 0) return sum
      const availability = route.usefulTiles.reduce((total, item) => total + item.unseen, 0)
      return sum + Math.max(0, 9 - route.distance) * 10 + Math.min(availability, 40) / 100
    }, 0)
    evaluated.set(tileType, {
      tile, tileType, routes,
      nearestQualifyingDistance: Number.isFinite(nearestQualifyingDistance) ? nearestQualifyingDistance : null,
      nearestQualifyingExamples, nearestQualifyingUsefulCopies: quality.qualifyingCopies, flexibility, quality,
      methodSupport: plans[0]?.methodSupport ?? 'conditional', planKeys: plans.map(plan => plan.key),
    })
  }
  const prior = computeBestMoveHint(hand, { prevailingWind: state.prevailingWind, seatWind: player.seatWind })?.recommendedDiscard
  const retained = new Set<TileTypeId>()
  const nearestChecked = Math.min(...[...evaluated.values()].map(item => item.nearestQualifyingDistance ?? Infinity))
  for (const examples of examplesByDiscard.values()) {
    for (const example of examples.filter(example => example.distance === nearestChecked && example.scenarios.some(scenario => scenario.basicPoints >= 8)))
      for (const tile of example.retainedTiles) retained.add(tile.type)
  }
  const preferences = new Map([...evaluated.values()].map(item => [item.tile, availabilityPreference(state, forSeat, item.tileType, get(held, item.tileType), visible.unseenCounts[item.tileType] ?? 0, retained.has(item.tileType))]))
  const discards = [...evaluated.values()].sort((a, b) => compareStrategicDiscards(a, b) ||
    (a.tile === prior ? -1 : b.tile === prior ? 1 : a.tileType.localeCompare(b.tileType)))
  // Reorder only equal strategic/method groups in their existing slots.
  // A pairwise conditional comparator could otherwise create sorting cycles.
  const processed = new Set<number>()
  for (let index = 0; index < discards.length; index++) {
    if (processed.has(index)) continue
    const first = discards[index]!
    if (first.nearestQualifyingDistance === null) continue
    const slots = discards.flatMap((item, slot) => !processed.has(slot) && compareStrategicDiscards(first, item) === 0 && first.methodSupport === item.methodSupport ? [slot] : [])
    const group = slots.map(slot => discards[slot]!).sort((a, b) => compareAvailabilityPreference(preferences.get(a.tile)!, preferences.get(b.tile)!))
    slots.forEach((slot, offset) => { discards[slot] = group[offset]!; processed.add(slot) })
  }
  const selected = discards[0]
  const scoredExamples = selected ? examplesByDiscard.get(selected.tileType)! : []
  const plans = selected ? plansByDiscard.get(selected.tileType)! : []
  const unknownCloser = partial && !!selected && work.some(item => !scored.has(item.key) &&
    [...item.distances.values()].some(distance => distance < (selected.nearestQualifyingDistance ?? Infinity)))
  const comparison = classifyStrategicDiscards(selected, discards, { partial, unknownCloser })
  const preferredOver = selected && discards.find(other => other.tile !== selected.tile && compareStrategicDiscards(selected, other) === 0 && selected.methodSupport === other.methodSupport && compareAvailabilityPreference(preferences.get(selected.tile)!, preferences.get(other.tile)!) < 0)
  const preference = selected && preferences.get(selected.tile)!
  const tieBreakExplanation = preferredOver && preference ? preference.isolatedHonour && preference.dead
    ? 'Among the checked strategic ties, release this isolated honour: no unseen copies remain to make a pair or pung, and no nearest checked scoring finish retains it.'
    : preference.potentialPungPoints < preferences.get(preferredOver.tile)!.potentialPungPoints
      ? 'Among the checked strategic ties, this preserves an honour whose available copies can still develop into a scoring pung. Whole-hand exclusions still apply.'
      : 'Among the checked strategic ties, visible-table safety evidence favours this discard. This is a defensive heuristic, not a guarantee against an opponent winning.' : undefined
  return {
    recommendedDiscard: selected?.tile, discards, searchDepth,
    scoredTargets: scored.size, generatedTargets: generated.targets.length, reachableTargets: work.length,
    scoreBudgetReached: work.length > scored.size, assumptions: ASSUMPTIONS,
    scoredExamples, generationBounded: generated.bounded, plans, comparison,
    ...(tieBreakExplanation ? { tieBreakExplanation } : {}),
    diagnostics: { scoringComplete: scored.size === work.length, generationComplete: !generated.bounded, budgetLimit: limit, refinementUsed, scenarioWork: scoringUnits,
      scoredScenarioWork: [...scored.keys()].reduce((sum, key) => sum + workUnits.get(key)!, 0),
      perDiscard: discardTypes.map(tileType => {
        const count = work.filter(item => item.distances.has(tileType)).length
        const checked = examplesByDiscard.get(tileType)!
        return { tileType, reachableTargets: count, scoredTargets: checked.length,
          qualifyingTargets: checked.filter(example => example.scenarios.some(scenario => scenario.basicPoints >= 8)).length, unscoredTargets: count - checked.length }
      }),
    },
    ...(options.includeDiscardExamples ? { discardExamples: discardTypes.map(tileType => ({ tileType, examples: examplesByDiscard.get(tileType)! })) } : {}),
  }
}

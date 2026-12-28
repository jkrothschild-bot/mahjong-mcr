import { FAN_REGISTRY } from '../scoring/registry.js'
import type { FanMatch } from '../scoring/types.js'
import type { TileTypeId } from '../tiles.js'
import type { StrategicScoredExample } from '../pre-tenpai.js'
import type { TargetShape } from './generate-targets.js'
import { fanPlanningMetadata } from '../scoring/planning-roles.js'

export type MethodSupport = 'bothMethods' | 'selfDrawOnly' | 'discardOnly' | 'conditional'

export interface StrategicScoringPlan {
  key: string
  shape: TargetShape
  fanMatches: FanMatch[]
  distance: number
  usefulTiles: { type: TileTypeId; unseen: number }[]
  retainedTiles: { type: TileTypeId; count: number }[]
  missingTiles: { type: TileTypeId; count: number; unseen: number }[]
  examples: StrategicScoredExample[]
  claimInvalidates: boolean
  methodSupport: MethodSupport
  coverage: 'complete' | 'partial'
  robustCopies: number
  qualifyingCopies: number
  bottleneck: number
  requiresConcealmentPoints: boolean
  claimConstraint: 'closedStructure' | 'concealmentPoints' | 'recheckScore'
}

// Presentation grouping, not a scoring/exclusion rule. Ordinary method
// awards and external winning events belong to the scenario, not to a
// buildable tile plan. The scorer remains the authority on all 81 fans.
const matchKey = (fan: FanMatch) => `${fan.fanId}:${fan.count}:${fan.variant ?? ''}`

export function structuralFans(matches: readonly FanMatch[]): FanMatch[] {
  return matches.filter(match => fanPlanningMetadata(match.fanId).planIdentity).map(match => ({ ...match }))
}

function planKey(matches: readonly FanMatch[]): string {
  const structural = structuralFans(matches)
  const anchors = structural.filter(match => FAN_REGISTRY[match.fanId]!.points >= 6)
  // A collection of small compatible fans is a plan in its own right. Do
  // not suppress it merely because no single fan is worth six or eight.
  const defining = anchors.length > 0 ? anchors : structural
  return defining.map(matchKey).sort().join('|') || 'ordinary-scenario'
}

export function supportFor(example: StrategicScoredExample): MethodSupport {
  const missing = example.missingTiles.map(tile => tile.type)
  const supported = (method: 'discard' | 'selfDraw') => missing.every(type =>
    example.scenarios.some(scenario => scenario.winningTileType === type && scenario.winMethod === method && scenario.basicPoints >= 8 && scenario.supportsPlan !== false))
  const discard = supported('discard')
  const draw = supported('selfDraw')
  if (discard && draw) return 'bothMethods'
  if (draw && example.scenarios.every(scenario => scenario.winMethod !== 'discard' || scenario.basicPoints < 8 || scenario.supportsPlan === false)) return 'selfDrawOnly'
  if (discard && example.scenarios.every(scenario => scenario.winMethod !== 'selfDraw' || scenario.basicPoints < 8 || scenario.supportsPlan === false)) return 'discardOnly'
  return 'conditional'
}

export function bottleneckFor(example: StrategicScoredExample): number {
  // A discrete scarcity comparison, explicitly not a draw/win probability.
  // Requiring two of three unseen copies is more restrictive than one of
  // four. A complete missing multiset is compared, never a useful-tile union.
  return Math.max(0, ...example.missingTiles.map(tile => tile.count / Math.max(1, tile.unseen)))
}

export function comparePlans(a: StrategicScoringPlan, b: StrategicScoringPlan): number {
  return a.distance - b.distance || b.robustCopies - a.robustCopies ||
    b.qualifyingCopies - a.qualifyingCopies || a.bottleneck - b.bottleneck || a.key.localeCompare(b.key)
}

export function deriveScoringPlans(examples: readonly StrategicScoredExample[], partial: boolean, meldsLength: number): StrategicScoringPlan[] {
  // Scenario arrays are shared by the cloned plan examples. Compute each
  // fan identity once in this call; retain no mutable cross-hand cache.
  const identities = new Map<readonly FanMatch[], string>()
  const identity = (matches: readonly FanMatch[]) => {
    let value = identities.get(matches)
    if (value === undefined) { value = planKey(matches); identities.set(matches, value) }
    return value
  }
  const buckets = new Map<string, { shape: TargetShape; matches: FanMatch[]; examples: StrategicScoredExample[] }>()
  for (const example of examples) {
    const qualifying = example.scenarios.filter(scenario => scenario.basicPoints >= 8)
    for (const scenario of qualifying) {
      const shape = scenario.winningShape ? scenario.winningShape.specialShape ?? 'standard' : example.shape
      const key = `${shape}:${identity(scenario.fanMatches)}`
      const bucket = buckets.get(key) ?? { shape, matches: structuralFans(scenario.fanMatches), examples: [] }
      if (!bucket.examples.includes(example)) bucket.examples.push(example)
      buckets.set(key, bucket)
    }
  }
  return [...buckets].map(([key, bucket]): StrategicScoringPlan => {
    const distance = Math.min(...bucket.examples.map(example => example.distance))
    const nearest = bucket.examples.filter(example => example.distance === distance).map(example => ({ ...example,
      scenarios: example.scenarios.map(scenario => ({ ...scenario, supportsPlan: scenario.basicPoints >= 8 &&
        `${scenario.winningShape ? scenario.winningShape.specialShape ?? 'standard' : example.shape}:${identity(scenario.fanMatches)}` === key })),
    }))
      .sort((a, b) => Number(supportFor(b) === 'bothMethods') - Number(supportFor(a) === 'bothMethods') || bottleneckFor(a) - bottleneckFor(b) ||
        a.missingTiles.map(tile => `${tile.type}:${tile.count}`).join().localeCompare(b.missingTiles.map(tile => `${tile.type}:${tile.count}`).join()))
    const representative = nearest[0]!
    const useful = new Map<TileTypeId, number>()
    const robust = new Map<TileTypeId, number>()
    for (const example of nearest) for (const tile of example.missingTiles) {
      if (example.scenarios.some(scenario => scenario.winningTileType === tile.type && scenario.supportsPlan)) useful.set(tile.type, tile.unseen)
      if (supportFor(example) === 'bothMethods') robust.set(tile.type, tile.unseen)
    }
    const retainedTiles = representative.retainedTiles.map(tile => ({ type: tile.type,
      count: Math.min(...nearest.map(example => example.retainedTiles.find(other => other.type === tile.type)?.count ?? 0)),
    })).filter(tile => tile.count > 0)
    const supports = new Set(nearest.map(supportFor))
    const methodSupport = supports.size === 1 ? [...supports][0]! : 'conditional'
    // Only name structural contributions common to every represented
    // qualifying scenario. Minor scoring variations remain in worked examples.
    const matchingScenarios = nearest.flatMap(example => example.scenarios.filter(scenario => scenario.basicPoints >= 8 &&
      `${scenario.winningShape ? scenario.winningShape.specialShape ?? 'standard' : example.shape}:${identity(scenario.fanMatches)}` === key))
    const fanMatches = bucket.matches.filter(match => matchingScenarios.length > 0 && matchingScenarios.every(scenario =>
      scenario.fanMatches.some(other => matchKey(other) === matchKey(match))))
    const claimInvalidates = bucket.shape === 'sevenPairs' || bucket.shape === 'thirteenOrphans' || bucket.shape === 'honorsAndKnittedTiles' ||
      (bucket.shape === 'knittedStraight' && meldsLength >= 1)
    const requiresConcealmentPoints = matchingScenarios.some(scenario => scenario.fanMatches.some(match => fanPlanningMetadata(match.fanId).requiresClosedHand))
    return {
      key, shape: bucket.shape, fanMatches, distance,
      usefulTiles: [...useful].sort(([a], [b]) => a.localeCompare(b)).map(([type, unseen]) => ({ type, unseen })),
      retainedTiles, missingTiles: representative.missingTiles, examples: nearest.map(example => ({ ...example, shape: bucket.shape })),
      claimInvalidates, requiresConcealmentPoints,
      claimConstraint: claimInvalidates ? 'closedStructure' : requiresConcealmentPoints ? 'concealmentPoints' : 'recheckScore',
      methodSupport, coverage: partial ? 'partial' : 'complete',
      robustCopies: [...robust.values()].reduce((a, b) => a + b, 0),
      qualifyingCopies: [...useful.values()].reduce((a, b) => a + b, 0), bottleneck: bottleneckFor(representative),
    }
  }).sort(comparePlans)
}

import { fanMetaForMatch, typeIdOfInstance, type Hand, type PreTenpaiAnalysis, type StrategicRoute, type StrategicScoringPlan, type TileTypeId } from '@mahjong-mcr/engine'
import { tileDisplayName } from '../board/tileNames.js'

export const STRATEGIC_SHAPE_LABEL: Record<StrategicRoute['shape'], string> = {
  standard: 'Four groups and a pair', sevenPairs: 'Seven Pairs', thirteenOrphans: 'Thirteen Orphans',
  honorsAndKnittedTiles: 'Honours and Knitted Tiles', knittedStraight: 'Knitted Straight',
}

export type ScoredExample = NonNullable<PreTenpaiAnalysis['scoredExamples']>[number]
export type ScoredScenario = ScoredExample['scenarios'][number]

export function selectedStrategy(analysis: PreTenpaiAnalysis) {
  return analysis.discards.find(item => item.tile === analysis.recommendedDiscard)
}

export function primaryStrategy(analysis: PreTenpaiAnalysis) {
  const selected = selectedStrategy(analysis)
  if (!selected) return undefined
  // The engine owns plan order. This fallback only supports older saved/test
  // analysis payloads which predate scored plans.
  if (analysis.plans !== undefined) {
    const primary = analysis.plans[0]
    return primary ? selected.routes.find(route => route.shape === primary.shape) : selected.routes.toSorted((a, b) =>
      (a.distance ?? Infinity) - (b.distance ?? Infinity))[0]
  }
  const qualified = (analysis.scoredExamples ?? []).filter(example => example.scenarios.some(scenario => scenario.basicPoints >= 8))
  if (qualified.length > 0) {
    const distance = Math.min(...qualified.map(example => example.distance))
    const nearest = qualified.filter(example => example.distance === distance)
    return selected.routes.toSorted((a, b) =>
      nearest.filter(example => example.shape === b.shape).length - nearest.filter(example => example.shape === a.shape).length)[0]
  }
  return selected.routes.toSorted((a, b) =>
    (b.completedExamples > 0 ? 1 : 0) - (a.completedExamples > 0 ? 1 : 0) ||
    (a.distance ?? Infinity) - (b.distance ?? Infinity) || b.completedExamples - a.completedExamples)[0]
}

export function primaryExamples(analysis: PreTenpaiAnalysis): ScoredExample[] {
  const plan = supportedPlans(analysis)[0]
  if (plan) {
    // Several scoring ideas can share one interchangeable collection task.
    // Combine them only when every concrete finish retains the same multiset.
    const family = (analysis.scoredExamples ?? []).filter(example => example.shape === plan.shape && example.distance === plan.distance &&
      example.scenarios.some(scenario => scenario.basicPoints >= 8))
    const retained = multisetKey(plan.examples[0]?.retainedTiles ?? [])
    return family.length > 0 && family.every(example => multisetKey(example.retainedTiles) === retained) ? family : plan.examples
  }
  const primary = primaryStrategy(analysis)
  const checked = (analysis.scoredExamples ?? []).filter(example => example.shape === primary?.shape)
  const qualifying = checked.filter(example => example.scenarios.some(scenario => scenario.basicPoints >= 8))
  const pool = qualifying.length > 0 ? qualifying : checked
  const nearest = Math.min(...pool.map(example => example.distance))
  return pool.filter(example => example.distance === nearest)
}

/** Preserve engine order; a defensive evidence check prevents an incomplete
 * payload from turning a structural possibility into a scored claim. */
export function supportedPlans(analysis: PreTenpaiAnalysis): StrategicScoringPlan[] {
  return (analysis.plans ?? []).filter(plan => plan.examples.some(example =>
    example.scenarios.some(scenario => scenario.basicPoints >= 8 && scenario.supportsPlan !== false)))
}

/** Choose a second card from the engine's order. A nearby plan that works
 * with either winning method can be more useful than another restricted one. */
export function featuredPlans(analysis: PreTenpaiAnalysis): StrategicScoringPlan[] {
  const [main, ...others] = supportedPlans(analysis)
  if (!main) return []
  const nearby = others.filter(plan => plan.distance <= main.distance + 1 && scoringPlanName(plan) !== scoringPlanName(main))
  const flexible = main.methodSupport !== 'bothMethods' && nearby.find(plan =>
    plan.methodSupport === 'bothMethods' && (!plan.claimInvalidates || main.claimInvalidates))
  const claimable = main.claimInvalidates && nearby.find(plan =>
    plan.distance === main.distance && !plan.claimInvalidates && !plan.requiresConcealmentPoints)
  const alternative = flexible || claimable || nearby[0]
  return alternative ? [main, alternative] : [main]
}

export function scoringPlanName(plan: StrategicScoringPlan): string {
  return plan.fanMatches.map(fan => `${fanMetaForMatch(fan).name}${fan.count > 1 ? ` ×${fan.count}` : ''}`).join(' + ') || STRATEGIC_SHAPE_LABEL[plan.shape]
}

export function representativePlanFinish(plan: StrategicScoringPlan) {
  for (const example of plan.examples) {
    const group = groupScoredExamples([example]).find(item =>
      ((item.discard?.basicPoints ?? 0) >= 8 && item.discard?.supportsPlan !== false) ||
      ((item.selfDraw?.basicPoints ?? 0) >= 8 && item.selfDraw?.supportsPlan !== false))
    if (group) return { example, group, finish: group.finishes[0]! }
  }
  return undefined
}

export interface RetainedBlock {
  kind: 'Pair' | 'Chow' | 'Pung' | 'Knitted tiles' | 'Other tiles'
  retained: { type: TileTypeId; count: number }[]
  missing: { type: TileTypeId; count: number }[]
}

/** Partition one scorer-selected decomposition, consuming every retained
 * copy once. The pair cannot silently reuse a copy already in a chow.
 * Knitted Straight's decomposition covers only its remainder; the unassigned
 * tiles below therefore stay visible as the knitted block. */
export function retainedBlocks(example: ScoredExample): RetainedBlock[] {
  const scenario = example.scenarios.find(item => item.basicPoints >= 8 && item.supportsPlan !== false) ?? example.scenarios[0]
  const shape = scenario?.winningShape
  if (!shape?.decomposition) return []
  const available = new Map(example.retainedTiles.map(tile => [tile.type, tile.count]))
  const blocks: RetainedBlock[] = []
  const consume = (kind: RetainedBlock['kind'], tiles: readonly TileTypeId[]) => {
    const retained = new Map<TileTypeId, number>()
    const missing = new Map<TileTypeId, number>()
    for (const type of tiles) {
      const count = available.get(type) ?? 0
      if (count > 0) { retained.set(type, (retained.get(type) ?? 0) + 1); available.set(type, count - 1) }
      else missing.set(type, (missing.get(type) ?? 0) + 1)
    }
    blocks.push({ kind, retained: [...retained].map(([type, count]) => ({ type, count })), missing: [...missing].map(([type, count]) => ({ type, count })) })
  }
  consume('Pair', [shape.decomposition.pair, shape.decomposition.pair])
  for (const set of shape.decomposition.sets) consume(set.type === 'chow' ? 'Chow' : 'Pung', set.tiles)
  const remainder = [...available].filter(([, count]) => count > 0).map(([type, count]) => ({ type, count }))
  if (remainder.length > 0) blocks.push({ kind: shape.specialShape === 'knittedStraight' ? 'Knitted tiles' : 'Other tiles', retained: remainder, missing: [] })
  return blocks
}

export function compactTiles(tiles: readonly { type: TileTypeId; count: number }[]): string {
  const suited = new Map<string, string[]>()
  const honours: string[] = []
  for (const tile of tiles) {
    const match = /^([CDB])([1-9])$/.exec(tile.type)
    if (match && tile.count === 1) {
      const ranks = suited.get(match[1]!) ?? []
      ranks.push(match[2]!)
      suited.set(match[1]!, ranks)
    } else honours.push(`${tile.count > 1 ? `${tile.count} × ` : ''}${tileDisplayName(tile.type)}`)
  }
  const suitName: Record<string, string> = { C: 'Characters', D: 'Dots', B: 'Bamboo' }
  return [...suited].map(([suit, ranks]) => `${ranks.join(', ')} ${suitName[suit]}`).concat(honours).join('; ')
}

const multisetKey = (items: readonly { type: TileTypeId; count: number }[]) =>
  items.map(item => `${item.type}:${item.count}`).sort().join('|')

/** A useful-tile union is not itself a finish. Only advertise arbitrary
 * subsets when each member of that finite family is actually evidenced. */
export function interchangeableDrawCount(analysis: PreTenpaiAnalysis, examples = primaryExamples(analysis)): number | undefined {
  if (analysis.scoreBudgetReached || analysis.generationBounded !== false || examples.length === 0) return undefined
  const first = examples[0]!
  const count = first.missingTiles.length
  if (count === 0 || examples.some(example =>
    multisetKey(example.retainedTiles) !== multisetKey(first.retainedTiles) ||
    example.missingTiles.length !== count || example.missingTiles.some(tile => tile.count !== 1) ||
    !example.scenarios.some(scenario => scenario.basicPoints >= 8))) return undefined
  const union = new Set(examples.flatMap(example => example.missingTiles.map(tile => tile.type)))
  let combinations = 1
  for (let i = 1; i <= count; i++) combinations = combinations * (union.size - count + i) / i
  const distinctSets = new Set(examples.map(example => multisetKey(example.missingTiles)))
  return distinctSets.size === combinations ? count : undefined
}

export function retainedCommonTo(examples: readonly ScoredExample[]) {
  if (examples.length === 0) return []
  return examples[0]!.retainedTiles.map(tile => ({
    type: tile.type,
    count: Math.min(...examples.map(example => example.retainedTiles.find(other => other.type === tile.type)?.count ?? 0)),
  })).filter(tile => tile.count > 0)
}

export function handCounts(hand: Hand, discarded?: number): Record<TileTypeId, number> {
  const result: Record<TileTypeId, number> = {}
  for (const tile of hand.concealedTiles) {
    if (tile === discarded) continue
    const type = typeIdOfInstance(tile)
    result[type] = (result[type] ?? 0) + 1
  }
  return result
}

export function availableChows(counts: Readonly<Record<TileTypeId, number>>): TileTypeId[][] {
  const result: TileTypeId[][] = []
  for (const suit of ['C', 'D', 'B']) for (let rank = 1; rank <= 7; rank++) {
    const chow = [rank, rank + 1, rank + 2].map(value => `${suit}${value}`)
    if (chow.every(type => (counts[type] ?? 0) > 0)) result.push(chow)
  }
  return result
}

export function chowComparison(analysis: PreTenpaiAnalysis, hand?: Hand) {
  const selected = selectedStrategy(analysis)
  if (!selected || !hand) return undefined
  const kept = availableChows(handCounts(hand, selected.tile))
  const alternatives = analysis.discards.filter(other => other.tile !== selected.tile &&
    other.nearestQualifyingDistance === selected.nearestQualifyingDistance &&
    other.nearestQualifyingExamples === selected.nearestQualifyingExamples).map(other => {
      const alternatives = availableChows(handCounts(hand, other.tile))
      return { other, preserved: kept.filter(chow => !alternatives.some(value => value.join() === chow.join())) }
    }).filter(item => item.preserved.length > 0).sort((a, b) => b.preserved.length - a.preserved.length)
  return alternatives[0]
}

function scoreKey(scenario: ScoredScenario | undefined) {
  return scenario ? `${scenario.basicPoints}:${scenario.fanMatches.map(fan => `${fan.fanId}/${fan.count}/${fan.variant ?? ''}`).sort().join(',')}` : 'unchecked'
}

export interface ScoredGroup {
  key: string
  discard?: ScoredScenario
  selfDraw?: ScoredScenario
  finishes: { example: ScoredExample; finalTiles: TileTypeId[] }[]
}

/** Methods and final-tile conditions are grouped from actual scorer output,
 * never inferred by assigning a score range's endpoints to winning methods. */
export function groupScoredExamples(examples: readonly ScoredExample[]): ScoredGroup[] {
  const groups = new Map<string, ScoredGroup>()
  for (const example of examples) {
    const winningTypes = [...new Set(example.scenarios.map(scenario => scenario.winningTileType))]
    for (const type of winningTypes) {
      const discard = example.scenarios.find(scenario => scenario.winningTileType === type && scenario.winMethod === 'discard')
      const selfDraw = example.scenarios.find(scenario => scenario.winningTileType === type && scenario.winMethod === 'selfDraw')
      const key = `${scoreKey(discard)}|${scoreKey(selfDraw)}`
      const group = groups.get(key) ?? { key, discard, selfDraw, finishes: [] }
      const finish = group.finishes.find(finish => finish.example === example)
      if (finish) finish.finalTiles.push(type)
      else group.finishes.push({ example, finalTiles: [type] })
      groups.set(key, group)
    }
  }
  return [...groups.values()].sort((a, b) => b.finishes.length - a.finishes.length)
}

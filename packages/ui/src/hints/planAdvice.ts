import { combinations3, fanMetaForMatch, fanPlanningMetadata, pointsForFanMatch, type StrategicScoringPlan, type TileTypeId } from '@mahjong-mcr/engine'
import { representativePlanFinish, type ScoredExample, type ScoredScenario } from './strategicPresentation.js'

type Missing = ScoredExample['missingTiles'][number]
const supports = (s?: ScoredScenario) => !!s && s.basicPoints >= 8 && s.supportsPlan !== false

// Highlight the runs in an already awarded straight. The scorer supplies the
// arrangement and award. Only use an unambiguous run for a teaching cue.
function straightTiles(scenario: ScoredScenario): Set<TileTypeId> | undefined {
  const straight = scenario.fanMatches.find(fan => fan.fanId === 28 || fan.fanId === 39)
  if (!straight) return
  const chows = scenario.winningShape?.decomposition?.sets.filter(set => set.type === 'chow') ?? []
  const runs = combinations3(chows).filter(trio => {
    const starts = trio.map(set => set.tiles[0]![1]).sort().join('')
    const suits = new Set(trio.map(set => set.tiles[0]![0]))
    return starts === '147' && suits.size === (straight.fanId === 39 ? 3 : 1)
  })
  if (runs.length !== 1) return
  return new Set(runs[0]!.flatMap(set => set.tiles))
}

function tileAdvice(plan: StrategicScoringPlan, example: ScoredExample, scenario: ScoredScenario) {
  const examples = plan.examples.filter(item => item.scenarios.some(supports))
  const common: Missing[] = []
  const other: Missing[] = []
  const runs = straightTiles(scenario)
  for (const tile of example.missingTiles) {
    if (tile.unseen < tile.count) continue
    const shared = Math.min(...examples.map(item => item.missingTiles.find(m => m.type === tile.type)?.count ?? 0))
    const count = runs ? Number(runs.has(tile.type) && tile.count === 1) : shared
    if (count > 0) common.push({ ...tile, count })
    if (tile.count > count) other.push({ ...tile, count: tile.count - count })
  }
  const alternatives = examples.filter(item => item !== example)
  const extras = alternatives.map(item => item.missingTiles.filter(tile =>
    tile.unseen >= tile.count && !common.some(m => m.type === tile.type && m.count >= tile.count)))
  const singleChoice = !runs && other.length === 1 && extras.length > 0 && extras.every(set => set.length === 1 && set[0]!.count === 1)
    && other[0]!.count === 1 && common.reduce((sum, tile) => sum + tile.count, 0) === example.distance - 1
  const choices = singleChoice ? [...new Set([other[0]!, ...extras.map(set => set[0]!)].map(tile => tile.type))] : []
  return {
    priority: common,
    other,
    choices,
    alternatives: alternatives.length > 0,
    straight: !!runs && common.some(tile => runs.has(tile.type)),
    useful: new Set(examples.flatMap(item => item.missingTiles.filter(tile => tile.unseen >= tile.count).map(tile => tile.type))),
  }
}

function claimAdvice(plan: StrategicScoringPlan, scenario: ScoredScenario, structural: number) {
  if (plan.claimInvalidates) return plan.shape === 'knittedStraight'
    ? 'No more melds. Knitted Straight has room for only one group outside the knitted tiles.'
    : 'Keep it closed. A chow, pung or exposed kong rules out this hand.'
  const closed = scenario.fanMatches.filter(fan => fanPlanningMetadata(fan.fanId).requiresClosedHand)
  const closedPoints = closed.reduce((sum, fan) => sum + pointsForFanMatch(fan), 0)
  if (closedPoints && scenario.basicPoints - closedPoints < 8)
    return 'Keep it concealed. This finish needs the bonus to reach 8.'
  if (plan.shape === 'knittedStraight') return 'Only one group can be claimed. Check that it fits the knitted hand.'
  if (plan.fanMatches.some(fan => fanPlanningMetadata(fan.fanId).requiresClosedHand))
    return 'Keep it concealed to preserve this pattern. Recheck the score before claiming.'
  if (plan.fanMatches.some(fan => fan.fanId === 53))
    return 'Melded Hand needs four exposed groups and a discard win. Check the score before claiming.'
  if (structural >= 8) {
    const anchor = plan.fanMatches.find(fan => pointsForFanMatch(fan) >= 8 && !fanPlanningMetadata(fan.fanId).requiresClosedHand)
    const basis = anchor ? fanMetaForMatch(anchor).name : 'These patterns'
    const claim = plan.fanMatches.some(fan => fan.fanId === 63) ? 'a matching chow' : 'a matching meld'
    return `${basis} ${anchor ? 'reaches' : 'reach'} 8 without concealment points. Consider ${claim} if it keeps the pattern.`
  }
  return 'Check the score before claiming. The winning tile or method can change the points.'
}

export function planAdvice(plan: StrategicScoringPlan) {
  const result = representativePlanFinish(plan)
  if (!result) return
  const { example, group, finish } = result
  const scenario = supports(group.discard) ? group.discard! : group.selfDraw!
  const structural = plan.fanMatches.filter(fan => {
    const meta = fanPlanningMetadata(fan.fanId)
    return meta.planIdentity && !meta.ordinaryMethodDependent && !meta.requiresClosedHand
  })
  const subtotal = structural.reduce((sum, fan) => sum + pointsForFanMatch(fan), 0)
  const tiles = tileAdvice(plan, example, scenario)
  return {
    ...tiles, plan, group, finalTile: finish.finalTiles[0]!, subtotal,
    breakdown: structural.map(pointsForFanMatch).join(' + '),
    claim: claimAdvice(plan, scenario, subtotal),
  }
}

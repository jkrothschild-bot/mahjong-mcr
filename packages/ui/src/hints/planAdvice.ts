import { combinations3, fanMetaForMatch, fanPlanningMetadata, pointsForFanMatch, type StrategicScoringPlan, type TileTypeId } from '@mahjong-mcr/engine'
import { compactTiles, representativePlanFinish, type ScoredExample, type ScoredScenario } from './strategicPresentation.js'

import { tileDisplayName } from '../board/tileNames.js'
import { targetGroups } from './CoachTiles.js'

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

function development(example: ScoredExample, scenario: ScoredScenario, straight?: Set<TileTypeId>) {
  const groups = targetGroups(example, scenario)
  const pair = groups.find(group => group.label === 'Pair' && group.tiles.every(tile => !tile.missing))
  const pung = groups.find(group => group.label === 'Pung' && group.tiles.some(tile => tile.missing))
  const keptPung = groups.find(group => group.label === 'Pung' && group.tiles.every(tile => !tile.missing))
  const name = (group: typeof groups[number]) => tileDisplayName(group.tiles[0]!.type)
  if (straight) {
    const needed = example.missingTiles.filter(tile => straight.has(tile.type))
    if (needed.length) return `Build the straight with ${compactTiles(needed)}.`
  }
  if (example.shape === 'sevenPairs') return 'Match your single tiles to make seven pairs.'
  if (example.shape === 'thirteenOrphans') return 'Keep one of each terminal and honour, plus a pair.'
  if (example.shape === 'honorsAndKnittedTiles') return 'Keep the honours and spaced runs in each suit.'
  if (example.shape === 'knittedStraight') return 'Build three spaced runs, a group and a pair.'
  if (pung && keptPung) return `Keep your ${name(keptPung)} pung and build another with ${name(pung)}.`
  if (pung) return `Build a pung of ${name(pung)}.`
  if (pair && groups.some(group => group.label === 'Chow')) return `Keep your ${name(pair)} pair and finish the chows.`
  const chow = groups.find(group => group.label === 'Chow' && group.tiles.some(tile => tile.missing))
  if (chow) return `Complete the run of ${compactTiles(chow.tiles.map(tile => ({ type: tile.type, count: 1 })))}.`
  if (keptPung) return `Keep your ${name(keptPung)} pung and finish the pair.`
  return 'Keep these groups together as you draw.'
}

function claimAdvice(plan: StrategicScoringPlan, scenario: ScoredScenario, structural: number): { claim?: string; warning?: string } {
  if (plan.claimInvalidates) {
    const warning = plan.shape === 'knittedStraight'
      ? 'No more melds. Knitted Straight has room for only one group outside the knitted tiles.'
      : 'Keep it closed. A chow, pung or exposed kong rules out this hand.'
    return { claim: warning, warning }
  }
  const closed = scenario.fanMatches.filter(fan => fanPlanningMetadata(fan.fanId).requiresClosedHand)
  const closedPoints = closed.reduce((sum, fan) => sum + pointsForFanMatch(fan), 0)
  if (closedPoints && scenario.basicPoints - closedPoints < 8)
    return { claim: 'Keep concealed to reach 8.', warning: 'Pass on meld claims. This finish needs the concealed hand bonus.' }
  if (plan.shape === 'knittedStraight') {
    const warning = 'Only claim the group outside the knitted tiles.'
    return { claim: warning, warning }
  }
  if (plan.fanMatches.some(fan => fanPlanningMetadata(fan.fanId).requiresClosedHand))
    return { claim: 'Keep concealed to preserve this pattern.', warning: 'Pass on meld claims to keep this pattern.' }
  if (plan.fanMatches.some(fan => fan.fanId === 53))
    return { claim: 'Melded Hand needs four exposed groups and a discard win.', warning: 'For Melded Hand, expose all four groups and win on a discard.' }
  if (structural >= 8) {
    const anchor = plan.fanMatches.find(fan => pointsForFanMatch(fan) >= 8 && !fanPlanningMetadata(fan.fanId).requiresClosedHand)
    const basis = anchor ? fanMetaForMatch(anchor).name : 'These patterns'
    const claim = plan.fanMatches.some(fan => fan.fanId === 63) ? 'a matching chow' : 'a matching meld'
    return { claim: `${basis} ${anchor ? 'reaches' : 'reach'} 8. You can consider ${claim}.` }
  }
  return {}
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
  const useful = new Set(plan.examples.flatMap(item => item.missingTiles
    .filter(tile => tile.unseen >= tile.count).map(tile => tile.type)))
  return {
    plan, example, group, finish, scenario, useful,
    development: development(example, scenario, straightTiles(scenario)),
    ...claimAdvice(plan, scenario, subtotal),
  }
}

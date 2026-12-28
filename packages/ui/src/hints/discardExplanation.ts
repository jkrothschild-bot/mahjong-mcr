import { fanMetaForMatch, pungValueOf, type GameState, type Hand, type PreTenpaiAnalysis, type Seat, type TileTypeId } from '@mahjong-mcr/engine'
import { tileDisplayName } from '../board/tileNames.js'
import { compactTiles, handCounts, representativePlanFinish, retainedBlocks, selectedStrategy, supportedPlans } from './strategicPresentation.js'

const isHonour = (type: TileTypeId) => /^(W[ESWN]|D[RGW])$/.test(type)

export function discardPlanExplanation(analysis: PreTenpaiAnalysis, hand?: Hand): string | undefined {
  const selected = selectedStrategy(analysis)
  const plans = supportedPlans(analysis).slice(0, 2)
  if (!selected || plans.length === 0) return undefined
  const name = tileDisplayName(selected.tileType)
  const examples = plans.flatMap(plan => plan.examples.filter(example => example.scenarios.some(scenario =>
    scenario.basicPoints >= 8 && scenario.supportsPlan !== false)))
  // All Chows is evidenced by the scored plan, not inferred from a few
  // suited blocks. Its no-honours requirement is mcr_EN.pdf §3.8.1, fan63.
  if (isHonour(selected.tileType) && plans.every(plan => plan.fanMatches.some(fan => fan.fanId === 63))) {
    return 'The leading checked plans use All Chows, which uses no honours. All honours must eventually leave the hand for those plans; this discard starts that process.'
  }
  const counts = hand ? handCounts(hand) : undefined
  const targetsKnown = examples.length > 0 && examples.every(example => example.targetCounts !== undefined)
  if (targetsKnown && examples.every(example => !example.targetCounts!.some(tile => tile.type === selected.tileType))) {
    return `${name} is not used in the leading checked finishes. Discarding it preserves the tiles those scoring plans need.`
  }
  if (counts && targetsKnown && examples.every(example =>
    (example.targetCounts!.find(tile => tile.type === selected.tileType)?.count ?? 0) < (counts[selected.tileType] ?? 0))) {
    return `You have more copies of ${name} than the leading checked finishes need. Release one while keeping the copies used in those plans.`
  }
  const example = representativePlanFinish(plans[0]!)?.example
  const blocks = example ? retainedBlocks(example).filter(block => block.retained.length > 0)
    .toSorted((a, b) => b.retained.reduce((sum, tile) => sum + tile.count, 0) - a.retained.reduce((sum, tile) => sum + tile.count, 0)).slice(0, 2) : []
  if (blocks.length > 0) return `Discarding ${name} leaves ${blocks.map(block => `${compactTiles(block.retained)} for a ${block.kind.toLowerCase()}`).join(' and ')} in one checked finish.`
  return `The checked ${plans[0]!.shape === 'sevenPairs' ? 'Seven Pairs' : 'scoring'} plan retains ${compactTiles(plans[0]!.retainedTiles.slice(0, 4))}. This discard leaves those tiles available.`
}

/** Per-set potential comes from the shared rule-cited utility. Availability
 * is public evidence, never knowledge of opponents' hidden hands. */
export function honourPungExplanation(analysis: PreTenpaiAnalysis, hand: Hand | undefined, state: GameState | undefined, forSeat: Seat | undefined, unseen?: Readonly<Record<TileTypeId, number>>): string | undefined {
  const selected = selectedStrategy(analysis)
  if (!selected || !hand || !state || forSeat === undefined) return undefined
  const alternatives = [...(analysis.comparison?.equallyEffective ?? []), ...(analysis.comparison?.closeAlternatives ?? analysis.comparison?.alternatives ?? [])]
  const types = [...new Set([selected.tileType, ...alternatives.map(item => item.tileType)])].filter(isHonour)
  if (types.length === 0) return undefined
  const context = { prevailingWind: state.prevailingWind, seatWind: state.players[forSeat].seatWind }
  const groups = new Map<number, string[]>()
  for (const type of types) {
    const value = pungValueOf(type, context)
    const roles = value.fanIds.filter(id => id === 60 || id === 61).map(fanId => fanMetaForMatch({ fanId, count: 1 }).name.toLowerCase())
    const label = `${tileDisplayName(type)}${roles.length > 0 ? ` (${roles.join(' and ')})` : ''}`
    groups.set(value.points, [...(groups.get(value.points) ?? []), label])
  }
  const values = [...groups].map(([points, names]) => `${names.join(', ')}: ${points} point${points === 1 ? '' : 's'}${names.length > 1 ? ' each' : ''}`).join('; ')
  const dead = unseen ? types.filter(type => (handCounts(hand)[type] ?? 0) + (unseen[type] ?? 0) < 3) : []
  const special = supportedPlans(analysis)[0]?.shape
  const separateRoute = special === 'sevenPairs' ? 'Seven Pairs' : special === 'thirteenOrphans' ? 'Thirteen Orphans' : special === 'honorsAndKnittedTiles' ? 'Honours and Knitted Tiles' : undefined
  return `Potential pung value — ${values}. These points require pungs; they are not earned yet, and whole-hand exclusions apply.${separateRoute ? ` Pungs would be a different route from ${separateRoute}.` : ''}${dead.length > 0 ? ` Too few unseen copies remain to develop ${dead.map(tileDisplayName).join(' or ')} into a pung from your current tiles.` : ''}`
}

export function closeAlternativeReason(analysis: PreTenpaiAnalysis): string | undefined {
  const selected = selectedStrategy(analysis)
  const alternative = analysis.comparison?.closeAlternatives?.[0] ?? analysis.comparison?.alternatives[0]
  const other = analysis.discards.find(item => item.tile === alternative?.tile)
  if (!selected || !other) return undefined
  if (selected.nearestQualifyingDistance !== other.nearestQualifyingDistance) return undefined
  if (selected.quality && other.quality) {
    if (selected.quality.robustCopies > other.quality.robustCopies) return 'The suggestion keeps more checked finishing copies that work with either a discard win or self-draw.'
    if (selected.quality.qualifyingCopies > other.quality.qualifyingCopies) return 'The suggestion keeps more unseen finishing copies that reach eight in the checked examples.'
    if (selected.quality.bottleneck < other.quality.bottleneck) return 'The suggestion relies less on collecting scarce copies for a checked finish.'
    if (selected.quality.planDiversity > other.quality.planDiversity) return 'The suggestion preserves more checked scoring combinations at the same distance.'
  }
  if (selected.flexibility > other.flexibility) return 'The suggestion preserves more ways to develop the hand across the structures checked.'
  return undefined
}

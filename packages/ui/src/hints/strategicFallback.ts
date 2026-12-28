import type { PreTenpaiAnalysis, StrategicScoringPlan, TileTypeId } from '@mahjong-mcr/engine'
import { primaryExamples, scoringPlanName, supportedPlans, type ScoredExample } from './strategicPresentation.js'

type Method = ScoredExample['scenarios'][number]['winMethod']
type MissingTile = ScoredExample['missingTiles'][number]
const methods: Method[] = ['discard', 'selfDraw']
const qualifies = (scenario: ScoredExample['scenarios'][number]) => scenario.basicPoints >= 8 && scenario.supportsPlan !== false

interface FinishSupport {
  remaining: MissingTile[]
  distance: number
  commonMethods: Method[]
  minimumMethods: number
  qualifyingCopies: number
  bottleneck: number
}

/** Project one checked target after a specified draw, not a new search or
 * move ranking. Counts refer to public unseen copies, never draw odds. */
function finishSupport(example: ScoredExample, drawn?: TileTypeId): FinishSupport | undefined {
  if (example.missingTiles.length === 0 || example.missingTiles.some(tile => tile.count <= 0 || tile.unseen < tile.count)) return undefined
  const remaining = example.missingTiles.map(tile => ({ ...tile,
    count: tile.count - Number(tile.type === drawn), unseen: tile.unseen - Number(tile.type === drawn),
  })).filter(tile => tile.count > 0)
  if (remaining.length === 0) {
    // A discard-only completion is not a win when this tile is drawn.
    if (!example.scenarios.some(scenario => qualifies(scenario) && scenario.winMethod === 'selfDraw' && scenario.winningTileType === drawn)) return undefined
    return { remaining, distance: 0, commonMethods: ['selfDraw'], minimumMethods: 1, qualifyingCopies: 0, bottleneck: 0 }
  }
  const supports = remaining.map(tile => ({ tile, methods: methods.filter(method => example.scenarios.some(scenario =>
    qualifies(scenario) && scenario.winningTileType === tile.type && scenario.winMethod === method)) }))
  if (!supports.some(item => item.methods.length > 0)) return undefined
  return {
    remaining, distance: remaining.reduce((sum, tile) => sum + tile.count, 0),
    commonMethods: methods.filter(method => supports.every(item => item.methods.includes(method))),
    minimumMethods: Math.min(...supports.map(item => item.methods.length)),
    qualifyingCopies: supports.reduce((sum, item) => sum + (item.methods.length > 0 ? item.tile.unseen : 0), 0),
    bottleneck: Math.max(...remaining.map(tile => tile.count / tile.unseen)),
  }
}

function compareSupport(a: FinishSupport, b: FinishSupport): number {
  return a.distance - b.distance || b.commonMethods.length - a.commonMethods.length || b.minimumMethods - a.minimumMethods ||
    a.bottleneck - b.bottleneck || b.qualifyingCopies - a.qualifyingCopies
}

function competitive(candidate: FinishSupport, main: FinishSupport): boolean {
  if (candidate.distance === 0) return true // An evidenced immediate self-draw win.
  return candidate.distance <= main.distance && candidate.bottleneck <= main.bottleneck &&
    candidate.minimumMethods >= main.minimumMethods && main.commonMethods.every(method => candidate.commonMethods.includes(method)) &&
    // Fewer remaining draws is a concrete advantage. At equal distance,
    // do not trade the main finish for fewer live qualifying final tiles.
    (candidate.distance < main.distance || candidate.qualifyingCopies >= main.qualifyingCopies)
}

export interface StrategicFallback {
  plan: StrategicScoringPlan
  example: ScoredExample
  draw: TileTypeId
  remaining: MissingTile[]
  distance: number
  mainDistance: number
  commonMethods: Method[]
}

/** Offer at most one actionable pivot, across all scored combinations and
 * structures. A nearby structural estimate is not scoring evidence. A draw
 * shared by a checked main finish is not a reason to abandon that plan.
 * Absence means no meaningful pivot was established within this analysis;
 * it does not mean another strategy is impossible. */
export function strategicFallback(analysis: PreTenpaiAnalysis): StrategicFallback | undefined {
  const [mainPlan, ...alternatives] = supportedPlans(analysis)
  if (!mainPlan) return undefined
  // Hand plan can already combine scoring ideas into one collection task.
  // A draw in that displayed family is not a reason to switch strategies.
  const mainFinishes = primaryExamples(analysis).map(example => finishSupport(example)).filter((value): value is FinishSupport => !!value).sort(compareSupport)
  const main = mainFinishes[0]
  if (!main) return undefined
  const mainDraws = new Set(mainFinishes.flatMap(finish => finish.remaining.map(tile => tile.type)))
  const candidates: { result: StrategicFallback; support: FinishSupport; order: number }[] = []
  for (const [order, plan] of alternatives.entries()) {
    if (plan.key === mainPlan.key || scoringPlanName(plan) === scoringPlanName(mainPlan)) continue
    for (const example of plan.examples) for (const tile of example.missingTiles) {
      // Include second/third copies already held: the target's missing
      // multiplicity, not presence/absence in the hand, identifies a draw.
      if (mainDraws.has(tile.type) || tile.unseen <= 0) continue
      const afterDraw = finishSupport(example, tile.type)
      if (!afterDraw || !competitive(afterDraw, main)) continue
      candidates.push({ result: { plan, example, draw: tile.type, remaining: afterDraw.remaining,
        distance: afterDraw.distance, mainDistance: main.distance, commonMethods: afterDraw.commonMethods }, support: afterDraw, order })
    }
  }
  candidates.sort((a, b) => compareSupport(a.support, b.support) || a.order - b.order || a.result.draw.localeCompare(b.result.draw))
  return candidates[0]?.result
}

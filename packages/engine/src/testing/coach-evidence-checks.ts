// Independent reconstruction of displayed examples, shared by Vitest and the
// seeded CLI audit. This deliberately does not call the target scorer/cache.
import type { GameState } from '../game-state.js'
import { computePlayerVisibleTiles } from '../player-visible.js'
import { projectReadyHandDiscard } from '../ready-hand.js'
import type { PreTenpaiAnalysis, StrategicScoredExample } from '../pre-tenpai.js'
import { deriveWinLegalityContext } from '../scoring/derive-context.js'
import { scoreHand } from '../scoring/score-hand.js'
import { buildDeck, typeIdOfInstance, type TileTypeId } from '../tiles.js'
import { isWinningHand, ORDERED_STANDARD_TYPE_IDS } from '../win-detection.js'

const fanKey = (fans: readonly { fanId: number; count: number; variant?: string }[]) => fans.map(fan => `${fan.fanId}:${fan.count}:${fan.variant ?? ''}`).sort().join('|')

export interface CoachEvidenceCheck { errors: string[]; examples: number; scenarios: number; qualifyingExamples: number }

export function checkCoachExample(state: GameState, discardType: TileTypeId, example: StrategicScoredExample): CoachEvidenceCheck {
  const result: CoachEvidenceCheck = { errors: [], examples: 1, scenarios: 0, qualifyingExamples: 0 }
  const fail = (message: string) => result.errors.push(`${discardType}/${example.shape}: ${message}`)
  const tile = state.players[0].hand.concealedTiles.find(id => typeIdOfInstance(id) === discardType)
  if (tile === undefined) { fail('proposed discard is not held'); return result }
  const projected = projectReadyHandDiscard(state, 0, tile)
  const visible = computePlayerVisibleTiles(projected, 0)
  const originalVisible = computePlayerVisibleTiles(state, 0)
  const after = projected.players[0].hand.concealedTiles
  const used = new Set<number>()
  const concealed: number[] = []
  const counts: Record<string, number> = {}
  const retained: Record<string, number> = {}
  const missing: Record<string, number> = {}
  const incoming: Record<string, number[]> = {}
  for (const item of example.retainedTiles) {
    if (item.count <= 0 || !Number.isInteger(item.count)) fail(`invalid retained multiplicity for ${item.type}`)
    retained[item.type] = (retained[item.type] ?? 0) + item.count
    const copies = after.filter(id => typeIdOfInstance(id) === item.type && !used.has(id)).slice(0, item.count)
    if (copies.length !== item.count) fail(`retained ${item.type} copies are not in the projected hand`)
    for (const copy of copies) { used.add(copy); concealed.push(copy) }
    counts[item.type] = (counts[item.type] ?? 0) + item.count
  }
  for (const item of example.missingTiles) {
    if (item.count <= 0 || !Number.isInteger(item.count)) fail(`invalid missing multiplicity for ${item.type}`)
    missing[item.type] = (missing[item.type] ?? 0) + item.count
    if (item.unseen !== visible.unseenCounts[item.type] || item.unseen !== originalVisible.unseenCounts[item.type]) fail(`unseen evidence changed incorrectly for ${item.type}`)
    if (item.count > (visible.unseenCounts[item.type] ?? 0)) fail(`needs an unavailable ${item.type} copy`)
    const copies = buildDeck().filter(id => id < 136 && typeIdOfInstance(id) === item.type && !visible.knownIds.includes(id) && !used.has(id)).slice(0, item.count)
    if (copies.length !== item.count) fail(`cannot allocate real unseen copies of ${item.type}`)
    incoming[item.type] = copies
    for (const copy of copies) { used.add(copy); concealed.push(copy) }
    counts[item.type] = (counts[item.type] ?? 0) + item.count
  }
  for (const type of ORDERED_STANDARD_TYPE_IDS) {
    const held = after.filter(id => typeIdOfInstance(id) === type).length
    if ((retained[type] ?? 0) !== Math.min(counts[type] ?? 0, held)) fail(`retained multiset does not match target for ${type}`)
    if ((missing[type] ?? 0) !== Math.max(0, (counts[type] ?? 0) - held)) fail(`missing multiset does not match target for ${type}`)
  }
  if (example.distance !== Object.values(missing).reduce((sum, count) => sum + count, 0)) fail('distance does not include every required incoming copy')
  const melds = state.players[0].hand.melds
  if (concealed.length + 3 * melds.length !== 14) fail('completed hand has the wrong effective size')
  const all = [...concealed, ...melds.flatMap(meld => meld.tiles)]
  if (new Set(all).size !== all.length) fail('one physical tile is used twice')
  if (!isWinningHand(concealed, melds)) { fail('completed example is not a winning structure'); return result }
  const scenarios = new Set<string>()
  for (const scenario of example.scenarios) {
    const winningTile = incoming[scenario.winningTileType]?.[0]
    if (winningTile === undefined) { fail('final tile is not one of the missing copies'); continue }
    const key = `${scenario.winningTileType}:${scenario.winMethod}`
    if (scenarios.has(key)) fail('duplicate method/final-tile scenario')
    scenarios.add(key)
    const params = {
      concealedTiles: concealed, melds,
      ...deriveWinLegalityContext(projected, 0, scenario.winMethod, winningTile),
      isLastTileOfWall: false, isLastDiscardOfGame: false, wonOnKongReplacement: false,
    }
    const actual = scoreHand(params)
    if (actual.basicPoints !== scenario.basicPoints || fanKey(actual.fanMatches) !== fanKey(scenario.fanMatches)) fail(`scorer disagrees for ${key}: claimed ${scenario.basicPoints}, actual ${actual.basicPoints}`)
    if (scenario.winningShape?.decomposition && scenario.winningShape.specialShape === null) {
      const parse: Record<string, number> = { [scenario.winningShape.decomposition.pair]: 2 }
      for (const set of scenario.winningShape.decomposition.sets) for (const type of set.tiles) parse[type] = (parse[type] ?? 0) + 1
      if (ORDERED_STANDARD_TYPE_IDS.some(type => (parse[type] ?? 0) !== (counts[type] ?? 0))) fail('scored decomposition reuses or omits a pair/set tile')
    }
    result.scenarios++
  }
  for (const type of Object.keys(missing)) for (const method of ['discard', 'selfDraw']) if (!scenarios.has(`${type}:${method}`)) fail(`missing ${type}/${method} evidence`)
  result.qualifyingExamples = example.scenarios.some(scenario => scenario.basicPoints >= 8) ? 1 : 0
  return result
}

export function checkSelectedCoachEvidence(state: GameState, analysis: PreTenpaiAnalysis): CoachEvidenceCheck {
  const result: CoachEvidenceCheck = { errors: [], examples: 0, scenarios: 0, qualifyingExamples: 0 }
  const selected = analysis.discards.find(discard => discard.tile === analysis.recommendedDiscard)
  if (!selected) {
    if (analysis.recommendedDiscard !== undefined) result.errors.push('recommended physical tile has no candidate')
    return result
  }
  for (const example of analysis.scoredExamples ?? []) {
    const check = checkCoachExample(state, selected.tileType, example)
    result.errors.push(...check.errors)
    result.examples += check.examples; result.scenarios += check.scenarios; result.qualifyingExamples += check.qualifyingExamples
  }
  if (selected.nearestQualifyingDistance !== null && result.qualifyingExamples === 0) result.errors.push('qualifying recommendation has no supporting scored example')
  for (const plan of analysis.plans ?? []) {
    if (plan.examples.length === 0) result.errors.push(`plan ${plan.key} has no concrete finish`)
    for (const example of plan.examples) {
      const supports = example.scenarios.filter(scenario => scenario.supportsPlan !== false && scenario.basicPoints >= 8 && plan.fanMatches.every(fan => scenario.fanMatches.some(match => fanKey([match]) === fanKey([fan]))))
      if (supports.length === 0) result.errors.push(`plan ${plan.key} combines fan claims without one qualifying scenario`)
      for (const scenario of example.scenarios.filter(item => item.supportsPlan)) {
        if (scenario.basicPoints < 8 || !plan.fanMatches.every(fan => scenario.fanMatches.some(match => fanKey([match]) === fanKey([fan])))) result.errors.push(`plan ${plan.key} claims an unsupported winning method`)
      }
    }
    for (const item of plan.usefulTiles) if (item.unseen !== computePlayerVisibleTiles(state, 0).unseenCounts[item.type]) result.errors.push(`plan ${plan.key} miscounts useful copies`)
  }
  return result
}

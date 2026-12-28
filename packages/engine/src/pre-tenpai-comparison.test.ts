import { describe, expect, it } from 'vitest'
import { analyzePreTenpai } from './pre-tenpai.js'
import { computePlayerVisibleTiles } from './player-visible.js'
import { typeIdOfInstance } from './tiles.js'
import { activePhysicalTiles, exhaustCoachType, mixedChowsCoachState, targetedCoachPositions } from './testing/coach-audit-corpus.js'
import { suppliedHonourAdviceState } from './testing/discard-advice-fixtures.js'
import { buildScoringCoachState } from './testing/scoring-coach-fixtures.js'
import { northKnittedState } from './testing/pre-tenpai-corpus.js'

describe('discard comparison evidence on complete positions', () => {
  it('identifies all four reported honours as equal on checked metrics while preserving bounded coverage', () => {
    const state = suppliedHonourAdviceState()
    const original = JSON.stringify(state)
    const allTiles = activePhysicalTiles(state)
    expect(allTiles).toHaveLength(144)
    expect(new Set(allTiles).size).toBe(144)
    expect(state.wall.tiles).toHaveLength(85)
    expect(state.players[1].hand.melds[0]).toMatchObject({ kind: 'pung', exposure: 'exposed' })
    expect(state.players[1].hand.melds[0]!.tiles.map(typeIdOfInstance)).toEqual(['WW', 'WW', 'WW'])
    expect(state.players[1].discards.map(typeIdOfInstance)).toEqual(['WS'])
    const analysis = analyzePreTenpai(state, 0)
    const selected = analysis.discards[0]!
    expect(selected.tileType).toBe('WE')
    expect(selected.nearestQualifyingDistance).toBe(4)
    expect(analysis.comparison!.equallyEffective!.map(item => item.tileType).sort()).toEqual(['DG', 'DR', 'WN'])
    expect(analysis.comparison!.closeAlternatives).toEqual([])
    for (const type of ['DG', 'DR', 'WN']) {
      const alternative = analysis.discards.find(item => item.tileType === type)!
      expect(alternative.quality).toEqual(selected.quality)
      expect(alternative.flexibility).toBe(selected.flexibility)
      expect(alternative.methodSupport).toBe(selected.methodSupport)
      expect(alternative.nearestQualifyingDistance).toBe(selected.nearestQualifyingDistance)
    }
    expect(analysis.comparison!.partial).toBe(true)
    expect(analysis.comparison!.status).toBe('uncertain')
    const nearestPlans = analysis.plans!.filter(plan => plan.distance === 4)
    expect(nearestPlans.length).toBeGreaterThan(0)
    expect(nearestPlans.every(plan => plan.fanMatches.some(fan => fan.fanId === 63))).toBe(true)
    expect(nearestPlans.slice(0, 2).every(plan => plan.methodSupport === 'selfDrawOnly')).toBe(true)
    expect(nearestPlans.flatMap(plan => plan.examples).flatMap(example => example.scenarios)
      .filter(scenario => scenario.supportsPlan).every(scenario => scenario.winMethod === 'selfDraw')).toBe(true)
    expect(nearestPlans.flatMap(plan => plan.usefulTiles).map(tile => tile.type)).toEqual(expect.arrayContaining(['B5', 'C8']))
    expect(JSON.stringify(state)).toBe(original)
    expect(JSON.parse(JSON.stringify(analysis))).toEqual(analysis)
  }, 30000)

  it.each(['east', 'south'] as const)('retains existing honour-value tie breaking when the seat changes to %s', seatWind => {
    const state = suppliedHonourAdviceState()
    state.players[0].seatWind = seatWind
    const analysis = analyzePreTenpai(state, 0)
    // North is now an ordinary wind; East's 2/4-point potential is a
    // secondary preference, never an absolute requirement to retain it.
    expect(typeIdOfInstance(analysis.recommendedDiscard!)).toBe('WN')
    expect(analysis.comparison!.equallyEffective!.map(item => item.tileType).sort()).toEqual(['DG', 'DR', 'WE'])
  }, 30000)

  it.each([
    ['knitted-straight', 'C6', 'C9'],
    ['seven-pairs', 'DR', 'DW'],
  ] as const)('generalises exact ties to %s without equating different structures', (key, chosen, alternative) => {
    const state = targetedCoachPositions().find(position => position.key === key)!.state
    const analysis = analyzePreTenpai(state, 0)
    expect(typeIdOfInstance(analysis.recommendedDiscard!)).toBe(chosen)
    expect(analysis.comparison!.equallyEffective!.map(item => item.tileType)).toContain(alternative)
    expect(analysis.comparison!.closeAlternatives!.map(item => item.tileType)).not.toContain(alternative)
    expect(analysis.plans![0]!.shape).toBe(key === 'seven-pairs' ? 'sevenPairs' : 'knittedStraight')
  }, 30000)

  it('describes genuinely close copies as close rather than exact ties', () => {
    const analysis = analyzePreTenpai(mixedChowsCoachState(), 0)
    expect(analysis.discards[0]!.tileType).toBe('DR')
    expect(analysis.comparison!.equallyEffective).toEqual([])
    expect(analysis.comparison!.closeAlternatives!.map(item => item.tileType)).toContain('DW')
    expect(analysis.discards.find(item => item.tileType === 'DW')!.quality).not.toEqual(analysis.discards[0]!.quality)
  }, 30000)

  it('does not call equal finish counts equal when retained structures differ', () => {
    const analysis = analyzePreTenpai(northKnittedState(), 0)
    const chosen = analysis.discards[0]!
    const alternative = analysis.discards.find(item => item.tileType === 'C2')!
    expect(chosen.nearestQualifyingExamples).toBe(alternative.nearestQualifyingExamples)
    expect(chosen.quality).toEqual(alternative.quality)
    expect(chosen.flexibility).toBeGreaterThan(alternative.flexibility)
    expect(analysis.comparison!.equallyEffective!.map(item => item.tileType)).not.toContain('C2')
    expect(analysis.comparison!.closeAlternatives!.map(item => item.tileType)).toContain('C2')
  }, 30000)

  it('keeps both-method and self-draw-only alternatives distinct', () => {
    const analysis = analyzePreTenpai(buildScoringCoachState('C'), 0)
    const chosen = analysis.discards[0]!
    const selfDraw = analysis.discards.find(item => item.tileType === 'C6')!
    expect(chosen.methodSupport).toBe('bothMethods')
    expect(selfDraw.methodSupport).toBe('selfDrawOnly')
    expect(chosen.nearestQualifyingDistance).toBe(selfDraw.nearestQualifyingDistance)
    expect(analysis.comparison!.equallyEffective!.map(item => item.tileType)).not.toContain('C6')
  }, 30000)

  it('reassesses equality when an honour has no remaining unseen copies', () => {
    const state = exhaustCoachType(suppliedHonourAdviceState(), 'WE')
    expect(computePlayerVisibleTiles(state, 0).unseenCounts.WE).toBe(0)
    const analysis = analyzePreTenpai(state, 0, { includeDiscardExamples: true })
    expect(analysis.discards[0]!.tileType).toBe('WE')
    expect(analysis.comparison!.equallyEffective).toEqual([])
    expect(analysis.comparison!.closeAlternatives!.map(item => item.tileType).sort()).toEqual(['DG', 'DR', 'WN'])
    expect(analysis.discardExamples!.every(item => item.examples.every(example => example.missingTiles.every(tile => tile.type !== 'WE')))).toBe(true)
  }, 30000)

  it('never recommends collecting an exhausted suited type or more copies than remain unseen', () => {
    const state = exhaustCoachType(suppliedHonourAdviceState(), 'B5')
    expect(computePlayerVisibleTiles(state, 0).unseenCounts.B5).toBe(0)
    const analysis = analyzePreTenpai(state, 0, { includeDiscardExamples: true })
    expect(analysis.plans!.every(plan => plan.usefulTiles.every(tile => tile.type !== 'B5'))).toBe(true)
    for (const item of analysis.discardExamples!) for (const example of item.examples) {
      expect(example.missingTiles.every(tile => tile.type !== 'B5' && tile.count <= tile.unseen && tile.unseen > 0)).toBe(true)
    }
  }, 30000)
})

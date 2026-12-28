import { describe, expect, it } from 'vitest'
import { analyzePreTenpai } from './pre-tenpai.js'
import { northKnittedState, representativePreTenpaiStates } from './testing/pre-tenpai-corpus.js'
import { typeIdOfInstance } from './tiles.js'
import { buildScoringCoachState } from './testing/scoring-coach-fixtures.js'
import { scoreTarget } from './strategy/score-targets.js'
import { countsFromInstances } from './strategy/tile-counts.js'

describe('pre-tenpai strategic hand analysis', () => {
  it('finds the 21 verified knitted completions and prefers the flexible discard', () => {
    const state = northKnittedState()
    expect(state.wall.tiles.length).toBe(84)
    const result = analyzePreTenpai(state, 0)
    expect(result.generatedTargets).toBe(21)
    expect(result.scoredTargets).toBe(21)
    expect(typeIdOfInstance(result.recommendedDiscard!)).toBe('B6')
    const bamboo = result.discards.find(item => item.tileType === 'B6')!
    const characters = result.discards.find(item => item.tileType === 'C2')!
    expect(bamboo.nearestQualifyingExamples).toBe(21)
    expect(characters.nearestQualifyingExamples).toBe(21)
    expect(bamboo.nearestQualifyingDistance).toBe(5)
    expect(bamboo.routes.find(route => route.shape === 'standard')!.distance)
      .toBe(characters.routes.find(route => route.shape === 'standard')!.distance! - 1)
    expect(bamboo.routes.map(route => route.shape)).toHaveLength(5)
  })
  it('handles 30 representative positions with all five routes and stable tile identities', () => {
    const corpus = representativePreTenpaiStates()
    expect(corpus).toHaveLength(30)
    for (const { state } of corpus) {
      const result = analyzePreTenpai(state, 0)
      expect(state.players[0].hand.concealedTiles).toContain(result.recommendedDiscard)
      expect(result.discards.every(item => item.routes.length === 5)).toBe(true)
      expect(result.discards.every(item => item.tile === Math.min(...state.players[0].hand.concealedTiles.filter(tile => typeIdOfInstance(tile) === item.tileType)))).toBe(true)
    }
  }, 60000)
  it('uses public evidence but never opponent concealed identities', () => {
    const state = northKnittedState()
    const original = analyzePreTenpai(state, 0)
    const hidden = state.players[2].hand.concealedTiles[0]!
    const wall = state.wall.tiles.find(tile => typeIdOfInstance(tile) === 'C2')!
    state.players[2].hand.concealedTiles[0] = wall
    state.wall.tiles = state.wall.tiles.map(tile => tile === wall ? hidden : tile)
    const moved = analyzePreTenpai(state, 0)
    expect(moved).toEqual(original)
    const visibleChanged = northKnittedState()
    const publicTile = visibleChanged.wall.tiles.find(tile => typeIdOfInstance(tile) === 'B2')!
    visibleChanged.wall.tiles = visibleChanged.wall.tiles.filter(tile => tile !== publicTile)
    visibleChanged.players[2].discards.push(publicTile)
    visibleChanged.wall.backIndex--
    const publicAnalysis = analyzePreTenpai(visibleChanged, 0)
    expect(publicAnalysis.discards.find(item => item.tileType === 'B6')?.routes.find(route => route.shape === 'honorsAndKnittedTiles')?.usefulTiles)
      .not.toEqual(original.discards.find(item => item.tileType === 'B6')?.routes.find(route => route.shape === 'honorsAndKnittedTiles')?.usefulTiles)
  })
  it('does not propose a discard when it is not this player’s discard turn', () => {
    const state = northKnittedState()
    state.phase = 'awaitingDraw'
    expect(analyzePreTenpai(state, 0).recommendedDiscard).toBeUndefined()
  })

  it('retains scorer evidence for the selected discard without mutating the position', () => {
    const state = northKnittedState()
    const original = JSON.stringify(state)
    const analysis = analyzePreTenpai(state, 0)
    const examples = analysis.scoredExamples!
    expect(JSON.stringify(state)).toBe(original)
    expect(JSON.parse(JSON.stringify(analysis))).toEqual(analysis)
    expect(analysis.generationBounded).toBe(false)
    expect(examples).toHaveLength(21)
    const after = countsFromInstances(state.players[0].hand.concealedTiles.filter(tile => tile !== analysis.recommendedDiscard))
    const groups = new Map<string, number>()
    const missingSets = new Set<string>()
    const useful = new Map<string, number>()
    for (const example of examples) {
      expect(example.retainedTiles).toEqual([
        { type: 'C1', count: 1 }, { type: 'C4', count: 1 },
        { type: 'D3', count: 1 }, { type: 'D6', count: 1 }, { type: 'D9', count: 1 },
        { type: 'WS', count: 1 }, { type: 'DR', count: 1 }, { type: 'DG', count: 1 }, { type: 'DW', count: 1 },
      ])
      expect(example.distance).toBe(5)
      expect(example.missingTiles).toHaveLength(5)
      expect(example.missingTiles.every(tile => tile.count === 1)).toBe(true)
      for (const tile of example.missingTiles) useful.set(tile.type, tile.unseen)
      missingSets.add(example.missingTiles.map(tile => tile.type).sort().join(','))
      const counts = Object.fromEntries([...example.retainedTiles, ...example.missingTiles].map(tile => [tile.type, tile.count]))
      const rescored = scoreTarget({ counts, held: after, melds: [], seatWind: 'north', prevailingWind: 'east' })
      expect(example.scenarios).toEqual(rescored.scenarios.map(scenario => ({
        winMethod: scenario.winMethod,
        winningTileType: scenario.winningTileType,
        basicPoints: scenario.result.basicPoints,
        fanMatches: scenario.result.fanMatches, winningShape: scenario.winningShape,
      })))
      const discard = example.scenarios.filter(scenario => scenario.winMethod === 'discard')
      const selfDraw = example.scenarios.filter(scenario => scenario.winMethod === 'selfDraw')
      expect(discard).toHaveLength(5)
      expect(selfDraw).toHaveLength(5)
      const group = discard[0]!.fanMatches.map(fan => fan.fanId).join('+')
      groups.set(group, (groups.get(group) ?? 0) + 1)
      const points = group === '34' ? [12, 16] : [24, 28]
      expect(discard.every(scenario => scenario.basicPoints === points[0])).toBe(true)
      expect(selfDraw.every(scenario => scenario.basicPoints === points[1])).toBe(true)
    }
    expect(Object.fromEntries(groups)).toEqual({ '34': 12, '20': 6, '34+35': 3 })
    expect(missingSets.size).toBe(21) // All C(7, 5) different-type subsets are evidenced.
    expect(Object.fromEntries(useful)).toEqual({ C7: 4, B2: 4, B5: 4, B8: 4, WE: 4, WW: 3, WN: 4 })
  })

  it('keeps separate method evidence when only a discard win reaches eight and preserves required copies', () => {
    const analysis = analyzePreTenpai(buildScoringCoachState('B'), 0)
    expect(typeIdOfInstance(analysis.recommendedDiscard!)).toBe('D4')
    const nearest = analysis.scoredExamples!.find(example => example.distance === 1)!
    expect(nearest.scenarios.map(scenario => [scenario.winMethod, scenario.winningTileType, scenario.basicPoints]))
      .toEqual([['discard', 'C6', 8], ['selfDraw', 'C6', 4]])
    const pair = analysis.scoredExamples!.find(example => example.missingTiles.some(tile => tile.type === 'C1' && tile.count === 2))!
    expect(pair.missingTiles).toEqual([{ type: 'C1', count: 2, unseen: 4 }])
    expect(pair.retainedTiles).toEqual([])
    expect(pair.scenarios.map(scenario => [scenario.winMethod, scenario.basicPoints])).toEqual([['discard', 8], ['selfDraw', 4]])
  })

  it('keeps the final-tile condition and bounded coverage instead of flattening score ranges', () => {
    const state = buildScoringCoachState('D')
    const analysis = analyzePreTenpai(state, 0, { scoreBudget: 'all', searchDepth: 3, includeDiscardExamples: true })
    expect(analysis.scoreBudgetReached).toBe(false)
    expect(analysis.scoredTargets).toBe(analysis.reachableTargets)
    const examples = analysis.discardExamples!.find(item => item.tileType === 'C9')!.examples
    const example = examples.find(item => item.missingTiles.length === 2 && item.missingTiles.some(tile => tile.type === 'C6') && item.missingTiles.some(tile => tile.type === 'C7'))!
    expect(example.scenarios.map(scenario => [scenario.winMethod, scenario.winningTileType, scenario.basicPoints])).toEqual([
      ['discard', 'C6', 6], ['selfDraw', 'C6', 7], ['discard', 'C7', 11], ['selfDraw', 'C7', 12],
    ])
    // Newly necessary after the proposed discard: keep its existing three
    // unseen copies, without treating the discarded fourth copy as unseen.
    const released = examples.find(item => item.missingTiles.some(tile => tile.type === 'C9' && tile.count === 3))!
    expect(released.missingTiles).toContainEqual({ type: 'C9', count: 3, unseen: 3 })
    expect(released.scenarios.every(scenario => scenario.winningTileType === 'C9')).toBe(true)
  })
})

import { describe, expect, it } from 'vitest'
import { buildScoringCoachState } from '../testing/scoring-coach-fixtures.js'
import { projectReadyHandDiscard } from '../ready-hand.js'
import { computePlayerVisibleTiles } from '../player-visible.js'
import { buildDeck, typeIdOfInstance } from '../tiles.js'
import { isWinningHand, ORDERED_STANDARD_TYPE_IDS } from '../win-detection.js'
import { generateTargets } from './generate-targets.js'
import { countsFromInstances, countsKey, neededTilesOf } from './tile-counts.js'

describe('independent small-horizon search coverage', () => {
  it('finds every available one/two-incoming finish of an open hand', () => {
    const state = buildScoringCoachState('C')
    const discard = state.players[0].hand.concealedTiles.find(tile => typeIdOfInstance(tile) === 'C6')!
    const projected = projectReadyHandDiscard(state, 0, discard)
    const hand = projected.players[0].hand
    const visible = computePlayerVisibleTiles(projected, 0)
    const available = buildDeck().filter(tile => tile < 136 && !visible.knownIds.includes(tile))
    const actual = new Set<string>()
    const tryFinish = (kept: number[], incoming: number[]) => {
      const tiles = [...kept, ...incoming]
      if (isWinningHand(tiles, hand.melds)) actual.add(countsKey(countsFromInstances(tiles)))
    }
    for (const first of ORDERED_STANDARD_TYPE_IDS) {
      const a = available.find(tile => typeIdOfInstance(tile) === first)
      if (a === undefined) continue
      tryFinish(hand.concealedTiles, [a])
      for (const second of ORDERED_STANDARD_TYPE_IDS) {
        const b = available.find(tile => tile !== a && typeIdOfInstance(tile) === second)
        if (b === undefined) continue
        for (const release of hand.concealedTiles) tryFinish(hand.concealedTiles.filter(tile => tile !== release), [a, b])
      }
    }
    const after = countsFromInstances(hand.concealedTiles)
    const generated = generateTargets({ held: countsFromInstances(state.players[0].hand.concealedTiles), meldsLength: hand.melds.length, maxDepth: 2 })
    const expected = new Set(generated.targets.filter(target => {
      const missing = neededTilesOf(target.counts, after)
      return missing.reduce((sum, tile) => sum + tile.count, 0) <= 2 && missing.every(tile => tile.count <= visible.unseenCounts[tile.type]!)
    }).map(target => countsKey(target.counts)))
    expect(actual.size).toBeGreaterThan(0)
    expect([...expected].sort()).toEqual([...actual].sort())
  })
})

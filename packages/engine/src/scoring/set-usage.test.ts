import { describe, expect, it } from 'vitest'
import { scoreHand } from './score-hand.js'
import { buildDeck, typeIdOfInstance, type TileTypeId } from '../tiles.js'
import type { Meld } from '../meld.js'

function hand(text: string) {
  const remaining = buildDeck()
  return text.split(' ').map(type => {
    const index = remaining.findIndex(tile => typeIdOfInstance(tile) === type)
    if (index < 0) throw new Error(`Too many copies of ${type}`)
    return remaining.splice(index, 1)[0]!
  })
}

// Rulebook mcr_EN.pdf §3.9.1(5)(2–5), p.19: preserve each chosen physical
// set, do not reuse the same set for the same fan, and combine each remaining
// set only once with already-used sets. These expected totals are derived
// from those principles and the fan rows, independently of the comparator.
describe('scored combination set usage', () => {
  it.each([['discard', 13], ['selfDraw', 15]] as const)('accounts for the fourth chow once on %s', (winMethod, expected) => {
    const concealedTiles = hand('C1 C2 C3 C5 C5 B4 B5 B6 D1 D2 D3 D7 D8 D9')
    const result = scoreHand({ concealedTiles, melds: [], winMethod, winningTile: concealedTiles[0], seatWind: 'west', prevailingWind: 'east' })
    expect(result.basicPoints).toBe(expected)
    expect(result.fanMatches).toContainEqual({ fanId: 39, count: 1 })
    expect(result.fanMatches.filter(match => match.fanId === 70 || match.fanId === 72).reduce((sum, match) => sum + match.count, 0)).toBe(1)
  })

  it('preserves two different bonuses using independent chow pairs', () => {
    const concealedTiles = hand('C1 C2 C3 D1 D2 D3 B4 B5 B6 B7 B8 B9 C5 C5')
    const result = scoreHand({ concealedTiles, melds: [], winMethod: 'discard', winningTile: concealedTiles[0] })
    expect(result.fanMatches).toContainEqual({ fanId: 70, count: 1 })
    expect(result.fanMatches).toContainEqual({ fanId: 71, count: 1 })
    expect(result.basicPoints).toBe(6)
  })

  it('counts two independent Short Straights instead of collapsing them to existence', () => {
    const concealedTiles = hand('C1 C2 C3 C4 C5 C6 B2 B3 B4 B5 B6 B7 WW WW')
    const result = scoreHand({ concealedTiles, melds: [], winMethod: 'discard', winningTile: concealedTiles[0] })
    expect(result.fanMatches).toContainEqual({ fanId: 71, count: 2 })
    expect(result.basicPoints).toBe(5)
  })

  it('does not combine three overlapping same-fan pairs made from only three chows', () => {
    const concealedTiles = hand('C1 C2 C3 D1 D2 D3 B1 B2 B3 C4 C5 C6 DW DW')
    const result = scoreHand({ concealedTiles, melds: [], winMethod: 'discard', winningTile: concealedTiles[0] })
    expect(result.fanMatches).toContainEqual({ fanId: 41, count: 1 })
    expect(result.fanMatches.some(match => match.fanId === 70)).toBe(false)
    expect(result.fanMatches).toContainEqual({ fanId: 71, count: 1 })
  })

  it.each([['discard', 8], ['selfDraw', 10]] as const)('scores the mixed shifted chows with an honour pair on %s', (winMethod, expected) => {
    const concealedTiles = hand('C2 C3 C4 B3 B4 B5 D1 D2 D3 D6 D7 D8 DW DW')
    const result = scoreHand({ concealedTiles, melds: [], winMethod, winningTile: concealedTiles[2] })
    expect(result.basicPoints).toBe(expected)
    expect(result.fanMatches).toContainEqual({ fanId: 51, count: 1 })
    expect(result.fanMatches.some(match => match.fanId === 63)).toBe(false)
  })

  it('removes concealment after a claim and restores All Chows only with a suited pair', () => {
    for (const pair of ['DW', 'C5'] as TileTypeId[]) {
      const complete = hand(`C2 C3 C4 B3 B4 B5 D1 D2 D3 D6 D7 D8 ${pair} ${pair}`)
      const claimed = complete.slice(3, 6)
      const concealedTiles = [...complete.slice(0, 3), ...complete.slice(6)]
      const melds: Meld[] = [{ id: 'test-chow', kind: 'chow', exposure: 'exposed', tiles: claimed, ownerSeat: 0 }]
      const result = scoreHand({ concealedTiles, melds, winMethod: 'discard', winningTile: concealedTiles[2] })
      expect(result.basicPoints).toBe(pair === 'DW' ? 6 : 8)
      expect(result.fanMatches.some(match => match.fanId === 62)).toBe(false)
      expect(result.fanMatches.some(match => match.fanId === 63)).toBe(pair === 'C5')
    }
  })
})

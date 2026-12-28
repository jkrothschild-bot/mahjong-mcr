import { describe, expect, it } from 'vitest'
import { TILE_TYPE_BY_ID, typeIdOfInstance, type TileInstanceId, type TileTypeId } from '../tiles.js'
import type { Meld } from '../meld.js'
import { scoreHand } from './score-hand.js'
import type { ScoreHandParams } from './score-hand.js'

// The implementation prompt's tokens are physical copies, allocated once across
// both zones. Never recycle a meld tile as the winning tile.
function position(hand: string, exposed: string[] = [], winningType?: TileTypeId): ScoreHandParams {
  const used = new Set<number>()
  const take = (type: string): TileInstanceId => {
    const id = TILE_TYPE_BY_ID.findIndex((_, id) => !used.has(id) && typeIdOfInstance(id) === type)
    if (id < 0) throw new Error(`No physical copy of ${type}`)
    used.add(id)
    return id
  }
  const melds: Meld[] = exposed.map((tokens, i) => {
    const types = tokens.split(' ')
    return { id: `fixture-${i}`, kind: types.every(t => t === types[0]) ? 'pung' : 'chow', exposure: 'exposed', ownerSeat: 0, tiles: types.map(take) }
  })
  const concealedTiles = hand.split(' ').map(take)
  const winningTile = winningType ? take(winningType) : undefined
  if (winningTile !== undefined) concealedTiles.push(winningTile)
  return { concealedTiles, melds, winningTile, seatWind: 'east', prevailingWind: 'east' }
}

describe('ready-hand scoring regressions: official-rulebook evidence', () => {
  it.each(['discard', 'selfDraw', 'robKong'] as const)('F applies the resolved concealed-pung rule for %s', winMethod => {
    // 2014 App.1 pp.77/91 worked examples, decision #67: a winning
    // discard completes an exposed pung; the prior pung remains concealed.
    const result = scoreHand({ ...position('D4 D4 D5 D5 D5 D6 D7 D8 WS WS', ['WW WW WW'], 'D4'), winMethod })
    const expected = winMethod === 'selfDraw' ? 10 : winMethod === 'robKong' ? 15 : 7
    expect(result.basicPoints).toBe(expected)
    expect(result.fanMatches).toEqual(expect.arrayContaining([{ fanId: 50, count: 1 }, { fanId: 73, count: 1 }]))
    expect(result.fanMatches.some(fan => fan.fanId === 66)).toBe(winMethod === 'selfDraw')
  })

  it.each([
    ['G', 'D1 D7 C2 C5 C8 B3 B6 B9 C6 C7 C8 D3 D3'],
    ['H', 'D1 D7 C2 C5 C8 B3 B6 B9 D6 D7 D8 D3 D3'],
  ])('%s: knitted straight with chow and suited pair combines All Chows', (_, hand) => {
    // App.1 p.34 fan35 example2 explicitly combines All Chows;
    // App.1 p.40 fan63 says No Honors is implied.
    const base = { ...position(hand, [], 'D4'), seatWind: 'west' as const }
    expect(scoreHand({ ...base, winMethod: 'discard' })).toEqual({ basicPoints: 16, fanMatches: [{ fanId: 35, count: 1 }, { fanId: 62, count: 1 }, { fanId: 63, count: 1 }] })
    expect(scoreHand({ ...base, winMethod: 'selfDraw' })).toEqual({ basicPoints: 18, fanMatches: [{ fanId: 35, count: 1 }, { fanId: 56, count: 1 }, { fanId: 63, count: 1 }] })
  })

  it('App.1 fan34 example3 combines Lesser Honors and Knitted Tiles with Knitted Straight', () => {
    // PDF p.34's example is nine knitted singles plus five distinct Honors.
    const params = position('C1 C4 C7 B2 B5 B8 D3 D6 D9 DR DG WW WN WS')
    expect(scoreHand({ ...params, winMethod: 'discard' })).toEqual({ basicPoints: 24, fanMatches: [{ fanId: 34, count: 1 }, { fanId: 35, count: 1 }] })
  })

  it.each([
    ['pung remainder', 'D1 D4 D7 C2 C5 C8 B3 B6 B9 C6 C6 C6 D3 D3'],
    ['honor pair', 'D1 D4 D7 C2 C5 C8 B3 B6 B9 C6 C7 C8 DR DR'],
    ['honors and knitted singles', 'C1 C4 C7 B2 B5 B8 D3 D6 D9 DR DG WW WN WS'],
    ['greater honors and knitted singles', 'C1 C4 C7 B2 B5 D3 D6 WE WS WW WN DR DG DW'],
  ])('does not award All Chows for %s', (_, hand) => {
    expect(scoreHand({ ...position(hand), winMethod: 'discard' }).fanMatches).not.toContainEqual({ fanId: 63, count: 1 })
  })

  it('allows the one ordinary chow in a knitted hand to be exposed', () => {
    const result = scoreHand({ ...position('D1 D4 D7 C2 C5 C8 B3 B6 B9 D3 D3', ['C6 C7 C8']), winMethod: 'discard' })
    expect(result).toEqual({ basicPoints: 14, fanMatches: [{ fanId: 35, count: 1 }, { fanId: 63, count: 1 }] })
  })

  it('counts Robbing the Kong as a discard method for Concealed Hand', () => {
    // §3.7.2(3)(2) p.13: By discard explicitly includes Robbing the Kong.
    const result = scoreHand({ ...position('C2 C3 C4 D3 D4 D5 B4 B5 B6 C6 C7 C8 D8', [], 'D8'), winMethod: 'robKong' })
    expect(result.fanMatches).toContainEqual({ fanId: 62, count: 1 })
    expect(result.fanMatches).not.toContainEqual({ fanId: 56, count: 1 })
  })

  it('counts Robbing the Kong as a discard method for Melded Hand', () => {
    const result = scoreHand({ ...position('C6', ['C7 C8 C9', 'D4 D4 D4', 'B7 B8 B9', 'B5 B5 B5'], 'C6'), winMethod: 'robKong' })
    expect(result.fanMatches).toContainEqual({ fanId: 53, count: 1 })
    expect(result.fanMatches).not.toContainEqual({ fanId: 79, count: 1 })
  })

  it.each(['selfDraw', 'discard', 'robKong'] as const)('keeps whole-hand concealment separate from four concealed pungs for %s', winMethod => {
    const params = position('C2 C2 C2 D4 D4 D4 B6 B6 B6 DR DR DR WN', [], 'WN')
    const result = scoreHand({ ...params, winMethod })
    expect(result.fanMatches).toContainEqual({ fanId: 12, count: 1 })
    expect(result.fanMatches.some(m => m.fanId === 56)).toBe(winMethod === 'selfDraw')
    expect(result.fanMatches).not.toContainEqual({ fanId: 62, count: 1 })
    const reverse = scoreHand({ ...params, concealedTiles: [...params.concealedTiles].reverse(), winMethod })
    expect(reverse).toEqual(result)
  })
})

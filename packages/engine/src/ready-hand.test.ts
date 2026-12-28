import { describe, expect, it } from 'vitest'
import { analyzeReadyHand, projectReadyHandDiscard } from './ready-hand.js'
import { computePlayerVisibleTiles } from './player-visible.js'
import { startHand, type GameState } from './game-state.js'
import { emptyHand } from './hand.js'
import type { Meld } from './meld.js'
import { TILE_TYPE_BY_ID, typeIdOfInstance } from './tiles.js'

function fixture(hand: string, groups: string[] = [], publicExtra = ''): GameState {
  const used = new Set<number>()
  const allocate = (text: string) => text.split(/\s+/).filter(Boolean).map(type => {
    const tile = TILE_TYPE_BY_ID.findIndex((_, id) => typeIdOfInstance(id) === type && !used.has(id))
    if (tile < 0) throw new Error(`No unused ${type}`)
    used.add(tile)
    return tile
  })
  const state = startHand({ seed: 1, handNumber: 1, prevailingWind: 'east', dealerSeat: 0 })
  state.players.forEach(p => { p.hand = emptyHand(); p.discards = [] })
  state.players[0].hand = { ...emptyHand(), concealedTiles: allocate(hand), melds: groups.map((group, index): Meld => {
    const tiles = allocate(group)
    return { id: `0-${index}`, ownerSeat: 0, tiles, exposure: 'exposed', kind: new Set(tiles.map(typeIdOfInstance)).size === 1 ? tiles.length === 4 ? 'kong' : 'pung' : 'chow' }
  }) }
  state.players[1].discards = allocate(publicExtra)
  state.wall = { ...state.wall, tiles: state.wall.tiles.filter(t => !used.has(t)), frontIndex: 0, backIndex: state.wall.tiles.filter(t => !used.has(t)).length - 1 }
  state.phase = state.players[0].hand.concealedTiles.length + groups.length * 3 === 14 ? 'awaitingDiscard' : 'awaitingDraw'
  state.lastDrawnTile = undefined
  state.actionLog = []
  return state
}

const redDragon = () => fixture('D5 D5 D7 D8 D9 WN WN DR', ['WW WW WW', 'D3 D4 D5'], 'DR')

describe('player-visible ready-hand analysis', () => {
  it('A: compares every distinct discard and recommends Red Dragon with three live copies, without changing state', () => {
    const state = redDragon()
    const before = JSON.stringify(state)
    const analysis = analyzeReadyHand(state, 0)
    expect(typeIdOfInstance(analysis.recommendedDiscard!)).toBe('DR')
    expect(analysis.discards).toHaveLength(6)
    const chosen = analysis.discards.find(d => d.tileType === 'DR')!
    expect(chosen.summary).toMatchObject({ winningTileTypes: 2, unseenCopies: 3, discardQualifyingCopies: 3, selfDrawQualifyingCopies: 3, qualifyingCopies: 3 })
    expect(chosen.completions.map(c => [c.tileType, c.unseenCopies, ...c.primary.map(s => s.score.basicPoints)])).toEqual([
      ['D5', 1, 9, 10], ['WN', 2, 8, 9],
    ])
    expect(chosen.completions.find(c => c.tileType === 'D5')!.primary[0].score.fanMatches.map(f => f.fanId)).not.toContain(58)
    expect(JSON.stringify(state)).toBe(before)
    const projected = projectReadyHandDiscard(state, 0, analysis.recommendedDiscard!)
    expect(projected.players[0].discards).toContain(analysis.recommendedDiscard)
    expect(projected.players[0].hand.concealedTiles).not.toContain(analysis.recommendedDiscard)
    expect(projected.wall).toBe(state.wall)
    expect(projected.actionLog).toBe(state.actionLog)
  })

  it('A: separates exhausted structural waits from available completions, retaining the other wait', () => {
    const state = fixture('D5 D5 D7 D8 D9 WN WN DR', ['WW WW WW', 'D3 D4 D5'], 'DR D5')
    const chosen = analyzeReadyHand(state, 0).discards.find(d => d.tileType === 'DR')!
    expect(chosen.exhaustedTileTypes).toEqual(['D5'])
    expect(chosen.completions.map(c => c.tileType)).toEqual(['WN'])
    expect(chosen.summary.unseenCopies).toBe(2)
    const exhausted = fixture('D5 D5 D7 D8 D9 WN WN DR', ['WW WW WW', 'D3 D4 D5'], 'DR D5 WN WN')
    const allGone = analyzeReadyHand(exhausted, 0).discards.find(d => d.tileType === 'DR')!
    expect(allGone.exhaustedTileTypes).toEqual(['D5', 'WN'])
    expect(allGone.summary.qualifyingCopies).toBe(0)
  })

  it('B: never suggests an impossible fifth tile, and retains discard-only qualifying routes', () => {
    const state = fixture('C6 D4', ['C7 C8 C9', 'D4 D4 D4', 'B7 B8 B9', 'B5 B5 B5'], 'C6')
    state.prevailingWind = 'west'
    const analysis = analyzeReadyHand(state, 0)
    expect(typeIdOfInstance(analysis.recommendedDiscard!)).toBe('D4')
    const chosen = analysis.discards.find(d => d.tileType === 'D4')!
    expect(chosen.completions.map(c => [c.tileType, c.unseenCopies, ...c.primary.map(s => s.score.basicPoints)])).toEqual([['C6', 2, 8, 4]])
    expect(chosen.summary).toMatchObject({ discardQualifyingCopies: 2, selfDrawQualifyingCopies: 0, qualifyingCopies: 2 })
    expect(analysis.discards.find(d => d.tileType === 'C6')!.completions).toEqual([])
  })

  it('C: retains the six self-draw copies and the competing one-copy claimable route', () => {
    const state = fixture('C6 B3 B4 B5 B6', ['DG DG DG', 'DR DR DR', 'C1 C2 C3'], 'C6 C6')
    state.prevailingWind = 'west'
    state.players[0].seatWind = 'south'
    const analysis = analyzeReadyHand(state, 0)
    const drawn = analysis.discards.find(d => d.tileType === 'C6')!
    expect(drawn.summary).toMatchObject({ unseenCopies: 6, discardQualifyingCopies: 0, selfDrawQualifyingCopies: 6, qualifyingCopies: 6 })
    const claimed = analysis.discards.find(d => d.tileType === 'B3')!
    expect(claimed.summary).toMatchObject({ discardQualifyingCopies: 1, selfDrawQualifyingCopies: 1, qualifyingCopies: 1 })
  })

  it.each(['C6 C7 C8', 'D6 D7 D8'])('finds a knitted wait without a three-shape shanten gate: %s', remainder => {
    const state = fixture(`D1 D7 C2 C5 C8 B3 B6 B9 ${remainder} D3 D3`)
    expect(analyzeReadyHand(state, 0).current.completions.map(c => c.tileType)).toContain('D4')
  })

  it('does not carry the preceding kong replacement bonus into hypothetical future wins', () => {
    const state = redDragon()
    state.actionLog = [{ seq: 0, seat: 0, type: 'concealedKong', tiles: [], meldId: '0-x' }, { seq: 1, seat: 0, type: 'draw', tile: state.players[0].hand.concealedTiles[0]!, source: 'back' }]
    const chosen = analyzeReadyHand(state, 0).discards.find(d => d.tileType === 'DR')!
    for (const c of chosen.completions) expect(c.primary[1].score.fanMatches.map(f => f.fanId)).not.toContain(46)
  })

  it('counts own concealed kongs, hides opposing kong identities, and deduplicates a claimed discard', () => {
    const state = fixture('C1 C2 C3', ['D4 D4 D4 D4'])
    state.players[0].hand.melds[0]!.exposure = 'concealed'
    const first = computePlayerVisibleTiles(state, 0)
    expect(first.unseenCounts.D4).toBe(0)
    const hidden = fixture('', ['B8 B8 B8 B8']).players[0].hand.melds[0]!
    hidden.exposure = 'concealed'
    hidden.ownerSeat = 1
    state.players[1].hand.melds = [hidden]
    expect(computePlayerVisibleTiles(state, 0)).toEqual(first)
    state.players[0].hand.melds[0]!.exposure = 'exposed'
    state.players[1].discards = [state.players[0].hand.melds[0]!.tiles[0]!]
    expect(computePlayerVisibleTiles(state, 0).unseenCounts.D4).toBe(0)
  })
})

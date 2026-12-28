import { describe, expect, it } from 'vitest'
import { buildDeck, typeIdOfInstance } from '../tiles.js'
import { scoreHand, type ScoreHandParams } from './score-hand.js'
import { BETA_THRESHOLD_CASES } from '../testing/beta-scoring-regressions.js'
import { buildScoringCoachState } from '../testing/scoring-coach-fixtures.js'
import { applyMove, legalMoves } from '../moves.js'
import { deriveWinLegalityContext } from './derive-context.js'
import { areExclusive } from './exclusions.js'

function position(tokens: string, winning: string): ScoreHandParams {
  const used = new Set<number>()
  const take = (type: string) => {
    const tile = buildDeck().find(tile => !used.has(tile) && typeIdOfInstance(tile) === type)!
    used.add(tile); return tile
  }
  const concealedTiles = tokens.split(' ').map(take)
  return { concealedTiles, melds: [], winningTile: concealedTiles.find(tile => typeIdOfInstance(tile) === winning), seatWind: 'south', prevailingWind: 'west' }
}

// Owner-authorized 2014 CEJ: printed pp77/91 (PDF89/103), pp99–100
// (PDF111–112); 2006 Non-Repeat §3.9.1.5. See decisions #67.
describe('beta release rulebook corrections', () => {
  it('does not add pung-count fans inevitably implied by the named kong pattern', () => {
    // §3.9.1.5 Non-Repeat; 2014 CEJ fans5/48/49/66 definitions.
    expect(areExclusive(5, 49)).toBe(true)
    expect(areExclusive(48, 66)).toBe(true)
    // Three Kongs need not have a fourth pung; do not exclude that bonus.
    expect(areExclusive(17, 49)).toBe(false)
    expect(areExclusive(48, 33)).toBe(false)
  })
  it('distinguishes a concealed hand from a discard-completed concealed pung', () => {
    const base = position('C2 C2 C2 D5 D5 D5 B7 B7 B7 WE WE WE DR DR', 'WE')
    const discard = scoreHand({ ...base, winMethod: 'discard' })
    expect(discard.fanMatches).not.toContainEqual({ fanId: 12, count: 1 })
    expect(discard.fanMatches).toEqual(expect.arrayContaining([{ fanId: 33, count: 1 }, { fanId: 62, count: 1 }]))
    expect(scoreHand({ ...base, winMethod: 'selfDraw' }).fanMatches).toContainEqual({ fanId: 12, count: 1 })
    const pair = base.concealedTiles.find(tile => typeIdOfInstance(tile) === 'DR')!
    expect(scoreHand({ ...base, winningTile: pair, winMethod: 'discard' }).fanMatches).toContainEqual({ fanId: 12, count: 1 })
  })

  it('keeps a pung concealed when the winning discard can instead complete a chow', () => {
    const base = position('C3 C3 C3 C3 C4 C5 D7 D7 D7 B8 B8 B8 DR DR', 'C3')
    expect(scoreHand({ ...base, winMethod: 'discard' }).fanMatches).toContainEqual({ fanId: 33, count: 1 })
  })

  it.each(BETA_THRESHOLD_CASES)('rejects the formerly over-eight discarded-pung position $seed', ({ input }) => {
    expect(scoreHand(input).basicPoints).toBeLessThan(8)
  })

  it('enforces the corrected eight-point boundary in legal moves', () => {
    const state = buildScoringCoachState({ key: 'beta-threshold', hand: 'C3 C3 DG DG DG B3 B4 B5 C7 C7', exposed: ['DR DR DR'], publicExtra: '', checks: [], seat: 'north', round: 'north' })
    const tile = state.wall.tiles.find(tile => typeIdOfInstance(tile) === 'C3')!
    state.wall.tiles = state.wall.tiles.filter(value => value !== tile); state.wall.backIndex--
    state.players[3].discards.push(tile)
    state.phase = 'awaitingClaims'; state.pendingClaim = { kind: 'discard', tile, fromSeat: 3, eligibleSeats: [0], declarations: {} }
    expect(legalMoves(state, 0).some(move => move.kind === 'win')).toBe(false)
    expect(() => applyMove(state, 0, { kind: 'win' })).toThrow()
    const base = { concealedTiles: [...state.players[0].hand.concealedTiles, tile], melds: state.players[0].hand.melds, winningTile: tile, seatWind: 'north' as const, prevailingWind: 'north' as const }
    expect(scoreHand({ ...base, winMethod: 'discard' }).basicPoints).toBe(7)
    expect(scoreHand({ ...base, winMethod: 'selfDraw' }).basicPoints).toBe(10)
  })

  it('does not award replacement-draw points on the last discard', () => {
    const base = position('C2 C3 C4 D3 D4 D5 B4 B5 B6 B7 B8 B9 DR DR', 'C4')
    const result = scoreHand({ ...base, winMethod: 'discard', isLastDiscardOfGame: true })
    expect(result.fanMatches).toContainEqual({ fanId: 45, count: 1 })
    expect(result.fanMatches).not.toContainEqual({ fanId: 46, count: 1 })
    expect(scoreHand({ ...base, winMethod: 'selfDraw', wonOnKongReplacement: true }).fanMatches).toContainEqual({ fanId: 46, count: 1 })
  })

  it('does not treat a flower replacement after a kong as the kong replacement win', () => {
    const state = buildScoringCoachState('E')
    const tile = state.wall.tiles.find(tile => typeIdOfInstance(tile) === 'D6')!
    state.actionLog = [
      { seq: 0, seat: 0, type: 'concealedKong', tiles: [0, 1, 2, 3], meldId: 'audit-kong' },
      { seq: 1, seat: 0, type: 'draw', source: 'back', tile: 136 },
      { seq: 2, seat: 0, type: 'flowerReplacement', flowerTile: 136, replacementTile: tile },
    ]
    expect(deriveWinLegalityContext(state, 0, 'selfDraw', tile).wonOnKongReplacement).toBe(false)
  })

  it('does not add No Honors to Nine Gates', () => {
    const base = position('C1 C1 C1 C2 C3 C4 C5 C5 C6 C7 C8 C9 C9 C9', 'C5')
    expect(scoreHand({ ...base, winMethod: 'selfDraw' }).fanMatches).not.toContainEqual({ fanId: 76, count: 1 })
  })

  it('retains an independent terminal pung alongside Big Three Winds', () => {
    // Fresh evaluation discovery, seed1390871150. 2014 App.1 fan38:
    // Non-Repeat suppresses the three winds' generic units, not a fourth
    // unrelated terminal pung (the same per-set rule as Seat/Prevalent Wind).
    const base = position('D1 D1 D1 WE WE WE WS WS WS WN WN WN D4 D4', 'WE')
    const result = scoreHand({ ...base, winMethod: 'discard', seatWind: 'south', prevailingWind: 'east' })
    expect(result.basicPoints).toBe(47)
    expect(result.fanMatches).toContainEqual({ fanId: 38, count: 1 })
    expect(result.fanMatches).toContainEqual({ fanId: 73, count: 1 })
    const nonterminal = position('D2 D2 D2 WE WE WE WS WS WS WN WN WN D4 D4', 'WE')
    expect(scoreHand({ ...nonterminal, winMethod: 'discard', seatWind: 'south', prevailingWind: 'east' }).fanMatches).not.toContainEqual({ fanId: 73, count: 1 })
  })

  it.each([
    ['Lesser', 'WE WS WW DR DG C1 C4 C7 D2 D5 D8 B3 B6 B9'],
    ['Greater', 'WE WS WW WN DR DG DW C1 C4 C7 D2 D5 B3 B6'],
  ])('combines %s Honors and Knitted Tiles with Fully Concealed Hand on self draw', (_, hand) => {
    // 2014 §3.8.1 fans20/34 explicitly say 自摸加计不求人分.
    const base = position(hand, 'C1')
    expect(scoreHand({ ...base, winMethod: 'selfDraw' }).basicPoints).toBe(28)
    expect(scoreHand({ ...base, winMethod: 'discard' }).basicPoints).toBe(24)
  })
})

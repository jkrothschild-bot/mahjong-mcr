import { describe, expect, it } from 'vitest'
import { applyMove, legalMoves } from './moves.js'
import { seatWindFor, type GamePhase, type GameRulesMode, type GameState, type PlayerState } from './game-state.js'
import { emptyHand, type Hand } from './hand.js'
import type { Meld, Seat } from './meld.js'
import { buildWall } from './wall.js'
import { TILE_TYPE_BY_ID, typeIdOfInstance, type TileTypeId } from './tiles.js'

function idsFor(typeId: TileTypeId, count: number): number[] {
  const ids: number[] = []
  for (let i = 0; i < TILE_TYPE_BY_ID.length && ids.length < count; i++) {
    if (typeIdOfInstance(i) === typeId) ids.push(i)
  }
  if (ids.length < count) throw new Error(`Not enough tiles of type ${typeId} (wanted ${count})`)
  return ids
}

function handWith(concealedTiles: number[], melds: Meld[] = []): Hand {
  return { ...emptyHand(), concealedTiles, melds }
}

function baseState(hands: [Hand, Hand, Hand, Hand], opts: { currentSeat?: Seat; phase?: GamePhase; rulesMode?: GameRulesMode } = {}): GameState {
  const players = hands.map(
    (hand, seat): PlayerState => ({
      seat: seat as Seat,
      seatWind: seatWindFor(seat as Seat, 0),
      hand,
      discards: [],
      score: 0,
    }),
  ) as [PlayerState, PlayerState, PlayerState, PlayerState]

  return {
    ...(opts.rulesMode ? { rulesMode: opts.rulesMode } : {}),
    seed: 1,
    handNumber: 1,
    prevailingWind: 'east',
    dealerSeat: 0,
    wall: buildWall(1),
    players,
    currentSeat: opts.currentSeat ?? 0,
    phase: opts.phase ?? 'awaitingDiscard',
    actionLog: [],
  }
}

// A 13-tile hand that completes into a standard win when C5 is appended:
// chow(C3,C4,+C5) + chow(B7,B8,B9) + pung(DW,DW,DW) + pung(DG,DG,DG) + pair(C9,C9).
// Two dragon pungs (rather than one dragon pung + a plain chow) so this
// clears the moves.ts 8-point win-legality minimum on a discard win (Two
// Dragon Pungs 6 + Concealed Hand 2 + Two Concealed Pungs 2 + One Voided
// Suit 1 = 11 pts, verified via scoreHand) — the original one-dragon-pung
// version only scored 4 (Dragon Pung 2 + Concealed Hand 2), which the gate
// now correctly rejects.
function tenpaiWaitingOnC5(): number[] {
  return [
    ...idsFor('C3', 1),
    ...idsFor('C4', 1),
    ...idsFor('B7', 1),
    ...idsFor('B8', 1),
    ...idsFor('B9', 1),
    ...idsFor('DW', 3),
    ...idsFor('DG', 3),
    ...idsFor('C9', 2),
  ]
}

describe('claim priority: win beats pung beats chow', () => {
  it('resolves to the win declaration even when pung and chow are also declared', () => {
    const c5 = idsFor('C5', 4)
    const hands: [Hand, Hand, Hand, Hand] = [
      handWith([c5[0]!]), // seat 0: discarder — holds the tile it's about to discard
      handWith([...idsFor('C6', 1), ...idsFor('C7', 1)]), // seat 1 (next): chow-eligible
      handWith([c5[1]!, c5[2]!]), // seat 2: pung-eligible (2 concealed C5)
      handWith(tenpaiWaitingOnC5()), // seat 3: win-eligible
    ]
    let state = baseState(hands, { currentSeat: 0 })

    state = applyMove(state, 0, { kind: 'discard', tile: c5[0]! })
    expect(state.phase).toBe('awaitingClaims')
    expect(state.pendingClaim?.eligibleSeats.sort()).toEqual([1, 2, 3])

    // seat 1 could chow, but declares pass; order of declaration shouldn't matter.
    state = applyMove(state, 1, { kind: 'pass' })
    expect(state.phase).toBe('awaitingClaims') // still waiting on 2 and 3

    state = applyMove(state, 2, { kind: 'pung' })
    expect(state.phase).toBe('awaitingClaims') // still waiting on 3

    state = applyMove(state, 3, { kind: 'win' })
    expect(state.phase).toBe('handEnded')
    expect(state.result).toEqual({
      outcome: 'win',
      winnerSeats: [3],
      winMethod: 'discard',
      winningTile: c5[0],
      loserSeat: 0,
    })
  })
})

describe('chow is restricted to the discarder\'s immediate next seat', () => {
  it('does not offer chow to a non-adjacent seat holding the right tiles', () => {
    const c5 = idsFor('C5', 1)
    const c6c7 = [...idsFor('C6', 1), ...idsFor('C7', 1)]
    const hands: [Hand, Hand, Hand, Hand] = [
      handWith([c5[0]!]), // seat 0: discarder — holds the tile it's about to discard
      handWith([]), // seat 1 (next seat): nothing
      handWith(c6c7), // seat 2 (NOT next): holds C6,C7 but shouldn't be offered chow
      handWith([]),
    ]
    let state = baseState(hands, { currentSeat: 0 })
    state = applyMove(state, 0, { kind: 'discard', tile: c5[0]! })

    // Nobody has any legal claim (seat 2's chow-shaped tiles don't count since it's not the next seat).
    expect(state.pendingClaim).toBeUndefined()
    expect(state.phase).toBe('awaitingDraw')
    expect(state.currentSeat).toBe(1)
    expect(legalMoves(state, 2)).toEqual([])
  })
})

describe('robbing the kong', () => {
  it('lets another seat win off a promoted (added) kong, and blocks the kong from finalizing', () => {
    // All 4 physical B2 tiles belong to seat 0 (3 in the existing pung, 1
    // held concealed to promote it) — so seat 1 can't be waiting on a B2
    // *pair*, but it can be waiting on a B2 *chow* (using its own B1 + B3),
    // which only needs the single hypothetical added tile, not a physical
    // B2 of its own.
    const b2 = idsFor('B2', 4)
    const existingPung: Meld = { id: '0-0', kind: 'pung', exposure: 'exposed', tiles: [b2[0]!, b2[1]!, b2[2]!], ownerSeat: 0 }
    const winningOnB2 = [
      ...idsFor('C1', 1), ...idsFor('C2', 1), ...idsFor('C3', 1),
      ...idsFor('D4', 1), ...idsFor('D5', 1), ...idsFor('D6', 1),
      ...idsFor('DW', 3),
      ...idsFor('C9', 2),
      ...idsFor('B1', 1), ...idsFor('B3', 1),
    ]

    const hands: [Hand, Hand, Hand, Hand] = [
      handWith([b2[3]!], [existingPung]), // seat 0: promoter, holds the 4th B2 concealed
      handWith(winningOnB2),
      handWith([]),
      handWith([]),
    ]
    let state = baseState(hands, { currentSeat: 0 })
    state = applyMove(state, 0, { kind: 'addedKong', meldId: '0-0', tile: b2[3]! })

    expect(state.phase).toBe('awaitingRobKongClaims')
    expect(state.pendingClaim?.eligibleSeats).toEqual([1])
    expect(legalMoves(state, 1).map((m) => m.kind).sort()).toEqual(['pass', 'win'])

    state = applyMove(state, 1, { kind: 'win' })
    expect(state.phase).toBe('handEnded')
    expect(state.result?.outcome).toBe('win')
    expect(state.result?.winnerSeats).toEqual([1])
    expect(state.result?.winMethod).toBe('robKong')
    expect(state.result?.loserSeat).toBe(0)
    expect(state.actionLog.some((a) => a.type === 'robKongWin')).toBe(true)
    // The kong never finalizes into a replacement draw for seat 0.
    expect(state.actionLog.some((a) => a.type === 'draw' && a.seat === 0)).toBe(false)
  })

  it('concealed kong never opens a rob window, even if another seat could hypothetically use the tile', () => {
    const d3 = idsFor('D3', 4)
    const hands: [Hand, Hand, Hand, Hand] = [
      handWith(d3), // seat 0: 4 concealed D3 -> concealedKong available
      handWith([]),
      handWith([]),
      handWith([]),
    ]
    let state = baseState(hands, { currentSeat: 0 })
    state = applyMove(state, 0, { kind: 'concealedKong', tileType: 'D3' })

    // Straight to a replacement draw (or exhaustiveDraw) — never a claims window.
    expect(state.phase === 'awaitingDiscard' || state.phase === 'handEnded').toBe(true)
    expect(state.pendingClaim).toBeUndefined()
    expect(state.players[0]!.hand.melds[0]!.kind).toBe('kong')
    expect(state.players[0]!.hand.melds[0]!.kongSource).toBe('concealed')
  })
})

// M5: §3.9.1.1 requires a hand to be worth 8+ points (excluding Flowers) to
// declare Hu. Chicken Hand's 8-point fallback (fan 43) only fires when a
// hand would otherwise score exactly 0 named fans — a hand with SOME small
// named fans totaling less than 8 is neither 0 nor >= 8, and was accepted
// as a legal win before this gate existed.
describe('8-point win-legality minimum (§3.9.1.1)', () => {
  // Dragon Pung (2) + Concealed Hand (2) on a discard win = 4 pts.
  function underEightHandWaitingOnC5(): number[] {
    return [
      ...idsFor('C3', 1),
      ...idsFor('C4', 1),
      ...idsFor('D4', 1),
      ...idsFor('D5', 1),
      ...idsFor('D6', 1),
      ...idsFor('B7', 1),
      ...idsFor('B8', 1),
      ...idsFor('B9', 1),
      ...idsFor('DW', 3),
      ...idsFor('C9', 2),
    ]
  }

  it('does not offer selfDrawWin when the hand would score under 8 points, and rejects a direct declaration', () => {
    const c5 = idsFor('C5', 1)[0]!
    const hands: [Hand, Hand, Hand, Hand] = [
      handWith([...underEightHandWaitingOnC5(), c5]), // Fully Concealed Hand (4) + Dragon Pung (2) on self-draw = 6 pts
      handWith([]),
      handWith([]),
      handWith([]),
    ]
    let state = baseState(hands, { currentSeat: 0 })
    state = { ...state, lastDrawnTile: c5 }

    expect(legalMoves(state, 0).some((m) => m.kind === 'selfDrawWin')).toBe(false)
    expect(() => applyMove(state, 0, { kind: 'selfDrawWin' })).toThrow(/8-point minimum/)
  })

  it('still offers selfDrawWin once the hand reaches 8 points', () => {
    const c5 = idsFor('C5', 1)[0]!
    const hands: [Hand, Hand, Hand, Hand] = [
      handWith([...tenpaiWaitingOnC5(), c5]), // 11 pts, see tenpaiWaitingOnC5's own comment
      handWith([]),
      handWith([]),
      handWith([]),
    ]
    let state = baseState(hands, { currentSeat: 0 })
    state = { ...state, lastDrawnTile: c5 }

    expect(legalMoves(state, 0).some((m) => m.kind === 'selfDrawWin')).toBe(true)
    state = applyMove(state, 0, { kind: 'selfDrawWin' })
    expect(state.result?.outcome).toBe('win')
  })

  it('excludes a discard-claim win under 8 points from the claim window, without disturbing other seats’ real claims', () => {
    const c5 = idsFor('C5', 4)
    const hands: [Hand, Hand, Hand, Hand] = [
      handWith([c5[0]!]), // seat 0: discarder
      handWith([]),
      handWith([c5[1]!, c5[2]!]), // seat 2: pung-eligible, opens the claim window
      handWith(underEightHandWaitingOnC5()), // seat 3: would structurally win on C5, but only for 4 pts
    ]
    let state = baseState(hands, { currentSeat: 0 })
    state = applyMove(state, 0, { kind: 'discard', tile: c5[0]! })

    expect(state.phase).toBe('awaitingClaims')
    expect(state.pendingClaim?.eligibleSeats).toEqual([2])
    expect(legalMoves(state, 3)).toEqual([])

    state = applyMove(state, 2, { kind: 'pung' })
    expect(state.phase).toBe('awaitingDiscard')
    expect(state.currentSeat).toBe(2)
  })
})

describe('Practice Mahjong win rules', () => {
  function underEightStandardHand(): { tiles: number[]; winningTile: number } {
    const winningTile = idsFor('C5', 1)[0]!
    return {
      winningTile,
      tiles: [
        ...idsFor('C3', 1), ...idsFor('C4', 1), winningTile,
        ...idsFor('D4', 1), ...idsFor('D5', 1), ...idsFor('D6', 1),
        ...idsFor('B7', 1), ...idsFor('B8', 1), ...idsFor('B9', 1),
        ...idsFor('DW', 3), ...idsFor('C9', 2),
      ],
    }
  }

  it('allows a sub-8 standard hand in Practice but not MCR', () => {
    const { tiles, winningTile } = underEightStandardHand()
    const hands: [Hand, Hand, Hand, Hand] = [handWith(tiles), handWith([]), handWith([]), handWith([])]
    const practice = { ...baseState(hands, { rulesMode: 'practice' }), lastDrawnTile: winningTile }
    const mcr = { ...baseState(hands, { rulesMode: 'mcr' }), lastDrawnTile: winningTile }
    expect(legalMoves(practice, 0).some((move) => move.kind === 'selfDrawWin')).toBe(true)
    expect(legalMoves(mcr, 0).some((move) => move.kind === 'selfDrawWin')).toBe(false)
    expect(applyMove(practice, 0, { kind: 'selfDrawWin' }).result?.outcome).toBe('win')
  })

  it('allows an 8+ standard hand in both modes', () => {
    const winningTile = idsFor('C5', 1)[0]!
    const hands: [Hand, Hand, Hand, Hand] = [handWith([...tenpaiWaitingOnC5(), winningTile]), handWith([]), handWith([]), handWith([])]
    for (const rulesMode of ['practice', 'mcr'] as const) {
      const state = { ...baseState(hands, { rulesMode }), lastDrawnTile: winningTile }
      expect(legalMoves(state, 0).some((move) => move.kind === 'selfDrawWin')).toBe(true)
    }
  })

  it.each([
    ['Seven Pairs', ['C1', 'C1', 'C2', 'C2', 'D3', 'D3', 'D4', 'D4', 'B5', 'B5', 'B6', 'B6', 'WE', 'WE']],
    ['Thirteen Orphans', ['C1', 'C9', 'D1', 'D9', 'B1', 'B9', 'WE', 'WS', 'WW', 'WN', 'DR', 'DG', 'DW', 'WE']],
  ] as const)('does not recognise %s as a Practice win', (_name, types) => {
    const tiles = types.flatMap((type, index) => idsFor(type, types.slice(0, index).filter((seen) => seen === type).length + 1).slice(-1))
    const winningTile = tiles[tiles.length - 1]!
    const hands: [Hand, Hand, Hand, Hand] = [handWith(tiles), handWith([]), handWith([]), handWith([])]
    const practice = { ...baseState(hands, { rulesMode: 'practice' }), lastDrawnTile: winningTile }
    const mcr = { ...baseState(hands, { rulesMode: 'mcr' }), lastDrawnTile: winningTile }
    expect(legalMoves(practice, 0).some((move) => move.kind === 'selfDrawWin')).toBe(false)
    expect(legalMoves(mcr, 0).some((move) => move.kind === 'selfDrawWin')).toBe(true)
  })

  it('allows a standard four-pung All Honors hand in Practice', () => {
    const tiles = [...idsFor('WE', 3), ...idsFor('WS', 3), ...idsFor('DR', 3), ...idsFor('DG', 3), ...idsFor('DW', 2)]
    const state = { ...baseState([handWith(tiles), handWith([]), handWith([]), handWith([])], { rulesMode: 'practice' }), lastDrawnTile: tiles[tiles.length - 1] }
    expect(legalMoves(state, 0).some((move) => move.kind === 'selfDrawWin')).toBe(true)
  })
})

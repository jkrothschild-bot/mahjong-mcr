import { startHand, type GameState } from '../game-state.js'
import { emptyHand } from '../hand.js'
import type { Meld, Seat } from '../meld.js'
import { buildDeck, typeIdOfInstance, type TileInstanceId, type TileTypeId, type Wind } from '../tiles.js'

/** Source positions supplied in Codex-MCR-Scoring-and-Hand-Coach.md, unchanged.
 * Expectations for disputed F–H are recorded by the rulebook regression tests.
 * This fixture module has no browser or external-runtime dependency.
 */
export interface ScoringCoachFixture {
  key: string
  seat: Wind
  round: Wind
  hand: string
  exposed: string[]
  publicExtra: string
  checks: readonly (readonly [discard: TileTypeId | null, winningTile: TileTypeId, unseen: number, discardPoints: number | null, selfDrawPoints: number | null])[]
}

export const SCORING_COACH_FIXTURES: readonly ScoringCoachFixture[] = [
  { key: 'A', seat: 'east', round: 'east', hand: 'D5 D5 D7 D8 D9 WN WN DR', exposed: ['WW WW WW', 'D3 D4 D5'], publicExtra: 'DR', checks: [['DR', 'WN', 2, 8, 9], ['DR', 'D5', 1, 9, 10]] },
  { key: 'B', seat: 'east', round: 'west', hand: 'C6 D4', exposed: ['C7 C8 C9', 'D4 D4 D4', 'B7 B8 B9', 'B5 B5 B5'], publicExtra: 'C6', checks: [['D4', 'C6', 2, 8, 4]] },
  { key: 'C', seat: 'south', round: 'west', hand: 'C6 B3 B4 B5 B6', exposed: ['DG DG DG', 'DR DR DR', 'C1 C2 C3'], publicExtra: 'C6 C6', checks: [['C6', 'B3', 3, 7, 8], ['C6', 'B6', 3, 7, 8], ['B3', 'C6', 1, 8, 9], ['B6', 'C6', 1, 8, 9]] },
  { key: 'D', seat: 'north', round: 'north', hand: 'C8 C8 C9 B3 B3 B5 B6 B7', exposed: ['C7 C7 C7', 'D7 D7 D7'], publicExtra: 'C8 C8', checks: [['C8', 'C7', 1, 10, 11], ['C9', 'B3', 2, 4, 5]] },
  { key: 'E', seat: 'east', round: 'east', hand: 'D2 D3 D4 D5 D5 D5 D7 D8 DR DR', exposed: ['WW WW WW'], publicExtra: '', checks: [[null, 'D6', 4, 7, 8]] },
  { key: 'F', seat: 'east', round: 'east', hand: 'D4 D4 D5 D5 D5 D6 D7 D8 WS WS', exposed: ['WW WW WW'], publicExtra: '', checks: [[null, 'D4', 2, null, null]] },
  { key: 'G', seat: 'west', round: 'east', hand: 'D1 D7 C2 C5 C8 B3 B6 B9 C6 C7 C8 D3 D3', exposed: [], publicExtra: '', checks: [[null, 'D4', 4, null, null]] },
  { key: 'H', seat: 'west', round: 'east', hand: 'D1 D7 C2 C5 C8 B3 B6 B9 D6 D7 D8 D3 D3', exposed: [], publicExtra: '', checks: [[null, 'D4', 4, null, null]] },
]

export function scoringCoachFixture(key: string): ScoringCoachFixture {
  const fixture = SCORING_COACH_FIXTURES.find((item) => item.key === key)
  if (!fixture) throw new Error(`Unknown scoring coach fixture ${key}`)
  return fixture
}

export function buildScoringCoachState(fixture: ScoringCoachFixture | string, forSeat: Seat = 0, reverseInstances = false): GameState {
  const source = typeof fixture === 'string' ? scoringCoachFixture(fixture) : fixture
  const state = startHand({ seed: 20261226, handNumber: 1, prevailingWind: source.round, dealerSeat: forSeat })
  const deck = buildDeck()
  const pool = reverseInstances ? deck.toReversed() : deck
  const used = new Set<TileInstanceId>()
  const allocate = (type: TileTypeId): TileInstanceId => {
    const id = pool.find((tile) => !used.has(tile) && typeIdOfInstance(tile) === type)
    if (id === undefined) throw new Error(`Fixture ${source.key} requires a fifth ${type}`)
    used.add(id)
    return id
  }
  const tokens = (text: string) => text.trim() ? text.trim().split(/\s+/) : []
  state.players = state.players.map((player) => ({ ...player, hand: emptyHand(), discards: [], score: 0 })) as unknown as GameState['players']
  const hand = state.players[forSeat].hand
  hand.concealedTiles = tokens(source.hand).map(allocate)
  hand.melds = source.exposed.map((text, index): Meld => {
    const tiles = tokens(text).map(allocate)
    const kind = tiles.every((tile) => typeIdOfInstance(tile) === typeIdOfInstance(tiles[0]!)) ? 'pung' : 'chow'
    return { id: `${forSeat}-${index}`, kind, exposure: 'exposed', tiles, ownerSeat: forSeat, claimedFrom: { seat: ((forSeat + 3) % 4) as Seat, discardTile: tiles[0]! } }
  })
  state.players[forSeat].seatWind = source.seat
  const publicSeat = ((forSeat + 1) % 4) as Seat
  state.players[publicSeat].discards = tokens(source.publicExtra).map(allocate)

  // Fill hidden hands only with unrelated types. This keeps every physical ID
  // in exactly one zone without encoding assumptions about the relevant waits.
  const relevantTypes = new Set(tokens([source.hand, ...source.exposed, source.publicExtra].join(' ')))
  for (const [, winningType] of source.checks) relevantTypes.add(winningType)
  for (const player of state.players) {
    if (player.seat === forSeat) continue
    for (const tile of pool) {
      if (player.hand.concealedTiles.length === 13) break
      if (tile >= 136 || used.has(tile) || relevantTypes.has(typeIdOfInstance(tile))) continue
      used.add(tile)
      player.hand.concealedTiles.push(tile)
    }
  }
  const remaining = deck.filter((tile) => !used.has(tile))
  state.wall = { tiles: remaining, frontIndex: 0, backIndex: remaining.length - 1 }
  const effectiveSize = hand.concealedTiles.length + 3 * hand.melds.length
  state.phase = effectiveSize === 14 ? 'awaitingDiscard' : 'awaitingDraw'
  state.currentSeat = forSeat
  state.actionLog = []
  delete state.pendingClaim
  delete state.result
  if (effectiveSize === 14) state.lastDrawnTile = hand.concealedTiles.at(-1)
  else delete state.lastDrawnTile
  return state
}

/** Read-only discard projection used by parity fixtures, without applying turns. */
export function projectScoringCoachDiscard(state: GameState, forSeat: Seat, type: TileTypeId | null): GameState {
  if (type === null) return state
  const player = state.players[forSeat]
  const index = player.hand.concealedTiles.findIndex((tile) => typeIdOfInstance(tile) === type)
  if (index < 0) throw new Error(`No ${type} in fixture hand`)
  const concealedTiles = player.hand.concealedTiles.slice()
  const [tile] = concealedTiles.splice(index, 1)
  const players = state.players.slice() as GameState['players']
  players[forSeat] = { ...player, hand: { ...player.hand, concealedTiles }, discards: [...player.discards, tile!] }
  return { ...state, players, phase: 'awaitingDraw', lastDrawnTile: undefined }
}

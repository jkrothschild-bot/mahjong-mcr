import type { GameState } from '../game-state.js'
import { typeIdOfInstance } from '../tiles.js'
import { buildScoringCoachState } from './scoring-coach-fixtures.js'

/** Owner-supplied advice regression, 2026-12-29. Public information is a
 * West pung and one South discard; hidden tiles do not influence analysis. */
export function suppliedHonourAdviceState(): GameState {
  const state = buildScoringCoachState({
    key: 'advice-four-equivalent-honours', seat: 'north', round: 'east',
    hand: 'C4 C5 C7 C9 D6 D6 D8 D9 B3 B4 WE WN DR DG',
    exposed: [], publicExtra: 'WW WW WW WS', checks: [],
  })
  const opponent = state.players[1]
  const pung = opponent.discards.filter(tile => typeIdOfInstance(tile) === 'WW')
  opponent.discards = opponent.discards.filter(tile => !pung.includes(tile))
  opponent.hand.melds = [{ id: 'advice-west-pung', ownerSeat: 1, kind: 'pung', exposure: 'exposed', tiles: pung }]
  // Return the three excess concealed copies to the wall. All physical IDs
  // remain in one zone and the opponent still holds ten concealed tiles.
  state.wall.tiles = [...state.wall.tiles, ...opponent.hand.concealedTiles.splice(10)]
  // Five otherwise unspecified bonuses reconcile the supplied wall85 with
  // the reported playing tiles; they do not change unseen standard copies.
  const bonuses = state.wall.tiles.filter(tile => tile >= 136).slice(0, 5)
  state.wall.tiles = state.wall.tiles.filter(tile => !bonuses.includes(tile))
  state.players[2].hand.flowers.push(...bonuses)
  state.wall.frontIndex = 0
  state.wall.backIndex = state.wall.tiles.length - 1
  return state
}

import type { GameState } from '../game-state.js'
import { typeIdOfInstance } from '../tiles.js'
import { northKnittedState } from './pre-tenpai-corpus.js'

/** The supplied Phase 2.1 table position, using the corpus's physical tiles.
 * Moving the existing public/bonus IDs preserves the wall and all copy counts.
 * Test/dev fixture only: no recommendation or scoring result is encoded here.
 */
export function phase21CoachState(): GameState {
  const state = northKnittedState()
  state.dealerSeat = 1
  const winds = ['north', 'east', 'south', 'west'] as const
  state.players.forEach((player, seat) => { player.seatWind = winds[seat]! })
  const publicTiles = state.players[1].discards
  state.players[1].discards = publicTiles.filter(tile => typeIdOfInstance(tile) === 'WS')
  state.players[2].discards = publicTiles.filter(tile => typeIdOfInstance(tile) === 'WW')
  state.players[3].discards = publicTiles.filter(tile => typeIdOfInstance(tile) === 'D1')
  const flowers = state.players[1].hand.flowers
  state.players[0].hand.flowers = flowers.slice(0, 1)
  state.players[1].hand.flowers = []
  state.players[2].hand.flowers = flowers.slice(1, 2)
  state.players[3].hand.flowers = flowers.slice(2)
  return state
}

import { startHand, type GameState } from '../game-state.js'
import { buildScoringCoachState, scoringCoachFixture, type ScoringCoachFixture } from './scoring-coach-fixtures.js'

export const NORTH_KNITTED_POSITION: ScoringCoachFixture = {
  key: 'phase2-north-knitted', seat: 'north', round: 'east',
  hand: 'C1 C2 C3 C4 C9 D3 D6 D9 B6 B9 WS DR DG DW',
  exposed: [], publicExtra: 'WS WW D1', checks: [],
}

export function northKnittedState(): GameState {
  const state = buildScoringCoachState(NORTH_KNITTED_POSITION)
  // The supplied position specifies wall 84 but only 14 concealed tiles and
  // three public discards. Four otherwise unreported bonus tiles account for
  // that physical difference without changing any standard-tile evidence.
  const bonus = state.wall.tiles.filter(tile => tile >= 136).slice(0, 4)
  state.players[1].hand.flowers.push(...bonus)
  state.wall.tiles = state.wall.tiles.filter(tile => !bonus.includes(tile))
  state.wall.backIndex = state.wall.tiles.length - 1
  return state
}

export function representativePreTenpaiStates(): { key: string; state: GameState }[] {
  const seeded = Array.from({ length: 25 }, (_, index) => {
    const seed = 73001 + index * 37
    return { key: `seed-${seed}`, state: startHand({ seed, handNumber: 1, prevailingWind: (['east', 'south', 'west', 'north'] as const)[index % 4]!, dealerSeat: 0 }) }
  })
  const prior = ['A', 'B', 'C', 'D'].map(key => ({ key: `phase1-${key}`, state: buildScoringCoachState(scoringCoachFixture(key)) }))
  return [...seeded, ...prior, { key: NORTH_KNITTED_POSITION.key, state: northKnittedState() }]
}

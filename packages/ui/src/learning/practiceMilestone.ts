import type { GameState } from '@mahjong-mcr/engine'
import { rulesModeFor, type GameConfig } from '../app/gameConfig.js'
import { HUMAN_SEAT } from '../game/humanSeat.js'

export function isCompletedPracticeHand(config: GameConfig, state: GameState): boolean {
  return rulesModeFor(config) === 'practice'
    && state.phase === 'handEnded'
    && state.result?.outcome === 'win'
    && state.result.winnerSeats?.includes(HUMAN_SEAT) === true
}

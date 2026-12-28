import type { GameState } from '@mahjong-mcr/engine'
import { rulesModeFor, type GameConfig } from '../app/gameConfig.js'

export function isCompletedPracticeHand(config: GameConfig, state: GameState): boolean {
  return rulesModeFor(config) === 'practice'
    && state.phase === 'handEnded'
    && (state.result?.outcome === 'win' || state.result?.outcome === 'exhaustiveDraw')
}

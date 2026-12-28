import { describe, expect, it } from 'vitest'
import { initLoopState } from '../game/useGameLoop.js'
import { isCompletedPracticeHand } from './practiceMilestone.js'

const PRACTICE = { variant: 'mcr', rules: 'practice', mode: 'solo', assistance: 'learning' } as const
const MCR = { ...PRACTICE, rules: 'mcr' } as const

describe('Practice learning milestone', () => {
  it('requires a finished Practice hand, including a draw or bot win', () => {
    const playing = initLoopState(42, 'practice').gameState
    expect(isCompletedPracticeHand(PRACTICE, playing)).toBe(false)
    expect(isCompletedPracticeHand(PRACTICE, { ...playing, phase: 'handEnded', result: { outcome: 'exhaustiveDraw' } })).toBe(true)
    expect(isCompletedPracticeHand(PRACTICE, { ...playing, phase: 'handEnded', result: { outcome: 'win', winnerSeats: [1] } })).toBe(true)
    expect(isCompletedPracticeHand(MCR, { ...playing, phase: 'handEnded', result: { outcome: 'win', winnerSeats: [0] } })).toBe(false)
    expect(isCompletedPracticeHand(PRACTICE, { ...playing, phase: 'handEnded', result: { outcome: 'win', winnerSeats: [0] } })).toBe(true)
  })
})

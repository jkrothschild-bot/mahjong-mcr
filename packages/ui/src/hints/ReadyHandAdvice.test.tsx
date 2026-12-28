import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { analyzeReadyHand, typeIdOfInstance } from '@mahjong-mcr/engine'
import { buildScoringCoachState } from '../../../engine/src/testing/scoring-coach-fixtures.js'
import { BestMoveTab } from './BestMoveTab.js'

function renderCase(key: string) {
  const state = buildScoringCoachState(key)
  const hand = state.players[0].hand
  const analysis = analyzeReadyHand(state, 0)
  render(<BestMoveTab hand={hand} state={state} forSeat={0} analysis={analysis} prevailingWind={state.prevailingWind} seatWind={state.players[0].seatWind} />)
  return { state, analysis }
}

describe('Hand Coach scoring-aware ready-hand advice', () => {
  it('A: names Red Dragon, both pairs, three unseen copies, the 8/9 and 9/10 rows, and Tile Hog evidence', () => {
    const { analysis } = renderCase('A')
    expect(typeIdOfInstance(analysis.recommendedDiscard!)).toBe('DR')
    const advice = screen.getByTestId('ready-hand-advice')
    expect(advice).toHaveTextContent('Discard Red Dragon.')
    expect(advice).toHaveTextContent('Keep both pairs')
    expect(advice).toHaveTextContent('2 winning tile types, 3 unseen copies')
    expect(within(screen.getByTestId('wait-WN')).getAllByTestId('scenario-score').map(el => el.textContent)).toEqual(['8 pts', '9 pts'])
    expect(within(screen.getByTestId('wait-D5')).getAllByTestId('scenario-score').map(el => el.textContent)).toEqual(['9 pts', '10 pts'])
    expect(advice).toHaveTextContent('You hold 2. 1 is in your melds.')
    expect(advice).toHaveTextContent('Tile Hog (2 points)')
    expect(advice).not.toHaveTextContent('Last Tile (4 points)')
  })

  it('B: prefers the live discard-only pair over a fifth-tile wait', () => {
    const { analysis } = renderCase('B')
    expect(typeIdOfInstance(analysis.recommendedDiscard!)).toBe('D4')
    const advice = screen.getByTestId('ready-hand-advice')
    expect(advice).toHaveTextContent('Discard 4 Dots.')
    expect(advice).toHaveTextContent('6 Characters scores 8 on a discard and 4 self-drawn')
    expect(advice).toHaveTextContent('Discarding 6 Characters instead would require a fifth 4 Dots')
  })

  it('E: states 7 on a discard and 8 self-drawn without using flowers for the minimum', () => {
    renderCase('E')
    const advice = screen.getByTestId('ready-hand-advice')
    expect(advice).toHaveTextContent('Current hand — waiting tiles')
    expect(advice).toHaveTextContent('6 Dots scores 7 on a discard and 8 self-drawn')
    expect(within(screen.getByTestId('wait-D6')).getAllByTestId('scenario-score').map(el => el.textContent)).toEqual(['7 pts', '8 pts'])
    expect(advice).toHaveTextContent('before flowers')
  })
})

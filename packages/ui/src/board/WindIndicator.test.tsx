import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { advanceMatch, startMatch, type MatchState } from '@mahjong-mcr/engine'
import { WindIndicator } from './WindIndicator.js'

function matchAtHand(hand: number): MatchState {
  let match = startMatch(1)
  while (match.matchHandNumber < hand) match = advanceMatch(match)
  return match
}

describe('WindIndicator', () => {
  it.each([
    [1, 'East round · Hand 1 of 16'],
    [4, 'East round · Hand 4 of 16'],
    [5, 'South round · Hand 5 of 16'],
    [16, 'North round · Hand 16 of 16'],
  ])('shows the round and match progress at hand %i', (hand, text) => {
    render(<WindIndicator matchState={matchAtHand(hand)} />)
    expect(screen.getByRole('button').textContent).toBe(text)
  })

  it('stays on hand 16 once the match is complete', () => {
    render(<WindIndicator matchState={advanceMatch(matchAtHand(16))} />)
    expect(screen.getByRole('button').textContent).toBe('North round · Hand 16 of 16')
  })

  it('explains the round on request and closes from the button, Escape or outside', () => {
    render(<WindIndicator matchState={matchAtHand(5)} />)
    const button = screen.getByTestId('wind-indicator')
    const dialog = () => screen.queryByRole('dialog', { name: 'Match progress' })
    expect(button).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(dialog()).toHaveTextContent('South is the Prevalent Wind. In MCR, a Pung of it scores 2 points.')
    expect(dialog()).toHaveTextContent('A full match is 16 hands: four rounds (East, South, West, North) of four hands each.')
    expect(dialog()).toHaveTextContent('You can stop at any time.')
    expect(screen.getByRole('button', { name: 'Got it' })).toHaveFocus()

    fireEvent.click(screen.getByRole('button', { name: 'Got it' }))
    expect(dialog()).not.toBeInTheDocument()
    expect(button).toHaveFocus()

    fireEvent.click(button)
    fireEvent.keyDown(screen.getByRole('button', { name: 'Got it' }), { key: 'Escape' })
    expect(dialog()).not.toBeInTheDocument()

    fireEvent.click(button)
    fireEvent.click(screen.getByTestId('match-progress-backdrop'))
    expect(dialog()).not.toBeInTheDocument()
  })
})

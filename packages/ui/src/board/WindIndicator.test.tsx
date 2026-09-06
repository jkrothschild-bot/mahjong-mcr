import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { startMatch } from '@mahjong-mcr/engine'
import { WindIndicator } from './WindIndicator.js'

describe('WindIndicator', () => {
  it('clearly labels the prevalent wind and shows round/match progress', () => {
    const matchState = { ...startMatch(1), roundHandIndex: 2 as const, matchHandNumber: 2 }
    render(<WindIndicator matchState={matchState} />)
    expect(screen.getByTestId('wind-indicator')).toHaveTextContent('Prevalent Wind: East')
    expect(screen.getByTestId('wind-indicator')).toHaveTextContent('Round Hand 2/4')
    expect(screen.getByTestId('wind-indicator')).toHaveTextContent('Match 2/16')
    fireEvent.focus(screen.getByTestId('wind-indicator'))
    expect(screen.getByRole('tooltip')).toHaveTextContent('The wind for the current round. It can affect how some hands are scored.')
  })
})

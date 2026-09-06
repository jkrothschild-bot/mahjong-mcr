import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { buildWall, drawTile, drawableRemaining } from '@mahjong-mcr/engine'
import { WallCounter } from './WallCounter.js'

describe('WallCounter', () => {
  it('shows how many tiles remain drawable', () => {
    let wall = buildWall(1)
    const before = drawableRemaining(wall)
    const { rerender } = render(<WallCounter wall={wall} />)
    expect(screen.getByTestId('wall-count')).toHaveTextContent(String(before))
    fireEvent.focus(screen.getByTestId('wall-count').parentElement!)
    expect(screen.getByRole('tooltip')).toHaveTextContent('The number of tiles still remaining in the wall.')

    wall = drawTile(wall, 'front').wall
    rerender(<WallCounter wall={wall} />)
    expect(screen.getByTestId('wall-count')).toHaveTextContent(String(before - 1))
  })
})

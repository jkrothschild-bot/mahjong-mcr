import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Tooltip } from './Tooltip.js'

describe('Tooltip', () => {
  it('associates its content with the control and opens on keyboard focus', () => {
    render(<Tooltip content="Helpful explanation"><button type="button">Action</button></Tooltip>)
    const button = screen.getByRole('button', { name: 'Action' })
    const tooltipId = button.getAttribute('aria-describedby')!

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    fireEvent.focus(button)
    expect(screen.getByRole('tooltip')).toHaveTextContent('Helpful explanation')
    expect(screen.getByRole('tooltip')).toHaveAttribute('id', tooltipId)
    fireEvent.blur(button)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('opens on hover without changing the control action', () => {
    render(<Tooltip content="Hover explanation"><button type="button">Action</button></Tooltip>)
    const button = screen.getByRole('button', { name: 'Action' })
    fireEvent.mouseEnter(button)
    expect(screen.getByRole('tooltip')).toHaveTextContent('Hover explanation')
    fireEvent.mouseLeave(button)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })
})

import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DiscardHint, DiscardHintToggle } from './DiscardHint.js'

describe('DiscardHint', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('names both discard gestures and both ways to arrange', () => {
    render(<DiscardHint visible />)
    const hint = screen.getByTestId('discard-hint')
    expect(hint).toHaveTextContent('Discard: drag to table, or double-click')
    expect(hint).toHaveTextContent('Arrange: drag along hand, or use Sort')
    expect(hint).not.toHaveTextContent('Need this again?')
    expect(screen.getByText('double-click')).toHaveClass('whitespace-nowrap')
  })

  it('says double-tap when the primary pointer is touch', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(pointer: coarse)' }))
    render(<DiscardHint visible />)
    expect(screen.getByTestId('discard-hint')).toHaveTextContent('Discard: drag to table, or double-tap')
  })

  it('falls back to mouse wording when matchMedia is unavailable', () => {
    vi.stubGlobal('matchMedia', undefined)
    render(<DiscardHint visible />)
    expect(screen.getByTestId('discard-hint')).toHaveTextContent('double-click')
  })

  it('is readable by screen readers', () => {
    render(<DiscardHint id="tip" visible />)
    expect(screen.getByTestId('discard-hint')).not.toHaveAttribute('aria-hidden')
    expect(screen.getByTestId('discard-hint')).toHaveAttribute('id', 'tip')
  })

  it('renders nothing when hidden', () => {
    render(<DiscardHint visible={false} />)
    expect(screen.queryByTestId('discard-hint')).not.toBeInTheDocument()
  })

  it('never swallows a pointer event aimed at the tiles behind it', () => {
    render(<DiscardHint visible />)
    expect(screen.getByTestId('discard-hint').className).toContain('pointer-events-none')
  })
})

describe('DiscardHintToggle', () => {
  it('names the action it will take, reports its state and calls back', () => {
    const onToggle = vi.fn()
    const { rerender } = render(<DiscardHintToggle controlsId="tip" visible onToggle={onToggle} />)
    const hide = screen.getByRole('button', { name: 'Hide tip', expanded: true })
    expect(hide).toHaveAttribute('aria-controls', 'tip')
    fireEvent.click(hide)
    expect(onToggle).toHaveBeenCalledOnce()

    rerender(<DiscardHintToggle controlsId="tip" visible={false} onToggle={onToggle} />)
    expect(screen.getByRole('button', { name: 'Show tip', expanded: false })).toBeInTheDocument()
  })
})

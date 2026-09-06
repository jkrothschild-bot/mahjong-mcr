import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { McrScoringGuide } from './McrScoringGuide.js'

describe('McrScoringGuide cheat sheet entry point', () => {
  it('opens from Page 5 and returns to the same learning progress', () => {
    const onClose = vi.fn()
    render(<McrScoringGuide onBack={() => {}} onClose={onClose} />)
    const guide = screen.getByRole('dialog', { name: 'MCR Scoring Basics' })
    for (let page = 1; page < 5; page++) fireEvent.click(within(guide).getByRole('button', { name: 'Next' }))

    expect(within(guide).getByRole('heading', { name: 'Don’t worry about memorising all 81 fans' })).toBeInTheDocument()
    expect(guide).toHaveTextContent(/You do not need to remember them all/i)
    const open = within(guide).getByRole('button', { name: 'View the 81-Fan Cheat Sheet' })
    open.focus()
    fireEvent.click(open)
    expect(screen.getByRole('dialog', { name: 'MCR 81-Fan Cheat Sheet' })).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'MCR 81-Fan Cheat Sheet' })).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'MCR Scoring Basics' })).toHaveTextContent('Page 5 of 5')
    expect(within(guide).getByRole('heading', { name: 'What Should I Aim For?' })).toBeInTheDocument()
    expect(open).toHaveFocus()
    expect(onClose).not.toHaveBeenCalled()
  })
})

import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AccountControl, accountDisplayName } from './AccountControl.js'

const USER = { id: 'user-1', email: 'kevin@example.com', displayName: 'Kevin Rothschild' }

function renderControl(onSignOut = vi.fn(async () => {})) {
  render(<MemoryRouter><AccountControl user={USER} onSignOut={onSignOut} /></MemoryRouter>)
  return onSignOut
}

describe('AccountControl', () => {
  it('keeps identity text out of the fixed-width trigger and exposes it on hover', () => {
    renderControl()
    const trigger = screen.getByRole('button', { name: 'Account' })
    expect(trigger).toHaveClass('size-11')
    expect(trigger).not.toHaveTextContent(USER.displayName)
    fireEvent.mouseEnter(trigger)
    expect(screen.getByRole('tooltip')).toHaveTextContent(USER.displayName)
  })

  it('does not let an extremely long display name change the trigger width', () => {
    const longName = 'Kevin Rothschild With An Extremely Long Account Display Name That Must Stay In The Popover'
    render(<MemoryRouter><AccountControl user={{ ...USER, displayName: longName }} onSignOut={() => {}} /></MemoryRouter>)
    const trigger = screen.getByRole('button', { name: 'Account' })
    expect(trigger).toHaveClass('size-11')
    expect(trigger).not.toHaveTextContent(longName)
    fireEvent.click(trigger)
    expect(screen.getByRole('menu')).toHaveTextContent(longName)
    expect(screen.getByText(longName)).toHaveClass('break-words')
  })

  it('opens an accessible menu with the current identity and existing actions', () => {
    renderControl()
    const trigger = screen.getByRole('button', { name: 'Account' })
    fireEvent.click(trigger)
    const menu = screen.getByRole('menu', { name: 'Account menu' })
    expect(menu).toHaveTextContent(USER.displayName)
    expect(menu).toHaveTextContent(USER.email)
    expect(screen.getByRole('menuitem', { name: 'Account' })).toHaveAttribute('href', '/account')
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toBeInTheDocument()
  })

  it('hides the name tooltip while the menu is open', () => {
    renderControl()
    const trigger = screen.getByRole('button', { name: 'Account' })
    fireEvent.mouseEnter(trigger)
    fireEvent.click(trigger)
    expect(screen.getByRole('menu')).toBeInTheDocument()
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('closes with Escape, returns focus, and closes on an outside press', () => {
    renderControl()
    const trigger = screen.getByRole('button', { name: 'Account' })
    fireEvent.click(trigger)
    expect(screen.getByRole('menuitem', { name: 'Account' })).toHaveFocus()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
    fireEvent.click(trigger)
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('runs the supplied sign-out workflow', async () => {
    const onSignOut = renderControl()
    fireEvent.click(screen.getByRole('button', { name: 'Account' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }))
    await waitFor(() => expect(onSignOut).toHaveBeenCalledOnce())
  })

  it('uses email when display name is unavailable', () => {
    expect(accountDisplayName({ id: 'user-2', email: 'player@example.com' })).toBe('player@example.com')
    expect(accountDisplayName({ id: 'user-3', email: 'player@example.com', displayName: '  ' })).toBe('player@example.com')
  })
})

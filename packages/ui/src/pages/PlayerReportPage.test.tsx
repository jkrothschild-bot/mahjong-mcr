import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { getVisitorId } from '../analytics/analyticsIdentity.js'
import type { PlayerReport, PlayerReportService, PlayerRow } from '../analytics/playerReport.js'
import type { AuthService } from '../auth/AuthService.js'
import { AuthProvider } from '../auth/AuthContext.js'
import { CurrentUserRoleProvider } from '../auth/CurrentUserRoleContext.js'
import type { AppRole } from '../auth/UserRoleService.js'
import { PlayerReportPage } from './PlayerReportPage.js'

const player = (visitorId: string, changes: Partial<PlayerRow> = {}): PlayerRow => ({
  visitorId, firstSeen: '2026-12-29T01:00:00Z', lastSeen: '2026-12-30T01:00:00Z', firstPlayed: '2026-12-30T00:00:00Z',
  visits: 1, gamesStarted: 1, handsFinished: 2, hintsOpened: 0, country: null, siteSeconds: null, playSeconds: null, hasAccount: false, own: null, ...changes,
})

function setup(visitors: PlayerRow[], { role = 'admin' as AppRole, signedIn = true, seenAt = '2026-12-29T12:00:00Z' as string | null } = {}) {
  const report: PlayerReport = { generatedAt: '2026-12-30T02:00:00Z', seenAt, total: visitors.length, visitors }
  const service = { load: vi.fn(async () => report), setOwn: vi.fn(async () => {}), markSeen: vi.fn(async () => {}) } satisfies PlayerReportService
  const auth: AuthService = {
    configured: true, getCurrentUser: vi.fn(async () => signedIn ? { id: 'user-1', email: 'admin@example.com' } : null),
    signUp: vi.fn(), signIn: vi.fn(), signOut: vi.fn(), resetPassword: vi.fn(), updatePassword: vi.fn(), updateAccount: vi.fn(), subscribe: vi.fn(() => () => {}),
  }
  const roles = { getRole: async () => role }
  render(<MemoryRouter initialEntries={['/admin/players']}><AuthProvider service={auth}><CurrentUserRoleProvider service={roles}><Routes>
    <Route path="/admin/players" element={<PlayerReportPage service={service} />} /><Route path="/" element={<h1>Landing</h1>} /><Route path="/login" element={<h1>Login</h1>} />
  </Routes></CurrentUserRoleProvider></AuthProvider></MemoryRouter>)
  return service
}

describe('PlayerReportPage', () => {
  it('counts only new players who are not the administrator', async () => {
    setup([
      player('newguest-1'), player('oldguest-1', { firstPlayed: '2026-12-29T02:00:00Z' }),
      player('looker00-1', { firstPlayed: null }), player('markedme-1', { own: 'marked' }), player('signedin-1', { own: 'signed_in' }),
    ])
    expect(await screen.findByText('1 new player')).toBeInTheDocument()
    const players = within(screen.getByRole('region', { name: 'Players' }))
    expect(players.getAllByRole('listitem')).toHaveLength(2)
    expect(players.getAllByText('New')).toHaveLength(1)
    expect(within(screen.getByRole('region', { name: 'You' })).getAllByRole('listitem')).toHaveLength(2)
    expect(within(screen.getByRole('region', { name: 'Looked but didn’t play' })).getAllByRole('listitem')).toHaveLength(1)
  })

  it('names the country, or says when it was not recorded', async () => {
    setup([player('canada00-1', { country: 'CA' }), player('nowhere0-1')])
    expect(await screen.findByText(/Canada/)).toBeInTheDocument()
    expect(screen.getByText(/Country unknown/)).toBeInTheDocument()
  })

  it('shows time playing and on the site', async () => {
    setup([player('longplay-1', { siteSeconds: 4500, playSeconds: 3720 }), player('looker00-1', { firstPlayed: null, siteSeconds: 20 }), player('before00-1')])
    expect(await screen.findByText('1 h 2 min playing, 1 h 15 min on the site in total')).toBeInTheDocument()
    expect(screen.getByText('under 1 min on the site')).toBeInTheDocument()
    expect(screen.getByText('Time not recorded')).toBeInTheDocument()
  })

  it('claims the current browser before loading the report', async () => {
    const service = setup([])
    expect(await screen.findByText('No new players')).toBeInTheDocument()
    expect(service.setOwn).toHaveBeenCalledWith(getVisitorId(), true)
    expect(service.setOwn.mock.invocationCallOrder[0]).toBeLessThan(service.load.mock.invocationCallOrder[0]!)
  })

  it('marks a browser as mine and players as seen', async () => {
    const service = setup([player('newguest-1')], { seenAt: null })
    fireEvent.click(await screen.findByRole('button', { name: 'This is me: Guest newguest' }))
    await waitFor(() => expect(service.setOwn).toHaveBeenCalledWith('newguest-1', true))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Mark as seen' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Mark as seen' }))
    await waitFor(() => expect(service.markSeen).toHaveBeenCalledWith('2026-12-30T02:00:00Z'))
  })

  it.each([{ role: 'user' as const, signedIn: true, to: 'Landing' }, { role: 'user' as const, signedIn: false, to: 'Login' }])('sends others to $to without loading data', async ({ role, signedIn, to }) => {
    const service = setup([], { role, signedIn })
    expect(await screen.findByRole('heading', { name: to })).toBeInTheDocument()
    expect(service.load).not.toHaveBeenCalled()
  })
})

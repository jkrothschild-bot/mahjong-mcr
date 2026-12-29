import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../app/RootApp.js'
import { AuthProvider } from './AuthContext.js'
import { AuthRedirects } from './AuthRedirects.js'
import { readAuthLanding, type AuthLanding } from './authLanding.js'
import { SupabaseAuthService } from './supabaseAuthService.js'

const SESSION = { user: { id: 'user-1', email: 'player@example.com', user_metadata: {} } }
const LINK: AuthLanding = { errorCode: null, hasSession: true }
const EXPIRED: AuthLanding = { errorCode: 'otp_expired', hasSession: false }

// Like Supabase's client: events reach current listeners only, never late ones.
function fakeSupabase(session: typeof SESSION | null) {
  const listeners = new Set<(event: string, session: unknown) => void>()
  const auth = {
    getSession: async () => ({ data: { session }, error: null }),
    onAuthStateChange: (listener: (event: string, session: unknown) => void) => {
      listeners.add(listener)
      return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } }
    },
    updateUser: vi.fn(async () => ({ data: { user: SESSION.user }, error: null as Error | null })),
  }
  return { auth, service: new SupabaseAuthService({ auth } as unknown as SupabaseClient), emit: (event: string) => { for (const listener of [...listeners]) listener(event, SESSION) } }
}

function Where() { const { pathname, search, hash } = useLocation(); return <output data-testid="where">{pathname + search + hash}</output> }
const where = () => screen.getByTestId('where').textContent
function open(path: string, service: SupabaseAuthService, landing: AuthLanding) {
  return render(<MemoryRouter initialEntries={[path]}><AuthProvider service={service}><AppRoutes /><AuthRedirects landing={landing} /><Where /></AuthProvider></MemoryRouter>)
}

beforeEach(() => { window.localStorage.clear(); window.sessionStorage.clear() })

describe('password recovery', () => {
  it.each(['/', '/play', '/login', '/reset', '/account', '/no-such-page'])('opens the new password form when the link lands on %s', async (path) => {
    const { service, emit } = fakeSupabase(SESSION)
    open(path, service, LINK)
    act(() => emit('PASSWORD_RECOVERY'))
    expect(await screen.findByLabelText('New password')).toBeInTheDocument()
    expect(where()).toBe('/account?reset=1')
  })

  it('still works when the event fires before AuthProvider subscribes', async () => {
    const { service, emit } = fakeSupabase(SESSION)
    emit('PASSWORD_RECOVERY')
    open('/', service, LINK)
    expect(await screen.findByLabelText('New password')).toBeInTheDocument()
    expect(where()).toBe('/account?reset=1')
  })

  it('does not pull other open tabs away from their page', async () => {
    const { service, emit } = fakeSupabase(SESSION)
    open('/play', service, { errorCode: null, hasSession: false })
    await act(async () => emit('PASSWORD_RECOVERY'))
    expect(where()).toBe('/play')
  })

  it.each(['/account', '/account?reset=1'])('confirms the change on %s and links to the homepage', async (path) => {
    const { service, emit, auth } = fakeSupabase(SESSION)
    open(path, service, { errorCode: null, hasSession: false })
    act(() => emit('PASSWORD_RECOVERY'))
    fireEvent.change(await screen.findByLabelText('New password'), { target: { value: 'new-password' } })
    fireEvent.click(screen.getByRole('button', { name: 'Update password' }))
    expect(await screen.findByText('Your password has been changed.')).toHaveAttribute('role', 'status')
    expect(auth.updateUser).toHaveBeenCalledWith({ password: 'new-password' })
    expect(screen.queryByLabelText('New password')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: 'Go to the homepage' }))
    expect(where()).toBe('/')
  })

  it('keeps the form and explains when the change fails', async () => {
    const { service, auth } = fakeSupabase(SESSION)
    auth.updateUser.mockResolvedValueOnce({ data: { user: SESSION.user }, error: new Error('refused') })
    open('/account?reset=1', service, LINK)
    fireEvent.change(await screen.findByLabelText('New password'), { target: { value: 'new-password' } })
    fireEvent.click(screen.getByRole('button', { name: 'Update password' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to update the password')
    expect(screen.queryByText('Your password has been changed.')).not.toBeInTheDocument()
  })

  it('forgets the recovery once the password is changed', async () => {
    const { service, emit } = fakeSupabase(SESSION)
    emit('PASSWORD_RECOVERY')
    await service.updatePassword('new-password')
    const handler = vi.fn()
    service.subscribe(handler)
    await Promise.resolve()
    expect(handler).not.toHaveBeenCalled()
  })
})

describe('failed email links', () => {
  it.each([['signed out', null], ['signed in', SESSION]])('explains an expired link when %s', async (_label, session) => {
    for (const path of ['/', '/account?reset=1', '/no-such-page']) {
      const { unmount } = open(path, fakeSupabase(session).service, EXPIRED)
      expect(await screen.findByRole('alert')).toHaveTextContent('This link has expired or has already been used. Request a new one below.')
      await act(async () => {})
      expect(where()).toBe('/reset')
      expect(screen.getByRole('button', { name: 'Send reset link' })).toBeInTheDocument()
      expect(screen.getByRole('alert').parentElement!.querySelector('a[href="/login"]')).toHaveTextContent('Log in')
      unmount()
    }
  })

  it('explains any other auth error without claiming the link expired', async () => {
    open('/', fakeSupabase(null).service, { errorCode: 'bad_oauth_state', hasSession: false })
    expect(await screen.findByRole('alert')).toHaveTextContent('This link didn’t work. Request a new one below.')
  })

  it('shows no link message on an ordinary visit', () => {
    open('/reset', fakeSupabase(null).service, { errorCode: null, hasSession: false })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('readAuthLanding', () => {
  const ERROR = 'error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid'
  it.each([
    [`/account?reset=1#${ERROR}&sb=`, '/account?reset=1'],
    [`/account?reset=1&${ERROR}`, '/account?reset=1'],
    [`/?${ERROR}#${ERROR}`, '/'],
    [`/#${ERROR}`, '/'],
  ])('reads and removes the error in %s', (url, cleaned) => {
    window.history.replaceState(null, '', url)
    expect(readAuthLanding()).toEqual({ errorCode: 'otp_expired', hasSession: false })
    expect(window.location.pathname + window.location.search + window.location.hash).toBe(cleaned)
  })

  it.each([
    ['/#access_token=abc&type=recovery', true],
    ['/?code=abc', true],
    ['/play?learning=path', false],
  ])('leaves %s alone', (url, hasSession) => {
    window.history.replaceState(null, '', url)
    expect(readAuthLanding()).toEqual({ errorCode: null, hasSession })
    expect(window.location.pathname + window.location.search + window.location.hash).toBe(url)
    window.history.replaceState(null, '', '/')
  })
})

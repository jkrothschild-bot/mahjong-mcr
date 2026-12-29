import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthError, type SupabaseClient } from '@supabase/supabase-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AnalyticsProvider } from '../analytics/AnalyticsContext.js'
import { AuthProvider } from '../auth/AuthContext.js'
import { SupabaseAuthService } from '../auth/supabaseAuthService.js'
import { RegisterPage } from './RegisterPage.js'

const track = vi.fn()

// The real auth service over a stubbed Supabase client, so each case runs from
// Supabase's response to the text on screen.
async function register(response: unknown) {
  const client = { auth: {
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    signUp: async () => response,
  } } as unknown as SupabaseClient
  render(<MemoryRouter><AuthProvider service={new SupabaseAuthService(client)}><AnalyticsProvider service={{ track }}><RegisterPage /></AnalyticsProvider></AuthProvider></MemoryRouter>)
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'player@example.com' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret-password' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Create account' })).toBeEnabled())
}
const failure = (code?: string) => ({ data: { user: null, session: null }, error: new AuthError('Raw Supabase text', 422, code) })
const success = (identities: unknown[]) => ({ data: { user: { id: 'user-1', email: 'player@example.com', user_metadata: {}, identities }, session: null }, error: null })
const events = () => track.mock.calls.map(([event]) => event)

function expectAccountExists() {
  const alert = screen.getByRole('alert')
  expect(alert).toHaveTextContent(/^An account with this email already exists\. Log in or reset your password\.$/)
  expect(alert.querySelector('a[href="/login"]')).toHaveTextContent('Log in')
  expect(alert.querySelector('a[href="/reset"]')).toHaveTextContent('reset your password')
}

beforeEach(() => { track.mockClear(); vi.spyOn(console, 'warn').mockImplementation(() => {}) })
afterEach(() => vi.restoreAllMocks())

describe('RegisterPage sign-up errors', () => {
  it.each(['user_already_exists', 'email_exists'])('links to log in and password reset for %s', async (code) => {
    await register(failure(code))
    expectAccountExists()
  })

  it.each([
    ['weak_password', /Choose a stronger one/],
    ['over_email_send_rate_limit', /^Too many attempts\. Please try again later\.$/],
    ['over_request_rate_limit', /^Too many attempts\. Please try again later\.$/],
    ['email_address_invalid', /^Enter a valid email address\.$/],
    ['email_address_not_authorized', /^We can’t send email to this address at the moment\. You can still play as a guest\.$/],
    ['signup_disabled', /^Unable to create the account\. Check your details and try again\.$/],
    [undefined, /^Unable to create the account\. Check your details and try again\.$/],
  ])('explains %s', async (code, text) => {
    await register(failure(code))
    expect(screen.getByRole('alert')).toHaveTextContent(text)
    expect(events()).toEqual(['registration_started'])
  })

  it('treats a success with no identities as an existing account', async () => {
    await register(success([]))
    expectAccountExists()
    expect(screen.queryByText(/Check your email/)).not.toBeInTheDocument()
    expect(events()).toEqual(['registration_started'])
  })

  it('still asks a new user to check their email', async () => {
    await register(success([{ id: 'identity-1' }]))
    expect(screen.getByRole('status')).toHaveTextContent('Check your email to verify your account')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(events()).toEqual(['registration_started', 'registration_completed'])
  })
})

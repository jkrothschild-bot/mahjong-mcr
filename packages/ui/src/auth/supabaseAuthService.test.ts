import { AuthError, type SupabaseClient } from '@supabase/supabase-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SignUpError } from './authTypes.js'
import { SupabaseAuthService } from './supabaseAuthService.js'

const EMAIL = 'player@example.com'
const PASSWORD = 'secret-password'
const user = (identities?: unknown[]) => ({ id: 'user-1', email: EMAIL, user_metadata: {}, ...(identities ? { identities } : {}) })

function signUp(response: unknown) {
  const client = { auth: {
    signUp: vi.fn(async () => response),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  } } as unknown as SupabaseClient
  return new SupabaseAuthService(client).signUp(EMAIL, PASSWORD)
}
const failure = (code?: string) => ({ data: { user: null, session: null }, error: new AuthError(`Supabase text about ${EMAIL} and ${PASSWORD}`, 422, code) })

let warn: ReturnType<typeof vi.spyOn>
beforeEach(() => { warn = vi.spyOn(console, 'warn').mockImplementation(() => {}) })
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks() })

describe('SupabaseAuthService.signUp', () => {
  it.each([
    ['user_already_exists', 'accountExists'],
    ['email_exists', 'accountExists'],
    ['weak_password', 'weakPassword'],
    ['over_email_send_rate_limit', 'rateLimited'],
    ['over_request_rate_limit', 'rateLimited'],
    ['email_address_invalid', 'invalidEmail'],
    ['email_address_not_authorized', 'emailNotAuthorized'],
  ])('maps %s to %s', async (code, type) => {
    const error = await signUp(failure(code)).catch((cause: unknown) => cause)
    expect(error).toBeInstanceOf(SignUpError)
    expect(error).toMatchObject({ type })
  })

  it.each(['signup_disabled', undefined])('passes on the original error for code %s', async (code) => {
    const response = failure(code)
    await expect(signUp(response)).rejects.toBe(response.error)
  })

  it('treats a user with no identities as an existing account', async () => {
    await expect(signUp({ data: { user: user([]), session: null }, error: null })).rejects.toMatchObject({ name: 'SignUpError', type: 'accountExists' })
  })

  it.each([['one identity', [{ id: 'identity-1' }]], ['identities left out', undefined]])('accepts a new user with %s', async (_label, identities) => {
    await expect(signUp({ data: { user: user(identities), session: null }, error: null })).resolves.toEqual({ user: null, requiresEmailVerification: true })
  })

  it('logs only the error code, and only in development', async () => {
    vi.stubEnv('DEV', true)
    await signUp(failure('weak_password')).catch(() => {})
    await signUp(failure()).catch(() => {})
    expect(warn.mock.calls).toEqual([['Sign-up failed:', 'weak_password'], ['Sign-up failed:', 'no error code']])
    warn.mockClear()
    vi.stubEnv('DEV', false)
    await signUp(failure('weak_password')).catch(() => {})
    expect(warn).not.toHaveBeenCalled()
  })
})

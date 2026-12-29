import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AuthError, type SupabaseClient } from '@supabase/supabase-js'
import { StrictMode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AnalyticsProvider } from '../analytics/AnalyticsContext.js'
import { LoginPage } from '../pages/LoginPage.js'
import { RegisterPage } from '../pages/RegisterPage.js'
import { ResetPasswordPage } from '../pages/ResetPasswordPage.js'
import { AuthProvider } from './AuthContext.js'
import { SupabaseAuthService } from './supabaseAuthService.js'
import type { TurnstileOptions } from './turnstile.js'

const refused = () => ({ data: { user: null, session: null }, error: new AuthError('refused', 400, 'captcha_failed') })
const auth = {
  getSession: async () => ({ data: { session: null }, error: null }),
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  signUp: vi.fn(async (_request: unknown) => refused()),
  signInWithPassword: vi.fn(async (_request: unknown) => refused()),
  resetPasswordForEmail: vi.fn(async (_email: string, _options: unknown) => refused()),
}
const turnstile = { render: vi.fn((_element: HTMLElement, _options: TurnstileOptions) => 'widget-1'), reset: vi.fn(), remove: vi.fn() }
const options = () => turnstile.render.mock.lastCall![1]

const FORMS = {
  login: { page: <LoginPage />, button: 'Log in', sentToken: () => (auth.signInWithPassword.mock.lastCall![0] as { options: { captchaToken?: string } }).options.captchaToken, call: auth.signInWithPassword },
  signUp: { page: <RegisterPage />, button: 'Create account', sentToken: () => (auth.signUp.mock.lastCall![0] as { options: { captchaToken?: string } }).options.captchaToken, call: auth.signUp },
  reset: { page: <ResetPasswordPage />, button: 'Send reset link', sentToken: () => (auth.resetPasswordForEmail.mock.lastCall![1] as { captchaToken?: string }).captchaToken, call: auth.resetPasswordForEmail },
}
type Form = (typeof FORMS)[keyof typeof FORMS]
async function open(form: Form) {
  const service = new SupabaseAuthService({ auth } as unknown as SupabaseClient)
  const view = render(<StrictMode><MemoryRouter><AuthProvider service={service}><AnalyticsProvider service={{ track: vi.fn() }}>{form.page}</AnalyticsProvider></AuthProvider></MemoryRouter></StrictMode>)
  await act(async () => {})
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'player@example.com' } })
  const password = screen.queryByLabelText('Password')
  if (password) fireEvent.change(password, { target: { value: 'secret-password' } })
  return view
}
const submit = (form: Form) => act(async () => { fireEvent.submit(screen.getByRole('button', { name: form.button }).closest('form')!) })

beforeEach(() => {
  vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key')
  window.turnstile = turnstile
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); vi.restoreAllMocks(); vi.clearAllMocks(); delete window.turnstile; document.head.querySelectorAll('script').forEach((script) => script.remove()) })

describe.each(Object.entries(FORMS))('Turnstile on the %s form', (_name, form) => {
  it('sends each token once, explains a refusal and asks for a new token', async () => {
    await open(form)
    act(() => options().callback('token-1'))
    await submit(form)
    expect(form.sentToken()).toBe('token-1')
    expect(screen.getByRole('alert')).toHaveTextContent('The security check didn’t go through.')
    expect(turnstile.reset).toHaveBeenCalledWith('widget-1')

    await submit(form)
    expect(form.call).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status')).toHaveTextContent('Finishing the security check')
    await act(async () => options().callback('token-2'))
    await waitFor(() => expect(form.sentToken()).toBe('token-2'))
  })

  it('still submits when the check fails or never answers', async () => {
    await open(form)
    act(() => options()['error-callback']())
    await submit(form)
    expect(form.call).toHaveBeenCalledTimes(1)
    expect(form.sentToken()).toBeUndefined()

    vi.useFakeTimers()
    act(() => options()['expired-callback']())
    await submit(form)
    expect(form.call).toHaveBeenCalledTimes(1)
    await act(() => vi.advanceTimersByTimeAsync(15_000))
    expect(form.call).toHaveBeenCalledTimes(2)
    expect(form.sentToken()).toBeUndefined()
  })

  it('still submits when the script is blocked', async () => {
    delete window.turnstile
    await open(form)
    await act(async () => { document.head.querySelector('script[src*="challenges.cloudflare.com"]')!.dispatchEvent(new Event('error')) })
    await submit(form)
    expect(form.call).toHaveBeenCalledTimes(1)
  })

  it('shows and loads nothing without a site key', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '')
    await open(form)
    await submit(form)
    expect(turnstile.render).not.toHaveBeenCalled()
    expect(form.call).toHaveBeenCalledTimes(1)
    expect(form.sentToken()).toBeUndefined()
  })

  it('removes the check when the page closes', async () => {
    const view = await open(form)
    turnstile.remove.mockClear()
    view.unmount()
    expect(turnstile.remove).toHaveBeenCalledWith('widget-1')
  })
})

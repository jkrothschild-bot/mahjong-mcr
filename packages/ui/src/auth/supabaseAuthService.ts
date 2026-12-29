import type { SupabaseClient, User, UserAttributes } from '@supabase/supabase-js'
import type { AuthService } from './AuthService.js'
import { UnavailableAuthService } from './AuthService.js'
import { SecurityCheckError, SignUpError, type AuthAccountUpdates, type AuthResult, type AuthUser, type SignUpErrorType } from './authTypes.js'
import { getSupabaseClient } from './supabaseClient.js'

// Keyed by Supabase's stable error.code; its message text can change.
const SIGN_UP_ERROR_TYPES = new Map<string | undefined, SignUpErrorType>([
  ['user_already_exists', 'accountExists'],
  ['email_exists', 'accountExists'],
  ['weak_password', 'weakPassword'],
  ['over_email_send_rate_limit', 'rateLimited'],
  ['over_request_rate_limit', 'rateLimited'],
  ['email_address_invalid', 'invalidEmail'],
  ['email_address_not_authorized', 'emailNotAuthorized'],
])

const isSecurityCheckFailure = (error: { code?: string }) => error.code === 'captcha_failed'

function mapUser(user: User): AuthUser {
  const displayName = typeof user.user_metadata.display_name === 'string' ? user.user_metadata.display_name : undefined
  return { id: user.id, email: user.email ?? '', ...(displayName ? { displayName } : {}) }
}

export class SupabaseAuthService implements AuthService {
  readonly configured = true
  private readonly client: SupabaseClient
  // The user from a PASSWORD_RECOVERY event, until the password is changed.
  private recovery: { user: AuthUser | null } | null = null

  // Supabase sends PASSWORD_RECOVERY once and never repeats it, so listen from
  // the moment the client exists. subscribe() passes it on to late listeners.
  constructor(client: SupabaseClient) {
    this.client = client
    client.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') this.recovery = { user: session?.user ? mapUser(session.user) : null }
      else if (event === 'SIGNED_OUT') this.recovery = null
    })
  }

  async getCurrentUser(): Promise<AuthUser | null> {
    const { data, error } = await this.client.auth.getSession()
    if (error) throw error
    return data.session?.user ? mapUser(data.session.user) : null
  }

  async signUp(email: string, password: string, displayName?: string, captchaToken?: string): Promise<AuthResult> {
    const emailRedirectTo = new URL(`${import.meta.env.BASE_URL}account`, window.location.origin).toString()
    const { data, error } = await this.client.auth.signUp({ email, password, options: { emailRedirectTo, captchaToken, data: displayName ? { display_name: displayName } : undefined } })
    if (error) {
      // The code only: the message can contain the email address.
      if (import.meta.env.DEV) console.warn('Sign-up failed:', error.code ?? 'no error code')
      if (isSecurityCheckFailure(error)) throw new SecurityCheckError()
      const type = SIGN_UP_ERROR_TYPES.get(error.code)
      throw type ? new SignUpError(type) : error
    }
    // With email confirmation on, Supabase reports success for an address that
    // is already registered, but returns a user with no identities.
    if (data.user?.identities?.length === 0) throw new SignUpError('accountExists')
    return { user: data.session?.user ? mapUser(data.session.user) : null, requiresEmailVerification: data.session === null }
  }

  async signIn(email: string, password: string, captchaToken?: string): Promise<AuthUser> {
    const { data, error } = await this.client.auth.signInWithPassword({ email, password, options: { captchaToken } })
    if (error) throw isSecurityCheckFailure(error) ? new SecurityCheckError() : error
    return mapUser(data.user)
  }

  async signOut(): Promise<void> { const { error } = await this.client.auth.signOut(); if (error) throw error }
  async resetPassword(email: string, captchaToken?: string): Promise<void> {
    const redirectTo = new URL(`${import.meta.env.BASE_URL}account?reset=1`, window.location.origin).toString()
    const { error } = await this.client.auth.resetPasswordForEmail(email, { redirectTo, captchaToken })
    if (error) throw isSecurityCheckFailure(error) ? new SecurityCheckError() : error
  }
  async updatePassword(password: string): Promise<void> { const { error } = await this.client.auth.updateUser({ password }); if (error) throw error; this.recovery = null }
  async updateAccount(updates: AuthAccountUpdates): Promise<AuthUser> {
    const attributes: UserAttributes = {}
    if (updates.email !== undefined) attributes.email = updates.email
    if (updates.displayName !== undefined) attributes.data = { display_name: updates.displayName || null }
    const { data, error } = await this.client.auth.updateUser(attributes)
    if (error) throw error
    return mapUser(data.user)
  }
  subscribe(handler: (user: AuthUser | null, event?: string) => void): () => void {
    const { data } = this.client.auth.onAuthStateChange((event, session) => handler(session?.user ? mapUser(session.user) : null, event))
    let active = true
    const missed = this.recovery
    if (missed) queueMicrotask(() => { if (active) handler(missed.user, 'PASSWORD_RECOVERY') })
    return () => { active = false; data.subscription.unsubscribe() }
  }
}

export function createAuthService(): AuthService {
  const client = getSupabaseClient()
  return client ? new SupabaseAuthService(client) : new UnavailableAuthService()
}

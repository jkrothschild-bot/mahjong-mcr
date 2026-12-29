export interface AuthUser {
  id: string
  email: string
  displayName?: string
}

export interface AuthResult {
  user: AuthUser | null
  requiresEmailVerification: boolean
}

export interface AuthAccountUpdates {
  email?: string
  displayName?: string
}

export type AuthChangeHandler = (user: AuthUser | null, event?: string) => void

// Sign-up failures the page can explain. Anything else keeps its original error
// and the page's generic message.
export type SignUpErrorType = 'accountExists' | 'weakPassword' | 'rateLimited' | 'invalidEmail' | 'emailNotAuthorized'

// Supabase refused the request because the Turnstile check was missing or failed.
export class SecurityCheckError extends Error {
  constructor() { super('Security check failed'); this.name = 'SecurityCheckError' }
}

export class SignUpError extends Error {
  readonly type: SignUpErrorType
  constructor(type: SignUpErrorType) { super(type); this.name = 'SignUpError'; this.type = type }
}

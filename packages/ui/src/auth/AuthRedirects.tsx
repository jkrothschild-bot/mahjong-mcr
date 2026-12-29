import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from './AuthContext.js'
import { authLanding, type AuthLanding } from './authLanding.js'

export interface ResetLocationState { linkError?: 'expired' | 'failed' }

// Email links can land on any page: Supabase falls back to the Site URL when
// the requested address is not on its redirect list.
export function AuthRedirects({ landing = authLanding }: { landing?: AuthLanding }) {
  const navigate = useNavigate()
  const { passwordRecovery } = useAuth()
  const { errorCode, hasSession } = landing

  useEffect(() => {
    if (errorCode === null) return
    const state: ResetLocationState = { linkError: errorCode === 'otp_expired' ? 'expired' : 'failed' }
    void navigate('/reset', { replace: true, state })
  }, [errorCode, navigate])

  useEffect(() => {
    if (passwordRecovery && hasSession) void navigate('/account?reset=1', { replace: true })
  }, [passwordRecovery, hasSession, navigate])

  return null
}

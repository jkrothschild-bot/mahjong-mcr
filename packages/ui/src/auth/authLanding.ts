// What an email link from Supabase left in the URL when this tab loaded.
export interface AuthLanding {
  // Supabase's error_code, e.g. otp_expired.
  errorCode: string | null
  // The link carried a session, so a PASSWORD_RECOVERY event is this tab's own.
  // Supabase also broadcasts the event to other open tabs, which must stay put.
  hasSession: boolean
}

const ERROR_PARAMS = ['error', 'error_code', 'error_description', 'sb']

// Supabase puts errors in the hash, the query, or both. They are removed at
// once, so a refresh or a shared link does not repeat them. Session tokens are
// left alone: Supabase's client reads and removes those itself.
export function readAuthLanding(location: Location = window.location, history: History = window.history): AuthLanding {
  const query = new URLSearchParams(location.search)
  const hash = new URLSearchParams(location.hash.slice(1))
  const errorCode = query.get('error_code') ?? hash.get('error_code')
  if (errorCode === null) return { errorCode, hasSession: hash.has('access_token') || query.has('code') }
  for (const params of [query, hash]) for (const name of ERROR_PARAMS) params.delete(name)
  const [search, fragment] = [query.toString(), hash.toString()]
  history.replaceState(history.state, '', `${location.pathname}${search && `?${search}`}${fragment && `#${fragment}`}`)
  return { errorCode, hasSession: false }
}

// Read while modules load: before Supabase's client or the router sees the URL.
export const authLanding = readAuthLanding()

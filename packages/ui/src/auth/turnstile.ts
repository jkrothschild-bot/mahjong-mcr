// Loads Cloudflare Turnstile, only on pages that show the check. The site key
// is public. The secret key belongs in Supabase and must never be put here or
// in any VITE_ variable.
export interface TurnstileOptions {
  sitekey: string
  theme: 'light'
  size: 'flexible' | 'compact'
  callback: (token: string) => void
  'error-callback': () => void
  'expired-callback': () => void
  'timeout-callback': () => void
  'unsupported-callback': () => void
}
export interface TurnstileApi {
  render(container: HTMLElement, options: TurnstileOptions): string
  reset(widgetId: string): void
  remove(widgetId: string): void
}
declare global { interface Window { turnstile?: TurnstileApi } }

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
let loading: Promise<TurnstileApi> | null = null

export const turnstileSiteKey = (): string | undefined => import.meta.env.VITE_TURNSTILE_SITE_KEY || undefined

export function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script')
    const fail = () => { loading = null; script.remove(); reject(new Error('Turnstile did not load')) }
    script.src = SCRIPT_URL
    script.async = true
    script.onload = () => { if (window.turnstile) resolve(window.turnstile); else fail() }
    script.onerror = fail
    document.head.append(script)
  })
  return loading
}

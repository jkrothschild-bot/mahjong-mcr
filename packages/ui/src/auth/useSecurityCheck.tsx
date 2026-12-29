import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { loadTurnstile, turnstileSiteKey, type TurnstileApi } from './turnstile.js'

const MAX_WAIT_MS = 15_000
export const SECURITY_CHECK_FAILED_MESSAGE = 'The security check didn’t go through. Please try again. If it keeps failing, reload the page or turn off any ad blocker for this site.'

// The Turnstile check for one account form. Supabase alone decides whether a
// token is required, so a check that is missing, blocked or slow never stops
// the form here: the request goes without a token. That keeps accounts working
// whichever of the app and the Supabase setting changes first.
export function useSecurityCheck(): { widget: ReactNode; withToken: <T>(attempt: (token?: string) => Promise<T>) => Promise<T> } {
  const siteKey = turnstileSiteKey()
  const container = useRef<HTMLDivElement>(null)
  const active = useRef<{ api: TurnstileApi; id: string } | null>(null)
  const token = useRef<string | null>(null)
  const failed = useRef(false)
  const wake = useRef<(() => void) | null>(null)
  const [waiting, setWaiting] = useState(false)

  useEffect(() => {
    const element = container.current
    if (!siteKey || !element) return
    let mounted = true
    const settle = (nextToken: string | null, nextFailed: boolean) => {
      if (!mounted) return
      token.current = nextToken
      failed.current = nextFailed
      if (nextToken || nextFailed) wake.current?.()
    }
    loadTurnstile().then((api) => {
      if (!mounted) return
      const id = api.render(element, {
        sitekey: siteKey,
        theme: 'light',
        // The flexible size needs 300px, which a small phone does not have.
        size: element.clientWidth >= 300 ? 'flexible' : 'compact',
        callback: (value) => settle(value, false),
        'error-callback': () => settle(null, true),
        'unsupported-callback': () => settle(null, true),
        'expired-callback': () => settle(null, false),
        'timeout-callback': () => settle(null, false),
      })
      active.current = { api, id }
    }).catch(() => settle(null, true))
    return () => {
      mounted = false
      wake.current?.()
      active.current?.api.remove(active.current.id)
      active.current = null
      token.current = null
      failed.current = false
    }
  }, [siteKey])

  const withToken = useCallback(async <T,>(attempt: (token?: string) => Promise<T>): Promise<T> => {
    if (!siteKey) return attempt()
    if (!token.current && !failed.current) {
      setWaiting(true)
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, MAX_WAIT_MS)
        wake.current = () => { clearTimeout(timer); resolve() }
      })
      wake.current = null
      setWaiting(false)
    }
    const current = token.current ?? undefined
    // A token works once, so the next attempt needs a new one.
    token.current = null
    try {
      return await attempt(current)
    } finally {
      if (current && active.current) active.current.api.reset(active.current.id)
    }
  }, [siteKey])

  const widget = siteKey ? <div><div ref={container} className="min-h-[65px]" />{waiting && <p role="status" className="mt-2 text-sm text-stone-600">Finishing the security check. If you see a box to tick above, tick it to continue.</p>}</div> : null
  return { widget, withToken }
}

import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useAnalytics } from './AnalyticsContext.js'
import { trackSafely } from './AnalyticsService.js'

const CHECK_MS = 5_000
const SEND_MS = 30_000
/** Long enough to think over a hand, short enough to ignore a forgotten tab. */
const IDLE_MS = 180_000
const INPUT_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll'] as const

/** Records active time: page visible, with recent input. */
export function TimeSpentTracker() {
  const analytics = useAnalytics()
  const playing = useLocation().pathname === '/game'
  const lastInput = useRef(0)

  useEffect(() => {
    let last = Date.now()
    let active = 0
    lastInput.current = last

    const count = () => {
      const now = Date.now()
      // The cap ignores time when the device was asleep or the timer paused.
      if (now - lastInput.current <= IDLE_MS) active += Math.min(now - last, CHECK_MS * 2)
      last = now
    }
    const send = () => {
      const seconds = Math.round(active / 1000)
      active = 0
      if (seconds > 0) trackSafely(analytics, 'time_spent', { seconds, playing })
    }
    const onInput = () => { lastInput.current = Date.now() }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') { count(); send() }
      else { last = Date.now(); lastInput.current = last }
    }
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return
      count()
      if (active >= SEND_MS) send()
    }, CHECK_MS)

    for (const name of INPUT_EVENTS) window.addEventListener(name, onInput, { passive: true, capture: true })
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearInterval(timer)
      for (const name of INPUT_EVENTS) window.removeEventListener(name, onInput, { capture: true })
      document.removeEventListener('visibilitychange', onVisibility)
      if (document.visibilityState !== 'hidden') count()
      send()
    }
  }, [analytics, playing])

  return null
}

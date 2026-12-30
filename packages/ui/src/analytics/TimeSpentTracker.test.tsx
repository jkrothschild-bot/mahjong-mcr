import { act, fireEvent, render } from '@testing-library/react'
import { MemoryRouter, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TimeSpentTracker } from './TimeSpentTracker.js'

const track = vi.hoisted(() => vi.fn())
vi.mock('./AnalyticsContext.js', () => { const service = { track }; return { useAnalytics: () => service } })

let visibility: DocumentVisibilityState = 'visible'
const setVisibility = (value: DocumentVisibilityState) => { visibility = value; fireEvent(document, new Event('visibilitychange')) }
const wait = (seconds: number) => act(() => { vi.advanceTimersByTime(seconds * 1000) })
const total = (playing: boolean) => track.mock.calls.filter(([, p]) => p.playing === playing).reduce((sum, [, p]) => sum + p.seconds, 0)
function Leave() { const navigate = useNavigate(); return <button onClick={() => navigate('/')}>Leave</button> }

describe('TimeSpentTracker', () => {
  beforeEach(() => {
    vi.useFakeTimers(); track.mockReset(); visibility = 'visible'
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
  })
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })
  const start = (path: string) => render(<MemoryRouter initialEntries={[path]}><TimeSpentTracker /><Leave /></MemoryRouter>)

  it('separates playing from the rest of the site', () => {
    const view = start('/game')
    wait(60)
    fireEvent.click(view.getByText('Leave'))
    wait(30)
    expect(total(true)).toBe(60)
    expect(total(false)).toBe(30)
  })

  it('ignores hidden time and sends what is left when hidden', () => {
    start('/')
    wait(12)
    setVisibility('hidden')
    expect(total(false)).toBe(12)
    wait(600)
    setVisibility('visible')
    wait(30)
    setVisibility('hidden')
    expect(total(false)).toBe(42)
  })

  it('stops after three minutes without input and restarts on input', () => {
    start('/game')
    wait(3600)
    expect(total(true)).toBe(180)
    fireEvent.pointerDown(window)
    wait(30)
    expect(total(true)).toBeGreaterThanOrEqual(205)
    expect(total(true)).toBeLessThanOrEqual(215)
  })
})

import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { analyzeReadyHand, computeBestMoveHint, opponentsOneTileAway, projectReadyHandDiscard, typeIdOfInstance, type GameState, type Hand, type PreTenpaiAnalysis, type Seat, type Wind } from '@mahjong-mcr/engine'
import { BestMoveTab } from './BestMoveTab.js'
import { HandPlanTab } from './HandPlanTab.js'
import { RouteToPointsTab } from './RouteToPointsTab.js'
import { OneTileAwayWarning } from './OneTileAwayWarning.js'
import { HUMAN_SEAT } from '../game/humanSeat.js'

export interface HintPanelProps {
  hand: Hand
  prevailingWind: Wind
  seatWind: Wind
  state: GameState
  forSeat: Seat
  onClose: () => void
  onOpenEncyclopedia: (fanId?: number) => void
  rulesMode?: 'mcr' | 'practice'
}

type HintTab = 'bestMove' | 'handPlan' | 'routeToPoints'

const TABS: { id: HintTab; label: string }[] = [
  { id: 'bestMove', label: 'Advice' },
  { id: 'handPlan', label: 'Hand plan' },
  { id: 'routeToPoints', label: 'Scoring' },
]

interface WindowPosition {
  x: number
  y: number
}

interface DragStart {
  pointerId: number
  clientX: number
  clientY: number
  position: WindowPosition
  minDeltaX: number
  maxDeltaX: number
  minDeltaY: number
  maxDeltaY: number
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

// SPEC.md §6's Hand Coach: on-demand only, hidden until the player taps
// Hint (CLAUDE.md — never automatic, never shown for bots). Its
// focused views (three in Full MCR, two in Practice) share the same state analysis and proposed discard.
//
// Rendered as a movable modeless window, not inline in the board's normal
// flow — an inline panel pushed the board well past the iPad viewport. The
// transparent click-through layer keeps the hand visible and usable while
// the window stays above the table. Dragging is constrained to the viewport
// so the Close button can never be stranded off-screen.
export function HintPanel({ hand, prevailingWind, seatWind, state, forSeat, onClose, onOpenEncyclopedia, rulesMode = 'mcr' }: HintPanelProps) {
  const [tab, setTab] = useState<HintTab>('bestMove')
  const [position, setPosition] = useState<WindowPosition>({ x: 0, y: 0 })
  const panelRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const dragStartRef = useRef<DragStart | null>(null)
  const analysis = useMemo(() => rulesMode === 'mcr' && state.players[forSeat].hand === hand ? analyzeReadyHand(state, forSeat) : undefined, [state, forSeat, hand, rulesMode])
  const [strategySnapshot, setStrategySnapshot] = useState<{ state: GameState; result: PreTenpaiAnalysis } | undefined>()
  const strategy = strategySnapshot?.state === state ? strategySnapshot.result : undefined
  const [errorSnapshot, setErrorSnapshot] = useState<{ state: GameState; message: string } | undefined>()
  const strategyError = errorSnapshot?.state === state ? errorSnapshot.message : undefined
  const needsStrategy = typeof Worker !== 'undefined' && rulesMode === 'mcr' && state.phase === 'awaitingDiscard' && state.currentSeat === forSeat &&
    !!analysis && !analysis.currentWin && !analysis.currentClaim &&
    !analysis.recommendedDiscard && analysis.current.completions.length === 0 && hand.concealedTiles.length > 0
  useEffect(() => {
    setStrategySnapshot(undefined)
    setErrorSnapshot(undefined)
    if (!needsStrategy) return
    let active = true
    const worker = new Worker(new URL('./preTenpai.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event: MessageEvent<{ result?: PreTenpaiAnalysis; error?: string }>) => {
      if (!active) return
      if (event.data.result) setStrategySnapshot({ state, result: event.data.result })
      else setErrorSnapshot({ state, message: event.data.error ?? 'Analysis failed' })
    }
    worker.onerror = () => { if (active) setErrorSnapshot({ state, message: 'Analysis failed' }) }
    worker.postMessage({ state, forSeat })
    return () => { active = false; worker.terminate() }
  }, [state, forSeat, needsStrategy])

  useEffect(() => {
    // Move keyboard focus off the toolbar so its tooltip clears the Coach.
    panelRef.current?.querySelector<HTMLButtonElement>('[role="tab"][aria-selected="true"]')?.focus({ preventScroll: true })
  }, [])

  // Public information only, and never a change to the recommended discard.
  const oneTileAway = analysis && !analysis.currentWin && state.phase === 'awaitingDiscard' && state.currentSeat === forSeat
    ? opponentsOneTileAway(state, forSeat).map(seat => state.players[seat].seatWind) : []

  const strategyPending = needsStrategy && !strategy && !strategyError
  // Choose and project once for every view. Projection preserves the discarded
  // identity in the public river, so it never becomes an unseen copy.
  const proposal = useMemo(() => {
    if (analysis?.currentWin || analysis?.currentClaim || strategyPending) return undefined
    const ready = analysis?.discards.find(item => item.tile === analysis.recommendedDiscard)
    if (ready) return { tile: ready.tile, tileType: ready.tileType, state: ready.projectedState }
    const tile = strategy?.recommendedDiscard ?? (state.phase === 'awaitingDiscard' && state.currentSeat === forSeat
      ? computeBestMoveHint(hand, { prevailingWind, seatWind }, rulesMode)?.recommendedDiscard : undefined)
    if (tile === undefined || state.players[forSeat].hand !== hand || !hand.concealedTiles.includes(tile)) return undefined
    return { tile, tileType: typeIdOfInstance(tile), state: projectReadyHandDiscard(state, forSeat, tile) }
  }, [analysis, strategy, strategyPending, state, hand, forSeat, prevailingWind, seatWind, rulesMode])

  useEffect(() => { if (contentRef.current) contentRef.current.scrollTop = 0 }, [tab, state])
  useEffect(() => { if (rulesMode === 'practice' && tab === 'routeToPoints') setTab('bestMove') }, [rulesMode, tab])

  if (forSeat !== HUMAN_SEAT) return null

  const startDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 || !panelRef.current) return
    const rect = panelRef.current.getBoundingClientRect()
    dragStartRef.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      position,
      minDeltaX: -rect.left,
      maxDeltaX: window.innerWidth - rect.right,
      minDeltaY: -rect.top,
      maxDeltaY: window.innerHeight - rect.bottom,
    }
    event.currentTarget.setPointerCapture?.(event.pointerId)
    event.preventDefault()
  }

  const continueDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const start = dragStartRef.current
    if (!start || start.pointerId !== event.pointerId) return
    setPosition({
      x: start.position.x + clamp(event.clientX - start.clientX, start.minDeltaX, start.maxDeltaX),
      y: start.position.y + clamp(event.clientY - start.clientY, start.minDeltaY, start.maxDeltaY),
    })
  }

  const finishDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (dragStartRef.current?.pointerId !== event.pointerId) return
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    dragStartRef.current = null
  }

  const moveWithKeyboard = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Home') {
      event.preventDefault()
      setPosition({ x: 0, y: 0 })
      return
    }

    const step = event.shiftKey ? 48 : 24
    const delta = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: -step },
      ArrowDown: { x: 0, y: step },
    }[event.key]
    if (!delta || !panelRef.current) return

    event.preventDefault()
    const rect = panelRef.current.getBoundingClientRect()
    setPosition((current) => ({
      x: current.x + clamp(delta.x, -rect.left, window.innerWidth - rect.right),
      y: current.y + clamp(delta.y, -rect.top, window.innerHeight - rect.bottom),
    }))
  }

  return (
    <div data-testid="hint-window-layer" className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-2">
      <div
        ref={panelRef}
        role="dialog"
        aria-label="Hand Coach"
        data-testid="hint-panel"
        style={{ transform: `translate3d(${position.x}px, ${position.y}px, 0)` }}
        className={`pointer-events-auto flex max-h-[85vh] w-full ${strategy ? 'max-w-2xl' : 'max-w-xl'} flex-col gap-3 overflow-hidden rounded-lg border border-indigo-700 bg-neutral-900 p-3 shadow-2xl sm:p-4`}
      >
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-indigo-300">Hand Coach</h3>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              aria-label="Move Hand Coach window"
              aria-describedby="hand-coach-move-help"
              onPointerDown={startDrag}
              onPointerMove={continueDrag}
              onPointerUp={finishDrag}
              onPointerCancel={finishDrag}
              onKeyDown={moveWithKeyboard}
              className="min-h-11 touch-none cursor-move rounded-md border border-indigo-500 px-3 text-sm text-indigo-200 hover:bg-indigo-950 active:cursor-grabbing"
            >
              Move
            </button>
            <span id="hand-coach-move-help" className="sr-only">Drag to move this window, or use the arrow keys. Press Home to recenter it.</span>
            <button
              type="button"
              onClick={() => onOpenEncyclopedia()}
              className="min-h-11 rounded-md border border-neutral-600 px-3 text-sm hover:bg-neutral-800"
            >
              Fan encyclopedia
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 min-w-11 rounded-md border border-neutral-600 px-3 text-sm hover:bg-neutral-800"
            >
              Close
            </button>
          </div>
        </div>

        <div role="tablist" aria-label="Hand Coach views" className={`grid shrink-0 gap-1 ${rulesMode === 'mcr' ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {TABS.filter(({ id }) => rulesMode === 'mcr' || id !== 'routeToPoints').map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`coach-tab-${id}`}
              aria-controls="coach-tab-content"
              aria-selected={tab === id}
              tabIndex={tab === id ? 0 : -1}
              onClick={() => setTab(id)}
              onKeyDown={(event) => {
                const tabs = TABS.filter(item => rulesMode === 'mcr' || item.id !== 'routeToPoints')
                const index = tabs.findIndex(item => item.id === id)
                const next = event.key === 'ArrowRight' ? (index + 1) % tabs.length : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : -1
                if (next < 0) return
                event.preventDefault()
                setTab(tabs[next]!.id)
                document.getElementById(`coach-tab-${tabs[next]!.id}`)?.focus()
              }}
              className={`min-h-11 min-w-0 rounded-md border px-1 text-sm ${
                tab === id ? 'border-indigo-400 bg-indigo-500 text-neutral-900 font-semibold' : 'border-neutral-600 hover:bg-neutral-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div ref={contentRef} role="tabpanel" id="coach-tab-content" aria-labelledby={`coach-tab-${tab}`} className="min-h-0 overflow-y-auto overscroll-contain">
          {tab === 'bestMove' && <OneTileAwayWarning winds={oneTileAway} />}
          {strategyPending ? <p role="status" className="py-3 text-sm text-neutral-300">Analysing scoring routes…</p> : <>
          {strategyError && <p role="alert" className="mb-3 text-sm text-amber-200">Scoring route analysis failed: {strategyError}. Showing a structural suggestion for this position.</p>}
          {tab === 'bestMove' && <BestMoveTab hand={hand} prevailingWind={prevailingWind} seatWind={seatWind} rulesMode={rulesMode} state={state} forSeat={forSeat} analysis={analysis} strategy={strategy} onHandPlan={() => setTab('handPlan')} onFanClick={onOpenEncyclopedia} />}
          {tab === 'handPlan' && <HandPlanTab hand={hand} prevailingWind={prevailingWind} seatWind={seatWind} rulesMode={rulesMode} state={proposal?.state ?? state} forSeat={forSeat} analysis={analysis} strategy={strategy} viewedHand={proposal?.state.players[forSeat].hand ?? hand} afterDiscard={proposal?.tileType} />}
          {tab === 'routeToPoints' && (
            <RouteToPointsTab hand={hand} prevailingWind={prevailingWind} seatWind={seatWind} analysis={analysis} strategy={strategy} viewedHand={proposal?.state.players[forSeat].hand ?? hand} afterDiscard={proposal?.tileType} forSeat={forSeat} onFanClick={onOpenEncyclopedia} />
          )}
          </>}
        </div>
      </div>
    </div>
  )
}

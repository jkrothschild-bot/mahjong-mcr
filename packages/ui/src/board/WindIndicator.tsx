import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { MatchState, Wind } from '@mahjong-mcr/engine'

export interface WindIndicatorProps {
  matchState: MatchState
}

const HANDS_PER_MATCH = 16
const POPOVER_WIDTH = 320

function capitalize(wind: Wind): string {
  return wind.charAt(0).toUpperCase() + wind.slice(1)
}

// Match progress as a beginner would say it, on one line for the board's
// no-scroll layout. It is a button, not a hover tooltip, so the explanation
// is reachable by touch as well as by mouse and keyboard.
export function WindIndicator({ matchState }: WindIndicatorProps) {
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const id = useId()
  const wind = capitalize(matchState.prevailingWind)

  const open = () => {
    const rect = buttonRef.current!.getBoundingClientRect()
    const width = Math.min(POPOVER_WIDTH, window.innerWidth - 16)
    const centred = rect.left + rect.width / 2 - width / 2
    setPosition({ top: rect.bottom + 6, left: Math.max(8, Math.min(centred, window.innerWidth - width - 8)) })
  }
  const close = () => {
    setPosition(null)
    buttonRef.current?.focus()
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        data-testid="wind-indicator"
        aria-haspopup="dialog"
        aria-expanded={position !== null}
        aria-controls={id}
        onClick={position ? close : open}
        // The pseudo-element extends the touch target to 44px. Making the
        // button itself taller would take that height from the board.
        className="relative whitespace-nowrap rounded-lg border border-neutral-600 bg-neutral-800 px-3 py-1.5 text-sm after:absolute after:inset-x-0 after:-inset-y-1.5 hover:bg-neutral-700 focus-visible:outline-2 focus-visible:outline-sky-200"
      >
        <span className="font-semibold">{wind} round</span>{' '}
        <span className="text-neutral-300">· Hand {matchState.matchHandNumber} of {HANDS_PER_MATCH}</span>
      </button>
      {position && <MatchProgressPopover id={id} wind={wind} position={position} onClose={close} />}
    </>
  )
}

interface MatchProgressPopoverProps {
  id: string
  wind: string
  position: { top: number; left: number }
  onClose: () => void
}

// Portalled so opening it cannot change the board's measured height. The
// backdrop closes on click rather than pointerdown: it has to outlive the
// whole press, or the end of a tap would land on the tile underneath.
function MatchProgressPopover({ id, wind, position, onClose }: MatchProgressPopoverProps) {
  const gotItRef = useRef<HTMLButtonElement>(null)
  useEffect(() => { gotItRef.current?.focus() }, [])
  return createPortal(
    <div data-testid="match-progress-backdrop" className="fixed inset-0 z-[70]" onClick={onClose}>
      <div
        id={id}
        role="dialog"
        aria-label="Match progress"
        style={{ ...position, width: POPOVER_WIDTH }}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => { if (event.key === 'Escape') onClose() }}
        className="fixed flex max-w-[calc(100vw-1rem)] flex-col gap-2 rounded-lg border border-neutral-600 bg-neutral-950 p-4 text-sm leading-relaxed text-neutral-100 shadow-2xl"
      >
        <p><strong>{wind} is the Prevalent Wind.</strong> In MCR, a Pung of it scores 2 points.</p>
        <p>A full match is 16 hands: four rounds (East, South, West, North) of four hands each.</p>
        <p>You can stop at any time.</p>
        <button ref={gotItRef} type="button" onClick={onClose} className="min-h-11 self-start rounded-md border border-neutral-500 px-4 font-semibold hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-200">Got it</button>
      </div>
    </div>,
    document.body,
  )
}

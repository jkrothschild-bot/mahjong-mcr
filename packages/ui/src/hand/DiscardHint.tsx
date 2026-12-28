import {
  DISCARD_TIP,
  DISCARD_TIP_MOUSE_GESTURE,
  DISCARD_TIP_TOUCH_GESTURE,
  REARRANGE_TIP,
} from '../help/boardHelpContent.js'

// The discard/arrange controls tip, shown beneath the Sort button until the
// player hides it with the toggle below. The choice is a persisted setting
// (useSettings.ts's showControlTips); discarding, a new hand or a Restart
// never changes it. It explains controls, not strategy, so it is the same in
// every rules mode and assistance level.
//
// Why it lives inside the stage rather than in Board.tsx's chrome: GameStage
// measures whatever height is left over in Board's flex column, and
// computeDesignWidth derives designWidth from THAT element's aspect ratio.
// Anything added above or below the stage therefore changes designWidth,
// which changes getBoardRegions, which genuinely re-lays-out the discard
// field and every seat line — not merely scales them. A Positioned sibling
// inside the stage participates in no layout at all, so it cannot move a
// tile. (Same reason the seat identity bands live where they do.)
//
// It occupies Seat.tsx's own SORT_CONTROL slot, whose width is reserved from
// the hand row's budget UNCONDITIONALLY — reserved whether this tip is
// showing or not. That is the point: the reservation can't be conditional on
// visibility, or the hand row would re-solve and every tile would shift the
// moment the player pressed the toggle. CLAUDE.md's standing rule is that
// layout never reflows mid-hand.
export interface DiscardHintProps {
  // Target of the toggle's aria-controls.
  id?: string
  visible: boolean
}

function hasCoarsePointer(): boolean {
  // Guarded: jsdom has no matchMedia of its own.
  return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
}

export function DiscardHint({ id, visible }: DiscardHintProps) {
  if (!visible) return null
  return (
    <div
      id={id}
      data-testid="discard-hint"
      // Not interactive and not a focus stop — it's a label, and it sits over
      // the felt where a stray pointer capture would be surprising.
      className="pointer-events-none flex h-full w-full flex-col justify-center rounded-md border border-sky-400/40 bg-neutral-950/90 px-2 py-1 text-[13px] leading-[1.2] text-neutral-50"
    >
      <p>
        <strong className="font-bold text-sky-300">Discard:</strong> {DISCARD_TIP}{' '}
        <span className="whitespace-nowrap">{hasCoarsePointer() ? DISCARD_TIP_TOUCH_GESTURE : DISCARD_TIP_MOUSE_GESTURE}</span>
      </p>
      <p className="mt-1">
        <strong className="font-bold text-sky-300">Arrange:</strong> {REARRANGE_TIP}
      </p>
    </div>
  )
}

export interface DiscardHintToggleProps {
  controlsId: string
  visible: boolean
  onToggle: () => void
}

// Fixed width, so its edge stays put when the label changes.
export function DiscardHintToggle({ controlsId, visible, onToggle }: DiscardHintToggleProps) {
  return (
    <button
      type="button"
      aria-expanded={visible}
      aria-controls={controlsId}
      onClick={onToggle}
      className="min-h-11 w-20 shrink-0 whitespace-nowrap rounded-md border border-neutral-600 bg-neutral-800 text-sm font-medium text-sky-200 hover:bg-neutral-700 active:bg-neutral-600"
    >
      {visible ? 'Hide tip' : 'Show tip'}
    </button>
  )
}

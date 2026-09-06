import { useEffect, useRef, type CSSProperties } from 'react'
import { useStageMetrics } from '../stage/StageMetricsContext.js'
import { getBoardRegions } from '../stage/stageLayout.js'
import { CLAIM_AREA_HELP, DISCARD_AREA_HELP, DISCARD_HELP, REARRANGE_HELP } from './boardHelpContent.js'

export interface BoardHelpOverlayProps { onDismiss: () => void }

const CALLOUT = 'absolute rounded-lg border border-sky-300/70 bg-neutral-950/95 p-3 text-left text-xs leading-relaxed text-neutral-100 shadow-xl'

export function BoardHelpOverlay({ onDismiss }: BoardHelpOverlayProps) {
  const { designWidth } = useStageMetrics()
  const regions = getBoardRegions(designWidth)
  const gotItRef = useRef<HTMLButtonElement>(null)
  const handWidth = Math.min(380, designWidth - 32)
  const handLeft = Math.max(16, Math.min(designWidth - handWidth - 16, designWidth / 2 - handWidth / 2))
  const discardWidth = Math.min(280, regions.discards.you.width - 24)
  const discardLeft = regions.discards.you.x + regions.discards.you.width - discardWidth - 12
  const claimWidth = Math.min(330, designWidth - 32)

  useEffect(() => { gotItRef.current?.focus() }, [])

  return (
    <div
      data-testid="board-help-overlay"
      role="dialog"
      aria-label="How to play"
      className="absolute inset-0 z-[60] bg-black/20"
      onPointerDown={onDismiss}
    >
      <section
        className={`${CALLOUT} w-[var(--help-width)]`}
        style={{ '--help-width': `${handWidth}px`, left: handLeft, top: regions.human.row.y - 106 } as CSSProperties}
        onPointerDown={(event) => event.stopPropagation()}
      >
        <h2 className="text-sm font-semibold text-sky-200">Playing your hand</h2>
        <p className="mt-1"><strong>Discard:</strong> {DISCARD_HELP}</p>
        <p><strong>Rearrange:</strong> {REARRANGE_HELP}</p>
        <button ref={gotItRef} type="button" onClick={onDismiss} className="mt-2 min-h-9 rounded-md border border-sky-300 px-3 font-semibold text-sky-100 hover:bg-sky-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-200">Got it</button>
      </section>

      <aside
        className={`${CALLOUT} w-[var(--help-width)]`}
        style={{ '--help-width': `${discardWidth}px`, left: discardLeft, top: regions.discards.you.y + 18 } as CSSProperties}
        onPointerDown={(event) => event.stopPropagation()}
      >
        {DISCARD_AREA_HELP}
      </aside>

      <aside
        className={`${CALLOUT} w-[var(--help-width)]`}
        style={{ '--help-width': `${claimWidth}px`, left: designWidth / 2 - claimWidth / 2, top: regions.discards.north.y + 56 } as CSSProperties}
        onPointerDown={(event) => event.stopPropagation()}
      >
        {CLAIM_AREA_HELP}
      </aside>
    </div>
  )
}

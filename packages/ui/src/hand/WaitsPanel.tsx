import { computeTenpaiCompletions, MINIMUM_POINTS_TO_WIN, type GameState, type Seat } from '@mahjong-mcr/engine'
import { tileDisplayName } from '../board/tileNames.js'
import { useSettingsContext } from '../settings/SettingsContext.js'
import { TileFaceContent } from '../tiles/TileFaceContent.js'
import { tileFaceCompactClassName } from '../tiles/tileStyles.js'

export interface WaitsPanelProps {
  state: GameState
  forSeat: Seat
}

// SPEC.md §9's ready-hand/waits display, upgraded for Section 4 (Hand Coach
// v1, decisions.md #58): "which tile(s) complete it and what each would
// score" now uses computeTenpaiCompletions, grounded in the REAL current
// table state (wall emptiness, visible discards/melds, action log) via the
// same deriveWinLegalityContext moves.ts's own win-legality gate uses for
// an actual win — not the old computeWaits' partial (wind-only) context.
// The two primary scenarios per tile are exact for "if this happened right
// now"; the two "Other winning conditions" are explicitly labelled
// hypotheticals for branches no current fact settles (a self-draw hasn't
// happened yet, so whether it turns out to be a kong's replacement is
// still open; any wait could in principle be claimed by robbing a kong).
// Renders nothing outside tenpai (computeTenpaiCompletions' own contract).
export function WaitsPanel({ state, forSeat }: WaitsPanelProps) {
  const { tileScale } = useSettingsContext()
  const completions = computeTenpaiCompletions(state, forSeat)
  if (completions.length === 0) return null

  return (
    <div
      data-testid="waits-panel"
      role="region"
      aria-label="Ready hand — waits"
      className="flex flex-col gap-2 rounded-lg border border-sky-700 bg-sky-950/30 p-3 text-sm"
    >
      <h3 className="font-semibold text-sky-300">Ready hand — waiting on</h3>
      <div className="flex flex-wrap gap-3">
        {completions.map(({ tileType, primary, additional }) => {
          const [discard, selfDraw] = primary
          return (
            <div key={tileType} data-testid={`wait-${tileType}`} className="flex items-start gap-2">
              <div className={tileFaceCompactClassName({ scale: tileScale })}>
                <TileFaceContent typeId={tileType} />
              </div>
              <div className="flex flex-col text-xs leading-tight text-neutral-300">
                <span className="font-medium text-neutral-100">{tileDisplayName(tileType)}</span>
                <span>
                  {discard.score.basicPoints} pts if claimed{!discard.meetsMinimum && ` (below the ${MINIMUM_POINTS_TO_WIN}-point minimum)`}
                </span>
                <span>
                  {selfDraw.score.basicPoints} pts if self-drawn{!selfDraw.meetsMinimum && ` (below the ${MINIMUM_POINTS_TO_WIN}-point minimum)`}
                </span>
                <details className="mt-1">
                  <summary className="cursor-pointer text-neutral-400">Other winning conditions</summary>
                  <ul className="mt-1 flex flex-col gap-0.5">
                    {additional.map((scenario) => (
                      <li key={scenario.label}>
                        {scenario.label}: {scenario.score.basicPoints} pts{!scenario.meetsMinimum && ' (below the minimum)'}
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

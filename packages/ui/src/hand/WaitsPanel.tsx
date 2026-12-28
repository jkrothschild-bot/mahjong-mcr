import { computeTenpaiCompletions, MINIMUM_POINTS_TO_WIN, type CompletionScenario, type GameState, type ReadyHandWaits, type Seat, type TileTypeId } from '@mahjong-mcr/engine'
import { tileDisplayName } from '../board/tileNames.js'
import { useSettingsContext } from '../settings/SettingsContext.js'
import { TileFaceContent } from '../tiles/TileFaceContent.js'
import { tileFaceCompactClassName } from '../tiles/tileStyles.js'

export interface WaitsPanelProps {
  state: GameState
  forSeat: Seat
  analysis?: ReadyHandWaits
  afterDiscard?: TileTypeId
}

// The beginner trap this exists for: a hand can be genuinely tenpai on a
// wait that CANNOT be legally declared (§3.9.1.1) — deleting
// MinimumPointsStatus (decisions.md #58) correctly removed the blanket
// "this cannot win" claim built on partial context, but a below-minimum
// scenario still needs to be VISIBLE, not merely present in a muted aside
// indistinguishable from the score line it qualifies. States two facts
// side by side — the scenario's own score, and the rulebook minimum — and
// stops there; the learner draws the "not enough" conclusion themselves,
// this never states it for them.
function ScoreFacts({ scenario }: { scenario: CompletionScenario }) {
  if (scenario.meetsMinimum) return <span data-testid="scenario-score">{scenario.score.basicPoints} pts</span>
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span data-testid="scenario-score" className="font-semibold text-amber-200">
        {scenario.score.basicPoints} pts
      </span>
      <span
        data-testid="scenario-minimum"
        className="rounded border border-amber-600 bg-amber-950/50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-300"
      >
        Minimum to win: {MINIMUM_POINTS_TO_WIN} pts
      </span>
    </span>
  )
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
export function WaitsPanel({ state, forSeat, analysis, afterDiscard }: WaitsPanelProps) {
  const { tileScale } = useSettingsContext()
  const completions = analysis?.completions ?? computeTenpaiCompletions(state, forSeat)
  if (completions.length === 0 && !analysis?.exhaustedTileTypes.length) return null

  return (
    <div
      data-testid="waits-panel"
      role="region"
      aria-label="Ready hand — waits"
      className="flex flex-col gap-2 rounded-lg border border-sky-700 bg-sky-950/30 p-3 text-sm"
    >
      <h3 className="font-semibold text-sky-300">{afterDiscard ? `After discarding ${tileDisplayName(afterDiscard)} — ready hand` : 'Current hand — ready hand'} — waiting on</h3>
      <p className="text-xs text-neutral-400">These scores assume ordinary future turns. A special event may score differently.</p>
      <div className="flex flex-wrap gap-3">
        {completions.map(({ tileType, primary, additional }) => {
          const [discard, selfDraw] = primary
          return (
            <div key={tileType} data-testid={`wait-${tileType}`} className="flex items-start gap-2">
              <div className={tileFaceCompactClassName({ scale: tileScale })}>
                <TileFaceContent typeId={tileType} />
              </div>
              <div className="flex flex-col gap-0.5 text-xs leading-tight text-neutral-300">
                <span className="font-medium text-neutral-100">{tileDisplayName(tileType)}</span>
                <span>{analysis ? `${completions.find(c => c.tileType === tileType)?.unseenCopies ?? 0} unseen copies` : ''}</span>
                <span>
                  <ScoreFacts scenario={discard} /> if claimed
                </span>
                <span>
                  <ScoreFacts scenario={selfDraw} /> if self-drawn
                </span>
                <details className="mt-1">
                  <summary className="cursor-pointer text-neutral-400">Other winning conditions</summary>
                  <ul className="mt-1 flex flex-col gap-1">
                    {additional.map((scenario) => (
                      <li key={scenario.label}>
                        {scenario.label}: <ScoreFacts scenario={scenario} />
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
            </div>
          )
        })}
      </div>
      {analysis && analysis.exhaustedTileTypes.length > 0 && <p className="text-xs text-amber-200">Exhausted structural wait: {analysis.exhaustedTileTypes.map(tileDisplayName).join(', ')}. All physical copies are accounted for.</p>}
    </div>
  )
}

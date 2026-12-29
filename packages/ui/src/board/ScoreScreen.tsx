import { computeHandPlan, fanMetaForMatch, pointsForFanMatch, type GameState, type Seat } from '@mahjong-mcr/engine'
import { deriveHandOutcome, type HandOutcome } from '../game/deriveScoreContext.js'
import { formatSigned, humanResultSentence } from '../game/handResultText.js'
import { HUMAN_SEAT } from '../game/humanSeat.js'
import { seatDisplayName } from '../game/seatDisplayName.js'

export interface ScoreScreenProps {
  state: GameState
  // Match totals including this hand (useGameLoop.ts's displayMatchTotals).
  matchScores: Record<Seat, number>
  onNextHand: () => void
  // SPEC.md §6: "linked from... the end-of-hand screen (tap a fan name →
  // see its definition)." Optional so ScoreScreen still works standalone
  // (e.g. in tests) without wiring up the encyclopedia.
  onFanClick?: (fanId: number) => void
  // SPEC.md §9's replay scrubber: "after a hand (or match) ends, step back
  // through it move by move." Optional for the same standalone-testing
  // reason as onFanClick above.
  onReviewHand?: () => void
  matchCompleted?: boolean
  onMatchComplete?: () => void
  rulesMode?: 'mcr' | 'practice'
  onContinueLearning?: () => void
}

const ALL_SEATS: readonly Seat[] = [0, 1, 2, 3]

const WIN_METHOD_LABEL: Record<'selfDraw' | 'discard' | 'robKong', string> = {
  selfDraw: 'self-drawn',
  discard: 'won off a discard',
  robKong: 'won by robbing a kong',
}

// SPEC.md §9's end-of-hand screen: shown whenever the hand has ended,
// either an exhaustive draw (no winner) or a win (fan breakdown +
// settlement). Fan names/points come straight from FAN_REGISTRY, and
// flower points are winner.hand.flowers.length * FAN_REGISTRY[81].points —
// both derived, not hardcoded — so this can never drift from the scoring
// engine as new fans/rulings land.
export function ScoreScreen({ state, matchScores, onNextHand, onFanClick, onReviewHand, matchCompleted = false, onMatchComplete, rulesMode = 'mcr', onContinueLearning }: ScoreScreenProps) {
  if (state.phase !== 'handEnded' || !state.result) return null
  const { result } = state

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black/60">
      <div
        role="dialog"
        aria-label="Hand result"
        className="flex max-h-[85vh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-lg border border-neutral-600 bg-neutral-800 p-5"
      >
        {rulesMode === 'practice' && <div><h2 className="text-lg font-semibold">Practice hand complete</h2><p className="mt-1 text-sm text-neutral-300">You’ve practised building a Mahjong hand. Continue along the learning path, or play another practice hand.</p></div>}
        {result.outcome === 'exhaustiveDraw' ? (
          <div data-testid="score-screen-draw">
            <h2 className="text-lg font-semibold">No winner</h2>
            <p className="text-sm text-neutral-400">The wall ran out — this hand is a draw.</p>
            {rulesMode === 'mcr' && <HandPoints state={state} outcome={null} matchScores={matchScores} />}
          </div>
        ) : (
          <WinDetails state={state} matchScores={matchScores} onFanClick={onFanClick} rulesMode={rulesMode} />
        )}

        {rulesMode === 'practice' && (
          <div data-testid="practice-no-match-score" className="rounded-lg border border-sky-800 bg-sky-950/35 p-3 text-sm text-sky-100">
            This is a practice result and does not affect match score.
          </div>
        )}

        {rulesMode === 'practice' ? <>
          <div className="flex flex-col gap-2">
            {onContinueLearning && <button type="button" onClick={onContinueLearning} className="min-h-11 rounded-md border border-amber-400 bg-amber-500 px-4 text-sm font-semibold text-neutral-900 hover:bg-amber-400">Continue Learning</button>}
            <button type="button" onClick={onNextHand} className="min-h-11 rounded-md border border-neutral-600 px-4 text-sm font-semibold hover:bg-neutral-700">Practice Another Hand</button>
          </div>
          {onReviewHand && <button type="button" onClick={onReviewHand} className="min-h-11 text-sm text-neutral-300 underline hover:text-white">Review this hand</button>}
        </> : <div className="flex gap-2">
          {onReviewHand && <button type="button" onClick={onReviewHand} className="min-h-11 flex-1 rounded-md border border-neutral-600 px-4 text-sm font-semibold hover:bg-neutral-700">Review this hand</button>}
          <button type="button" onClick={matchCompleted ? onMatchComplete ?? onNextHand : onNextHand} className="min-h-11 flex-1 rounded-md border border-amber-400 bg-amber-500 px-4 text-sm font-semibold text-neutral-900 hover:bg-amber-400">{matchCompleted ? 'Finish match' : 'Next hand'}</button>
        </div>}
      </div>
    </div>
  )
}

// Full MCR only: what the hand cost or paid the human player and why, then
// everyone's change and new match total. Names are read from the finished
// hand's own state, so they are the winds held in that hand.
function HandPoints({ state, outcome, matchScores }: { state: GameState; outcome: HandOutcome | null; matchScores: Record<Seat, number> }) {
  return (
    <section aria-label="Points this hand" className="mt-3">
      <p data-testid="score-screen-human-result" className="rounded-lg border border-neutral-600 bg-neutral-900 p-3 text-sm font-semibold">
        {humanResultSentence(state.result!, outcome, (seat) => seatDisplayName(seat, state))}
      </p>
      <table className="mt-2 w-full text-sm">
        <thead className="text-neutral-300">
          <tr>
            <th scope="col" className="py-1 text-left font-semibold">Player</th>
            <th scope="col" className="py-1 text-right font-semibold">This hand</th>
            <th scope="col" className="py-1 text-right font-semibold">Match total</th>
          </tr>
        </thead>
        <tbody>
          {ALL_SEATS.map((seat) => (
            <tr key={seat} className="border-t border-neutral-700">
              <th scope="row" className={`py-1 text-left ${seat === HUMAN_SEAT ? 'font-semibold' : 'font-normal'}`}>{seatDisplayName(seat, state)}</th>
              <td data-testid={`score-screen-settlement-${seat}`} className="py-1 text-right font-mono">{formatSigned(outcome?.settlement.payments[seat] ?? 0)}</td>
              <td data-testid={`score-screen-match-score-${seat}`} className="py-1 text-right font-mono">{formatSigned(matchScores[seat])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function WinDetails({ state, matchScores, onFanClick, rulesMode }: { state: GameState; matchScores: Record<Seat, number>; onFanClick?: (fanId: number) => void; rulesMode: 'mcr' | 'practice' }) {
  const result = state.result!
  const winnerSeat = result.winnerSeats![0]!
  const outcome = deriveHandOutcome(state)
  if (!outcome) return null // shouldn't happen for outcome === 'win', but keeps this a pure function of state

  const { scoreResult, settlement } = outcome
  const winnerName = seatDisplayName(winnerSeat, state)
  const winnerTotal = settlement.basicPoints + settlement.flowerPoints

  return (
    <div data-testid="score-screen-win">
      <h2 className="text-lg font-semibold">
        {rulesMode === 'practice' ? `${winnerName} ${winnerSeat === HUMAN_SEAT ? 'win' : 'wins'} the hand` : `${winnerName} won`}
      </h2>
      <p className="mt-1 text-sm text-neutral-300">Winning method: {WIN_METHOD_LABEL[result.winMethod!]}</p>
      {rulesMode === 'mcr' && <HandPoints state={state} outcome={outcome} matchScores={matchScores} />}
      {rulesMode === 'practice' && (
        <div className="mt-2 rounded-lg border border-emerald-700 bg-emerald-950/50 p-3 text-sm">
          <p>{winnerSeat === HUMAN_SEAT ? 'You completed' : `${winnerName} completed`} four groups and a pair.</p>
          <p className="mt-1 text-neutral-300">Practice mode ignores the normal 8-point minimum: a standard completed hand can win regardless of its MCR point total.</p>
        </div>
      )}

      <h3 className="mt-3 text-sm font-semibold text-neutral-200">{rulesMode === 'practice' ? winnerSeat === HUMAN_SEAT ? 'Your completed-hand fan breakdown' : `${winnerName}'s completed-hand fan breakdown` : 'Fan breakdown'}</h3>
      <ul role="list" aria-label="Fan breakdown" className="mt-1 flex flex-col gap-1 text-sm">
        {scoreResult.fanMatches.map((match) => {
          const meta = fanMetaForMatch(match)
          return (
            <li key={match.fanId} role="listitem" className="flex justify-between">
              {onFanClick ? (
                <button type="button" onClick={() => onFanClick(match.fanId)} className="text-left underline decoration-dotted hover:text-amber-300">
                  {meta.name}
                  {match.count > 1 ? ` x${match.count}` : ''}
                </button>
              ) : (
                <span>
                  {meta.name}
                  {match.count > 1 ? ` x${match.count}` : ''}
                </span>
              )}
              <span className="font-mono">{pointsForFanMatch(match)}</span>
            </li>
          )
        })}
        {settlement.flowerPoints > 0 && (
          <li className="flex justify-between">
            <span>Flower Tiles x{state.players[winnerSeat].hand.flowers.length}</span>
            <span className="font-mono">{settlement.flowerPoints}</span>
          </li>
        )}
      </ul>

      <p className="mt-2 text-sm font-semibold">MCR point total: {winnerTotal} points</p>

      {rulesMode === 'practice' && winnerSeat !== HUMAN_SEAT && <HumanHandAtEnd state={state} />}
    </div>
  )
}

// Hand Coach v1 (decisions.md #58): the former "Route-to-8 snapshot" line
// (computeRouteToPoints' now-removed minimumPointsStatus) stated a
// reach/fall-short claim for the human's own unfinished hand computed from
// PARTIAL win context (seat/prevalent wind only — no self-draw, last-tile,
// replacement-tile, or robbing-a-kong bonuses). That is exactly the kind of
// negative eligibility claim the hard rule forbids: those omitted fans could
// have made a "would not have reached 8" claim flatly wrong. Only the
// factual, shanten-derived structural-progress line survives.
function HumanHandAtEnd({ state }: { state: GameState }) {
  const player = state.players[HUMAN_SEAT]
  const context = { prevailingWind: state.prevailingWind, seatWind: player.seatWind }
  const plan = computeHandPlan(player.hand, context)
  const standard = plan.routes.find((candidate) => candidate.shape === 'standard')
  const progress = standard == null || standard.shanten === Infinity
    ? 'Hand progress could not be determined.'
    : standard.shanten === 0
      ? `You were ready to win, with ${standard.ukeireCount} possible improving tile${standard.ukeireCount === 1 ? '' : 's'}.`
      : `Your standard hand was ${standard.shanten} step${standard.shanten === 1 ? '' : 's'} from ready, with ${standard.ukeireCount} useful tile${standard.ukeireCount === 1 ? '' : 's'} visible to the coach.`

  return (
    <section data-testid="practice-human-hand-at-end" className="mt-4 border-t border-neutral-700 pt-3">
      <h3 className="text-sm font-semibold text-neutral-200">Your hand when play ended</h3>
      <p className="mt-1 text-sm text-neutral-300">Your hand was incomplete when play ended. It is not assigned a completed-hand MCR score.</p>
      <p className="mt-2 text-sm">{progress}</p>
    </section>
  )
}

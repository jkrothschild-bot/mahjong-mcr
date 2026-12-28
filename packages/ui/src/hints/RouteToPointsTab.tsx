import {
  computeHandPlan,
  computeRouteToPoints,
  FAN_REGISTRY,
  fanMetaForMatch,
  pointsForFanMatch,
  groupConcealedByType,
  rawOffendingTileCount,
  type FanProgress,
  type FanTargetEstimate,
  type Hand,
  type PreTenpaiAnalysis,
  type RouteToPointsResult,
  type ReadyHandAnalysis,
  type Seat,
  type TileTypeId,
  type Wind,
} from '@mahjong-mcr/engine'
import { tileDisplayName } from '../board/tileNames.js'
import { StrategicScoring } from './StrategicViews.js'
import { CompletionTable } from '../hand/CompletionTable.js'

export interface RouteToPointsTabProps {
  hand: Hand
  prevailingWind: Wind
  seatWind: Wind
  onFanClick?: (fanId: number) => void
  analysis?: ReadyHandAnalysis
  strategy?: PreTenpaiAnalysis
  forSeat?: Seat
  viewedHand?: Hand
  afterDiscard?: TileTypeId
}

interface RouteToPointsPanelProps {
  result: RouteToPointsResult
  lockedInFans: readonly FanProgress[]
  // Only consulted for the heuristic-'shed' families' proximity wording
  // (rawOffendingTileCount, below) — acquire-kind candidates derive their
  // own proximity text from completionProbability/tilesNeeded alone.
  concealedCounts: Readonly<Record<TileTypeId, number>>
  onFanClick?: (fanId: number) => void
}

function FanName({ fanId, name, onFanClick }: { fanId: number; name: string; onFanClick?: (fanId: number) => void }) {
  return onFanClick ? (
    <button
      type="button"
      onClick={() => onFanClick(fanId)}
      className="min-h-11 text-left underline decoration-dotted underline-offset-2 hover:text-amber-300"
    >
      {name}
    </button>
  ) : (
    <span>{name}</span>
  )
}

// Branches purely on DATA SHAPE, never a hardcoded fanId allowlist — the
// same "fix the class, not the instance" posture as tilesNeeded's own
// acquire/shed tagging (decisions.md #47). A future acquire-kind family
// with no natural "of N" denominator falls through to the tile-types-needed
// branch automatically; only a genuinely new UNIT-COUNTED family needs its
// own unitProgress wiring in fan-targets.ts to reach the first branch.
//
// Boundaries for the remaining ('shed') branch picked from real data, not
// by feel (same discipline as decisions.md #37/#41):
// validation/src/selfplay/heuristic-bucket-boundaries.ts against the
// existing 33,300-sample dataset (decisions.md #41's own run, seeds
// [5000,7000)). rawOffendingTileCount <= 1 is "close" because it's the
// EXACT boundary passesCredibilityGate already uses for these two families
// (hints.ts, FLUSH_CREDIBLE_TILES_NEEDED_MAX / SIMPLES_HONORS_CREDIBLE_TILES_NEEDED_MAX
// = 1) — a "close" candidate here reliably predicts "credible now" elsewhere
// in the same panel. 2-4 vs 5+ splits close to each family's own p75 (All
// Simples/No Honors: p25=2 p50=3 p75=4; Half/Full Flush: p25=5 p50=6 p75=7 —
// Flush's distribution sits much higher, so most Flush candidates land in
// "a long way off," which matches Flush being the rarer, bigger commitment
// of the two families).
function proximityText(candidate: FanTargetEstimate, concealedCounts: Readonly<Record<TileTypeId, number>>): string {
  // Dragon Pung/Big Three Dragons (59/2) and Prevalent/Seat Wind (60/61) all
  // carry `unitProgress` (fan-targets.ts, decisions.md #50) — read directly
  // here, never inverted from completionProbability (the same discipline
  // estimateSevenPairs already applies to its own shanten, "rather than
  // inverting completionProbability's own formula, which would silently
  // break if that formula ever changes").
  if (candidate.unitProgress) {
    return `${candidate.unitProgress.held} of ${candidate.unitProgress.of} held`
  }
  if (candidate.tilesNeeded.kind === 'acquire') {
    const n = candidate.tilesNeeded.tiles.length
    return n > 0 ? `${candidate.distance} structural step${candidate.distance === 1 ? '' : 's'} remaining; ${n} helpful tile type${n === 1 ? '' : 's'}` : 'no specific tile stands out yet'
  }
  const raw = rawOffendingTileCount(concealedCounts, candidate.tilesNeeded.tiles)
  if (raw <= 1) return 'close'
  if (raw <= 4) return 'some way off'
  return 'a long way off'
}

function CandidateRow({ candidate, concealedCounts, onFanClick }: { candidate: FanTargetEstimate; concealedCounts: Readonly<Record<TileTypeId, number>>; onFanClick?: (fanId: number) => void }) {
  const meta = FAN_REGISTRY[candidate.fanId]!
  const locked = candidate.status === 'locked'
  // Provenance badge — HOW the number was derived, never how close the hand
  // is (item #2 Pass A). Driven by `displayPrecision`, NOT `probabilityBasis`
  // (decisions.md #51): the two fields answer different questions, and
  // Prevalent/Seat Wind is 'heuristic' basis with 'exact' displayPrecision —
  // conflating them here would print "Rough estimate" next to an exact
  // count, the exact bug this field split was built to prevent. "Exact"
  // reuses this project's own already-validated shanten/discrete-count
  // machinery (or an equally exact count, per fan-targets.ts); "Rough
  // estimate" is the explicitly non-rulebook-sourced teaching heuristic
  // (decisions.md #35). Proximity (below) is a SEPARATE fact so the two can
  // never blend into one claim about the hand again.
  const exact = !locked && candidate.displayPrecision === 'exact'
  const treatment = locked
    ? 'border-emerald-700 bg-emerald-950/30'
    : exact
      ? 'border-sky-700 bg-sky-950/30'
      : 'border-dashed border-amber-800 bg-amber-950/20'
  const testId = locked ? 'route-candidate-locked' : exact ? 'route-candidate-exact' : 'route-candidate-rough'
  const provenanceLabel = locked ? 'Pattern present — conditional' : exact ? '◆ Exact' : '◇ Rough estimate'
  const tierClass = locked ? 'text-emerald-300' : exact ? 'text-sky-300' : 'text-amber-300'

  return (
    <li data-testid={testId} className={`rounded-lg border p-3 shadow-sm ${treatment}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-neutral-100">
            <FanName fanId={candidate.fanId} name={meta.name} onFanClick={onFanClick} />
          </p>
          <p className={`text-xs font-semibold uppercase tracking-wide ${tierClass}`}>
            {provenanceLabel}
            {!locked && ` — ${proximityText(candidate, concealedCounts)}`}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-mono font-semibold text-neutral-100">{candidate.points} pts</p>
        </div>
      </div>
      {!locked && candidate.tilesNeeded.tiles.length > 0 && (
        <p className="mt-2 text-sm text-neutral-300">
          {candidate.tilesNeeded.kind === 'acquire' ? 'Helpful tiles' : 'Standing in the way'}:{' '}
          {candidate.tilesNeeded.tiles.map(tileDisplayName).join(', ')}
        </p>
      )}
    </li>
  )
}

// Presentational seam kept separate from the live engine calls so the panel's
// rows can be tested against the brief's reference-identity-preserving
// fixtures. Hand Coach v1 (decisions.md #58): no overall status banner, no
// combined ceiling/credible total — every candidate is its own unranked row;
// see RouteToPointsResult's own doc comment (engine) for why.
export function RouteToPointsPanel({ result, lockedInFans, concealedCounts, onFanClick }: RouteToPointsPanelProps) {
  const confirmedFanIds = new Set(lockedInFans.map((fan) => fan.fanId))
  const candidates = result.candidates
    .filter((candidate) => !confirmedFanIds.has(candidate.fanId))
    // Sorts by displayPrecision, NOT probabilityBasis (decisions.md #51) —
    // otherwise an "◆ Exact"-badged Wind candidate would sort into the
    // "rough" group below every genuinely-rough one, the same conflation
    // the badge itself was split to avoid. NOT a value/points ranking —
    // fan-targets.ts's own estimateFanTargets already returns candidates in
    // a neutral (fan-name) order; this only groups by evidence tier within
    // that order, a display grouping, never a "best route" claim.
    .sort((a, b) => {
      const tier = (candidate: FanTargetEstimate) => (candidate.status === 'locked' ? 0 : candidate.displayPrecision === 'exact' ? 1 : 2)
      return tier(a) - tier(b)
    })

  return (
    <div className="flex flex-col gap-4" data-testid="route-to-points-panel">
      <div>
        <h3 className="font-semibold text-neutral-100">Scoring Opportunities</h3>
        <p className="text-xs text-neutral-400">Scoring opportunities towards 8 points</p>
        <p className="mt-1 text-xs text-neutral-500">
          Each row is an independent structural possibility, not a recommendation — completing one still has to fit a valid winning
          hand and the rulebook's own scoring rules, and rows aren't necessarily achievable together.
        </p>
      </div>

      <section>
        <div className="flex items-baseline justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-neutral-400">Patterns in your melds</h4>
        </div>
        {lockedInFans.length > 0 ? (
          <ul role="list" aria-label="Route locked-in fans" className="mt-1 flex flex-col gap-1">
            {lockedInFans.map((fan) => {
              const meta = fanMetaForMatch(fan)
              return (
                <li key={fan.fanId} className="flex items-center justify-between rounded-md border border-emerald-800 bg-emerald-950/25 px-3 py-2 text-sm shadow-sm">
                  <span className="text-emerald-100">
                    ✓ <FanName fanId={fan.fanId} name={meta.name} onFanClick={onFanClick} />
                    {fan.count > 1 ? ` x${fan.count}` : ''}
                  </span>
                  <span className="font-mono text-emerald-300">{pointsForFanMatch(fan)} pts</span>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="mt-1 rounded-md border border-neutral-700 bg-neutral-800/50 px-3 py-2 text-sm text-neutral-400">No scoring patterns identified in your melds yet.</p>
        )}
        <p className="mt-1 text-xs text-neutral-400">These patterns still depend on a completed hand and scoring exclusions. The verified winning-tile table takes priority.</p>
      </section>

      <section>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-neutral-400">Ways the hand could develop</h4>
        {candidates.length > 0 ? (
          <ul role="list" aria-label="Route candidates" className="mt-1 flex flex-col gap-2">
            {candidates.map((candidate, index) => (
              // Keyed by index, not fanId alone (decisions.md #47): Dragon
              // Pung (fan 59) can now report more than one candidate at once
              // (one 'locked' entry per already-complete dragon, alongside an
              // 'inProgress' entry for the closest incomplete one) — fanId is
              // no longer guaranteed unique within this list.
              <CandidateRow key={index} candidate={candidate} concealedCounts={concealedCounts} onFanClick={onFanClick} />
            ))}
          </ul>
        ) : (
          <div data-testid="route-candidates-empty" className="mt-1 rounded-lg border border-neutral-700 bg-neutral-800/50 p-3 text-sm text-neutral-300 shadow-sm">
            <p className="font-medium text-neutral-200">No fan target stands out from this shape yet.</p>
            <p className="mt-1 text-neutral-400">Improve the hand's basic structure; more scoring opportunities may show up as it develops.</p>
          </div>
        )}
      </section>
    </div>
  )
}

export function RouteToPointsTab({ hand, prevailingWind, seatWind, onFanClick, analysis, strategy, forSeat = 0, viewedHand: sharedHand, afterDiscard }: RouteToPointsTabProps) {
  const proposed = analysis?.discards.find(discard => afterDiscard ? discard.tileType === afterDiscard : discard.tile === analysis.recommendedDiscard)
  const viewedHand = sharedHand ?? proposed?.projectedState.players[forSeat].hand ?? hand
  const discardType = afterDiscard ?? proposed?.tileType
  const waits = proposed ?? analysis?.current
  const event = analysis?.currentWin ?? analysis?.currentClaim
  if (event) return <div className="flex flex-col gap-3 text-sm">
    <h4 className="font-semibold">Current winning conditions — {event.score.basicPoints} points</h4>
    <p className="text-neutral-300">{event.label}. {event.meetsMinimum ? 'At least 8 points before flowers.' : 'Below 8 points before flowers under this event.'}</p>
    <ul aria-label="Current win scoring patterns" className="flex flex-col gap-1">{event.score.fanMatches.map(match => {
      const meta = fanMetaForMatch(match)
      return <li key={match.fanId} className="flex items-center justify-between gap-3"><FanName fanId={match.fanId} name={`${meta.name}${match.count > 1 ? ` ×${match.count}` : ''}`} onFanClick={onFanClick} /><span>{pointsForFanMatch(match)} pts</span></li>
    })}</ul>
  </div>
  if (waits && waits.completions.length > 0) return <div className="flex flex-col gap-3">
    <p className="text-xs text-sky-200">{discardType ? `After discarding ${tileDisplayName(discardType)}` : 'Current hand — waiting tiles'}</p>
    <h4 className="text-sm font-semibold">How your finishing tiles score</h4>
    <CompletionTable completions={waits.completions} onFanClick={onFanClick} />
  </div>
  if (strategy) return <StrategicScoring analysis={strategy} onFanClick={onFanClick} />
  const context = { prevailingWind, seatWind }
  const result = computeRouteToPoints(viewedHand, context)
  const { lockedInFans } = computeHandPlan(viewedHand, context)
  const concealedCounts = groupConcealedByType(viewedHand.concealedTiles)

  return <>
    <p className="mb-2 text-xs text-sky-200">{discardType ? `After discarding ${tileDisplayName(discardType)}` : 'Current hand'}</p>
    <p className="text-sm text-neutral-300">No completed scoring example is available for this position yet. These independent estimates describe possible patterns, with no proof of a completed eight-point hand.</p>
    <details className="mt-3 rounded-md border border-neutral-700 p-2">
      <summary className="min-h-11 cursor-pointer py-3 text-sm text-sky-200">Independent pattern estimates</summary>
      <RouteToPointsPanel result={result} lockedInFans={lockedInFans} concealedCounts={concealedCounts} onFanClick={onFanClick} />
    </details>
  </>
}

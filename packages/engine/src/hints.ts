import { rankDiscards } from './bots/policy.js'
import { isRouteCompatible, STAGE3_FAN_IDS } from './fan-target-compatibility.js'
import { estimateFanTargets, type FanTargetEstimate } from './fan-targets.js'
import { groupConcealedByType } from './win-detection.js'
import type { Hand } from './hand.js'
import type { Meld } from './meld.js'
import { MINIMUM_POINTS_TO_WIN } from './scoring/derive-context.js'
import { areExclusive } from './scoring/exclusions.js'
import { FAN_REGISTRY } from './scoring/registry.js'
import { isDragonTypeId, isWindTypeId, parseSuited } from './scoring/set-helpers.js'
import type { FanMatch } from './scoring/types.js'
import { calculateShantenFromCounts, sevenPairsShantenFromCounts, standardShantenFromCounts, type ShantenResult } from './shanten.js'
import { ALL_SHANTEN_SHAPES, evaluateDiscards, routeTableFor, type DiscardEvaluation, type RouteAssessment } from './tile-efficiency.js'
import { typeIdOf, typeIdOfInstance, type TileInstanceId, type TileTypeId } from './tiles.js'
import { computeWaits, type WaitOption, type WinCircumstanceContext } from './waits.js'

// KICKOFF-phase10-strategy-coach.md §1b's two heuristic constants, MOVED
// HERE from bots/policy.ts on 2026-08-06 when the Stage 1 regret-aware
// RANKING was reverted (docs/rules/decisions.md #18: three same-direction
// self-play runs never showed it helping) — but the DISPLAY these two
// constants feed (this file's route-viability marking and
// confidence/alternatives scoring) was explicitly kept, since it doesn't
// depend on which comparator rankDiscards uses. Hand-tuned against the
// fixture hands in this file's own test suite, not derived from theory;
// still explicitly Stage-2-replaceable.
//
// EARLY_GAME_MIN_SHANTEN: below this many shanten from tenpai, regret isn't
// a meaningful display signal either — committing to whichever route is
// already closest is correct that close to tenpai, so confidence/
// alternatives collapse to a plain ukeire comparison there too (see
// computeRouteRegret below).
const EARLY_GAME_MIN_SHANTEN = 3
// VIABLE_ROUTE_SHANTEN_MARGIN: a shape is "in play" this turn if the best
// any candidate discard can achieve for it is within this many shanten of
// the overall best achievable shanten. 1 is the smallest margin that can
// ever matter (0 would mean "only the single best shape counts"). Chosen
// and verified against the live hand this phase's own KICKOFF doc cites (a
// 2-Character triplet + 5-Bamboo pair hand where Standard sits exactly 1
// shanten behind Seven Pairs and must stay "in play").
const VIABLE_ROUTE_SHANTEN_MARGIN = 1

// KICKOFF-phase10-strategy-coach.md §1b: for each candidate at the best
// achievable resultingShanten, how much worse it makes its own worst VIABLE
// route, relative to the best any candidate could do for that same route —
// "worst-case regret across viable routes." A candidate that keeps every
// viable route exactly at its own best-achievable shanten scores 0 regret;
// one that lets a still-viable route slip scores > 0, in shanten units.
// Feeds ONLY this file's display numbers now (confidence, alternatives'
// relativeScore) — bots/policy.ts's rankDiscards no longer uses this at all
// (reverted to plain ukeire-first ranking, see that file's own comment).
//
// Candidates below the best resultingShanten get Infinity — they were never
// really in contention, so "regret" isn't a meaningful number for them;
// callers should never rank by this value without also filtering to
// resultingShanten === the best.
function computeRouteRegret(evaluations: readonly DiscardEvaluation[]): Map<TileInstanceId, number> {
  const minShanten = Math.min(...evaluations.map((e) => e.resultingShanten))
  const regret = new Map<TileInstanceId, number>()

  if (minShanten < EARLY_GAME_MIN_SHANTEN) {
    for (const e of evaluations) regret.set(e.tile, e.resultingShanten === minShanten ? 0 : Infinity)
    return regret
  }

  const atMin = evaluations.filter((e) => e.resultingShanten === minShanten)
  const routeShantenFor = (e: DiscardEvaluation, shape: ShantenResult['shape']): number =>
    e.routes.find((r) => r.shape === shape)!.shanten

  const bestForShape = new Map<ShantenResult['shape'], number>(
    ALL_SHANTEN_SHAPES.map((shape) => [shape, Math.min(...atMin.map((e) => routeShantenFor(e, shape)))]),
  )
  const viableShapes = ALL_SHANTEN_SHAPES.filter((shape) => bestForShape.get(shape)! <= minShanten + VIABLE_ROUTE_SHANTEN_MARGIN)

  for (const e of evaluations) {
    if (e.resultingShanten !== minShanten) {
      regret.set(e.tile, Infinity)
      continue
    }
    regret.set(e.tile, Math.max(...viableShapes.map((shape) => routeShantenFor(e, shape) - bestForShape.get(shape)!)))
  }
  return regret
}

// KICKOFF-phase10-strategy-coach.md §1c's numbered "why" list — each entry
// maps to one bullet of that section (isolation, shape-lean, route
// flexibility). Never invented: every title/detail here is derived directly
// from evaluateDiscards/rankDiscards' own numbers, nothing guessed.
export interface HintFeature {
  title: string
  detail: string
}

// One route table row, for the RECOMMENDED discard specifically — `viable`
// mirrors bots/policy.ts's own VIABLE_ROUTE_SHANTEN_MARGIN test (within that
// margin of the best any candidate discard could achieve for this shape),
// so the UI doesn't have to re-derive the same threshold independently.
export interface RouteRow extends RouteAssessment {
  viable: boolean
}

export interface RankedAlternative {
  tile: TileInstanceId
  // This candidate's score relative to the recommended discard's own score,
  // clamped to [0,1] — the mockup's "other reasonable choices, with
  // percentages." Derived from the exact same regret numbers rankDiscards
  // used to order candidates (see candidateScore below), never a separate
  // re-derived approximation.
  relativeScore: number
}

// SPEC.md §6's "Best move" tab ≈ Nudge + Options: `headline` (+ the tile
// itself) is the shallow read; `features`/`routeTable` are the deeper
// "why this is the strongest move" detail, both available the instant the
// tab opens. Reuses bots/policy.ts's own rankDiscards so the hint can never
// disagree with what a bot would actually do with the same hand (SPEC.md
// §6: "Hint engine and bot AI share the same evaluation core").
//
// KICKOFF-phase10-strategy-coach.md Stage 1c replaced the old single
// `reason` string with this structured shape — deriveOneLinerReason below
// is the one-line fallback for any consumer that still just wants text.
export interface BestMoveHint {
  recommendedDiscard: TileInstanceId
  headline: string
  features: HintFeature[]
  routeTable: RouteRow[]
  confidence: number // 0-1: normalized margin between the top two candidates' scores
  alternatives: RankedAlternative[]
}

const SHAPE_LABEL: Record<ShantenResult['shape'], string> = {
  standard: 'Standard',
  sevenPairs: 'Seven Pairs',
  thirteenOrphans: 'Thirteen Orphans',
}

// The rulebook-points aside for a special shape's own route feature — the
// live case that forced this whole file's original shapeNote to exist: a
// pair-heavy opening hand where the arithmetic correctly says to break a
// concealed 2C TRIPLET, because the hand is closer to Seven Pairs than
// Standard, and (per docs/rules/decisions.md #5) a triplet counts as just
// one pair there, making the third copy dead weight. All true, none of it
// visible without naming the route explicitly.
const SPECIAL_SHAPE_ASIDE: Record<'sevenPairs' | 'thirteenOrphans', string> = {
  sevenPairs: "only pairs count there (24 pts), so a triplet's third copy is dead weight",
  thirteenOrphans: 'one of each terminal and honor (88 pts), so middle tiles are dead weight',
}

// Stage 3 fanId backing each special shanten SHAPE, for flexibilityFeature's
// own pricing check below (decisions.md #44) — deliberately a PARTIAL map.
// Seven Pairs (shanten-shape 'sevenPairs') is Stage 3 fanId 19. Thirteen
// Orphans (fanId 7, 88pts) has NO Stage 3 estimator at all — omitted here on
// purpose, so the lookup below can never find a match for it and
// flexibilityFeature can never claim to keep it "alive" (decisions.md #42's
// ruling: never state a direction the engine can't price). Logged as a named
// follow-up alongside the missing chow-family estimators — OPEN-WORK.md §B.
const SPECIAL_SHAPE_FAN_ID: Partial<Record<'sevenPairs' | 'thirteenOrphans', number>> = {
  sevenPairs: 19,
}

function routeShanten(evaluation: DiscardEvaluation, shape: ShantenResult['shape']): number {
  return evaluation.routes.find((r) => r.shape === shape)!.shanten
}

// KICKOFF-phase10 §1c: "It has no support" — no in-suit neighbour within two
// ranks still in the concealed hand, and no second copy of itself. Raw
// counts only (unseen-count-aware combining with the rest of the board is a
// UI-layer concern, same posture as tile-efficiency.ts's own usefulTiles) —
// terminals fall out of the suited case for free (a rank-1/9 tile just has
// fewer in-range neighbours to check); honors have no "neighbour" concept at
// all, so isolation there is purely "no second copy."
function isolationFeature(counts: Readonly<Record<TileTypeId, number>>, typeId: TileTypeId): HintFeature | null {
  if ((counts[typeId] ?? 0) >= 2) return null // already paired/tripled — not isolated

  const suited = parseSuited(typeId)
  if (!suited) {
    return { title: 'It has no support', detail: "It's the only copy in your hand, with no pair or triplet forming from it." }
  }
  for (let delta = -2; delta <= 2; delta++) {
    if (delta === 0) continue
    const rank = suited.rank + delta
    if (rank < 1 || rank > 9) continue
    if ((counts[`${suited.suit}${rank}`] ?? 0) > 0) return null
  }
  return { title: 'It has no support', detail: 'No neighbouring tiles within two ranks in the same suit, and no second copy in hand.' }
}

// Shared "which candidate counts as THE current route" predicate —
// deliberately EXPORTED so RouteToPointsTab.tsx's own per-row label and this
// file's route-lean bullet read the exact same rule and can never diverge
// again (decisions.md #43, correcting #42's own first version: that version
// read `credibleSelected[0]` raw, so a locked, low-value family topping the
// sort — e.g. a trivially-locked No Honors at 1 point, `status: 'locked'`
// the instant a hand holds zero honor tiles — could win the "current route"
// bullet even though RouteToPointsTab.tsx's own `routeRole` NEVER calls a
// locked candidate "Current route": it labels those "Locked into this
// shape" unconditionally, even when the same candidate also sits in
// `credibleSelected`. Reintroduced the exact disagreement #42 existed to
// close). A locked fan is already guaranteed, not a route still being
// pursued — "leans toward" implies motion, and there's nothing left to move
// on a locked candidate.
//
// Item B4' (decisions.md #54): also requires `result.narrationEligible`
// membership — a candidate can be genuinely credible (real, counted toward
// crediblePointsTotal) while sitting several steps further from completion
// than the hand's own standard shanten, which is exactly the shape of the
// bug this closes (a shanten-5 All Pungs candidate narrated as "current
// route" on a hand already tenpai on Standard). See `narrationEligible`'s
// own doc comment on `RouteToPointsResult` for why this is additive, never
// a replacement for the `credibleSelected` check.
export function isCurrentRouteCandidate(candidate: FanTargetEstimate, result: RouteToPointsResult): boolean {
  return candidate.status !== 'locked' && result.credibleSelected.includes(candidate) && result.narrationEligible.includes(candidate)
}

// KICKOFF-phase10 §1c's "shape lean" bullet, REPLACED (decisions.md #42,
// corrected #43) — the original `shapeLeanFeature` counted "types with 2+
// actual copies" against "types with any same-suit tile 1-2 ranks away"
// (and only checked forward, delta 1..2, never backward — asymmetric even
// on its own terms). Those are not comparable units: four scattered
// singletons each touching a different neighbour outscored two genuinely
// completed pairs on a live hand, and the claim was completely independent
// of RouteToPointsTab's own fan-grounded "current route" — the two tabs
// could (and did) disagree in the same modal.
//
// Ruling (decisions.md #42, general principle, not just this case): Best
// Move never states a direction it can't price. A shape lean is a fact
// about tiles; a route is a claim about points, and a beginner reads the
// first as the second. So this reads the SAME candidate
// RouteToPointsTab.tsx's own `routeRole` calls "Current route" — via
// `isCurrentRouteCandidate` above, never a re-derived approximation. When no
// candidate qualifies there is nothing to price, so this returns `null` and
// Best Move shows one fewer bullet; that silence is correct, not a gap to
// fill with a fallback heuristic (decisions.md #42's ruling covers this
// explicitly, including the chow-shaped case the original feature used to
// claim).
//
// NOTE: there is deliberately no symmetric "chow route" case. All Chows
// (fan 63) has no Stage 3 estimator and — being 2 points — could never
// carry a route to the 8-point minimum on its own even if it did; the chow
// fans that actually could (Pure Straight 28, Three-Suited Terminal Chows
// 29, Pure Shifted Chows 30, Mixed Straight 39, Mixed Triple Chow 41) have
// no estimator either. Logged as a named follow-up, not built here — see
// decisions.md #42 and OPEN-WORK.md §B.
//
// The trailing "credible total" clause (decisions.md #43's original copy
// addition, REWRITTEN decisions.md #45) went through three rounds before
// landing here — recorded because each round fixed a real defect, not
// style polish:
//   1. First version read "Credible total so far: N of 8," always naming
//      the same fan the FIRST clause already priced. Two bugs: "so far"
//      implies BANKED progress (what's actually banked is
//      `rtp.lockedInPoints`, zero on the live hand that found this), and a
//      first draft of the redesign picked a DIFFERENT "closest by
//      probability" candidate for this clause — two fans named in one
//      bullet.
//   2. Second bug, an #35 HARD RULE, not a style choice: `completionProbability`
//      must never render as a number for a `probabilityBasis: 'heuristic'`
//      candidate (Half/Full Flush 22/50, Prevalent/Seat Wind 60/61, All
//      Simples/No Honors 68/76 — 6 of the 10 Stage 3 families). `nearness`
//      below gates on it explicitly.
//   3. "N of 8" reads wrong once N exceeds 8 (a hand can easily clear the
//      minimum many times over via `credibleSelected` — real, not
//      hypothetical, e.g. Seven Pairs 24pts + a locked 1pt fan = 25).
//      `totalLede` below branches on `crediblePointsTotal >=
//      MINIMUM_POINTS_TO_WIN` rather than always dividing by it. An
//      intermediate draft added a "though it's only N%" concessive to the
//      clears-branch — dropped again: false tension at high probability
//      (there's nothing to concede about an 86%-there fan that also clears
//      the minimum), and "though" after the `lockedNote` semicolon was
//      broken grammar regardless. `nearness` is now IDENTICAL in both
//      branches — the only thing that varies is whether the total clears
//      the minimum, not how the fan's own distance gets described.
// Exact "how many more useful draws" a candidate needs to complete, for the
// acquire-kind families' PROSE display only ("N tiles away") — shed-kind
// families (22/50/68/76) still return null here so routeLeanFeature falls
// back to its own deduped tilesNeeded.tiles.length wording ("N tile TYPES
// still stand in the way"), a DIFFERENT, more human-readable count than the
// raw physical count `candidate.distance` now uses for ranking (decisions.md
// #57) — a concealed pung of one offending honor is genuinely "1 tile type"
// to a player deciding what to discard, even though it's "3 tiles" for
// ranking purposes. Both readings are legitimate for what THEY are for; this
// function is deliberately the display one, not the ranking one.
//
// Pass E (decisions.md #57): now a thin passthrough to `candidate.distance`
// for the acquire-kind cases — each estimator computes its OWN distance
// directly (shanten+1, or unitProgress.of-held) as a first-class field, so
// this no longer re-derives it via a second call into shanten.ts/fan-targets.ts.
// One source of truth, not two computations that happened to agree.
function stepsRemaining(candidate: FanTargetEstimate): number | null {
  switch (candidate.fanId) {
    case 19:
    case 49:
    case 28:
    case 59:
    case 2:
    case 60:
    case 61:
      return candidate.distance
    default:
      return null
  }
}

// Exported (previously module-private) so validation scripts can render the
// EXACT production lede text for a chosen candidate without duplicating this
// function's prose — first needed for item B4' (decisions.md #54)'s
// before/after narration sample (the follow-up appended to that same entry).
// Pure function, no behavior change from exporting it.
export function routeLeanFeature(candidate: FanTargetEstimate | undefined, rtp: RouteToPointsResult): HintFeature | null {
  // `candidate` is always either undefined or already `isCurrentRouteCandidate`
  // (see computeBestMoveHint's own call below) — never `credibleSelected[0]`
  // raw, and never a locked candidate. A locked family's own guarantee is
  // surfaced elsewhere (RouteToPointsTab's "Locked in" section, built from
  // computeHandPlan.lockedInFans) — Best Move deliberately says nothing
  // about a narrower, Stage-3-only lock (e.g. a hand with zero honor tiles
  // trivially "locking" No Honors) that RouteToPointsTab itself doesn't
  // surface as "locked in" either, only as a "✓ Locked" development row.
  if (!candidate) return null
  const name = FAN_REGISTRY[candidate.fanId]!.name
  const steps = stepsRemaining(candidate)
  const tilesLeft = candidate.tilesNeeded.tiles.length
  // decisions.md #44: an empty tilesNeeded means UNNAMEABLE, not near — the
  // missing-pair fallback (decisions.md #40/#41, estimateAllPungs) only
  // POPULATES tilesNeeded when it has something to point at; a hand that's
  // simply far off, with no type at count 2 anywhere and fewer than 4
  // pung/kong-equivalent sets complete, also leaves tilesNeeded empty. Only
  // still relevant for the shed-kind families below — `steps` (real shanten,
  // not naming success) is always available for the other 6, so this
  // "unnameable" branch can no longer be reached for them.
  const primary =
    steps !== null
      ? `${candidate.points} point${candidate.points === 1 ? '' : 's'} if it comes together — ${steps} tile${steps === 1 ? '' : 's'} away from completing it.`
      : tilesLeft > 0
        ? `${candidate.points} point${candidate.points === 1 ? '' : 's'} if it comes together — ${tilesLeft} tile type${tilesLeft === 1 ? '' : 's'} still ${tilesLeft === 1 ? 'stands' : 'stand'} in the way.`
        : `${candidate.points} point${candidate.points === 1 ? '' : 's'} if it comes together — no single tile type stands out yet.`

  // Names the SAME candidate as `primary` above, always — never a
  // separately-"closest" pick (decisions.md #45's own round-1 bug). Gated on
  // `displayPrecision`, NOT `probabilityBasis` (decisions.md #53 — the SAME
  // divergence #51 fixed for RouteToPointsTab's badge): Prevalent/Seat Wind
  // is `probabilityBasis: 'heuristic'` but `displayPrecision: 'exact'`, so
  // gating on basis directly suppressed a percentage its precision says
  // it's entitled to show. Superseded rule, corrected here: this is NOT
  // "#35 says heuristic candidates never show a percentage, so shanten ones
  // legitimately do" (the old comment's own framing) — #35 only ever
  // classified WHICH MACHINERY computed a number, never whether a UI may
  // display it as a percentage; `displayPrecision` is the field that answers
  // that question, and #48/#51 are where the "don't blend the two" concern
  // actually lives.
  //
  // NOTE — this Best Move bullet and RouteToPointsTab.tsx now have
  // DIFFERENT percentage policies, deliberately, not a residual
  // inconsistency: item #2 Pass A (decisions.md #48) banned a raw
  // percentage here too originally, then reversed that for THIS file only
  // when it built RouteToPointsTab's own chip, on the reasoning that even an
  // 'exact' shanten-derived number is a monotonic proxy, not a literal draw
  // probability, so that panel's chip prefers a proximity PHRASE instead
  // (see `proximityText`, `RouteToPointsTab.tsx`) and never shows a number
  // for either precision tier. This bullet still shows one for
  // 'exact'-precision candidates. If a future pass wants the two unified,
  // that's a fresh design decision, not implied by this fix.
  //
  // Identical wording regardless of whether the total clears the minimum
  // (decisions.md #45, round 3 — see this function's own header comment for
  // why the concessive "though...only" version was dropped).
  const nearness =
    candidate.displayPrecision === 'exact' ? `it's about ${Math.round(candidate.completionProbability * 100)}% there` : `it's still developing`
  const lockedNote = rtp.lockedInPoints > 0 ? `${rtp.lockedInPoints} of those already locked in` : null
  const tail = lockedNote ? `${lockedNote}; ${nearness}` : nearness
  const totalLede =
    rtp.crediblePointsTotal >= MINIMUM_POINTS_TO_WIN
      ? `That clears the ${MINIMUM_POINTS_TO_WIN}-point minimum, at ${rtp.crediblePointsTotal}`
      : `That takes your credible total to ${rtp.crediblePointsTotal} of ${MINIMUM_POINTS_TO_WIN}`

  return { title: `Your hand already leans toward ${name}, your current route`, detail: `${primary} ${totalLede} — ${tail}.` }
}

// KICKOFF-phase10 §1c: "It preserves flexibility" — names the non-Standard
// routes the recommended discard's own route table keeps viable, and, when
// true, that a different discard among today's other best-shanten options
// would have dropped one of them (rankDiscards' whole reason for existing —
// see bots/policy.ts's computeRouteRegret).
//
// `r.viable` alone is NOT enough to justify the prose here, and deliberately
// stays unchanged for the table's own display (kickoffLiveHand's fixture
// locks that in): it asks "could SOME candidate in today's tied group still
// reach this shape reasonably," which can be true even when the RECOMMENDED
// discard's own number for that shape is nowhere close — e.g. Standard at
// 1-shanten, Seven Pairs at 3-shanten for the discard actually being
// recommended, with `viable` true only because a DIFFERENT tied candidate
// reaches Seven Pairs at 2. Saying "Keeps Seven Pairs alive" off that would
// appeal to a route this specific recommendation has already fallen behind
// on — caught live where the 8-point route tab had independently flagged
// the same fan ceiling-only (crediblePointsTotal-excluded). The prose needs
// the RECOMMENDED discard's own route.shanten (already on each RouteRow,
// no extra computation) within the same margin of ITS OWN resultingShanten,
// not the group's best.
//
// decisions.md #44 (a second, DIFFERENT ungrounded claim found the same
// audit pass that fixed routeLeanFeature, #42/#43): the shanten-margin check
// above is an EFFICIENCY signal only — it says nothing about whether the
// named shape is actually a real, priced route right now. A hand can sit at
// shanten 5 on BOTH Standard and Seven Pairs (a real live case: turn 1, one
// concealed pung, nothing else formed) — `viableSpecial` passes, but Seven
// Pairs' own Stage 3 candidate (fanId 19) is nowhere near
// `passesCredibilityGate` (shanten 5 >> `SEVEN_PAIRS_CREDIBLE_SHANTEN_MAX`
// 1) and RouteToPointsTab.tsx labels it "Ceiling only," never "Current
// route." "Keeps Seven Pairs alive" off that is decisions.md #42's own
// violation one bullet down: stating a direction the coach can't price.
// Fixed the SAME way #42 fixed routeLeanFeature — require
// `isCurrentRouteCandidate` via the caller's own `routeToPoints`, the exact
// object routeLeanFeature already reads, never a second independent check —
// via `SPECIAL_SHAPE_FAN_ID`'s shape-to-fanId lookup above. A shape with NO
// Stage 3 fanId (Thirteen Orphans) can never pass this filter at all, same
// posture as the missing chow-family estimators (#42/#43) — silence, not a
// fallback claim, until an estimator exists to price it.
function flexibilityFeature(
  top: DiscardEvaluation,
  atMin: readonly DiscardEvaluation[],
  routeTable: readonly RouteRow[],
  routeToPoints: RouteToPointsResult,
): HintFeature | null {
  const viableSpecial = routeTable.filter((r) => r.shape !== 'standard' && r.viable && r.shanten <= top.resultingShanten + VIABLE_ROUTE_SHANTEN_MARGIN)
  const priceable = viableSpecial.filter((r) => {
    const fanId = SPECIAL_SHAPE_FAN_ID[r.shape as 'sevenPairs' | 'thirteenOrphans']
    return fanId !== undefined && routeToPoints.credibleSelected.some((c) => c.fanId === fanId && isCurrentRouteCandidate(c, routeToPoints))
  })
  if (priceable.length === 0) return null

  const names = priceable.map((r) => SHAPE_LABEL[r.shape]).join(' and ')
  const asides = priceable.map((r) => SPECIAL_SHAPE_ASIDE[r.shape as 'sevenPairs' | 'thirteenOrphans']).join('; ')

  const droppedByAlternative = priceable.filter((r) =>
    atMin.some((alt) => alt.tile !== top.tile && routeShanten(alt, r.shape) > r.shanten),
  )
  const altNote =
    droppedByAlternative.length > 0
      ? ` A different discard here would have set ${droppedByAlternative.length > 1 ? 'them' : SHAPE_LABEL[droppedByAlternative[0]!.shape]} back.`
      : ''

  return { title: `Keeps ${names} alive`, detail: `${asides}.${altNote}` }
}

function buildHeadline(top: DiscardEvaluation, isolated: boolean): string {
  if (top.resultingShanten < 0) return 'Hand already complete'
  if (top.resultingShanten === 0) return 'Completes your wait'
  return isolated ? 'Lowest-value singleton' : 'Strongest discard available'
}

// A candidate's outs, penalized by how much worse it makes its own
// worst-case viable route (computeRouteRegret) — the SAME regret
// rankDiscards ranked by, turned into one comparable number so confidence/
// alternative-% can stay honestly derived from the real ranking rather than
// a separately invented score. REGRET_SCORE_PENALTY (an "outs-equivalent"
// per shanten of regret) is a Stage-2-replaceable heuristic constant, same
// posture as bots/policy.ts's own — Stage 2's depth-2 evaluation replaces
// both at once.
const REGRET_SCORE_PENALTY = 6

function candidateScore(evaluation: DiscardEvaluation, regret: number): number {
  if (regret === Infinity) return -Infinity
  return evaluation.ukeire.totalCount - regret * REGRET_SCORE_PENALTY
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

// Null only when there's genuinely no discard decision to make (an empty
// hand — shouldn't occur mid-game, but keeps this total rather than
// throwing on a malformed caller).
//
// `context` (added for the route-aware tie-break, decisions.md #39; also now
// feeding routeLeanFeature's `computeRouteToPoints` call, decisions.md #42)
// is OPTIONAL and defaults to `{}` — a caller that omits prevailingWind/
// seatWind still gets a fully correct hint, just without Prevalent/Seat Wind
// (fanId 60/61) counted toward the tie-break's route-awareness or the
// route-lean feature (they simply never appear as candidates without a wind
// context — same undefined-safe posture estimateWindTargets already has).
// `BestMoveTab.tsx` DOES pass prevailingWind/seatWind through as of
// decisions.md #42 — item 3(a) of that fix: before it, Best Move's own
// `computeRouteToPoints` call (and RouteToPointsTab's separate one) silently
// ran on DIFFERENT contexts, so the two tabs could disagree even after this
// file's own logic was unified, defeating the whole point of grounding one
// in the other. Omitting context remains supported for any other caller.
export function computeBestMoveHint(hand: Hand, context: WinCircumstanceContext = {}, rulesMode: 'mcr' | 'practice' = 'mcr'): BestMoveHint | null {
  const evaluations = evaluateDiscards(hand)
  if (evaluations.length === 0) return null

  const ranked = rankDiscards(evaluations, hand, context, rulesMode) // already just the best-resultingShanten group, ordered
  const top = ranked[0]!
  if (rulesMode === 'practice') {
    const standardRoute = top.routes.find((route) => route.shape === 'standard')!
    const bestOuts = Math.max(...ranked.map((evaluation) => evaluation.routes.find((route) => route.shape === 'standard')!.ukeireCount))
    return {
      recommendedDiscard: top.tile,
      headline: 'This keeps your strongest path to four groups and a pair.',
      features: [
        { title: 'Hand completion', detail: standardRoute.shanten <= 0 ? 'Your standard hand is ready to complete.' : `${standardRoute.shanten} step${standardRoute.shanten === 1 ? '' : 's'} remain before your standard hand is ready.` },
        { title: 'Useful tiles', detail: `${standardRoute.ukeireCount} tile${standardRoute.ukeireCount === 1 ? '' : 's'} can improve this standard hand route.` },
      ],
      routeTable: [{ ...standardRoute, viable: true }],
      confidence: ranked.length <= 1 || bestOuts <= 0 ? 1 : clamp01((bestOuts - (ranked[1]?.routes.find((route) => route.shape === 'standard')?.ukeireCount ?? 0)) / bestOuts),
      alternatives: ranked.slice(1).map((evaluation) => ({ tile: evaluation.tile, relativeScore: bestOuts > 0 ? clamp01(evaluation.routes.find((route) => route.shape === 'standard')!.ukeireCount / bestOuts) : 0 })),
    }
  }
  const regretByTile = computeRouteRegret(evaluations)

  const minShanten = top.resultingShanten
  const bestForShape = new Map<ShantenResult['shape'], number>(
    ALL_SHANTEN_SHAPES.map((shape) => [shape, Math.min(...ranked.map((e) => routeShanten(e, shape)))]),
  )
  const routeTable: RouteRow[] = top.routes.map((route) => ({
    ...route,
    viable: bestForShape.get(route.shape)! <= minShanten + VIABLE_ROUTE_SHANTEN_MARGIN,
  }))

  const counts = groupConcealedByType(hand.concealedTiles)
  const topTypeId = typeIdOfInstance(top.tile)
  // Same `computeRouteToPoints(hand, context)` call RouteToPointsTab makes —
  // reading `isCurrentRouteCandidate`'s pick rather than a second,
  // independently derived shape signal is the whole point of decisions.md
  // #42/#43's fix; see routeLeanFeature's own doc comment.
  const routeToPoints = computeRouteToPoints(hand, context)
  const currentRoute = routeToPoints.credibleSelected.find((c) => isCurrentRouteCandidate(c, routeToPoints))
  const features: HintFeature[] = [
    isolationFeature(counts, topTypeId),
    routeLeanFeature(currentRoute, routeToPoints),
    flexibilityFeature(top, ranked, routeTable, routeToPoints),
  ].filter((f): f is HintFeature => f !== null)

  const scores = ranked.map((e) => candidateScore(e, regretByTile.get(e.tile) ?? 0))
  const topScore = scores[0]!
  const confidence = ranked.length <= 1 || topScore <= 0 ? 1 : clamp01((topScore - scores[1]!) / topScore)
  const alternatives: RankedAlternative[] = ranked.slice(1).map((e, i) => ({
    tile: e.tile,
    relativeScore: topScore > 0 ? clamp01(scores[i + 1]! / topScore) : 0,
  }))

  const baseHeadline = buildHeadline(top, isolationFeature(counts, topTypeId) !== null)
  // Item B7 (decisions.md #55): "Completes your wait" must not stand
  // unqualified when the wait it completes can't legally win — attached to
  // the HEADLINE itself, not a separate bullet, since this is the one thing
  // about the recommendation a beginner must not miss. Reuses the 8-point
  // tab's own copy verbatim (MINIMUM_POINTS_STATUS_COPY, shared with
  // RouteToPointsTab.tsx) so the two surfaces can never disagree about the
  // wording. 'practice' mode never reaches this line (early return above),
  // so no separate mode check is needed here. Does not change
  // recommendedDiscard, confidence, or alternatives — efficiency ranking is
  // untouched; only the headline gains a caveat.
  //
  // Deliberately NOT `routeToPoints.minimumPointsStatus` above: that's
  // computed on `hand` — the pre-discard, 14-tile hand — which is almost
  // never itself at tenpai (it still holds the tile `top` is about to shed),
  // so `bestCaseReachesMinimum` is null there and the exact tenpai-grounded
  // answer this caveat exists to surface never fires. "Completes your wait"
  // is a claim about the hand AFTER discarding `top.tile`; the caveat has to
  // be grounded in that same post-discard hand, not the one still in hand.
  // Only computed when the headline actually makes the claim
  // (resultingShanten === 0) — computeHandPlan's bestCaseReachesMinimum is
  // non-null only at tenpai anyway, so this stays a no-op cost otherwise.
  const waitsFallShortCopy = MINIMUM_POINTS_STATUS_COPY.currentWaitsFallShort
  const completesWaitButFallsShort =
    top.resultingShanten === 0 &&
    computeHandPlan({ ...hand, concealedTiles: hand.concealedTiles.filter((t) => t !== top.tile) }, context).bestCaseReachesMinimum === false
  const headline = completesWaitButFallsShort
    ? `${baseHeadline} — ${waitsFallShortCopy.headline}. ${waitsFallShortCopy.detail}`
    : baseHeadline

  return {
    recommendedDiscard: top.tile,
    headline,
    features,
    routeTable,
    confidence,
    alternatives,
  }
}

// Keep a derived one-liner for anywhere that still wants plain text (Stage
// 1c's own instruction) — joins the headline with the first feature's
// detail, if any. No current UI consumer needs this (BestMoveTab.tsx renders
// the structured hint directly), but it's a cheap, honest fallback rather
// than leaving text-only callers with nothing.
export function deriveOneLinerReason(hint: BestMoveHint): string {
  const first = hint.features[0]
  return first ? `${hint.headline} — ${first.detail}` : hint.headline
}

// SPEC.md §6's "Hand plan" tab: current shape, primary route, and whether
// the hand can reach the 8-point minimum — "a critical MCR-specific trap
// for learners" per the spec, since a structurally complete hand that
// scores under 8 points can't legally declare Hu at all (moves.ts's
// win-legality gate, M5 phase 1).
export interface FanProgress {
  fanId: number
  count: number
}

export interface HandPlanResult {
  shanten: ShantenResult
  // KICKOFF-phase10 gap close: per-shape shanten/outs for the CURRENT hand
  // (not a post-discard candidate — that's evaluateDiscards' job), so "how
  // far is Seven Pairs really" is never crowned away by `shanten` above's own
  // min-first collapse. `viable` reuses bots/policy.ts's own
  // VIABLE_ROUTE_SHANTEN_MARGIN — the SAME threshold the Best Move tab's
  // route table already uses — rather than a second, independently-tuned
  // number that could drift out of sync with it.
  routes: RouteRow[]
  // Set only when exactly one route is viable, i.e. every other route sits
  // outside VIABLE_ROUTE_SHANTEN_MARGIN of the best. A hand 4-shanten by
  // Seven Pairs and 5-shanten by Standard has a 1-shanten gap — inside the
  // margin, so BOTH stay viable and this is null. Shanten counts steps, not
  // likelihood (a two-sided run partial has roughly triple Seven Pairs'
  // acceptance per pairing a single), so a 1-shanten numeric lead isn't a
  // real commitment yet — naming a primary route there would overstate it.
  primaryRoute: ShantenResult['shape'] | null
  // Fans guaranteed no matter how the hand ends up completing. At tenpai,
  // this is the EXACT intersection of every wait's fanMatches (both win
  // methods) — not a heuristic, since it's built directly from computeWaits,
  // itself tied to the trusted M2 scoreHand. Pre-tenpai, it's restricted to
  // a small set of fans already decidable from committed melds alone (see
  // lockedInFansFromMelds below) — deliberately not exhaustive, and not
  // cross-checked against the real exclusion table, so it's a simplified
  // progress indicator, not a scoring prediction.
  lockedInFans: FanProgress[]
  // [] unless shanten <= 0 — mirrors computeWaits' own "only meaningful at
  // tenpai" behavior exactly (this IS computeWaits' output, not recomputed).
  waits: WaitOption[]
  // null pre-tenpai (unknowable without waits). At tenpai: true iff ANY
  // wait (either win method) reaches the minimum.
  bestCaseReachesMinimum: boolean | null
  // At tenpai: true iff EVERY wait (both win methods) reaches the minimum.
  // false here is the trap SPEC.md §6 flags — bestCase can be true while
  // worstCase is false, meaning some of the player's waits wouldn't even
  // let them declare Hu.
  worstCaseReachesMinimum: boolean | null
}

function meldTypeId(meld: Meld): string {
  return typeIdOfInstance(meld.tiles[0]!)
}

// Restricted to fans a single committed meld can decide on its own, so this
// never needs the concealed-tile decomposition the real per-fan detectors
// require (and never claims to replace them — see HandPlanResult's own doc
// comment above). Each fan's rule text lives in scoring/encyclopedia.ts;
// citations here just point at the specific condition being checked.
function lockedInFansFromMelds(melds: readonly Meld[], context: WinCircumstanceContext): FanProgress[] {
  const result: FanProgress[] = []

  const kongCount = melds.filter((m) => m.kind === 'kong').length
  const concealedKongCount = melds.filter((m) => m.kind === 'kong' && m.exposure === 'concealed').length
  const meldedKongCount = kongCount - concealedKongCount

  if (kongCount === 4) result.push({ fanId: 5, count: 1 }) // Four Kongs
  else if (kongCount === 3) result.push({ fanId: 17, count: 1 }) // Three Kongs

  if (concealedKongCount === 2) result.push({ fanId: 48, count: 1 }) // Two Concealed Kongs
  else if (concealedKongCount >= 1) result.push({ fanId: 67, count: concealedKongCount }) // Concealed Kong, per kong

  if (meldedKongCount === 2) result.push({ fanId: 57, count: 1 }) // Two Melded Kongs
  else if (meldedKongCount >= 1) result.push({ fanId: 74, count: meldedKongCount }) // Melded Kong, per kong

  const dragonPungCount = melds.filter((m) => m.kind !== 'chow' && isDragonTypeId(meldTypeId(m))).length
  if (dragonPungCount >= 1) result.push({ fanId: 59, count: dragonPungCount }) // Dragon Pung, per pung

  const windPungs = melds.filter((m) => m.kind !== 'chow' && isWindTypeId(meldTypeId(m)))
  if (context.prevailingWind && windPungs.some((m) => meldTypeId(m) === typeIdOf({ kind: 'wind', wind: context.prevailingWind! }))) {
    result.push({ fanId: 60, count: 1 }) // Prevalent Wind
  }
  if (context.seatWind && windPungs.some((m) => meldTypeId(m) === typeIdOf({ kind: 'wind', wind: context.seatWind! }))) {
    result.push({ fanId: 61, count: 1 }) // Seat Wind
  }

  return result
}

// A fan counts as "locked in" only if it appears in EVERY listed fanMatches
// array (both win methods, every wait option) — the strictest, most honest
// reading of "guaranteed no matter how this hand actually completes."
function intersectFanMatches(fanMatchLists: readonly FanMatch[][]): FanProgress[] {
  if (fanMatchLists.length === 0) return []
  const [first, ...rest] = fanMatchLists
  const result: FanProgress[] = []
  for (const match of first!) {
    let minCount = match.count
    let presentInAll = true
    for (const list of rest) {
      const found = list.find((m) => m.fanId === match.fanId)
      if (!found) {
        presentInAll = false
        break
      }
      minCount = Math.min(minCount, found.count)
    }
    if (presentInAll) result.push({ fanId: match.fanId, count: minCount })
  }
  return result
}

export function computeHandPlan(hand: Hand, context: WinCircumstanceContext = {}): HandPlanResult {
  const cache = new Map<string, number>()
  const counts = groupConcealedByType(hand.concealedTiles)
  const shanten = calculateShantenFromCounts(counts, hand.melds.length, cache)
  const rawRoutes = routeTableFor(counts, hand.melds.length, cache)
  const bestRouteShanten = Math.min(...rawRoutes.map((r) => r.shanten))
  const routes: RouteRow[] = rawRoutes.map((r) => ({ ...r, viable: r.shanten <= bestRouteShanten + VIABLE_ROUTE_SHANTEN_MARGIN }))
  const viableRoutes = routes.filter((r) => r.viable)
  const primaryRoute = viableRoutes.length === 1 ? viableRoutes[0]!.shape : null

  const waits = computeWaits(hand.concealedTiles, hand.melds, context)

  if (waits.length === 0) {
    return {
      shanten,
      routes,
      primaryRoute,
      lockedInFans: lockedInFansFromMelds(hand.melds, context),
      waits: [],
      bestCaseReachesMinimum: null,
      worstCaseReachesMinimum: null,
    }
  }

  const allFanMatchLists = waits.flatMap((w) => [w.discardScore.fanMatches, w.selfDrawScore.fanMatches])
  const allBasicPoints = waits.flatMap((w) => [w.discardScore.basicPoints, w.selfDrawScore.basicPoints])

  return {
    shanten,
    routes,
    primaryRoute,
    lockedInFans: intersectFanMatches(allFanMatchLists),
    waits,
    bestCaseReachesMinimum: allBasicPoints.some((p) => p >= MINIMUM_POINTS_TO_WIN),
    worstCaseReachesMinimum: allBasicPoints.every((p) => p >= MINIMUM_POINTS_TO_WIN),
  }
}

// Phase 10 Stage 3 orchestration layer (KICKOFF-phase10-strategy-coach.md's
// "Route to eight points" panel) — sits one layer above fan-targets.ts'
// estimateFanTargets exactly the way computeBestMoveHint sits above
// evaluateDiscards: fan-targets.ts stays a flat, per-family list (so each
// family stays independently fixtured and cited, per that file's own
// comment); composing "locked-in fans + best candidates, together" into one
// picture is this file's job instead.
// CHANGE 3 (KICKOFF-phase10-strategy-coach.md, owner review 2026-08-07)
// specified an explicit tri-state so a UI never has to infer this from an
// empty candidates/selected array. The FIRST shipped version of this
// contract (a plain `warning: boolean`, `reachesMinimum: boolean` pair)
// violated its own spirit: `reachesMinimum` was silently only "does the
// 10-family greedy approximation clear the bar," never the tenpai-exact
// answer `computeHandPlan` already derives from real `computeWaits` output
// (which covers every fan, including fan 43 Chicken Hand — outside all 10
// Stage 3 families). That made `warning: true` assert "this hand cannot
// reach 8 points" on hands that provably CAN — e.g. tenpai on a legal
// Chicken Hand win, or on Pure/Mixed Straight (deliberately outside the 10
// families per CHANGE 1).
//
// The SECOND version fixed that but got the PRECEDENCE backwards: it
// checked `bestCaseTotal >= MINIMUM_POINTS_TO_WIN` FIRST, so an inflated
// family estimate (see `crediblePointsTotal`'s own doc comment below) could
// short-circuit past a grounded tenpai-exact 'false' and report 'reachable'
// anyway. Fixed the same day: computeHandPlan's own bestCaseReachesMinimum
// is checked FIRST whenever it exists (non-null, i.e. tenpai), and the
// family estimate is consulted only when there is no exact answer to defer
// to — this precedence rule is unchanged by the THIRD version below.
//
// The THIRD version (docs/rules/decisions.md item #37) fixed what the
// estimate itself MEANS pre-tenpai. The precedence fix alone didn't touch
// the estimate's own quality — `bestCaseTotal` sums FULL raw points for any
// candidate with merely nonzero completionProbability, and three families
// (Seven Pairs 19, Half/Full Flush 22/50, All Simples/No Honors 68/76)
// return a nonzero candidate on almost any
// concealed hand, regardless of how far off they actually are. Measured via
// `validation/src/selfplay/`'s calibration harness across 2,000 self-played
// hands: `bestCaseTotal >= MINIMUM_POINTS_TO_WIN` pre-tenpai 93.3% of the
// time, meaning `minimumPointsStatus` was 'reachable' almost unconditionally
// before tenpai — precisely the "coach that says yes to everything" failure
// the original complaint was about. A per-family DISTANCE gate (each
// family's own native metric — shanten steps for Seven Pairs, offending-tile
// count for the rest — never a cross-basis probability number, since
// FanTargetEstimate's own `probabilityBasis` field forbids treating
// 'shanten' and 'heuristic' completionProbability as comparably precise)
// dropped that to 46.6% while measurably IMPROVING how well 'reachable'
// predicts a hand that goes on to actually finish, not just looking
// stricter. `bestCaseTotal` itself is UNCHANGED by this — see
// `crediblePointsTotal` below for why a new field, not a repurposed one.
// Three genuinely different states, not two:
export type MinimumPointsStatus =
  // A concrete route to >=8 is identified — either computeHandPlan's own
  // real-waits-derived bestCaseReachesMinimum says so directly (even when
  // the winning fan sits outside all 10 Stage 3 families and so never
  // appears in `selected`), or, pre-tenpai where no exact answer exists yet,
  // `crediblePointsTotal` (NOT `bestCaseTotal` — see that field's own doc
  // comment) clears MINIMUM_POINTS_TO_WIN on its own.
  | 'reachable'
  // Grounded ONLY in computeHandPlan's tenpai-exact bestCaseReachesMinimum
  // being false (built from computeWaits over the real scoreHand, every
  // wait, both win methods) — never inferred from the 10 families' own
  // partial coverage falling short, since that only proves "these 10
  // families don't reach it," not "nothing does."
  //
  // Deliberately NOT named 'unreachable': bestCaseReachesMinimum is derived
  // from the hand's CURRENT waits only. A tenpai hand can always be broken
  // and rebuilt toward a different, larger hand — this state says nothing
  // about that possibility, only that finishing the CURRENT shape, on any
  // of its CURRENT waits, tops out under the minimum. Name it for exactly
  // what it claims; UI copy gets written directly off this name, and
  // "unreachable" would overclaim a permanence this field cannot support.
  | 'currentWaitsFallShort'
  // The honest pre-tenpai default: no tenpai-exact answer exists yet, and
  // `crediblePointsTotal` hasn't found a credible route either. Partial
  // family coverage this far from tenpai is not grounds to assert
  // impossibility — this hand may well complete via a family Stage 3 never
  // modeled, or one it modeled but hasn't reached credible progress on yet.
  | 'unknown'

// Shared source of truth for the actual WORDS describing each status —
// item B7 (decisions.md #55): RouteToPointsTab.tsx's own status banner and
// Best Move's headline both need this exact copy, and duplicating it in two
// places (one per package) is exactly how they'd drift. Only the TEXT lives
// here; presentation (colors, icons) stays a UI-layer concern in
// RouteToPointsTab.tsx's own (now narrower) STATUS_COPY.
export const MINIMUM_POINTS_STATUS_COPY: Record<MinimumPointsStatus, { headline: string; detail: string }> = {
  reachable: {
    headline: 'A route to 8 points is open',
    detail: "There's a way to the 8-point minimum from here — it still has to come together.",
  },
  currentWaitsFallShort: {
    headline: 'Your current waits fall short',
    detail:
      "Finishing this exact hand won't reach 8 points on any of its current waits. Breaking tenpai and rebuilding toward a different hand could still get you there.",
  },
  unknown: {
    headline: 'No clear route yet',
    detail: "Too early to tell — this hand hasn't shown a credible route to 8 points yet, but it's not ruled out either.",
  },
}

export interface RouteToPointsResult {
  // Every applicable Stage 3 target for this hand, unfiltered —
  // estimateFanTargets(hand, context) verbatim, sorted by value descending.
  candidates: FanTargetEstimate[]
  // The pairwise-COMPATIBLE subset of `candidates` actually counted toward
  // bestCaseTotal: walks `candidates` in value order (greedy), keeping a
  // candidate only if BOTH scoring/exclusions.ts's real mutual-exclusion
  // table AND fan-target-compatibility.ts's route-compatibility table say
  // it can coexist with everything already kept AND with every already
  // locked-in fan. Without this filter, a naive value-sum could recommend
  // e.g. No Honors alongside Dragon Pung — completing one structurally
  // destroys the other, so summing their points would suggest a route no
  // real hand could ever actually score.
  selected: FanTargetEstimate[]
  // Sum of already-locked-in fans' points (computeHandPlan's own
  // lockedInFans — melds-only pre-tenpai, the stricter real-waits
  // intersection at tenpai, per that function's existing logic).
  lockedInPoints: number
  // lockedInPoints + sum(selected fans' points). A CEILING from the 10
  // Stage 3 families ALONE — not a forecast, and not the ground truth about
  // whether ANY route reaches the minimum. Deliberately UNCHANGED by the
  // credibility gate below (docs/rules/decisions.md item #37): this number
  // answers "what's the absolute best this hand could ever show," which is
  // still a legitimate thing to surface (e.g. an aspirational aside), and
  // mixing a stricter admission bar into it would quietly break that
  // meaning for any future caller.
  // NEVER use this to answer "can this hand reach the minimum" — that's
  // what minimumPointsStatus (driven by crediblePointsTotal pre-tenpai) is
  // for. A tenpai hand winning via a fan outside the 10 families can clear
  // MINIMUM_POINTS_TO_WIN for real while this number stays low, in either
  // direction — see crediblePointsTotal below for the other one.
  bestCaseTotal: number
  // The SAME greedy/compatibility walk as `selected`, but the three
  // families found (via validation/src/selfplay/'s calibration harness) to
  // carry ~93% of bestCaseTotal's over-inflation — Seven Pairs (19),
  // Half/Full Flush (22/50), All Simples/No Honors (68/76) — are admitted
  // only within passesCredibilityGate's own distance of their shape, not
  // merely "completionProbability > 0." Each family is gated on its OWN
  // NATIVE metric (shanten steps for Seven Pairs, via sevenPairsShantenFromCounts;
  // RAW physical offending-tile count for Half/Full Flush AND All
  // Simples/No Honors, via rawOffendingTileCount — decisions.md #41, NOT
  // the deduped tilesNeeded.length) — never a shared probability threshold, since FanTargetEstimate's own
  // probabilityBasis field forbids treating 'shanten' and 'heuristic'
  // completionProbability as comparably precise, and a shared threshold
  // would do exactly that. The other 7 families are unchanged (still
  // admitted at completionProbability > 0) — measured (same harness) to
  // still carry the large majority of what stays 'reachable' after this
  // gate, recorded honestly in docs/rules/decisions.md item #37 as NOT
  // addressed this pass, not silently left out.
  credibleSelected: FanTargetEstimate[]
  // lockedInPoints + sum(credibleSelected fans' points). THIS is the number
  // minimumPointsStatus's pre-tenpai fallback actually compares against
  // MINIMUM_POINTS_TO_WIN — see that field's own doc comment.
  crediblePointsTotal: number
  // SPEC §6 names "whether the hand can reach the 8-point minimum" as the
  // single most valuable thing this panel can say — a UI is REQUIRED to
  // render this, not merely permitted to. See MinimumPointsStatus's own
  // comment for what grounds each of the three states.
  minimumPointsStatus: MinimumPointsStatus
  // The hand's own standard-shape shanten — NOT the min-collapsed one on
  // `computeHandPlan.shanten` (that can be won by Seven Pairs/Thirteen
  // Orphans instead, the wrong reference point for "how close is the
  // ORDINARY path"). Originally consumed by item B4' (decisions.md #54)'s
  // relative narration margin; that rule was proven redundant and DELETED
  // by item E2 (decisions.md #57, see `ABSOLUTE_LEDE_DISTANCE_MAX`'s own
  // comment for the proof) — this field is no longer read by
  // `narrationEligible` or anything else, kept only as informational
  // context for a caller (e.g. a UI wanting to show "how close to a normal
  // hand" alongside the Stage 3 panel). Never consulted by
  // `crediblePointsTotal`/`minimumPointsStatus`/`bestCaseTotal`, which keep
  // their existing admission behavior unchanged regardless.
  standardShanten: number
  // The subset of `credibleSelected` within an absolute distance floor
  // (`ABSOLUTE_LEDE_DISTANCE_MAX`, item E2, decisions.md #57) to be named
  // "current route" — `isCurrentRouteCandidate` checks membership here IN
  // ADDITION TO `credibleSelected`, never instead of it. A candidate can be
  // a real, counted, credible route (still in `credibleSelected`, still
  // contributing to `crediblePointsTotal`) while being EXCLUDED from
  // narration — e.g. the only credible candidate on a hand that is itself
  // far from everything, standard included (the candidate simply isn't
  // close enough on its own terms, independent of what else is or isn't
  // available). Deliberately a NARRATION-only filter: nothing above this
  // field changes behavior because of it.
  narrationEligible: readonly FanTargetEstimate[]
}

// Distance thresholds for crediblePointsTotal's per-family admission gate
// (see that field's own doc comment on RouteToPointsResult). Picked by
// measuring against validation/src/selfplay/'s calibration harness across
// 2,000 self-played hands, NOT by looking sensible: (1,1,1) consistently
// showed the best precision — P(hand eventually finishes | 'reachable') —
// across shanten 1-3 among {1,1,1}/{2,2,2}/{3,3,3} swept, and the largest
// correction to the pre-tenpai reachable-rate (93.3% -> 46.6%). Full sweep
// table: docs/rules/decisions.md item #37. Same "pick constants against
// real data, not by feel" discipline as EARLY_GAME_MIN_SHANTEN/
// VIABLE_ROUTE_SHANTEN_MARGIN above.
//
// decisions.md #41 (Part 2, 2026-08-22): item #37's original sweep measured
// both thresholds below against the DEDUPED tilesNeeded.length currency —
// passesCredibilityGate now gates on the RAW physical tile count instead
// (rawOffendingTileCount below), for BOTH family groups. Re-swept against
// the new currency across the same 2,000-hand harness
// (validation/src/selfplay/raw-count-recalibrate.ts): {1,1,1} still won —
// pre-tenpai reachable-rate 47.4% (tighter than the deduped baseline's
// 50.9%) and equal-or-better precision at shanten 1-3 (26.9/25.8/21.8% vs.
// baseline 26.2/25.1/21.5%), beating raw {2,2,2} (51.9% / 26.1/24.4/22.0%)
// and raw {3,3,3} (58.2% / 25.6/23.7/21.5%) on both measures — so the
// NUMBERS below are unchanged; only what they count changed.
const SEVEN_PAIRS_CREDIBLE_SHANTEN_MAX = 1
const FLUSH_CREDIBLE_TILES_NEEDED_MAX = 1
const SIMPLES_HONORS_CREDIBLE_TILES_NEEDED_MAX = 1

// RAW physical offending-tile count for a candidate — deliberately NOT
// candidate.tilesNeeded.length (decisions.md #41, Part 2). tilesNeeded is
// deduped by TYPE (FanTargetEstimate's own documented contract — it names
// distinct tiles to show a player, not a distance count), so a concealed
// PUNG of a single offending type (e.g. three West Winds, or three off-suit
// Dots) dedupes to ONE type and passed this gate exactly as easily as a
// hand with one genuinely-isolated offending tile — even though a pung
// represents 3 physical tiles standing in the way, not 1. Works identically
// for Half/Full Flush (22/50) and All Simples/No Honors (68/76) without
// needing to re-derive either family's own offending predicate here:
// tilesNeeded is ALREADY exactly "every offending type, deduped" (see each
// estimator's own tilesNeeded line in fan-targets.ts), so summing
// concealedCounts back over those same types recovers the raw count.
// Measured (validation/src/selfplay/raw-count-recalibrate.ts, 2,000-hand
// harness): among candidates that pass the deduped {1} gate, the real raw
// count is >1 for 48.0% of All Simples/No Honors candidates and 60.8% of
// Half/Full Flush candidates — the dedup bug is not smaller for flush, it's
// comparable-or-worse proportionally (flush candidates are simply much
// rarer overall: 697 gate-passers vs. 9,696 for simples/honors in the same
// dataset), so both families are fixed together rather than deferring
// flush on an unmeasured "probably fine" assumption.
// Exported for RouteToPointsTab.tsx's own proximity-chip wording (item #2
// Pass A): the SAME raw-count currency used to gate credibility should
// describe "close"/"some way off"/"a long way off" for the SAME two
// heuristic-shed families, rather than the UI re-deriving an offending
// predicate of its own.
export function rawOffendingTileCount(concealedCounts: Readonly<Record<TileTypeId, number>>, tilesNeeded: readonly TileTypeId[]): number {
  return tilesNeeded.reduce((sum, id) => sum + (concealedCounts[id] ?? 0), 0)
}

// Each family's OWN native distance metric, never a shared probability
// number — see crediblePointsTotal's own comment for why a shared threshold
// would repeat the exact mixed-basis mistake this pass exists to fix. Seven
// Pairs recomputes its shanten directly (sevenPairsShantenFromCounts, the
// SAME function estimateSevenPairs itself already calls) rather than
// inverting completionProbability's own formula, which would silently break
// if that formula ever changes; the other two families now use
// rawOffendingTileCount (decisions.md #41) rather than trusting
// tilesNeeded.length's deduped count directly. Families outside the three
// targeted here always pass — the original ">0" bar is unchanged for them.
// Measured (same harness) to still carry the large majority of what stays
// 'reachable' after this gate fires — recorded honestly in
// docs/rules/decisions.md item #37 as NOT addressed this pass, not silently
// left out.
function passesCredibilityGate(candidate: FanTargetEstimate, concealedCounts: Readonly<Record<TileTypeId, number>>, meldCount: number): boolean {
  switch (candidate.fanId) {
    case 19: // Seven Pairs
      return sevenPairsShantenFromCounts(concealedCounts, meldCount) <= SEVEN_PAIRS_CREDIBLE_SHANTEN_MAX
    case 22: // Full Flush
    case 50: // Half Flush
      return rawOffendingTileCount(concealedCounts, candidate.tilesNeeded.tiles) <= FLUSH_CREDIBLE_TILES_NEEDED_MAX
    case 68: // All Simples
    case 76: // No Honors
      return rawOffendingTileCount(concealedCounts, candidate.tilesNeeded.tiles) <= SIMPLES_HONORS_CREDIBLE_TILES_NEEDED_MAX
    default:
      return true
  }
}

// scoring/exclusions.ts's table only ever needs a pair when two fans COULD
// naively co-fire on the same COMPLETE hand (the real detectors' own
// domain) — it has no entry for e.g. [50,76] (Half Flush / No Honors)
// because a complete hand can never satisfy both anyway (detectHalfFlush's
// own `hasHonor` guard makes that structurally impossible), so the real
// detectors just never co-fire and no rule is needed. fan-targets.ts's
// estimators don't have that luxury: on an INCOMPLETE hand, "keep working
// toward Half Flush" and "keep working toward No Honors" are two genuinely
// contradictory FUTURE directions for the SAME current tiles (one wants to
// keep the honor tile present, the other wants it gone), even though no
// COMPLETE hand could ever be both.
//
// Caught TWO instances of this the hard way, on two separate axes: an early
// version of computeRouteToPoints let Half Flush (50) sum with All Simples
// (68) — the honor axis — and a later version let Seven Pairs (19) sum with
// All Pungs (49) — the shape axis (Seven Pairs structurally has no
// pung/kong at all) — both into a false "reaches 8 points" on a hand that
// could never actually score both. Two hand-picked axes were never going to
// be the last ones found by accident, so fan-target-compatibility.ts now
// enumerates and classifies all 45 pairs among the 10 families exhaustively
// (25 compatible, 20 incompatible), each grounded in the real detectors'
// own already-cited guard conditions or win-detection.ts's structural
// definitions — see that module's own header for the full reasoning and
// fan-target-compatibility.test.ts for a constructed hand per compatible
// pair where both real detectors actually fire together.
//
// Shared by BOTH `selected`/`bestCaseTotal` and `credibleSelected`/
// `crediblePointsTotal` — identical greedy/compatibility walk; only the
// `admits` predicate differs, so the two can never drift apart on anything
// but admission.
//
// A zero-probability candidate (this file's own linear shanten/heuristic
// scales bottom out at exactly 0, not just "small") contributes nothing
// real to a BEST case — counting its full raw points anyway would make
// "reaches the minimum" trivially true for nearly any hand with 3+
// compatible families in play, defeating the entire point of the CHANGE 3
// warning (SPEC §6's trap). Excluded from both selections' totals only;
// still present in `candidates` verbatim.
//
// KNOWN GAP, not fixed here (investigated and reported separately,
// 2026-08-08): a fanId already in chosenFanIds via lockedInFans is always
// skipped below, even when the candidate represents a legitimate FURTHER
// unit of the same countable fan (Dragon Pung, fanId 59, is the only such
// fan among the 10) — e.g. one melded dragon pung already locked in plus a
// second dragon at 2 concealed copies produces a real +2-point candidate
// that this loop silently drops. Tracked in OPEN-WORK.md; not folded into
// this pass either.
//
// fan-target-compatibility.ts's table only classifies pairs among the 10
// Stage 3 families and defaults an unknown pair to incompatible (safe
// there, since the completeness test guarantees no pair among the 10 is
// ever actually unknown) — WRONG for a locked-in fan from outside the 10
// (e.g. Concealed Kong), where this module simply has no opinion. Caught
// via hints.test.ts's "a locked-in fan outside the 10 Stage 3 families"
// fixture while wiring this in, before it shipped: the `STAGE3_FAN_IDS`
// guard below is what makes that case fall through to "compatible" instead
// of being silently blocked.
//
// PRECONDITION for that fall-through to stay safe (reviewed 2026-08-08):
// falling through to "compatible" for a locked-in fan outside the 10 relies
// on `areExclusive` alone NOT being sufficient here — exclusions.ts
// deliberately omits structurally-impossible pairs (its whole domain is
// COMPLETE hands; see fan-target-compatibility.ts's own header) — so the
// real safety net is that every one of fan-targets.ts's estimators already
// reads `hand.melds` and refuses to propose a candidate the melds
// structurally rule out. `estimateSimplesAndHonors`'s
// `meldHasHonor`/`meldHasTerminal` check (fan-targets.ts:390-392) is the
// LOAD-BEARING case: a melded pung of terminals or honors can lock in some
// other real fan entirely outside the 10 (e.g. fan 73, Pung of Terminals or
// Honors) that structurally forbids All Simples/No Honors, with no
// `exclusions.ts` entry to catch it — this only stays safe because the
// estimator itself sees those same meld tiles as offending and never emits
// the conflicting candidate in the first place, not because anything in
// this file checked. **If a future estimator is added that inspects only
// `hand.concealedTiles` and ignores `hand.melds`, this precondition breaks
// silently**: the fall-through below would then treat a locked-in
// out-of-domain fan as compatible with a candidate the melds already ruled
// out.
// Pass E, item E1 (decisions.md #57): decayed `value` (points *
// DECAY_BASE**distance) is the right currency for NARRATION/credible
// ranking — "which one do we feature" is exactly the question decay
// answers — but it is the WRONG currency for `bestCaseTotal`, which is
// documented as "the absolute best this hand could ever show," a statement
// about POSSIBILITY, not likelihood. Ranking that walk by decayed value
// made a far, high-point candidate lose to a close, low-point one even for
// the ceiling number — under-reporting exactly the way the rejected
// All-Pungs credibility gate under-reported reachable-rate (decisions.md
// #54), just relocated into `bestCaseTotal` instead of `minimumPointsStatus`.
// `rankBy` makes the two walks diverge DELIBERATELY, in one shared function,
// rather than by two callers happening to pass differently-pre-sorted
// arrays — computeRouteToPoints below passes `c => c.points` for
// `selected`/bestCaseTotal and `c => c.value` for `credibleSelected`.
//
// `completionProbability <= 0` below is the ORIGINAL zero-probability
// exclusion, kept as-is — it was never actually broken by decayed `value`
// (item E1 first assumed it had been, tried replacing it with a distance
// cutoff, and reverted): `completionProbability` is its OWN field,
// unaffected by `value`'s formula change, still computed per-family exactly
// as before (e.g. (WORST_SHANTEN - shanten)/(WORST_SHANTEN + 1)), so it
// still hits exactly 0 at exactly each family's own real worst case — a
// UNIFORM distance cutoff tried in its place could not reproduce that (All
// Pungs/Pure Straight top out at shanten 8, Seven Pairs at 6; a threshold
// generous enough for one wrongly readmitted an already-mathematically-
// impossible candidate from the other). Moving the exclusion into each
// estimator (`return null`/skip-push at exactly zero) was ALSO tried and
// reverted — decisions.md #40 deliberately requires reporting a candidate
// honestly at completionProbability 0 rather than withholding it, precisely
// so a UI can show "0% right now" instead of silence; withholding it from
// `estimateFanTargets`'s own candidates array broke that. The right home
// for this exclusion is here — it governs admission into `selected`/
// `credibleSelected` (ranking/totals), never the candidate's own existence
// (display).
function selectCompatibleRoute(
  candidates: readonly FanTargetEstimate[],
  lockedInFans: readonly FanProgress[],
  admits: (candidate: FanTargetEstimate) => boolean,
  rankBy: (candidate: FanTargetEstimate) => number,
): FanTargetEstimate[] {
  const ranked = [...candidates].sort((a, b) => rankBy(b) - rankBy(a))
  const chosenFanIds: number[] = lockedInFans.map((f) => f.fanId)
  const selected: FanTargetEstimate[] = []
  for (const candidate of ranked) {
    if (candidate.completionProbability <= 0) continue
    if (!admits(candidate)) continue
    if (chosenFanIds.includes(candidate.fanId)) continue
    if (
      chosenFanIds.some(
        (id) => areExclusive(id, candidate.fanId) || (STAGE3_FAN_IDS.includes(id) && !isRouteCompatible(id, candidate.fanId)),
      )
    )
      continue
    selected.push(candidate)
    chosenFanIds.push(candidate.fanId)
  }
  return selected
}

// Item E2 (decisions.md #57): an ABSOLUTE lede floor, independent of the
// hand's own standard-shape progress and of what else is or isn't
// available. SUPERSEDES item B4' (decisions.md #54)'s relative margin
// (`distance - standardSteps <= ROUTE_LEAN_RELATIVE_MARGIN`, deleted here,
// not just disabled) — proven redundant, not merely observed to overlap:
// standardSteps = standardShanten + 1 is never negative (shanten is never
// less than -1, "already complete"), so B4's own firing condition
// (`distance - standardSteps > 3`) algebraically implies `distance > 3`
// whenever it fires — EXACTLY this floor's own condition, with the same
// margin (3) both rules happened to share. There is no distance/
// standardSteps combination where B4' excludes a candidate this floor
// would not also exclude; keeping both would be dead netting behind a live
// net, not two independent protections.
//
// What B4' was for and this floor generalizes: on a hand far from
// EVERYTHING — standard included — B4's relative comparison could still
// pass for a genuinely speculative candidate simply because nothing else
// was closer either (Pure Straight at distance 6 on a hand at standardSteps
// 4, gap 2, well within B4's old margin, decisions.md #57's #2/#3
// fixtures) — the hand hadn't earned a headline, but B4' had no way to say
// so once nothing else was in the running. This floor asks the ABSOLUTE
// question instead: is this candidate close enough to be ANYONE's
// headline, independent of the competition.
//
// N = 3. Verified directly against the three live cases that motivated
// this, not swept: distance 6 (#2), distance 4 (#3), and distance 4 (#10,
// the B4' evidence hand's own All-Simples-displacing case — B4's relative
// margin sat EXACTLY at its own boundary there, 3, not > 3, so it never
// fired; this floor does) all correctly exceed 3 and get excluded. Checked
// against the OPPOSITE case too — every existing 'exact'-precision credible
// fixture already in this suite (Dragon Pung/Wind at distance 1-2, Half
// Flush at distance 1, Seven Pairs at distance 2 on the B4' "good hand"
// fixture) sits comfortably under 3 and is untouched.
//
// NARRATION-only: candidates/selected/credibleSelected/bestCaseTotal/
// crediblePointsTotal/minimumPointsStatus are completely unaffected — this
// filters narrationEligible alone, so recall is unchanged by construction,
// same posture B4' itself always had.
const ABSOLUTE_LEDE_DISTANCE_MAX = 3

export function computeRouteToPoints(hand: Hand, context: WinCircumstanceContext = {}): RouteToPointsResult {
  const handPlan = computeHandPlan(hand, context)
  const lockedInFans = handPlan.lockedInFans
  const lockedInPoints = lockedInFans.reduce((sum, f) => sum + (FAN_REGISTRY[f.fanId]?.points ?? 0) * f.count, 0)

  const candidates = estimateFanTargets(hand, context)

  // bestCaseTotal ranks by RAW POINTS (item E1) — a statement about the
  // absolute ceiling, never discounted by distance.
  const selected = selectCompatibleRoute(candidates, lockedInFans, () => true, (c) => c.points)
  const bestCaseTotal = lockedInPoints + selected.reduce((sum, c) => sum + c.points, 0)

  const concealedCounts = groupConcealedByType(hand.concealedTiles)
  // credibleSelected ranks by decayed `value` (item E1) — "which one do we
  // feature" is a proximity question, not a possibility one.
  const credibleSelected = selectCompatibleRoute(
    candidates,
    lockedInFans,
    (c) => passesCredibilityGate(c, concealedCounts, hand.melds.length),
    (c) => c.value,
  )
  const crediblePointsTotal = lockedInPoints + credibleSelected.reduce((sum, c) => sum + c.points, 0)

  // Exact beats estimate, estimate only speaks when exact is silent.
  // handPlan.bestCaseReachesMinimum is non-null only at tenpai, where it's
  // the real computeWaits-derived answer — checked FIRST and taken as final
  // either way (true -> 'reachable', false -> 'currentWaitsFallShort'),
  // never overridden by the estimate. The family estimate is consulted only
  // pre-tenpai, where there is no exact answer yet, and even then only to
  // raise 'unknown' to 'reachable' — it can never downgrade a tenpai-exact
  // 'true'. crediblePointsTotal, NOT bestCaseTotal, is what gets compared
  // here — see MinimumPointsStatus's own doc comment for why (the earlier
  // version of this branch used bestCaseTotal and was measurably
  // near-constant 'reachable' pre-tenpai as a result).
  const minimumPointsStatus: MinimumPointsStatus =
    handPlan.bestCaseReachesMinimum !== null
      ? handPlan.bestCaseReachesMinimum
        ? 'reachable'
        : 'currentWaitsFallShort'
      : crediblePointsTotal >= MINIMUM_POINTS_TO_WIN
        ? 'reachable'
        : 'unknown'

  const standardShanten = standardShantenFromCounts(concealedCounts, hand.melds.length)
  const narrationEligible = credibleSelected.filter((c) => c.distance <= ABSOLUTE_LEDE_DISTANCE_MAX)

  return {
    candidates,
    selected,
    lockedInPoints,
    bestCaseTotal,
    credibleSelected,
    crediblePointsTotal,
    minimumPointsStatus,
    standardShanten,
    narrationEligible,
  }
}

// Tenpai tie-break: liveCount dominates bestLiveScore in every comparison
// (real MCR totals never come remotely close to this multiplier) — primary
// key is the count of live accepting tiles, secondary is the best real score
// among them, exactly the lexicographic rule decisions.md #39 specifies.
const TENPAI_LIVE_COUNT_WEIGHT = 1_000_000

// Route-aware TIE-BREAK value for rankDiscards' own tied (best-resultingShanten)
// group — SHARED by bots/policy.ts's chooseDiscard AND this file's own
// computeBestMoveHint (SPEC.md §6: "Hint engine and bot AI share the same
// evaluation core"), so a route-aware discard choice can never differ
// between what a bot actually plays and what Best Move recommends. This is
// a TIE-BREAK ONLY — efficiency still decides which discards are IN the
// tied group (rankDiscards' own resultingShanten filter, unchanged); this
// only orders WITHIN it.
//
// docs/rules/decisions.md #39 records the full reasoning (a non-rulebook
// calibration ruling, same class as #37 — mcr_EN.pdf has nothing to say
// about how a coach should order equally-efficient discards). Short form:
//
//   TENPAI (shanten 0): an EXACT answer already exists (computeWaits +
//   scoreHand, every wait, both win methods), so this ranks by the number
//   of LIVE accepting tiles — waits whose resulting hand clears
//   MINIMUM_POINTS_TO_WIN on at least one win method — tie-broken by the
//   best real score among those live tiles. NOT crediblePointsTotal (an
//   estimate that should never outrank an exact answer once one exists —
//   the same precedence minimumPointsStatus itself already applies,
//   decisions.md #37). NOT the worst score across every wait either:
//   scoreHand floors every winning hand at >=8 via Chicken Hand's own
//   zero-fan minimum, so a wait scoring 1-7 is a DEAD wait (can never
//   legally be declared), not a cheap one — a worst-case/average aggregate
//   would rank a hand whose waits score {6,6} (unwinnable on EITHER) above
//   one scoring {4,20} (winnable), exactly backwards. Dead waits are
//   ignored entirely here, never averaged in or floored against.
//
//   PRE-TENPAI (shanten > 0): CHANGED (decisions.md #44, correcting #39's own
//   original criterion) — ranks by `credibleValueTotal`, not
//   `crediblePointsTotal`. #39 shipped `crediblePointsTotal` here on the
//   reasoning that it's "the same gated/calibrated total minimumPointsStatus
//   already trusts" — true, but that total is a set-MEMBERSHIP sum (a
//   family's full points once its completionProbability crosses zero and it
//   clears the credibility gate), not a nearness measure. A discard that
//   damages an ALREADY-credible family's own probability — e.g. breaking a
//   completed pung down to a pair — can leave `crediblePointsTotal` totally
//   UNCHANGED as long as the family's probability stays above zero, so the
//   tie-break literally could not see the damage. Caught live (decisions.md
//   #44): breaking a 3-copy pung to 2 copies dropped All Pungs' own
//   completionProbability 0.22 -> 0.11 while `crediblePointsTotal` read 8
//   both before and after. See `credibleValueTotal`'s own doc comment below
//   for the fix and the measured before/after divergence rate.
//
// GUARD, RE-SPECIFIED decisions.md #46 (the original #39 guard was WRONG —
// see that item's own amendment for the full account, kept there
// deliberately so nobody reinstates the old condition). Returns null (no
// route-aware ordering at all; caller falls back to its existing
// efficiency-only tie-break) whenever the BASELINE candidate's own
// resulting hand has NO current route — `isCurrentRouteCandidate` finds
// nothing in `credibleSelected` — the EXACT SAME predicate routeLeanFeature
// (this file) already uses to decide whether Best Move prints its
// "current route" bullet AT ALL. The rule this enforces: if the coach is
// willing to SAY "your current route is X," the tie-break must also protect
// X's own tiles; if the coach says nothing, staying efficiency-neutral is
// still correct (owner's original instruction, unchanged) — there's no
// named route to protect.
//
// The ORIGINAL guard (`minimumPointsStatus === 'unknown'`) checked a
// DIFFERENT, wrong condition: "does ANY combination of credible routes
// reach 8 points yet," not "is there a specific route worth protecting."
// Those diverge constantly — `crediblePointsTotal` can sit below 8 (hence
// 'unknown') while `credibleSelected` already names a real, single current
// route worth 6+ points on its own (decisions.md #46's own live repro: total
// 7 of 8, `minimumPointsStatus: 'unknown'`, yet All Pungs is unambiguously
// `isCurrentRouteCandidate` at 44%). Worse, 'unknown' is the ORDINARY
// pre-tenpai state, not a rare one (decisions.md #37/#41's own calibration:
// ~53% of pre-tenpai turns) — the old guard disabled route protection almost
// exactly when a mid-hand player most needs it, the opposite of "steering
// toward a route the engine won't vouch for."
//
// "Baseline" means `candidates[0]` as the caller hands it in — rankDiscards
// always sorts by its existing legacyDiscardCompare FIRST, so this checks
// what today's (non-route-aware) pick would itself resolve to. Reachable at
// ANY pre-tenpai shanten (unlike the old 'unknown'-keyed guard, this one is
// NOT restricted to a state that only exists pre-tenpai) — but the TENPAI
// branch above always has `computeWaits`-derived real waits and so always
// finds a genuine live-tile answer of its own; this guard's own check
// (`baseline.credibleSelected`) is only ever consulted from the pre-tenpai
// branch below, so in practice it still never fires on the tenpai path.
// decisions.md #44's own note stands: `minimumPointsStatus` itself is
// UNCHANGED (still the real, calibrated tri-state, items #37/#41) — only
// what this GUARD keys off of changed.
//
// credibleValueTotal (decisions.md #44): sums each credibleSelected
// candidate's own `value` (completionProbability * points — already computed
// per FanTargetEstimate, no new formula invented) instead of its raw
// `points`. Locked-in fans (computeHandPlan.lockedInFans — real melds/waits,
// never a Stage-3 estimate) stay undiscounted at their full point value:
// they're already certain, matching how a 'locked' FanTargetEstimate's own
// `value` already equals its `points` (completionProbability === 1) with no
// special-casing needed. Same membership/gate as `crediblePointsTotal`
// (`credibleSelected`, entirely unchanged) — only the per-candidate
// CONTRIBUTION changes, from "counted fully once qualifying" to "counted by
// how close it actually is right now."
//
// #35 EXEMPTION, load-bearing, do not remove without re-reading decisions.md
// #44's own note: this SUMS `value` across `credibleSelected`, which can mix
// `probabilityBasis: 'shanten'` and `'heuristic'` candidates — exactly what
// decisions.md #35 forbids for a number a USER sees. The exemption holds
// ONLY because this function is never rendered — it exists solely as
// routeAwareTieBreakValues' own internal ordering key, comparing candidates
// within one hand's tied-discard group, never displayed as a number
// anywhere in the UI. Decisions.md #44 item 4 already rejected using this
// same total for `routeLeanFeature`'s user-facing copy for exactly this
// reason. If a future caller ever wants to DISPLAY this number, #35's
// mixed-basis prohibition must be revisited first — this exemption does not
// carry over to a display context.
function credibleValueTotal(result: RouteToPointsResult): number {
  return result.lockedInPoints + result.credibleSelected.reduce((sum, c) => sum + c.value, 0)
}

export function routeAwareTieBreakValues(
  hand: Hand,
  candidates: readonly DiscardEvaluation[],
  context: WinCircumstanceContext,
): Map<TileInstanceId, number> | null {
  if (candidates.length === 0) return null
  const shanten = candidates[0]!.resultingShanten

  // Same-type tiles evaluate identically (tile-efficiency.ts's own doc) —
  // dedupe before the expensive per-candidate route/waits computation below,
  // then broadcast the same value back to every physical tile of that type.
  const representativeTileByType = new Map<TileTypeId, TileInstanceId>()
  for (const c of candidates) {
    const typeId = typeIdOfInstance(c.tile)
    if (!representativeTileByType.has(typeId)) representativeTileByType.set(typeId, c.tile)
  }
  // Nothing to reorder when every tied candidate is the same type (a bare
  // duplicate-copy tie, not a genuine choice) — every value below would come
  // out identical anyway, so skip the computeRouteToPoints/computeWaits cost
  // entirely rather than paying it for a result that can't change anything.
  // This is the common case on most turns (most decisions aren't a genuine
  // multi-type tie at all), so it matters for real per-move cost, not just
  // the pathological case.
  if (representativeTileByType.size <= 1) return null

  function resultHandFor(tile: TileInstanceId): Hand {
    return { concealedTiles: hand.concealedTiles.filter((t) => t !== tile), melds: hand.melds, flowers: hand.flowers }
  }

  const valueByType = new Map<TileTypeId, number>()

  if (shanten === 0) {
    for (const [typeId, tile] of representativeTileByType) {
      const resultHand = resultHandFor(tile)
      const waits = computeWaits(resultHand.concealedTiles, resultHand.melds, context)
      let liveCount = 0
      let bestLiveScore = 0
      for (const w of waits) {
        const best = Math.max(w.discardScore.basicPoints, w.selfDrawScore.basicPoints)
        if (best < MINIMUM_POINTS_TO_WIN) continue // dead wait — ignored, never averaged in or floored against
        liveCount++
        if (best > bestLiveScore) bestLiveScore = best
      }
      valueByType.set(typeId, liveCount * TENPAI_LIVE_COUNT_WEIGHT + bestLiveScore)
    }
  } else {
    const baselineTypeId = typeIdOfInstance(candidates[0]!.tile)
    const baseline = computeRouteToPoints(resultHandFor(representativeTileByType.get(baselineTypeId)!), context)
    if (!baseline.credibleSelected.some((c) => isCurrentRouteCandidate(c, baseline))) return null

    valueByType.set(baselineTypeId, credibleValueTotal(baseline))
    for (const [typeId, tile] of representativeTileByType) {
      if (typeId === baselineTypeId) continue
      valueByType.set(typeId, credibleValueTotal(computeRouteToPoints(resultHandFor(tile), context)))
    }
  }

  const values = new Map<TileInstanceId, number>()
  for (const c of candidates) values.set(c.tile, valueByType.get(typeIdOfInstance(c.tile))!)
  return values
}

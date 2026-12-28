import { rankDiscards } from './bots/policy.js'
import { estimateFanTargets, type FanTargetEstimate } from './fan-targets.js'
import { groupConcealedByType } from './win-detection.js'
import type { Hand } from './hand.js'
import type { Meld } from './meld.js'
import { MINIMUM_POINTS_TO_WIN } from './scoring/derive-context.js'
import { honourValueTileName, pungValueOf, type PungValue } from './honour-value.js'
import { FAN_REGISTRY, pointsForFanMatch } from './scoring/registry.js'
import { resolveFanConflicts } from './scoring/score-hand.js'
import { isDragonTypeId, isWindTypeId, parseSuited } from './scoring/set-helpers.js'
import type { FanMatch } from './scoring/types.js'
import { calculateShantenFromCounts, type ShantenResult } from './shanten.js'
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
  // decisions.md #60: what a pung of this tile would score (honour-value.ts),
  // shown beside the efficiency % so equally efficient tiles of different
  // value don't read as interchangeable. MCR mode only — absent in practice
  // mode, which has no fans.
  pungPoints?: number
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

// KICKOFF-phase10 §1c: "It preserves flexibility" — names the non-Standard
// routes the recommended discard's own route table keeps viable, and, when
// true, that a different discard among today's other best-shanten options
// would have dropped one of them (rankDiscards' whole reason for existing —
// see bots/policy.ts's computeRouteRegret). Purely a shanten/structure fact
// (Section 3, Hand Coach v1): says nothing about whether the named shape is
// a priced ROUTE to points right now — decisions.md #44's own fan-pricing
// gate (`isCurrentRouteCandidate`/`credibleSelected`) is removed along with
// the rest of that ranking apparatus (decisions.md #58); this bullet is
// deliberately readmitted to fire on shanten-margin alone, since "structural
// progress is not progress to a legal 8-point win" is now a caveat to state,
// not a reason to suppress the structural fact itself.
function flexibilityFeature(
  top: DiscardEvaluation,
  atMin: readonly DiscardEvaluation[],
  routeTable: readonly RouteRow[],
): HintFeature | null {
  const viableSpecial = routeTable.filter((r) => r.shape !== 'standard' && r.viable && r.shanten <= top.resultingShanten + VIABLE_ROUTE_SHANTEN_MARGIN)
  if (viableSpecial.length === 0) return null

  const names = viableSpecial.map((r) => SHAPE_LABEL[r.shape]).join(' and ')
  const asides = viableSpecial.map((r) => SPECIAL_SHAPE_ASIDE[r.shape as 'sevenPairs' | 'thirteenOrphans']).join('; ')

  const droppedByAlternative = viableSpecial.filter((r) =>
    atMin.some((alt) => alt.tile !== top.tile && routeShanten(alt, r.shape) > r.shanten),
  )
  const altNote =
    droppedByAlternative.length > 0
      ? ` A different discard here would have set ${droppedByAlternative.length > 1 ? 'them' : SHAPE_LABEL[droppedByAlternative[0]!.shape]} back.`
      : ''

  return { title: `Keeps ${names} alive`, detail: `Structural progress only — not yet a scored route. ${asides}.${altNote}` }
}

// decisions.md #60: when other discards tie with the recommendation on
// efficiency but would be worth MORE as a pung (honour-value.ts — e.g. East
// as seat + prevalent wind, 4 points, vs a guest wind's 1), say so. That is
// exactly the reason rankDiscards now put them behind the recommendation,
// and without it the equal percentages read as "these don't matter".
// `tied` must be the candidates whose display score equals the top's.
function honourValueFeature(top: DiscardEvaluation, tied: readonly DiscardEvaluation[], context: WinCircumstanceContext): HintFeature | null {
  const topType = typeIdOfInstance(top.tile)
  const topValue = pungValueOf(topType, context)
  const kept = new Map<TileTypeId, PungValue>()
  for (const e of tied) {
    const typeId = typeIdOfInstance(e.tile)
    if (typeId === topType || kept.has(typeId)) continue
    const value = pungValueOf(typeId, context)
    if (value.points > topValue.points) kept.set(typeId, value)
  }
  if (kept.size === 0) return null

  const describe = (typeId: TileTypeId, value: PungValue): string =>
    `${honourValueTileName(typeId)} ${value.points} pts (${value.fanIds.map((id) => FAN_REGISTRY[id]!.name).join(' + ')})`
  const keptText = [...kept]
    .sort((a, b) => b[1].points - a[1].points)
    .map(([typeId, value]) => describe(typeId, value))
    .join('; ')
  const topText = topValue.points > 0 ? `${honourValueTileName(topType)} would only score ${topValue.points}.` : `${honourValueTileName(topType)} has no pung value.`
  return {
    title: 'Keeps your higher-value tiles',
    detail: `Other discards are just as efficient but worth more as a pung: ${keptText}. ${topText}`,
  }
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
// `context` (added for the route-aware tie-break, decisions.md #39) is
// OPTIONAL and defaults to `{}` — a caller that omits prevailingWind/
// seatWind still gets a fully correct hint, just without Prevalent/Seat Wind
// (fanId 60/61) counted toward the tie-break's route-awareness (they simply
// never appear as candidates without a wind context — same undefined-safe
// posture estimateWindTargets already has).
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
  const scores = ranked.map((e) => candidateScore(e, regretByTile.get(e.tile) ?? 0))
  const topScore = scores[0]!

  const features: HintFeature[] = [
    isolationFeature(counts, topTypeId),
    honourValueFeature(top, ranked.filter((_, i) => scores[i] === topScore), context),
    flexibilityFeature(top, ranked, routeTable),
  ].filter((f): f is HintFeature => f !== null)
  const confidence = ranked.length <= 1 || topScore <= 0 ? 1 : clamp01((topScore - scores[1]!) / topScore)
  const alternatives: RankedAlternative[] = ranked.slice(1).map((e, i) => ({
    tile: e.tile,
    relativeScore: topScore > 0 ? clamp01(scores[i + 1]! / topScore) : 0,
    pungPoints: pungValueOf(typeIdOfInstance(e.tile), context).points,
  }))

  // Item B7 (decisions.md #55) used to caveat this headline with
  // `computeHandPlan`'s `bestCaseReachesMinimum` when the wait it completes
  // "can't legally win" — REMOVED (decisions.md #58): that answer is itself
  // computed from `computeWaits`' limited context (seat/prevalent wind only —
  // no self-draw, last-tile, replacement-tile, or robbing-a-kong bonuses),
  // so "can't legally win" was a negative eligibility claim from a PARTIAL
  // context, exactly what Hand Coach v1's hard rule forbids stating before an
  // actual win (a fan the context omits, e.g. Last Tile Draw, could make it
  // flatly wrong). Tenpai-completion scoring under full context is Section 4
  // work, not a headline caveat.
  const headline = buildHeadline(top, isolationFeature(counts, topTypeId) !== null)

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
  variant?: FanMatch['variant']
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
  // progress indicator, not a scoring prediction. "Locked in" describes an
  // established feature of the hand, not an unconditional additive score —
  // final settlement is still subject to score-hand.ts's own combination and
  // exclusion rules (Hand Coach v1, decisions.md #58).
  lockedInFans: FanProgress[]
  // [] unless shanten <= 0 — mirrors computeWaits' own "only meaningful at
  // tenpai" behavior exactly (this IS computeWaits' output, not recomputed).
  // Naming which tiles complete the hand is factual; it says nothing about
  // whether completing on one reaches the 8-point minimum or legally wins —
  // see hints.ts's own removed bestCaseReachesMinimum/worstCaseReachesMinimum
  // (decisions.md #58) for why that question moved to Section 4's full-
  // context tenpai-completion scoring instead of a boolean derived here from
  // computeWaits' own partial (seat/prevalent-wind-only) context.
  waits: WaitOption[]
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

  // Raw, unresolved candidates: Three/Four Kongs (17/5) supersede every
  // kong-count fan below them (docs/rules/decisions.md #61) — resolved via
  // the SAME resolveFanConflicts/exclusions.ts table score-hand.ts's real
  // detectors go through, not a second copy of the exclusion decision.
  const kongMatches: FanMatch[] = []
  if (kongCount === 4) kongMatches.push({ fanId: 5, count: 1 }) // Four Kongs
  else if (kongCount === 3) kongMatches.push({ fanId: 17, count: 1 }) // Three Kongs

  if (kongCount === 2 && concealedKongCount === 1 && meldedKongCount === 1) {
    // §3.8.1 p.17 / App.1 p.39: one of each scores six as a single
    // combination. Same fan match and conflict resolver as the scorer.
    kongMatches.push({ fanId: 57, count: 1, variant: 'mixedKongs' })
  } else {
    if (concealedKongCount === 2) kongMatches.push({ fanId: 48, count: 1 })
    else if (concealedKongCount >= 1) kongMatches.push({ fanId: 67, count: concealedKongCount })
    if (meldedKongCount === 2) kongMatches.push({ fanId: 57, count: 1 })
    else if (meldedKongCount >= 1) kongMatches.push({ fanId: 74, count: meldedKongCount })
  }

  result.push(...resolveFanConflicts(kongMatches))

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
      const found = list.find((m) => m.fanId === match.fanId && m.variant === match.variant)
      if (!found) {
        presentInAll = false
        break
      }
      minCount = Math.min(minCount, found.count)
    }
    if (presentInAll) result.push({ fanId: match.fanId, count: minCount, ...(match.variant ? { variant: match.variant } : {}) })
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
    }
  }

  const allFanMatchLists = waits.flatMap((w) => [w.discardScore.fanMatches, w.selfDrawScore.fanMatches])

  return {
    shanten,
    routes,
    primaryRoute,
    lockedInFans: intersectFanMatches(allFanMatchLists),
    waits,
  }
}

// Hand Coach v1 (decisions.md #58): unranked structural opportunities only —
// every cross-family value ranking, credibility gate, and ceiling/credible
// total that used to live on this result (bestCaseTotal, selected,
// credibleSelected, crediblePointsTotal, minimumPointsStatus,
// standardShanten, narrationEligible — Pass E/#37/#41/#54/#57's own history)
// is REMOVED, not renamed: each one either compared incomparable units
// across families, or asserted a claim about reaching the 8-point minimum
// from a partial context, both barred by Hand Coach v1's governing rule.
// `candidates` is the whole surviving surface — each row shows its own fan
// value, current evidence, and missing requirements (RouteToPointsTab.tsx),
// never combined into a total.
export interface RouteToPointsResult {
  // Every applicable Stage 3 target for this hand — estimateFanTargets(hand,
  // context) verbatim, in fan-targets.ts's own neutral (fan-name) order.
  candidates: FanTargetEstimate[]
  // Sum of already-locked-in fans' points (computeHandPlan's own
  // lockedInFans — melds-only pre-tenpai, the stricter real-waits
  // intersection at tenpai, per that function's existing logic). Factual:
  // these fans are already guaranteed by committed melds/waits, not a
  // forecast — see HandPlanResult.lockedInFans' own doc comment for the
  // combination/exclusion-rules caveat that still applies to final scoring.
  lockedInPoints: number
}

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
// Pass A) — a factual "close"/"some way off"/"a long way off" description of
// visible tile counts for the two heuristic-shed families, never a
// credibility/admission gate (Hand Coach v1 removed that use, decisions.md
// #58) — rather than the UI re-deriving an offending predicate of its own.
export function rawOffendingTileCount(concealedCounts: Readonly<Record<TileTypeId, number>>, tilesNeeded: readonly TileTypeId[]): number {
  return tilesNeeded.reduce((sum, id) => sum + (concealedCounts[id] ?? 0), 0)
}

// Hand Coach v1 (decisions.md #58): every family's estimate, unranked and
// ungated, plus the hand's already-locked-in points — no cross-family
// selection, credibility admission, or ceiling/credible total. See
// RouteToPointsResult's own doc comment for what was removed and why.
export function computeRouteToPoints(hand: Hand, context: WinCircumstanceContext = {}): RouteToPointsResult {
  const handPlan = computeHandPlan(hand, context)
  const lockedInPoints = handPlan.lockedInFans.reduce((sum, f) => sum + pointsForFanMatch(f), 0)
  const candidates = estimateFanTargets(hand, context)
  return { candidates, lockedInPoints }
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
//   PRE-TENPAI (shanten > 0): REMOVED (decisions.md #58) — the prior
//   `credibleValueTotal`/`isCurrentRouteCandidate` ranking (decisions.md
//   #39/#44/#46's own history) depended entirely on the cross-family
//   credibility/ranking apparatus deleted from `computeRouteToPoints`. This
//   branch now returns null unconditionally pre-tenpai, so callers fall back
//   to their existing efficiency-only tie-break — the same "stay
//   efficiency-neutral when there's no named route to protect" behavior the
//   old guard already fell back to whenever it declined to fire. Preserves
//   bot behaviour (bots/policy.ts's chooseDiscard) without expanding this
//   into a bot rewrite; a future route-aware pre-tenpai tie-break needs its
//   own non-predictive design, not a revival of the deleted fields.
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
    return null
  }

  const values = new Map<TileInstanceId, number>()
  for (const c of candidates) values.set(c.tile, valueByType.get(typeIdOfInstance(c.tile))!)
  return values
}

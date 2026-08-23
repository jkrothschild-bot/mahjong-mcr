// decisions.md #44, item 2: "Measure the old vs new criterion on the
// existing harness before committing." The pre-tenpai branch of
// routeAwareTieBreakValues (hints.ts) ranked tied candidates by
// crediblePointsTotal — a set-MEMBERSHIP sum (a family's full points once
// its completionProbability clears zero and passes the credibility gate),
// blind to how much a discard damages an already-credible family's own
// nearness (e.g. breaking a completed pung down to a pair leaves the
// family still qualifying, so the sum is unchanged). This script measures,
// on real self-played hands, how often re-specifying the criterion to
// credibleValueTotal (probability-weighted: completionProbability * points
// per candidate, summed) picks a DIFFERENT top tile than the old
// crediblePointsTotal criterion would have, bucketed by shanten — same
// "diverges" measurement shape as tiebreak-measure.ts's own #39 report, but
// comparing the OLD and NEW criteria against each other rather than against
// a no-route-awareness baseline.
//
// Mirrors tiebreak-measure.ts's own structure and tie definition (a
// "genuine tie" needs 2+ DISTINCT tied types, matching what rankDiscards
// itself would even bother reordering) so the numbers are directly
// comparable to that script's own report. Reads the real exported
// computeRouteToPoints/routeAwareTieBreakValues — routeAwareTieBreakValues
// itself IS the new (post-decisions.md #44) criterion already, so "new" is
// measured via the real production function; "old" is reconstructed locally
// from the SAME real computeRouteToPoints call's own `crediblePointsTotal`
// field (never a re-derived approximation of the estimate machinery itself,
// only of the RANKING step built on top of it).
//
// RE-RUN, decisions.md #46: the guard gating this whole measurement
// (`analyzeDecision`'s own `guardFired` check) was ITSELF wrong when the
// first version of this script was written — it mirrored
// `routeAwareTieBreakValues`' then-current `minimumPointsStatus ===
// 'unknown'` condition, which #46 replaced with `isCurrentRouteCandidate`
// finding nothing in `credibleSelected`. The population that reaches the
// OLD-vs-NEW criterion comparison below is now materially different (the
// #46 guard fires far less often — 'unknown' was the ORDINARY pre-tenpai
// state, not a named-route-absent state), so the #44 run's 10.5% divergence
// figure no longer describes what ships. This file's own `guardFired`
// check below was updated to match; the OLD/NEW criterion comparison logic
// itself (crediblePointsTotal vs credibleValueTotal) is UNCHANGED — #46
// only touched the guard, never the ranking criterion #44 fixed.
//
// Deliberately does NOT change what any bot plays — every decision point is
// only OBSERVED via extra, throwaway comparisons; the real chooseMove/
// applyMove call proceeds using whatever routeAwareTieBreakValues already
// does in production (same posture as tiebreak-measure.ts and sample.ts).
//
// NON-INDEPENDENCE (same caveat as decisions.md #37/#39's own figures):
// multiple decision points per hand, correlated within a hand's own
// trajectory — rates below carry no error bar.
//
// Run (from repo root):
//   npm run selfplay:route-damage-tiebreak --workspace=@mahjong-mcr/validation -- <count> <seedStart>
import {
  applyMove,
  BOT_PRESETS,
  chooseMove,
  computeRouteToPoints,
  evaluateDiscards,
  isCurrentRouteCandidate,
  isHonorTypeId,
  isTerminalTypeId,
  ORDERED_STANDARD_TYPE_IDS,
  startHand,
  typeIdOfInstance,
  type DiscardEvaluation,
  type GameState,
  type Hand,
  type Seat,
  type TileInstanceId,
  type TileTypeId,
  type WinCircumstanceContext,
} from '@mahjong-mcr/engine'

const HUMAN_SEAT: Seat = 0

function pendingSeatsNeedingDecision(state: GameState): Seat[] {
  switch (state.phase) {
    case 'awaitingDraw':
    case 'awaitingDiscard':
      return [state.currentSeat]
    case 'awaitingClaims':
    case 'awaitingRobKongClaims': {
      const pendingClaim = state.pendingClaim
      if (!pendingClaim) return []
      return pendingClaim.eligibleSeats.filter((seat) => pendingClaim.declarations[seat] === undefined)
    }
    case 'handEnded':
      return []
  }
}

// Frozen copy of bots/policy.ts's own (unexported) legacyDiscardCompare —
// used here only as the FINAL tie-break within each criterion, exactly
// matching rankDiscards' own fallback so "old" and "new" differ ONLY in
// their primary criterion, never in how remaining ties resolve.
function legacyDiscardCompare(a: DiscardEvaluation, b: DiscardEvaluation): number {
  if (a.ukeire.totalCount !== b.ukeire.totalCount) return b.ukeire.totalCount - a.ukeire.totalCount
  const aType = typeIdOfInstance(a.tile)
  const bType = typeIdOfInstance(b.tile)
  const aFlex = isHonorTypeId(aType) || isTerminalTypeId(aType) ? 0 : 1
  const bFlex = isHonorTypeId(bType) || isTerminalTypeId(bType) ? 0 : 1
  if (aFlex !== bFlex) return aFlex - bFlex
  return ORDERED_STANDARD_TYPE_IDS.indexOf(aType) - ORDERED_STANDARD_TYPE_IDS.indexOf(bType)
}

interface Decision {
  shanten: number
  diverges: boolean // does the OLD criterion's top pick differ from the NEW criterion's?
  guardFired: boolean // decisions.md #46: baseline has no isCurrentRouteCandidate (both criteria stay efficiency-only)
}

function analyzeDecision(hand: Hand, context: WinCircumstanceContext): Decision | null {
  const evaluations = evaluateDiscards(hand)
  const minShanten = Math.min(...evaluations.map((e) => e.resultingShanten))
  // decisions.md #44's fix is scoped to the PRE-TENPAI branch only —
  // routeAwareTieBreakValues' tenpai branch (shanten === 0) uses a
  // completely different criterion (live accepting tiles, then best real
  // score — never crediblePointsTotal at all) that this fix doesn't touch.
  // Comparing old-vs-new there would silently measure the wrong branch.
  if (minShanten <= 0) return null
  const atMin = evaluations.filter((e) => e.resultingShanten === minShanten)
  const legacyBaseline = [...atMin].sort(legacyDiscardCompare)
  const distinctTypes = new Set(legacyBaseline.map((e) => typeIdOfInstance(e.tile)))
  if (distinctTypes.size < 2) return null // no genuine tie to break

  const representativeTileByType = new Map<TileTypeId, TileInstanceId>()
  for (const e of legacyBaseline) {
    const typeId = typeIdOfInstance(e.tile)
    if (!representativeTileByType.has(typeId)) representativeTileByType.set(typeId, e.tile)
  }
  if (representativeTileByType.size <= 1) return null

  function resultHandFor(tile: TileInstanceId): Hand {
    return { concealedTiles: hand.concealedTiles.filter((t) => t !== tile), melds: hand.melds, flowers: hand.flowers }
  }

  const baselineTypeId = typeIdOfInstance(legacyBaseline[0]!.tile)
  const baseline = computeRouteToPoints(resultHandFor(representativeTileByType.get(baselineTypeId)!), context)
  // decisions.md #46: matches routeAwareTieBreakValues' own re-specified
  // guard exactly — no NAMED current route (isCurrentRouteCandidate finds
  // nothing), not "no combination of routes reaches 8 yet."
  if (!baseline.credibleSelected.some((c) => isCurrentRouteCandidate(c, baseline))) {
    return { shanten: minShanten, diverges: false, guardFired: true }
  }

  const oldValueByType = new Map<TileTypeId, number>()
  const newValueByType = new Map<TileTypeId, number>()
  for (const [typeId, tile] of representativeTileByType) {
    const rtp = computeRouteToPoints(resultHandFor(tile), context)
    oldValueByType.set(typeId, rtp.crediblePointsTotal)
    newValueByType.set(typeId, rtp.lockedInPoints + rtp.credibleSelected.reduce((sum, c) => sum + c.value, 0))
  }

  function topPick(valueByType: Map<TileTypeId, number>): TileTypeId {
    const sorted = [...legacyBaseline].sort((a, b) => {
      const diff = valueByType.get(typeIdOfInstance(b.tile))! - valueByType.get(typeIdOfInstance(a.tile))!
      if (diff !== 0) return diff
      return legacyDiscardCompare(a, b)
    })
    return typeIdOfInstance(sorted[0]!.tile)
  }

  return { shanten: minShanten, diverges: topPick(oldValueByType) !== topPick(newValueByType), guardFired: false }
}

function playOneHand(seed: number): Decision[] {
  let state = startHand({ seed, handNumber: 1, prevailingWind: 'east', dealerSeat: 0 })
  const decisions: Decision[] = []

  let actions = 0
  const cap = 2000
  while (state.phase !== 'handEnded') {
    if (actions++ > cap) break
    const seat = pendingSeatsNeedingDecision(state)[0]
    if (seat === undefined) break

    if (seat === HUMAN_SEAT && state.phase === 'awaitingDiscard') {
      const hand = state.players[HUMAN_SEAT].hand
      const context: WinCircumstanceContext = { prevailingWind: state.prevailingWind, seatWind: state.players[HUMAN_SEAT].seatWind }
      const decision = analyzeDecision(hand, context)
      if (decision) decisions.push(decision)
    }

    const move = chooseMove(state, seat, BOT_PRESETS.balanced)
    state = applyMove(state, seat, move)
  }

  return decisions
}

function main(): void {
  const args = process.argv.slice(2)
  const count = Number(args[0] ?? 200)
  const seedStart = Number(args[1] ?? 300000)

  const t0 = process.hrtime.bigint()
  const all: Decision[] = []
  let handsPlayed = 0
  let handsErrored = 0

  for (let seed = seedStart; seed < seedStart + count; seed++) {
    try {
      all.push(...playOneHand(seed))
      handsPlayed++
    } catch (e) {
      handsErrored++
      // eslint-disable-next-line no-console
      console.log(`seed ${seed} errored: ${(e as Error).message}`)
    }
  }

  const t1 = process.hrtime.bigint()
  // eslint-disable-next-line no-console
  console.log(`hands=${handsPlayed} errored=${handsErrored} elapsedMs=${(Number(t1 - t0) / 1e6).toFixed(0)}`)
  // eslint-disable-next-line no-console
  console.log(`total seat0 discard decisions with a genuine tie (2+ distinct tied types): ${all.length}`)
  // eslint-disable-next-line no-console
  console.log('\nNON-INDEPENDENCE: rates below carry no error bar (same posture as decisions.md #37/#39).')

  const guardFired = all.filter((d) => d.guardFired)
  const scored = all.filter((d) => !d.guardFired)
  const diverging = scored.filter((d) => d.diverges)
  // eslint-disable-next-line no-console
  console.log(`\nguard fired (no named current route): ${guardFired.length}/${all.length} (${((100 * guardFired.length) / all.length).toFixed(1)}%)`)
  // eslint-disable-next-line no-console
  console.log(
    `NEW (credibleValueTotal) picks a different top tile than OLD (crediblePointsTotal), among decisions where ranking actually applied: ` +
      `${diverging.length}/${scored.length} (${scored.length ? ((100 * diverging.length) / scored.length).toFixed(1) : '0.0'}%)`,
  )

  // eslint-disable-next-line no-console
  console.log('\nby shanten:')
  // eslint-disable-next-line no-console
  console.log('shanten | n     | guard-fired | diverge-rate (of scored)')
  const shantenKeys = [...new Set(all.map((d) => d.shanten))].sort((a, b) => a - b)
  for (const k of shantenKeys) {
    const atK = all.filter((d) => d.shanten === k)
    const guardK = atK.filter((d) => d.guardFired)
    const scoredK = atK.filter((d) => !d.guardFired)
    const divK = scoredK.filter((d) => d.diverges)
    // eslint-disable-next-line no-console
    console.log(
      `${String(k).padStart(7)} | ${String(atK.length).padStart(5)} | ${((100 * guardK.length) / atK.length).toFixed(1).padStart(10)}% | ${scoredK.length ? ((100 * divK.length) / scoredK.length).toFixed(1) : '0.0'}%`,
    )
  }
}

main()

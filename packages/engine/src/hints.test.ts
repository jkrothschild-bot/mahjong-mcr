import { describe, expect, it } from 'vitest'
import { chooseDiscard, rankDiscards } from './bots/policy.js'
import { computeBestMoveHint, computeHandPlan, computeRouteToPoints, deriveOneLinerReason, isCurrentRouteCandidate, MINIMUM_POINTS_STATUS_COPY } from './hints.js'
import { emptyHand, type Hand } from './hand.js'
import type { Meld } from './meld.js'
import { mulberry32 } from './rng.js'
import { evaluateDiscards } from './tile-efficiency.js'
import { TILE_TYPE_BY_ID, typeIdOfInstance, type TileInstanceId, type TileTypeId } from './tiles.js'
import { ORDERED_STANDARD_TYPE_IDS } from './win-detection.js'
import type { WinCircumstanceContext } from './waits.js'

function idsFor(typeId: TileTypeId, count: number): TileInstanceId[] {
  const ids: TileInstanceId[] = []
  for (let i = 0; i < TILE_TYPE_BY_ID.length && ids.length < count; i++) {
    if (typeIdOfInstance(i) === typeId) ids.push(i)
  }
  if (ids.length < count) throw new Error(`Not enough tiles of type ${typeId} (wanted ${count})`)
  return ids
}

function handWith(concealedTiles: TileInstanceId[]): Hand {
  return { ...emptyHand(), concealedTiles }
}

// Same "one obviously-correct discard" shape as tile-efficiency.test.ts:
// tenpai-13 (waiting on C2/C5) plus one isolated North Wind that doesn't
// interact with anything else.
function tenpaiPlusIsolated(): TileInstanceId[] {
  return [
    ...idsFor('C3', 1),
    ...idsFor('C4', 1),
    ...idsFor('D4', 1),
    ...idsFor('D5', 1),
    ...idsFor('D6', 1),
    ...idsFor('B7', 1),
    ...idsFor('B8', 1),
    ...idsFor('B9', 1),
    ...idsFor('DW', 3),
    ...idsFor('C9', 2),
    ...idsFor('WN', 1),
  ]
}

describe('computeBestMoveHint', () => {
  it('recommends the same discard bots/policy.ts\'s chooseDiscard would pick, for several different hands', () => {
    const hands: Hand[] = [
      handWith(tenpaiPlusIsolated()),
      handWith([...idsFor('C9', 2), ...idsFor('C3', 1), ...idsFor('C4', 1), ...idsFor('C5', 1), ...idsFor('B1', 1), ...idsFor('B2', 1), ...idsFor('B3', 1), ...idsFor('D2', 1), ...idsFor('D3', 1), ...idsFor('WE', 1), ...idsFor('WS', 1), ...idsFor('WW', 1), ...idsFor('DR', 2)]),
    ]
    for (const hand of hands) {
      const hint = computeBestMoveHint(hand)
      expect(hint).not.toBeNull()
      expect(hint!.recommendedDiscard).toBe(chooseDiscard(hand))
    }
  })

  it('completing tenpai gives a headline that says so, via deriveOneLinerReason\'s text fallback', () => {
    const hint = computeBestMoveHint(handWith(tenpaiPlusIsolated()))!
    expect(hint.headline).toMatch(/wait/i)
    expect(deriveOneLinerReason(hint)).toMatch(/wait/i)
  })

  // KICKOFF-phase10-strategy-coach.md's own live hand, verbatim: a 2C
  // triplet, a 5B pair, eight isolated tiles (1C 2C2C2C 6C 9C 4D 3B 5B5B 8B
  // WE WS WN). This is the hand the whole phase was built around: the
  // pre-Stage-1 greedy ranking recommends discarding a 2C — arithmetically
  // defensible (27 outs, the most of any candidate) but strategically
  // premature, since it commits the hand harder to Seven Pairs (the
  // triplet's third copy becomes genuinely dead weight there,
  // decisions.md #5) at the cost of Standard's own shanten (6 after
  // discarding 2C, vs 5 if an isolated tile is discarded instead).
  //
  // Stage 1 (2026-08-03) added a regret-aware ranking that preferred an
  // isolated discard here instead. That ranking was reverted on
  // 2026-08-06 (decisions.md #18: three same-direction self-play runs,
  // none individually significant but never once favoring it) — greedy
  // (raw ukeire) recommended a 2C copy from that point through decisions.md
  // #44.
  //
  // CORRECTED, decisions.md #46: a THIRD, independently-found instance of
  // the exact route-damage-blind tie-break #44/#46 fixed elsewhere. The 2C
  // triplet is this hand's ONLY contributor to `credibleSelected` (All
  // Pungs, fanId 49) — discarding a copy of it measurably damages that
  // route's own `value` (2.000 -> 1.333, the identical mechanism as #44's
  // live repro), but this hand's `crediblePointsTotal` (6) never reaches 8
  // either way, so the OLD `minimumPointsStatus`-keyed guard (decisions.md
  // #39, wrong per #46) let the damage straight through regardless. The
  // #46-corrected guard (`isCurrentRouteCandidate`) now protects it: the
  // recommendation moves to 1C, a genuinely isolated single that costs the
  // route nothing. What Stage 1 kept — the route TABLE still showing Seven
  // Pairs and Standard's real shanten numbers regardless of which tile is
  // recommended — is unaffected by any of this and still shown below.
  function kickoffLiveHand(): TileInstanceId[] {
    return [
      ...idsFor('C1', 1), ...idsFor('C2', 3), ...idsFor('C6', 1), ...idsFor('C9', 1),
      ...idsFor('D4', 1),
      ...idsFor('B3', 1), ...idsFor('B5', 2), ...idsFor('B8', 1),
      ...idsFor('WE', 1), ...idsFor('WS', 1), ...idsFor('WN', 1),
    ]
  }

  // RETARGETED, item E3 (decisions.md #57): this fixture originally pinned
  // "discard 1C, not a 2C copy, to protect the named All Pungs route." Item
  // E2's absolute lede floor (distance <= 3) now excludes BOTH All Pungs and
  // Pure Straight from narration on this hand — standardShanten is 5, and
  // both credible candidates sit at distance 6, well past the floor — so
  // there is no "current route" here at all anymore, narrated or protected.
  // routeAwareTieBreakValues (bots/policy.ts) correctly falls back to plain
  // efficiency once nothing passes isCurrentRouteCandidate, and plain
  // efficiency has always preferred discarding a SURPLUS 2C over the
  // genuinely isolated 1C here — tile-efficiency.ts's own ukeire count,
  // untouched by Pass E. The discard choice is therefore not a regression
  // to re-litigate; what's worth pinning is that nothing is being named or
  // protected on this hand anymore, correctly.
  it('recommends the efficiency-preferred 2C once nothing clears the absolute lede floor', () => {
    const hand = handWith(kickoffLiveHand())
    const hint = computeBestMoveHint(hand)!
    expect(typeIdOfInstance(hint.recommendedDiscard)).toBe('C2')

    const standardRow = hint.routeTable.find((r) => r.shape === 'standard')!
    const sevenPairsRow = hint.routeTable.find((r) => r.shape === 'sevenPairs')!
    // These are the RECOMMENDED discard's (2C's) own per-shape numbers.
    // `viable` is judged against the best ANY candidate discard could
    // achieve for that shape, not the recommended one alone — the
    // display-side flexibility signal Stage 1 kept.
    expect(standardRow.shanten).toBe(6)
    expect(standardRow.viable).toBe(true)
    expect(sevenPairsRow.shanten).toBe(4)
    expect(sevenPairsRow.viable).toBe(true)

    // No current route at all — both credible candidates (28, 49) sit at
    // distance 6 on a hand at standardShanten 5, past ABSOLUTE_LEDE_DISTANCE_MAX.
    const rtp = computeRouteToPoints(hand)
    expect(rtp.credibleSelected.some((c) => isCurrentRouteCandidate(c, rtp))).toBe(false)
    expect(hint.features.some((f) => f.title.includes('current route'))).toBe(false)
  })

  it('uses only standard-hand completion when producing a Practice hint', () => {
    const hand = handWith(kickoffLiveHand())
    const hint = computeBestMoveHint(hand, {}, 'practice')!
    expect(hint.routeTable.map((route) => route.shape)).toEqual(['standard'])
    expect(hint.headline).toMatch(/four groups and a pair/i)
    expect(hint.features.map((feature) => `${feature.title} ${feature.detail}`).join(' ')).not.toMatch(/8 points|fan|Seven Pairs|Thirteen Orphans/i)
    expect(hint.recommendedDiscard).toBe(chooseDiscard(hand, {}, 'practice'))
  })

  // CORRECTED, decisions.md #44: this test originally asserted flexibilityFeature
  // still claimed "Keeps Seven Pairs alive" here (the old shapeNote's
  // job) — but Seven Pairs sits at shanten 4 on this hand, nowhere near
  // SEVEN_PAIRS_CREDIBLE_SHANTEN_MAX (1), so it never clears
  // computeRouteToPoints' own credibility gate and was never a priced route
  // — the SAME ungrounded-claim defect #42/#43 fixed for routeLeanFeature,
  // found one bullet down. The route TABLE's own shanten numbers are
  // unaffected (still shown, per the fixture's own doc comment above) —
  // only the PROSE claim is now gated on isCurrentRouteCandidate.
  it('shows Seven Pairs\' real shanten in the route table, but no longer claims to keep it alive since it is not a credible route', () => {
    const hint = computeBestMoveHint(handWith(kickoffLiveHand()))!
    const sevenPairsRow = hint.routeTable.find((r) => r.shape === 'sevenPairs')!
    expect(sevenPairsRow.shanten).toBe(4)
    expect(sevenPairsRow.viable).toBe(true) // group-wide table signal, unchanged

    expect(computeRouteToPoints(handWith(kickoffLiveHand())).credibleSelected.some((c) => c.fanId === 19)).toBe(false)
    expect(hint.features.some((f) => `${f.title} ${f.detail}`.match(/Seven Pairs/))).toBe(false)
  })

  // A pair-heavy hand at 2-shanten. Was originally Stage 1's own §1e
  // fixture 2, proving the (since-reverted, decisions.md #18) regret-aware
  // ranking's "late game" branch collapsed to plain greedy near tenpai.
  // rankDiscards is unconditionally greedy now (no early/late distinction
  // left at all), so this is really just a general greedy-ranking check —
  // kept as a fixture since it's still a real, useful case (four real
  // pairs already formed; six singles left to trim).
  it('a pair-heavy 2-shanten hand: most ukeire, then honor/terminal-first, then fixed type order', () => {
    const hand = handWith([
      ...idsFor('C1', 2), ...idsFor('C4', 2), ...idsFor('C7', 2), ...idsFor('D1', 2),
      ...idsFor('D4', 1), ...idsFor('D7', 1), ...idsFor('B1', 1), ...idsFor('B4', 1), ...idsFor('B7', 1), ...idsFor('B2', 1),
    ])
    const evaluations = evaluateDiscards(hand)
    const minShanten = Math.min(...evaluations.map((e) => e.resultingShanten))
    expect(minShanten).toBe(2) // confirms this hand actually exercises the "late" (< 3) branch

    const hint = computeBestMoveHint(hand)!
    // B1 is the unique terminal among the tied-ukeire candidates — the exact
    // tile legacyDiscardCompare's honor/terminal-first rule would pick.
    expect(typeIdOfInstance(hint.recommendedDiscard)).toBe('B1')
    expect(hint.recommendedDiscard).toBe(chooseDiscard(hand))
  })

  // RETARGETED, item E4 (decisions.md #57): deliberately, not by accident.
  // routeAwareTieBreakValues (bots/policy.ts) shares isCurrentRouteCandidate
  // with narration — audited every call site rather than assumed there were
  // only the usual two, and found a third (flexibilityFeature's own "Keeps
  // X alive" check) alongside RouteToPointsTab's label and this tie-break.
  // Considered splitting the predicate (isNarratableRoute, with item E2's
  // absolute floor; isProtectableRoute, without it, for the tie-break
  // alone) so the tie-break could keep protecting a real-but-too-speculative
  // route even while the coach declines to name it. Rejected: a coach whose
  // ACTIONS and whose WORDS disagree teaches the wrong lesson even when
  // each half is individually defensible — a player who notices certain
  // tiles get protected turn after turn with no bullet ever explaining why
  // has no way to learn from it, and protecting a distance-4+ shape at the
  // cost of efficiency is generally bad play to begin with, not a hidden
  // virtue the floor was accidentally suppressing. One predicate, one floor,
  // for both sides.
  //
  // On THIS hand, nothing clears the floor (Seven Pairs sits at shanten 3
  // either way, well past ABSOLUTE_LEDE_DISTANCE_MAX, and was never credible
  // in the first place), so routeAwareTieBreakValues correctly returns null
  // and the discard falls back to the SAME plain-efficiency tie-break that
  // existed before route-awareness was added at all (decisions.md #39) —
  // D3, not B8. Not a regression to re-litigate; the fixture now
  // demonstrates the floor keeping protection and narration in sync, not a
  // discard that costs a pair.
  it('falls back to plain efficiency once nothing clears the absolute floor, in sync with the (correctly silent) narration', () => {
    const hand = handWith([
      ...idsFor('B2', 2), ...idsFor('B5', 2), ...idsFor('B6', 2), ...idsFor('B7', 1), ...idsFor('B8', 1),
      ...idsFor('C7', 1), ...idsFor('C8', 1), ...idsFor('C9', 1),
      ...idsFor('D2', 1), ...idsFor('D3', 2),
    ])
    const hint = computeBestMoveHint(hand)!
    expect(typeIdOfInstance(hint.recommendedDiscard)).toBe('D3')

    const sevenPairsRow = hint.routeTable.find((r) => r.shape === 'sevenPairs')!
    expect(sevenPairsRow.shanten).toBe(3) // D3's OWN number
    expect(sevenPairsRow.viable).toBe(true) // group-wide flag — table display is unaffected

    const rtp = computeRouteToPoints(hand)
    expect(rtp.credibleSelected.some((c) => c.fanId === 19)).toBe(false)
    expect(rtp.credibleSelected.some((c) => isCurrentRouteCandidate(c, rtp))).toBe(false) // no current route at all
    // ...and the prose must not appeal to it.
    expect(hint.features.some((f) => /Seven Pairs/.test(`${f.title} ${f.detail}`))).toBe(false)
  })

  it('does not mention a special shape when no non-Standard route is viable', () => {
    // tenpaiPlusIsolated is a plain standard-shape hand with no real pair
    // structure — Seven Pairs/Thirteen Orphans should sit far outside the
    // viable margin, so no route-flexibility feature should appear.
    const hint = computeBestMoveHint(handWith(tenpaiPlusIsolated()))!
    expect(hint.features.some((f) => /Seven Pairs|Thirteen Orphans/.test(`${f.title} ${f.detail}`))).toBe(false)
  })

  // Live playtesting defect, decisions.md #42: the deleted shapeLeanFeature
  // counted "types with 2+ actual copies" against "types with ANY same-suit
  // tile 1-2 ranks away" (and only checked forward, delta 1..2) — not
  // comparable units. On this exact live hand (5m5m 8m9m 6p6p 1s4s6s8s9s +
  // an exposed pung of 3 Bamboo), four scattered singletons (8m connects to
  // 9m; 4s/6s/8s each connect forward to their own neighbour) outscored two
  // real completed pairs (5m5m, 6p6p), producing "leans towards chows" while
  // the 8-point route tab — computeRouteToPoints on the SAME hand — named
  // All Pungs as the current route. routeLeanFeature reads that exact
  // credibleSelected[0] instead of a re-derived shape count, so the two can
  // no longer disagree.
  // RETARGETED, item E3 (decisions.md #57): the original tiles (5m5m 8m9m
  // 6p6p 1s4s6s8s9s) "looked chow" only to the OLD, deleted shapeLeanFeature
  // heuristic — but 8m-9m and 4s/6s/8s/9s are ALSO, for real, two of Pure
  // Straight's own three target ranks each (7-8-9 in Characters; 4-5-6 and
  // 7-8-9 in Bamboo), so once Pure Straight existed as a real Stage 3
  // family (Pass C) this fixture's "illusion" became a genuine, if weak,
  // credible candidate — no longer demonstrating "looks chow, isn't a real
  // route" at all. Redesigned to keep the SAME illusion (adjacent same-suit
  // tiles suggesting a run) while never letting any single target chow
  // (ranks 1-3, 4-6, or 7-9 of one suit) collect more than ONE matching
  // rank: C3-C4 straddles the 1-2-3/4-5-6 boundary (one hit each side, never
  // two in one window); D7 sits just past D6's own triplet, same boundary
  // trick in Dots. Genuinely All-Pungs-routed underneath: the meld plus a
  // concealed D6 triplet are complete sets, B1/C9 are real pairs-toward-pung.
  function chowLookingButPungRoutedHand(): TileInstanceId[] {
    return [
      ...idsFor('C3', 1), ...idsFor('C4', 1), ...idsFor('C9', 2),
      ...idsFor('D6', 3), ...idsFor('D7', 1),
      ...idsFor('B1', 2), ...idsFor('B9', 1),
    ]
  }

  it('grounds the route-lean bullet in credibleSelected, not a raw shape count', () => {
    const meldedPung: Meld = { id: '0-0', kind: 'pung', exposure: 'exposed', tiles: idsFor('B3', 3), ownerSeat: 0 }
    const hand: Hand = { ...emptyHand(), concealedTiles: chowLookingButPungRoutedHand(), melds: [meldedPung] }

    // Sanity: this hand really is the live "8-point tab says All Pungs"
    // case — via isCurrentRouteCandidate, not raw credibleSelected[0]: No
    // Honors (76) is trivially LOCKED here (zero honor tiles anywhere) and
    // outranks All Pungs on raw value, but isCurrentRouteCandidate
    // correctly skips a locked candidate (decisions.md #43) and lands on
    // All Pungs, the real in-progress route.
    const rtp = computeRouteToPoints(hand)
    const currentRoute = rtp.credibleSelected.find((c) => isCurrentRouteCandidate(c, rtp))
    expect(currentRoute?.fanId).toBe(49)

    const hint = computeBestMoveHint(hand)!
    const routeFeature = hint.features.find((f) => f.title.includes('All Pungs'))
    expect(routeFeature).toBeDefined()
    expect(`${routeFeature!.title} ${routeFeature!.detail}`).not.toMatch(/chow/i)
  })

  // decisions.md #43's copy addition, REWRITTEN #45: the named fan's own
  // points (6, All Pungs) clear the 8-point minimum only 2.5% of the time
  // on their own (#43's own measurement) — the bullet must also carry the
  // hand's real running total (crediblePointsTotal: 0 lockedInPoints + 6
  // All Pungs + 1 No Honors, locked) so a beginner reading "6 points"
  // doesn't mistake the named fan alone for the whole case. Total (7) sits
  // BELOW the 8-point minimum here, so this also pins the "takes your
  // credible total to N of 8" branch, not the "clears the minimum" one.
  it('names the credible running total alongside the fan\'s own points', () => {
    const meldedPung: Meld = { id: '0-0', kind: 'pung', exposure: 'exposed', tiles: idsFor('B3', 3), ownerSeat: 0 }
    const hand: Hand = { ...emptyHand(), concealedTiles: chowLookingButPungRoutedHand(), melds: [meldedPung] }
    expect(computeRouteToPoints(hand).crediblePointsTotal).toBe(7)

    const hint = computeBestMoveHint(hand)!
    const routeFeature = hint.features.find((f) => f.title.includes('All Pungs'))!
    // decisions.md #52 (item B5): distance is real shanten + 1, read
    // directly from allPungsShantenFromCounts — 3 here (the meld plus a
    // concealed D6 triplet are 2 complete sets; B1/C9 are 2 more
    // pairs-toward-pung; reserving one as head leaves shanten 2), consistent
    // with the 67% completionProbability: clamp01((8-2)/9) ≈ 0.667.
    expect(routeFeature.detail).toBe(
      "6 points if it comes together — 3 tiles away from completing it. That takes your credible total to 7 of 8 — it's about 67% there.",
    )
  })

  // Correction, decisions.md #43: the first version of this fix read
  // `credibleSelected[0]` raw. RouteToPointsTab.tsx's own `routeRole` never
  // labels a LOCKED candidate "Current route" (it gets "Locked into this
  // shape" instead, even while also sitting in credibleSelected) — so a
  // locked, low-value family topping the sort could still win Best Move's
  // bullet, reintroducing the exact tab-disagreement #42 existed to close.
  // This hand makes Half Flush genuinely LOCKED (all-Bamboo + one Red
  // Dragon single — tilesNeeded is already empty), proving
  // isCurrentRouteCandidate must actively skip a locked entry, not just
  // happen to land on a non-locked one already at index 0.
  //
  // RETARGETED, item E3 (decisions.md #57): this hand is B1-B9, a complete
  // Pure Straight — ALSO genuinely locked, and worth more (16pts) than Half
  // Flush (6pts), so it's `credibleSelected[0]` now, not Half Flush. Doesn't
  // change what's being proven (the locked-skip rule still has to skip PAST
  // however many locked entries sort ahead of it, one or two), so this
  // updates which locked fanId is checked, not the mechanism.
  it('skips a locked candidate to name the first non-locked current route (decisions.md #43)', () => {
    const hand = handWith([
      ...idsFor('B1', 1), ...idsFor('B2', 1), ...idsFor('B3', 1), ...idsFor('B4', 1), ...idsFor('B5', 1),
      ...idsFor('B6', 1), ...idsFor('B7', 1), ...idsFor('B8', 1), ...idsFor('B9', 1),
      ...idsFor('DR', 1),
    ])
    const routeToPoints = computeRouteToPoints(hand)
    expect(routeToPoints.credibleSelected[0]?.fanId).toBe(28) // Pure Straight — locked, sorts first
    expect(routeToPoints.credibleSelected[0]?.status).toBe('locked')

    const hint = computeBestMoveHint(hand)!
    const routeFeature = hint.features.find((f) => f.title.includes('current route'))
    expect(routeFeature).toBeDefined()
    expect(routeFeature!.title).toBe('Your hand already leans toward Dragon Pung, your current route')
    expect(`${routeFeature!.title} ${routeFeature!.detail}`).not.toMatch(/Half Flush|Pure Straight/)
  })

  // A hand whose ONLY credible candidate is locked (a genuinely honor-free
  // scattered hand trivially locks No Honors at 1 point, per fan-targets.ts,
  // with nothing else surviving the credibility gate) — no non-locked
  // candidate exists at all, so the route-lean bullet must stay silent
  // rather than fall back to naming the locked one.
  it('shows no route-lean bullet when the only credible candidate is locked', () => {
    const hand = handWith([
      ...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1),
      ...idsFor('D2', 1), ...idsFor('D5', 1), ...idsFor('D8', 1),
      ...idsFor('B3', 1), ...idsFor('B6', 1), ...idsFor('B9', 1),
    ])
    const routeToPoints = computeRouteToPoints(hand)
    expect(routeToPoints.credibleSelected).toHaveLength(1)
    expect(routeToPoints.credibleSelected[0]?.fanId).toBe(76) // No Honors — locked
    expect(routeToPoints.credibleSelected[0]?.status).toBe('locked')

    const hint = computeBestMoveHint(hand)!
    expect(hint.features.some((f) => f.title.includes('current route'))).toBe(false)
  })

  it('shows no route-lean bullet when nothing has cleared the credibility gate yet (decisions.md #42: silence beats a wrong claim)', () => {
    // Two isolated winds (no wind context supplied, so Prevalent/Seat Wind
    // never become candidates either) push both No Honors and All Simples'
    // raw offending-tile count to 2, past their {1} gate — and every other
    // family sits at completionProbability 0 or has no concealed dragon tile
    // to anchor on. Nothing survives into credibleSelected.
    const hand = handWith([
      ...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1),
      ...idsFor('D2', 1), ...idsFor('D5', 1), ...idsFor('D8', 1),
      ...idsFor('B3', 1), ...idsFor('B6', 1),
      ...idsFor('WE', 1), ...idsFor('WS', 1),
    ])
    expect(computeRouteToPoints(hand).credibleSelected).toEqual([])

    const hint = computeBestMoveHint(hand)!
    expect(hint.features.some((f) => /leans toward|locked in/.test(f.title))).toBe(false)
  })

  // Live playtesting defect, decisions.md #44 — a SECOND round on the same
  // class of bug #42/#43 fixed, found on a fresh live hand: dealer East,
  // turn 1, hand 5m 8m 3p 4p 6p 9p 3s 6s 8s8s8s 9s West-Wind Green-Dragon (a
  // CONCEALED pung of 3 Bamboo, no melds declared). Best Move recommended
  // discarding 8 Bamboo — breaking the hand's only pung — while bullet 1
  // named All Pungs as the current route (contradicting its own recommended
  // discard) and bullet 2 said "Keeps Seven Pairs alive" (Seven Pairs sits
  // at shanten 5, nowhere close to credible). Three compounding defects,
  // fixed together:
  //   1. flexibilityFeature was never grounded in credibleSelected — it read
  //      routeTable's shanten-margin signal alone, the same class of
  //      ungrounded claim #42 fixed for routeLeanFeature one bullet up.
  //   2. routeAwareTieBreakValues' pre-tenpai criterion (crediblePointsTotal)
  //      is a set-MEMBERSHIP sum, blind to a candidate's own nearness —
  //      discarding the third 8s leaves All Pungs still qualifying (nonzero
  //      probability, ungated), so crediblePointsTotal reads identically
  //      before and after breaking the pung. Re-specified to
  //      credibleValueTotal (probability-weighted).
  //   3. routeLeanFeature's empty-tilesNeeded copy claimed "already
  //      structurally close" unconditionally — true only for the
  //      missing-pair-fallback case (decisions.md #40/#41); here it just
  //      means UNNAMEABLE (All Pungs is genuinely 6-shanten of 8).
  function damagesOwnRouteHand(): TileInstanceId[] {
    return [
      ...idsFor('C5', 1), ...idsFor('C8', 1),
      ...idsFor('D3', 1), ...idsFor('D4', 1), ...idsFor('D6', 1), ...idsFor('D9', 1),
      ...idsFor('B3', 1), ...idsFor('B6', 1), ...idsFor('B8', 3), ...idsFor('B9', 1),
      ...idsFor('WW', 1), ...idsFor('DG', 1),
    ]
  }
  const damagesOwnRouteContext = { prevailingWind: 'east' as const, seatWind: 'east' as const }

  // RETARGETED, item E3 (decisions.md #57): the hand's own concealed Green
  // Dragon single (DG) now makes Dragon Pung (59, distance 2) the real
  // current route — closer than either All Pungs or Pure Straight (both
  // distance 6-7, past the E2 absolute floor), so it's what must not be
  // damaged, not the 8s pung this test originally named. Verified directly:
  // discarding D9 (recommended) and discarding WW both leave Dragon Pung's
  // own credible value exactly equal (0.75), so this is a genuine tie
  // between two safe singletons, resolved by ordinary efficiency — not
  // route damage. The claim this test exists to prove — the recommended
  // discard never damages the real current route — still holds.
  it('does not recommend breaking its own named route (decisions.md #44, item 2: the tie-break is now damage-sensitive)', () => {
    const hand = handWith(damagesOwnRouteHand())
    const hint = computeBestMoveHint(hand, damagesOwnRouteContext)!
    expect(typeIdOfInstance(hint.recommendedDiscard)).toBe('D9')
    expect(hint.headline).toBe('Lowest-value singleton')
  })

  it('does not claim to keep Seven Pairs alive when it is nowhere near credible (decisions.md #44, item 1)', () => {
    const hand = handWith(damagesOwnRouteHand())
    const rtp = computeRouteToPoints(hand, damagesOwnRouteContext)
    expect(rtp.credibleSelected.some((c) => c.fanId === 19)).toBe(false) // Seven Pairs: shanten 5, gate max 1

    const hint = computeBestMoveHint(hand, damagesOwnRouteContext)!
    expect(hint.features.some((f) => f.title.startsWith('Keeps'))).toBe(false)
  })

  // decisions.md #52 (item B5): this test used to pin "no single tile type
  // stands out yet" for this exact empty-tilesNeeded case — that wording was
  // itself a symptom of the bug B5 fixes (routeLeanFeature deriving distance
  // from tilesNeeded's NAMING success rather than the real shanten computed
  // one line above it in estimateAllPungs). Real shanten was always
  // available regardless of whether a tile could be named; the fix now uses
  // it directly. Still true of All Pungs on this hand (genuinely 6-shanten,
  // 2/9 completionProbability) — verified below directly on the candidate —
  // but All Pungs itself is no longer the BULLET'S subject.
  //
  // RETARGETED, item E3 (decisions.md #57): All Pungs (distance 7) and Pure
  // Straight (distance 6) both sit well past the E2 absolute floor on this
  // hand; the hand's own concealed Green Dragon single makes Dragon Pung
  // (distance 2) the real current route instead. The bullet now names
  // Dragon Pung; All Pungs' own real distance is checked directly on its
  // candidate object instead.
  it('states All Pungs\' real shanten-derived distance on its own candidate, even though it is too far to be the bullet\'s subject (decisions.md #44 item 3, corrected by #52)', () => {
    const hand = handWith(damagesOwnRouteHand())
    const rtp = computeRouteToPoints(hand, damagesOwnRouteContext)
    const allPungs = rtp.candidates.find((c) => c.fanId === 49)!
    expect(allPungs.tilesNeeded).toEqual({ kind: 'acquire', tiles: [] })
    expect(allPungs.completionProbability).toBeCloseTo(2 / 9, 5) // shanten 6 of 8 worst-case
    expect(allPungs.distance).toBe(7)

    const hint = computeBestMoveHint(hand, damagesOwnRouteContext)!
    const routeFeature = hint.features.find((f) => f.title.includes('current route'))!
    expect(routeFeature.title).toBe('Your hand already leans toward Dragon Pung, your current route')
    expect(routeFeature.detail).not.toMatch(/no single tile type stands out yet/)
    expect(routeFeature.detail).not.toMatch(/already structurally close/)
  })

  // decisions.md #52 (item B5): checked whether any OTHER family had the same
  // things-held-vs-steps-remaining confusion, per instruction — Dragon Pung/
  // Big Three Dragons/Prevalent/Seat Wind do, in a different shape: their
  // tilesNeeded always names exactly ONE type regardless of how many MORE
  // copies are needed (1 vs 2), so "1 tile type still stands in the way" was
  // a constant that never reflected real distance. Live repro: concealed
  // Red Dragon x1 plus assorted isolated singles/honors (nothing else fires
  // strongly enough to outrank it) makes Dragon Pung the current route at
  // held 1 of 3 — should read "2 tiles away," not a flat "1 tile type."
  it('shows Dragon Pung\'s real remaining-copy count via unitProgress, not a constant "1 tile type" (decisions.md #52)', () => {
    const hand = handWith([
      ...idsFor('DR', 1),
      ...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1),
      ...idsFor('D1', 1), ...idsFor('D4', 1), ...idsFor('D7', 1),
      ...idsFor('B1', 1), ...idsFor('B4', 1), ...idsFor('B7', 1),
      ...idsFor('WE', 1), ...idsFor('WS', 1), ...idsFor('WW', 1),
    ])
    const rtp = computeRouteToPoints(hand)
    const current = rtp.credibleSelected.find((c) => isCurrentRouteCandidate(c, rtp))
    expect(current?.fanId).toBe(59)
    expect(current?.unitProgress).toEqual({ held: 1, of: 3 })

    const hint = computeBestMoveHint(hand)!
    const routeFeature = hint.features.find((f) => f.title.includes('Dragon Pung'))!
    expect(routeFeature.detail).toMatch(/2 tiles away from completing it/)
    expect(routeFeature.detail).not.toMatch(/1 tile type/)
  })

  // decisions.md #45: a `displayPrecision: 'rough'` candidate must NEVER
  // render a numeric percentage. Originally stated as "a `probabilityBasis:
  // 'heuristic'` candidate never renders a percentage" — corrected by #53:
  // that phrasing stopped being true once `displayPrecision` was split from
  // `probabilityBasis` (Prevalent/Seat Wind is 'heuristic' basis but 'exact'
  // precision, and DOES now show one — see the dedicated test below). Half
  // Flush (50) is 'heuristic' basis AND 'rough' precision (the two agree for
  // this family), so it still correctly demonstrates the no-percentage rule;
  // this hand (8 Characters + 2 Red Dragon + 1 offending Dots) makes it the
  // current route (highest-value credible candidate, non-locked) so the
  // bullet actually fires on it, not just on some other family.
  it('never shows a percentage for a rough-precision current route (decisions.md #45, corrected by #53)', () => {
    const hand = handWith([
      ...idsFor('C1', 1), ...idsFor('C2', 1), ...idsFor('C3', 1), ...idsFor('C4', 1),
      ...idsFor('C5', 1), ...idsFor('C6', 1), ...idsFor('C7', 1), ...idsFor('C8', 1),
      ...idsFor('DR', 2), ...idsFor('D9', 1),
    ])
    const rtp = computeRouteToPoints(hand)
    const halfFlush = rtp.credibleSelected.find((c) => c.fanId === 50)!
    expect(halfFlush.probabilityBasis).toBe('heuristic')
    expect(halfFlush.displayPrecision).toBe('rough')
    expect(isCurrentRouteCandidate(halfFlush, rtp)).toBe(true)

    const hint = computeBestMoveHint(hand)!
    const routeFeature = hint.features.find((f) => f.title.includes('Half Flush'))!
    expect(routeFeature.detail).not.toMatch(/%/)
    expect(routeFeature.detail).toMatch(/it's still developing/)
  })

  // decisions.md #53 (item B6): the load-bearing case the #45 rule's OLD
  // phrasing ("heuristic basis never shows a percentage") got wrong.
  // Prevalent/Seat Wind is `probabilityBasis: 'heuristic'` (classification
  // convention, decisions.md #35) but `displayPrecision: 'exact'` (the count
  // really is exact, decisions.md #51) — gating this bullet's percentage on
  // basis directly, as it did before this fix, would incorrectly show "it's
  // still developing" for a hand that's genuinely exactly 2/3 of the way
  // there. Same hand shape as the Dragon Pung test above, swapped to Wind.
  it('shows a percentage for a heuristic-basis, exact-precision current route (Prevalent Wind, decisions.md #53)', () => {
    const hand = handWith([
      ...idsFor('WE', 1),
      ...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1),
      ...idsFor('D1', 1), ...idsFor('D4', 1), ...idsFor('D7', 1),
      ...idsFor('B1', 1), ...idsFor('B4', 1), ...idsFor('B7', 1),
      ...idsFor('WS', 1), ...idsFor('WW', 1), ...idsFor('WN', 1),
    ])
    const context = { prevailingWind: 'east' as const }
    const rtp = computeRouteToPoints(hand, context)
    const current = rtp.credibleSelected.find((c) => isCurrentRouteCandidate(c, rtp))
    expect(current?.fanId).toBe(60)
    expect(current?.probabilityBasis).toBe('heuristic')
    expect(current?.displayPrecision).toBe('exact')

    const hint = computeBestMoveHint(hand, context)!
    const routeFeature = hint.features.find((f) => f.title.includes('Prevalent Wind'))!
    expect(routeFeature.detail).toMatch(/it's about 33% there/)
    expect(routeFeature.detail).not.toMatch(/it's still developing/)
  })

  // Live playtesting defect, decisions.md #46: the route-aware tie-break's
  // own GUARD was wrong, not a new bug class. It disabled itself
  // (`minimumPointsStatus === 'unknown'`) and fell through to pure
  // efficiency whenever `crediblePointsTotal` sat below 8 — the ORDINARY
  // pre-tenpai state (~53% of turns, decisions.md #37/#41), not a rare one.
  // On this hand (dealer East, concealed 1m 1p 2p 5p5p 9p 5s 7s 8s 9s9s,
  // exposed pung of 2 Characters), credible total is 7 of 8 (`'unknown'`),
  // so the guard fired and efficiency alone recommended discarding 9
  // Bamboo — one of the TWO tiles the same panel's own bullet named as
  // still needed for All Pungs, its current route. Re-specified: the guard
  // now disables route-aware ordering only when there's no NAMED current
  // route (`isCurrentRouteCandidate` finds nothing) — the identical
  // predicate `routeLeanFeature` already uses to decide whether to print
  // the bullet at all. If the coach is willing to say "your current route
  // is X," the tie-break must protect X's own tiles.
  // RETARGETED, item E3 (decisions.md #57): All Pungs sits at distance 5 on
  // this hand, past the E2 absolute floor — no longer this hand's current
  // route (Pure Straight, at distance 4, is ALSO past the floor; No Honors
  // is real but locked). There is no current route to name or damage here
  // anymore, so decisions.md #46's own mechanism (the tie-break must
  // protect whatever the bullet names) has nothing to exercise on this
  // exact hand. What still holds, and is worth pinning: minimumPointsStatus
  // is 'reachable' now (Pure Straight alone clears the minimum on this
  // hand's credible ceiling), the route-lean bullet correctly stays silent
  // (nothing narration-eligible), and the discard falls back to plain
  // efficiency without it costing the (silent) credible ceiling — every
  // candidate singleton discard leaves that ceiling exactly equal.
  it('names no current route once the real candidates are all past the absolute floor, and the fallback discard costs nothing', () => {
    const meldedPung: Meld = { id: '0-0', kind: 'pung', exposure: 'exposed', tiles: idsFor('C2', 3), ownerSeat: 0 }
    const hand: Hand = {
      ...emptyHand(),
      concealedTiles: [
        ...idsFor('C1', 1), ...idsFor('D1', 1), ...idsFor('D2', 1), ...idsFor('D5', 2), ...idsFor('D9', 1),
        ...idsFor('B5', 1), ...idsFor('B7', 1), ...idsFor('B8', 1), ...idsFor('B9', 2),
      ],
      melds: [meldedPung],
    }
    const context = { prevailingWind: 'east' as const, seatWind: 'east' as const }

    const rtp = computeRouteToPoints(hand, context)
    expect(rtp.minimumPointsStatus).toBe('reachable') // Pure Straight alone clears the minimum on the credible ceiling
    expect(rtp.credibleSelected.some((c) => isCurrentRouteCandidate(c, rtp))).toBe(false)

    const hint = computeBestMoveHint(hand, context)!
    expect(hint.features.some((f) => f.title.includes('current route'))).toBe(false)

    const valueAfterDiscarding = (typeId: TileTypeId): number => {
      const tile = hand.concealedTiles.find((t) => typeIdOfInstance(t) === typeId)!
      const r = computeRouteToPoints({ ...hand, concealedTiles: hand.concealedTiles.filter((t) => t !== tile) }, context)
      return r.lockedInPoints + r.credibleSelected.reduce((sum, c) => sum + c.value, 0)
    }
    const afterRecommended = valueAfterDiscarding(typeIdOfInstance(hint.recommendedDiscard))
    expect(afterRecommended).toBe(valueAfterDiscarding('D9'))
    expect(afterRecommended).toBe(valueAfterDiscarding('D1'))
  })

  it('alternatives lists exactly rankDiscards(evaluateDiscards(hand)) minus the top pick, same order, each with a relativeScore in [0,1]', () => {
    const hand = handWith(tenpaiPlusIsolated())
    const hint = computeBestMoveHint(hand)!
    const ranked = rankDiscards(evaluateDiscards(hand), hand)
    expect(hint.recommendedDiscard).toBe(ranked[0]!.tile)
    expect(hint.alternatives.map((a) => a.tile)).toEqual(ranked.slice(1).map((e) => e.tile))
    expect(hint.alternatives.some((a) => a.tile === hint.recommendedDiscard)).toBe(false)
    for (const alt of hint.alternatives) {
      expect(alt.relativeScore).toBeGreaterThanOrEqual(0)
      expect(alt.relativeScore).toBeLessThanOrEqual(1)
    }
  })

  it('confidence is 1 when there is a single uniquely-best candidate', () => {
    // tenpaiPlusIsolated's isolated North Wind is the UNIQUE way to stay at
    // shanten 0 (tile-efficiency.test.ts asserts this same uniqueness
    // directly) — no second candidate to compare against.
    const hint = computeBestMoveHint(handWith(tenpaiPlusIsolated()))!
    expect(hint.alternatives).toHaveLength(0)
    expect(hint.confidence).toBe(1)
  })

  it('returns null for an empty hand', () => {
    expect(computeBestMoveHint(handWith([]))).toBeNull()
  })

  // Item B7 (decisions.md #55): "Completes your wait" must not stand
  // unqualified when the wait it completes can't legally win. Reuses the
  // exact hand shape from computeRouteToPoints' own
  // "is currentWaitsFallShort when computeHandPlan's tenpai-exact answer is
  // a grounded no" test below, plus one extra isolated tile (West Wind) so
  // there's an actual discard decision to make — discarding it returns to
  // that same already-verified currentWaitsFallShort tenpai shape.
  it('qualifies the "Completes your wait" headline when the resulting tenpai currentWaitsFallShort', () => {
    const pungChar2: Meld = { id: '0-0', kind: 'pung', exposure: 'exposed', tiles: idsFor('C2', 3), ownerSeat: 0 }
    const pungDot2: Meld = { id: '0-1', kind: 'pung', exposure: 'exposed', tiles: idsFor('D2', 3), ownerSeat: 0 }
    const hand: Hand = {
      ...emptyHand(),
      concealedTiles: [
        ...idsFor('B4', 1), ...idsFor('B5', 1), ...idsFor('B6', 1), ...idsFor('B7', 1), ...idsFor('B8', 1), ...idsFor('B9', 1),
        ...idsFor('WE', 1), ...idsFor('WS', 1),
      ],
      melds: [pungChar2, pungDot2],
    }
    const hint = computeBestMoveHint(hand)!
    expect(hint.headline.startsWith('Completes your wait')).toBe(true)
    expect(hint.headline).toContain(MINIMUM_POINTS_STATUS_COPY.currentWaitsFallShort.headline)
    expect(hint.headline).toContain(MINIMUM_POINTS_STATUS_COPY.currentWaitsFallShort.detail)
  })

  it('does not qualify the "Completes your wait" headline when the resulting tenpai is reachable', () => {
    // Three concealed... melded pungs (6/9/9 pts of tile-value irrelevant
    // here) plus a simple ryanmen wait on Characters — a big, unambiguous
    // hand whose winning tile clears the 8-point minimum on any wait.
    const pungChar2: Meld = { id: '0-0', kind: 'pung', exposure: 'exposed', tiles: idsFor('C2', 3), ownerSeat: 0 }
    const pungChar5: Meld = { id: '0-1', kind: 'pung', exposure: 'exposed', tiles: idsFor('C5', 3), ownerSeat: 0 }
    const pungChar8: Meld = { id: '0-2', kind: 'pung', exposure: 'exposed', tiles: idsFor('C8', 3), ownerSeat: 0 }
    const hand: Hand = {
      ...emptyHand(),
      concealedTiles: [...idsFor('C1', 2), ...idsFor('C3', 2), ...idsFor('WE', 1)],
      melds: [pungChar2, pungChar5, pungChar8],
    }
    const hint = computeBestMoveHint(hand)!
    expect(hint.headline).toBe('Completes your wait')
  })
})

describe('computeHandPlan', () => {
  it('pre-tenpai: empty waits, null reach-minimum flags, no locked-in fans without melds', () => {
    const hand = handWith([...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1)])
    const plan = computeHandPlan(hand)
    expect(plan.shanten.shanten).toBeGreaterThan(0)
    expect(plan.waits).toEqual([])
    expect(plan.bestCaseReachesMinimum).toBeNull()
    expect(plan.worstCaseReachesMinimum).toBeNull()
    expect(plan.lockedInFans).toEqual([])
  })

  it('pre-tenpai: an exposed dragon pung is already locked in (fan 59)', () => {
    const dragonPung: Meld = {
      id: '0-0',
      kind: 'pung',
      exposure: 'exposed',
      tiles: idsFor('DW', 3),
      ownerSeat: 0,
    }
    const hand: Hand = { ...emptyHand(), concealedTiles: [...idsFor('C1', 1), ...idsFor('C4', 1)], melds: [dragonPung] }
    const plan = computeHandPlan(hand)
    expect(plan.waits).toEqual([])
    expect(plan.lockedInFans).toContainEqual({ fanId: 59, count: 1 })
  })

  it('tenpai, every wait reaches 8+: both reach-minimum flags are true', () => {
    // Two dragon pungs (11+ pts either way) — same shape verified elsewhere
    // this session for the 8-point win-legality gate's fixtures.
    const concealed = [
      ...idsFor('C3', 1),
      ...idsFor('C4', 1),
      ...idsFor('B7', 1),
      ...idsFor('B8', 1),
      ...idsFor('B9', 1),
      ...idsFor('DW', 3),
      ...idsFor('DG', 3),
      ...idsFor('C9', 2),
    ]
    const plan = computeHandPlan(handWith(concealed), { prevailingWind: 'east', seatWind: 'north' })
    expect(plan.shanten.shanten).toBe(0)
    expect(plan.waits.length).toBeGreaterThan(0)
    expect(plan.bestCaseReachesMinimum).toBe(true)
    expect(plan.worstCaseReachesMinimum).toBe(true)
    // Two Dragon Pungs (54) applies to every wait/method — genuinely locked in.
    expect(plan.lockedInFans).toContainEqual({ fanId: 54, count: 1 })
  })

  it('tenpai with a mixed-value shanpon wait: bestCase true, worstCase false (the 8-point trap)', () => {
    // Shanpon on C9 or DG. C9-discard scores 7 (under the minimum); every
    // other combination (C9-selfDraw, DG-discard, DG-selfDraw) reaches 8+.
    // Verified computationally via scoreHand directly, not hand-derived.
    const concealed = [
      ...idsFor('D4', 1),
      ...idsFor('D5', 1),
      ...idsFor('D6', 1),
      ...idsFor('B7', 1),
      ...idsFor('B8', 1),
      ...idsFor('B9', 1),
      ...idsFor('DW', 3),
      ...idsFor('C9', 2),
      ...idsFor('DG', 2),
    ]
    const plan = computeHandPlan(handWith(concealed), { prevailingWind: 'east', seatWind: 'north' })
    expect(plan.shanten.shanten).toBe(0)
    expect(plan.bestCaseReachesMinimum).toBe(true)
    expect(plan.worstCaseReachesMinimum).toBe(false)
  })

  // KICKOFF-phase10 gap fix: HandPlanTab used to render a single crowned-min
  // shape/shanten line (plan.shanten.shape), exactly the collapse Stage 1a
  // undid for discard ranking — just never undone here. Same live hand as
  // the computeBestMoveHint fixtures above (1C 2C2C2C 6C 9C 4D 3B 5B5B 8B WE
  // WS WN): Standard sits 5-shanten, Seven Pairs 4-shanten, a 1-shanten gap
  // — inside VIABLE_ROUTE_SHANTEN_MARGIN, so both must stay listed as
  // viable and NEITHER gets crowned primary.
  it('both routes stay viable and neither is named primary when they sit within the margin of each other', () => {
    const concealed = [
      ...idsFor('C1', 1), ...idsFor('C2', 3), ...idsFor('C6', 1), ...idsFor('C9', 1),
      ...idsFor('D4', 1),
      ...idsFor('B3', 1), ...idsFor('B5', 2), ...idsFor('B8', 1),
      ...idsFor('WE', 1), ...idsFor('WS', 1), ...idsFor('WN', 1),
    ]
    const plan = computeHandPlan(handWith(concealed), { prevailingWind: 'east', seatWind: 'north' })

    const standardRow = plan.routes.find((r) => r.shape === 'standard')!
    const sevenPairsRow = plan.routes.find((r) => r.shape === 'sevenPairs')!
    expect(standardRow.shanten).toBe(5)
    expect(standardRow.viable).toBe(true)
    expect(sevenPairsRow.shanten).toBe(4)
    expect(sevenPairsRow.viable).toBe(true)
    expect(plan.primaryRoute).toBeNull()
  })

  // The other half: once a route genuinely clears the margin, it — and only
  // it — is named primary. Reuses the "every wait reaches 8+" tenpai fixture
  // above (Standard tenpai at 0-shanten; Seven Pairs is several shanten back
  // with only 3 of its 8 pairs formed — well outside the margin).
  it('names the primary route once it clearly pulls ahead of every other route', () => {
    const concealed = [
      ...idsFor('C3', 1),
      ...idsFor('C4', 1),
      ...idsFor('B7', 1),
      ...idsFor('B8', 1),
      ...idsFor('B9', 1),
      ...idsFor('DW', 3),
      ...idsFor('DG', 3),
      ...idsFor('C9', 2),
    ]
    const plan = computeHandPlan(handWith(concealed), { prevailingWind: 'east', seatWind: 'north' })
    expect(plan.shanten.shanten).toBe(0)
    expect(plan.primaryRoute).toBe('standard')
  })
})

describe('computeRouteToPoints', () => {
  // Same "too speculative" scattered hand as fan-targets.test.ts's
  // estimateAllPungs fixture — 13 distinct singles, nothing close to any
  // target. Pre-tenpai (shanten far from 0, no waits at all), so
  // computeHandPlan has no tenpai-exact answer to fall back on either — this
  // MUST land on 'unknown', not 'currentWaitsFallShort'. Asserting the latter
  // here would be exactly the bug this fix exists to prevent: "none of the
  // 11 Stage 3 families reaches 8" is not the same claim as "this hand
  // cannot reach 8" — a hand this far from tenpai can still complete via a
  // family Stage 3 never modeled (Mixed Straight, Chicken Hand, ...). Pure
  // Straight itself IS modeled as of Pass C (decisions.md #56) but correctly
  // contributes nothing here too — this hand's tiles (C1/C4/C7, D1/D4/D7,
  // B1/B4/B7, all gapped by 3, never within a chow's own 3 ranks of each
  // other) leave estimatePureStraight at completionProbability 0, filtered
  // out by selectCompatibleRoute's own `completionProbability <= 0` guard
  // before it ever reaches bestCaseTotal.
  it('is unknown pre-tenpai when no Stage 3 family has a route yet', () => {
    const hand = handWith([
      ...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1),
      ...idsFor('D1', 1), ...idsFor('D4', 1), ...idsFor('D7', 1),
      ...idsFor('B1', 1), ...idsFor('B4', 1), ...idsFor('B7', 1),
      ...idsFor('WE', 1), ...idsFor('WS', 1), ...idsFor('WW', 1), ...idsFor('WN', 1),
    ])
    const plan = computeHandPlan(hand)
    expect(plan.bestCaseReachesMinimum).toBeNull() // pre-tenpai: no tenpai-exact answer exists
    const result = computeRouteToPoints(hand)
    expect(result.minimumPointsStatus).toBe('unknown')
    expect(result.bestCaseTotal).toBeLessThan(8)
  })

  // Pass C (decisions.md #56): the exact hand that scoped Pure Straight's
  // addition — concealed, no melds, 1m2m3m4m5m6m 6p7p 1s7s8s South West
  // RedDragon. Before this pass, no chow-based Stage 3 family existed at
  // all, so this hand's panel showed 'unknown' ("no clear route yet")
  // despite two of the three straight chows already sitting complete.
  it('is reachable, not unknown, once Pure Straight gives this chow-heavy hand a real candidate', () => {
    const hand = handWith([
      ...idsFor('C1', 1), ...idsFor('C2', 1), ...idsFor('C3', 1), ...idsFor('C4', 1), ...idsFor('C5', 1), ...idsFor('C6', 1),
      ...idsFor('D6', 1), ...idsFor('D7', 1),
      ...idsFor('B1', 1), ...idsFor('B7', 1), ...idsFor('B8', 1),
      ...idsFor('WS', 1), ...idsFor('WW', 1), ...idsFor('DR', 1),
    ])
    const result = computeRouteToPoints(hand)
    expect(result.candidates.some((c) => c.fanId === 28)).toBe(true)
    expect(result.credibleSelected.some((c) => c.fanId === 28)).toBe(true)
    expect(result.minimumPointsStatus).not.toBe('unknown')
  })

  // decisions.md #54 (item B4'): a fan candidate several steps further from
  // completion than the hand's OWN standard-shape progress must not be
  // narrated as "current route" — even though it stays a real, counted
  // member of credibleSelected (crediblePointsTotal/minimumPointsStatus are
  // UNCHANGED by this; only narration is filtered). Live evidence hand:
  // melded pung of 5 Characters, concealed 1m2m3m 5p5p6p7p 5s6s7s8s —
  // standard shanten 0 (tenpai), but All Pungs (fan 49) sits at shanten 5
  // and previously became "current route" at completionProbability 0.33
  // anyway, since passesCredibilityGate has no case for it. All Simples
  // (fan 68), genuinely close (1 offending tile), takes over instead.
  it('excludes a credible candidate that is several steps further out than the hand\'s own standard progress from being narrated "current route"', () => {
    const meldedPung: Meld = { id: '0-0', kind: 'pung', exposure: 'exposed', tiles: idsFor('C5', 3), ownerSeat: 0 }
    const hand: Hand = {
      ...emptyHand(),
      concealedTiles: [
        ...idsFor('C1', 1), ...idsFor('C2', 1), ...idsFor('C3', 1),
        ...idsFor('D5', 2), ...idsFor('D6', 1), ...idsFor('D7', 1),
        ...idsFor('B5', 1), ...idsFor('B6', 1), ...idsFor('B7', 1), ...idsFor('B8', 1),
      ],
      melds: [meldedPung],
    }
    const rtp = computeRouteToPoints(hand)
    expect(rtp.standardShanten).toBe(0)
    expect(rtp.credibleSelected.map((c) => c.fanId)).toContain(49) // still a real, counted credible candidate
    expect(rtp.narrationEligible.map((c) => c.fanId)).not.toContain(49) // but not eligible for narration
    expect(rtp.narrationEligible.map((c) => c.fanId)).toContain(68) // All Simples takes over instead

    const current = rtp.credibleSelected.find((c) => isCurrentRouteCandidate(c, rtp))
    expect(current?.fanId).toBe(68)

    const hint = computeBestMoveHint(hand)!
    const routeFeature = hint.features.find((f) => f.title.includes('leans toward'))!
    expect(routeFeature.title).toContain('All Simples')
    expect(routeFeature.title).not.toContain('All Pungs')
  })

  // The other half of the same check: a candidate genuinely CLOSER than (or
  // comparable to) standard must never be suppressed. Concealed hand of 5
  // honor pairs + 3 scattered singles across suits — standard shanten 3
  // (no chow potential at all in honor pairs), Seven Pairs shanten 1 — Seven
  // Pairs is legitimately the best plan here and must stay "current route."
  it('does not exclude a candidate that is genuinely closer than (or comparable to) the hand\'s own standard progress', () => {
    const hand = handWith([
      ...idsFor('WE', 2), ...idsFor('WS', 2), ...idsFor('WW', 2), ...idsFor('WN', 2), ...idsFor('DR', 2),
      ...idsFor('C1', 1), ...idsFor('D5', 1), ...idsFor('B9', 1),
    ])
    const rtp = computeRouteToPoints(hand)
    expect(rtp.standardShanten).toBe(3)
    expect(rtp.narrationEligible.map((c) => c.fanId)).toContain(19) // Seven Pairs

    const current = rtp.credibleSelected.find((c) => isCurrentRouteCandidate(c, rtp))
    expect(current?.fanId).toBe(19)

    const hint = computeBestMoveHint(hand)!
    const routeFeature = hint.features.find((f) => f.title.includes('leans toward'))!
    expect(routeFeature.title).toContain('Seven Pairs')
  })

  it('is reachable once a real candidate clears the minimum on its own', () => {
    // Two dragon pungs sitting CONCEALED (never declared as melds), plus a
    // partial third — lockedInFansFromMelds sees nothing (melds-only), but
    // estimateDragonTargets recognizes the concealed pungs and offers Big
    // Three Dragons (88pts) as a candidate, clearing 8 on its own.
    const hand = handWith([
      ...idsFor('DR', 3), ...idsFor('DG', 3), ...idsFor('DW', 2),
      ...idsFor('C1', 1), ...idsFor('C2', 1), ...idsFor('C3', 1), ...idsFor('C4', 1), ...idsFor('C5', 1),
    ])
    const result = computeRouteToPoints(hand)
    expect(result.minimumPointsStatus).toBe('reachable')
    expect(result.bestCaseTotal).toBeGreaterThanOrEqual(8)
    expect(result.selected.some((c) => c.fanId === 2)).toBe(true)
  })

  // The bug this fix exists for, reproduced directly: a tenpai hand where
  // the 10 Stage 3 families find nothing worth counting (bestCaseTotal stays
  // at 3, from real locked-in fans alone), but the hand is genuinely tenpai
  // on a route that clears 8 — Mixed Triple Chow (fan 41, 8pts), deliberately
  // outside the 10 families (CHANGE 1's own dropped-family list only names
  // Pure/Mixed Straight explicitly, but the exact same "outside the 10"
  // reasoning applies to any fan this file never modeled). Two exposed chow
  // melds in different suits (Dots 4-5-6, Bamboo 1-2-3) structurally rule
  // out Seven Pairs/All Pungs (chow melds) and Half/Full Flush (2 meld
  // suits) — this ISN'T a coincidence of estimator generosity, it's a hand
  // where the families genuinely have nothing to offer. The two-tile
  // ryanmen wait (Characters 4-5, waiting 3 or 6) is the crux: completing
  // with 6 continues the SAME 4-5-6 run already present in both melded
  // suits, forming Mixed Triple Chow for real (11/12pts); completing with 3
  // breaks that pattern and stays low (4/5pts). Since the two branches don't
  // share fan 41, computeHandPlan's own lockedInFans (the exact intersection
  // across every wait) correctly excludes it — this hand is the live proof
  // that lockedInFans alone (the pre-fix behaviour) is NOT sufficient either;
  // only bestCaseReachesMinimum's `.some()` semantics catches this route.
  it('is reachable via the tenpai-exact fallback even when no Stage 3 family or locked-in fan alone accounts for it', () => {
    const chowDots: Meld = { id: '0-0', kind: 'chow', exposure: 'exposed', tiles: [...idsFor('D4', 1), ...idsFor('D5', 1), ...idsFor('D6', 1)], ownerSeat: 0 }
    const chowBamboo: Meld = { id: '0-1', kind: 'chow', exposure: 'exposed', tiles: [...idsFor('B1', 1), ...idsFor('B2', 1), ...idsFor('B3', 1)], ownerSeat: 0 }
    const hand: Hand = {
      ...emptyHand(),
      concealedTiles: [...idsFor('B4', 1), ...idsFor('B5', 1), ...idsFor('B6', 1), ...idsFor('C4', 1), ...idsFor('C5', 1), ...idsFor('C1', 2)],
      melds: [chowDots, chowBamboo],
    }
    const plan = computeHandPlan(hand)
    expect(plan.shanten.shanten).toBe(0)
    expect(plan.bestCaseReachesMinimum).toBe(true) // the C6 branch alone clears 8
    expect(plan.lockedInFans.map((f) => f.fanId)).not.toContain(41) // not common to BOTH branches

    const result = computeRouteToPoints(hand)
    expect(result.bestCaseTotal).toBeLessThan(8) // the 10 families + locked-in fans alone don't reach it
    expect(result.minimumPointsStatus).toBe('reachable') // but the tenpai-exact fallback correctly does
  })

  // The other genuinely-grounded state: a tenpai hand where BOTH win methods
  // score under 8, and the tenpai-exact answer stays authoritative even
  // though the Stage 3 family estimate is NOT actually silent here. Two
  // exposed pungs in different suits (Characters/Dots, rank 2) block Seven
  // Pairs (any meld) and Half/Full Flush (2 meld suits) structurally, and
  // the tanki wait on East Wind (a single concealed copy, never count===2)
  // keeps All Pungs' tilesNeeded empty (its missing-pair fallback,
  // decisions.md #41, needs FOUR complete sets — this hand only has 2
  // melded, so it doesn't apply) — but decisions.md #41's fixed-denominator
  // completionProbability fix means All Pungs is no longer silent the way
  // it used to be at this same shanten (4, the worst case for a 2-meld
  // hand): it now contributes a real nonzero probability (4/9) with no
  // named tile, pushing bestCaseTotal to 12, well past the minimum — same
  // "inflated but not authoritative" shape as the next test below,
  // confirming the tenpai-exact grounding stays authoritative regardless of
  // which direction the (documented, ceiling-only) estimate moves.
  // Unlike the pre-tenpai fixture above, computeHandPlan DOES have a
  // tenpai-exact answer here, and it's a real, grounded "no" — this is the
  // one state CLAUDE.md's fixture rule requires never being inferred from
  // partial family coverage alone. Named currentWaitsFallShort, not
  // "unreachable" — see MinimumPointsStatus's own doc comment for why a
  // tenpai hand's CURRENT waits falling short is not a permanent claim
  // (the hand could still be broken and rebuilt toward something bigger).
  it('is currentWaitsFallShort when computeHandPlan’s tenpai-exact answer is a grounded no, even though the (inflated) family estimate alone would suggest reachable', () => {
    const pungChar2: Meld = { id: '0-0', kind: 'pung', exposure: 'exposed', tiles: idsFor('C2', 3), ownerSeat: 0 }
    const pungDot2: Meld = { id: '0-1', kind: 'pung', exposure: 'exposed', tiles: idsFor('D2', 3), ownerSeat: 0 }
    const hand: Hand = {
      ...emptyHand(),
      concealedTiles: [...idsFor('B4', 1), ...idsFor('B5', 1), ...idsFor('B6', 1), ...idsFor('B7', 1), ...idsFor('B8', 1), ...idsFor('B9', 1), ...idsFor('WE', 1)],
      melds: [pungChar2, pungDot2],
    }
    const plan = computeHandPlan(hand)
    expect(plan.shanten.shanten).toBe(0)
    expect(plan.bestCaseReachesMinimum).toBe(false) // both discard (4pts) and self-draw (5pts) stay under 8

    const result = computeRouteToPoints(hand)
    expect(result.bestCaseTotal).toBe(12) // inflated past the minimum (decisions.md #41) — see comment above
    expect(result.minimumPointsStatus).toBe('currentWaitsFallShort') // tenpai-exact grounding wins regardless
  })

  // Regression fixture for the precedence bug found in review (2026-08-16,
  // same day as the fix above): the FIRST attempt at this branch checked
  // `bestCaseTotal >= MINIMUM_POINTS_TO_WIN` before consulting
  // computeHandPlan.bestCaseReachesMinimum, so an inflated family estimate
  // (see bestCaseTotal's own doc comment on the separate, unfixed
  // estimator-generosity defect: Half/Full Flush and Seven Pairs both
  // return a nonzero candidate — and therefore contribute FULL raw points —
  // for nearly any hand with a suited tile or a pair-forming type) could
  // short-circuit past a grounded tenpai-exact 'false' and report
  // 'reachable' anyway. This hand triggers exactly that: no melds at all
  // (so nothing structurally blocks Seven Pairs or Half/Full Flush), a
  // three-suit tenpai shape scoring 5/7 points on its only wait (a real,
  // grounded currentWaitsFallShort per computeHandPlan) — yet the family
  // estimate alone (Full Flush 22 + Seven Pairs 19 + All Simples 68, none
  // of them realistic for this exact shape) sums to 53, comfortably over
  // the minimum. The precedence fix must keep exact 'false' authoritative
  // regardless of how inflated the estimate is.
  it('is currentWaitsFallShort even when the (separately buggy) family estimate is inflated past the minimum', () => {
    const hand = handWith([
      ...idsFor('B1', 1), ...idsFor('B2', 1),
      ...idsFor('C4', 1), ...idsFor('C5', 1), ...idsFor('C6', 1),
      ...idsFor('D2', 1), ...idsFor('D3', 1), ...idsFor('D4', 1),
      ...idsFor('B6', 1), ...idsFor('B7', 1), ...idsFor('B8', 1),
      ...idsFor('D8', 2),
    ])
    const plan = computeHandPlan(hand)
    expect(plan.shanten.shanten).toBe(0)
    expect(plan.bestCaseReachesMinimum).toBe(false) // both discard (5pts) and self-draw (7pts) stay under 8

    const result = computeRouteToPoints(hand)
    expect(result.bestCaseTotal).toBeGreaterThanOrEqual(8) // the inflated family estimate, left uncorrected
    expect(result.minimumPointsStatus).toBe('currentWaitsFallShort') // exact still wins over estimate
  })

  it('filters directionally-incompatible candidates not covered by exclusions.ts (Half Flush vs All Simples/No Honors)', () => {
    // Real bug found while writing this function: Half Flush (50) requires
    // keeping a honor tile, All Simples (68)/No Honors (76) require
    // discarding every honor tile — contradictory directions for the same
    // hand, but not a scoring/exclusions.ts entry (a COMPLETE hand can never
    // satisfy both anyway, so the real detectors never needed one). An
    // earlier version of computeRouteToPoints summed 50+68's raw points
    // (6+2=8) into a false "reaches minimum" on exactly this hand.
    const hand = handWith([
      ...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1),
      ...idsFor('D1', 1), ...idsFor('D4', 1), ...idsFor('D7', 1),
      ...idsFor('B1', 1), ...idsFor('B4', 1), ...idsFor('B7', 1),
      ...idsFor('WE', 1), ...idsFor('WS', 1), ...idsFor('WW', 1), ...idsFor('WN', 1),
    ])
    const result = computeRouteToPoints(hand)
    const selectedFanIds = result.selected.map((c) => c.fanId)
    expect(selectedFanIds).toContain(50)
    expect(selectedFanIds).not.toContain(68)
    expect(selectedFanIds).not.toContain(76)
    expect(result.bestCaseTotal).toBeLessThan(8)
    expect(result.minimumPointsStatus).toBe('unknown') // pre-tenpai — no grounds to assert currentWaitsFallShort
  })

  it('filters mutually-exclusive candidates out of the greedy sum (All Simples vs No Honors, exclusions.ts [68,76])', () => {
    const hand = handWith([...idsFor('C5', 4), ...idsFor('C6', 4), ...idsFor('D5', 4), ...idsFor('D6', 1)])
    const result = computeRouteToPoints(hand)
    const candidateFanIds = result.candidates.map((c) => c.fanId)
    expect(candidateFanIds).toContain(68)
    expect(candidateFanIds).toContain(76)
    const selectedFanIds = result.selected.map((c) => c.fanId)
    expect(selectedFanIds.includes(68) && selectedFanIds.includes(76)).toBe(false)
  })

  // Real defect found in review, NOT caught by the honor-axis check above:
  // Seven Pairs (19) is a shape with NO sets at all (win-detection.ts's
  // isSevenPairs requires every one of its 7 groups to have count === 2,
  // never >= 3) — structurally incompatible with ANY fan requiring a
  // pung/kong (All Pungs included, which requires FOUR). No complete hand
  // can ever be both, but scoring/exclusions.ts has no [19,49] entry
  // because the real detectors never needed one (they just never co-fire
  // on a complete hand) -- the same gap class as the Half Flush/All Simples
  // bug above, but on the SHAPE axis instead of the honor axis. A concealed
  // hand sitting on several pairs satisfies both ESTIMATORS at once even
  // though no real hand can ever score both fans. Fixtured before the fix
  // per CLAUDE.md.
  it('filters shape-incompatible candidates not covered by the honor-axis check (Seven Pairs vs All Pungs)', () => {
    const hand = handWith([
      ...idsFor('C1', 2), ...idsFor('C2', 2), ...idsFor('C3', 2),
      ...idsFor('C4', 2), ...idsFor('C5', 2),
      ...idsFor('C6', 1), ...idsFor('C7', 1), ...idsFor('C8', 1),
    ])
    const result = computeRouteToPoints(hand)
    const selectedFanIds = result.selected.map((c) => c.fanId)
    expect(selectedFanIds.includes(19) && selectedFanIds.includes(49)).toBe(false)
  })

  // fan-target-compatibility.ts's table only ever classifies pairs among
  // the 10 Stage 3 families -- isRouteCompatible defaults an unknown pair
  // to false (see that module's own comment), which is the RIGHT default
  // for a pair among the 10 (the completeness test guarantees no such pair
  // is ever actually unknown) but the WRONG default for a locked-in fan
  // from OUTSIDE the 10 (e.g. Concealed Kong, fanId 67) -- there is no real
  // conflict there, this module simply has no opinion. Caught while wiring
  // this module in, before it shipped.
  it('a locked-in fan outside the 10 Stage 3 families does not block an unrelated Stage 3 candidate', () => {
    // Deliberately far from tenpai (shanten 3): a hand this close to
    // complete would make computeHandPlan use the real-waits
    // intersectFanMatches path instead of the melds-only one, which could
    // legitimately lock Half Flush in for real (a different, correct
    // reason for fanId 50 to be absent from `selected`) and mask the actual
    // gap this fixture targets.
    const concealedKong: Meld = { id: '0-0', kind: 'kong', exposure: 'concealed', kongSource: 'concealed', tiles: idsFor('C1', 4), ownerSeat: 0 }
    const hand: Hand = {
      ...emptyHand(),
      concealedTiles: [...idsFor('C4', 2), ...idsFor('C7', 2), ...idsFor('WE', 2), ...idsFor('D2', 1), ...idsFor('D5', 1), ...idsFor('B3', 1), ...idsFor('B6', 1)],
      melds: [concealedKong],
    }
    const plan = computeHandPlan(hand)
    expect(plan.shanten.shanten).toBeGreaterThan(0)
    expect(plan.lockedInFans).toEqual([{ fanId: 67, count: 1 }]) // Concealed Kong only, melds-only path
    const result = computeRouteToPoints(hand)
    expect(result.candidates.some((c) => c.fanId === 50)).toBe(true) // Half Flush candidate exists
    expect(result.selected.some((c) => c.fanId === 50)).toBe(true) // and isn't wrongly filtered out
  })

  // The (c)+(d) fix (docs/rules/decisions.md item #37): a REAL hand pulled directly from
  // validation/src/selfplay/'s calibration dataset (seed 0, turn 2), not
  // hand-constructed — bestCaseTotal was 50 pre-tenpai on this exact hand,
  // carried entirely by Full Flush (22), Seven Pairs (19) and All Simples
  // (68), none of which are remotely close (7, 11, and 2 offending
  // tiles/steps away respectively). crediblePointsTotal gates those three
  // on their own native distance and correctly drops to 7 — still short of
  // the minimum — flipping minimumPointsStatus from the old code's
  // 'reachable' to 'unknown'. bestCaseTotal itself is UNCHANGED (still 50):
  // this fixture is also the executable proof that the two fields answer
  // different questions now, not just a claim in a comment.
  it('crediblePointsTotal gates the three worst-offending families, correcting minimumPointsStatus pre-tenpai without touching bestCaseTotal', () => {
    const hand = handWith([
      ...idsFor('B3', 1), ...idsFor('C4', 1), ...idsFor('C9', 1), ...idsFor('D2', 1), ...idsFor('D8', 1),
      ...idsFor('D9', 1), ...idsFor('D7', 1), ...idsFor('C2', 1), ...idsFor('C8', 1), ...idsFor('C5', 1),
      ...idsFor('D3', 2), ...idsFor('B2', 1),
    ])
    const plan = computeHandPlan(hand)
    expect(plan.shanten.shanten).toBeGreaterThan(0) // pre-tenpai

    const result = computeRouteToPoints(hand)
    expect(result.bestCaseTotal).toBe(50) // unchanged from before this pass
    expect(result.selected.map((c) => c.fanId)).toEqual(expect.arrayContaining([22, 19, 68]))
    expect(result.crediblePointsTotal).toBeLessThan(8)
    expect(result.credibleSelected.map((c) => c.fanId)).not.toEqual(expect.arrayContaining([22, 19, 68]))
    expect(result.minimumPointsStatus).toBe('unknown')
  })

  // decisions.md #41 (Part 2): the All Simples/No Honors gate reads a RAW
  // physical offending-tile count now, not candidate.tilesNeeded.length —
  // which dedupes by TYPE. A concealed pung of a single offending honor
  // dedupes to ONE type and used to pass the {1} gate exactly as easily as
  // a genuinely-isolated single tile, even though 3 physical tiles stand in
  // the way, not 1. Two melds in different suits (kills Half/Full Flush's
  // own candidacy outright, isolating this from an unrelated competing
  // route) plus a concealed East Wind PUNG: All Simples' tilesNeeded is
  // still `['WE']` (deduped naming is unaffected, still correct for the
  // "Helpful tiles" display) but the raw offending count is 3, so it's
  // excluded from credibleSelected even though it's admitted into the
  // ungated `selected` — before this fix, the deduped count (1) would have
  // passed the gate exactly like a real single-tile case.
  it('excludes All Simples from credibleSelected via the raw physical count even though tilesNeeded dedupes to one type', () => {
    const pungChar2: Meld = { id: '0-0', kind: 'pung', exposure: 'exposed', tiles: idsFor('C2', 3), ownerSeat: 0 }
    const pungDot5: Meld = { id: '0-1', kind: 'pung', exposure: 'exposed', tiles: idsFor('D5', 3), ownerSeat: 0 }
    const hand: Hand = {
      ...emptyHand(),
      concealedTiles: [...idsFor('WE', 3), ...idsFor('C6', 1), ...idsFor('C7', 1), ...idsFor('C8', 1), ...idsFor('B4', 1)],
      melds: [pungChar2, pungDot5],
    }
    const result = computeRouteToPoints(hand)
    const allSimples = result.candidates.find((c) => c.fanId === 68)!
    expect(allSimples.tilesNeeded).toEqual({ kind: 'shed', tiles: ['WE'] }) // deduped naming: unaffected by this fix
    expect(result.selected.some((c) => c.fanId === 68)).toBe(true) // ungated bestCaseTotal walk: still admitted
    expect(result.credibleSelected.some((c) => c.fanId === 68)).toBe(false) // raw count 3 > threshold 1: excluded
  })

  // Same fix, the OTHER family it applies to (decisions.md #41, Part 2):
  // Half/Full Flush was measured on the same 2,000-hand harness to have an
  // EVEN HIGHER proportional dedup/raw divergence than All Simples/No
  // Honors among its (much rarer) gate-passers — not a smaller, safely
  // ignorable defect. Nine Characters (no pair among them, so this isn't
  // also brushing against Seven Pairs) plus a concealed Dots PAIR: Full
  // Flush's tilesNeeded dedupes to `['D5']` (one type) but the raw
  // offending count is 2.
  it('excludes Full Flush from credibleSelected via the raw physical count even though tilesNeeded dedupes to one type', () => {
    const hand = handWith([
      ...idsFor('C1', 1), ...idsFor('C2', 2), ...idsFor('C3', 1), ...idsFor('C4', 2), ...idsFor('C5', 1),
      ...idsFor('C6', 1), ...idsFor('C7', 1), ...idsFor('C8', 1), ...idsFor('C9', 1),
      ...idsFor('D5', 2),
    ])
    const result = computeRouteToPoints(hand)
    const fullFlush = result.candidates.find((c) => c.fanId === 22)!
    expect(fullFlush.tilesNeeded).toEqual({ kind: 'shed', tiles: ['D5'] }) // deduped naming: unaffected by this fix
    expect(result.selected.some((c) => c.fanId === 22)).toBe(true) // ungated bestCaseTotal walk: still admitted
    expect(result.credibleSelected.some((c) => c.fanId === 22)).toBe(false) // raw count 2 > threshold 1: excluded
  })

  // The gate is a proximity requirement, not a blanket exclusion — Seven
  // Pairs (19) is still admitted into credibleSelected once the hand is
  // genuinely close (sevenPairsShanten <= 1), same as it always was in
  // `selected`. Five concealed pairs + three unrelated singles: seven-pairs
  // shanten is 1 (six-of-seven pairs' worth of progress), while the
  // standard shape sits further back, so the hand is pre-tenpai overall.
  it('admits a gated family into credibleSelected once it is genuinely close to its own shape', () => {
    const hand = handWith([
      ...idsFor('C1', 2), ...idsFor('C4', 2), ...idsFor('C7', 2), ...idsFor('D1', 2), ...idsFor('D4', 2),
      ...idsFor('B1', 1), ...idsFor('B4', 1), ...idsFor('B7', 1),
    ])
    const plan = computeHandPlan(hand)
    expect(plan.shanten.shanten).toBeGreaterThan(0) // pre-tenpai

    const result = computeRouteToPoints(hand)
    expect(result.credibleSelected.some((c) => c.fanId === 19)).toBe(true)
    expect(result.crediblePointsTotal).toBeGreaterThanOrEqual(8)
    expect(result.minimumPointsStatus).toBe('reachable')
  })
})

// Item E1 (decisions.md #57): bestCaseTotal (raw-points-ranked) and
// crediblePointsTotal (decayed-value-ranked) now walk selectCompatibleRoute
// with DIFFERENT comparators over the same candidate pool — nothing
// currently guarantees the credible (gated, decay-ranked) subset's points
// can never exceed the ungated (raw-points-ranked) ceiling's, and a bug in
// either comparator could silently violate that. Swept over random hands
// rather than a single fixture, since the two walks' comparators interact
// with compatibility/exclusion in ways not obvious from any one hand.
function randomHandAndContext(seed: number): { hand: Hand; context: WinCircumstanceContext } {
  const rng = mulberry32(seed)
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng.next() * arr.length)]!
  const used = new Set<TileInstanceId>()
  const melds: Meld[] = []

  const meldCount = Math.floor(rng.next() * 3) // 0..2
  for (let i = 0; i < meldCount; i++) {
    const typeId = pick(ORDERED_STANDARD_TYPE_IDS)
    const ids: TileInstanceId[] = []
    for (let inst = 0; inst < TILE_TYPE_BY_ID.length && ids.length < 3; inst++) {
      if (typeIdOfInstance(inst) === typeId && !used.has(inst)) ids.push(inst)
    }
    if (ids.length === 3) {
      ids.forEach((id) => used.add(id))
      melds.push({ id: `pung${i}`, kind: 'pung', exposure: 'exposed', tiles: ids, ownerSeat: 0 })
    }
  }

  const meldTileCount = melds.reduce((sum, m) => sum + m.tiles.length, 0)
  const concealedTarget = Math.max(1, 13 - meldTileCount)
  const concealedTiles: TileInstanceId[] = []
  for (let attempts = 0; concealedTiles.length < concealedTarget && attempts < 500; attempts++) {
    const typeId = pick(ORDERED_STANDARD_TYPE_IDS)
    let id: TileInstanceId | undefined
    for (let inst = 0; inst < TILE_TYPE_BY_ID.length; inst++) {
      if (typeIdOfInstance(inst) === typeId && !used.has(inst)) {
        id = inst
        break
      }
    }
    if (id === undefined) continue
    used.add(id)
    concealedTiles.push(id)
  }

  const hand: Hand = { ...emptyHand(), concealedTiles, melds }
  const winds = ['east', 'south', 'west', 'north'] as const
  const context: WinCircumstanceContext = {
    prevailingWind: rng.next() < 0.7 ? pick(winds) : undefined,
    seatWind: rng.next() < 0.7 ? pick(winds) : undefined,
  }
  return { hand, context }
}

describe('invariant: bestCaseTotal >= crediblePointsTotal', () => {
  it('holds across 500 random hands regardless of the two walks\' different comparators (item E1, decisions.md #57)', () => {
    for (let seed = 0; seed < 500; seed++) {
      const { hand, context } = randomHandAndContext(seed)
      const result = computeRouteToPoints(hand, context)
      expect(
        result.bestCaseTotal,
        `seed ${seed}: bestCaseTotal (${result.bestCaseTotal}) < crediblePointsTotal (${result.crediblePointsTotal})`,
      ).toBeGreaterThanOrEqual(result.crediblePointsTotal)
    }
  })
})

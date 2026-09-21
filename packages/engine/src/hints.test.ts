import { describe, expect, it } from 'vitest'
import { chooseDiscard, rankDiscards } from './bots/policy.js'
import { computeBestMoveHint, computeHandPlan, computeRouteToPoints, deriveOneLinerReason } from './hints.js'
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

  // KICKOFF-phase10-strategy-coach.md's own live hand: a 2C triplet, a 5B
  // pair, eight isolated tiles. Only surviving consumer is the Practice-mode
  // test below (its own former non-Practice fixtures tested the removed
  // route-lean/tie-break apparatus — decisions.md #58).
  function kickoffLiveHand(): TileInstanceId[] {
    return [
      ...idsFor('C1', 1), ...idsFor('C2', 3), ...idsFor('C6', 1), ...idsFor('C9', 1),
      ...idsFor('D4', 1),
      ...idsFor('B3', 1), ...idsFor('B5', 2), ...idsFor('B8', 1),
      ...idsFor('WE', 1), ...idsFor('WS', 1), ...idsFor('WN', 1),
    ]
  }

  it('uses only standard-hand completion when producing a Practice hint', () => {
    const hand = handWith(kickoffLiveHand())
    const hint = computeBestMoveHint(hand, {}, 'practice')!
    expect(hint.routeTable.map((route) => route.shape)).toEqual(['standard'])
    expect(hint.headline).toMatch(/four groups and a pair/i)
    expect(hint.features.map((feature) => `${feature.title} ${feature.detail}`).join(' ')).not.toMatch(/8 points|fan|Seven Pairs|Thirteen Orphans/i)
    expect(hint.recommendedDiscard).toBe(chooseDiscard(hand, {}, 'practice'))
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

  it('does not mention a special shape when no non-Standard route is viable', () => {
    // tenpaiPlusIsolated is a plain standard-shape hand with no real pair
    // structure — Seven Pairs/Thirteen Orphans should sit far outside the
    // viable margin, so no route-flexibility feature should appear.
    const hint = computeBestMoveHint(handWith(tenpaiPlusIsolated()))!
    expect(hint.features.some((f) => /Seven Pairs|Thirteen Orphans/.test(`${f.title} ${f.detail}`))).toBe(false)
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

})

describe('computeHandPlan', () => {
  it('pre-tenpai: empty waits, no locked-in fans without melds', () => {
    const hand = handWith([...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1)])
    const plan = computeHandPlan(hand)
    expect(plan.shanten.shanten).toBeGreaterThan(0)
    expect(plan.waits).toEqual([])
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

  // docs/rules/decisions.md #61: lockedInFansFromMelds had its own copy of
  // the kong-count logic, never suppressing Two Melded Kongs (57) / Melded
  // Kong (74) under Three/Four Kongs — same bug as score-hand.ts's detectors,
  // independently present here since this function doesn't go through
  // decomposeHand/scoreHandDetailed at all. Fixed by running its raw
  // candidates through the same resolveFanConflicts score-hand.ts uses,
  // instead of a second copy of the exclusion decision.
  it('pre-tenpai: 3 melded kongs lock in Three Kongs, not Two Melded Kongs or Melded Kong', () => {
    const kongs: Meld[] = [
      { id: '0-0', kind: 'kong', exposure: 'exposed', kongSource: 'exposedFromDiscard', tiles: idsFor('C2', 4), ownerSeat: 0 },
      { id: '0-1', kind: 'kong', exposure: 'exposed', kongSource: 'exposedFromDiscard', tiles: idsFor('B4', 4), ownerSeat: 0 },
      { id: '0-2', kind: 'kong', exposure: 'exposed', kongSource: 'exposedFromDiscard', tiles: idsFor('D6', 4), ownerSeat: 0 },
    ]
    const hand: Hand = { ...emptyHand(), concealedTiles: [...idsFor('C1', 1), ...idsFor('C4', 1)], melds: kongs }
    const plan = computeHandPlan(hand)
    expect(plan.lockedInFans).toContainEqual({ fanId: 17, count: 1 })
    const lockedInIds = plan.lockedInFans.map((f) => f.fanId)
    expect(lockedInIds).not.toContain(57)
    expect(lockedInIds).not.toContain(74)
  })

  it('tenpai: real waits are returned, and the fans common to every wait are locked in', () => {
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
    // Two Dragon Pungs (54) applies to every wait/method — genuinely locked in.
    expect(plan.lockedInFans).toContainEqual({ fanId: 54, count: 1 })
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
  // Pass C (decisions.md #56)/Hand Coach v1 (decisions.md #58) structural
  // fixture — concealed, no melds, 1m2m3m4m5m6m 6p7p 1s7s8s South West
  // RedDragon: two of Pure Straight's three straight chows (123, 456) sit
  // complete in Characters, the third (789) untouched. Asserts Pure Straight
  // appears as an unranked opportunity row with correct current evidence
  // (points, tiles already held via tilesNeeded, and — since it's a real
  // discrete count for this family — a completionProbability > 0) and its
  // missing requirement (789 Characters). Deliberately does NOT assert a
  // recommended or guaranteed route to 8: this result carries no ranking,
  // selection, or reachability claim at all (RouteToPointsResult's own doc
  // comment).
  it('lists Pure Straight as a structural opportunity with its current evidence and missing requirement, making no route claim', () => {
    const hand = handWith([
      ...idsFor('C1', 1), ...idsFor('C2', 1), ...idsFor('C3', 1), ...idsFor('C4', 1), ...idsFor('C5', 1), ...idsFor('C6', 1),
      ...idsFor('D6', 1), ...idsFor('D7', 1),
      ...idsFor('B1', 1), ...idsFor('B7', 1), ...idsFor('B8', 1),
      ...idsFor('WS', 1), ...idsFor('WW', 1), ...idsFor('DR', 1),
    ])
    const result = computeRouteToPoints(hand)
    const pureStraight = result.candidates.find((c) => c.fanId === 28)
    expect(pureStraight).toBeDefined()
    expect(pureStraight!.points).toBe(16)
    expect(pureStraight!.status).toBe('inProgress')
    expect(pureStraight!.tilesNeeded).toEqual({ kind: 'acquire', tiles: ['C7', 'C8', 'C9'] })
    expect(pureStraight!.completionProbability).toBeGreaterThan(0)
    // No result-level field claims this candidate is reachable, credible, or
    // recommended — RouteToPointsResult has none left to make that claim.
    expect(Object.keys(result)).toEqual(['candidates', 'lockedInPoints'])
  })

})

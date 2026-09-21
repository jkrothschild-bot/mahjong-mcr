import { describe, expect, it } from 'vitest'
import { resolveFanConflicts, scoreHand, scoreHandDetailed } from './score-hand.js'
import { computeSettlement } from './settlement.js'
import type { Meld } from '../meld.js'
import { TILE_TYPE_BY_ID, typeIdOfInstance, type TileTypeId } from '../tiles.js'

function idsFor(typeId: TileTypeId, count: number): number[] {
  const ids: number[] = []
  for (let i = 0; i < TILE_TYPE_BY_ID.length && ids.length < count; i++) {
    if (typeIdOfInstance(i) === typeId) ids.push(i)
  }
  if (ids.length < count) throw new Error(`Not enough tiles of type ${typeId} (wanted ${count})`)
  return ids
}

function pungMeld(id: string, tiles: number[]): Meld {
  return { id, kind: 'pung', exposure: 'exposed', tiles, ownerSeat: 0 }
}

function concealedKongMeld(id: string, tiles: number[]): Meld {
  return { id, kind: 'kong', exposure: 'concealed', kongSource: 'concealed', tiles, ownerSeat: 0 }
}

function meldedKongMeld(id: string, tiles: number[]): Meld {
  return { id, kind: 'kong', exposure: 'exposed', kongSource: 'exposedFromDiscard', tiles, ownerSeat: 0 }
}

function concealedPungMeld(id: string, tiles: number[]): Meld {
  return { id, kind: 'pung', exposure: 'concealed', tiles, ownerSeat: 0 }
}

describe('resolveFanConflicts', () => {
  it('drops the lower-scoring fan of a real conflicting pair (Big Four Winds vs Big Three Winds)', () => {
    // fan 1 (Big Four Winds, 88) excludes fan 38 (Big Three Winds, 12) —
    // real pair from exclusions.ts, even though fan 38 has no detector yet.
    const resolved = resolveFanConflicts([
      { fanId: 1, count: 1 },
      { fanId: 38, count: 1 },
    ])
    expect(resolved).toEqual([{ fanId: 1, count: 1 }])
  })

  it('leaves non-conflicting fans untouched', () => {
    const resolved = resolveFanConflicts([
      { fanId: 3, count: 1 }, // All Green
      { fanId: 5, count: 1 }, // Four Kongs — no exclusion between these two
    ])
    expect(resolved).toHaveLength(2)
  })

  it('resolves a chain of conflicts (both pairs conflicting)', () => {
    // 77/78/79 (the three wait types) are all mutually exclusive.
    const resolved = resolveFanConflicts([
      { fanId: 77, count: 1 },
      { fanId: 78, count: 1 },
      { fanId: 79, count: 1 },
    ])
    // All three have equal points (1 each); resolution should collapse to exactly one.
    expect(resolved).toHaveLength(1)
  })
})

describe('scoreHand', () => {
  it('scores a real Big Four Winds hand at 88+6, since a simple-tile pair unavoidably also triggers Half Flush', () => {
    // Pair is a simple tile (C5, neither terminal nor honor) so this hand
    // does NOT also incidentally satisfy All Terminals and Honors (fan 18)
    // — see exclusions.ts's comment on why [1, 18] isn't a blanket
    // exclusion. But a suited pair alongside 4 honor-only sets means this
    // hand is unavoidably also "one suit (the pair) combined with honor
    // tiles" — Half Flush (fan 50) — for ANY suited pair choice, so rather
    // than chase a fully clean isolation, this test just verifies the
    // correct combined total.
    const melds = [
      pungMeld('0-0', idsFor('WE', 3)),
      pungMeld('0-1', idsFor('WS', 3)),
      pungMeld('0-2', idsFor('WW', 3)),
      pungMeld('0-3', idsFor('WN', 3)),
    ]
    const concealedTiles = idsFor('C5', 2)
    const result = scoreHand({ concealedTiles, melds })
    expect(result.basicPoints).toBe(94)
    expect(result.fanMatches.map((m) => m.fanId).sort()).toEqual([1, 50])
  })

  it('falls back to Chicken Hand (8 pts) when no other fan matches', () => {
    // A deliberately "boring" hand, immune to every fan implemented so far
    // (now including the full 4/2/1-point tiers): 3 chows scattered across
    // suits with no shared rank, no same-suit shift, and none touching a
    // terminal (avoids the whole Double/Triple/Straight/Terminal-Chow
    // family and Outside Hand); one pung of a plain non-terminal odd simple
    // tile (avoids Pung of Terminals or Honors, Double Pung, All Even
    // Pungs); a lone dragon PAIR, not pung, to kill No Honors (76) without
    // tripping any dragon-pung fan or Pung of Terminals/Honors (which only
    // counts pungs, not pairs); all 3 suits used (kills One Voided Suit,
    // Half/Full Flush). Since M2 session 8, a hand matching nothing else
    // falls back to fan 43 (Chicken Hand) rather than scoring literal 0 —
    // real rulebook behavior (§3.8.1 p.16), not a simplification. (This
    // hand has already been rebuilt twice as new batches started
    // legitimately matching the previous one — a good sign the pipeline
    // works across batches, but it means this test needs a tile set immune
    // to *every* fan implemented so far, not just the ones that existed
    // when it was last written.)
    const concealedTiles = [
      ...idsFor('C3', 1), ...idsFor('C4', 1), ...idsFor('C5', 1),
      ...idsFor('D5', 1), ...idsFor('D6', 1), ...idsFor('D7', 1),
      ...idsFor('B2', 1), ...idsFor('B3', 1), ...idsFor('B4', 1),
      ...idsFor('B7', 3),
      ...idsFor('DR', 2),
    ]
    expect(concealedTiles.length).toBe(14)
    const result = scoreHand({ concealedTiles, melds: [] })
    expect(result.basicPoints).toBe(8)
    expect(result.fanMatches).toEqual([{ fanId: 43, count: 1 }])
  })

  it('scores a Thirteen Orphans hand at 88 points via the special-shape path', () => {
    const concealedTiles = [
      ...idsFor('C1', 1), ...idsFor('C9', 1), ...idsFor('D1', 1), ...idsFor('D9', 1),
      ...idsFor('B1', 1), ...idsFor('B9', 1),
      ...idsFor('WE', 1), ...idsFor('WS', 1), ...idsFor('WW', 1), ...idsFor('WN', 1),
      ...idsFor('DR', 1), ...idsFor('DG', 1), ...idsFor('DW', 2),
    ]
    const result = scoreHand({ concealedTiles, melds: [] })
    expect(result.basicPoints).toBe(88)
    expect(result.fanMatches).toEqual([{ fanId: 7, count: 1 }])
  })

  it('scores a real All Honors hand at 64+6, since a 4-pung all-honor hand can never avoid every honor-count fan', () => {
    // Only 7 honor types exist (4 winds + 3 dragons), and since a pung uses
    // 3 of a type's 4 copies, a 4-pung-plus-pair all-honor hand always uses
    // exactly 5 DISTINCT honor types (4 pung-types + 1 pair-type — the pair
    // can never reuse a pung's type, since only 1 copy would be left).
    // That forces the wind/dragon pung split among the 4 sets into one of
    // (1,3), (2,2), (3,1), (4,0) windPungs/dragonPungs — and EVERY one of
    // those hits some other honor-family fan (3 dragon pungs = Big Three
    // Dragons 88pts; 3 or 4 wind pungs = Big Three/Four Winds; only the
    // (2,2) split's forced overlap is mild: exactly 2 dragon pungs always
    // also satisfies Two Dragon Pungs, fan 54, 6pts). So rather than chase
    // an impossible full isolation, this uses the mildest unavoidable
    // split and verifies the correct combined total. All 4 sets are
    // exposed melds here (not split concealed/exposed) specifically to
    // avoid ALSO tripping Two Concealed Pungs (66, 2pts) — that overlap
    // isn't a universal fact about All Honors (melding is a free choice),
    // just an easily-avoided artifact of how this fixture is built.
    const melds = [
      pungMeld('0-0', idsFor('WE', 3)),
      pungMeld('0-1', idsFor('WS', 3)),
      pungMeld('0-2', idsFor('DR', 3)),
      pungMeld('0-3', idsFor('DG', 3)),
    ]
    const concealedTiles = idsFor('WW', 2)
    expect(concealedTiles.length).toBe(2)
    const result = scoreHand({ concealedTiles, melds })
    expect(result.basicPoints).toBe(70)
    expect(result.fanMatches.map((m) => m.fanId).sort()).toEqual([11, 54])
  })

  it('correctly stacks All Honors, Four Concealed Pungs, and the forced Two Dragon Pungs overlap', () => {
    // Same (2,2) wind/dragon split as above (see its comment for why this
    // is the mildest achievable honor-family overlap), fully concealed this
    // time so Four Concealed Pungs (fan 12) also applies — three
    // legitimately co-occurring fans, no bug.
    const concealedTiles = [
      ...idsFor('WE', 3), ...idsFor('WS', 3), ...idsFor('DR', 3), ...idsFor('DG', 3),
      ...idsFor('WW', 2),
    ]
    expect(concealedTiles.length).toBe(14)
    const result = scoreHand({ concealedTiles, melds: [] })
    expect(result.basicPoints).toBe(134)
    expect(result.fanMatches.map((m) => m.fanId).sort()).toEqual([11, 12, 54])
  })

  it('scores a real Quadruple Chow hand (48-point tier), picking the max across decomposeHand\'s multiple valid parses', () => {
    // This tile multiset also has other valid decompositions (e.g.
    // pung+chow+pung+pung) that decomposeHand will find alongside the
    // "4 identical chows" parse — scoreHand must pick whichever scores
    // highest, not just the first one found.
    //
    // The pair choice here is an unavoidable three-way tradeoff: Quadruple
    // Chow's own definition never constrains the pair, so it's either (a)
    // the SAME suit as the 4 chows, triggering Full Flush (+24 — the worst
    // option), (b) an HONOR tile, triggering Half Flush (+6), or (c), used
    // here, a DIFFERENT suit's simple tile, which unavoidably also
    // satisfies All Chows (63 — the pair isn't honor, and all 4 real sets
    // are chows) and One Voided Suit (75 — exactly 2 suits used) for a
    // minimal +3. This is the smallest achievable combined total, not a
    // bug — same "verify the correct combined total" approach as the All
    // Honors test above, since a fully isolated Quadruple Chow hand doesn't
    // exist.
    const concealedTiles = [...idsFor('C1', 4), ...idsFor('C2', 4), ...idsFor('C3', 4), ...idsFor('D5', 2)]
    expect(concealedTiles.length).toBe(14)
    const result = scoreHand({ concealedTiles, melds: [] })
    expect(result.basicPoints).toBe(51)
    expect(result.fanMatches.map((m) => m.fanId).sort()).toEqual([14, 63, 75])
  })

  it('scores Seven Shifted Pairs at 88 alone, not 88+24 or more, once its unavoidable structural implications are excluded', () => {
    // Ranks 1-7 (not 2-8) specifically: touching the terminal (rank 1)
    // keeps this hand out of All Simples (68) territory, so the only
    // structural freebie left is No Honors (76) — genuinely unavoidable,
    // since honor tiles have no rank and can never form a consecutive-pair
    // run — excluded via exclusions.ts's [6, 76] (added this session), on
    // top of the pre-existing [6, 19] (Seven Pairs).
    const concealedTiles = [
      ...idsFor('D1', 2), ...idsFor('D2', 2), ...idsFor('D3', 2), ...idsFor('D4', 2),
      ...idsFor('D5', 2), ...idsFor('D6', 2), ...idsFor('D7', 2),
    ]
    expect(concealedTiles.length).toBe(14)
    const result = scoreHand({ concealedTiles, melds: [] })
    expect(result.basicPoints).toBe(88)
    expect(result.fanMatches).toEqual([{ fanId: 6, count: 1 }])
  })

  // docs/rules/decisions.md #28 (and #20's note): a dedicated, deterministic
  // isolation test for exclusions.ts's [46,80] pair, since the validation
  // harness's 1200-hand sample was found to have ZERO clean occurrences of
  // it — every harness hit was actually item #13's separate ambiguity
  // (fan 45/46 textual overlap on a plain last-discard win), not this pair.
  // Constructs the ONE path that can isolate it cleanly: a concealed kong,
  // won by self-draw on that kong's own replacement tile (fan 46's
  // `wonOnKongReplacement` branch, which requires winMethod === 'selfDraw'
  // by construction — exactly fan 80's own definition).
  it('scores Out with Replacement Tile alone, not stacked with Self-Drawn, on a kong-replacement self-draw win', () => {
    const concealedTiles = [...idsFor('D8', 2), ...idsFor('C2', 1), ...idsFor('C3', 1), ...idsFor('C4', 1), ...idsFor('D6', 3), ...idsFor('B3', 1), ...idsFor('B4', 1), ...idsFor('B5', 1)]
    expect(concealedTiles.length).toBe(11)
    const kong = concealedKongMeld('0-0', idsFor('WE', 4))
    const result = scoreHand({
      concealedTiles,
      melds: [kong],
      winMethod: 'selfDraw',
      wonOnKongReplacement: true,
    })
    // Concealed Kong (67, 2pts), Pung of Terminals or Honors (73, 1pt — the
    // East wind kong, with no prevailingWind/seatWind set here to exclude
    // it), Fully Concealed Hand (56, 4pts — the hand is fully concealed
    // aside from the concealed kong, which per §3.6.8 doesn't break
    // concealment; docs/rules/decisions.md #30(b)/#33), and Two Concealed
    // Pungs (66, 2pts — the D6 concealed pung plus the WE concealed kong,
    // per fan 66's own Appendix example combining a pung and a kong;
    // docs/rules/decisions.md #30(c)/#33) are unavoidable structural
    // freebies of this hand shape, not part of what this test is isolating.
    // What matters: fan 46 present, fan 80 (Self-Drawn) absent even though
    // winMethod really is 'selfDraw' — suppressed by the pre-existing
    // [56,80] exclusion once fan 56 correctly fires.
    const fanIds = result.fanMatches.map((m) => m.fanId).sort()
    expect(fanIds).toEqual([46, 56, 66, 67, 73])
    expect(fanIds).not.toContain(80)
  })
})

// scoreHandDetailed reports WHICH candidate parse scoreHand ended up
// scoring, so the board can lay a revealed winning hand out in its real
// groups. It was always computed and thrown away; nothing about candidate
// generation or selection changed.
describe('scoreHandDetailed', () => {
  // The guarantee that matters most. If these two ever disagree, every
  // rulebook fixture and the PyMahjongGB cross-check are testing a different
  // code path from the one the app actually runs.
  it.each([
    ['Big Four Winds', { concealedTiles: idsFor('C5', 2), melds: [pungMeld('0-0', idsFor('WE', 3)), pungMeld('0-1', idsFor('WS', 3)), pungMeld('0-2', idsFor('WW', 3)), pungMeld('0-3', idsFor('WN', 3))] }],
    ['Seven Shifted Pairs', { concealedTiles: [...idsFor('D1', 2), ...idsFor('D2', 2), ...idsFor('D3', 2), ...idsFor('D4', 2), ...idsFor('D5', 2), ...idsFor('D6', 2), ...idsFor('D7', 2)], melds: [] }],
    ['no valid win at all', { concealedTiles: idsFor('C1', 3), melds: [] }],
  ])('scores %s identically to scoreHand', (_label, params) => {
    const narrow = scoreHand(params)
    const { winningShape, ...detailed } = scoreHandDetailed(params)
    expect(detailed).toEqual(narrow)
  })

  it('exposes no extra keys on scoreHand — the fixture suite asserts its exact shape', () => {
    const result = scoreHand({ concealedTiles: idsFor('C1', 3), melds: [] })
    expect(Object.keys(result).sort()).toEqual(['basicPoints', 'fanMatches'])
  })

  it('reports the standard parse that was scored, covering the concealed tiles only', () => {
    // One meld, so decomposeHand needs 3 more sets plus a pair from the
    // concealed tiles — and must NOT echo the meld back in `sets`.
    const melds = [pungMeld('0-0', idsFor('WE', 3))]
    const concealedTiles = [
      ...idsFor('C1', 1), ...idsFor('C2', 1), ...idsFor('C3', 1),
      ...idsFor('D4', 1), ...idsFor('D5', 1), ...idsFor('D6', 1),
      ...idsFor('B7', 1), ...idsFor('B8', 1), ...idsFor('B9', 1),
      ...idsFor('DR', 2),
    ]
    const { winningShape } = scoreHandDetailed({ concealedTiles, melds })

    expect(winningShape?.specialShape).toBeNull()
    expect(winningShape?.decomposition?.pair).toBe('DR')
    expect(winningShape?.decomposition?.sets).toHaveLength(3)
  })

  it('reports sevenPairs rather than a decomposition when the pairs shape is what scored', () => {
    const concealedTiles = [
      ...idsFor('D1', 2), ...idsFor('D2', 2), ...idsFor('D3', 2), ...idsFor('D4', 2),
      ...idsFor('D5', 2), ...idsFor('D6', 2), ...idsFor('D7', 2),
    ]
    const { winningShape } = scoreHandDetailed({ concealedTiles, melds: [] })

    expect(winningShape?.specialShape).toBe('sevenPairs')
    expect(winningShape?.decomposition).toBeNull()
  })

  it('reports no shape when nothing scored', () => {
    expect(scoreHandDetailed({ concealedTiles: idsFor('C1', 3), melds: [] }).winningShape).toBeNull()
  })
})

// End-to-end proof that the knitted-shape fix (docs/rules/decisions.md
// #19/#20) reaches scoreHand, not just isWinningHand — these hands were
// unscoreable at all (basicPoints: 0, no Chicken Hand floor) before
// win-detection.ts gained isHonorsAndKnittedTiles/knittedStraightRemainders.
describe('scoreHand — knitted-tile shapes (fans 20/34/35) reach real scoring, not just isWinningHand', () => {
  it('scores a Greater Honors and Knitted Tiles hand (fan 20, 24 pts)', () => {
    const concealedTiles = [
      ...idsFor('WE', 1), ...idsFor('WS', 1), ...idsFor('WW', 1), ...idsFor('WN', 1),
      ...idsFor('DR', 1), ...idsFor('DG', 1), ...idsFor('DW', 1),
      ...idsFor('B1', 1), ...idsFor('B4', 1), ...idsFor('B7', 1),
      ...idsFor('C2', 1), ...idsFor('C5', 1), ...idsFor('C8', 1),
      ...idsFor('D3', 1),
    ]
    const result = scoreHand({ concealedTiles, melds: [] })
    expect(result.fanMatches).toContainEqual({ fanId: 20, count: 1 })
    expect(result.basicPoints).toBeGreaterThanOrEqual(24)

    const { winningShape } = scoreHandDetailed({ concealedTiles, melds: [] })
    expect(winningShape?.specialShape).toBe('honorsAndKnittedTiles')
    expect(winningShape?.decomposition).toBeNull()
  })

  it('scores a Lesser Honors and Knitted Tiles hand (fan 34, 12 pts)', () => {
    const concealedTiles = [
      ...idsFor('WE', 1), ...idsFor('WS', 1), ...idsFor('WW', 1),
      ...idsFor('DR', 1), ...idsFor('DG', 1),
      ...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1),
      ...idsFor('D2', 1), ...idsFor('D5', 1), ...idsFor('D8', 1),
      ...idsFor('B3', 1), ...idsFor('B6', 1), ...idsFor('B9', 1),
    ]
    const result = scoreHand({ concealedTiles, melds: [] })
    expect(result.fanMatches).toContainEqual({ fanId: 34, count: 1 })
    expect(result.basicPoints).toBeGreaterThanOrEqual(12)
  })

  it('scores a Knitted Straight hand (fan 35, 12 pts) — App.1 p.35\'s own worked-example pattern', () => {
    const concealedTiles = [
      ...idsFor('D1', 1), ...idsFor('D4', 1), ...idsFor('D7', 1),
      ...idsFor('C2', 1), ...idsFor('C5', 1), ...idsFor('C8', 1),
      ...idsFor('B3', 1), ...idsFor('B6', 1), ...idsFor('B9', 1),
      ...idsFor('WE', 3),
      ...idsFor('C1', 2),
    ]
    const result = scoreHand({ concealedTiles, melds: [] })
    expect(result.fanMatches).toContainEqual({ fanId: 35, count: 1 })
    expect(result.basicPoints).toBeGreaterThanOrEqual(12)

    const { winningShape } = scoreHandDetailed({ concealedTiles, melds: [] })
    expect(winningShape?.specialShape).toBe('knittedStraight')
    // The remainder decomposition (pung of East + pair of C1) — NOT null,
    // unlike every other special shape (see types.ts's WinningShape comment).
    expect(winningShape?.decomposition).toEqual({ pair: 'C1', sets: [{ type: 'pung', tiles: ['WE', 'WE', 'WE'] }] })
  })

  // A Knitted Straight candidate's decomposition covers only the 0-1 real
  // sets left over after the 9 knitted tiles are set aside — allSets() never
  // sees the other 3 (knitted) sets at all. Found via the validation harness
  // (targeted-35): several "whole-hand universal" detectors trusted `sets`
  // to be the complete 4-set picture and fired incorrectly on an empty or
  // 1-element list (docs/rules/decisions.md #20). Each of the 7 below was
  // fixed with a `sets.length !== 4` guard; this hand structurally can NEVER
  // legitimately qualify for any of them (the knitted portion always
  // includes non-terminal middle-rank tiles), so none should ever fire.
  it('does not let a Knitted Straight hand falsely trigger whole-hand-universal fans', () => {
    const concealedTiles = [
      ...idsFor('D1', 1), ...idsFor('D4', 1), ...idsFor('D7', 1),
      ...idsFor('C2', 1), ...idsFor('C5', 1), ...idsFor('C8', 1),
      ...idsFor('B3', 1), ...idsFor('B6', 1), ...idsFor('B9', 1),
      ...idsFor('WE', 3),
      ...idsFor('C1', 2),
    ]
    const result = scoreHand({ concealedTiles, melds: [] })
    const falselyVulnerable = [8, 11, 18, 21, 31, 49, 63] // All Terminals, All Honors, All Terminals and Honors, All Even Pungs, All Fives, All Pungs, All Chows
    for (const fanId of falselyVulnerable) {
      expect(result.fanMatches).not.toContainEqual({ fanId, count: 1 })
    }
  })

  // REGRESSION FIXTURE (docs/rules/decisions.md #36) — the whole-hand
  // consequence of fans-1.ts's old `!ctx.winningTile` guard treating physical
  // instance 0 as absent.
  //
  // This is the case that mattered: the hand below is worth exactly 8 with its
  // Single Wait and exactly 7 without, and moves.ts's canDeclareWin gates on
  // `basicPoints >= MINIMUM_POINTS_TO_WIN`. So the identical hand used to be a
  // legal win or an illegal one purely by which physical copy of C1 won it.
  it('scores the same hand identically whichever physical copy is the winning tile', () => {
    const c1 = idsFor('C1', 2)
    // Three exposed pungs + one CONCEALED pung (plain tiles) + the pair. The
    // fourth set is deliberately left concealed so Melded Hand (53) doesn't
    // fire — it excludes Single Wait via exclusions.ts's [53,79], which would
    // mask the bug this fixture exists to pin.
    const concealedTiles = [...c1, ...idsFor('C7', 3)]
    const melds = [
      pungMeld('m0', idsFor('B2', 3)),
      pungMeld('m1', idsFor('B8', 3)),
      pungMeld('m2', idsFor('D4', 3)),
    ]
    const shared = { concealedTiles, melds, winMethod: 'discard' as const }

    // All Pungs (6) + No Honors (1) + Single Wait (1) = 8 — a legal win,
    // whichever copy of C1 completed it.
    expect(scoreHand({ ...shared, winningTile: c1[1] }).basicPoints).toBe(8)
    expect(scoreHand({ ...shared, winningTile: c1[0] }).basicPoints).toBe(8)
  })

  it('a Knitted Straight hand is no longer stuck at Chicken Hand\'s 8-point floor', () => {
    // Before the fix, isWinningHand was false for this exact hand, so it
    // couldn't even be declared a win. Sanity-check the floor didn't just
    // silently swallow it into a low Chicken Hand score instead.
    const concealedTiles = [
      ...idsFor('D1', 1), ...idsFor('D4', 1), ...idsFor('D7', 1),
      ...idsFor('C2', 1), ...idsFor('C5', 1), ...idsFor('C8', 1),
      ...idsFor('B3', 1), ...idsFor('B6', 1), ...idsFor('B9', 1),
      ...idsFor('WE', 3),
      ...idsFor('C1', 2),
    ]
    const result = scoreHand({ concealedTiles, melds: [] })
    expect(result.fanMatches).not.toContainEqual({ fanId: 43, count: 1 }) // Chicken Hand
  })
})

// docs/rules/decisions.md #61: Three Kongs (17) and Four Kongs (5) were
// stacking with the kong-COUNT fans they supersede (Melded Kong 74, Two
// Melded Kongs 57, Concealed Kong 67, Two Concealed Kongs 48) — fixed via
// exclusions.ts's new [17,*]/[5,*] pairs, not by changing any detector.
describe('Three Kongs / Four Kongs supersede the kong-count fans (docs/rules/decisions.md #61)', () => {
  // The reported bug hand: 3 kongs (2 melded — C1/B1 — and 1 concealed —
  // D5), 1 melded pung (B7), pair (D3), won self-drawn on the concealed
  // kong's own replacement tile. All 4 sets live in `melds` (kongs and an
  // exposed pung are never part of decomposeHand's concealed-side search),
  // so `concealedTiles` is just the pair, with the winning tile being its
  // second copy (a tanki/single wait on the pair — §3.8.1 fan 79).
  it('scores the reported bug hand at 52 (not 59), with Two Melded Kongs and Concealed Kong both absent', () => {
    const pair = idsFor('D3', 2)
    const melds = [
      meldedKongMeld('m0', idsFor('C1', 4)),
      meldedKongMeld('m1', idsFor('B1', 4)),
      concealedKongMeld('m2', idsFor('D5', 4)),
      pungMeld('m3', idsFor('B7', 3)),
    ]
    const result = scoreHand({
      concealedTiles: pair,
      melds,
      winMethod: 'selfDraw',
      wonOnKongReplacement: true,
      winningTile: pair[1],
    })
    // Three Kongs (17, 32) + Out with Replacement Tile (46, 8) + All Pungs
    // (49, 6) + Double Pung (65, 2 — rank 1 pungs in Characters AND Bamboo)
    // + Pung of Terminals or Honors ×2 (73, 2 — the two rank-1 kongs; D5/B7
    // are simples) + No Honors (76, 1) + Single Wait (79, 1) = 52. Matches
    // the fix prompt's "53" once its +1 Flower Tile is added back — flowers
    // are scored separately via settlement.ts's flowerPoints, never as part
    // of scoreHand's own fanMatches/basicPoints (see fans-1.ts's fan-81
    // comment).
    expect(result.basicPoints).toBe(52)
    const fanIds = result.fanMatches.map((m) => m.fanId).sort((a, b) => a - b)
    expect(fanIds).toEqual([17, 46, 49, 65, 73, 76, 79])
    expect(fanIds).not.toContain(48) // Two Concealed Kongs
    expect(fanIds).not.toContain(57) // Two Melded Kongs
    expect(fanIds).not.toContain(67) // Concealed Kong
    expect(fanIds).not.toContain(74) // Melded Kong

    // Settlement uses the corrected total: self-drawn = (52 basic + 1
    // flower + 8) from each of the 3 opponents = 61 each, 183 total —
    // matching the fix prompt's "61 each / +183", not the buggy "67/+201".
    const settlement = computeSettlement({ winnerSeat: 0, basicPoints: result.basicPoints, flowerPoints: 1, winMethod: 'selfDraw' })
    expect(settlement.payments[1]).toBe(-61)
    expect(settlement.payments[2]).toBe(-61)
    expect(settlement.payments[3]).toBe(-61)
    expect(settlement.payments[0]).toBe(183)
  })

  it('same hand with the non-kong pung concealed instead of melded scores 54, with Two Concealed Pungs present', () => {
    const pair = idsFor('D3', 2)
    const melds = [
      meldedKongMeld('m0', idsFor('C1', 4)),
      meldedKongMeld('m1', idsFor('B1', 4)),
      concealedKongMeld('m2', idsFor('D5', 4)),
      concealedPungMeld('m3', idsFor('B7', 3)),
    ]
    const result = scoreHand({
      concealedTiles: pair,
      melds,
      winMethod: 'selfDraw',
      wonOnKongReplacement: true,
      winningTile: pair[1],
    })
    // Same 52 as above, plus Two Concealed Pungs (66, 2 — the concealed D5
    // kong plus the now-concealed B7 pung; set-helpers.ts's allSets already
    // counts a concealed kong as a concealed pung, decisions.md #30(c)/#33).
    expect(result.basicPoints).toBe(54)
    const fanIds = result.fanMatches.map((m) => m.fanId).sort((a, b) => a - b)
    expect(fanIds).toEqual([17, 46, 49, 65, 66, 73, 76, 79])
  })

  it('3 melded kongs alone score Three Kongs with no kong-count fans at all', () => {
    const pair = idsFor('C3', 2)
    const melds = [
      meldedKongMeld('m0', idsFor('C2', 4)),
      meldedKongMeld('m1', idsFor('B4', 4)),
      meldedKongMeld('m2', idsFor('D6', 4)),
      pungMeld('m3', idsFor('D9', 3)),
    ]
    const result = scoreHand({ concealedTiles: pair, melds, winMethod: 'discard', winningTile: pair[1] })
    const fanIds = result.fanMatches.map((m) => m.fanId)
    expect(fanIds).toContain(17) // Three Kongs
    expect(fanIds).not.toContain(48)
    expect(fanIds).not.toContain(57)
    expect(fanIds).not.toContain(67)
    expect(fanIds).not.toContain(74)
  })

  it('3 concealed kongs + 1 melded pung score Three Kongs + Three Concealed Pungs, not Two Concealed Kongs', () => {
    const pair = idsFor('C3', 2)
    const melds = [
      concealedKongMeld('m0', idsFor('C2', 4)),
      concealedKongMeld('m1', idsFor('B4', 4)),
      concealedKongMeld('m2', idsFor('D6', 4)),
      pungMeld('m3', idsFor('D9', 3)),
    ]
    const result = scoreHand({ concealedTiles: pair, melds, winMethod: 'selfDraw', winningTile: pair[1] })
    const fanIds = result.fanMatches.map((m) => m.fanId)
    expect(fanIds).toContain(17) // Three Kongs
    expect(fanIds).toContain(33) // Three Concealed Pungs (3 concealed kongs, 0 other concealed pungs)
    expect(fanIds).not.toContain(48) // Two Concealed Kongs
    expect(fanIds).not.toContain(57)
    expect(fanIds).not.toContain(67)
    expect(fanIds).not.toContain(74)
  })

  // NOT part of the fix: with only 2 total kongs (1 melded + 1 concealed),
  // Three/Four Kongs never fires, so this pair is untouched by the new
  // exclusions — Melded Kong (74) and Concealed Kong (67) simply add, 1+2=3.
  // mcr_EN.pdf p.17/p.39 separately state this exact composition is worth 6
  // points, not 3 — left unimplemented, recorded as open follow-up in
  // decisions.md #61 rather than guessed at here (no existing fanId can
  // represent a flat 6 under the current FanMatch/registry architecture).
  // This test pins CURRENT (unchanged) behavior so a future fix to that gap
  // is a deliberate, visible change to this assertion, not a silent one.
  it('2 kongs only (1 melded + 1 concealed) stay additive at 3, unaffected by this fix', () => {
    const pair = idsFor('C3', 2)
    const melds = [
      meldedKongMeld('m0', idsFor('C2', 4)),
      concealedKongMeld('m1', idsFor('B4', 4)),
      pungMeld('m2', idsFor('D6', 3)),
      pungMeld('m3', idsFor('D9', 3)),
    ]
    const result = scoreHand({ concealedTiles: pair, melds, winMethod: 'discard', winningTile: pair[1] })
    const fanIds = result.fanMatches.map((m) => m.fanId)
    expect(fanIds).toContain(74) // Melded Kong, 1pt
    expect(fanIds).toContain(67) // Concealed Kong, 2pts
    expect(fanIds).not.toContain(17)
    expect(fanIds).not.toContain(5)
  })

  it('Four Kongs alone scores fan 5 with no kong-count fans, while Two Concealed Pungs still applies', () => {
    const pair = idsFor('C3', 2)
    const melds = [
      meldedKongMeld('m0', idsFor('C1', 4)),
      meldedKongMeld('m1', idsFor('B1', 4)),
      concealedKongMeld('m2', idsFor('D5', 4)),
      concealedKongMeld('m3', idsFor('B7', 4)),
    ]
    const result = scoreHand({ concealedTiles: pair, melds, winMethod: 'selfDraw', winningTile: pair[1] })
    const fanIds = result.fanMatches.map((m) => m.fanId)
    expect(fanIds).toContain(5) // Four Kongs
    expect(fanIds).toContain(66) // Two Concealed Pungs (the 2 concealed kongs)
    expect(fanIds).not.toContain(17)
    expect(fanIds).not.toContain(48)
    expect(fanIds).not.toContain(57)
    expect(fanIds).not.toContain(67)
    expect(fanIds).not.toContain(74)
  })
})

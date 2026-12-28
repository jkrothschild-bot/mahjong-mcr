import { describe, expect, it } from 'vitest'
import { analyzeTenpaiCompletions, computeTenpaiCompletions, scoreCompletionScenario } from './tenpai-completions.js'
import { deriveWinLegalityContext } from './scoring/derive-context.js'
import { startHand } from './game-state.js'
import { emptyHand, type Hand } from './hand.js'
import { MINIMUM_POINTS_TO_WIN } from './scoring/derive-context.js'
import { TILE_TYPE_BY_ID, typeIdOfInstance, type TileInstanceId, type TileTypeId } from './tiles.js'

function idsFor(typeId: TileTypeId, count: number, exclude: ReadonlySet<TileInstanceId> = new Set()): TileInstanceId[] {
  const ids: TileInstanceId[] = []
  for (let i = 0; i < TILE_TYPE_BY_ID.length && ids.length < count; i++) {
    if (typeIdOfInstance(i) === typeId && !exclude.has(i)) ids.push(i)
  }
  if (ids.length < count) throw new Error(`Not enough tiles of type ${typeId} (wanted ${count})`)
  return ids
}

// Base fixture: seat 0 tenpai on a simple ryanmen (Characters 4-5, waiting
// 3 or 6), no melds, no flowers — deliberately far from any special-shape
// fan so each scenario's own situational bonus is the only thing moving the
// score, easy to isolate.
function tenpaiState(handOverrides: Partial<Hand> = {}) {
  const state = startHand({ seed: 1, handNumber: 1, prevailingWind: 'east', dealerSeat: 0 })
  const hand: Hand = {
    ...emptyHand(),
    // 3 complete pungs + 1 pair + a Characters ryanmen (4-5, waiting 3 or
    // 6) = 3*3 + 2 + 2 = 13 tiles, tenpai.
    concealedTiles: [
      ...idsFor('C4', 1), ...idsFor('C5', 1),
      ...idsFor('D1', 3), ...idsFor('D4', 3), ...idsFor('B8', 3),
      ...idsFor('B2', 2),
    ],
    ...handOverrides,
  }
  state.players[0]!.hand = hand
  return state
}

describe('computeTenpaiCompletions', () => {
  it('returns [] when the hand is not at tenpai', () => {
    const state = startHand({ seed: 1, handNumber: 1, prevailingWind: 'east', dealerSeat: 0 })
    state.players[0]!.hand = { ...emptyHand(), concealedTiles: idsFor('C1', 3) }
    expect(computeTenpaiCompletions(state, 0)).toEqual([])
  })

  it('lists every structurally completing tile type, each with real primary and additional scenarios', () => {
    const state = tenpaiState()
    const completions = computeTenpaiCompletions(state, 0)
    const tileTypes = completions.map((c) => c.tileType)
    expect(tileTypes).toContain('C3')
    expect(tileTypes).toContain('C6')

    const c3 = completions.find((c) => c.tileType === 'C3')!
    expect(c3.primary).toHaveLength(2)
    expect(c3.primary[0].winMethod).toBe('discard')
    expect(c3.primary[1].winMethod).toBe('selfDraw')
    expect(c3.additional).toHaveLength(2)
    expect(c3.additional[0].winMethod).toBe('robKong')
    expect(c3.additional[1].winMethod).toBe('selfDraw')
  })

  it('separates structural completion, score, and legal qualification: meetsMinimum tracks basicPoints against the real MCR minimum, per scenario', () => {
    const state = tenpaiState()
    const c3 = computeTenpaiCompletions(state, 0).find((c) => c.tileType === 'C3')!
    for (const s of [...c3.primary, ...c3.additional]) {
      expect(s.meetsMinimum).toBe(s.score.basicPoints >= MINIMUM_POINTS_TO_WIN)
    }
  })

  // A future turn cannot inherit an already-empty wall's last-draw bonus.
  // Only the real winning event is allowed to claim fan 44.
  it('does not carry an unrelated last-wall bonus into ordinary hypothetical turns', () => {
    const state = tenpaiState()
    state.wall = { ...state.wall, frontIndex: 1, backIndex: 0 } // drawableRemaining === 0
    const c3 = computeTenpaiCompletions(state, 0).find((c) => c.tileType === 'C3')!
    const fanIds = c3.primary[1].score.fanMatches.map((m) => m.fanId)
    expect(fanIds).not.toContain(44)
    expect(c3.primary[0].score.fanMatches.map((m) => m.fanId)).not.toContain(44)
    expect(c3.primary[0].score.fanMatches.map((m) => m.fanId)).not.toContain(45)
  })

  // Same grounding for isLastCopyOfItsKind (fan 58) — a real fact about
  // which physical copies are already visible on the table, not a
  // hypothetical toggle.
  it('grounds the primary scenarios in real visible-copy evidence (Last Tile when the other 3 copies are already visible)', () => {
    const state = tenpaiState()
    // Three of the four C3 copies already sitting in an opponent's discard
    // pile — the 4th is the only one left to complete this wait.
    state.players[1]!.discards = idsFor('C3', 3)
    const c3 = computeTenpaiCompletions(state, 0).find((c) => c.tileType === 'C3')!
    expect(c3.primary[0].score.fanMatches.map((m) => m.fanId)).toContain(58) // Last Tile
    expect(c3.primary[1].score.fanMatches.map((m) => m.fanId)).toContain(58)
  })

  it('additional[0] (robbing a kong) matches winMethod robKong for real (fan 47)', () => {
    const state = tenpaiState()
    const c3 = computeTenpaiCompletions(state, 0).find((c) => c.tileType === 'C3')!
    expect(c3.additional[0].score.fanMatches.map((m) => m.fanId)).toContain(47) // Robbing the Kong
  })

  // additional[1] is an explicitly-labelled HYPOTHETICAL — real current
  // state has no pending kong replacement, so the PRIMARY self-draw
  // scenario must not carry fan 46, while the labelled hypothetical
  // (wonOnKongReplacement: true, applied deliberately, not inferred from
  // the real action log) does.
  it('additional[1] (self-draw as a kong replacement) is a labelled hypothetical distinct from the real primary self-draw scenario', () => {
    const state = tenpaiState()
    const c3 = computeTenpaiCompletions(state, 0).find((c) => c.tileType === 'C3')!
    expect(c3.primary[1].score.fanMatches.map((m) => m.fanId)).not.toContain(46)
    expect(c3.additional[1].score.fanMatches.map((m) => m.fanId)).toContain(46) // Out with Replacement Tile
    expect(c3.additional[1].label).toMatch(/kong's replacement/i)
  })

  it('retains the exhausted structural wait separately, without inventing a fifth scoring tile', () => {
    // All 4 physical C3 tiles spoken for across two seats' discards —
    // nothing "unseen" is left to pick as the hypothetical winning
    // instance for C3 specifically, exercising pickCandidateInstance's
    // fallback path (the same edge case computeWaits already accepts:
    // structural completion doesn't guarantee wall availability).
    const c3Copies = idsFor('C3', 4)
    const state = tenpaiState()
    state.players[1]!.discards = c3Copies.slice(0, 3)
    state.players[2]!.discards = [c3Copies[3]!]
    expect(() => computeTenpaiCompletions(state, 0)).not.toThrow()
    const analysis = analyzeTenpaiCompletions(state, 0)
    expect(analysis.completions.some(c => c.tileType === 'C3')).toBe(false)
    expect(analysis.exhaustedTileTypes).toContain('C3')
  })

  // Section 5's own coverage list, items not yet exercised above:

  // "Structural completions scoring below the minimum" — same mixed-value
  // shanpon shape verified computationally elsewhere this session
  // (hints.test.ts/HandPlanTab.test.tsx): claiming C9 scores 5, a real,
  // legal-under-MCR-structure completion that still falls short of §3.9.1.1.
  it('reports a real completion scoring below the minimum as its own scenario, never withheld or reclassified', () => {
    const state = startHand({ seed: 1, handNumber: 1, prevailingWind: 'east', dealerSeat: 0 })
    state.players[0]!.hand = {
      ...emptyHand(),
      concealedTiles: [
        ...idsFor('D4', 1), ...idsFor('D5', 1), ...idsFor('D6', 1),
        ...idsFor('B7', 1), ...idsFor('B8', 1), ...idsFor('B9', 1),
        ...idsFor('DW', 3), ...idsFor('C9', 2), ...idsFor('DG', 2),
      ],
    }
    const c9 = computeTenpaiCompletions(state, 0).find((c) => c.tileType === 'C9')!
    expect(c9.primary[0].score.basicPoints).toBe(5) // Decision #67: discard completes an exposed pung.
    expect(c9.primary[0].meetsMinimum).toBe(false)
  })

  // "Contexts that change score or eligibility" / "bonus eligibility" — the
  // SAME completion, ordinarily short of the minimum, legally qualifies
  // once a real situational bonus applies: the discard-win claim above (5
  // pts) gains Last Tile Claim's own +8 (fan 45),
  // pushing it comfortably over, when the real board state supports it.
  it('a real last-discard event can flip eligibility, while the ordinary future scenario stays below eight', () => {
    const state = startHand({ seed: 1, handNumber: 1, prevailingWind: 'east', dealerSeat: 0 })
    state.players[0]!.hand = {
      ...emptyHand(),
      concealedTiles: [
        ...idsFor('D4', 1), ...idsFor('D5', 1), ...idsFor('D6', 1),
        ...idsFor('B7', 1), ...idsFor('B8', 1), ...idsFor('B9', 1),
        ...idsFor('DW', 3), ...idsFor('C9', 2), ...idsFor('DG', 2),
      ],
    }
    const ordinary = computeTenpaiCompletions(state, 0).find((c) => c.tileType === 'C9')!
    expect(ordinary.primary[0].meetsMinimum).toBe(false)

    state.wall = { ...state.wall, frontIndex: 1, backIndex: 0 } // drawableRemaining === 0
    const ordinaryFuture = computeTenpaiCompletions(state, 0).find((c) => c.tileType === 'C9')!
    expect(ordinaryFuture.primary[0].meetsMinimum).toBe(false)
    const candidate = idsFor('C9', 1, new Set(state.players[0].hand.concealedTiles))[0]!
    const actual = scoreCompletionScenario('Actual last discard', 'discard', {
      concealedTiles: [...state.players[0].hand.concealedTiles, candidate], melds: [],
      ...deriveWinLegalityContext(state, 0, 'discard', candidate),
    })
    expect(actual.score.fanMatches.map(m => m.fanId)).toContain(45)
    expect(actual.meetsMinimum).toBe(true)
  })

  // "Self-draw and discard scenarios" / "wind fans" — prevailing/seat wind
  // flow through deriveWinLegalityContext unchanged; a concealed wind pung
  // matching the seat wind is a real, scenario-independent fan (61) that
  // must appear in every scenario for this candidate, discard or self-draw.
  it('carries real wind fans through every scenario (Seat Wind, fan 61)', () => {
    const state = startHand({ seed: 1, handNumber: 1, prevailingWind: 'east', dealerSeat: 0 })
    state.players[0]!.seatWind = 'south'
    state.players[0]!.hand = {
      ...emptyHand(),
      concealedTiles: [
        ...idsFor('WS', 3), ...idsFor('C1', 3), ...idsFor('D1', 3),
        ...idsFor('B1', 2), ...idsFor('B4', 1), ...idsFor('B5', 1),
      ],
    }
    const completions = computeTenpaiCompletions(state, 0)
    expect(completions.length).toBeGreaterThan(0)
    const anyCompletion = completions[0]
    for (const s of [...anyCompletion!.primary, ...anyCompletion!.additional]) {
      expect(s.score.fanMatches.map((m) => m.fanId)).toContain(61) // Seat Wind
    }
  })

  // "Fan exclusions" — Last Tile Draw (44) and Self-Drawn (80) are a real
  // exclusions.ts pair ([44,80]); a self-draw win that is ALSO the last
  // tile of the wall structurally matches both detectors, and
  // resolveFanConflicts (score-hand.ts, already trusted/tested elsewhere)
  // must keep only the higher-scoring one (44, 8pts) — this module calls
  // scoreHand directly, so this is real conflict resolution, not a
  // hand-picked assumption about it.
  it('respects real fan exclusions on an actual last-tile draw (44 keeps, 80 drops)', () => {
    const state = tenpaiState()
    state.wall = { ...state.wall, frontIndex: 1, backIndex: 0 }
    const candidate = idsFor('C3', 1)[0]!
    const actual = scoreCompletionScenario('Actual last draw', 'selfDraw', {
      concealedTiles: [...state.players[0].hand.concealedTiles, candidate], melds: [],
      ...deriveWinLegalityContext(state, 0, 'selfDraw', candidate),
    })
    const fanIds = actual.score.fanMatches.map((m) => m.fanId)
    expect(fanIds).toContain(44)
    expect(fanIds).not.toContain(80)
  })

  // "Incomplete context never labelled exact" — this module never emits
  // the word "exact" anywhere a player would read it; every scenario is
  // either grounded in real current state or an explicitly named
  // hypothetical, so there is no separate "exact" claim to make or omit.
  it('never labels any scenario "exact" — every scenario states its own condition instead', () => {
    const state = tenpaiState()
    const c3 = computeTenpaiCompletions(state, 0).find((c) => c.tileType === 'C3')!
    for (const s of [...c3.primary, ...c3.additional]) {
      expect(s.label.toLowerCase()).not.toContain('exact')
    }
  })
})

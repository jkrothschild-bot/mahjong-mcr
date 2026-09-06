import { describe, expect, it } from 'vitest'
import { DECAY_BASE, estimateAllPungs, estimateDragonTargets, estimateFanTargets, estimateHalfFullFlush, estimatePureStraight, estimateSevenPairs, estimateSimplesAndHonors, estimateWindTargets } from './fan-targets.js'
import { emptyHand, type Hand } from './hand.js'
import type { Meld } from './meld.js'
import { mulberry32 } from './rng.js'
import { TILE_TYPE_BY_ID, typeIdOfInstance, type TileInstanceId, type TileTypeId, type Wind } from './tiles.js'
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

function handWith(concealedTiles: TileInstanceId[], melds: Meld[] = []): Hand {
  return { ...emptyHand(), concealedTiles, melds }
}

function pungMeld(id: string, typeId: TileTypeId): Meld {
  return { id, kind: 'pung', exposure: 'exposed', tiles: idsFor(typeId, 3), ownerSeat: 0 }
}

function chowMeld(id: string, typeIds: [TileTypeId, TileTypeId, TileTypeId]): Meld {
  return { id, kind: 'chow', exposure: 'exposed', tiles: typeIds.map((t) => idsFor(t, 1)[0]!), ownerSeat: 0 }
}

function kongMeld(id: string, typeId: TileTypeId): Meld {
  return { id, kind: 'kong', exposure: 'exposed', kongSource: 'exposedFromDiscard', tiles: idsFor(typeId, 4), ownerSeat: 0 }
}

describe('estimateSevenPairs', () => {
  it('returns null when the hand has any meld (structurally impossible)', () => {
    const hand = handWith([...idsFor('C1', 2), ...idsFor('C2', 2)], [pungMeld('0-0', 'D5')])
    expect(estimateSevenPairs(hand)).toBeNull()
  })

  it('reports inProgress with the singles as tilesNeeded, for a concealed hand with several pairs', () => {
    // 5 pairs + 3 singles = 13 tiles, sevenPairsShantenFromCounts: kinds=8, pairs=5 -> shanten = 6-5+0 = 1
    const hand = handWith([
      ...idsFor('C1', 2),
      ...idsFor('C2', 2),
      ...idsFor('C3', 2),
      ...idsFor('C4', 2),
      ...idsFor('C5', 2),
      ...idsFor('C6', 1),
      ...idsFor('C7', 1),
      ...idsFor('C8', 1),
    ])
    const estimate = estimateSevenPairs(hand)
    expect(estimate).not.toBeNull()
    expect(estimate!.fanId).toBe(19)
    expect(estimate!.points).toBe(24)
    expect(estimate!.status).toBe('inProgress')
    expect(estimate!.probabilityBasis).toBe('shanten')
    expect(estimate!.tilesNeeded.kind).toBe('acquire')
    expect([...estimate!.tilesNeeded.tiles].sort()).toEqual(['C6', 'C7', 'C8'])
    expect(estimate!.completionProbability).toBeCloseTo((6 - 1) / 7)
    expect(estimate!.distance).toBe(2) // shanten 1 + 1
    expect(estimate!.value).toBeCloseTo(24 * DECAY_BASE ** 2)
  })

  it('reports locked with empty tilesNeeded for a complete seven-pairs hand', () => {
    const hand = handWith([
      ...idsFor('C1', 2),
      ...idsFor('C2', 2),
      ...idsFor('C3', 2),
      ...idsFor('C4', 2),
      ...idsFor('C5', 2),
      ...idsFor('C6', 2),
      ...idsFor('C7', 2),
    ])
    const estimate = estimateSevenPairs(hand)
    expect(estimate).not.toBeNull()
    expect(estimate!.status).toBe('locked')
    expect(estimate!.tilesNeeded).toEqual({ kind: 'acquire', tiles: [] })
    expect(estimate!.completionProbability).toBe(1)
  })
})

describe('estimateHalfFullFlush', () => {
  it('returns null when melds already span more than one suit', () => {
    const hand = handWith([...idsFor('C1', 4)], [pungMeld('0-0', 'D5'), pungMeld('0-1', 'B3')])
    expect(estimateHalfFullFlush(hand)).toBeNull()
  })

  it('targets Half Flush (fan 50) once an honor tile is present, with offending other-suit tiles as tilesNeeded', () => {
    const hand = handWith([...idsFor('C1', 3), ...idsFor('C2', 3), ...idsFor('WE', 2), ...idsFor('D5', 2)])
    const estimate = estimateHalfFullFlush(hand)
    expect(estimate).not.toBeNull()
    expect(estimate!.fanId).toBe(50)
    expect(estimate!.points).toBe(6)
    expect(estimate!.probabilityBasis).toBe('heuristic')
    expect(estimate!.status).toBe('inProgress')
    expect(estimate!.tilesNeeded).toEqual({ kind: 'shed', tiles: ['D5'] })
  })

  it('targets Full Flush (fan 22) when no honors are present, and reports locked once every tile matches', () => {
    const hand = handWith([...idsFor('C1', 3), ...idsFor('C2', 3), ...idsFor('C3', 3), ...idsFor('C4', 3), ...idsFor('C5', 1)])
    const estimate = estimateHalfFullFlush(hand)
    expect(estimate).not.toBeNull()
    expect(estimate!.fanId).toBe(22)
    expect(estimate!.points).toBe(24)
    expect(estimate!.status).toBe('locked')
    expect(estimate!.tilesNeeded).toEqual({ kind: 'shed', tiles: [] })
    expect(estimate!.completionProbability).toBe(1)
  })

  it('returns null when there are no suited tiles at all toward any flush', () => {
    const hand = handWith([...idsFor('WE', 3), ...idsFor('WS', 3), ...idsFor('DR', 3), ...idsFor('DG', 3)])
    expect(estimateHalfFullFlush(hand)).toBeNull()
  })
})

describe('estimateDragonTargets', () => {
  it('returns empty when no dragon has any concealed or melded copy', () => {
    const hand = handWith([...idsFor('C1', 3), ...idsFor('C2', 3)])
    expect(estimateDragonTargets(hand)).toEqual([])
  })

  it('emits a Dragon Pung (fan 59) target for a partial dragon, no Big Three Dragons target below 2 complete', () => {
    const hand = handWith([...idsFor('DR', 2), ...idsFor('C1', 3)])
    const results = estimateDragonTargets(hand)
    expect(results).toHaveLength(1)
    expect(results[0]!.fanId).toBe(59)
    expect(results[0]!.points).toBe(2)
    expect(results[0]!.probabilityBasis).toBe('shanten')
    expect(results[0]!.status).toBe('inProgress')
    expect(results[0]!.tilesNeeded).toEqual({ kind: 'acquire', tiles: ['DR'] })
    expect(results[0]!.unitProgress).toEqual({ held: 2, of: 3 })
    expect(results[0]!.displayPrecision).toBe('exact')
    expect(results[0]!.completionProbability).toBeCloseTo(2 / 3)
  })

  // decisions.md #47: DR and DG are each a real, banked Dragon Pung unit —
  // reported as their OWN 'locked' fan-59 entries, distinct from the
  // 'inProgress' fan-59 entry for the closest remaining dragon (DW). Three
  // fan-59 entries would have been impossible before #47's fix (only the
  // single "closest incomplete" slot ever existed), so `.find` alone can no
  // longer disambiguate them — filtered by `status` instead.
  it('emits two locked Dragon Pung units, an inProgress Dragon Pung target for the closest remaining dragon, and an inProgress Big Three Dragons target once 2 are complete', () => {
    const hand = handWith([...idsFor('DW', 2)], [pungMeld('0-0', 'DR'), pungMeld('0-1', 'DG')])
    const results = estimateDragonTargets(hand)

    const lockedDragonPungs = results.filter((r) => r.fanId === 59 && r.status === 'locked')
    expect(lockedDragonPungs).toHaveLength(2)
    for (const locked of lockedDragonPungs) {
      expect(locked.points).toBe(2)
      expect(locked.tilesNeeded).toEqual({ kind: 'acquire', tiles: [] })
      expect(locked.unitProgress).toEqual({ held: 3, of: 3 })
      expect(locked.displayPrecision).toBe('exact')
      expect(locked.completionProbability).toBe(1)
    }

    const dragonPung = results.find((r) => r.fanId === 59 && r.status === 'inProgress')
    expect(dragonPung).toBeDefined()
    expect(dragonPung!.tilesNeeded).toEqual({ kind: 'acquire', tiles: ['DW'] })
    expect(dragonPung!.unitProgress).toEqual({ held: 2, of: 3 })
    expect(dragonPung!.displayPrecision).toBe('exact')
    expect(dragonPung!.completionProbability).toBeCloseTo(2 / 3)

    const bigThree = results.find((r) => r.fanId === 2)
    expect(bigThree).toBeDefined()
    expect(bigThree!.status).toBe('inProgress')
    expect(bigThree!.points).toBe(88)
    expect(bigThree!.tilesNeeded).toEqual({ kind: 'acquire', tiles: ['DW'] })
    expect(bigThree!.unitProgress).toEqual({ held: 2, of: 3 })
    expect(bigThree!.displayPrecision).toBe('exact')
    expect(bigThree!.completionProbability).toBeCloseTo(2 / 3)
  })

  it('emits a locked Big Three Dragons target and no Dragon Pung target once all three are complete', () => {
    const hand = handWith([...idsFor('C1', 1)], [pungMeld('0-0', 'DR'), pungMeld('0-1', 'DG'), pungMeld('0-2', 'DW')])
    const results = estimateDragonTargets(hand)
    expect(results).toHaveLength(1)
    expect(results[0]!.fanId).toBe(2)
    expect(results[0]!.status).toBe('locked')
    expect(results[0]!.tilesNeeded).toEqual({ kind: 'acquire', tiles: [] })
    expect(results[0]!.unitProgress).toEqual({ held: 3, of: 3 })
    expect(results[0]!.displayPrecision).toBe('exact')
    expect(results[0]!.completionProbability).toBe(1)
    expect(results[0]!.value).toBe(88)
  })

  // decisions.md #47, fixed: a complete dragon pung sitting concealed (never
  // declared as a meld, and no other dragon has any copy at all) is now
  // reported as a real, banked fan-59 unit. This test used to assert
  // `results` was EMPTY here — that was the bug: real, completed progress
  // silently vanishing instead of being banked, invisible to both this
  // function and hints.ts's lockedInFansFromMelds (melds-only).
  it('reports a locked Dragon Pung target for a complete dragon pung sitting concealed (never declared as a meld)', () => {
    const hand = handWith([...idsFor('DR', 3), ...idsFor('C1', 1)])
    const results = estimateDragonTargets(hand)
    expect(results).toEqual([
      {
        fanId: 59,
        points: 2,
        status: 'locked',
        tilesNeeded: { kind: 'acquire', tiles: [] },
        unitProgress: { held: 3, of: 3 },
        completionProbability: 1,
        probabilityBasis: 'shanten',
        displayPrecision: 'exact',
        distance: 0,
        value: 2,
      },
    ])
  })
})

describe('estimateAllPungs', () => {
  it('returns null when the hand has any chow meld (structurally impossible)', () => {
    const hand = handWith([...idsFor('C1', 3), ...idsFor('C2', 2)], [chowMeld('0-0', ['D4', 'D5', 'D6'])])
    expect(estimateAllPungs(hand)).toBeNull()
  })

  // Was "returns null ... too speculative for v1" — decisions.md #40:
  // that guard used tilesNeeded's naming success as a proxy for distance
  // instead of the real shanten computed one line above it, and got
  // deleted for exactly that reason. This hand (13 singles, worst case,
  // shanten 8) still correctly gets no candidate tile to name — but it's
  // no longer withheld entirely; it reports honestly instead, at
  // completionProbability 0 (maximally far, not fabricated as impossible).
  it('reports inProgress with empty tilesNeeded and zero probability when nothing is even a pair yet', () => {
    const hand = handWith([
      ...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1),
      ...idsFor('D1', 1), ...idsFor('D4', 1), ...idsFor('D7', 1),
      ...idsFor('B1', 1), ...idsFor('B4', 1), ...idsFor('B7', 1),
      ...idsFor('WE', 1), ...idsFor('WS', 1), ...idsFor('WW', 1), ...idsFor('WN', 1),
    ])
    const estimate = estimateAllPungs(hand)
    expect(estimate).not.toBeNull()
    expect(estimate!.status).toBe('inProgress')
    expect(estimate!.tilesNeeded).toEqual({ kind: 'acquire', tiles: [] })
    expect(estimate!.completionProbability).toBe(0)
    expect(estimate!.distance).toBe(9) // shanten 8 (worst case) + 1
    // Pass E (decisions.md #57): decayValue never hits a literal 0 (unlike
    // the old completionProbability*points formula) — harmless, since
    // hints.ts's selectCompatibleRoute still excludes this candidate from
    // every total via completionProbability, not value. Only affects this
    // candidate's own (otherwise-unused) sort position.
    expect(estimate!.value).toBeCloseTo(6 * DECAY_BASE ** 9)
  })

  // The live hand decisions.md #40 was found from: three complete
  // pung/kong-equivalent sets already melded, plus a concealed West Wind
  // TRIPLET (a fourth complete set, never declared) — four full sets, with
  // NEITHER remaining single (1 Dots, Red Dragon) paired up yet. Genuinely
  // 0-shanten (one tile from complete). decisions.md #41's missing-pair
  // fallback now names both singles as pair candidates (each is a real
  // single-wait tenpai target), and the fixed-denominator completionProbability
  // (#41, carry-over 1b) no longer penalizes this melded hand relative to an
  // equally-0-shanten concealed one.
  it('reports 0-shanten with both singles as tilesNeeded for a hand missing only the pair, four sets already complete', () => {
    const hand = handWith(
      [...idsFor('WW', 3), ...idsFor('D1', 1), ...idsFor('DR', 1)],
      [pungMeld('0-0', 'C3'), pungMeld('0-1', 'B6'), kongMeld('0-2', 'D7')],
    )
    const estimate = estimateAllPungs(hand)
    expect(estimate).not.toBeNull()
    expect(estimate!.status).toBe('inProgress')
    expect(estimate!.tilesNeeded).toEqual({ kind: 'acquire', tiles: ['D1', 'DR'] })
    // Fixed denominator (worst=8, decisions.md #41): (8 - 0) / 9, same as an
    // equally-0-shanten meldless hand would get.
    expect(estimate!.completionProbability).toBeCloseTo(8 / 9)
  })

  it('reports inProgress with each pair-toward-pung as tilesNeeded, for one pung + five pairs', () => {
    // 1 complete pung (C1) + 5 pairs; n=4, best found by reserving one pair
    // as head: shanten = 8 - 2*(1) [C1 pung via value] ... see fan-targets.ts's
    // own worked example in the estimator's comment for the by-hand trace.
    const hand = handWith([
      ...idsFor('C1', 3), ...idsFor('C2', 2), ...idsFor('C3', 2),
      ...idsFor('C4', 2), ...idsFor('C5', 2), ...idsFor('C6', 2),
    ])
    const estimate = estimateAllPungs(hand)
    expect(estimate).not.toBeNull()
    expect(estimate!.fanId).toBe(49)
    expect(estimate!.points).toBe(6)
    expect(estimate!.probabilityBasis).toBe('shanten')
    expect(estimate!.status).toBe('inProgress')
    expect(estimate!.tilesNeeded.kind).toBe('acquire')
    expect([...estimate!.tilesNeeded.tiles].sort()).toEqual(['C2', 'C3', 'C4', 'C5', 'C6'])
    expect(estimate!.completionProbability).toBeCloseTo((8 - 2) / 9)
    expect(estimate!.distance).toBe(3) // shanten 2 + 1
    expect(estimate!.value).toBeCloseTo(6 * DECAY_BASE ** 3)
  })

  it('reports locked with empty tilesNeeded for a complete all-pungs hand', () => {
    const hand = handWith(
      [...idsFor('C1', 3), ...idsFor('C9', 2)],
      [pungMeld('0-0', 'WE'), pungMeld('0-1', 'WS'), pungMeld('0-2', 'DR')],
    )
    const estimate = estimateAllPungs(hand)
    expect(estimate).not.toBeNull()
    expect(estimate!.status).toBe('locked')
    expect(estimate!.tilesNeeded).toEqual({ kind: 'acquire', tiles: [] })
    expect(estimate!.completionProbability).toBe(1)
  })
})

describe('estimatePureStraight', () => {
  // The exact hand Pass C was scoped from (decisions.md #56): concealed, no
  // melds, 1m2m3m4m5m6m 6p7p 1s7s8s South West RedDragon — two of the three
  // straight chows (123, 456) already complete in Characters, the third
  // (789) untouched.
  it('names C7/C8/C9 as the acquire list on the two-of-three-chows-complete fixture hand', () => {
    const hand = handWith([
      ...idsFor('C1', 1), ...idsFor('C2', 1), ...idsFor('C3', 1), ...idsFor('C4', 1), ...idsFor('C5', 1), ...idsFor('C6', 1),
      ...idsFor('D6', 1), ...idsFor('D7', 1),
      ...idsFor('B1', 1), ...idsFor('B7', 1), ...idsFor('B8', 1),
      ...idsFor('WS', 1), ...idsFor('WW', 1), ...idsFor('DR', 1),
    ])
    const estimate = estimatePureStraight(hand)
    expect(estimate).not.toBeNull()
    expect(estimate!.fanId).toBe(28)
    expect(estimate!.points).toBe(16)
    expect(estimate!.probabilityBasis).toBe('shanten')
    expect(estimate!.displayPrecision).toBe('exact')
    expect(estimate!.status).toBe('inProgress')
    expect(estimate!.tilesNeeded).toEqual({ kind: 'acquire', tiles: ['C7', 'C8', 'C9'] })
    expect(estimate!.completionProbability).toBeGreaterThan(0)
    expect(estimate!.distance).toBe(4) // shanten 3 + 1
    expect(estimate!.value).toBeCloseTo(16 * DECAY_BASE ** 4)
  })

  it('reports locked with empty tilesNeeded once all three straight chows are complete', () => {
    const hand = handWith([
      ...idsFor('C1', 1), ...idsFor('C2', 1), ...idsFor('C3', 1),
      ...idsFor('C4', 1), ...idsFor('C5', 1), ...idsFor('C6', 1),
      ...idsFor('C7', 1), ...idsFor('C8', 1), ...idsFor('C9', 1),
      ...idsFor('DR', 2),
    ])
    const estimate = estimatePureStraight(hand)
    expect(estimate).not.toBeNull()
    expect(estimate!.status).toBe('locked')
    expect(estimate!.tilesNeeded).toEqual({ kind: 'acquire', tiles: [] })
    expect(estimate!.completionProbability).toBe(1)
  })

  // v1 scope limit (see the estimator's own header comment): a meld is
  // always treated as generic "other" budget, never checked against the
  // straight's own 3 target chows — with 2 melds, only 2 concealed-buildable
  // slots remain, never enough to build all 3 straight chows from concealed
  // tiles alone, so this returns null regardless of what those melds are.
  it('returns null when meldCount leaves fewer than 3 concealed-buildable slots', () => {
    const hand = handWith(
      [...idsFor('C1', 1), ...idsFor('C2', 1), ...idsFor('C3', 1), ...idsFor('C9', 2)],
      [pungMeld('0-0', 'DR'), pungMeld('0-1', 'DG')],
    )
    expect(estimatePureStraight(hand)).toBeNull()
  })

  it('picks the suit with the best (lowest) shanten across all three', () => {
    // Bamboo has 2 of 3 chows fully matched (456, 789); Characters/Dots have
    // nothing — Bamboo must win.
    const hand = handWith([
      ...idsFor('B4', 1), ...idsFor('B5', 1), ...idsFor('B6', 1),
      ...idsFor('B7', 1), ...idsFor('B8', 1), ...idsFor('B9', 1),
      ...idsFor('C2', 1), ...idsFor('D3', 1), ...idsFor('WE', 2),
    ])
    const estimate = estimatePureStraight(hand)
    expect(estimate).not.toBeNull()
    expect(estimate!.tilesNeeded.tiles.every((t) => t.startsWith('B'))).toBe(true)
  })
})

describe('estimateWindTargets', () => {
  it('returns empty with no context supplied', () => {
    const hand = handWith([...idsFor('WE', 2), ...idsFor('C1', 3)])
    expect(estimateWindTargets(hand)).toEqual([])
  })

  // decisions.md #51: probabilityBasis 'heuristic' but displayPrecision
  // 'exact' — the one family among the 10 where the two fields diverge.
  it('reports inProgress for a partial prevailing-wind pung', () => {
    const hand = handWith([...idsFor('WE', 2), ...idsFor('C1', 3)])
    const results = estimateWindTargets(hand, { prevailingWind: 'east' })
    expect(results).toHaveLength(1)
    expect(results[0]!.fanId).toBe(60)
    expect(results[0]!.points).toBe(2)
    expect(results[0]!.probabilityBasis).toBe('heuristic')
    expect(results[0]!.displayPrecision).toBe('exact')
    expect(results[0]!.status).toBe('inProgress')
    expect(results[0]!.tilesNeeded).toEqual({ kind: 'acquire', tiles: ['WE'] })
    expect(results[0]!.unitProgress).toEqual({ held: 2, of: 3 })
    expect(results[0]!.completionProbability).toBeCloseTo(2 / 3)
  })

  it('reports locked for a melded seat-wind pung', () => {
    const hand = handWith([...idsFor('C1', 1)], [pungMeld('0-0', 'WS')])
    const results = estimateWindTargets(hand, { seatWind: 'south' })
    expect(results).toHaveLength(1)
    expect(results[0]!.fanId).toBe(61)
    expect(results[0]!.status).toBe('locked')
    expect(results[0]!.tilesNeeded).toEqual({ kind: 'acquire', tiles: [] })
    expect(results[0]!.unitProgress).toEqual({ held: 3, of: 3 })
    expect(results[0]!.probabilityBasis).toBe('heuristic')
    expect(results[0]!.displayPrecision).toBe('exact')
    expect(results[0]!.completionProbability).toBe(1)
  })

  it('emits both fan 60 and fan 61 when prevailing and seat wind coincide', () => {
    const hand = handWith([...idsFor('WN', 3), ...idsFor('C1', 1)])
    const results = estimateWindTargets(hand, { prevailingWind: 'north', seatWind: 'north' })
    expect(results.map((r) => r.fanId).sort()).toEqual([60, 61])
    for (const r of results) {
      expect(r.status).toBe('locked')
      expect(r.completionProbability).toBe(1)
    }
  })

  it('returns nothing for a wind with zero copies (too speculative for v1)', () => {
    const hand = handWith([...idsFor('C1', 3), ...idsFor('C2', 3)])
    expect(estimateWindTargets(hand, { prevailingWind: 'west' })).toEqual([])
  })
})

describe('estimateSimplesAndHonors', () => {
  it('returns empty when a meld contains an honor tile', () => {
    const hand = handWith([...idsFor('C1', 1)], [pungMeld('0-0', 'WE')])
    expect(estimateSimplesAndHonors(hand)).toEqual([])
  })

  it('still reports No Honors but not All Simples when a meld has a terminal but no honor', () => {
    const hand = handWith([...idsFor('C5', 1)], [pungMeld('0-0', 'C1')])
    const results = estimateSimplesAndHonors(hand)
    expect(results).toHaveLength(1)
    expect(results[0]!.fanId).toBe(76)
  })

  it('reports both inProgress with offending tiles as tilesNeeded', () => {
    const hand = handWith([...idsFor('C5', 4), ...idsFor('C6', 4), ...idsFor('C8', 3), ...idsFor('WE', 1), ...idsFor('C1', 1)])
    const results = estimateSimplesAndHonors(hand)
    const noHonors = results.find((r) => r.fanId === 76)!
    const allSimples = results.find((r) => r.fanId === 68)!
    expect(noHonors.status).toBe('inProgress')
    expect(noHonors.tilesNeeded).toEqual({ kind: 'shed', tiles: ['WE'] })
    expect(allSimples.status).toBe('inProgress')
    expect(allSimples.tilesNeeded.kind).toBe('shed')
    expect([...allSimples.tilesNeeded.tiles].sort()).toEqual(['C1', 'WE'])
  })

  it('reports both locked for a hand with no terminal or honor tiles anywhere', () => {
    const hand = handWith([...idsFor('C5', 4), ...idsFor('C6', 4), ...idsFor('D5', 4), ...idsFor('D6', 1)])
    const results = estimateSimplesAndHonors(hand)
    expect(results).toHaveLength(2)
    for (const r of results) {
      expect(r.status).toBe('locked')
      expect(r.completionProbability).toBe(1)
    }
  })
})

describe('estimateFanTargets', () => {
  it('aggregates all applicable families, sorted by value descending', () => {
    // 2 dragon pungs concealed/melded plus a near-flush shape: several
    // families should fire at once.
    const hand = handWith([...idsFor('DW', 2), ...idsFor('C1', 3), ...idsFor('C2', 3)], [pungMeld('0-0', 'DR'), pungMeld('0-1', 'DG')])
    const results = estimateFanTargets(hand)
    expect(results.length).toBeGreaterThan(1)
    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1]!.value).toBeGreaterThanOrEqual(results[i]!.value)
    }
    expect(results.some((r) => r.fanId === 2)).toBe(true)
    expect(results.some((r) => r.fanId === 59)).toBe(true)
  })

  // Was "returns an empty array for a hand with no reachable v1 targets" —
  // decisions.md #40 caught this fixture on the wrong side of its own bug:
  // 4 melded pungs + 1 concealed single IS a genuine All Pungs target — four
  // complete sets, missing only the pair. It's not maximally distant either:
  // this is the SAME "four sets, one single" shape as decisions.md #41's
  // missing-pair fallback, so C1 is a real single-wait tenpai target
  // (shanten 0), not the "nothing to name" case. Seven Pairs/flush/dragons
  // genuinely have nothing here, as the comment says.
  it('reports the 0-shanten All Pungs target for a hand with no OTHER reachable v1 target', () => {
    const hand = handWith(
      [...idsFor('C1', 1)],
      [pungMeld('0-0', 'D2'), pungMeld('0-1', 'B3'), pungMeld('0-2', 'WE'), pungMeld('0-3', 'WS')],
    )
    const results = estimateFanTargets(hand)
    expect(results).toEqual([
      {
        fanId: 49,
        points: 6,
        status: 'inProgress',
        tilesNeeded: { kind: 'acquire', tiles: ['C1'] },
        completionProbability: 8 / 9,
        probabilityBasis: 'shanten',
        displayPrecision: 'exact',
        distance: 1,
        value: 6 * DECAY_BASE,
      },
    ])
  })
})

// Property test (decisions.md #47's item #1 fix): 'acquire' families name
// tiles the player would DRAW to help — Seven Pairs (19), All Pungs (49),
// Dragon Pung/Big Three Dragons (59/2), Prevalent/Seat Wind (60/61). A tile
// in one of THESE lists must never be able to disqualify its own fan; the
// opposite ('shed') meaning belongs to Half/Full Flush and All Simples/No
// Honors only, and is exercised by each of THOSE families' own fixtures
// above instead (a shed list's tiles are BY DEFINITION disqualifying, so
// this same check would fail trivially and meaninglessly if run on them).
const INSTANCES_BY_TYPE = new Map<TileTypeId, TileInstanceId[]>()
for (let i = 0; i < TILE_TYPE_BY_ID.length; i++) {
  const t = typeIdOfInstance(i)
  const list = INSTANCES_BY_TYPE.get(t)
  if (list) list.push(i)
  else INSTANCES_BY_TYPE.set(t, [i])
}

function pickUnusedInstance(typeId: TileTypeId, used: ReadonlySet<TileInstanceId>): TileInstanceId | undefined {
  return INSTANCES_BY_TYPE.get(typeId)?.find((id) => !used.has(id))
}

const WINDS: readonly Wind[] = ['east', 'south', 'west', 'north']

// Deterministic pseudo-random hand + context generator, same mulberry32
// seed-sweep style as property.test.ts's own tile-conservation/termination
// checks — not exhaustive, but broad enough to hit every acquire family
// (Seven Pairs/All Pungs need no context; Dragon/Wind targets need a
// concealed copy of their specific target type, common enough across 300
// random 13-tile-ish hands to fire repeatedly, confirmed by this test's own
// coverage-floor assertions below).
function randomHandAndContext(seed: number): { hand: Hand; context: WinCircumstanceContext } {
  const rng = mulberry32(seed)
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng.next() * arr.length)]!
  const used = new Set<TileInstanceId>()
  const melds: Meld[] = []

  const meldCount = Math.floor(rng.next() * 3) // 0..2
  for (let i = 0; i < meldCount; i++) {
    if (rng.next() < 0.3) {
      const suit = pick(['C', 'D', 'B'] as const)
      const startRank = 1 + Math.floor(rng.next() * 7) // 1..7, so start+2 <= 9
      const typeIds = [`${suit}${startRank}`, `${suit}${startRank + 1}`, `${suit}${startRank + 2}`] as [TileTypeId, TileTypeId, TileTypeId]
      const ids = typeIds.map((t) => pickUnusedInstance(t, used))
      if (ids.every((id): id is TileInstanceId => id !== undefined)) {
        ids.forEach((id) => used.add(id))
        melds.push({ id: `chow${i}`, kind: 'chow', exposure: 'exposed', tiles: ids, ownerSeat: 0 })
      }
    } else {
      const typeId = pick(ORDERED_STANDARD_TYPE_IDS)
      const ids: TileInstanceId[] = []
      for (let k = 0; k < 3; k++) {
        const id = pickUnusedInstance(typeId, used)
        if (id === undefined) break
        ids.push(id)
      }
      if (ids.length === 3) {
        ids.forEach((id) => used.add(id))
        melds.push({ id: `pung${i}`, kind: 'pung', exposure: 'exposed', tiles: ids, ownerSeat: 0 })
      }
    }
  }

  const meldTileCount = melds.reduce((sum, m) => sum + m.tiles.length, 0)
  const concealedTarget = Math.max(1, 13 - meldTileCount)
  const concealedTiles: TileInstanceId[] = []
  for (let attempts = 0; concealedTiles.length < concealedTarget && attempts < 500; attempts++) {
    const typeId = pick(ORDERED_STANDARD_TYPE_IDS)
    const id = pickUnusedInstance(typeId, used)
    if (id === undefined) continue
    used.add(id)
    concealedTiles.push(id)
  }

  const hand: Hand = { ...emptyHand(), concealedTiles, melds }
  const context: WinCircumstanceContext = {
    prevailingWind: rng.next() < 0.7 ? pick(WINDS) : undefined,
    seatWind: rng.next() < 0.7 ? pick(WINDS) : undefined,
  }
  return { hand, context }
}

// Simulates drawing one more physical copy of `typeId` into the concealed
// hand. Returns undefined if all 4 physical copies are already accounted
// for elsewhere (can't draw a 5th).
function withOneMoreDrawn(hand: Hand, typeId: TileTypeId): Hand | undefined {
  const used = new Set<TileInstanceId>([...hand.concealedTiles, ...hand.melds.flatMap((m) => m.tiles)])
  const id = pickUnusedInstance(typeId, used)
  if (id === undefined) return undefined
  return { ...hand, concealedTiles: [...hand.concealedTiles, id] }
}

describe('property: acquire-list tiles never disqualify their own fan', () => {
  it('drawing a tile named in an "acquire" tilesNeeded list never lowers that fan\'s own value', () => {
    let acquireChecks = 0
    const exercisedFanIds = new Set<number>()

    for (let seed = 0; seed < 300; seed++) {
      const { hand, context } = randomHandAndContext(seed)
      const before = estimateFanTargets(hand, context)

      for (const candidate of before) {
        if (candidate.status === 'locked') continue
        if (candidate.tilesNeeded.kind !== 'acquire') continue

        for (const tileType of candidate.tilesNeeded.tiles) {
          // decisions.md #47's fan-59 exclusion REMOVED (decisions.md #49):
          // estimateDragonTargets now reports a 'locked' entry for every
          // complete dragon (not just the single "closest incomplete"
          // slot), so completing a dragon pung concealed can no longer make
          // fanId 59 regress — a just-completed dragon's OWN 'locked' entry
          // (value = points, the maximum any fanId-59 entry can reach)
          // always sorts at or above whatever inProgress entry it replaces,
          // so `.find` below (which matches the FIRST, highest-value
          // same-fanId entry in the value-sorted array) can never land on a
          // worse number after a helpful draw. No exception needed for any
          // of the 6 acquire families now.
          const augmented = withOneMoreDrawn(hand, tileType)
          if (!augmented) continue
          acquireChecks++
          exercisedFanIds.add(candidate.fanId)

          const after = estimateFanTargets(augmented, context)
          const afterCandidate = after.find((c) => c.fanId === candidate.fanId)
          expect(afterCandidate, `fan ${candidate.fanId} vanished after drawing its own acquire tile ${tileType} (seed ${seed})`).toBeDefined()
          expect(afterCandidate!.value, `fan ${candidate.fanId}'s value dropped after drawing its own acquire tile ${tileType} (seed ${seed})`).toBeGreaterThanOrEqual(
            candidate.value - 1e-9,
          )
        }
      }
    }

    // Coverage floor: a silently-empty sweep (e.g. every hand accidentally
    // skipping every acquire family) would make every assertion above
    // vacuously true. 300 random hands across 6 acquire families (19, 49,
    // 59, 2, 60, 61) should exercise most of them.
    expect(acquireChecks).toBeGreaterThan(50)
    expect(exercisedFanIds.size).toBeGreaterThanOrEqual(4)
    // Specifically confirm fan 59 (Dragon Pung) is exercised — the exact
    // family the #47/#49 fix targets, and the one previously excluded from
    // this check entirely.
    expect(exercisedFanIds.has(59)).toBe(true)
  })
})

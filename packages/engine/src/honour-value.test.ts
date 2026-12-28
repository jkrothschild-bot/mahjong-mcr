import { describe, expect, it } from 'vitest'
import { chooseDiscard, rankDiscards } from './bots/policy.js'
import { emptyHand, type Hand } from './hand.js'
import { computeBestMoveHint } from './hints.js'
import { honourValueTileName, pungValueOf } from './honour-value.js'
import { evaluateDiscards } from './tile-efficiency.js'
import { TILE_TYPE_BY_ID, typeIdOfInstance, type TileInstanceId, type TileTypeId } from './tiles.js'
import type { WinCircumstanceContext } from './waits.js'

function handOf(spec: Partial<Record<TileTypeId, number>>): Hand {
  const ids: TileInstanceId[] = []
  for (const [typeId, count] of Object.entries(spec) as [TileTypeId, number][]) {
    let taken = 0
    for (let i = 0; i < TILE_TYPE_BY_ID.length && taken < count; i++) {
      if (typeIdOfInstance(i) === typeId) {
        ids.push(i)
        taken++
      }
    }
    if (taken < count) throw new Error(`Not enough tiles of type ${typeId}`)
  }
  return { ...emptyHand(), concealedTiles: ids }
}

const EAST_EAST: WinCircumstanceContext = { prevailingWind: 'east', seatWind: 'east' }

describe('pungValueOf — mirrors the per-set fans the real detectors award', () => {
  it('seat + prevalent wind stacks to 4 (fans 60 + 61)', () => {
    expect(pungValueOf('WE', EAST_EAST)).toEqual({ points: 4, fanIds: [60, 61] })
  })
  it('prevalent-only or seat-only wind is 2, never also fan 73 (decisions.md #24)', () => {
    expect(pungValueOf('WE', { prevailingWind: 'east', seatWind: 'south' })).toEqual({ points: 2, fanIds: [60] })
    expect(pungValueOf('WS', { prevailingWind: 'east', seatWind: 'south' })).toEqual({ points: 2, fanIds: [61] })
  })
  it('guest wind and terminals score 1 via Pung of Terminals or Honors (fan 73)', () => {
    expect(pungValueOf('WN', EAST_EAST)).toEqual({ points: 1, fanIds: [73] })
    expect(pungValueOf('C9', EAST_EAST)).toEqual({ points: 1, fanIds: [73] })
    expect(pungValueOf('D1', EAST_EAST)).toEqual({ points: 1, fanIds: [73] })
  })
  it('dragons score 2 via Dragon Pung (fan 59), never 73', () => {
    expect(pungValueOf('DR', EAST_EAST)).toEqual({ points: 2, fanIds: [59] })
  })
  it('simples have no per-set pung fan', () => {
    expect(pungValueOf('C5', EAST_EAST)).toEqual({ points: 0, fanIds: [] })
  })
  it('without a wind context every wind is a guest wind', () => {
    expect(pungValueOf('WE', {})).toEqual({ points: 1, fanIds: [73] })
  })
  it('names tiles the same way the UI does', () => {
    expect(honourValueTileName('WE')).toBe('East Wind')
    expect(honourValueTileName('DG')).toBe('Green Dragon')
    expect(honourValueTileName('C9')).toBe('9 Characters')
  })
})

// Reported 2026-09-21 from a live game (decisions.md #60): East seat, East
// prevalent, dealer. 9C, E, N, Red, Green each leave 5-shanten / 91 ukeire.
// Before the fix the fixed type order ranked East (index 27) ahead of North
// (index 30) as a discard — the engine preferred throwing a 4-point wind.
const REPORTED_HAND = { C3: 2, C6: 1, C9: 1, D1: 1, D3: 1, D7: 1, B4: 1, B8: 1, B9: 1, WE: 1, WN: 1, DR: 1, DG: 1 } as const

function rankedTypes(hand: Hand, context: WinCircumstanceContext, mode: 'mcr' | 'practice' = 'mcr'): TileTypeId[] {
  return rankDiscards(evaluateDiscards(hand), hand, context, mode).map((e) => typeIdOfInstance(e.tile))
}

describe('pre-tenpai discard ranking uses pung value among efficiency ties', () => {
  it('reported hand: seat+prevalent East is discarded last among the tied honours', () => {
    const order = rankedTypes(handOf(REPORTED_HAND), EAST_EAST)
    const tied = order.filter((t) => ['C9', 'WE', 'WN', 'DR', 'DG'].includes(t))
    // value 1 (9C, North; type order breaks that tie) -> dragons (2) -> East (4)
    expect(tied).toEqual(['C9', 'WN', 'DR', 'DG', 'WE'])
  })

  it('the preference follows the wind context, not the tile', () => {
    const order = rankedTypes(handOf(REPORTED_HAND), { prevailingWind: 'north', seatWind: 'north' })
    const tied = order.filter((t) => ['C9', 'WE', 'WN', 'DR', 'DG'].includes(t))
    expect(tied).toEqual(['C9', 'WE', 'DR', 'DG', 'WN'])
  })

  it('bots share the same ordering (SPEC.md §6)', () => {
    const hand = handOf({ ...REPORTED_HAND, C9: 0 })
    // Without 9C in hand the lowest-value tied honour is North.
    expect(typeIdOfInstance(chooseDiscard(hand, EAST_EAST))).toBe('WN')
  })

  it('practice mode (no fans) keeps the plain type order', () => {
    const order = rankedTypes(handOf(REPORTED_HAND), EAST_EAST, 'practice')
    expect(order.indexOf('WE')).toBeLessThan(order.indexOf('WN'))
  })
})

describe('Hand Coach explains the pung-value tie-break', () => {
  it('names the higher-value tiles it kept', () => {
    const hint = computeBestMoveHint(handOf(REPORTED_HAND), EAST_EAST)!
    expect(typeIdOfInstance(hint.recommendedDiscard)).toBe('C9')
    const feature = hint.features.find((f) => f.title === 'Keeps your higher-value tiles')
    expect(feature).toBeDefined()
    expect(feature!.detail).toContain('East Wind 4 pts (Prevalent Wind + Seat Wind)')
    expect(feature!.detail).toContain('Red Dragon 2 pts (Dragon Pung)')
    expect(feature!.detail).not.toContain('North Wind')
    expect(feature!.detail).toContain('9 Characters would only score 1.')
  })

  it('says nothing when no tied alternative is worth more', () => {
    const hint = computeBestMoveHint(handOf({ ...REPORTED_HAND, WE: 0, DR: 0, DG: 0, C3: 3, B9: 2, B5: 1 }), EAST_EAST)!
    expect(hint.features.some((f) => f.title === 'Keeps your higher-value tiles')).toBe(false)
  })
})

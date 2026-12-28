import { describe, expect, it } from 'vitest'
import type { StrategicDiscard } from '../pre-tenpai.js'
import { classifyStrategicDiscards, compareStrategicDiscards, equallyEffectiveStrategicDiscards } from './discard-comparison.js'

function discard(tile: number, overrides: Partial<StrategicDiscard> = {}): StrategicDiscard {
  return {
    tile, tileType: `C${tile + 1}`, routes: [], nearestQualifyingDistance: 4,
    nearestQualifyingExamples: 3, nearestQualifyingUsefulCopies: 20,
    flexibility: 300.5, methodSupport: 'bothMethods',
    quality: { robustCopies: 20, qualifyingCopies: 20, bottleneck: 1 / 3, planDiversity: 2 },
    ...overrides,
  }
}

const complete = { partial: false, unknownCloser: false }

describe('checked strategic discard comparison', () => {
  it('lists every exact tie without conflating example counts or plan identity with quality', () => {
    const selected = discard(0)
    const alternatives = Array.from({ length: 5 }, (_, index) => discard(index + 1, {
      nearestQualifyingExamples: index + 4, planKeys: [`different-plan-${index}`],
    }))
    const result = classifyStrategicDiscards(selected, [selected, ...alternatives], complete)
    expect(result.status).toBe('equalAlternatives')
    expect(result.equallyEffective?.map(item => item.tile)).toEqual([1, 2, 3, 4, 5])
    expect(result.alternatives.every(item => item.relationship === 'equal')).toBe(true)
    expect(result.closeAlternatives).toEqual([])
  })

  it.each([
    { nearestQualifyingDistance: 5 },
    { quality: { robustCopies: 19, qualifyingCopies: 20, bottleneck: 1 / 3, planDiversity: 2 } },
    { quality: { robustCopies: 20, qualifyingCopies: 19, bottleneck: 1 / 3, planDiversity: 2 } },
    { quality: { robustCopies: 20, qualifyingCopies: 20, bottleneck: 1 / 2, planDiversity: 2 } },
    { quality: { robustCopies: 20, qualifyingCopies: 20, bottleneck: 1 / 3, planDiversity: 1 } },
    { flexibility: 300.4 },
  ] satisfies Partial<StrategicDiscard>[])('requires exact equality of every actual ranking metric: %j', override => {
    const selected = discard(0)
    const other = discard(1, override)
    expect(compareStrategicDiscards(selected, other)).toBeLessThan(0)
    expect(equallyEffectiveStrategicDiscards(selected, other)).toBe(false)
  })

  it('separates close alternatives from exact ties and from a clear preference', () => {
    const selected = discard(0)
    const close = discard(1, { quality: { ...selected.quality!, robustCopies: 18 } })
    const distant = discard(2, { nearestQualifyingDistance: 5 })
    const result = classifyStrategicDiscards(selected, [selected, close, distant], complete)
    expect(result.status).toBe('closeAlternatives')
    expect(result.equallyEffective).toEqual([])
    expect(result.closeAlternatives?.map(item => item.tile)).toEqual([close.tile])
    expect(result.alternatives[0]?.relationship).toBe('close')
    expect(classifyStrategicDiscards(selected, [selected, distant], complete).status).toBe('clearPreference')
  })

  it('does not call different winning methods equal even when aggregate metrics coincide', () => {
    const selected = discard(0)
    const other = discard(1, { methodSupport: 'selfDrawOnly' })
    expect(compareStrategicDiscards(selected, other)).toBe(0)
    const result = classifyStrategicDiscards(selected, [selected, other], complete)
    expect(result.equallyEffective).toEqual([])
    expect(result.closeAlternatives?.[0]?.methodSupport).toBe('selfDrawOnly')
  })

  it('keeps checked ties visible while marking incomplete coverage as uncertain', () => {
    const selected = discard(0)
    const result = classifyStrategicDiscards(selected, [selected, discard(1)], { partial: true, unknownCloser: true })
    expect(result.status).toBe('uncertain')
    expect(result.equallyEffective).toHaveLength(1)
    expect(result.partial).toBe(true)
    expect(result.unknownCloser).toBe(true)
    expect(result.reasons.join(' ')).toContain('not proof of optimal play')
  })

  it('never infers equality from unverified structural suggestions or missing quality evidence', () => {
    const selected = discard(0, { nearestQualifyingDistance: null })
    const other = discard(1, { nearestQualifyingDistance: null })
    expect(equallyEffectiveStrategicDiscards(selected, other)).toBe(false)
    expect(classifyStrategicDiscards(selected, [selected, other], complete).status).toBe('uncertain')
    expect(equallyEffectiveStrategicDiscards(discard(0, { quality: undefined }), discard(1))).toBe(false)
    expect(equallyEffectiveStrategicDiscards(discard(0, { methodSupport: undefined }), discard(1))).toBe(false)
  })
})

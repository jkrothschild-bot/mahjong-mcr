import { describe, expect, it } from 'vitest'
import { availabilityPreference, compareAvailabilityPreference } from './availability-tie.js'
import { suppliedHonourAdviceState } from '../testing/discard-advice-fixtures.js'
import { analyzePreTenpai } from '../pre-tenpai.js'
import { exhaustCoachType, targetedCoachPositions } from '../testing/coach-audit-corpus.js'
import { computePlayerVisibleTiles } from '../player-visible.js'

const honours = ['WE', 'WS', 'WW', 'WN', 'DR', 'DG', 'DW']
describe('availability-aware strategic tie preferences', () => {
  it.each(honours)('releases an unused isolated dead %s before a live honour', type => {
    const state = suppliedHonourAdviceState()
    const dead = availabilityPreference(state, 0, type, 1, 0, false)
    const live = availabilityPreference(state, 0, type, 1, 3, false)
    expect(compareAvailabilityPreference(dead, live)).toBeLessThan(0)
    expect(dead.potentialPungPoints).toBe(0)
    expect(live.potentialPungPoints).toBeGreaterThan(0)
    expect(availabilityPreference(state, 0, type, 1, 1, false).potentialPungPoints).toBe(0)
  })
  it.each([...honours, 'C1', 'C5', 'D9', 'B4'])('protects retained %s and existing groups despite exhausted copies', type => {
    const state = suppliedHonourAdviceState()
    expect(availabilityPreference(state, 0, type, 1, 0, true).isolatedHonour).toBe(false)
    expect(availabilityPreference(state, 0, type, 3, 0, false).isolatedHonour).toBe(false)
    if (!honours.includes(type)) expect(availabilityPreference(state, 0, type, 1, 0, false).isolatedHonour).toBe(false)
  })
  it.each(honours)('uses the actual public count for exhausted %s', type => {
    const state = exhaustCoachType(suppliedHonourAdviceState(), type)
    expect(computePlayerVisibleTiles(state, 0).unseenCounts[type]).toBe(0)
  })
  it('retains the supplied dead-honour recommendation without changing scoring work', () => {
    const state = exhaustCoachType(suppliedHonourAdviceState(), 'WE')
    const result = analyzePreTenpai(state, 0)
    expect(result.discards[0]!.tileType).toBe('WE')
    expect(result.plans!.length).toBeGreaterThan(0)
  })
  it.each(['thirteen-orphans', 'honors-knitted', 'knitted-straight'])('keeps verified special-structure evidence for %s', key => {
    const position = targetedCoachPositions().find(item => item.key === key)
    if (!position) throw new Error(`Missing fixture ${key}`)
    const result = analyzePreTenpai(position.state, 0)
    expect(result.plans!.some(plan => plan.shape === position.expectedStructure)).toBe(true)
  })
  it('uses safety only after equal availability preferences, without treating history as certainty', () => {
    const state = suppliedHonourAdviceState()
    const medium = availabilityPreference(state, 0, 'C5', 1, 0, true)
    const low = { ...medium, safety: 0 }
    expect(compareAvailabilityPreference(low, medium)).toBeLessThan(0)
    expect(compareAvailabilityPreference(medium, medium)).toBe(0)
  })
})

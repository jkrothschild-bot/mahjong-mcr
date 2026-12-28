import { describe, expect, it } from 'vitest'
import { FAN_REGISTRY } from './registry.js'
import { FAN_PLANNING_METADATA, fanPlanningMetadata } from './planning-roles.js'

describe('fan planning roles', () => {
  it('covers every one of the 81 scoring paths and distinguishes flowers and the zero-fan fallback', () => {
    expect(Object.keys(FAN_PLANNING_METADATA)).toEqual(Object.keys(FAN_REGISTRY))
    expect(Object.keys(FAN_PLANNING_METADATA)).toHaveLength(81)
    expect(fanPlanningMetadata(81)).toMatchObject({ roles: ['flower'], scoreSource: 'settlement', planIdentity: false })
    expect(fanPlanningMetadata(43)).toMatchObject({ scoreSource: 'fallback' })
  })
  it('keeps public/event and win-method contributions in scenarios rather than inventing buildable guarantees', () => {
    expect(fanPlanningMetadata(58)).toMatchObject({ roles: ['event'], requiresPublicEvent: true, winningTileDependent: true, planIdentity: false })
    expect(fanPlanningMetadata(56)).toMatchObject({ roles: ['supporting'], ordinaryMethodDependent: true, planIdentity: false, requiresClosedHand: true })
    expect(fanPlanningMetadata(53)).toMatchObject({ ordinaryMethodDependent: true, planIdentity: true })
    expect(fanPlanningMetadata(39)).toMatchObject({ roles: ['buildable'], planIdentity: true })
    expect(fanPlanningMetadata(63).roles).toContain('supporting')
    expect(fanPlanningMetadata(35).requiresClosedHand).toBe(false)
  })
})

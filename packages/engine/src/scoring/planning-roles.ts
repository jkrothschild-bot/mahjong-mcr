import { FAN_REGISTRY } from './registry.js'

export type FanPlanningRole = 'buildable' | 'supporting' | 'event' | 'flower'
export interface FanPlanningMetadata {
  roles: readonly FanPlanningRole[]
  scoreSource: 'detector' | 'fallback' | 'settlement'
  // Group the scoring idea, rather than splitting a plan every time its
  // final tile or ordinary win method changes a supporting contribution.
  planIdentity: boolean
  ordinaryMethodDependent: boolean
  winningTileDependent: boolean
  requiresPublicEvent: boolean
  requiresClosedHand: boolean
}

const EVENTS = new Set([44, 45, 46, 47, 58])
const METHOD_DEPENDENT = new Set([44, 45, 46, 47, 53, 56, 62, 80])
const WINNING_TILE_DEPENDENT = new Set([58, 77, 78, 79])
const SCENARIO_ONLY = new Set([44, 45, 46, 47, 56, 58, 62, 77, 78, 79, 80, 81])
const SUPPORTING_ONLY = new Set([43, 56, 62, 64, 65, 66, 67, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80])
const CLOSED_HAND = new Set([4, 6, 7, 12, 19, 20, 34, 56, 62])

/** Planning taxonomy, not scoring or eligibility rules. Every awarded fan
 * remains in each concrete example. Event contributions require actual
 * game evidence; future wall/kong/last-copy circumstances are never assumed.
 * Flowers are accounted separately under mcr_EN.pdf §3.9.1.1, p.18.
 */
export const FAN_PLANNING_METADATA: Readonly<Record<number, FanPlanningMetadata>> = Object.fromEntries(
  Object.keys(FAN_REGISTRY).map(key => {
    const fanId = Number(key)
    const roles: FanPlanningRole[] = fanId === 81 ? ['flower'] : EVENTS.has(fanId) ? ['event']
      : SUPPORTING_ONLY.has(fanId) ? ['supporting'] : fanId >= 59 ? ['buildable', 'supporting'] : ['buildable']
    return [fanId, {
      roles,
      scoreSource: fanId === 81 ? 'settlement' : fanId === 43 ? 'fallback' : 'detector',
      planIdentity: !SCENARIO_ONLY.has(fanId),
      ordinaryMethodDependent: METHOD_DEPENDENT.has(fanId),
      winningTileDependent: WINNING_TILE_DEPENDENT.has(fanId),
      requiresPublicEvent: EVENTS.has(fanId),
      requiresClosedHand: CLOSED_HAND.has(fanId),
    } satisfies FanPlanningMetadata]
  }),
)

export function fanPlanningMetadata(fanId: number): FanPlanningMetadata {
  const metadata = FAN_PLANNING_METADATA[fanId]
  if (!metadata) throw new Error(`Unknown scoring fan ${fanId}`)
  return metadata
}

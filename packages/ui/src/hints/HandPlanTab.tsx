import { computeHandPlan, FAN_REGISTRY, type GameState, type Hand, type Seat, type Wind } from '@mahjong-mcr/engine'
import { WaitsPanel } from '../hand/WaitsPanel.js'

export interface HandPlanTabProps {
  hand: Hand
  prevailingWind: Wind
  seatWind: Wind
  rulesMode?: 'mcr' | 'practice'
  // Only needed for WaitsPanel's own real-table-state scoring (Section 4) —
  // computeHandPlan above stays purely hand+wind based, unaffected.
  state: GameState
  forSeat: Seat
}

const SHAPE_LABEL: Record<'standard' | 'sevenPairs' | 'thirteenOrphans', string> = {
  standard: 'Standard (4 sets + pair)',
  sevenPairs: 'Seven Pairs',
  thirteenOrphans: 'Thirteen Orphans',
}

function shantenLabel(shanten: number): string {
  if (shanten === Infinity) return 'Not possible'
  if (shanten <= -1) return 'Complete'
  if (shanten === 0) return 'Tenpai (ready to win)'
  return `${shanten}-shanten`
}

function outsWord(n: number): string {
  return `${n} out${n === 1 ? '' : 's'}`
}

// SPEC.md §6's Hand Plan tab ≈ Tutor: current hand shape and primary route.
// Hand Coach v1 (decisions.md #58) removed the 8-point-minimum boolean this
// tab used to also show — a claim computed from computeWaits' own partial
// win context, which is a negative pre-win eligibility claim the coach must
// never make. Reuses computeHandPlan directly (M5 engine core), which is
// itself built on the M4 shanten/waits machinery.
//
// Route rendering matches BestMoveTab's own route table exactly (same
// viable-dot styling, same shanten/outs format) rather than a second
// crowned-min "the plan is X" line — a hand 4-shanten by Seven Pairs and
// 5-shanten by Standard is a 1-shanten gap, still within
// VIABLE_ROUTE_SHANTEN_MARGIN, so BOTH stay listed and no route is named
// primary (plan.primaryRoute is null in that case; see hints.ts).
export function HandPlanTab({ hand, prevailingWind, seatWind, rulesMode = 'mcr', state, forSeat }: HandPlanTabProps) {
  const plan = computeHandPlan(hand, { prevailingWind, seatWind })

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold uppercase tracking-wide text-neutral-400">Current shape</span>
        <p className="text-sm text-neutral-100">
          {shantenLabel(plan.shanten.shanten)}
          {rulesMode === 'practice' ? ' — make four groups and a pair' : plan.primaryRoute && ` — primary route: ${SHAPE_LABEL[plan.primaryRoute]}`}
        </p>
        <ul role="list" aria-label="Route table" className="flex flex-col gap-0.5 text-sm">
          {plan.routes.filter((route) => rulesMode === 'mcr' || route.shape === 'standard').map((route) => (
            <li
              key={route.shape}
              role="listitem"
              className={`flex justify-between ${route.viable ? 'text-neutral-100' : 'text-neutral-500'}`}
            >
              <span>
                {SHAPE_LABEL[route.shape]}
                {route.viable && <span className="ml-1 text-emerald-400">●</span>}
              </span>
              <span className="font-mono">
                {shantenLabel(route.shanten)}
                {route.shanten > -1 && route.shanten !== Infinity ? ` · ${outsWord(route.ukeireCount)}` : ''}
              </span>
            </li>
          ))}
        </ul>
        {rulesMode === 'mcr' && (
          <p className="text-xs text-neutral-500">
            Shanten counts steps to a complete hand shape, not to a legal 8-point win. "Outs" are structural improvements — copies not
            visible in discards or melds aren't guaranteed to still be in the wall.
          </p>
        )}
      </div>

      {rulesMode === 'mcr' && plan.lockedInFans.length > 0 && (
        <div>
          <span className="text-xs font-semibold uppercase tracking-wide text-neutral-400">Locked in</span>
          <ul role="list" aria-label="Locked-in fans" className="flex flex-col gap-0.5 text-sm">
            {plan.lockedInFans.map((fan) => {
              const meta = FAN_REGISTRY[fan.fanId]!
              return (
                <li key={fan.fanId} role="listitem" className="flex justify-between text-neutral-100">
                  <span>
                    {meta.name}
                    {fan.count > 1 ? ` x${fan.count}` : ''}
                  </span>
                  <span className="font-mono text-neutral-300">{meta.points * fan.count}</span>
                </li>
              )
            })}
          </ul>
          <p className="mt-1 text-xs text-neutral-500">Already guaranteed by your melds or waits — final scoring still applies the rulebook's combination and exclusion rules.</p>
        </div>
      )}

      {rulesMode === 'mcr' && <WaitsPanel state={state} forSeat={forSeat} />}
    </div>
  )
}

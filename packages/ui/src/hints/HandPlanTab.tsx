import { computeHandPlan, fanMetaForMatch, groupConcealedByType, pointsForFanMatch, type GameState, type Hand, type PreTenpaiAnalysis, type ReadyHandAnalysis, type Seat, type TileTypeId, type Wind } from '@mahjong-mcr/engine'
import { WaitsPanel } from '../hand/WaitsPanel.js'
import { StrategicHandPlan } from './StrategicViews.js'
import { tileDisplayName } from '../board/tileNames.js'
import { TileFaceContent } from '../tiles/TileFaceContent.js'
import { tileFaceCompactClassName } from '../tiles/tileStyles.js'

export interface HandPlanTabProps {
  hand: Hand
  prevailingWind: Wind
  seatWind: Wind
  rulesMode?: 'mcr' | 'practice'
  // Only needed for WaitsPanel's own real-table-state scoring (Section 4) —
  // computeHandPlan above stays purely hand+wind based, unaffected.
  state: GameState
  forSeat: Seat
  analysis?: ReadyHandAnalysis
  strategy?: PreTenpaiAnalysis
  viewedHand?: Hand
  afterDiscard?: TileTypeId
  onScoring?: () => void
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

// SPEC.md §6's Hand Plan tab ≈ Tutor: current hand shape and closest route.
// Hand Coach v1 (decisions.md #58) removed the 8-point-minimum boolean this
// tab used to also show — a claim computed from computeWaits' own partial
// win context, which is a negative pre-win eligibility claim the coach must
// never make. Reuses computeHandPlan directly (M5 engine core), which is
// itself built on the M4 shanten/waits machinery.
//
// Header states which SHAPE is numerically closest (plan.shanten.shape —
// calculateShantenFromCounts' own min-across-shapes pick, ties broken
// toward 'standard', shanten.ts), never a bare shanten NUMBER — the route
// table below already shows that number on the matching row, so repeating
// it in the header duplicated exactly one row for no reason. This
// comparison is legitimate (unlike the cross-family value ranking removed
// from Scoring Opportunities): every row here is shanten TO A SHAPE, one
// unit, so "closest" is a real, comparable fact, not an apples-to-oranges
// claim — and it states which shape is closest, never which one to play
// for. Route rendering matches BestMoveTab's own route table exactly (same
// viable-dot styling, same shanten/outs format) — a hand 4-shanten by Seven
// Pairs and 5-shanten by Standard is a 1-shanten gap, still within
// VIABLE_ROUTE_SHANTEN_MARGIN, so BOTH stay listed (viable-dot marked) even
// though only Seven Pairs is named "closest."
export function HandPlanTab({ hand, prevailingWind, seatWind, rulesMode = 'mcr', state, forSeat, analysis, strategy, viewedHand = hand, afterDiscard, onScoring }: HandPlanTabProps) {
  if (rulesMode === 'mcr' && strategy) return <StrategicHandPlan analysis={strategy} hand={hand} onScoring={onScoring} />
  const plan = computeHandPlan(viewedHand, { prevailingWind, seatWind })
  const standardRoute = plan.routes.find((route) => route.shape === 'standard')!
  const proposed = analysis?.discards.find(discard => afterDiscard ? discard.tileType === afterDiscard : discard.tile === analysis.recommendedDiscard)
  const waits = proposed ?? analysis?.current
  if (rulesMode === 'mcr' && analysis && (analysis.currentWin || analysis.currentClaim || waits?.completions.length)) {
    const pairs = Object.entries(groupConcealedByType(viewedHand.concealedTiles)).filter(([, count]) => count >= 2)
    return <div className="flex flex-col gap-3 text-sm">
      <p className="text-xs text-sky-200">{afterDiscard ? `After discarding ${tileDisplayName(afterDiscard)}` : 'Current hand'}</p>
      <h4 className="font-semibold">{analysis.currentWin ? 'Your hand is complete — take the available win.' : 'Keep the tiles that support your finishing draws.'}</h4>
      {pairs.length > 0 && <p className="text-neutral-300">Retain your matching tiles: {pairs.map(([type, count]) => `${tileDisplayName(type as TileTypeId)} ×${count}`).join(', ')}. A matching group may already be part of a completed set.</p>}
      {!!waits?.completions.length && <section aria-label="Tiles to complete your hand">
        <h4 className="mb-2 font-semibold">Look for one of these finishing tiles</h4>
        <div className="flex flex-wrap gap-3">{waits.completions.map(item => <div key={item.tileType} className="flex max-w-24 flex-col items-center gap-1 text-center text-xs"><div className={tileFaceCompactClassName()}><TileFaceContent typeId={item.tileType} /></div>{tileDisplayName(item.tileType)}{item.unseenCopies === 0 && <span className="text-amber-200">All copies accounted for</span>}</div>)}</div>
        <p className="mt-2 text-neutral-300">Check Scoring before claiming: the winning tile and method can change which finishes reach eight points.</p>
      </section>}
      {onScoring && <button type="button" onClick={onScoring} className="min-h-11 rounded-md border border-indigo-500 px-3 text-indigo-200">Check the points →</button>}
    </div>
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold uppercase tracking-wide text-neutral-400">{afterDiscard ? `After discarding ${tileDisplayName(afterDiscard)}` : 'Current shape — before discard'}</span>
        <p className="text-sm text-neutral-100">
          {rulesMode === 'practice'
            ? `${shantenLabel(standardRoute.shanten)} — make four groups and a pair`
            : `Closest shape: ${SHAPE_LABEL[plan.shanten.shape]}`}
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
              const meta = fanMetaForMatch(fan)
              return (
                <li key={fan.fanId} role="listitem" className="flex justify-between text-neutral-100">
                  <span>
                    {meta.name}
                    {fan.count > 1 ? ` x${fan.count}` : ''}
                  </span>
                  <span className="font-mono text-neutral-300">{pointsForFanMatch(fan)}</span>
                </li>
              )
            })}
          </ul>
          <p className="mt-1 text-xs text-neutral-500">Already guaranteed by your melds or waits — final scoring still applies the rulebook's combination and exclusion rules.</p>
        </div>
      )}

      {rulesMode === 'mcr' && !analysis && <WaitsPanel state={state} forSeat={forSeat} />}
    </div>
  )
}

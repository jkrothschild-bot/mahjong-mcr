import type { GameState, Hand, PreTenpaiAnalysis, Seat, TileTypeId } from '@mahjong-mcr/engine'
import { tileDisplayName } from '../board/tileNames.js'
import { TileFaceContent } from '../tiles/TileFaceContent.js'
import { tileFaceCompactClassName } from '../tiles/tileStyles.js'
import { chowComparison, primaryStrategy, scoringPlanName, selectedStrategy, supportedPlans, STRATEGIC_SHAPE_LABEL } from './strategicPresentation.js'
import { closeAlternativeReason, discardPlanExplanation, honourPungExplanation } from './discardExplanation.js'
export { STRATEGIC_SHAPE_LABEL } from './strategicPresentation.js'

export function StrategicRoutes({ analysis }: { analysis: PreTenpaiAnalysis }) {
  const selected = analysis.discards.find(item => item.tile === analysis.recommendedDiscard)
  if (!selected) return null
  const routes = selected.routes.toSorted((a, b) =>
    (b.completedExamples > 0 ? 1 : 0) - (a.completedExamples > 0 ? 1 : 0) ||
    (a.distance ?? Infinity) - (b.distance ?? Infinity) ||
    b.completedExamples - a.completedExamples)
  return (
    <section className="flex flex-col gap-2 text-sm" aria-label="Five winning structures">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-neutral-400">Promising structures and alternatives</h4>
      <ul className="flex flex-col gap-2">
        {routes.map(route => {
          const useful = route.usefulTiles.reduce((sum, tile) => sum + tile.unseen, 0)
          return <li key={route.shape} className="rounded border border-neutral-700 p-2">
            <div className="flex justify-between gap-2"><strong>{STRATEGIC_SHAPE_LABEL[route.shape]}</strong><span>{route.distance === null ? 'No available structure found' : `${route.distance} incoming tile${route.distance === 1 ? '' : 's'}${route.distanceEvidence === 'structuralEstimate' ? ' (structural estimate)' : ''}`} · {useful} useful unseen cop{useful === 1 ? 'y' : 'ies'}</span></div>
            {route.supportingTiles.length > 0 && <p className="text-neutral-300">Supporting: {route.supportingTiles.map(tileDisplayName).join(', ')}</p>}
            {route.missingTiles.length > 0 && <p className="text-neutral-300">One example needs: {route.missingTiles.map(item => `${item.count} ${tileDisplayName(item.type)} (${item.unseen} unseen)`).join(', ')}</p>}
            {route.completedExamples > 0 && <p className="text-emerald-300">{route.completedExamples} verified completed-hand example{route.completedExamples === 1 ? '' : 's'} reach 8 points under at least one ordinary win method.</p>}
            {route.pointsRange && <p className="text-neutral-400">Scored completed-hand examples: {route.pointsRange[0]}–{route.pointsRange[1]} points across modeled win methods; future scores may differ.</p>}
            <p className={route.claimInvalidates ? 'text-amber-300' : 'text-neutral-400'}>
              {route.claimInvalidates ? 'Claiming a meld would close this structure.' : 'A meld claim does not automatically close this structure; the remaining tiles still have to fit.'}
            </p>
          </li>
        })}
      </ul>
      <p className="text-xs text-neutral-400">{analysis.assumptions} {analysis.scoreBudgetReached ? `Only ${analysis.scoredTargets} of ${analysis.reachableTargets} available examples within the search horizon were scored.` : ''}</p>
    </section>
  )
}

export function StrategicBestMove({ analysis, hand, state, forSeat, unseenCounts, onHandPlan }: { analysis: PreTenpaiAnalysis; hand?: Hand; state?: GameState; forSeat?: Seat; unseenCounts?: Readonly<Record<TileTypeId, number>>; onHandPlan?: () => void }) {
  const selected = selectedStrategy(analysis)
  if (!selected) return null
  const primary = primaryStrategy(analysis)
  const plans = supportedPlans(analysis).slice(0, 2)
  const equal = analysis.comparison?.equallyEffective ?? []
  const differentConditions = equal.some(item => item.methodSupport === 'conditional' ||
    JSON.stringify(analysis.discards.find(discard => discard.tile === item.tile)?.planKeys?.toSorted()) !== JSON.stringify(selected.planKeys?.toSorted()))
  const close = analysis.comparison?.closeAlternatives ?? (equal.length > 0 ? [] : analysis.comparison?.alternatives ?? [])
  const partial = analysis.comparison?.partial ?? (analysis.scoreBudgetReached || analysis.generationBounded === true)
  const comparison = equal.length === 0 ? chowComparison(analysis, hand) : undefined
  const reason = discardPlanExplanation(analysis, hand)
  const honour = honourPungExplanation(analysis, hand, state, forSeat, unseenCounts)
  const closeReason = closeAlternativeReason(analysis)
  const chowNames = comparison?.preserved.map(chow => `${chow.map(type => type.slice(1)).join('–')} ${tileDisplayName(chow[0]!).split(' ').slice(1).join(' ')}`)
  const useful = plans.length > 1 ? plans[0]!.usefulTiles.filter(tile => plans[1]!.usefulTiles.some(other => other.type === tile.type)) : plans[0]?.usefulTiles ?? []
  const nextTiles = (useful.length > 0 ? useful : plans[0]?.usefulTiles ?? []).filter(tile => tile.unseen > 0).slice(0, 2)
  return <div className="flex flex-col gap-2.5" data-testid="strategic-best-move">
    <div className="flex items-center gap-3">
      <div className={tileFaceCompactClassName()} role="img" aria-label={tileDisplayName(selected.tileType)}><TileFaceContent typeId={selected.tileType} /></div>
      <div><p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">{equal.length > 0 ? 'One of the equally effective discards' : partial ? 'Suggested discard — partial search' : close.length > 0 ? 'Preferred discard with close alternatives' : analysis.comparison?.status === 'clearPreference' ? 'Preferred among checked discards' : 'Suggested discard'}</p><h4 className="text-lg font-semibold text-neutral-100">Discard {tileDisplayName(selected.tileType)}</h4></div>
    </div>
    {equal.length > 0 && <p className="text-sm text-indigo-200" data-testid="equally-effective-discards">{equal.map(item => tileDisplayName(item.tileType)).join(', ')} {equal.length === 1 ? 'is an equally effective alternative' : 'are equally effective alternatives'} by all checked ranking measures, including distance and useful finishing copies.{differentConditions ? ' Their scoring combinations and final-tile conditions may differ.' : ''}</p>}
    <p className="text-sm text-neutral-200">{comparison
      ? `Keep ${chowNames!.join(' and ')} available. These runs of three give you a choice of chows if you change plans.`
      : reason ?? (primary ? `Explore ${STRATEGIC_SHAPE_LABEL[primary.shape]}; no scored plan yet establishes why this tile should go. Recheck after the next draw.` : 'No scored plan yet establishes a preferred discard. Recheck after the next draw.')}</p>
    {plans.length > 0 && <section aria-label="Supported scoring plans" className="flex flex-col gap-1 rounded-md border border-indigo-800 bg-indigo-950/30 p-2 text-sm">
      <h5 className="text-xs font-semibold uppercase tracking-wide text-indigo-200">Supported scoring plans</h5>
      {plans.map(plan => <div key={plan.key} data-testid="advice-scoring-plan">
          <p className="font-semibold text-neutral-100">{scoringPlanName(plan)}</p>
          {plans.some(other => other.methodSupport !== plan.methodSupport) && plan.methodSupport !== 'bothMethods' && <p className="text-neutral-300">{plan.methodSupport === 'selfDrawOnly' ? 'The shown combination uses self-draw.' : plan.methodSupport === 'discardOnly' ? 'The shown combination uses a discard win.' : 'The qualifying win method depends on the final tile; see Scoring.'}</p>}
        </div>)}
      {plans.every(plan => plan.methodSupport === plans[0]!.methodSupport) && plans[0]!.methodSupport !== 'bothMethods' && <p className="text-neutral-300">{plans[0]!.methodSupport === 'selfDrawOnly' ? 'The shown combination uses self-draw.' : plans[0]!.methodSupport === 'discardOnly' ? 'The shown combination uses a discard win.' : 'The qualifying win method depends on the final tile; see Scoring.'}</p>}
    </section>}
    {honour && <p className="text-sm text-neutral-300" data-testid="honour-pung-potential">{honour}</p>}
    {analysis.tieBreakExplanation && <p className="text-sm text-neutral-300">{analysis.tieBreakExplanation}</p>}
    {unseenCounts?.[selected.tileType] === 0 && /^[CDB][1-9]$/.test(selected.tileType) && <p className="text-sm text-neutral-300">No unseen copies of {tileDisplayName(selected.tileType)} remain. You cannot collect another copy for a pair or pung; its use in chows, existing groups and special structures is assessed separately.</p>}
    {nextTiles.length > 0 && <p className="text-sm text-neutral-200">Look for {nextTiles.map(tile => tileDisplayName(tile.type)).join(' or ')}{plans.length > 1 && useful.length > 0 ? ' — useful to both checked plans' : ' to develop the plan'}. Reassess after the next draw.</p>}
    {comparison && <details className="rounded-md border border-neutral-700 px-3 py-1 text-sm">
      <summary className="min-h-11 cursor-pointer py-3 font-medium text-indigo-200">Why keep {tileDisplayName(comparison.other.tileType)}?</summary>
      <p className="pb-2 text-neutral-300">Discarding {tileDisplayName(comparison.other.tileType)} would break {comparison.preserved.length === 2 ? 'both runs' : `these ${comparison.preserved.length} runs`}. Both discards retain the same number of nearest checked scoring finishes. Keeping the runs is one benefit of this recommendation.</p>
    </details>}
    {selected.nearestQualifyingDistance === null && <p className="text-sm text-amber-200">No eight-point finish was verified within the current search. Treat this as a shape suggestion and reassess after the next draw.</p>}
    {close.length > 0 && <p className="text-xs text-neutral-400" data-testid="close-discards">{close.map(item => tileDisplayName(item.tileType)).join(' or ')} {close.length === 1 ? 'is a close alternative' : 'are close alternatives'}{analysis.comparison?.closeAlternatives && selected.nearestQualifyingDistance !== null ? ', with different checked results.' : ' under the checked conditions.'} {closeReason}</p>}
    {(analysis.comparison?.unknownCloser || (analysis.comparison?.closeCall && analysis.comparison.alternatives.length === 0))
      ? <p className="text-xs text-amber-200">A closer structure remains unchecked. More scoring may change this suggestion.</p>
      : partial && <p className="text-xs text-amber-200">Some finishes remain unchecked; further analysis may change this suggestion.</p>}
    {onHandPlan && <button type="button" onClick={onHandPlan} className="min-h-11 rounded-md border border-indigo-500 px-3 text-left text-sm text-indigo-200 hover:bg-indigo-950">See what to collect →</button>}
  </div>
}

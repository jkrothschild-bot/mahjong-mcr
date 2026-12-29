import type { GameState, Hand, PreTenpaiAnalysis, Seat, TileTypeId } from '@mahjong-mcr/engine'
import { tileDisplayName } from '../board/tileNames.js'
import { TileFaceContent } from '../tiles/TileFaceContent.js'
import { tileFaceCompactClassName } from '../tiles/tileStyles.js'
import { chowComparison, featuredPlans, primaryStrategy, scoringPlanName, selectedStrategy, STRATEGIC_SHAPE_LABEL, type ScoredScenario } from './strategicPresentation.js'
import { TileStrip } from './CoachTiles.js'
import { planAdvice } from './planAdvice.js'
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

function PlanCard({ advice, index }: { advice: NonNullable<ReturnType<typeof planAdvice>>; index: number }) {
  const { plan, example, group, finish, claim, development } = advice
  const qualifies = (s?: ScoredScenario) => s && s.basicPoints >= 8 && s.supportsPlan !== false
  const discard = qualifies(group.discard)
  const draw = qualifies(group.selfDraw)
  const other = discard ? group.selfDraw : group.discard
  const method = discard ? 'Discard win' : 'Self-draw'
  const otherMethod = discard ? 'Self-draw' : 'Discard win'
  const sameTotals = finish.finalTiles.length === example.missingTiles.length
  const last = finish.finalTiles.map(tileDisplayName).join(' or ')
  return <article data-testid="advice-scoring-plan" className={`flex min-w-0 flex-col gap-1.5 rounded-lg border p-3 text-sm leading-5 ${index === 0 ? 'border-indigo-400/70 bg-indigo-950/40' : 'border-neutral-600 bg-neutral-800/60'}`}>
    <div className="flex flex-wrap items-center justify-between gap-x-2">
      <h5 className="font-semibold text-indigo-200">{index === 0 ? 'Main plan' : 'Alternative'}</h5>
      <span className="font-medium text-neutral-200">{plan.distance} more tile{plan.distance === 1 ? '' : 's'} needed</span>
    </div>
    <p className="text-base font-semibold leading-5 text-neutral-100">{scoringPlanName(plan)}</p>
    <div className="flex flex-wrap gap-x-3 text-emerald-200">
      {discard && <span>Discard win <strong className="text-lg">{group.discard!.basicPoints}</strong> points</span>}
      {draw && <span>Self-draw <strong className="text-lg">{group.selfDraw!.basicPoints}</strong> points</span>}
    </div>
    {!sameTotals && <div className="text-neutral-300">With {last} last</div>}
    <div className="flex flex-wrap items-center gap-2">
      <span className="font-medium text-neutral-200">Collect</span>
      <TileStrip label="Collect for this finish" tiles={example.missingTiles} small />
    </div>
    <div className="text-neutral-200">{development}</div>
    <div className="mt-auto text-amber-200">
      {claim} {!(draw && discard) && <strong>{other && other.basicPoints >= 8
        ? `${otherMethod} scores ${other.basicPoints} with another pattern.`
        : `${method} ${other ? 'needed here' : 'verified'}. ${otherMethod} ${other ? `scores ${other.basicPoints} (below 8).` : 'unchecked.'}`}</strong>}
    </div>
  </article>
}

export function StrategicBestMove({ analysis, hand, state, forSeat, unseenCounts, onHandPlan }: { analysis: PreTenpaiAnalysis; hand?: Hand; state?: GameState; forSeat?: Seat; unseenCounts?: Readonly<Record<TileTypeId, number>>; onHandPlan?: () => void }) {
  const selected = selectedStrategy(analysis)
  if (!selected) return null
  const primary = primaryStrategy(analysis)
  const plans = featuredPlans(analysis)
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
  const cards = plans.map(planAdvice).filter(card => card !== undefined)
  const flexible = cards.length === 2 ? [...cards[0]!.useful].filter(type => cards[1]!.useful.has(type)) : []
  return <div className="flex flex-col gap-2" data-testid="strategic-best-move">
    <div className="flex items-center gap-3">
      <div className={tileFaceCompactClassName()} role="img" aria-label={tileDisplayName(selected.tileType)}><TileFaceContent typeId={selected.tileType} /></div>
      <div>
        <h4 className="text-xl font-semibold text-neutral-100">Discard {tileDisplayName(selected.tileType)}</h4>
        <p className="text-sm text-neutral-200">{comparison
          ? `Keep ${chowNames!.join(' and ')} together.`
          : reason ?? (primary ? `Explore ${STRATEGIC_SHAPE_LABEL[primary.shape]} and recheck after your next draw.` : 'Recheck after your next draw.')}</p>
      </div>
    </div>
    {cards.length > 0 && <section aria-label="Supported scoring plans" className="flex flex-col gap-2">
      <div className="grid gap-2 sm:grid-cols-2">
        {cards.map((card, index) => <PlanCard key={card.plan.key} advice={card} index={index} />)}
      </div>
      {flexible.length > 0 && <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-semibold text-indigo-200">Useful for both plans</p>
        <TileStrip label="Useful for both plans" tiles={flexible.map(type => ({ type, count: 1 }))} small />
      </div>}
      <p className="text-sm text-neutral-300">Examples before flowers · 8 to win. {partial ? 'Other finishes may be possible.' : 'The last tile can change the score.'}</p>
    </section>}
    {analysis.tieBreakExplanation && <p className="text-sm text-neutral-300">{analysis.tieBreakExplanation}</p>}
    {unseenCounts?.[selected.tileType] === 0 && /^[CDB][1-9]$/.test(selected.tileType) && <p className="text-sm text-neutral-300">No unseen copies of {tileDisplayName(selected.tileType)} remain. You cannot collect another copy for a pair or pung; its use in chows, existing groups and special structures is assessed separately.</p>}
    {comparison && <details className="rounded-md border border-neutral-700 px-3 py-1 text-sm">
      <summary className="min-h-11 cursor-pointer py-3 font-medium text-indigo-200">Why keep {tileDisplayName(comparison.other.tileType)}?</summary>
      <p className="pb-2 text-neutral-300">Discarding {tileDisplayName(comparison.other.tileType)} would break {comparison.preserved.length === 2 ? 'both runs' : `these ${comparison.preserved.length} runs`}. Both discards retain the same number of nearest checked scoring finishes. Keeping the runs is one benefit of this recommendation.</p>
    </details>}
    {selected.nearestQualifyingDistance === null && <p className="text-sm text-amber-200">No eight-point finish was verified within the current search. Treat this as a shape suggestion and reassess after the next draw.</p>}
    <div className="flex flex-wrap items-start gap-2 text-sm text-indigo-200">
      {(close.length > 0 || equal.length > 0) && <details className="min-w-0 flex-1 text-sm text-neutral-300">
      <summary className="min-h-11 cursor-pointer py-3 text-indigo-200">Other discards</summary>
      {equal.length > 0 && <p data-testid="equally-effective-discards">{equal.map(item => tileDisplayName(item.tileType)).join(', ')} {equal.length === 1 ? 'is an equally effective alternative' : 'are equally effective alternatives'} for the options checked.{differentConditions ? ' Their scoring combinations and final-tile conditions may differ.' : ''}</p>}
      {close.length > 0 && <p data-testid="close-discards">{close.map(item => tileDisplayName(item.tileType)).join(' or ')} {close.length === 1 ? 'is a close alternative' : 'are close alternatives'}{analysis.comparison?.closeAlternatives && selected.nearestQualifyingDistance !== null ? ', with different checked results.' : ' under the checked conditions.'} {closeReason}</p>}
    </details>}
      {(analysis.comparison?.unknownCloser || (analysis.comparison?.closeCall && analysis.comparison.alternatives.length === 0))
      ? <p className="text-xs text-amber-200">A closer structure remains unchecked. More scoring may change this suggestion.</p>
      : null}
      {honour && <details className="min-w-0 flex-1 text-neutral-300">
        <summary className="min-h-11 cursor-pointer py-3 text-indigo-200">Honour points</summary>
        <p data-testid="honour-pung-potential">{honour}</p>
      </details>}
      {onHandPlan && <button type="button" onClick={onHandPlan} className="min-h-11 rounded-md border border-indigo-500 px-3 text-left hover:bg-indigo-950">See what to collect →</button>}
    </div>
  </div>
}

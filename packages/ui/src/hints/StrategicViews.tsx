import { useRef, useState } from 'react'
import { fanMetaForMatch, pointsForFanMatch, type Hand, type PreTenpaiAnalysis, type StrategicScoringPlan } from '@mahjong-mcr/engine'
import { tileDisplayName } from '../board/tileNames.js'
import { AvailableTiles, CoachTile, TargetHand, TileStrip } from './CoachTiles.js'
import { planAdvice } from './planAdvice.js'
import { strategicFallback, type StrategicFallback } from './strategicFallback.js'
import {
  compactTiles, featuredPlans, handCounts, groupScoredExamples, interchangeableDrawCount, primaryExamples, primaryStrategy, representativePlanFinish,
  scoringPlanName, selectedStrategy, supportedPlans, STRATEGIC_SHAPE_LABEL, type ScoredExample, type ScoredGroup, type ScoredScenario,
} from './strategicPresentation.js'

function DiscardContext({ analysis }: { analysis: PreTenpaiAnalysis }) {
  const selected = selectedStrategy(analysis)
  return selected ? <p className="text-xs font-medium text-sky-200">After discarding {tileDisplayName(selected.tileType)}</p> : null
}

const disclosureClass = 'rounded-md border border-neutral-700 px-3 py-1 text-sm'
const summaryClass = 'min-h-11 cursor-pointer py-3 font-medium text-indigo-200'

function SwitchGuidance({ fallback, onView }: { fallback: StrategicFallback; onView: () => void }) {
  const { plan, draw, remaining, distance, mainDistance, commonMethods, example } = fallback
  const drawn = example.missingTiles.find(tile => tile.type === draw)!
  const warning = planAdvice({ ...plan, examples: [example] })?.warning
  return <div data-testid="strategic-fallback" className="flex flex-col gap-2 rounded-lg border border-indigo-800 bg-indigo-950/30 p-3">
    <div className="flex items-center gap-3">
      <CoachTile type={draw} unseen={drawn.unseen} />
      <div>
        <h5 className="font-semibold text-indigo-200">If you draw {tileDisplayName(draw)}</h5>
        <p className="text-base font-semibold text-neutral-100">{scoringPlanName(plan)}</p>
      </div>
    </div>
    <p>{distance === 0 ? 'This completes a winning hand by self-draw.'
      : distance === mainDistance
        ? `This plan catches up. Both plans would need ${distance} more tile${distance === 1 ? '' : 's'}.`
        : `This plan would need ${distance} more tile${distance === 1 ? '' : 's'}, compared with ${mainDistance} for the main plan.`}</p>
    {remaining.length > 0 && <div className="flex flex-wrap items-center gap-3">
      <span>Then collect</span>
      <AvailableTiles tiles={remaining} label="Tiles to collect after the draw" />
    </div>}
    {remaining.length > 0 && commonMethods.length === 2 && <p className="text-emerald-200">You can win on a discard or by self-draw.</p>}
    {remaining.length > 0 && commonMethods.length < 2 && <p className="text-amber-200">{commonMethods.length === 0
      ? 'The winning method depends on the final tile.'
      : plan.methodSupport === 'selfDrawOnly' ? 'Win by self-draw for this plan.'
      : plan.methodSupport === 'discardOnly' ? 'Win on a discard for this plan.'
      : `${commonMethods[0] === 'selfDraw' ? 'Self-draw' : 'A discard win'} works with every remaining final tile. Other methods may depend on the final tile.`}</p>}
    {warning && <p className="text-amber-200">{warning}</p>}
    <button type="button" className="min-h-11 rounded-md border border-indigo-500 px-3 text-indigo-200 hover:bg-indigo-950"
      onClick={onView}>View alternative arrangement</button>
  </div>
}

export function StrategicHandPlan({ analysis, hand }: { analysis: PreTenpaiAnalysis; hand?: Hand }) {
  const [selection, setSelection] = useState<{ analysis: PreTenpaiAnalysis; plan: StrategicScoringPlan; example?: ScoredExample }>()
  const details = useRef<HTMLDetailsElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const selected = selectedStrategy(analysis)
  const primary = primaryStrategy(analysis)
  if (!selected || !primary) return <p className="text-sm text-neutral-300">No plan is available for this position.</p>
  const plans = featuredPlans(analysis)
  const chosen = selection?.analysis === analysis ? selection : undefined
  const plan = chosen?.plan ?? plans[0]
  const first = plan && planAdvice(plan)
  // Offer a second verified collection for the same pattern only if the
  // missing tiles differ. Each selection uses one complete engine example.
  const variant = plan?.examples.find(item => item !== first?.example &&
    item.scenarios.some(s => s.supportsPlan !== false && s.basicPoints >= 8) &&
    compactTiles(item.missingTiles) !== compactTiles(first?.example.missingTiles ?? []))
  const card = chosen?.example && plan ? planAdvice({ ...plan, examples: [chosen.example] }) : first
  const alternate = plan !== plans[0]
  const other = alternate ? plans[0] : plans[1]
  const fallback = alternate ? undefined : strategicFallback(analysis)
  const examples = alternate ? plan!.examples : primaryExamples(analysis)
  const interchangeable = interchangeableDrawCount(analysis, examples)
  const useful = interchangeable === undefined ? [] : [...new Map(
    examples.flatMap(example => example.missingTiles).map(tile => [tile.type, tile])
  ).values()]
  const held = hand ? handCounts(hand, selected.tile) : {}
  const surplus = card ? Object.entries(held).map(([type, count]) => ({
    type, count: count - (card.example.retainedTiles.find(tile => tile.type === type)?.count ?? 0),
  })).filter(tile => tile.count > 0) : []
  const showArrangement = (next: StrategicScoringPlan, example?: ScoredExample) => {
    setSelection({ analysis, plan: next, example })
    if (details.current) details.current.open = false
    heading.current?.focus()
    heading.current?.scrollIntoView?.({ block: 'start' })
  }

  return <section className="flex flex-col gap-2 text-sm" data-testid="strategic-hand-plan">
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <h4 ref={heading} tabIndex={-1} className="text-base font-semibold text-neutral-100">
        {plan ? scoringPlanName(plan) : STRATEGIC_SHAPE_LABEL[primary.shape]}
      </h4>
      <DiscardContext analysis={analysis} />
    </div>
    {card ? <TargetHand example={card.example} scenario={card.scenario} /> : <div>
      <p className="text-neutral-300">One possible shape to aim for</p>
      <TileStrip tiles={primary.supportingTiles.map(type => ({ type, count: 1 }))} label="Supporting tiles" small />
      {primary.missingTiles.length > 0 && <p>Try collecting {compactTiles(primary.missingTiles)}.</p>}
    </div>}
    {surplus.length > 0 && <div className="flex flex-wrap items-center gap-2 text-neutral-200">
      <span>Let these go as replacements arrive</span>
      <TileStrip tiles={surplus} label="Surplus tiles" small />
    </div>}
    {card?.warning && <p className="text-amber-200">{card.warning}</p>}
    {(other || variant || interchangeable !== undefined || fallback) && <details ref={details} className={disclosureClass}
      onToggle={event => {
        if (event.currentTarget.open) event.currentTarget.scrollIntoView?.({ block: 'nearest' })
      }}>
      <summary className={summaryClass}>When to consider another strategy</summary>
      <div className="flex flex-col gap-3 pb-2 text-neutral-200">
        {fallback && <SwitchGuidance fallback={fallback} onView={() => showArrangement(fallback.plan, fallback.example)} />}
        {other && other.key !== fallback?.plan.key && <button type="button" onClick={() => showArrangement(other)}
          className="min-h-11 rounded-md border border-indigo-500 p-3 text-left text-indigo-200 hover:bg-indigo-950">
          <strong>{alternate ? 'View main plan' : fallback ? 'View the alternative from Advice' : 'View alternative arrangement'}</strong>
          <span className="block text-neutral-100">{scoringPlanName(other)}</span>
        </button>}
        {plan && variant && interchangeable === undefined && <div className="flex flex-wrap items-center justify-between gap-2">
          <AvailableTiles tiles={(chosen?.example ? first!.example : variant).missingTiles} label="Tiles for another arrangement" />
          <button type="button" onClick={() => showArrangement(plan, chosen?.example ? undefined : variant)}
            className="min-h-11 rounded-md border border-neutral-600 px-3 text-left text-indigo-200">
            {chosen?.example ? 'Original arrangement' : 'Another arrangement'}
          </button>
        </div>}
        {interchangeable !== undefined && <div className="flex flex-col gap-1">
          <p>Collect any {interchangeable} different types below</p>
          <AvailableTiles tiles={useful.map(tile => ({ ...tile, count: 1 }))} label="Useful draw candidates" />
        </div>}
      </div>
    </details>}
  </section>
}

function groupName(group: ScoredGroup) {
  const matches = group.discard && group.selfDraw
    ? group.discard.fanMatches.filter(fan => group.selfDraw!.fanMatches.some(other => other.fanId === fan.fanId && other.count === fan.count && other.variant === fan.variant))
    : (group.discard ?? group.selfDraw)?.fanMatches ?? []
  if (matches.length > 0) return matches.map(fan => `${fanMetaForMatch(fan).name}${fan.count > 1 ? ` ×${fan.count}` : ''}`).join(' + ')
  const byMethod = [group.discard, group.selfDraw].filter((scenario): scenario is ScoredScenario => !!scenario).map(scenario =>
    `${scenario.winMethod === 'discard' ? 'Discard' : 'Self-draw'}: ${scenario.fanMatches.map(fan => fanMetaForMatch(fan).name).join(' + ') || 'no scoring pattern'}`)
  return byMethod.join('; ') || 'Completed scoring pattern'
}

function MethodFans({ scenario, onFanClick }: { scenario: ScoredScenario | undefined; onFanClick?: (fanId: number) => void }) {
  if (!scenario) return <p className="text-neutral-400">This method was not checked.</p>
  return <ul className="flex flex-col gap-1 text-sm" aria-label={`${scenario.winMethod === 'discard' ? 'Discard win' : 'Self-draw'} fan contributions`}>
    {scenario.fanMatches.map((fan, index) => <li key={index} className="flex justify-between gap-2">
      {onFanClick ? <button type="button" className="min-h-11 text-left underline decoration-dotted underline-offset-2 text-indigo-200" onClick={() => onFanClick(fan.fanId)}>{fanMetaForMatch(fan).name}{fan.count > 1 ? ` ×${fan.count}` : ''}</button>
        : <span>{fanMetaForMatch(fan).name}{fan.count > 1 ? ` ×${fan.count}` : ''}</span>}
      <span className="shrink-0 self-center">{pointsForFanMatch(fan)}</span>
    </li>)}
    <li className="flex justify-between border-t border-neutral-700 pt-1 font-semibold"><span>Total</span><span>{scenario.basicPoints}</span></li>
  </ul>
}

function LegacyStrategicScoring({ analysis, onFanClick }: { analysis: PreTenpaiAnalysis; onFanClick?: (fanId: number) => void }) {
  const examples = primaryExamples(analysis)
  const groups = groupScoredExamples(examples)
  const [selection, setSelection] = useState<{ key: string; example: number }>()
  const active = groups.find(group => group.key === selection?.key) ?? groups[0]
  const finish = active?.finishes[(selection?.key === active.key ? selection.example : 0) % active.finishes.length]
  const partial = analysis.scoreBudgetReached || analysis.generationBounded
  const allQualifyBoth = examples.length > 0 && examples.every(example => example.missingTiles.length > 0 && example.missingTiles.every(tile =>
    (['discard', 'selfDraw'] as const).every(method => example.scenarios.some(scenario => scenario.winningTileType === tile.type && scenario.winMethod === method && scenario.basicPoints >= 8))))

  return <section className="flex min-w-0 flex-col gap-3 text-sm" data-testid="strategic-scoring">
    <DiscardContext analysis={analysis} />
    <div><p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">Ordinary wins, before flowers</p>
      <h4 className="text-lg font-semibold text-neutral-100">{examples.length === 0 ? 'No scored finish available yet' : allQualifyBoth ? `${examples.length} checked examples reach at least 8` : 'Compare points by winning method'}</h4>
    </div>
    {partial && <p className="rounded border border-amber-800 p-2 text-amber-200">Partial search: these are checked examples, not all possible finishes.</p>}
    {examples.length === 0 && <p className="text-neutral-300">The current plan is a shape suggestion. No completed scoring example was verified within the search limits. Reassess after the hand changes.</p>}
    {groups.length > 0 && <>
      <table aria-label="Scored completion examples" className="w-full table-fixed text-left text-sm">
        <colgroup><col /><col className="w-16" /><col className="w-16" /></colgroup>
        <thead className="text-xs text-neutral-400"><tr><th className="pb-2">Completed pattern</th><th className="pb-2 text-center">Discard win</th><th className="pb-2 text-center">Self-draw</th></tr></thead>
        <tbody>{groups.map(group => <tr key={group.key} className="border-t border-neutral-700">
          <td className="py-1 pr-2"><button type="button" aria-pressed={group === active} onClick={() => setSelection({ key: group.key, example: 0 })} className={`min-h-11 w-full rounded px-1 text-left ${group === active ? 'bg-indigo-950 text-indigo-200' : 'text-neutral-200 hover:bg-neutral-800'}`}>
            <span className="block">{groupName(group)}</span><span className="text-xs text-neutral-400">{group.finishes.length} example{group.finishes.length === 1 ? '' : 's'}</span>
          </button></td>
          {[group.discard, group.selfDraw].map((scenario, index) => <td key={index} className={`text-center font-semibold ${scenario && scenario.basicPoints < 8 ? 'text-amber-200' : 'text-emerald-200'}`}>
            {scenario?.basicPoints ?? '—'}{scenario && scenario.basicPoints < 8 && <span className="block text-xs font-normal">below 8</span>}
          </td>)}
        </tr>)}</tbody>
      </table>
      <p className="text-xs text-neutral-400">Discard win means winning on another player’s discard. Choose a pattern, then expand its finish below. Example counts are not odds.</p>
      {active && finish && <details key={active.key} className={disclosureClass}>
        <summary className={summaryClass}>Show a scored finish</summary>
        <div className="flex flex-col gap-3 pb-2">
          <p className="font-medium text-neutral-200">Collect this complete set</p>
          <TileStrip tiles={finish.example.missingTiles} label="Scored finish missing tiles" />
          <p className="text-xs text-neutral-300">{finish.example.missingTiles.map(tile => `${tile.count} × ${tileDisplayName(tile.type)}`).join(' · ')}</p>
          <p className="text-neutral-300">{finish.finalTiles.length === finish.example.missingTiles.length ? 'Any of these missing types can be the final tile for this row.' : `For this row, the final tile must be ${finish.finalTiles.map(tileDisplayName).join(' or ')}.`}</p>
          <div className="grid grid-cols-2 gap-3">
            <div><h5 className="mb-1 font-semibold text-neutral-200">Discard win</h5><MethodFans scenario={active.discard} onFanClick={onFanClick} /></div>
            <div><h5 className="mb-1 font-semibold text-neutral-200">Self-draw</h5><MethodFans scenario={active.selfDraw} onFanClick={onFanClick} /></div>
          </div>
          {active.finishes.length > 1 && <button type="button" className="min-h-11 rounded border border-indigo-600 px-3 text-left text-indigo-200" onClick={() => setSelection({ key: active.key, example: ((selection?.key === active.key ? selection.example : 0) + 1) % active.finishes.length })}>Next example →</button>}
        </div>
      </details>}
    </>}
  </section>
}

function ScoringPlanExample({ plan, onFanClick }: { plan: StrategicScoringPlan; onFanClick?: (fanId: number) => void }) {
  const [exampleIndex, setExampleIndex] = useState(0)
  const representative = representativePlanFinish(plan)
  const groups = groupScoredExamples(plan.examples)
  const finishes = groups.filter(group => [group.discard, group.selfDraw].some(scenario => scenario && scenario.basicPoints >= 8 && scenario.supportsPlan !== false))
    .flatMap(group => group.finishes.map(finish => ({ group, finish })))
  const primary = representative && finishes.find(item => item.group.key === representative.group.key && item.finish.example === representative.example)
  const ordered = primary ? [primary, ...finishes.filter(item => item !== primary)] : finishes
  const selected = ordered[exampleIndex % ordered.length]
  if (!selected) return null
  const { group, finish } = selected
  const example = finish.example
  return <section aria-label={scoringPlanName(plan)} data-testid="scoring-plan" className="flex min-w-0 flex-col gap-2 rounded-md border border-indigo-800 bg-indigo-950/20 p-3">
    <h5 className="font-semibold text-neutral-100">{scoringPlanName(plan)}</h5>
    <table aria-label={`Ordinary points for ${scoringPlanName(plan)}`} className="w-full table-fixed text-center text-sm">
      <thead className="text-xs text-neutral-400"><tr><th className="py-1">Discard win</th><th className="py-1">Self-draw</th></tr></thead>
      <tbody><tr>{[group.discard, group.selfDraw].map((scenario, index) => <td key={index} className={`py-1 font-semibold ${scenario && scenario.basicPoints >= 8 ? 'text-emerald-200' : 'text-amber-200'}`}>
        {scenario ? `${scenario.basicPoints} points` : 'Not checked'}
        {scenario && <span className="block text-xs font-normal">{scenario.basicPoints >= 8 ? scenario.supportsPlan === false ? 'Qualifies via another pattern' : 'At least 8 before flowers' : 'Below 8 before flowers'}</span>}
      </td>)}</tr></tbody>
    </table>
    <p className="text-neutral-200">{finish.finalTiles.length === example.missingTiles.length
      ? 'Any of these missing types can be the final tile for this example.'
      : `For these totals, the final tile must be ${finish.finalTiles.map(tileDisplayName).join(' or ')}.`}</p>
    <div className="grid grid-cols-2 gap-3">
      <div><h6 className="mb-1 font-semibold text-neutral-200">Discard win</h6><MethodFans scenario={group.discard} onFanClick={onFanClick} /></div>
      <div><h6 className="mb-1 font-semibold text-neutral-200">Self-draw</h6><MethodFans scenario={group.selfDraw} onFanClick={onFanClick} /></div>
    </div>
    <details className="rounded border border-neutral-700 px-2">
      <summary className={summaryClass}>Show this plan’s worked finish</summary>
      <div className="flex flex-col gap-3 pb-2">
        <p className="text-xs text-neutral-400">{plan.examples.length} checked finish{plan.examples.length === 1 ? '' : 'es'} support this plan; these are examples, not odds.</p>
        <p className="font-medium text-neutral-200">Collect this complete set</p>
        <TileStrip tiles={example.missingTiles} label={`Missing tiles for ${scoringPlanName(plan)}`} />
        <p className="text-xs text-neutral-300">{example.missingTiles.map(tile => `${tile.count} × ${tileDisplayName(tile.type)}`).join(' · ')}</p>
        <p className="text-xs text-neutral-400">These are the awarded fans for one complete finish after scoring exclusions. A different final tile, call or winning method may change them.</p>
        {(example.calls?.length ?? 0) > 0 && <p className="text-xs text-neutral-300">The example keeps your {example.calls!.length} existing declared group{example.calls!.length === 1 ? '' : 's'}; it assumes no additional calls.</p>}
        {ordered.length > 1 && <button type="button" onClick={() => setExampleIndex(index => index + 1)} className="min-h-11 rounded border border-indigo-600 px-3 text-left text-indigo-200">Next checked finish →</button>}
      </div>
    </details>
  </section>
}

function ScoredPlans({ analysis, onFanClick }: { analysis: PreTenpaiAnalysis; onFanClick?: (fanId: number) => void }) {
  const plans = supportedPlans(analysis)
  const primary = featuredPlans(analysis)
  const secondary = plans.filter(plan => !primary.includes(plan))
  const belowEight = (analysis.scoredExamples ?? []).filter(example => example.scenarios.length > 0 && example.scenarios.every(scenario => scenario.basicPoints < 8))
  return <section className="flex min-w-0 flex-col gap-3 text-sm" data-testid="strategic-scoring">
    <DiscardContext analysis={analysis} />
    <h4 className="text-lg font-semibold text-neutral-100">{plans.length > 0 ? 'Scoring plans for this discard' : 'No eight-point finish verified yet'}</h4>
    {(analysis.scoreBudgetReached || analysis.generationBounded) && <p className="text-xs text-amber-200">Partial search: these are supported examples, not every possible finish.</p>}
    {primary.length > 0 ? <div className="flex flex-col gap-3" aria-label="Primary scoring plans">{primary.map(plan => <ScoringPlanExample key={plan.key} plan={plan} onFanClick={onFanClick} />)}</div>
      : <p className="text-neutral-300">Continue improving the hand’s shape and reassess after the next draw. Unchecked finishes remain unknown; a search limit does not rule out a legal win.</p>}
    <p className="text-xs text-neutral-400">Ordinary wins with current winds, before flowers. No future last-wall, kong-replacement or robbing-a-kong bonus is assumed. Example counts are not odds.</p>
    {secondary.length > 0 && <details className={disclosureClass}>
      <summary className={summaryClass}>Other checked scoring plans ({secondary.length})</summary>
      <div className="flex flex-col gap-3 pb-2">{secondary.map(plan => <ScoringPlanExample key={plan.key} plan={plan} onFanClick={onFanClick} />)}</div>
    </details>}
    {belowEight.length > 0 && <details className={disclosureClass}>
      <summary className={summaryClass}>Checked finishes below eight</summary>
      <p className="mb-2 text-xs text-neutral-400">These particular ordinary finishes fall short. They do not show that the hand can never qualify.</p>
      {groupScoredExamples(belowEight).map(group => <div key={group.key} className="mb-2 border-t border-neutral-700 pt-2">
        <p className="text-xs text-neutral-300">{groupName(group)}</p>
        <p className="text-xs text-amber-200">Discard win: {group.discard?.basicPoints ?? 'not checked'}; self-draw: {group.selfDraw?.basicPoints ?? 'not checked'}.</p>
      </div>)}
    </details>}
  </section>
}

export function StrategicScoring(props: { analysis: PreTenpaiAnalysis; onFanClick?: (fanId: number) => void }) {
  return props.analysis.plans === undefined ? <LegacyStrategicScoring {...props} /> : <ScoredPlans {...props} />
}

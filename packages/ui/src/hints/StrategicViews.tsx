import { useState } from 'react'
import { fanMetaForMatch, pointsForFanMatch, type Hand, type PreTenpaiAnalysis, type StrategicScoringPlan, type TileTypeId } from '@mahjong-mcr/engine'
import { tileDisplayName } from '../board/tileNames.js'
import { TileFaceContent } from '../tiles/TileFaceContent.js'
import { tileFaceCompactClassName } from '../tiles/tileStyles.js'
import { StrategicRoutes } from './StrategicAdvice.js'
import { strategicFallback } from './strategicFallback.js'
import {
  compactTiles, groupScoredExamples, interchangeableDrawCount, primaryExamples, primaryStrategy, representativePlanFinish, retainedBlocks,
  retainedCommonTo, scoringPlanName, selectedStrategy, supportedPlans, STRATEGIC_SHAPE_LABEL, type ScoredExample, type ScoredGroup, type ScoredScenario,
} from './strategicPresentation.js'

export function CoachTile({ type }: { type: TileTypeId }) {
  return <div className={tileFaceCompactClassName()} role="img" aria-label={tileDisplayName(type)} title={tileDisplayName(type)}>
    <TileFaceContent typeId={type} />
  </div>
}

function TileStrip({ tiles, label }: { tiles: readonly { type: TileTypeId; count: number }[]; label: string }) {
  return <div aria-label={label} className="flex flex-wrap gap-1">
    {tiles.flatMap(tile => Array.from({ length: tile.count }, (_, copy) => <CoachTile key={`${tile.type}-${copy}`} type={tile.type} />))}
  </div>
}

function DiscardContext({ analysis }: { analysis: PreTenpaiAnalysis }) {
  const selected = selectedStrategy(analysis)
  return selected ? <p className="text-xs font-medium text-sky-200">After discarding {tileDisplayName(selected.tileType)}</p> : null
}

const disclosureClass = 'rounded-md border border-neutral-700 px-3 py-1 text-sm'
const summaryClass = 'min-h-11 cursor-pointer py-3 font-medium text-indigo-200'

function RetainedPlanBlocks({ example }: { example: ScoredExample }) {
  const blocks = retainedBlocks(example)
  if (blocks.length === 0) return null
  return <section aria-label="One scored arrangement" className="flex flex-col gap-2">
    <h5 className="font-medium text-neutral-200">One way to use your retained tiles</h5>
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{blocks.map((block, index) => <div key={index} className="rounded border border-neutral-700 p-2">
      <p className="mb-1 text-xs font-semibold text-neutral-300">{block.kind}</p>
      {block.retained.length > 0 && <TileStrip tiles={block.retained} label={`${block.kind} retained tiles ${index + 1}`} />}
      {block.missing.length > 0 && <p className="mt-1 text-xs text-neutral-400">Collect {compactTiles(block.missing)} for this {block.kind.toLowerCase()}.</p>}
    </div>)}</div>
    <p className="text-xs text-neutral-400">Each held copy is used once in this arrangement. Other checked finishes may arrange the tiles differently.</p>
  </section>
}

export function StrategicHandPlan({ analysis, onScoring }: { analysis: PreTenpaiAnalysis; hand?: Hand; onScoring?: () => void }) {
  const selected = selectedStrategy(analysis)
  const primary = primaryStrategy(analysis)
  if (!selected || !primary) return <p className="text-sm text-neutral-300">No plan is available for this position.</p>
  const plans = supportedPlans(analysis)
  const plan = plans[0]
  const fallback = strategicFallback(analysis)
  const representative = plan ? representativePlanFinish(plan)?.example : undefined
  const examples = primaryExamples(analysis)
  const interchangeable = interchangeableDrawCount(analysis, examples)
  const retained = examples.length > 0 ? retainedCommonTo(examples) : primary.supportingTiles.map(type => ({ type, count: 1 }))
  const retainedCount = retained.reduce((sum, tile) => sum + tile.count, 0)
  const numbered = retained.filter(tile => /^[CDB][1-9]$/.test(tile.type))
  const honours = retained.filter(tile => !/^[CDB][1-9]$/.test(tile.type))
  const useful = [...new Map((examples.length > 0
    ? examples.flatMap(example => example.missingTiles)
    : primary.usefulTiles.map(tile => ({ ...tile, count: 1 }))).map(tile => [tile.type, tile])).values()]
  const concrete = representative?.missingTiles ?? examples[0]?.missingTiles ?? primary.missingTiles
  const hasBlocks = !!representative && retainedBlocks(representative).length > 0

  return <section className="flex flex-col gap-3 text-sm" data-testid="strategic-hand-plan">
    <DiscardContext analysis={analysis} />
    <div><p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">Main plan</p><h4 className="text-lg font-semibold text-neutral-100">{plan ? scoringPlanName(plan) : STRATEGIC_SHAPE_LABEL[primary.shape]}</h4>{plan && <p className="text-xs text-neutral-400">{STRATEGIC_SHAPE_LABEL[plan.shape]}</p>}</div>
    {representative && hasBlocks && <RetainedPlanBlocks example={representative} />}
    {retained.length > 0 && !hasBlocks && <div className="flex flex-col gap-2">
      <p className="font-medium text-neutral-200">{examples.length === 0 ? 'Tiles supporting one possible plan' : examples.some(example => example.retainedTiles.reduce((sum, tile) => sum + tile.count, 0) !== retainedCount)
        ? 'These tiles support every shown finish' : `Keep these ${retainedCount} tiles`}</p>
      {numbered.length > 0 && <TileStrip tiles={numbered} label="Keep numbered tiles" />}
      {honours.length > 0 && <TileStrip tiles={honours} label="Keep honours" />}
    </div>}
    <div className="flex flex-col gap-2 rounded-md border border-indigo-800 bg-indigo-950/30 p-3">
      <p className="font-medium text-neutral-100">{interchangeable !== undefined
        ? `Collect any ${interchangeable} different types below`
        : plan ? 'Collect this set for one checked finish' : 'Useful draws — choose a complete finish'}</p>
      {(interchangeable !== undefined || !plan) && <TileStrip tiles={useful.map(tile => ({ type: tile.type, count: 1 }))} label="Useful draw candidates" />}
      {interchangeable === undefined && <p className="text-xs text-neutral-300">{plan ? 'This is one valid set, including repeated copies where shown. Other draws can lead to different finishes.' : 'These are alternatives across the checked examples. Collecting every tile shown is not the plan.'}</p>}
      {interchangeable === undefined && concrete.length > 0 && <>
        <p className="font-medium text-neutral-200">One example needs</p>
        <TileStrip tiles={concrete} label="One complete missing set" />
        <p className="text-xs text-neutral-300">{concrete.map(tile => `${tile.count} × ${tileDisplayName(tile.type)}`).join(' · ')}</p>
      </>}
    </div>
    <p className={(plan?.claimInvalidates ?? primary.claimInvalidates) ? 'rounded-md border border-amber-800 bg-amber-950/20 p-2 text-amber-200' : 'text-neutral-300'}>
      {(plan?.claimInvalidates ?? primary.claimInvalidates) ? 'Keep the hand closed. Calling a chow, pung or exposed kong would rule out this plan.' : 'Calling changes the shape and may remove points for keeping the hand closed. Recheck the new hand before committing to a call.'}
    </p>
    {fallback && <details className={disclosureClass} data-testid="strategic-fallback">
      <summary className={summaryClass}>When to consider another plan</summary>
      <p className="mb-2 font-medium text-neutral-100">{scoringPlanName(fallback.plan)}</p>
      <p className="mb-2 text-xs text-neutral-400">{fallback.plan.shape === plan?.shape ? 'Another scoring combination within' : 'A different structure:'} {STRATEGIC_SHAPE_LABEL[fallback.plan.shape]}</p>
      <p className="mb-2 text-neutral-300">If you draw {tileDisplayName(fallback.draw)}, {fallback.distance === 0
        ? 'one checked finish completes a hand worth at least eight points by self-draw.'
        : fallback.distance === fallback.mainDistance
          ? `this alternative catches up with the main plan: each would still need ${fallback.distance} more tile${fallback.distance === 1 ? '' : 's'}.`
          : `one checked finish would need ${fallback.distance} more tile${fallback.distance === 1 ? '' : 's'}, compared with ${fallback.mainDistance} for the main plan.`} That draw helps this alternative without advancing a checked main-plan finish.</p>
      {fallback.remaining.length > 0 && <p className="mb-2 text-neutral-300">For that finish, then collect {compactTiles(fallback.remaining)}.</p>}
      {fallback.remaining.length > 0 && fallback.commonMethods.length < 2 && <p className="mb-2 text-amber-200">{fallback.commonMethods.length === 0
        ? 'The winning method depends on the final tile. Check the conditions in Scoring.'
        : `${fallback.commonMethods[0] === 'selfDraw' ? 'Self-draw' : 'A discard win'} is verified for every remaining final tile. Other methods may depend on the final tile; see Scoring.`}</p>}
      {fallback.plan.claimInvalidates ? <p className="mb-2 text-amber-200">Calling a chow, pung or exposed kong would rule out this alternative.</p>
        : fallback.plan.requiresConcealmentPoints && <p className="mb-2 text-amber-200">This checked finish includes points for keeping the hand closed. Recheck its score before making a call.</p>}
      <p className="mb-2 text-xs text-neutral-400">Keep the main plan until the hand changes, then recheck. These are checked examples, not guaranteed draws or an exhaustive search.</p>
    </details>}
    <details className={disclosureClass}>
      <summary className={summaryClass}>Unseen copies and a concrete example</summary>
      <p className="mb-2 text-neutral-300">{useful.reduce((sum, tile) => sum + tile.unseen, 0)} useful copies are unseen: {useful.map(tile => `${tileDisplayName(tile.type)} (${tile.unseen})`).join(', ')}. Some may be in other players’ hands.</p>
      {concrete.length > 0 && <><p className="mb-2 text-neutral-200">One complete missing set:</p><TileStrip tiles={concrete} label="Concrete example missing tiles" /></>}
    </details>
    <details className={disclosureClass}>
      <summary className={summaryClass}>Other structures and search details</summary>
      <StrategicRoutes analysis={analysis} />
      <p className="mt-2 text-xs text-neutral-400">An example is a completed hand checked by the scoring engine. Counts are examples, never odds. A structural estimate describes a hand shape without a verified score. Useful draws combine alternatives; a missing set shows one finish.</p>
    </details>
    {onScoring && <button type="button" onClick={onScoring} className="min-h-11 rounded-md border border-indigo-500 px-3 text-left text-indigo-200 hover:bg-indigo-950">Check the points →</button>}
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
  return <ul className="flex flex-col gap-1 text-xs" aria-label={`${scenario.winMethod === 'discard' ? 'Discard win' : 'Self-draw'} fan contributions`}>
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
    <details className="rounded border border-neutral-700 px-2">
      <summary className={summaryClass}>Show this plan’s worked finish</summary>
      <div className="flex flex-col gap-3 pb-2">
        <p className="text-xs text-neutral-400">{plan.examples.length} checked finish{plan.examples.length === 1 ? '' : 'es'} support this plan; these are examples, not odds.</p>
        <p className="font-medium text-neutral-200">Collect this complete set</p>
        <TileStrip tiles={example.missingTiles} label={`Missing tiles for ${scoringPlanName(plan)}`} />
        <p className="text-xs text-neutral-300">{example.missingTiles.map(tile => `${tile.count} × ${tileDisplayName(tile.type)}`).join(' · ')}</p>
        <p className="text-neutral-300">{finish.finalTiles.length === example.missingTiles.length
          ? 'Any of these missing types can be the final tile for this example.'
          : `For these totals, the final tile must be ${finish.finalTiles.map(tileDisplayName).join(' or ')}.`}</p>
        <RetainedPlanBlocks example={example} />
        <div className="grid grid-cols-2 gap-3">
          <div><h6 className="mb-1 font-semibold text-neutral-200">Discard win</h6><MethodFans scenario={group.discard} onFanClick={onFanClick} /></div>
          <div><h6 className="mb-1 font-semibold text-neutral-200">Self-draw</h6><MethodFans scenario={group.selfDraw} onFanClick={onFanClick} /></div>
        </div>
        <p className="text-xs text-neutral-400">These are the awarded fans for one complete finish after scoring exclusions. A different final tile, call or winning method may change them.</p>
        {(example.calls?.length ?? 0) > 0 && <p className="text-xs text-neutral-300">The example keeps your {example.calls!.length} existing declared group{example.calls!.length === 1 ? '' : 's'}; it assumes no additional calls.</p>}
        {ordered.length > 1 && <button type="button" onClick={() => setExampleIndex(index => index + 1)} className="min-h-11 rounded border border-indigo-600 px-3 text-left text-indigo-200">Next checked finish →</button>}
      </div>
    </details>
  </section>
}

function ScoredPlans({ analysis, onFanClick }: { analysis: PreTenpaiAnalysis; onFanClick?: (fanId: number) => void }) {
  const plans = supportedPlans(analysis)
  const primary = plans.slice(0, 2)
  const secondary = plans.slice(2)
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

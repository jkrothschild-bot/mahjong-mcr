import { fanMetaForMatch, pointsForFanMatch, MINIMUM_POINTS_TO_WIN, type CompletionScenario, type TenpaiCompletion } from '@mahjong-mcr/engine'
import { tileDisplayName } from '../board/tileNames.js'

export interface CompletionTableProps {
  completions: readonly TenpaiCompletion[]
  onFanClick?: (fanId: number) => void
}

function ScoreCell({ scenario }: { scenario: CompletionScenario }) {
  return (
    <span className={scenario.meetsMinimum ? 'text-emerald-200' : 'text-amber-200'}>
      <span data-testid="scenario-score" className="font-semibold">{scenario.score.basicPoints} pts</span>
      <span className="block text-[11px]">{scenario.meetsMinimum ? '✓ Qualifies' : 'Below minimum'}</span>
      {!scenario.meetsMinimum && <span data-testid="scenario-minimum" className="sr-only">Minimum to win: {MINIMUM_POINTS_TO_WIN} pts</span>}
    </span>
  )
}

function FanBreakdown({ scenario, onFanClick }: { scenario: CompletionScenario; onFanClick?: (fanId: number) => void }) {
  return (
    <div className="mt-2">
      <p className="font-medium text-neutral-200">{scenario.label}: {scenario.score.basicPoints} points</p>
      <ul className="ml-4 list-disc text-neutral-300">
        {scenario.score.fanMatches.map(match => {
          const fan = fanMetaForMatch(match)
          return <li key={match.fanId}>
            {onFanClick
              ? <button type="button" onClick={() => onFanClick(match.fanId)} className="min-h-11 text-left underline decoration-dotted underline-offset-2">{fan.name}</button>
              : fan.name}
            {match.count > 1 ? ` ×${match.count}` : ''}: {pointsForFanMatch(match)} {pointsForFanMatch(match) === 1 ? 'point' : 'points'}
          </li>
        })}
      </ul>
    </div>
  )
}

// Every number comes from the shared scorer. Availability is a separate
// fact: exhausted structural waits remain visible and never alter wait fans.
export function CompletionTable({ completions, onFanClick }: CompletionTableProps) {
  if (completions.length === 0) return null
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <table aria-label="Winning tiles and qualifying points" className="w-full table-fixed text-left text-xs sm:text-sm">
        <thead className="text-neutral-300">
          <tr className="border-b border-sky-700">
            <th scope="col" className="w-[30%] py-2 pr-1">Winning tile</th>
            <th scope="col" className="w-[16%] py-2 pr-1">Unseen</th>
            <th scope="col" className="w-[27%] py-2 pr-1">On a discard</th>
            <th scope="col" className="w-[27%] py-2">Self-drawn</th>
          </tr>
        </thead>
        <tbody>
          {completions.map(completion => <tr key={completion.tileType} data-testid={`wait-${completion.tileType}`} className="border-b border-neutral-700 align-top">
            <th scope="row" className="break-words py-2 pr-1 font-medium text-neutral-100">{tileDisplayName(completion.tileType)}</th>
            <td className="py-2 pr-1 text-neutral-200">{completion.unseenCopies}{completion.unseenCopies === 0 && <span className="block text-[11px] text-amber-200">Exhausted</span>}</td>
            <td className="py-2 pr-1"><ScoreCell scenario={completion.primary[0]} /></td>
            <td className="py-2"><ScoreCell scenario={completion.primary[1]} /></td>
          </tr>)}
        </tbody>
      </table>
      <p className="text-xs text-neutral-400">Qualifies means at least {MINIMUM_POINTS_TO_WIN} points before flowers, under the stated conditions. Unseen copies may be in other players’ hands.</p>
      {completions.map(completion => <details key={completion.tileType} className="rounded border border-neutral-700 px-2 text-xs">
        <summary className="min-h-11 cursor-pointer py-3 text-sky-200">{tileDisplayName(completion.tileType)} — copies and scoring details</summary>
        <div className="pb-2">
          <FanBreakdown scenario={completion.primary[0]} onFanClick={onFanClick} />
          <FanBreakdown scenario={completion.primary[1]} onFanClick={onFanClick} />
          <details className="mt-2">
            <summary className="min-h-11 cursor-pointer py-3 text-neutral-300">Other winning conditions</summary>
            {completion.additional.map(scenario => <FanBreakdown key={scenario.label} scenario={scenario} onFanClick={onFanClick} />)}
          </details>
        </div>
      </details>)}
    </div>
  )
}

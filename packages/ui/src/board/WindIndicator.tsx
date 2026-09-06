import type { MatchState, Wind } from '@mahjong-mcr/engine'
import { Tooltip } from '../components/Tooltip.js'

export interface WindIndicatorProps {
  matchState: MatchState
}

function capitalize(wind: Wind): string {
  return wind.charAt(0).toUpperCase() + wind.slice(1)
}

// Make the prevailing/round wind explicit for learners while keeping the
// indicator on one line for the board's no-scroll layout. The compact
// fractions preserve both pieces of progression information that were shown
// before: which hand of the current wind round this is (roundHandIndex), and
// the absolute hand number in the fixed 16-hand match (matchHandNumber).
export function WindIndicator({ matchState }: WindIndicatorProps) {
  return (
    <Tooltip content="The wind for the current round. It can affect how some hands are scored."><div tabIndex={0} data-testid="wind-indicator" className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-neutral-700 bg-neutral-800 px-3 py-1.5 text-sm">
      <span className="font-semibold">
        Prevalent Wind: {capitalize(matchState.prevailingWind)}
      </span>
      <span className="text-neutral-400">
        · Round Hand {matchState.roundHandIndex}/4 · Match {matchState.matchHandNumber}/16
      </span>
    </div></Tooltip>
  )
}

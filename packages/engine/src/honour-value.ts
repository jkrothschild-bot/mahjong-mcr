import { FAN_REGISTRY } from './scoring/registry.js'
import { isDragonTypeId, isTerminalTypeId, isWindTypeId, parseSuited, windTypeId } from './scoring/set-helpers.js'
import type { TileTypeId } from './tiles.js'
import type { WinCircumstanceContext } from './waits.js'

// Static value of ONE tile type if it were developed into a pung — the
// per-set honour/terminal fans only, no prediction of anything else in the
// hand. Used as a pre-tenpai discard tie-break (bots/policy.ts) and as the
// Hand Coach's "keeps higher-value honours" reason (hints.ts): among
// equally efficient discards, throw the tile whose pung would be worth
// least. docs/rules/decisions.md #60.
//
// Mirrors exactly which per-set fans the real detectors award, so the
// number can't drift from what scoreHand would actually give that pung:
//   59 Dragon Pung (fans-2.ts)            — any dragon
//   60 Prevalent Wind (fans-2.ts)         — pung of the prevailing wind
//   61 Seat Wind (fans-2.ts)              — pung of the player's seat wind
//   73 Pung of Terminals or Honors (fans-1.ts detectPungOfTerminalsOrHonors)
//      — terminals and winds, EXCLUDING dragons and any wind that already
//      scores 60/61 (decisions.md #24)
// Points come from FAN_REGISTRY (mcr_EN.pdf §3.8.1), never hard-coded here.
// Simples score 0: no per-set fan exists for a pung of them.
//
// Deliberately NOT modelled: multi-set fans (Big Three Dragons, All Pungs,
// ...) — those depend on the rest of the hand and are exactly the predictive
// ranking decisions.md #58 removed.
export interface PungValue {
  points: number
  fanIds: number[]
}

export function pungValueOf(typeId: TileTypeId, context: WinCircumstanceContext): PungValue {
  const fanIds: number[] = []
  if (isDragonTypeId(typeId)) {
    fanIds.push(59)
  } else if (isWindTypeId(typeId)) {
    if (context.prevailingWind && windTypeId(context.prevailingWind) === typeId) fanIds.push(60)
    if (context.seatWind && windTypeId(context.seatWind) === typeId) fanIds.push(61)
    if (fanIds.length === 0) fanIds.push(73)
  } else if (isTerminalTypeId(typeId)) {
    fanIds.push(73)
  }
  return { points: fanIds.reduce((sum, id) => sum + FAN_REGISTRY[id]!.points, 0), fanIds }
}

const WIND_NAME: Record<string, string> = { WE: 'East Wind', WS: 'South Wind', WW: 'West Wind', WN: 'North Wind' }
const DRAGON_NAME: Record<string, string> = { DR: 'Red Dragon', DG: 'Green Dragon', DW: 'White Dragon' }
const SUIT_NAME: Record<string, string> = { C: 'Characters', D: 'Dots', B: 'Bamboo' }

// Same wording as packages/ui/src/board/tileNames.ts (the engine can't
// import the UI package), so hint text reads the same as tile tooltips.
export function honourValueTileName(typeId: TileTypeId): string {
  const suited = parseSuited(typeId)
  if (suited) return `${suited.rank} ${SUIT_NAME[suited.suit] ?? suited.suit}`
  return WIND_NAME[typeId] ?? DRAGON_NAME[typeId] ?? typeId
}

import type { Meld } from './meld.js'
import { scoreHand, type ScoreHandParams } from './scoring/score-hand.js'
import type { ScoreResult } from './scoring/types.js'
import { TILE_TYPE_BY_ID, typeIdOfInstance, type TileInstanceId, type TileTypeId, type Wind } from './tiles.js'
import { isWinningHand, ORDERED_STANDARD_TYPE_IDS } from './win-detection.js'

// Borrows any existing same-type instance id purely to probe completeness —
// safe because isWinningHand/decomposeHand/scoreHand only ever read a
// tile's *type* (via groupConcealedByType/typeIdOfInstance), never which
// specific physical copy is used, so this never touches those modules'
// trusted logic. Every standard type has all 4 copies in the canonical
// table, so this always finds one.
function firstInstanceOfType(typeId: TileTypeId, used: ReadonlySet<TileInstanceId>): TileInstanceId | undefined {
  for (let i = 0; i < TILE_TYPE_BY_ID.length; i++) {
    if (typeIdOfInstance(i) === typeId && !used.has(i)) return i
  }
  return undefined
}

// Exhaustive one-tile completion, including MCR knitted shapes. Three-shape
// shanten is intentionally not a gate: it cannot describe those shapes.
// Availability is a separate question; every probe uses a distinct physical
// ID outside this player's holdings and never invents a fifth copy.
export function structuralWaitCandidates(concealedTiles: readonly TileInstanceId[], melds: readonly Meld[]): { tileType: TileTypeId; tile: TileInstanceId }[] {
  if (concealedTiles.length + melds.length * 3 !== 13) return []
  const used = new Set([...concealedTiles, ...melds.flatMap(m => m.tiles)])
  const result: { tileType: TileTypeId; tile: TileInstanceId }[] = []
  for (const tileType of ORDERED_STANDARD_TYPE_IDS) {
    const tile = firstInstanceOfType(tileType, used)
    if (tile !== undefined && isWinningHand([...concealedTiles, tile], melds)) result.push({ tileType, tile })
  }
  return result
}

export interface WaitOption {
  tileType: TileTypeId
  discardScore: ScoreResult
  selfDrawScore: ScoreResult
}

export interface WinCircumstanceContext {
  prevailingWind?: Wind
  seatWind?: Wind
}

// The ready-hand/waits display: only meaningful at shanten 0 (tenpai) — []
// otherwise. For each of the 34 standard types, checks whether adding it
// completes the hand, and if so scores it via the existing (M2, unchanged)
// scoreHand — twice, since some fans differ by win method (e.g. self-draw-
// only fans), so the UI can show "if drawn" vs. "if discarded to you"
// without this module guessing which is more relevant.
export function computeWaits(
  concealedTiles: readonly TileInstanceId[],
  melds: readonly Meld[],
  context: WinCircumstanceContext = {},
): WaitOption[] {
  const options: WaitOption[] = []
  for (const { tileType, tile: candidateTile } of structuralWaitCandidates(concealedTiles, melds)) {
    const candidateConcealed = [...concealedTiles, candidateTile]
    if (!isWinningHand(candidateConcealed, melds)) continue

    const shared: Omit<ScoreHandParams, 'winMethod'> = {
      concealedTiles: candidateConcealed,
      melds: [...melds],
      winningTile: candidateTile,
      prevailingWind: context.prevailingWind,
      seatWind: context.seatWind,
    }
    options.push({
      tileType,
      discardScore: scoreHand({ ...shared, winMethod: 'discard' }),
      selfDrawScore: scoreHand({ ...shared, winMethod: 'selfDraw' }),
    })
  }
  return options
}

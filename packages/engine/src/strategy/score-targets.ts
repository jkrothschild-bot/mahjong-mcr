// Scores a generated Target with the existing scorer (packages/engine's
// scoreHand), per the brief's "Score each target with the existing scorer"
// section. Never implements or guesses at fan logic itself — every point
// value reported here is scoreHand's own output for a concrete, win-checker-
// validated hand.
//
// Tile-instance plumbing: scoreHand/isWinningHand take TileInstanceId[], not
// type counts, but nothing they do cares about WHICH physical instance of a
// type is used (only typeIdOfInstance(id) and, for winningTile, which array
// entry is flagged). Each of the 34 types has exactly 4 fixed instance ids
// in TILE_TYPE_BY_ID's canonical table (see tiles.ts), and generate-targets.ts
// already enforces a <=4-physical-copies cap per type — so picking the
// first N canonical instances of a type is always enough and always
// distinct. This sidesteps needing the player's actual held instance ids at
// all for scoring (only counts matter), which keeps this module decoupled
// from any particular GameState.
import { isWinningHand } from '../win-detection.js'
import { scoreHandDetailed } from '../scoring/score-hand.js'
import type { Meld } from '../meld.js'
import { TILE_TYPE_BY_ID, typeIdOfInstance, type TileInstanceId, type TileTypeId, type Wind } from '../tiles.js'
import type { ScoreResult, WinningShape } from '../scoring/types.js'
import { get, neededTilesOf, type TileCounts } from './tile-counts.js'
import { ORDERED_STANDARD_TYPE_IDS } from '../win-detection.js'

// Built once: typeId -> its 4 canonical instance ids, in TILE_TYPE_BY_ID order.
const CANONICAL_INSTANCES_BY_TYPE: ReadonlyMap<TileTypeId, readonly TileInstanceId[]> = (() => {
  const map = new Map<TileTypeId, TileInstanceId[]>()
  for (let id = 0; id < TILE_TYPE_BY_ID.length; id++) {
    const type = TILE_TYPE_BY_ID[id]
    if (type?.kind === 'flower' || type?.kind === 'season') continue
    const typeId = typeIdOfInstance(id)
    const existing = map.get(typeId)
    if (existing) existing.push(id)
    else map.set(typeId, [id])
  }
  return map
})()

function instancesOfType(type: TileTypeId, count: number): TileInstanceId[] {
  const canonical = CANONICAL_INSTANCES_BY_TYPE.get(type)
  if (!canonical || canonical.length < count) {
    throw new Error(`Requested ${count} instances of ${type}, only ${canonical?.length ?? 0} canonical ids exist`)
  }
  return canonical.slice(0, count)
}

// Deterministic concealed-tile instance array for a target's full count
// vector — the same array every time this target is scored, regardless of
// which winning tile/method is under trial.
function buildConcealedInstances(counts: TileCounts): TileInstanceId[] {
  const tiles: TileInstanceId[] = []
  for (const t of ORDERED_STANDARD_TYPE_IDS) {
    const count = get(counts, t)
    if (count > 0) tiles.push(...instancesOfType(t, count))
  }
  return tiles
}

export type WinMethod = 'discard' | 'selfDraw'

export interface ScenarioScore {
  winMethod: WinMethod
  winningTileType: TileTypeId
  result: ScoreResult
  winningShape?: WinningShape | null
}

export interface TargetScore {
  scenarios: ScenarioScore[]
  minPoints: number
  maxPoints: number
  // True iff `held` already equals the target (distance 0) — an edge case
  // the brief doesn't name directly: the hand is already a winning shape
  // right now, so there's no "tile still needed" to pick a winning tile
  // from. Scored anyway, trying every distinct type present as a stand-in
  // "winning tile" (one of them really did just complete the hand) — see
  // REPORT.md's Limitations section.
  alreadyComplete: boolean
}

export interface ScoreTargetParams {
  counts: TileCounts
  held: TileCounts
  melds: Meld[]
  seatWind?: Wind
  prevailingWind?: Wind
  // Only copies already public to every player. No concealed opponent or
  // hypothetical future exposure may establish the existing Last Tile fan.
  publicCopiesByType?: Readonly<Record<TileTypeId, number>>
}

// Scores every (needed tile type) x (discard, self-draw) combination per
// the brief's "The winning tile must be one of the tiles still needed ...
// Score each possible winning tile, for both win on a discard and
// self-draw." Default concealed-hand assumption throughout (never sets
// isLastTileOfWall/isLastDiscardOfGame/wonOnKongReplacement/isLastCopyOfItsKind
// — those depend on specifics this experiment doesn't model, per Kevin's
// approval of this param set in Step 0).
export function scoreTarget(params: ScoreTargetParams): TargetScore {
  const { counts, held, melds, seatWind, prevailingWind, publicCopiesByType } = params
  const concealedTiles = buildConcealedInstances(counts)

  if (!isWinningHand(concealedTiles, melds)) {
    throw new Error(`Generated target failed isWinningHand: ${JSON.stringify(counts)}`)
  }

  const needed = neededTilesOf(counts, held)
  const alreadyComplete = needed.length === 0
  const winningTileTypes = alreadyComplete
    ? ORDERED_STANDARD_TYPE_IDS.filter((t) => get(counts, t) > 0)
    : needed.map((n) => n.type)

  const scenarios: ScenarioScore[] = []
  for (const winningTileType of winningTileTypes) {
    const winningTile = instancesOfType(winningTileType, 1)[0]!
    for (const winMethod of ['discard', 'selfDraw'] as const) {
      const { fanMatches, basicPoints, winningShape } = scoreHandDetailed({ concealedTiles, melds, winMethod, winningTile, seatWind, prevailingWind,
        isLastCopyOfItsKind: (publicCopiesByType?.[winningTileType] ?? 0) === 3 })
      scenarios.push({ winMethod, winningTileType, result: { fanMatches, basicPoints }, winningShape })
    }
  }

  const totals = scenarios.map((s) => s.result.basicPoints)
  return {
    scenarios,
    minPoints: Math.min(...totals),
    maxPoints: Math.max(...totals),
    alreadyComplete,
  }
}

// A discard can make a tile that was already held newly necessary. Score
// that exact possible final tile instead of reusing an unrelated finishing
// tile's fan total from the original 14-tile position.
export function scoreTargetForWinningTile(params: Omit<ScoreTargetParams, 'held'> & { winningTileType: TileTypeId }): [number, number] {
  const points = scoreTargetScenariosForWinningTile(params).map(scenario => scenario.result.basicPoints)
  return [Math.min(...points), Math.max(...points)]
}

// The same two scorer calls as the range-only API, retaining their evidence
// for presentation. Keeping the method and final tile attached avoids ever
// inferring which method earned the ends of a score range.
export function scoreTargetScenariosForWinningTile(params: Omit<ScoreTargetParams, 'held'> & { winningTileType: TileTypeId }): ScenarioScore[] {
  const { counts, melds, seatWind, prevailingWind, winningTileType, publicCopiesByType } = params
  const concealedTiles = buildConcealedInstances(counts)
  if (!isWinningHand(concealedTiles, melds) || get(counts, winningTileType) === 0) {
    throw new Error(`Invalid scoring target or final tile: ${winningTileType}`)
  }
  const winningTile = instancesOfType(winningTileType, 1)[0]!
  return (['discard', 'selfDraw'] as const).map(winMethod => {
    const { fanMatches, basicPoints, winningShape } = scoreHandDetailed({ concealedTiles, melds, winMethod, winningTile, seatWind, prevailingWind,
      isLastCopyOfItsKind: (publicCopiesByType?.[winningTileType] ?? 0) === 3 })
    return { winMethod, winningTileType, result: { fanMatches, basicPoints }, winningShape }
  })
}

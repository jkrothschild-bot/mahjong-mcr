import type { GameState } from './game-state.js'
import type { Seat } from './meld.js'
import { TILE_TYPE_BY_ID, typeIdOfInstance, type TileInstanceId, type TileTypeId } from './tiles.js'
import { ORDERED_STANDARD_TYPE_IDS } from './win-detection.js'

export interface KnownCopyCounts {
  concealed: number
  ownMelds: number
  publicDiscards: number
  otherMelds: number
  offered: number
  publicCopies: number
}

export interface PlayerVisibleTiles {
  knownIds: TileInstanceId[]
  publicIds: TileInstanceId[]
  unseenCounts: Record<TileTypeId, number>
  knownCopies: Record<TileTypeId, KnownCopyCounts>
}

// One identity-based view for the coach and tile counter. A player's own
// concealed kong is privately known; an opponent's concealed kong is not.
// A claimed discard retained in a legacy river is still only one tile.
// No wall, opponent concealed tile, or hidden kong identity is inspected.
export function computePlayerVisibleTiles(state: GameState, forSeat: Seat): PlayerVisibleTiles {
  const known = new Set<TileInstanceId>()
  const publicTiles = new Set<TileInstanceId>()
  const knownCopies: Record<TileTypeId, KnownCopyCounts> = Object.fromEntries(ORDERED_STANDARD_TYPE_IDS.map(type => [type, {
    concealed: 0, ownMelds: 0, publicDiscards: 0, otherMelds: 0, offered: 0, publicCopies: 0,
  }]))
  const add = (tile: TileInstanceId, category: 'concealed' | 'ownMelds' | 'publicDiscards' | 'otherMelds' | 'offered', isPublic: boolean) => {
    const counts = knownCopies[typeIdOfInstance(tile)]
    if (!counts) return
    if (!known.has(tile)) { known.add(tile); counts[category]++ }
    if (isPublic && !publicTiles.has(tile)) { publicTiles.add(tile); counts.publicCopies++ }
  }
  for (const tile of state.players[forSeat].hand.concealedTiles) add(tile, 'concealed', false)
  // Melds first: when a discard is also referenced by its claimed meld,
  // the explanation attributes that physical tile to the current meld.
  for (const player of state.players) for (const meld of player.hand.melds) {
    if (player.seat !== forSeat && meld.exposure !== 'exposed') continue
    for (const tile of meld.tiles) add(tile, player.seat === forSeat ? 'ownMelds' : 'otherMelds', meld.exposure === 'exposed')
  }
  for (const player of state.players) for (const tile of player.discards) add(tile, 'publicDiscards', true)
  if (state.pendingClaim) add(state.pendingClaim.tile, 'offered', true)
  const counts: Record<TileTypeId, number> = {}
  for (const type of ORDERED_STANDARD_TYPE_IDS) {
    const c = knownCopies[type]!
    counts[type] = Math.max(0, 4 - c.concealed - c.ownMelds - c.publicDiscards - c.otherMelds - c.offered)
  }
  return { knownIds: [...known].sort((a, b) => a - b), publicIds: [...publicTiles].sort((a, b) => a - b), unseenCounts: counts, knownCopies }
}

export function unseenInstanceOfType(visible: PlayerVisibleTiles, tileType: TileTypeId): TileInstanceId | undefined {
  const known = new Set(visible.knownIds)
  return TILE_TYPE_BY_ID.findIndex((_, id) => typeIdOfInstance(id) === tileType && !known.has(id)) < 0
    ? undefined
    : TILE_TYPE_BY_ID.findIndex((_, id) => typeIdOfInstance(id) === tileType && !known.has(id))
}

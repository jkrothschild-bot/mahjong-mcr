import { computePlayerVisibleTiles, type GameState, type Seat, type TileTypeId } from '@mahjong-mcr/engine'

// How many copies of each of the 34 standard tile types remain unseen —
// SPEC.md §5's tile inspector ("how many are in discards/melds, how many
// remain unseen") and §9's tile-count grid share this exact derivation.
// Counts the human's OWN concealed tiles plus every seat's discards and
// exposed meld tiles — deliberately never counts a bot's hidden concealed
// tiles, which would leak information the player couldn't actually have.
export function computeUnseenCounts(state: GameState, humanSeat: Seat): Record<TileTypeId, number> {
  return computePlayerVisibleTiles(state, humanSeat).unseenCounts
}

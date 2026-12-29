import { typeIdOfInstance, type GameState, type Meld, type Seat, type TileInstanceId, type TileTypeId } from '@mahjong-mcr/engine'

// Test fixture: gives each listed seat four exposed pungs, swapping real tiles
// with the wall so all 144 stay in exactly one place. The player's own tiles
// are never touched. Honour pungs are avoided so ready-hand scores are stable.
export function withTableSets(state: GameState, ...seats: Seat[]): GameState {
  for (const seat of seats) {
    const player = state.players[seat]
    const pool = [...player.hand.concealedTiles, ...state.wall.tiles]
    const byType = new Map<TileTypeId, TileInstanceId[]>()
    for (const tile of pool) {
      const type = typeIdOfInstance(tile)
      if (/^[CDB]\d$/.test(type)) byType.set(type, [...(byType.get(type) ?? []), tile])
    }
    const sets = [...byType.values()].filter(tiles => tiles.length >= 3).toSorted((a, b) => b.length - a.length).slice(0, 4)
    if (sets.length < 4) throw new Error(`Not enough spare tiles for seat ${seat}`)
    const melds = sets.map((tiles, index): Meld => ({ id: `${seat}-${index}`, kind: 'pung', exposure: 'exposed', tiles: tiles.slice(0, 3), ownerSeat: seat }))
    const used = new Set(melds.flatMap(meld => meld.tiles))
    const rest = pool.filter(tile => !used.has(tile))
    const meldTypes = new Set(sets.map(tiles => typeIdOfInstance(tiles[0]!)))
    const held = rest.find(tile => !meldTypes.has(typeIdOfInstance(tile)))!
    const wall = rest.filter(tile => tile !== held)
    player.hand = { ...player.hand, melds, concealedTiles: [held] }
    state.wall = { tiles: wall, frontIndex: 0, backIndex: wall.length - 1 }
  }
  return state
}

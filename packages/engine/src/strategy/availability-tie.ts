import type { GameState } from '../game-state.js'
import type { Seat } from '../meld.js'
import { assessTileSafety } from '../defense.js'
import { pungValueOf } from '../honour-value.js'
import type { TileTypeId } from '../tiles.js'

export interface AvailabilityPreference {
  isolatedHonour: boolean
  dead: boolean
  canDevelop: boolean
  potentialPungPoints: number
  safety: number
}

/** Secondary evidence only. Retained targets protect special structures and
 * completed groups; zero unseen copies alone never makes a tile disposable. */
export function availabilityPreference(state: GameState, seat: Seat, type: TileTypeId, held: number, unseen: number, retained: boolean): AvailabilityPreference {
  const isolatedHonour = /^(W[ESWN]|D[RGW])$/.test(type) && held === 1 && !retained
  return {
    isolatedHonour, dead: unseen === 0, canDevelop: held + unseen >= 2,
    potentialPungPoints: isolatedHonour && held + unseen >= 3
      ? pungValueOf(type, { prevailingWind: state.prevailingWind, seatWind: state.players[seat].seatWind }).points : 0,
    // Existing visible-evidence heuristic; never a guarantee against Hu.
    safety: { low: 0, medium: 1, high: 2 }[assessTileSafety(state, seat, type).level],
  }
}

export function compareAvailabilityPreference(a: AvailabilityPreference, b: AvailabilityPreference): number {
  return Number(b.isolatedHonour && b.dead) - Number(a.isolatedHonour && a.dead) ||
    a.potentialPungPoints - b.potentialPungPoints || a.safety - b.safety
}

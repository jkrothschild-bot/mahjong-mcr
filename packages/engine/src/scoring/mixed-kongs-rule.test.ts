import { describe, expect, it } from 'vitest'
import { TILE_TYPE_BY_ID, typeIdOfInstance } from '../tiles.js'
import type { Meld } from '../meld.js'
import { scoreHand } from './score-hand.js'

const used = new Set<number>()
function take(type: string, count: number): number[] {
  const tiles: number[] = []
  for (let id = 0; id < TILE_TYPE_BY_ID.length && tiles.length < count; id++) {
    if (!used.has(id) && typeIdOfInstance(id) === type) { used.add(id); tiles.push(id) }
  }
  if (tiles.length !== count) throw new Error(`No physical ${type}`)
  return tiles
}

describe('official mixed melded and concealed kong value', () => {
  it('scores the p.17 / p.39 mixed pair as six points once, with a truthful breakdown', () => {
    used.clear()
    const melds: Meld[] = [
      { id: '0-0', ownerSeat: 0, kind: 'kong', exposure: 'exposed', tiles: take('D2', 4) },
      { id: '0-1', ownerSeat: 0, kind: 'kong', exposure: 'concealed', tiles: take('C3', 4) },
    ]
    const concealedTiles = [...take('B5', 3), ...take('D6', 1), ...take('D7', 1), ...take('D8', 1), ...take('DR', 2)]
    const score = scoreHand({ concealedTiles, melds, winningTile: concealedTiles.at(-1), winMethod: 'selfDraw', seatWind: 'east', prevailingWind: 'west' })
    expect(score.fanMatches.filter(match => [57, 67, 74].includes(match.fanId))).toEqual([{ fanId: 57, count: 1, variant: 'mixedKongs' }])
    expect(score.basicPoints).toBe(10) // six for the mixed pair, four from the other scored fans
  })
})

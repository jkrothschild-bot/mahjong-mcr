import { describe, expect, it } from 'vitest'
import { decomposeHand, FAN_REGISTRY, scoreHand, TILE_TYPE_BY_ID, typeIdOfInstance, type Meld, type TileTypeId } from '@mahjong-mcr/engine'
import { MCR_SCORING_EXAMPLES, type ScoringGuideExample } from './mcrScoringGuideExamples.js'

function scoreExample(example: ScoringGuideExample) {
  const available = new Map<TileTypeId, number[]>()
  for (let id = 0; id < TILE_TYPE_BY_ID.length; id++) {
    const typeId = typeIdOfInstance(id)
    const ids = available.get(typeId) ?? []
    ids.push(id)
    available.set(typeId, ids)
  }
  const take = (typeId: TileTypeId) => {
    const id = available.get(typeId)?.shift()
    if (id === undefined) throw new Error(`Example ${example.id} uses too many ${typeId} tiles`)
    return id
  }
  const melds: Meld[] = example.groups.map((group, index) => ({
    id: `${example.id}-${index}`,
    kind: group.kind,
    exposure: 'exposed',
    tiles: group.tiles.map(take),
    ownerSeat: 0,
  }))
  const concealedTiles = [take(example.pair), take(example.pair)]
  return { concealedTiles, melds, score: scoreHand({ concealedTiles, melds, ...example.context }) }
}

describe('MCR scoring guide examples', () => {
  it.each(Object.values(MCR_SCORING_EXAMPLES))('$id is a legal hand with the exact authoritative breakdown shown by the guide', (example) => {
    const { concealedTiles, melds, score } = scoreExample(example)
    expect(new Set([...concealedTiles, ...melds.flatMap((meld) => meld.tiles)]).size).toBe(14)
    expect(decomposeHand(concealedTiles, melds)).not.toHaveLength(0)
    expect(score.basicPoints).toBe(example.expectedBasicPoints)
    expect(score.fanMatches.map((match) => match.fanId).sort((a, b) => a - b)).toEqual([...example.expectedFanIds].sort((a, b) => a - b))
  })

  it('sources every point value taught by the guide from the 81-fan registry', () => {
    expect([39, 41].map((id) => FAN_REGISTRY[id]!.points)).toEqual([8, 8])
    expect([49, 50, 51, 52].map((id) => FAN_REGISTRY[id]!.points)).toEqual([6, 6, 6, 6])
    expect([59, 61].map((id) => FAN_REGISTRY[id]!.points)).toEqual([2, 2])
  })
})

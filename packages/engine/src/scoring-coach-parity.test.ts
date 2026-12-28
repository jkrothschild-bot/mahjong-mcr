import { describe, expect, it } from 'vitest'
import { applyMove, legalMoves } from './moves.js'
import { analyzeReadyHand } from './ready-hand.js'
import { deriveWinLegalityContext } from './scoring/derive-context.js'
import { scoreHand } from './scoring/score-hand.js'
import { buildScoringCoachState, projectScoringCoachDiscard, SCORING_COACH_FIXTURES } from './testing/scoring-coach-fixtures.js'
import { typeIdOfInstance, type TileInstanceId } from './tiles.js'
import type { GameState } from './game-state.js'

// F resolved by 2014 concealed-pung examples (decision #67).
const disputed = { F: [7, 10], G: [16, 18], H: [16, 18] } as const

function offeredState(state: GameState, tile: TileInstanceId): GameState {
  const fromSeat = 1 as const
  const players = state.players.slice() as GameState['players']
  players[fromSeat] = { ...players[fromSeat], discards: [...players[fromSeat].discards, tile] }
  const tiles = state.wall.tiles.filter(id => id !== tile)
  return { ...state, players, wall: { tiles, frontIndex: 0, backIndex: tiles.length - 1 }, phase: 'awaitingClaims', pendingClaim: { tile, fromSeat, kind: 'discard', eligibleSeats: [0], declarations: {} } }
}

function drawnState(state: GameState, tile: TileInstanceId): GameState {
  const players = state.players.slice() as GameState['players']
  players[0] = { ...players[0], hand: { ...players[0].hand, concealedTiles: [...players[0].hand.concealedTiles, tile] } }
  const tiles = state.wall.tiles.filter(id => id !== tile)
  return { ...state, players, wall: { tiles, frontIndex: 0, backIndex: tiles.length - 1 }, phase: 'awaitingDiscard', currentSeat: 0, lastDrawnTile: tile }
}

describe('scoring and ready-hand parity on task positions A–H', () => {
  for (const source of SCORING_COACH_FIXTURES) {
    it(`${source.key}: previews every supplied check with the legal win decision and final score`, () => {
      const base = buildScoringCoachState(source)
      const analysis = analyzeReadyHand(base, 0)
      for (const [discard, winningType, unseen, listedDiscard, listedSelfDraw] of source.checks) {
        const expected = listedDiscard === null || listedSelfDraw === null
          ? disputed[source.key as keyof typeof disputed] : [listedDiscard, listedSelfDraw]
        const candidate = discard === null ? analysis.current : analysis.discards.find(d => d.tileType === discard)
        expect(candidate, `${source.key}: discard ${discard}`).toBeDefined()
        const completion = candidate!.completions.find(c => c.tileType === winningType)
        expect(completion, `${source.key}: wait ${winningType}`).toBeDefined()
        expect(completion!.unseenCopies).toBe(unseen)
        expect(completion!.primary.map(s => s.score.basicPoints)).toEqual(expected)
        expect(completion!.primary.map(s => s.meetsMinimum)).toEqual(expected.map(points => points >= 8))

        const projected = projectScoringCoachDiscard(base, 0, discard)
        const tile = projected.wall.tiles.find(id => typeIdOfInstance(id) === winningType)!
        expect(tile).toBeDefined()
        for (const [method, makeState, move] of [
          ['discard', offeredState, { kind: 'win' as const }],
          ['selfDraw', drawnState, { kind: 'selfDrawWin' as const }],
        ] as const) {
          const before = makeState(projected, tile)
          const preview = completion!.primary[method === 'discard' ? 0 : 1]
          expect(legalMoves(before, 0).some(m => m.kind === move.kind)).toBe(preview.meetsMinimum)
          if (!preview.meetsMinimum) continue
          const ended = applyMove(before, 0, move)
          expect(ended.result?.outcome).toBe('win')
          const context = deriveWinLegalityContext(ended, 0, method, tile, ended.actionLog.length - 1)
          const result = scoreHand({
            concealedTiles: method === 'selfDraw' ? ended.players[0].hand.concealedTiles : [...ended.players[0].hand.concealedTiles, tile],
            melds: ended.players[0].hand.melds,
            ...context,
          })
          expect(result).toEqual(preview.score)
        }
      }
    })
  }

  it('East in the East round scores two ordinary wind pungs, and the public fourth copy separately scores Last Tile', () => {
    const east = analyzeReadyHand(buildScoringCoachState('A'), 0).discards.find(d => d.tileType === 'DR')!
    expect(east.completions.find(c => c.tileType === 'WN')!.primary[0].score.fanMatches).toEqual([
      { fanId: 50, count: 1 }, { fanId: 73, count: 2 },
    ])
    const north = analyzeReadyHand(buildScoringCoachState('D'), 0).discards.find(d => d.tileType === 'C8')!
    expect(north.completions.find(c => c.tileType === 'C7')!.primary[0].score.fanMatches).toContainEqual({ fanId: 58, count: 1 })
  })

  it('E: flowers do not make the seven-point discard claim legal', () => {
    const base = buildScoringCoachState('E')
    const flower = base.wall.tiles.find(tile => tile >= 136)!
    const players = base.players.slice() as GameState['players']
    players[0] = { ...players[0], hand: { ...players[0].hand, flowers: [flower] } }
    const tiles = base.wall.tiles.filter(tile => tile !== flower)
    const withFlower: GameState = { ...base, players, wall: { tiles, frontIndex: 0, backIndex: tiles.length - 1 } }
    const winningTile = withFlower.wall.tiles.find(tile => typeIdOfInstance(tile) === 'D6')!
    const offered = offeredState(withFlower, winningTile)
    expect(analyzeReadyHand(offered, 0).currentClaim?.score.basicPoints).toBe(7)
    expect(legalMoves(offered, 0)).not.toContainEqual({ kind: 'win' })
    expect(() => applyMove(offered, 0, { kind: 'win' })).toThrow('Illegal claim declaration')
  })

  it('D: a legacy river reference to a claimed meld tile cannot erase Last Tile', () => {
    const state = buildScoringCoachState('D')
    const claimed = state.players[0].hand.melds[0]!.tiles[0]!
    state.players[1].discards.push(claimed)
    const completion = analyzeReadyHand(state, 0).discards.find(d => d.tileType === 'C8')!.completions.find(c => c.tileType === 'C7')!
    expect(completion.unseenCopies).toBe(1)
    expect(completion.primary.map(s => s.score.basicPoints)).toEqual([10, 11])
    expect(completion.primary[0].score.fanMatches).toContainEqual({ fanId: 58, count: 1 })
  })
})

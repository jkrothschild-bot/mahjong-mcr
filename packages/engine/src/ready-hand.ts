import type { GameState } from './game-state.js'
import { availabilityPreference } from './strategy/availability-tie.js'
import type { Seat } from './meld.js'
import { legalMoves } from './moves.js'
import { computePlayerVisibleTiles, type PlayerVisibleTiles } from './player-visible.js'
import { buildProspectiveScoreHandParams } from './scoring/derive-context.js'
import { analyzeTenpaiCompletions, scoreCompletionScenario, type CompletionScenario, type TenpaiWaitAnalysis } from './tenpai-completions.js'
import { typeIdOfInstance, type TileInstanceId, type TileTypeId } from './tiles.js'
import { isWinningHand } from './win-detection.js'

export interface ReadyHandSummary {
  winningTileTypes: number
  unseenCopies: number
  discardQualifyingCopies: number
  selfDrawQualifyingCopies: number
  qualifyingCopies: number
}

export interface ReadyHandWaits extends TenpaiWaitAnalysis { summary: ReadyHandSummary }
export interface DiscardReadyHand extends ReadyHandWaits {
  tile: TileInstanceId
  tileType: TileTypeId
  projectedState: GameState
}
export interface ReadyHandAnalysis {
  visible: PlayerVisibleTiles
  current: ReadyHandWaits
  discards: DiscardReadyHand[]
  recommendedDiscard?: TileInstanceId
  currentWin?: CompletionScenario
  currentClaim?: CompletionScenario & { tile: TileInstanceId; canDeclare: boolean }
  assumptions: string
}

// A read-only projection, never applyMove: it must not advance the wall,
// claim window, history, RNG, or hand order while a learner is deciding.
export function projectReadyHandDiscard(state: GameState, forSeat: Seat, tile: TileInstanceId): GameState {
  const player = state.players[forSeat]
  const index = player.hand.concealedTiles.indexOf(tile)
  if (index < 0) throw new Error('Projected discard is not in the concealed hand')
  const concealedTiles = player.hand.concealedTiles.slice()
  concealedTiles.splice(index, 1)
  const players = state.players.slice() as GameState['players']
  players[forSeat] = { ...player, hand: { ...player.hand, concealedTiles }, discards: [...player.discards, tile] }
  return { ...state, players, phase: 'awaitingDraw', currentSeat: ((forSeat + 1) % 4) as Seat, pendingClaim: undefined, lastDrawnTile: undefined }
}

function waits(state: GameState, forSeat: Seat, visible: PlayerVisibleTiles): ReadyHandWaits {
  const result = analyzeTenpaiCompletions(state, forSeat, visible)
  const summary: ReadyHandSummary = { winningTileTypes: result.completions.length, unseenCopies: 0, discardQualifyingCopies: 0, selfDrawQualifyingCopies: 0, qualifyingCopies: 0 }
  for (const completion of result.completions) {
    const count = completion.unseenCopies
    const [discard, selfDraw] = completion.primary
    summary.unseenCopies += count
    if (discard.meetsMinimum) summary.discardQualifyingCopies += count
    if (selfDraw.meetsMinimum) summary.selfDrawQualifyingCopies += count
    if (discard.meetsMinimum || selfDraw.meetsMinimum) summary.qualifyingCopies += count
  }
  return { ...result, summary }
}

export function analyzeReadyHand(state: GameState, forSeat: Seat): ReadyHandAnalysis {
  const visible = computePlayerVisibleTiles(state, forSeat)
  const result: ReadyHandAnalysis = {
    visible, current: waits(state, forSeat, visible), discards: [],
    assumptions: 'Ordinary future draw or discard; no final-wall, kong-replacement or robbing-a-kong bonus. Public last-copy evidence and your current winds are included. Unseen copies may be in other players’ hands.',
  }
  const moves = legalMoves(state, forSeat)
  if (moves.some(move => move.kind === 'selfDrawWin') && state.lastDrawnTile !== undefined) {
    result.currentWin = scoreCompletionScenario('You can declare Mahjong on your current draw', 'selfDraw', buildProspectiveScoreHandParams(state, forSeat, 'selfDraw', state.lastDrawnTile))
    return result
  }
  const pending = state.pendingClaim
  if (pending && pending.fromSeat !== forSeat) {
    const hand = state.players[forSeat].hand
    if (isWinningHand([...hand.concealedTiles, pending.tile], hand.melds)) {
      const method = pending.kind === 'addedKongRob' ? 'robKong' : 'discard'
      const claim = scoreCompletionScenario('The tile currently offered to you', method, buildProspectiveScoreHandParams(state, forSeat, method, pending.tile))
      result.currentClaim = { ...claim, tile: pending.tile, canDeclare: moves.some(move => move.kind === 'win') }
      if (result.currentClaim.canDeclare) result.currentWin = claim
    }
    return result
  }
  const seenTypes = new Set<TileTypeId>()
  for (const move of moves) {
    if (move.kind !== 'discard') continue
    const tileType = typeIdOfInstance(move.tile)
    if (seenTypes.has(tileType)) continue
    seenTypes.add(tileType)
    const projectedState = projectReadyHandDiscard(state, forSeat, move.tile)
    result.discards.push({ tile: move.tile, tileType, projectedState, ...waits(projectedState, forSeat, computePlayerVisibleTiles(projectedState, forSeat)) })
  }
  // An offensive immediate-finish comparison, not a prediction of winning.
  // Every legal discard is examined before any three-shape structural tie
  // breaker. Keep both self-draw-only and discard-only alternatives.
  const qualifying = result.discards.filter(d => d.summary.qualifyingCopies > 0)
  const safety = new Map(qualifying.map(item => [item.tile, availabilityPreference(state, forSeat, item.tileType, 0, 0, true).safety]))
  qualifying.sort((a, b) => b.summary.qualifyingCopies - a.summary.qualifyingCopies || b.summary.discardQualifyingCopies - a.summary.discardQualifyingCopies || b.summary.selfDrawQualifyingCopies - a.summary.selfDrawQualifyingCopies || safety.get(a.tile)! - safety.get(b.tile)! || a.tileType.localeCompare(b.tileType))
  result.recommendedDiscard = qualifying[0]?.tile
  return result
}

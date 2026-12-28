// Test/validation-only positions. Production imports neither this corpus nor
// its expectations. Constructed positions complement actual seeded legal play.
import { startHand, type GameState } from '../game-state.js'
import { applyMove, legalMoves } from '../moves.js'
import { mulberry32 } from '../rng.js'
import { buildDeck, typeIdOfInstance, type TileInstanceId, type TileTypeId } from '../tiles.js'
import { playRandomHand } from './random-agent.js'
import { chowNeighbors } from '../win-detection.js'
import { representativePreTenpaiStates } from './pre-tenpai-corpus.js'
import { phase21CoachState } from './phase21-coach-state.js'
import { buildScoringCoachState, type ScoringCoachFixture } from './scoring-coach-fixtures.js'

export interface CoachAuditPosition {
  key: string
  state: GameState
  stage: 'early' | 'middle' | 'late' | 'ready' | 'targeted'
  source: 'seeded-play' | 'opening' | 'regression' | 'targeted'
  expectedStructure?: 'standard' | 'sevenPairs' | 'thirteenOrphans' | 'honorsAndKnittedTiles' | 'knittedStraight'
}

const cloneState = (state: GameState): GameState => JSON.parse(JSON.stringify(state)) as GameState

/** Counterfactual exposure contrast, not a proposed legal claim: the same
 * three physical tiles move from concealed to a declared group. A real
 * offered claim continues through legalMoves/applyMove in the game. */
export function exposeCoachGroup(state: GameState): GameState | undefined {
  const hand = state.players[0].hand
  if (hand.melds.length >= 4) return undefined
  for (const first of hand.concealedTiles) {
    const type = typeIdOfInstance(first)
    const neighbors = chowNeighbors(type)
    const types = neighbors ? [type, ...neighbors] : [type, type, type]
    const tiles: number[] = []
    for (const required of types) {
      const copy = hand.concealedTiles.find(tile => typeIdOfInstance(tile) === required && !tiles.includes(tile))
      if (copy !== undefined) tiles.push(copy)
    }
    if (tiles.length !== 3) continue
    const next = cloneState(state)
    next.players[0].hand.concealedTiles = next.players[0].hand.concealedTiles.filter(tile => !tiles.includes(tile))
    next.players[0].hand.melds.push({ id: `audit-exposure-${hand.melds.length}`, kind: neighbors ? 'chow' : 'pung', exposure: 'exposed', ownerSeat: 0, tiles })
    next.actionLog = []
    if (tiles.includes(next.lastDrawnTile!)) delete next.lastDrawnTile
    return next
  }
  return undefined
}

const fixture = (key: string, hand: string, exposed: string[] = [], publicExtra = '', seat: ScoringCoachFixture['seat'] = 'west', round: ScoringCoachFixture['round'] = 'east') =>
  buildScoringCoachState({ key, hand, exposed, publicExtra, seat, round, checks: [] })

export function mixedChowsCoachState(): GameState {
  const state = fixture('mixed-chows-replay', 'C2 C3 C5 C8 D1 D2 D7 D8 B4 B4 B5 B8 DR DW', [], 'D9 DR WW')
  state.dealerSeat = 2
  state.handNumber = 3
  ;(['west', 'north', 'east', 'south'] as const).forEach((wind, seat) => { state.players[seat]!.seatWind = wind })
  const publicTiles = state.players[1].discards
  state.players[1].discards = publicTiles.filter(tile => typeIdOfInstance(tile) === 'D9')
  state.players[2].discards = publicTiles.filter(tile => typeIdOfInstance(tile) === 'DR')
  state.players[3].discards = publicTiles.filter(tile => typeIdOfInstance(tile) === 'WW')
  const take = (type: TileTypeId, count: number) => {
    const tiles: TileInstanceId[] = []
    // Fixture construction can rearrange hidden zones, never duplicate a copy.
    for (const player of state.players.slice(1)) {
      const found = player.hand.concealedTiles.filter(tile => typeIdOfInstance(tile) === type).slice(0, count - tiles.length)
      tiles.push(...found)
      player.hand.concealedTiles = player.hand.concealedTiles.filter(tile => !found.includes(tile))
    }
    const fromWall = state.wall.tiles.filter(tile => typeIdOfInstance(tile) === type).slice(0, count - tiles.length)
    tiles.push(...fromWall)
    state.wall.tiles = state.wall.tiles.filter(tile => !fromWall.includes(tile))
    if (tiles.length !== count) throw new Error(`Missing physical copies of ${type}`)
    return tiles
  }
  const pung = take('B1', 3)
  state.players[1].hand.melds.push({ id: 'audit-north-pung', kind: 'pung', exposure: 'exposed', ownerSeat: 1, tiles: pung, claimedFrom: { seat: 3, discardTile: pung[0]! } })
  const bonus = state.wall.tiles.filter(tile => tile >= 136).slice(0, 5)
  state.wall.tiles = state.wall.tiles.filter(tile => !bonus.includes(tile))
  state.players[2].hand.flowers = bonus.slice(0, 3)
  state.players[3].hand.flowers = bonus.slice(3)
  // Refill hidden hands to their legal sizes with the existing wall copies.
  state.players.slice(1).forEach(player => {
    const size = 13 - 3 * player.hand.melds.length
    while (player.hand.concealedTiles.length > size) state.wall.tiles = [...state.wall.tiles, player.hand.concealedTiles.pop()!]
    while (player.hand.concealedTiles.length < size) {
      const index = state.wall.tiles.findIndex(tile => tile < 136)
      player.hand.concealedTiles.push(state.wall.tiles[index]!)
      state.wall.tiles = state.wall.tiles.filter((_tile, tileIndex) => tileIndex !== index)
    }
  })
  state.wall.backIndex = state.wall.tiles.length - 1
  return state
}

export function targetedCoachPositions(): CoachAuditPosition[] {
  const positions: CoachAuditPosition[] = [
    { key: 'mixed-chows-replay', state: mixedChowsCoachState(), stage: 'targeted', source: 'regression', expectedStructure: 'standard' },
    { key: 'seven-pairs', state: fixture('seven-pairs', 'C1 C1 C4 C4 D2 D2 D7 D7 B3 B3 B8 B8 DR DW'), stage: 'targeted', source: 'targeted', expectedStructure: 'sevenPairs' },
    { key: 'thirteen-orphans', state: fixture('thirteen-orphans', 'C1 C9 D1 D9 B1 B9 WE WS WW WN DR DG C5 C7'), stage: 'targeted', source: 'targeted', expectedStructure: 'thirteenOrphans' },
    { key: 'honors-knitted', state: phase21CoachState(), stage: 'targeted', source: 'regression', expectedStructure: 'honorsAndKnittedTiles' },
    { key: 'knitted-straight', state: fixture('knitted-straight', 'D1 D7 C2 C5 C8 B3 B6 B9 D6 D8 D3 D3 C6 C9'), stage: 'targeted', source: 'targeted', expectedStructure: 'knittedStraight' },
    { key: 'flush', state: fixture('flush', 'C1 C2 C3 C4 C5 C6 C7 C8 C8 C9 DR DR D4 B6'), stage: 'targeted', source: 'targeted' },
    { key: 'pungs-and-dragon', state: fixture('pungs-and-dragon', 'C2 C2 C2 D5 D5 D5 B8 B8 B8 DR DR WE C1 C9'), stage: 'targeted', source: 'targeted' },
    { key: 'winds-and-dragons', state: fixture('winds-and-dragons', 'WE WE WE DR DR DG DG D4 D5 D6 B7 B8 C2 C9', [], '', 'east'), stage: 'targeted', source: 'targeted' },
    { key: 'small-fans', state: fixture('small-fans', 'C2 C3 C4 B3 B4 B5 D1 D2 D3 D6 D7 DW DW B9'), stage: 'targeted', source: 'targeted' },
    { key: 'below-eight-nearby', state: fixture('below-eight-nearby', 'C6 D9', ['C2 C3 C4', 'D4 D4 D4', 'B6 B7 B8', 'WS WS WS'], '', 'east', 'west'), stage: 'targeted', source: 'regression' },
    ...(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const).map(key => ({ key: `ready-${key}`, state: buildScoringCoachState(key), stage: 'ready' as const, source: 'regression' as const })),
  ]
  const opened = fixture('opened-small-fans', 'C2 C3 D1 D2 D3 D6 D7 D8 DW DW C9', ['B3 B4 B5'])
  positions.push({ key: 'opened-small-fans', state: opened, stage: 'targeted', source: 'targeted' })
  const kong = buildScoringCoachState('B')
  const fourth = kong.players[0].hand.concealedTiles.find(tile => typeIdOfInstance(tile) === 'D4')!
  kong.players[0].hand.concealedTiles = kong.players[0].hand.concealedTiles.filter(tile => tile !== fourth)
  const meld = kong.players[0].hand.melds.find(item => item.tiles.every(tile => typeIdOfInstance(tile) === 'D4'))!
  meld.kind = 'kong'; meld.tiles.push(fourth)
  const replacement = kong.wall.tiles.find(tile => tile < 136 && typeIdOfInstance(tile) === 'D9')!
  kong.wall.tiles = kong.wall.tiles.filter(tile => tile !== replacement)
  kong.wall.backIndex--
  kong.players[0].hand.concealedTiles.push(replacement)
  kong.lastDrawnTile = replacement
  positions.push({ key: 'exposed-kong', state: kong, stage: 'targeted', source: 'targeted' })
  return positions
}

export const COACH_DEVELOPMENT_SEED_START = 910_001
export const COACH_EVALUATION_SEED_START = 1_710_019

export function seededCoachPositions(split: 'development' | 'evaluation', games: number, seedStart?: number): CoachAuditPosition[] {
  const positions: CoachAuditPosition[] = []
  const start = seedStart ?? (split === 'development' ? COACH_DEVELOPMENT_SEED_START : COACH_EVALUATION_SEED_START)
  for (let index = 0; index < games; index++) {
    const seed = start + index * 7919
    const stages = new Set<string>()
    const capture = (state: GameState) => {
      if (state.phase !== 'awaitingDiscard' || state.currentSeat !== 0) return
      const left = state.wall.backIndex - state.wall.frontIndex + 1
      const stage = left >= 70 ? 'early' : left >= 35 ? 'middle' : 'late'
      if (stages.has(stage)) return
      stages.add(stage)
      positions.push({ key: `${split}-play-${seed}-${stage}`, state, stage, source: 'seeded-play' })
    }
    capture(startHand({ seed, prevailingWind: 'east', handNumber: 1, dealerSeat: 0 }))
    playRandomHand({ seed, handNumber: 1, prevailingWind: 'east', dealerSeat: 0, agentRng: mulberry32(seed ^ 0x6a09e667), onMove: (_seat, _move, state) => capture(state) })
  }
  return positions
}

export function coachAuditPositions(split: 'development' | 'evaluation', games = split === 'development' ? 2 : 8): CoachAuditPosition[] {
  if (split === 'evaluation') return seededCoachPositions(split, games)
  return [
    ...representativePreTenpaiStates().map(({ key, state }) => ({ key, state, stage: 'early' as const, source: 'opening' as const })),
    ...targetedCoachPositions(), ...seededCoachPositions(split, games),
  ]
}

export function activePhysicalTiles(state: GameState): TileInstanceId[] {
  return [...state.wall.tiles.slice(state.wall.frontIndex, state.wall.backIndex + 1), ...state.players.flatMap(player => [
    ...player.hand.concealedTiles, ...player.hand.flowers, ...player.discards, ...player.hand.melds.flatMap(meld => meld.tiles),
  ])]
}

/** Observationally equivalent hidden distribution; flowers stay in the wall. */
export function permuteHiddenCoachTiles(state: GameState, seed = 771): GameState {
  const next = cloneState(state)
  const rng = mulberry32(seed)
  const slots: { tiles: number[]; index: number }[] = []
  const wallTiles = [...next.wall.tiles]
  next.players.slice(1).forEach(player => player.hand.concealedTiles.forEach((_tile, index) => slots.push({ tiles: player.hand.concealedTiles, index })))
  wallTiles.forEach((tile, index) => { if (index >= next.wall.frontIndex && index <= next.wall.backIndex && tile < 136) slots.push({ tiles: wallTiles, index }) })
  const hidden = slots.map(slot => slot.tiles[slot.index]!)
  for (let index = hidden.length - 1; index > 0; index--) { const other = Math.floor(rng.next() * (index + 1)); [hidden[index], hidden[other]] = [hidden[other]!, hidden[index]!] }
  slots.forEach((slot, index) => { slot.tiles[slot.index] = hidden[index]! })
  next.wall.tiles = wallTiles
  next.actionLog = []
  return next
}

/** Make all remaining copies public to test exhausted-combination handling. */
export function exhaustCoachType(state: GameState, type: TileTypeId): GameState {
  const next = cloneState(state)
  const copies: number[] = []
  const hidden = next.players.slice(1)
  for (const player of hidden) {
    copies.push(...player.hand.concealedTiles.filter(tile => typeIdOfInstance(tile) === type))
    player.hand.concealedTiles = player.hand.concealedTiles.filter(tile => typeIdOfInstance(tile) !== type)
  }
  next.wall.tiles.forEach((tile, index) => { if (index >= next.wall.frontIndex && index <= next.wall.backIndex && typeIdOfInstance(tile) === type) copies.push(tile) })
  next.wall.tiles = next.wall.tiles.slice(next.wall.frontIndex, next.wall.backIndex + 1).filter(tile => !copies.includes(tile))
  next.wall.frontIndex = 0
  for (const player of hidden) while (player.hand.concealedTiles.length < 13 - 3 * player.hand.melds.length) {
    const index = next.wall.tiles.findIndex(tile => tile < 136)
    player.hand.concealedTiles.push(next.wall.tiles[index]!)
    next.wall.tiles = next.wall.tiles.filter((_tile, tileIndex) => tileIndex !== index)
  }
  next.players[1].discards.push(...copies)
  next.wall.backIndex = next.wall.tiles.length - 1
  next.actionLog = []
  return next
}

export function rotateCoachPhysicalCopies(state: GameState): GameState {
  const next = cloneState(state)
  const deck = buildDeck()
  const rotate = (tile: number) => {
    if (tile >= 136) return tile
    const copies = deck.filter(id => typeIdOfInstance(id) === typeIdOfInstance(tile))
    return copies[(copies.indexOf(tile) + 1) % copies.length]!
  }
  next.wall.tiles = next.wall.tiles.map(rotate)
  next.players.forEach(player => {
    player.hand.concealedTiles = player.hand.concealedTiles.map(rotate)
    player.discards = player.discards.map(rotate)
    player.hand.melds.forEach(meld => { meld.tiles = meld.tiles.map(rotate); if (meld.claimedFrom) meld.claimedFrom.discardTile = rotate(meld.claimedFrom.discardTile) })
  })
  if (next.lastDrawnTile !== undefined) next.lastDrawnTile = rotate(next.lastDrawnTile)
  next.actionLog = []
  return next
}

// A claim is never evaluated against a hand that has not actually paid for it.
export function claimedCoachStates(state: GameState): GameState[] {
  if (!state.pendingClaim) return []
  return legalMoves(state, 0).filter(move => move.kind === 'chow' || move.kind === 'pung' || move.kind === 'kong').map(move => applyMove(state, 0, move))
}

import type { GameState } from './game-state.js'
import type { Seat } from './meld.js'
import { computePlayerVisibleTiles, unseenInstanceOfType, type KnownCopyCounts, type PlayerVisibleTiles } from './player-visible.js'
import { deriveWinLegalityContext, MINIMUM_POINTS_TO_WIN } from './scoring/derive-context.js'
import { scoreHand, type ScoreHandParams } from './scoring/score-hand.js'
import type { ScoreResult } from './scoring/types.js'
import type { TileTypeId } from './tiles.js'
import { structuralWaitCandidates } from './waits.js'

export interface CompletionScenario {
  label: string
  winMethod: 'selfDraw' | 'discard' | 'robKong'
  score: ScoreResult
  meetsMinimum: boolean
}

export interface TenpaiCompletion {
  tileType: TileTypeId
  unseenCopies: number
  knownCopies: KnownCopyCounts
  primary: readonly [discard: CompletionScenario, selfDraw: CompletionScenario]
  additional: readonly [robKong: CompletionScenario, selfDrawKongReplacement: CompletionScenario]
}

export function scoreCompletionScenario(label: string, winMethod: CompletionScenario['winMethod'], params: ScoreHandParams): CompletionScenario {
  const score = scoreHand(params)
  return { label, winMethod, score, meetsMinimum: score.basicPoints >= MINIMUM_POINTS_TO_WIN }
}

export interface TenpaiWaitAnalysis {
  completions: TenpaiCompletion[]
  exhaustedTileTypes: TileTypeId[]
}

// Named ordinary-future assumptions deliberately clear event bonuses from
// the preceding draw. The visible-copy fact and winds still come from the
// same context derivation as actual win adjudication. Actual offered tiles
// are scored separately by analyzeReadyHand, against their real event.
export function analyzeTenpaiCompletions(state: GameState, forSeat: Seat, visible: PlayerVisibleTiles = computePlayerVisibleTiles(state, forSeat)): TenpaiWaitAnalysis {
  const hand = state.players[forSeat].hand
  const completions: TenpaiCompletion[] = []
  const exhaustedTileTypes: TileTypeId[] = []
  for (const { tileType } of structuralWaitCandidates(hand.concealedTiles, hand.melds)) {
    const candidateTile = unseenInstanceOfType(visible, tileType)
    if (candidateTile === undefined) { exhaustedTileTypes.push(tileType); continue }
    const candidateConcealed = [...hand.concealedTiles, candidateTile]
    const paramsFor = (winMethod: CompletionScenario['winMethod'], overrides: Partial<ScoreHandParams> = {}): ScoreHandParams => ({
      concealedTiles: candidateConcealed,
      melds: hand.melds,
      ...deriveWinLegalityContext(state, forSeat, winMethod, candidateTile),
      isLastTileOfWall: false,
      isLastDiscardOfGame: false,
      wonOnKongReplacement: false,
      ...overrides,
    })
    completions.push({
      tileType,
      unseenCopies: visible.unseenCounts[tileType]!,
      knownCopies: visible.knownCopies[tileType]!,
      primary: [
        scoreCompletionScenario('If discarded to you on an ordinary turn', 'discard', paramsFor('discard')),
        scoreCompletionScenario('If you draw it on an ordinary turn', 'selfDraw', paramsFor('selfDraw')),
      ],
      additional: [
        scoreCompletionScenario('If you claim it by robbing a kong', 'robKong', paramsFor('robKong')),
        scoreCompletionScenario("If your self-draw turns out to be a kong's replacement tile", 'selfDraw', paramsFor('selfDraw', { wonOnKongReplacement: true })),
      ],
    })
  }
  return { completions, exhaustedTileTypes }
}

export function computeTenpaiCompletions(state: GameState, forSeat: Seat): TenpaiCompletion[] {
  return analyzeTenpaiCompletions(state, forSeat).completions
}

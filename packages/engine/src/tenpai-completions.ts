import type { GameState } from './game-state.js'
import type { Seat } from './meld.js'
import { deriveWinLegalityContext, MINIMUM_POINTS_TO_WIN } from './scoring/derive-context.js'
import { scoreHand, type ScoreHandParams } from './scoring/score-hand.js'
import type { ScoreResult } from './scoring/types.js'
import { calculateShanten } from './shanten.js'
import { TILE_TYPE_BY_ID, typeIdOfInstance, type TileInstanceId, type TileTypeId } from './tiles.js'
import { isWinningHand, ORDERED_STANDARD_TYPE_IDS } from './win-detection.js'

// Section 4 (Hand Coach v1, decisions.md #58): at tenpai, enumerate
// structurally completing tiles and score them with real scoreHand output —
// never a hard-coded example. Separates three distinct questions, never
// blended into one number: whether a tile structurally completes the hand
// (isWinningHand — this module's own entry into `completions` at all),
// what a completion scores under a STATED scenario (`score`), and whether
// that stated scenario's score legally qualifies under the MCR minimum
// (`meetsMinimum`, §3.9.1.1) — three separate fields, never one collapsed
// claim.
//
// HARD RULE this module exists to satisfy: never state that a completion
// "cannot qualify," "cannot reach 8," or "cannot legally win" before an
// actual win — only what it scores under STATED conditions. `meetsMinimum`
// is always attached to one specific, fully-specified scenario; nothing
// here aggregates across scenarios or tile types into a single yes/no for
// the hand as a whole (that claim would need full future context this
// module cannot have — see hints.ts's own removed bestCaseReachesMinimum/
// worstCaseReachesMinimum for exactly this mistake, made once already).
export interface CompletionScenario {
  // Player-facing description of the stated condition this score assumes —
  // written so it never needs a caller-side "exact" qualifier: every flag
  // behind it is either a real fact about the CURRENT table (wall
  // emptiness, action log, visible discards/melds — via the same
  // deriveWinLegalityContext moves.ts's own win-legality gate uses to judge
  // a REAL win right now) or an explicitly named hypothetical the label
  // itself states plainly ("if your self-draw turns out to be...").
  // Nothing here is a silently defaulted flag pretending to be exact.
  label: string
  winMethod: 'selfDraw' | 'discard' | 'robKong'
  score: ScoreResult
  meetsMinimum: boolean
}

export interface TenpaiCompletion {
  tileType: TileTypeId
  // Always present, grounded entirely in the table's CURRENT real state —
  // "if this tile appeared right now via this method, here is what it
  // scores." The UI's own plain-sentence primary surface.
  primary: readonly [discard: CompletionScenario, selfDraw: CompletionScenario]
  // Genuinely open future branches no CURRENT fact settles (a self-draw
  // hasn't happened yet, so whether it will turn out to be a kong's
  // replacement draw is unknown; any wait could in principle be claimed by
  // robbing a kong) — offered as explicitly labelled hypotheticals for the
  // UI's own expandable detail, never folded into `primary`.
  additional: readonly [robKong: CompletionScenario, selfDrawKongReplacement: CompletionScenario]
}

function scenario(label: string, winMethod: CompletionScenario['winMethod'], params: ScoreHandParams): CompletionScenario {
  const score = scoreHand(params)
  return { label, winMethod, score, meetsMinimum: score.basicPoints >= MINIMUM_POINTS_TO_WIN }
}

// Picks a physical instance of `typeId` not already visible in any
// player's discards or exposed melds, nor already concealed in `forSeat`'s
// own hand — so `deriveWinLegalityContext`'s own isLastCopyOfItsKind scan
// (which excludes the winning tile by instance identity, then counts the
// OTHER copies already visible) sees a scenario that could really occur:
// the same physical tile can't simultaneously be "the one about to be won
// on" and "already sitting in a discard pile." Falls back to the first
// physical instance (waits.ts's own simpler posture) in the rare case every
// copy of the type is already accounted for elsewhere — degrades the same
// way computeWaits already does for that edge case, never throws.
function pickCandidateInstance(state: GameState, forSeat: Seat, typeId: TileTypeId): TileInstanceId {
  const unavailable = new Set<TileInstanceId>(state.players[forSeat]!.hand.concealedTiles)
  for (const player of state.players) {
    for (const tile of player.discards) unavailable.add(tile)
    for (const meld of player.hand.melds) for (const tile of meld.tiles) unavailable.add(tile)
  }
  for (let i = 0; i < TILE_TYPE_BY_ID.length; i++) {
    if (typeIdOfInstance(i) === typeId && !unavailable.has(i)) return i
  }
  for (let i = 0; i < TILE_TYPE_BY_ID.length; i++) {
    if (typeIdOfInstance(i) === typeId) return i
  }
  throw new Error(`No instance found for standard type ${typeId}`)
}

// [] outside tenpai — mirrors computeWaits' own "only meaningful at
// shanten 0" convention exactly.
export function computeTenpaiCompletions(state: GameState, forSeat: Seat): TenpaiCompletion[] {
  const hand = state.players[forSeat]!.hand
  if (calculateShanten(hand.concealedTiles, hand.melds).shanten !== 0) return []

  const completions: TenpaiCompletion[] = []
  for (const tileType of ORDERED_STANDARD_TYPE_IDS) {
    const candidateTile = pickCandidateInstance(state, forSeat, tileType)
    const candidateConcealed = [...hand.concealedTiles, candidateTile]
    if (!isWinningHand(candidateConcealed, hand.melds)) continue

    // Deliberately NOT scoring/derive-context.ts's own
    // buildProspectiveScoreHandParams: it assumes a self-draw's winning
    // tile is ALREADY in `hand.concealedTiles` (true for its real caller,
    // moves.ts, which only calls it just after the tile physically landed
    // there) — not true here, since `hand` is still the pre-draw, 13-tile
    // tenpai hand for every scenario this function builds. Params are
    // assembled directly instead: `deriveWinLegalityContext` alone (never
    // touches concealedTiles) plus the always-appended candidate tile.
    const paramsFor = (winMethod: CompletionScenario['winMethod'], overrides: Partial<ScoreHandParams> = {}): ScoreHandParams => ({
      concealedTiles: candidateConcealed,
      melds: hand.melds,
      ...deriveWinLegalityContext(state, forSeat, winMethod, candidateTile),
      ...overrides,
    })

    completions.push({
      tileType,
      primary: [
        scenario('If discarded to you right now', 'discard', paramsFor('discard')),
        scenario('If you draw it yourself right now', 'selfDraw', paramsFor('selfDraw')),
      ],
      additional: [
        scenario('If you claim it by robbing a kong', 'robKong', paramsFor('robKong')),
        scenario("If your self-draw turns out to be a kong's replacement tile", 'selfDraw', paramsFor('selfDraw', { wonOnKongReplacement: true })),
      ],
    })
  }
  return completions
}

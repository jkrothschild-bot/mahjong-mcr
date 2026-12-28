// Validation-only generated positions, disjoint from the Phase 1–4 corpus.
import { mulberry32 } from '../../packages/engine/src/rng.js'
import { typeIdOfInstance } from '../../packages/engine/src/tiles.js'
import { scoreHand, scoreHandCandidates } from '../../packages/engine/src/scoring/score-hand.js'
import { buildScoringCoachState } from '../../packages/engine/src/testing/scoring-coach-fixtures.js'
import { seededCoachPositions, type CoachAuditPosition } from '../../packages/engine/src/testing/coach-audit-corpus.js'
import { runTargetedGenerators } from './generators/targeted.js'
import { generateStandardHand } from './generators/standard.js'
import { generateThirteenOrphansHand } from './generators/thirteen-orphans.js'
import { generateSevenPairsHand } from './generators/seven-pairs.js'
import type { GeneratedCase } from './case-types.js'

export const FRESH_DEVELOPMENT_SEED = 28_120_001
export const FRESH_EVALUATION_SEED = 29_120_001

export function freshCoachPositions(games = 40): CoachAuditPosition[] {
  const positions = [...seededCoachPositions('development', 3, FRESH_DEVELOPMENT_SEED),
    ...seededCoachPositions('evaluation', games, FRESH_EVALUATION_SEED)]
  const add = (hand: GeneratedCase, key: string, variant: number, expectedStructure?: CoachAuditPosition['expectedStructure']) => {
    const rng = mulberry32(hand.seed ^ (variant * 0x9e3779b9))
    const tiles = [...hand.concealedTiles]
    // Ready variant removes the actual winning tile. Other variants replace
    // two distinct held copies with newly drawn physical copies, giving a
    // nearby but previously untested strategic position.
    if (variant === 0) tiles.splice(tiles.indexOf(hand.winningTile), 1)
    else for (let n = 0; n < 2; n++) tiles.splice(Math.floor(rng.next() * tiles.length), 1)
    const state = buildScoringCoachState({ key, hand: tiles.map(typeIdOfInstance).join(' '),
      exposed: hand.melds.map(meld => meld.tiles.map(typeIdOfInstance).join(' ')),
      seat: hand.seatWind, round: hand.prevailingWind, publicExtra: '', checks: [] })
    if (variant !== 0) for (let n = 0; n < 2; n++) {
      const available = state.wall.tiles.filter(tile => tile < 136)
      const tile = available[Math.floor(rng.next() * available.length)]!
      state.wall.tiles = state.wall.tiles.filter(copy => copy !== tile)
      state.players[0].hand.concealedTiles.push(tile)
    }
    state.seed = hand.seed
    state.wall.backIndex = state.wall.tiles.length - 1
    state.phase = variant === 0 ? 'awaitingDraw' : 'awaitingDiscard'
    if (variant !== 0) state.lastDrawnTile = state.players[0].hand.concealedTiles.at(-1)
    positions.push({ key, state, source: 'targeted', stage: variant === 0 ? 'ready' : 'targeted', expectedStructure })
  }
  const shapes: NonNullable<CoachAuditPosition['expectedStructure']>[] = ['standard', 'sevenPairs', 'thirteenOrphans', 'honorsAndKnittedTiles', 'knittedStraight']
  for (const shape of shapes) for (let variant = 0; variant < 3; variant++) {
    const seed = FRESH_EVALUATION_SEED + 1_000_000 + shapes.indexOf(shape) * 101 + variant
    const hand = (shape === 'thirteenOrphans' ? [generateThirteenOrphansHand(seed, mulberry32(seed))]
      : shape === 'sevenPairs' ? [generateSevenPairsHand(seed, mulberry32(seed))]
      : runTargetedGenerators(seed)).find(hand => hand.melds.every(meld => meld.tiles.length === 3) &&
      scoreHandCandidates(hand).some(candidate => (candidate.winningShape?.specialShape ?? 'standard') === shape))
    if (!hand) throw new Error(`No fresh generator for ${shape}`)
    add(hand, `fresh-${shape}-${seed}`, variant, shape)
  }
  // Near-threshold exposed hands complement high-value special structures.
  let found = 0
  for (let offset = 0; found < 6 && offset < 5000; offset++) {
    const seed = FRESH_EVALUATION_SEED + 2_000_000 + offset
    const hand = generateStandardHand(seed, mulberry32(seed), { preferHonorSets: false })
    const points = scoreHand(hand).basicPoints
    if (!hand.melds.length || hand.melds.some(meld => meld.tiles.length !== 3) || points < 5 || points > 10) continue
    add(hand, `fresh-threshold-${seed}`, found % 3)
    found++
  }
  if (found !== 6) throw new Error('Fresh threshold generator exhausted')
  return positions
}

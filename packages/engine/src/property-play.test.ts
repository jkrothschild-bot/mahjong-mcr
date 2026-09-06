// Whole-game property tests: invariants that only hold (or only break)
// while a real hand is played, seat by seat, through the actual turn/claim
// state machine.
//
// property.test.ts already covers the static/structural side — tile
// conservation, "a declared win really is a valid decomposition", hand
// termination, replay determinism, scoring's independence from physical
// tile identity, and the action log against the deterministic wall. Its
// header lists three invariants as out of scope because they "need M2/M4":
//
//     Explicitly NOT tested here (needs M2/M4): total score >= 8, exclusion
//     rules never double-counting, and "displayed waits match a structurally
//     valid completion."
//
// M2/M4 have both landed (scoring/, shanten.ts, waits.ts all exist), so
// that note is stale. This file picks up the first and third, plus two
// classes nothing currently reaches:
//
//   INV-1  every move legalMoves OFFERS can actually be applied
//   INV-2  the win-legality gate and the score screen agree on the points
//   INV-3  every player's hand is the right size at every step
//   INV-4  MCR wins always clear 8 points; practice wins need not
//   INV-5  calculateShanten and isWinningHand agree about tenpai
//
// ---------------------------------------------------------------------------
// WHY TWO DRIVERS, AND WHY THE WIN INVARIANTS COST REAL TIME
//
// The obvious harness is testing/random-agent.ts's uniform-random agent,
// and for state-space breadth it is the right one. But it is close to
// useless for anything about WINNING. Measured over the 200 seeds these
// tests were first written against:
//
//     uniform-random, 200 hands -> 2 wins (both by discard, 0 self-draw)
//     bot policy,      40 hands -> 35 wins (23 discard, 12 self-draw)
//
// property.test.ts's own termination comment already noticed the cause:
// "with purely-uniform-random discards (no tile-keeping strategy at all), a
// hand almost never organically assembles a winning shape." A win-related
// property test driven by random play is therefore a test with a sample
// size of about two — it passes, it looks green, and it is measuring
// nothing. (This was not hypothetical: an early draft of INV-2 here missed
// a deliberately injected bug that removed every self-draw win from the
// game, because under random play there were no self-draw wins to lose.)
//
// So: INV-1/3/5 run on the cheap uniform-random driver, which also reaches
// kong paths the bots never take. INV-2/4 run on the real production bot
// policy (bots/policy.ts's chooseMove), which costs ~2.6s per hand and is
// why those tests are the slow ones in this file. HANDS below is kept small
// enough for the commit loop; PROPERTY_PLAY_HANDS scales it up for a deeper
// run:
//
//     PROPERTY_PLAY_HANDS=100 npx vitest run src/property-play.test.ts
//
// Every test here ends with a coverage guard asserting the events it
// depends on actually occurred, so none of them can quietly go vacuous the
// way the first draft did. Everything is seeded: failure messages carry the
// seed, so a red run replays on its own.
// ---------------------------------------------------------------------------
import { beforeAll, describe, expect, it } from 'vitest'
import { startHand, type GameState, type StartHandParams } from './game-state.js'
import { applyMove, legalMoves, type Move } from './moves.js'
import { BOT_PRESETS, chooseMove } from './bots/policy.js'
import { expectedHandTileCount, handTileCount } from './hand.js'
import { mulberry32, type Rng } from './rng.js'
import { calculateShanten } from './shanten.js'
import { scoreHand } from './scoring/score-hand.js'
import {
  buildProspectiveScoreHandParams,
  deriveWinLegalityContext,
  MINIMUM_POINTS_TO_WIN,
} from './scoring/derive-context.js'
import type { ScoreResult } from './scoring/types.js'
import {
  decomposeHand,
  isSevenPairs,
  isThirteenOrphans,
  isWinningHand,
  ORDERED_STANDARD_TYPE_IDS,
} from './win-detection.js'
import { TILE_TYPE_BY_ID, typeIdOfInstance, type TileInstanceId, type TileTypeId } from './tiles.js'
import type { Seat } from './meld.js'

// packages/engine's tsconfig deliberately has no "node"/"dom" lib (the
// package stays pure, environment-agnostic TS) — this file is test-only
// tooling that needs the two Node globals below, so they're declared
// locally rather than widening the package's ambient types. Same pattern as
// bots/selfplay-compare.test.ts.
declare const process: { env: Record<string, string | undefined> }
declare const console: { log: (...args: unknown[]) => void }

const HANDS = Number(process.env.PROPERTY_PLAY_HANDS ?? 15)
const RANDOM_SEEDS = 150

// ---------------------------------------------------------------------------
// The drivers. Local rather than testing/random-agent.ts's playRandomHand,
// because this file needs two things that harness can't give: the state
// BEFORE a move is applied (its onMove only sees the state after, and INV-2
// has to score the pre-win state exactly as the gate did), and a rulesMode
// threaded through to startHand for INV-4's practice half. Seat selection
// and the always-take-a-win rule are copied verbatim from random-agent.ts
// so both harnesses explore the same space.
// ---------------------------------------------------------------------------

function pendingSeatsNeedingDecision(state: GameState): Seat[] {
  switch (state.phase) {
    case 'awaitingDraw':
    case 'awaitingDiscard':
      return [state.currentSeat]
    case 'awaitingClaims':
    case 'awaitingRobKongClaims': {
      const pendingClaim = state.pendingClaim
      if (!pendingClaim) return []
      return pendingClaim.eligibleSeats.filter((seat) => pendingClaim.declarations[seat] === undefined)
    }
    case 'handEnded':
      return []
  }
}

function pickRandom<T>(items: readonly T[], rng: Rng): T {
  return items[Math.min(Math.floor(rng.next() * items.length), items.length - 1)]!
}

interface StepContext {
  seat: Seat
  moves: readonly Move[]
  chosen: Move
  before: GameState
  after: GameState
}

interface PlayParams {
  seed: number
  /** Uniform-random when given, production bot policy when omitted. */
  agentRng?: Rng
  rulesMode?: 'mcr' | 'practice'
  onStep?: (ctx: StepContext) => void
  maxActions?: number
}

function playHand(params: PlayParams): GameState {
  const startParams: StartHandParams = {
    seed: params.seed,
    handNumber: 1,
    prevailingWind: 'east',
    dealerSeat: 0,
    ...(params.rulesMode ? { rulesMode: params.rulesMode } : {}),
  }
  let state = startHand(startParams)
  let actions = 0
  const cap = params.maxActions ?? 2_000

  while (state.phase !== 'handEnded') {
    if (actions++ > cap) throw new Error(`Exceeded ${cap} actions (seed ${params.seed})`)
    const candidates = pendingSeatsNeedingDecision(state)
    const rng = params.agentRng
    const seat = rng ? pickRandom(candidates, rng) : candidates[0]!
    const moves = legalMoves(state, seat)
    if (moves.length === 0) throw new Error(`No legal moves for seat ${seat} in ${state.phase} (seed ${params.seed})`)

    let chosen: Move
    if (rng) {
      // A uniformly-random agent that sometimes declines a free win makes
      // hands take unrealistically long to terminate — always take a win
      // when offered, otherwise pick uniformly (random-agent.ts's rule).
      const winMoves = moves.filter((m) => m.kind === 'win' || m.kind === 'selfDrawWin')
      chosen = winMoves.length > 0 ? pickRandom(winMoves, rng) : pickRandom(moves, rng)
    } else {
      chosen = chooseMove(state, seat, BOT_PRESETS.balanced)
    }

    const before = state
    state = applyMove(state, seat, chosen)
    params.onStep?.({ seat, moves, chosen, before, after: state })
  }
  return state
}

// ---------------------------------------------------------------------------
// INV-1: every move legalMoves offers can actually be applied.
//
// The existing harness applies exactly ONE of the legal moves at each
// decision point, so a move that is offered but throws when taken survives
// indefinitely as long as the random agent happens not to pick it. That is
// the shape of the bug a player finds by hand: the UI renders whatever
// legalMoves returns, so an unapplicable move is a button that errors when
// pressed.
//
// Each candidate is applied to the pre-move state and the result discarded —
// GameState is treated as immutable throughout the engine, so branching is
// free apart from time.
//
// The branch is also where INV-3 gets its real coverage of the rare moves.
// The random agent picks one move out of ~15 per turn, so a kong that is
// OFFERED 26 times across 150 hands is TAKEN perhaps once or twice — a bug
// in the concealed-kong replacement draw slips straight through a test that
// only inspects the line of play actually walked. Asserting hand sizes on
// every branched result instead reaches every offered move exactly once.
// (Verified: without this, injecting "concealed kong forgets its
// replacement draw" left the whole file green.)
// ---------------------------------------------------------------------------
describe('INV-1: every offered legal move is applicable and leaves a well-formed state', () => {
  it('applying any single legal move never throws and never corrupts hand sizes', () => {
    let movesExercised = 0
    const kinds: Record<string, number> = {}

    for (let seed = 0; seed < RANDOM_SEEDS; seed++) {
      const agentRng = mulberry32(seed * 7919 + 17)
      playHand({
        seed,
        agentRng,
        onStep: ({ seat, moves, before }) => {
          for (const move of moves) {
            movesExercised++
            kinds[move.kind] = (kinds[move.kind] ?? 0) + 1
            const label = `seed ${seed}: ${JSON.stringify(move)} by seat ${seat} in phase ${before.phase}`
            let branched: GameState | undefined
            expect(() => {
              branched = applyMove(before, seat, move)
            }, `${label} was offered by legalMoves but threw when applied`).not.toThrow()
            if (branched) assertHandSizes(branched, label)
          }
        },
      })
    }

    // Printed, not asserted, beyond the floor below: the kong kinds are
    // genuinely rare under random play (single digits across 150 hands), so
    // this file exercises those paths far more thinly than the others. See
    // the note at the end of this file.
    // eslint-disable-next-line no-console
    console.log(`[INV-1] movesExercised=${movesExercised} kinds=${JSON.stringify(kinds)}`)
    expect(movesExercised).toBeGreaterThan(20_000)
  }, 300_000)
})

// ---------------------------------------------------------------------------
// INV-3: every player's hand is the right size at every step.
//
// hand.ts exposes handTileCount/expectedHandTileCount with the comment
// "Exposed here so tests (and the engine itself, if it ever wants to assert
// invariants defensively) can check it directly" — but the only callers are
// hand.test.ts's two hand-built fixtures. Nothing checks it during play.
//
// This is not covered by property.test.ts's tile conservation, which
// asserts all 144 tiles are SOMEWHERE. A tile that moves into the wrong
// player's hand, a claim that consumes the wrong number of concealed tiles,
// or a kong that never draws its replacement all keep conservation green
// and break this.
//
// handEnded is skipped: after a self-draw win the winner legitimately still
// holds the 14th tile, with no phase left to say so.
// ---------------------------------------------------------------------------
function assertHandSizes(state: GameState, label: string) {
  if (state.phase === 'handEnded') return
  for (let seat = 0 as Seat; seat < 4; seat++) {
    const hand = state.players[seat].hand
    const holdsDrawnTile = state.phase === 'awaitingDiscard' && state.currentSeat === seat
    expect(
      handTileCount(hand),
      `${label}: seat ${seat} has the wrong number of tiles in phase ${state.phase}`,
    ).toBe(expectedHandTileCount(hand, holdsDrawnTile))
  }
}

describe('INV-3: hand sizes are correct at every step', () => {
  it('every player holds 13 + kongs tiles (+1 only for the seat about to discard), under random play', () => {
    let stepsChecked = 0
    for (let seed = 0; seed < RANDOM_SEEDS; seed++) {
      const agentRng = mulberry32(seed * 48271 + 29)
      playHand({
        seed,
        agentRng,
        onStep: ({ after, chosen }) => {
          stepsChecked++
          assertHandSizes(after, `seed ${seed} after ${chosen.kind}`)
        },
      })
    }
    expect(stepsChecked).toBeGreaterThan(20_000)
  }, 300_000)

  it('holds under bot play too, which reaches states random play rarely does', () => {
    let stepsChecked = 0
    for (let seed = 0; seed < Math.min(HANDS, 8); seed++) {
      playHand({
        seed,
        onStep: ({ after, chosen }) => {
          stepsChecked++
          assertHandSizes(after, `bot seed ${seed} after ${chosen.kind}`)
        },
      })
    }
    expect(stepsChecked).toBeGreaterThan(500)
  }, 300_000)
})

// ---------------------------------------------------------------------------
// INV-2 and INV-4: the win invariants. Bot-driven — see the header.
//
// INV-2: two callers derive a win's score from two different states.
//
//   - moves.ts's gate, PROSPECTIVELY, from the state before the win, via
//     buildProspectiveScoreHandParams (actionLog.length);
//   - the score screen, POST-HOC, from the finished state, via
//     packages/ui/src/game/deriveScoreContext.ts's deriveScoreHandParams
//     (actionLog.length - 1, to skip the 'win' entry finalizeWin appended).
//
// derive-context.ts's docstring stakes a claim on these being one
// derivation with one argument different: "this single function serves both
// the prospective (M5) and post-hoc (UI score screen) callers — see
// fromIndexExclusive below for the one place the two cases differ." Nothing
// tested that claim against real play.
//
// It matters because the gate decides whether a win is ALLOWED and the
// screen decides what the player is TOLD. If they drift, a player wins and
// the score screen shows 7 points, or a legal win is refused. postHocScore
// below is deliberately a local mirror of the UI function (engine cannot
// import ui); if that file's derivation changes, this mirror must change
// with it.
//
// INV-4: the 8-point minimum. The MCR half is property.test.ts's deferred
// "total score >= 8", asserted on the number the player is actually shown
// rather than on the guard's own opinion of itself. The practice half is
// the one that can regress quietly: practice mode is meant to be four
// groups and a pair with NO minimum, reusing the same engine. If the
// minimum leaked into practice mode, every existing practice test would
// still pass — the mode would just silently become MCR. So it asserts that
// practice really does produce wins BELOW 8, not merely that it produces
// wins.
// ---------------------------------------------------------------------------
function postHocScoreParams(final: GameState) {
  const result = final.result!
  const winnerSeat = result.winnerSeats![0]!
  const winner = final.players[winnerSeat]
  const winMethod = result.winMethod!
  const winningTile = result.winningTile!
  const concealedTiles =
    winMethod === 'selfDraw' ? winner.hand.concealedTiles : [...winner.hand.concealedTiles, winningTile]
  return {
    concealedTiles,
    melds: winner.hand.melds,
    ...deriveWinLegalityContext(final, winnerSeat, winMethod, winningTile, final.actionLog.length - 1),
  }
}

function comparableScore(score: ScoreResult) {
  return {
    basicPoints: score.basicPoints,
    fans: score.fanMatches.map((match) => `${match.fanId}:${match.count}`).sort(),
  }
}

interface WinRecord {
  seed: number
  winMethod: 'selfDraw' | 'discard' | 'robKong'
  gateScore: ScoreResult
  screenScore: ScoreResult
  decomposable: boolean
}

function collectWins(rulesMode: 'mcr' | 'practice', hands: number): WinRecord[] {
  const records: WinRecord[] = []
  for (let seed = 0; seed < hands; seed++) {
    // A holder, not a bare `let`: assigning inside the onStep closure and
    // reading after would leave TS narrowing the variable to `null`.
    const gate: { score: ScoreResult | null } = { score: null }

    const final = playHand({
      seed,
      rulesMode,
      onStep: ({ seat, chosen, before }) => {
        if (chosen.kind !== 'win' && chosen.kind !== 'selfDrawWin') return
        // Reconstruct exactly what canDeclareWin saw: the pre-win state,
        // the same seat, the same method, the same tile.
        const winMethod =
          chosen.kind === 'selfDrawWin'
            ? 'selfDraw'
            : before.phase === 'awaitingRobKongClaims'
              ? 'robKong'
              : 'discard'
        const winningTile = chosen.kind === 'selfDrawWin' ? before.lastDrawnTile! : before.pendingClaim!.tile
        gate.score = scoreHand(buildProspectiveScoreHandParams(before, seat, winMethod, winningTile))
      },
    })

    if (final.result?.outcome !== 'win') continue
    const gateScore = gate.score
    if (!gateScore) throw new Error(`seed ${seed}: hand ended in a win but no win move was observed`)

    const winnerSeat = final.result.winnerSeats![0]!
    const hand = final.players[winnerSeat].hand
    const concealed =
      final.result.winMethod === 'selfDraw'
        ? hand.concealedTiles
        : [...hand.concealedTiles, final.result.winningTile!]

    records.push({
      seed,
      winMethod: final.result.winMethod!,
      gateScore,
      screenScore: scoreHand(postHocScoreParams(final)),
      decomposable: decomposeHand(concealed, hand.melds).length > 0,
    })
  }
  return records
}

describe('INV-2 / INV-4: win scoring, gate agreement, and the 8-point minimum (MCR)', () => {
  let wins: WinRecord[]

  beforeAll(() => {
    wins = collectWins('mcr', HANDS)
    // eslint-disable-next-line no-console
    console.log(
      `[INV-2/4 mcr] hands=${HANDS} wins=${wins.length} selfDraw=${wins.filter((w) => w.winMethod === 'selfDraw').length} discard=${wins.filter((w) => w.winMethod === 'discard').length} robKong=${wins.filter((w) => w.winMethod === 'robKong').length}`,
    )
  }, 900_000)

  // The coverage guard the first draft of this file was missing. Without
  // it, a change that silently removed every self-draw win would leave all
  // the assertions below trivially satisfied by the discard wins that
  // remained — which is exactly what happened when it was tried.
  it('the sample actually contains wins of more than one method', () => {
    expect(wins.length, 'no wins at all — the bot driver is not reaching wins').toBeGreaterThan(3)
    expect(
      wins.filter((w) => w.winMethod === 'selfDraw').length,
      'no self-draw wins in the sample — every assertion about self-draw scoring below is vacuous',
    ).toBeGreaterThan(0)
    expect(
      wins.filter((w) => w.winMethod === 'discard').length,
      'no discard wins in the sample',
    ).toBeGreaterThan(0)
  })

  it('INV-2: the prospective score the win was gated on equals the post-hoc score the screen shows', () => {
    for (const win of wins) {
      expect(
        comparableScore(win.screenScore),
        `seed ${win.seed} (${win.winMethod}): the win was gated on one score but the score screen would show another`,
      ).toEqual(comparableScore(win.gateScore))
    }
  })

  it('INV-4: every MCR win the engine accepts scores at least 8', () => {
    for (const win of wins) {
      expect(
        win.screenScore.basicPoints,
        `seed ${win.seed}: MCR accepted a win worth ${win.screenScore.basicPoints}, below the ${MINIMUM_POINTS_TO_WIN}-point minimum`,
      ).toBeGreaterThanOrEqual(MINIMUM_POINTS_TO_WIN)
    }
  })
})

describe('INV-4: practice mode drops the 8-point minimum but keeps the shape', () => {
  let wins: WinRecord[]

  beforeAll(() => {
    wins = collectWins('practice', HANDS)
    // eslint-disable-next-line no-console
    console.log(
      `[INV-4 practice] hands=${HANDS} wins=${wins.length} belowMinimum=${wins.filter((w) => w.screenScore.basicPoints < MINIMUM_POINTS_TO_WIN).length}`,
    )
  }, 900_000)

  it('every practice win is four groups and a pair', () => {
    expect(wins.length, 'no practice wins at all').toBeGreaterThan(3)
    for (const win of wins) {
      // Practice mode's structural bar is decomposeHand, deliberately NOT
      // isWinningHand — the special shapes are an MCR concept, per moves.ts's
      // hasWinningStructure.
      expect(
        win.decomposable,
        `seed ${win.seed}: practice mode accepted a win that is not four groups and a pair`,
      ).toBe(true)
    }
  })

  it('practice mode accepts wins worth less than 8 points', () => {
    expect(
      wins.filter((w) => w.screenScore.basicPoints < MINIMUM_POINTS_TO_WIN).length,
      'practice mode produced no wins below 8 points — the MCR minimum may have leaked into it',
    ).toBeGreaterThan(0)
  })

  it('INV-2 holds in practice mode too', () => {
    for (const win of wins) {
      expect(
        comparableScore(win.screenScore),
        `seed ${win.seed} (practice, ${win.winMethod}): gate and score screen disagree`,
      ).toEqual(comparableScore(win.gateScore))
    }
  })
})

// ---------------------------------------------------------------------------
// INV-5: calculateShanten and isWinningHand agree about tenpai.
//
// Two independent algorithms cross-checked against each other. shanten.ts
// is a block-cost search over tile counts; win-detection.ts is a
// backtracking decomposition. They should agree on exactly one thing:
//
//     shanten === 0  <=>  some tile type completes the hand
//
// This is the honest version of property.test.ts's third deferred item
// ("displayed waits match a structurally valid completion"). Asserting that
// computeWaits' output is structurally valid would be near-vacuous —
// computeWaits is BUILT by calling isWinningHand over all 34 types, so that
// would check a loop against itself. What is not vacuous is whether the
// shanten gate computeWaits sits behind (it returns [] unless shanten is 0)
// agrees with what actually completes. A disagreement means the waits panel
// goes blind on a genuinely ready hand, or offers waits for one that isn't.
//
// One known asymmetry is counted rather than failed: isWinningHand accepts
// the knitted shapes (§3.7.2.2 shape (4)) and calculateShanten models only
// standard / seven pairs / thirteen orphans, so a hand tenpai ONLY on a
// knitted completion reads as shanten > 0. That is a real blind spot in the
// waits panel, not a false alarm; it is printed so it can't grow unnoticed.
// ---------------------------------------------------------------------------
function firstInstanceOfType(typeId: TileTypeId): TileInstanceId {
  for (let i = 0; i < TILE_TYPE_BY_ID.length; i++) {
    if (typeIdOfInstance(i) === typeId) return i
  }
  throw new Error(`No instance for ${typeId}`)
}

const PROBE_TILE_BY_TYPE = new Map<TileTypeId, TileInstanceId>(
  ORDERED_STANDARD_TYPE_IDS.map((typeId) => [typeId, firstInstanceOfType(typeId)]),
)

describe('INV-5: shanten and win-detection agree about tenpai', () => {
  it('shanten 0 iff some tile completes the hand, across real play', () => {
    let handsChecked = 0
    let tenpaiSeen = 0
    let knittedOnlyBlindSpots = 0

    for (let seed = 0; seed < 40; seed++) {
      const agentRng = mulberry32(seed * 5 + 37)
      playHand({
        seed,
        agentRng,
        onStep: ({ after }) => {
          if (after.phase === 'handEnded') return
          for (let seat = 0 as Seat; seat < 4; seat++) {
            const hand = after.players[seat].hand
            // Only 13-tile (post-discard) hands: a 14-tile hand mid-turn is
            // a different question (shanten can be -1, already complete).
            if (handTileCount(hand) !== expectedHandTileCount(hand, false)) continue

            const { shanten } = calculateShanten(hand.concealedTiles, hand.melds)
            const completing = ORDERED_STANDARD_TYPE_IDS.filter((typeId) =>
              isWinningHand([...hand.concealedTiles, PROBE_TILE_BY_TYPE.get(typeId)!], hand.melds),
            )
            handsChecked++

            if (shanten === 0) {
              tenpaiSeen++
              expect(
                completing.length,
                `seed ${seed}: seat ${seat} reads as tenpai (shanten 0) but no tile completes the hand`,
              ).toBeGreaterThan(0)
            } else if (completing.length > 0) {
              // calculateShanten models exactly three families: standard,
              // seven pairs, thirteen orphans. A completion in any of those
              // is a genuine disagreement. A completion in NONE of them can
              // only be a knitted shape, which shanten does not model.
              const allOutsideShantensModel = completing.every((typeId) => {
                const probed = [...hand.concealedTiles, PROBE_TILE_BY_TYPE.get(typeId)!]
                return (
                  decomposeHand(probed, hand.melds).length === 0 &&
                  !isSevenPairs(probed, hand.melds) &&
                  !isThirteenOrphans(probed, hand.melds)
                )
              })
              if (allOutsideShantensModel) {
                knittedOnlyBlindSpots++
              } else {
                expect.fail(
                  `seed ${seed}: seat ${seat} reads as shanten ${shanten} but ${completing.join(',')} completes the hand`,
                )
              }
            }
          }
        },
      })
    }

    // eslint-disable-next-line no-console
    console.log(`[INV-5] hands=${handsChecked} tenpai=${tenpaiSeen} knittedOnlyBlindSpots=${knittedOnlyBlindSpots}`)
    expect(handsChecked).toBeGreaterThan(1_000)
    expect(tenpaiSeen, 'no tenpai hands in the sample — the tenpai half of this invariant is vacuous').toBeGreaterThan(0)
  }, 300_000)
})

// ---------------------------------------------------------------------------
// KNOWN THIN SPOT, recorded rather than hidden.
//
// Neither driver exercises the kong paths meaningfully. Measured over the
// seeds above: uniform-random play produced 2 concealed kongs and 23 added
// kongs across 200 hands, and the bot policy takes NO kongs at all
// (chooseMove never returns concealedKong/addedKong/kong). INV-1's branch
// covers the kong MOVES, because it applies every offered move rather than
// only the one taken. What it does not cover is kong WINS: no hand in
// either sample is won on a kong replacement tile, and no rob-the-kong win
// occurs at all (robKong=0 in the printout above).
//
// That leaves one specific hole, verified by injection rather than assumed:
// making deriveWinLegalityContext ignore its logLengthForKongCheck argument
// — the single documented difference between the prospective and post-hoc
// callers, and the exact thing INV-2 exists to protect — leaves this whole
// file GREEN. Fan 46 (Out with Replacement Tile) is simply never reached.
// So INV-2 currently guards the two win methods that occur, and does not
// yet guard the one the docstring is actually about.
//
// The fix is not more random seeds (the rate is ~1%) and not a bigger bot
// sample (the bots never kong at all); it is targeted scenarios via
// scenario.ts / scenarios/library.ts, which can construct a kong-replacement
// win and a rob-the-kong win directly and feed them through the same
// gate-vs-screen comparison collectWins already does. Left as separate work
// rather than smuggled in here.
// ---------------------------------------------------------------------------

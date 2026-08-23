// decisions.md #42/#43. Re-run after #43 corrected routeLeanFeature to skip
// LOCKED candidates (isCurrentRouteCandidate, hints.ts) — the first version
// of this harness measured the OLD, buggy `credibleSelected[0]` raw
// definition, which is no longer what the shipped code does. This version
// measures three things the owner asked for on the corrected code:
//
//   1. (item 4, re-measured) how often the route-lean bullet fires, and its
//      overall bullet-count distribution, bucketed by pre-discard shanten —
//      same shape as the original item-4 table, now against the real
//      isCurrentRouteCandidate definition.
//   2. (item 2) when it DOES fire, how often the named fan is worth < 6
//      points — a near-certain cheap fan (No Honors 1pt, Dragon Pung-in-
//      progress 2pts, All Simples 2pts) can still outrank a speculative
//      expensive one by `value = probability * points`, so "grounded and
//      priced" doesn't by itself guarantee the named route can reach 8
//      alone.
//   3. (item 3) whether the tenpai fire-rate drop is explained by
//      `lockedInFans` absorption: at tenpai, `computeHandPlan`'s
//      `lockedInFans` is the real waits-intersection (richer than the
//      melds-only pre-tenpai version), and `selectCompatibleRoute` seeds its
//      exclusion walk from `lockedInFans` before the credibility gate ever
//      runs. This records enough at each decision to classify WHY the
//      bullet didn't fire: no viable candidate at all vs. everything
//      excluded before the gate (the absorption hypothesis) vs. excluded BY
//      the gate vs. only a locked candidate survived.
//
// Fresh self-play (not a replay of report.ts's summary-only dataset) for the
// same reason as before: computeBestMoveHint needs real Hand/tile-instance
// state.
//
// Run (from repo root):
//   npm run selfplay:best-move-bullets --workspace=@mahjong-mcr/validation -- <count> <seedStart>
import { appendFileSync, mkdirSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  applyMove,
  BOT_PRESETS,
  chooseMove,
  computeBestMoveHint,
  computeHandPlan,
  computeRouteToPoints,
  isCurrentRouteCandidate,
  startHand,
  type GameState,
  type Hand,
  type Seat,
} from '@mahjong-mcr/engine'

const OUT_DIR = fileURLToPath(new URL('../../selfplay-samples/', import.meta.url))
mkdirSync(OUT_DIR, { recursive: true })
const OUT_FILE = OUT_DIR + 'best-move-bullets.jsonl'

const HUMAN_SEAT: Seat = 0

interface BulletSample {
  seed: number
  turnIndex: number
  shanten: number
  featureCount: number
  hasRouteLeanBullet: boolean
  routeLeanFanId: number | null
  routeLeanPoints: number | null
  // Diagnostic breakdown for item 3 — classifying WHY the bullet did or
  // didn't fire, not just whether it did.
  rawViableCount: number // candidates.length with completionProbability > 0
  selectedCount: number // result.selected.length (compatibility-filtered, NOT credibility-gated)
  credibleSelectedCount: number // result.credibleSelected.length (both filters)
  credibleSelectedNonLockedCount: number // credibleSelected members with status !== 'locked'
  lockedInFansCount: number
}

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

function recordSample(seed: number, turnIndex: number, hand: Hand, prevailingWind: GameState['prevailingWind'], seatWind: GameState['players'][number]['seatWind']): BulletSample | null {
  const context = { prevailingWind, seatWind }
  const plan = computeHandPlan(hand, context)
  const rtp = computeRouteToPoints(hand, context)
  const hint = computeBestMoveHint(hand, context)
  if (!hint) return null

  const currentRoute = rtp.credibleSelected.find((c) => isCurrentRouteCandidate(c, rtp))

  return {
    seed,
    turnIndex,
    shanten: plan.shanten.shanten,
    featureCount: hint.features.length,
    hasRouteLeanBullet: currentRoute !== undefined,
    routeLeanFanId: currentRoute?.fanId ?? null,
    routeLeanPoints: currentRoute?.points ?? null,
    rawViableCount: rtp.candidates.filter((c) => c.completionProbability > 0).length,
    selectedCount: rtp.selected.length,
    credibleSelectedCount: rtp.credibleSelected.length,
    credibleSelectedNonLockedCount: rtp.credibleSelected.filter((c) => c.status !== 'locked').length,
    lockedInFansCount: plan.lockedInFans.length,
  }
}

function playOneHand(seed: number): BulletSample[] {
  let state = startHand({ seed, handNumber: 1, prevailingWind: 'east', dealerSeat: 0 })
  const samples: BulletSample[] = []
  let turnIndex = 0
  const first = recordSample(seed, turnIndex, state.players[HUMAN_SEAT].hand, state.prevailingWind, state.players[HUMAN_SEAT].seatWind)
  if (first) samples.push(first)

  let actions = 0
  const cap = 2000
  while (state.phase !== 'handEnded') {
    if (actions++ > cap) break
    const seat = pendingSeatsNeedingDecision(state)[0]
    if (seat === undefined) break
    const move = chooseMove(state, seat, BOT_PRESETS.balanced)
    const wasHumanDiscard = seat === HUMAN_SEAT && state.phase === 'awaitingDiscard'
    state = applyMove(state, seat, move)
    if (wasHumanDiscard) {
      turnIndex++
      const sample = recordSample(seed, turnIndex, state.players[HUMAN_SEAT].hand, state.prevailingWind, state.players[HUMAN_SEAT].seatWind)
      if (sample) samples.push(sample)
    }
  }

  return samples
}

function main(): void {
  const args = process.argv.slice(2)
  const count = Number(args[0] ?? 50)
  const seedStart = Number(args[1] ?? 0)
  const fresh = args[2] === '--fresh'
  if (fresh) rmSync(OUT_FILE, { force: true })

  const t0 = process.hrtime.bigint()
  let handsPlayed = 0
  let handsErrored = 0
  const lines: string[] = []

  for (let seed = seedStart; seed < seedStart + count; seed++) {
    try {
      for (const s of playOneHand(seed)) lines.push(JSON.stringify(s))
      handsPlayed++
    } catch (e) {
      handsErrored++
      // eslint-disable-next-line no-console
      console.log(`seed ${seed} errored: ${(e as Error).message}`)
    }
  }

  appendFileSync(OUT_FILE, lines.join('\n') + '\n')

  const t1 = process.hrtime.bigint()
  // eslint-disable-next-line no-console
  console.log(
    `chunk seeds=[${seedStart},${seedStart + count}) handsPlayed=${handsPlayed} handsErrored=${handsErrored} ` +
      `samples=${lines.length} elapsedMs=${(Number(t1 - t0) / 1e6).toFixed(0)}`,
  )
}

main()

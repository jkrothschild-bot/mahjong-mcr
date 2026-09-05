// Investigates a specific concern about estimateSimplesAndHonors (fan-targets.ts,
// fans 68 All Simples / 76 No Honors): its own passesCredibilityGate check
// (hints.ts, SIMPLES_HONORS_CREDIBLE_TILES_NEEDED_MAX = 1) reads
// candidate.tilesNeeded.length -- but tilesNeeded is deduped by TYPE, not
// counted by physical tile. A concealed pung of a single offending honor
// (e.g. three West Winds) dedupes to ONE type, so it can pass the {1,1,1}
// gate exactly as easily as a hand with a single, genuinely-isolated
// offending tile -- even though a pung represents 3 physical tiles standing
// in the way, not 1. This script measures, across real self-played hands,
// how often that actually happens: gate-passing candidates whose REAL
// (non-deduped) offending physical-tile count is >1.
//
// Does NOT change any engine code -- pure observation, reusing the real
// exported estimateSimplesAndHonors and computeRouteToPoints so this can't
// drift from production behavior.
//
// Run (from repo root):
//   npm run selfplay:simples-honors-gate --workspace=@mahjong-mcr/validation -- <count> <seedStart>
import {
  applyMove,
  BOT_PRESETS,
  chooseMove,
  estimateSimplesAndHonors,
  isHonorTypeId,
  isTerminalTypeId,
  startHand,
  typeIdOfInstance,
  type FanTargetEstimate,
  type GameState,
  type Hand,
  type Seat,
} from '@mahjong-mcr/engine'

const HUMAN_SEAT: Seat = 0
// Mirrors hints.ts's own SIMPLES_HONORS_CREDIBLE_TILES_NEEDED_MAX exactly
// (that constant is private, not exported) -- recorded here as the same
// fixed, documented value decisions.md #37/#39 already cite, not re-derived.
const SIMPLES_HONORS_CREDIBLE_TILES_NEEDED_MAX = 1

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

// Real, non-deduped count of concealed physical tiles that offend this
// candidate's fan -- the number passesCredibilityGate SHOULD arguably be
// checking, vs. the deduped tilesNeeded.length it actually checks.
function rawOffendingCount(hand: Hand, fanId: 68 | 76): number {
  const predicate = fanId === 76 ? isHonorTypeId : (id: string) => isHonorTypeId(id) || isTerminalTypeId(id)
  return hand.concealedTiles.filter((t) => predicate(typeIdOfInstance(t))).length
}

interface Observation {
  fanId: 68 | 76
  dedupedCount: number // candidate.tilesNeeded.length -- what the gate actually checks
  rawCount: number // real physical offending tile count -- what a pung/pair inflates past the dedup
  passesGate: boolean
}

function analyzeHand(hand: Hand): Observation[] {
  const candidates = estimateSimplesAndHonors(hand).filter((c): c is FanTargetEstimate => c.status === 'inProgress')
  return candidates.map((c) => {
    const fanId = c.fanId as 68 | 76
    const dedupedCount = c.tilesNeeded.tiles.length
    return {
      fanId,
      dedupedCount,
      rawCount: rawOffendingCount(hand, fanId),
      passesGate: dedupedCount <= SIMPLES_HONORS_CREDIBLE_TILES_NEEDED_MAX,
    }
  })
}

function playOneHand(seed: number): Observation[] {
  let state = startHand({ seed, handNumber: 1, prevailingWind: 'east', dealerSeat: 0 })
  const observations: Observation[] = []

  let actions = 0
  const cap = 2000
  while (state.phase !== 'handEnded') {
    if (actions++ > cap) break
    const seat = pendingSeatsNeedingDecision(state)[0]
    if (seat === undefined) break

    if (seat === HUMAN_SEAT && state.phase === 'awaitingDiscard') {
      observations.push(...analyzeHand(state.players[HUMAN_SEAT].hand))
    }

    const move = chooseMove(state, seat, BOT_PRESETS.balanced)
    state = applyMove(state, seat, move)
  }

  return observations
}

function main(): void {
  const args = process.argv.slice(2)
  const count = Number(args[0] ?? 200)
  const seedStart = Number(args[1] ?? 5000)

  const t0 = process.hrtime.bigint()
  const all: Observation[] = []
  let handsPlayed = 0
  let handsErrored = 0

  for (let seed = seedStart; seed < seedStart + count; seed++) {
    try {
      all.push(...playOneHand(seed))
      handsPlayed++
    } catch (e) {
      handsErrored++
      // eslint-disable-next-line no-console
      console.log(`seed ${seed} errored: ${(e as Error).message}`)
    }
  }

  const t1 = process.hrtime.bigint()
  // eslint-disable-next-line no-console
  console.log(`hands=${handsPlayed} errored=${handsErrored} elapsedMs=${(Number(t1 - t0) / 1e6).toFixed(0)}`)
  // eslint-disable-next-line no-console
  console.log(`total inProgress fan 68/76 candidate-observations: ${all.length}`)
  // eslint-disable-next-line no-console
  console.log(
    "\nNON-INDEPENDENCE: these observations come from a small number of self-played hands, correlated within " +
      "each hand's own trajectory -- no error bar (same posture as decisions.md #37/#39's own note).",
  )

  for (const fanId of [68, 76] as const) {
    const forFan = all.filter((o) => o.fanId === fanId)
    const passing = forFan.filter((o) => o.passesGate)
    const passingMultiTile = passing.filter((o) => o.rawCount > 1)
    // eslint-disable-next-line no-console
    console.log(`\n=== fan ${fanId} ===`)
    // eslint-disable-next-line no-console
    console.log(`inProgress candidates: ${forFan.length}`)
    // eslint-disable-next-line no-console
    console.log(`pass the {1,1,1} gate (dedupedCount<=1): ${passing.length}/${forFan.length} (${forFan.length ? ((100 * passing.length) / forFan.length).toFixed(1) : '0.0'}%)`)
    // eslint-disable-next-line no-console
    console.log(
      `of those gate-passers, real offending physical-tile count is >1 (a pung/pair the dedup masked): ${passingMultiTile.length}/${passing.length} (${passing.length ? ((100 * passingMultiTile.length) / passing.length).toFixed(1) : '0.0'}%)`,
    )
    const rawCountDist = new Map<number, number>()
    for (const o of passing) rawCountDist.set(o.rawCount, (rawCountDist.get(o.rawCount) ?? 0) + 1)
    // eslint-disable-next-line no-console
    console.log(
      `gate-passer rawCount distribution: ${[...rawCountDist.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([raw, n]) => `${raw}x${n}`)
        .join(', ')}`,
    )
  }
}

main()

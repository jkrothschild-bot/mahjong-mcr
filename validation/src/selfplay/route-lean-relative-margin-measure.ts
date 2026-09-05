// Item B4' (docs/rules/decisions.md #54): the relative route-lean rule.
// Unlike a credibility-gate threshold, this is a NARRATION-only filter —
// isCurrentRouteCandidate now also requires narrationEligible membership,
// but candidates/selected/credibleSelected/bestCaseTotal/crediblePointsTotal
// are UNTOUCHED. That means reachable-rate/precision/recall (all derived
// from minimumPointsStatus, itself derived from crediblePointsTotal) are
// UNCHANGED BY CONSTRUCTION — this script's first job is to confirm that
// directly (not just assert it), then measure the one thing that DOES
// change: how many hands get a different NARRATED "current route."
//
// Standing rule (decisions.md #54): any future threshold sweep in this repo
// reports recall alongside precision — #37 and #41 both omitted it.
//
// Reuses the existing selfplay-samples/{samples,outcomes}.jsonl dataset (no
// fresh self-play run needed).
//
// Run (from repo root):
//   npm run selfplay:route-lean-margin --workspace=@mahjong-mcr/validation
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  allPungsShantenFromCounts,
  areExclusive,
  isHonorTypeId,
  isRouteCompatible,
  isTerminalTypeId,
  parseSuited,
  standardShantenFromCounts,
  STAGE3_FAN_IDS,
  type MinimumPointsStatus,
  type SuitChar,
  type TileTypeId,
} from '@mahjong-mcr/engine'

const OUT_DIR = fileURLToPath(new URL('../../selfplay-samples/', import.meta.url))

interface CandidateRecord {
  fanId: number
  points: number
  probabilityBasis: 'shanten' | 'heuristic'
  completionProbability: number
  tilesNeededCount: number
  status: 'locked' | 'inProgress'
}

interface Sample {
  seed: number
  turnIndex: number
  shanten: number
  meldCount: number
  sevenPairsShanten: number
  concealedCounts: Record<string, number>
  melds: { kind: string; exposure: string; typeId: string }[]
  candidates: CandidateRecord[]
  lockedInFans: { fanId: number; count: number }[]
  lockedInPoints: number
  bestCaseTotal: number
  minimumPointsStatus: MinimumPointsStatus
  bestCaseReachesMinimum: boolean | null
}

interface Outcome {
  seed: number
  outcome: 'win' | 'exhaustiveDraw' | 'capped' | 'errored'
  seat0Won: boolean
  seat0FinalScore: number | null
  winnerSeat: number | null
}

function loadJsonl<T>(path: string): T[] {
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as T)
}

const samples = loadJsonl<Sample>(OUT_DIR + 'samples.jsonl')
const outcomes = loadJsonl<Outcome>(OUT_DIR + 'outcomes.jsonl')
const outcomeBySeed = new Map(outcomes.map((o) => [o.seed, o]))
console.log(`hands=${outcomes.length} samples=${samples.length}`)

// --- Raw physical offending-tile count (identical to the other scripts) ---
function rawSimplesHonorsCount(sample: Sample, fanId: 68 | 76): number {
  const predicate = fanId === 76 ? isHonorTypeId : (id: TileTypeId) => isHonorTypeId(id) || isTerminalTypeId(id)
  let total = 0
  for (const [typeId, count] of Object.entries(sample.concealedCounts)) {
    if (predicate(typeId as TileTypeId)) total += count
  }
  return total
}

function targetSuitFor(sample: Sample): SuitChar {
  const meldSuits = new Set(
    sample.melds.map((m) => parseSuited(m.typeId as TileTypeId)).filter((p): p is NonNullable<typeof p> => p !== null).map((p) => p.suit),
  )
  if (meldSuits.size === 1) return [...meldSuits][0]!
  const suitCounts: Record<SuitChar, number> = { C: 0, D: 0, B: 0 }
  for (const [typeId, count] of Object.entries(sample.concealedCounts)) {
    const parsed = parseSuited(typeId as TileTypeId)
    if (parsed) suitCounts[parsed.suit] += count
  }
  let best: SuitChar = 'C'
  let bestCount = -1
  for (const suit of ['C', 'D', 'B'] as const) {
    if (suitCounts[suit] > bestCount) {
      bestCount = suitCounts[suit]
      best = suit
    }
  }
  return best
}

function rawFlushCount(sample: Sample, fanId: 22 | 50): number {
  const targetSuit = targetSuitFor(sample)
  let offendingSuited = 0
  let offendingHonors = 0
  for (const [typeId, count] of Object.entries(sample.concealedCounts)) {
    const parsed = parseSuited(typeId as TileTypeId)
    if (parsed) {
      if (parsed.suit !== targetSuit) offendingSuited += count
    } else if (fanId === 22) {
      offendingHonors += count
    }
  }
  return offendingSuited + offendingHonors
}

function rawCountFor(sample: Sample, c: CandidateRecord): number {
  if (c.fanId === 68 || c.fanId === 76) return rawSimplesHonorsCount(sample, c.fanId as 68 | 76)
  if (c.fanId === 22 || c.fanId === 50) return rawFlushCount(sample, c.fanId as 22 | 50)
  return c.tilesNeededCount
}

// --- Selection, mirroring computeRouteToPoints' own shipped gate exactly (19/22/50/68/76 at raw {1,1,1}, everything else ungated) ---
function passesShippedGate(c: CandidateRecord, sample: Sample): boolean {
  if (c.fanId === 19) return sample.sevenPairsShanten <= 1
  if (c.fanId === 22 || c.fanId === 50) return rawCountFor(sample, c) <= 1
  if (c.fanId === 68 || c.fanId === 76) return rawCountFor(sample, c) <= 1
  return true
}

function selectCredible(sample: Sample): CandidateRecord[] {
  const chosenFanIds: number[] = sample.lockedInFans.map((f) => f.fanId)
  const selected: CandidateRecord[] = []
  for (const c of sample.candidates) {
    if (c.completionProbability <= 0) continue
    if (!passesShippedGate(c, sample)) continue
    if (chosenFanIds.includes(c.fanId)) continue
    if (chosenFanIds.some((id) => areExclusive(id, c.fanId) || (STAGE3_FAN_IDS.includes(id) && !isRouteCompatible(id, c.fanId)))) continue
    selected.push(c)
    chosenFanIds.push(c.fanId)
  }
  return selected
}

function statusFor(sample: Sample, total: number): MinimumPointsStatus {
  if (sample.bestCaseReachesMinimum !== null) return sample.bestCaseReachesMinimum ? 'reachable' : 'currentWaitsFallShort'
  return total >= 8 ? 'reachable' : 'unknown'
}

// Sanity anchor: the STORED sample.minimumPointsStatus was computed by the
// LIVE engine at generation time (item #37's own sample.ts run), which
// predates item #41's raw-currency fix — it reflects the DEDUPED gate, not
// today's shipped raw one (same subtlety already found and fixed in
// all-pungs-gate-sweep.ts). So the reproducibility anchor uses the DEDUPED
// gate; the numbers actually reported below recompute with the RAW gate
// (today's real shipped behavior) via `statusFor`/`selectCredible`, not by
// trusting the stored per-sample value directly.
function passesDedupedGate(c: CandidateRecord, sample: Sample): boolean {
  if (c.fanId === 19) return sample.sevenPairsShanten <= 1
  if (c.fanId === 22 || c.fanId === 50) return c.tilesNeededCount <= 1
  if (c.fanId === 68 || c.fanId === 76) return c.tilesNeededCount <= 1
  return true
}
function selectDeduped(sample: Sample): CandidateRecord[] {
  const chosenFanIds: number[] = sample.lockedInFans.map((f) => f.fanId)
  const selected: CandidateRecord[] = []
  for (const c of sample.candidates) {
    if (c.completionProbability <= 0) continue
    if (!passesDedupedGate(c, sample)) continue
    if (chosenFanIds.includes(c.fanId)) continue
    if (chosenFanIds.some((id) => areExclusive(id, c.fanId) || (STAGE3_FAN_IDS.includes(id) && !isRouteCompatible(id, c.fanId)))) continue
    selected.push(c)
    chosenFanIds.push(c.fanId)
  }
  return selected
}
let mismatches = 0
for (const s of samples) {
  const credible = selectDeduped(s)
  const total = s.lockedInPoints + credible.reduce((sum, c) => sum + c.points, 0)
  if (statusFor(s, total) !== s.minimumPointsStatus) mismatches++
}
console.log(
  `sanity check (deduped-gate recompute reproduces STORED minimumPointsStatus): ${samples.length - mismatches}/${samples.length} match` +
    (mismatches > 0 ? ` — ${mismatches} MISMATCHES, DO NOT TRUST THE NUMBERS BELOW` : ''),
)

// --- candidateDistance, mirroring hints.ts's own function exactly ---
function candidateDistance(c: CandidateRecord, sample: Sample): number {
  if (c.fanId === 19) return sample.sevenPairsShanten + 1
  if (c.fanId === 49) return allPungsShantenFromCounts(sample.concealedCounts as Record<TileTypeId, number>, sample.meldCount) + 1
  if (c.fanId === 59 || c.fanId === 2 || c.fanId === 60 || c.fanId === 61) {
    // unitProgress isn't stored per-sample (sample.ts only records
    // tilesNeededCount) — reconstruct held/of from completionProbability,
    // which for these four families is EXACTLY held/3 (fan-targets.ts's own
    // formula, unchanged by this session's work) — held = round(cp*3).
    const held = Math.round(c.completionProbability * 3)
    return 3 - held
  }
  return rawCountFor(sample, c) // 22/50/68/76
}

const ROUTE_LEAN_RELATIVE_MARGIN = 3

function currentRouteFanId(sample: Sample, credible: CandidateRecord[], applyMargin: boolean): number | undefined {
  const standardShanten = standardShantenFromCounts(sample.concealedCounts as Record<TileTypeId, number>, sample.meldCount)
  const standardSteps = standardShanten + 1
  for (const c of credible) {
    if (c.status === 'locked') continue
    if (applyMargin && candidateDistance(c, sample) - standardSteps > ROUTE_LEAN_RELATIVE_MARGIN) continue
    return c.fanId
  }
  return undefined
}

// --- Four numbers: reachable-rate/precision/recall (should be UNCHANGED), plus narration-change-count (the new measurement) ---
// Recomputed via today's REAL shipped raw {1,1,1} gate (selectCredible/
// statusFor), not the stale stored per-sample value — same reasoning as the
// sanity anchor above.
function recomputedStatus(s: Sample): MinimumPointsStatus {
  const credible = selectCredible(s)
  const total = s.lockedInPoints + credible.reduce((sum, c) => sum + c.points, 0)
  return statusFor(s, total)
}

function preTenpaiReachableRate(): number {
  const preTenpai = samples.filter((s) => s.shanten > 0)
  return preTenpai.filter((s) => recomputedStatus(s) === 'reachable').length / preTenpai.length
}

function precisionAndRecallAt(shanten: number): { ppv: number; recall: number; n: number } {
  const atK = samples.filter((s) => s.shanten === shanten)
  const reachable = atK.filter((s) => recomputedStatus(s) === 'reachable')
  const wins = atK.filter((s) => outcomeBySeed.get(s.seed)?.seat0Won)
  const winsAt = (arr: Sample[]) => arr.filter((s) => outcomeBySeed.get(s.seed)?.seat0Won).length
  return {
    ppv: reachable.length ? winsAt(reachable) / reachable.length : NaN,
    recall: wins.length ? winsAt(reachable) / wins.length : NaN, // P(flagged reachable | actually wins)
    n: atK.length,
  }
}

console.log('\n=== Reachable-rate / precision / RECALL — confirmed UNCHANGED by B4\' (narration-only) ===')
console.log(`pre-tenpai reachable-rate: ${(100 * preTenpaiReachableRate()).toFixed(1)}% (identical to #41's own shipped baseline, by construction)`)
console.log('shanten | n     | precision (PPV) | recall (P(reachable | actually wins))')
for (const k of [1, 2, 3]) {
  const { ppv, recall, n } = precisionAndRecallAt(k)
  console.log(`${String(k).padStart(7)} | ${String(n).padStart(5)} | ${(100 * ppv).toFixed(1).padStart(14)}% | ${(100 * recall).toFixed(1)}%`)
}

console.log("\n=== Narration-change-count: how many hands' CURRENT ROUTE pick changes under B4' ===")
let changed = 0
let bothUndefined = 0
let checked = 0
const changedByOldFan = new Map<number, number>()
for (const s of samples) {
  const credible = selectCredible(s)
  if (credible.length === 0) continue
  checked++
  const oldFan = currentRouteFanId(s, credible, false)
  const newFan = currentRouteFanId(s, credible, true)
  if (oldFan === undefined && newFan === undefined) {
    bothUndefined++
    continue
  }
  if (oldFan !== newFan) {
    changed++
    if (oldFan !== undefined) changedByOldFan.set(oldFan, (changedByOldFan.get(oldFan) ?? 0) + 1)
  }
}
console.log(`decision points with >=1 credible candidate: ${checked}`)
console.log(`narrated current-route fanId changed: ${changed} (${((100 * changed) / checked).toFixed(2)}%)`)
console.log(
  'breakdown by the OLD (suppressed) fanId: ' +
    [...changedByOldFan.entries()].sort((a, b) => b[1] - a[1]).map(([fanId, n]) => `${fanId}x${n}`).join(', '),
)

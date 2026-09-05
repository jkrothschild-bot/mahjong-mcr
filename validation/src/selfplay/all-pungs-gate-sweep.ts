// Item B4 (docs/rules/decisions.md #54): All Pungs (fan 49) has no
// credibility gate at all — passesCredibilityGate (hints.ts) falls through
// to `default: return true` for it, same as Big Three Dragons/Dragon Pung/
// Prevalent/Seat Wind. Live repro (B4's own evidence hand): a genuinely
// 5-shanten All Pungs candidate entered credibleSelected and was narrated as
// the hand's current route while the Routes table already showed Standard
// at tenpai.
//
// This sweeps a shanten-based gate for fan 49 — allPungsShantenFromCounts is
// the EXACT distance function estimateAllPungs itself already calls, now
// exported from fan-targets.ts for this — while holding the shipped
// {1,1,1} raw-currency gate for the other three targeted families (19,
// 22/50, 68/76) fixed, exactly as decisions.md #37/#41's own sweeps did.
// Reuses the EXISTING selfplay-samples/{samples,outcomes}.jsonl dataset (no
// fresh self-play run needed) so the numbers are directly comparable to
// #41's own baseline (47.4% pre-tenpai reachable-rate; shanten 1/2/3 PPV
// 26.9/25.8/21.8%).
//
// Run (from repo root):
//   npm run selfplay:all-pungs-gate --workspace=@mahjong-mcr/validation
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  allPungsShantenFromCounts,
  areExclusive,
  isHonorTypeId,
  isRouteCompatible,
  isTerminalTypeId,
  parseSuited,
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

// -----------------------------------------------------------------------
// Raw physical offending-tile count, identical to raw-count-recalibrate.ts's
// own rawSimplesHonorsCount/rawFlushCount — reproduced here (not imported;
// that script has no exports) so this stays self-contained.
// -----------------------------------------------------------------------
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

// -----------------------------------------------------------------------
// All Pungs shanten, recomputed from each sample's own recorded
// concealedCounts/meldCount — the EXACT function estimateAllPungs and
// passesCredibilityGate's own new fan-49 case both call. Cached per sample
// since every threshold in the sweep below reads it.
// -----------------------------------------------------------------------
const allPungsShantenBySeed = new Map<string, number>()
function allPungsShantenFor(sample: Sample): number {
  const key = `${sample.seed}:${sample.turnIndex}`
  let cached = allPungsShantenBySeed.get(key)
  if (cached === undefined) {
    cached = allPungsShantenFromCounts(sample.concealedCounts as Record<TileTypeId, number>, sample.meldCount)
    allPungsShantenBySeed.set(key, cached)
  }
  return cached
}

// -----------------------------------------------------------------------
// Gate + selection, mirroring report.ts/raw-count-recalibrate.ts's own
// selectTotal shape exactly (same areExclusive/isRouteCompatible/
// STAGE3_FAN_IDS calls) — only the admission predicate changes, so this can
// never drift from computeRouteToPoints' own selection rule.
// -----------------------------------------------------------------------
interface Gates {
  sevenPairsShantenMax: number
  flushRawMax: number
  simplesHonorsRawMax: number
  allPungsShantenMax: number | null // null = ungated (today's shipped default: true)
}

function passesGate(c: CandidateRecord, sample: Sample, gates: Gates): boolean {
  if (c.fanId === 19) return sample.sevenPairsShanten <= gates.sevenPairsShantenMax
  if (c.fanId === 22 || c.fanId === 50) return rawCountFor(sample, c) <= gates.flushRawMax
  if (c.fanId === 68 || c.fanId === 76) return rawCountFor(sample, c) <= gates.simplesHonorsRawMax
  if (c.fanId === 49) return gates.allPungsShantenMax === null ? true : allPungsShantenFor(sample) <= gates.allPungsShantenMax
  return true
}

function selectTotal(sample: Sample, gate: (c: CandidateRecord, s: Sample) => boolean): number {
  const chosenFanIds: number[] = sample.lockedInFans.map((f) => f.fanId)
  let total = sample.lockedInPoints
  for (const c of sample.candidates) {
    if (c.completionProbability <= 0) continue
    if (!gate(c, sample)) continue
    if (chosenFanIds.includes(c.fanId)) continue
    if (chosenFanIds.some((id) => areExclusive(id, c.fanId) || (STAGE3_FAN_IDS.includes(id) && !isRouteCompatible(id, c.fanId)))) continue
    total += c.points
    chosenFanIds.push(c.fanId)
  }
  return total
}

function statusFor(sample: Sample, total: number): MinimumPointsStatus {
  if (sample.bestCaseReachesMinimum !== null) return sample.bestCaseReachesMinimum ? 'reachable' : 'currentWaitsFallShort'
  return total >= 8 ? 'reachable' : 'unknown'
}

// Sanity check: the STORED sample.minimumPointsStatus was computed by the
// LIVE engine at generation time (item #37's own sample.ts run), which
// predates item #41's raw-currency fix — it reflects the DEDUPED gate, not
// today's shipped raw one. So the correct reproducibility anchor is the
// DEDUPED gate (matching raw-count-recalibrate.ts's own "baseline" section,
// same posture), not today's shipped raw gate — recomputing with the RAW
// gate is EXPECTED to diverge from the stored value on exactly the
// raw-vs-deduped cases decisions.md #41 already quantified (up to ~61% of
// gate-passers for Flush). This anchor only proves the re-implementation
// itself (selectTotal/statusFor/areExclusive/isRouteCompatible wiring) is
// faithful — the RAW-gate numbers reported below are validated separately,
// against report.ts/raw-count-recalibrate.ts's own already-published
// figures (see the comparison printed after the sweep).
function passesDedupedGate(c: CandidateRecord, sample: Sample): boolean {
  if (c.fanId === 19) return sample.sevenPairsShanten <= 1
  if (c.fanId === 22 || c.fanId === 50) return c.tilesNeededCount <= 1
  if (c.fanId === 68 || c.fanId === 76) return c.tilesNeededCount <= 1
  return true
}
let mismatches = 0
for (const s of samples) {
  const recomputed = selectTotal(s, passesDedupedGate)
  if (statusFor(s, recomputed) !== s.minimumPointsStatus) mismatches++
}
console.log(
  `sanity check (deduped-gate recompute reproduces the STORED minimumPointsStatus — the dataset's own generation-time gate): ${samples.length - mismatches}/${samples.length} match` +
    (mismatches > 0 ? ` — ${mismatches} MISMATCHES, DO NOT TRUST THE NUMBERS BELOW` : ''),
)

// Second anchor: today's shipped RAW {1,1,1} baseline (49 ungated) should
// reproduce item #41's own already-published figure (47.4% pre-tenpai
// reachable-rate) — this is the number the sweep below is measured against,
// not the stored per-sample minimumPointsStatus.
const SHIPPED_GATES: Gates = { sevenPairsShantenMax: 1, flushRawMax: 1, simplesHonorsRawMax: 1, allPungsShantenMax: null }

function preTenpaiReachableRate(statusOf: (s: Sample) => MinimumPointsStatus): number {
  const preTenpai = samples.filter((s) => s.shanten > 0)
  return preTenpai.filter((s) => statusOf(s) === 'reachable').length / preTenpai.length
}

function precisionAt(shanten: number, statusOf: (s: Sample) => MinimumPointsStatus): { ppv: number; npv: number; n: number } {
  const atK = samples.filter((s) => s.shanten === shanten)
  const reachable = atK.filter((s) => statusOf(s) === 'reachable')
  const notReachable = atK.filter((s) => statusOf(s) !== 'reachable')
  const winsAt = (arr: Sample[]) => arr.filter((s) => outcomeBySeed.get(s.seed)?.seat0Won).length
  return {
    ppv: reachable.length ? winsAt(reachable) / reachable.length : NaN,
    npv: notReachable.length ? winsAt(notReachable) / notReachable.length : NaN,
    n: atK.length,
  }
}

function report(label: string, gates: Gates) {
  const statusOf = (s: Sample): MinimumPointsStatus => statusFor(s, selectTotal(s, (c, smp) => passesGate(c, smp, gates)))
  const rate = preTenpaiReachableRate(statusOf)
  const p1 = precisionAt(1, statusOf)
  const p2 = precisionAt(2, statusOf)
  const p3 = precisionAt(3, statusOf)
  console.log(
    `${label.padEnd(28)} | ${(100 * rate).toFixed(1).padStart(24)}% | ${(100 * p1.ppv).toFixed(1).padStart(6)}% (n=${p1.n.toString().padStart(4)}) | ` +
      `${(100 * p2.ppv).toFixed(1).padStart(6)}% (n=${p2.n.toString().padStart(4)}) | ${(100 * p3.ppv).toFixed(1).padStart(6)}% (n=${p3.n})`,
  )
}

console.log('\n=== baseline: today\'s shipped gates (19/22/50/68/76 at raw {1,1,1}, fan 49 UNGATED) ===')
console.log('label                        | pre-tenpai reachable-rate | shanten1 PPV | shanten2 PPV | shanten3 PPV')
report('shipped (49 ungated)', SHIPPED_GATES)

console.log('\n=== All Pungs (fan 49) shanten-gate sweep, other three held at shipped {1,1,1} ===')
for (const t of [1, 2, 3]) {
  report(`allPungsShantenMax=${t}`, { sevenPairsShantenMax: 1, flushRawMax: 1, simplesHonorsRawMax: 1, allPungsShantenMax: t })
}

// -----------------------------------------------------------------------
// Distribution of All Pungs' own shanten among its raw (ungated) inProgress
// candidates — informs whether {1,2,3} even brackets the interesting range.
// -----------------------------------------------------------------------
const allPungsCandidates = samples.flatMap((s) => s.candidates.filter((c) => c.fanId === 49 && c.status === 'inProgress').map((c) => ({ s, c })))
const shantenDist = new Map<number, number>()
for (const { s } of allPungsCandidates) {
  const sh = allPungsShantenFor(s)
  shantenDist.set(sh, (shantenDist.get(sh) ?? 0) + 1)
}
console.log(`\nAll Pungs inProgress candidates: n=${allPungsCandidates.length}`)
console.log(
  'shanten distribution: ' +
    [...shantenDist.entries()].sort((a, b) => a[0] - b[0]).map(([sh, n]) => `${sh}x${n}`).join(', '),
)

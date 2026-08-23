// Part 2 of the 2026-08-22 fan-targets.ts recalibration pass (decisions.md
// #37/#41, and the carry-over instructions that produced this file). Reads
// the SAME selfplay-samples/{samples,outcomes}.jsonl dataset report.ts reads
// (built by sample.ts) and asks a currency question report.ts never asked:
// `passesCredibilityGate`'s admission bar for All Simples/No Honors (68/76)
// and Half/Full Flush (22/50) reads `candidate.tilesNeeded.length` — DEDUPED
// by tile TYPE. A concealed pung of a single offending honor (e.g. three
// West Winds) dedupes to ONE type, so it passes the {1,1,1} gate exactly as
// easily as a hand with one genuinely-isolated offending tile, even though a
// pung represents 3 physical tiles standing in the way. This script:
//
//   1. Measures how often that dedup-vs-raw divergence actually happens, for
//      BOTH family groups (68/76 confirmed by simples-honors-gate-measure.ts
//      already; 22/50 measured here for the first time — "measure 22/50" in
//      the carry-over instructions).
//   2. Re-sweeps the {1,1,1}/{2,2,2}/{3,3,3}-style threshold search #37 ran,
//      but on the RAW-physical-tile-count currency instead of the deduped
//      one, reusing the exact same samples so the two sweeps are directly
//      comparable (same hands, same outcomes, only the currency changes).
//
// Never changes production code — pure offline analysis, reusing only the
// data sample.ts's own recordSample already wrote (concealedCounts, melds,
// candidates) plus the real areExclusive/isRouteCompatible/STAGE3_FAN_IDS
// compatibility functions, same posture as report.ts itself.
//
// Run (from repo root), after selfplay-samples/ has a dataset (npm run
// selfplay:sample --workspace=@mahjong-mcr/validation -- <count> <seedStart>):
//   npm run selfplay:raw-count-recalibrate --workspace=@mahjong-mcr/validation
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { areExclusive, isHonorTypeId, isRouteCompatible, isTerminalTypeId, parseSuited, STAGE3_FAN_IDS, type MinimumPointsStatus, type SuitChar, type TileTypeId } from '@mahjong-mcr/engine'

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
// Raw physical offending-tile counts, recomputed from each sample's own
// recorded concealedCounts/melds — never from tilesNeededCount, which is
// exactly the deduped number under investigation.
// -----------------------------------------------------------------------
function rawSimplesHonorsCount(sample: Sample, fanId: 68 | 76): number {
  const predicate = fanId === 76 ? isHonorTypeId : (id: TileTypeId) => isHonorTypeId(id) || isTerminalTypeId(id)
  let total = 0
  for (const [typeId, count] of Object.entries(sample.concealedCounts)) {
    if (predicate(typeId as TileTypeId)) total += count
  }
  return total
}

// Mirrors estimateHalfFullFlush's own targetSuit selection (fan-targets.ts):
// a single melded suit wins outright; otherwise the majority CONCEALED
// suit (melds contribute nothing to the vote in this branch, since
// meldSuits.size===0 here means no suited melds exist at all — checked, not
// assumed, by the estimator's own `if (meldSuits.size > 1) return null`
// guard, which is why a candidate exists in the sample at all).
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
  if (c.fanId === 68 || c.fanId === 76) return rawSimplesHonorsCount(sample, c.fanId)
  if (c.fanId === 22 || c.fanId === 50) return rawFlushCount(sample, c.fanId)
  return c.tilesNeededCount
}

// -----------------------------------------------------------------------
// Step 1: how often does the dedup mask a bigger raw count, for
// gate-passing ({1,1,1}) candidates in each family group?
// -----------------------------------------------------------------------
function divergenceReport(label: string, fanIds: readonly number[]) {
  console.log(`\n=== divergence: ${label} ===`)
  const relevant = samples.flatMap((s) => s.candidates.filter((c) => fanIds.includes(c.fanId) && c.status === 'inProgress').map((c) => ({ s, c })))
  const passingDeduped = relevant.filter(({ c }) => c.tilesNeededCount <= 1)
  const rawGtOne = passingDeduped.filter(({ s, c }) => rawCountFor(s, c) > 1)
  console.log(`inProgress candidates: ${relevant.length}`)
  console.log(`pass the deduped {1} gate: ${passingDeduped.length}/${relevant.length} (${relevant.length ? ((100 * passingDeduped.length) / relevant.length).toFixed(1) : '0.0'}%)`)
  console.log(
    `of those, real raw physical count is >1 (a pung/pair the dedup masked): ${rawGtOne.length}/${passingDeduped.length} (${passingDeduped.length ? ((100 * rawGtOne.length) / passingDeduped.length).toFixed(1) : '0.0'}%)`,
  )
  const dist = new Map<number, number>()
  for (const { s, c } of passingDeduped) {
    const raw = rawCountFor(s, c)
    dist.set(raw, (dist.get(raw) ?? 0) + 1)
  }
  console.log(`raw-count distribution among deduped-gate-passers: ${[...dist.entries()].sort((a, b) => a[0] - b[0]).map(([raw, n]) => `${raw}x${n}`).join(', ')}`)
}

divergenceReport('fan 68/76 (All Simples / No Honors)', [68, 76])
divergenceReport('fan 22/50 (Full Flush / Half Flush)', [22, 50])

// -----------------------------------------------------------------------
// Step 2: re-sweep on the raw currency — same selectTotal/calibrationTable
// shape as report.ts, parameterized by which families use which currency
// and threshold, so this can never drift from computeRouteToPoints' own
// selection rule (areExclusive/isRouteCompatible/STAGE3_FAN_IDS), only the
// admission predicate changes.
// -----------------------------------------------------------------------
interface Gates {
  sevenPairsShantenMax: number
  flushRawMax: number
  simplesHonorsRawMax: number
}

function passesGate(c: CandidateRecord, sample: Sample, gates: Gates): boolean {
  if (c.fanId === 19) return sample.sevenPairsShanten <= gates.sevenPairsShantenMax
  if (c.fanId === 22 || c.fanId === 50) return rawCountFor(sample, c) <= gates.flushRawMax
  if (c.fanId === 68 || c.fanId === 76) return rawCountFor(sample, c) <= gates.simplesHonorsRawMax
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

console.log('\n=== raw-currency threshold sweep (Seven Pairs gate held at 1 throughout — unaffected by this currency question) ===')
console.log('flushMax | simplesHonorsMax | pre-tenpai reachable-rate | shanten1 PPV | shanten2 PPV | shanten3 PPV')
for (const t of [1, 2, 3]) {
  const gates: Gates = { sevenPairsShantenMax: 1, flushRawMax: t, simplesHonorsRawMax: t }
  const statusOf = (s: Sample): MinimumPointsStatus => statusFor(s, selectTotal(s, (c, smp) => passesGate(c, smp, gates)))
  const rate = preTenpaiReachableRate(statusOf)
  const p1 = precisionAt(1, statusOf)
  const p2 = precisionAt(2, statusOf)
  const p3 = precisionAt(3, statusOf)
  console.log(
    `${String(t).padStart(8)} | ${String(t).padStart(17)} | ${(100 * rate).toFixed(1).padStart(24)}% | ${(100 * p1.ppv).toFixed(1).padStart(11)}% | ${(100 * p2.ppv).toFixed(1).padStart(11)}% | ${(100 * p3.ppv).toFixed(1)}%`,
  )
}

// Baseline for comparison: today's real deduped {1,1,1} gate, recomputed
// here the same way report.ts's own gatedStatusOf does (sanity anchor so
// the raw-sweep table above can be read relative to the shipped baseline).
function passesDedupedGate(c: CandidateRecord, sample: Sample): boolean {
  if (c.fanId === 19) return sample.sevenPairsShanten <= 1
  if (c.fanId === 22 || c.fanId === 50) return c.tilesNeededCount <= 1
  if (c.fanId === 68 || c.fanId === 76) return c.tilesNeededCount <= 1
  return true
}
const dedupedStatusOf = (s: Sample): MinimumPointsStatus => statusFor(s, selectTotal(s, passesDedupedGate))
console.log(`\nbaseline (today's shipped deduped {1,1,1}): pre-tenpai reachable-rate ${(100 * preTenpaiReachableRate(dedupedStatusOf)).toFixed(1)}%`)
for (const k of [1, 2, 3]) {
  const p = precisionAt(k, dedupedStatusOf)
  console.log(`  shanten ${k} PPV: ${(100 * p.ppv).toFixed(1)}% (n=${p.n})`)
}

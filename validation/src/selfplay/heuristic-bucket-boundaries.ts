// Item #2's Pass A (docs/rules/decisions.md, RouteToPointsTab.tsx proximity
// chip rework): the "heuristic" word-bucket text ("close" / "some way off" /
// "a long way off") for Half/Full Flush (22/50) and All Simples/No Honors
// (68/76) needs cut points on the RAW physical offending-tile count
// (rawOffendingTileCount, hints.ts — decisions.md #41's corrected currency),
// not picked by feel (same discipline as #37/#41's threshold sweeps).
//
// Reuses the EXISTING selfplay-samples/samples.jsonl dataset (33,300 samples
// from decisions.md #41's own run, seeds [5000,7000)) rather than a fresh
// self-play run — cheap, and directly comparable to #41's own numbers since
// it's the identical dataset. Does NOT change any engine code; recomputes
// the raw count the same way raw-count-recalibrate.ts already does (copied
// logic, not re-derived), from each sample's own recorded concealedCounts.
//
// Run (from repo root):
//   npm run selfplay:bucket-boundaries --workspace=@mahjong-mcr/validation
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { isHonorTypeId, isTerminalTypeId, parseSuited, type SuitChar, type TileTypeId } from '@mahjong-mcr/engine'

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
  concealedCounts: Record<string, number>
  melds: { kind: string; exposure: string; typeId: string }[]
  candidates: CandidateRecord[]
}

function loadJsonl<T>(path: string): T[] {
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as T)
}

const samples = loadJsonl<Sample>(OUT_DIR + 'samples.jsonl')
console.log(`samples=${samples.length}`)

// Identical to raw-count-recalibrate.ts's own rawSimplesHonorsCount/rawFlushCount.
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

function percentile(sorted: readonly number[], p: number): number {
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))
  return sorted[idx]!
}

function report(label: string, fanIds: readonly number[]) {
  const raws = samples
    .flatMap((s) => s.candidates.filter((c) => fanIds.includes(c.fanId) && c.status === 'inProgress').map((c) => rawCountFor(s, c)))
    .sort((a, b) => a - b)
  console.log(`\n=== ${label} (n=${raws.length}) ===`)
  const dist = new Map<number, number>()
  for (const r of raws) dist.set(r, (dist.get(r) ?? 0) + 1)
  const cumulative: string[] = []
  let running = 0
  for (const [raw, count] of [...dist.entries()].sort((a, b) => a[0] - b[0])) {
    running += count
    cumulative.push(`${raw}:${count} (cum ${((100 * running) / raws.length).toFixed(1)}%)`)
  }
  console.log(cumulative.slice(0, 15).join('  '))
  console.log(`p25=${percentile(raws, 25)} p50=${percentile(raws, 50)} p75=${percentile(raws, 75)} p90=${percentile(raws, 90)}`)
}

report('All Simples / No Honors (68/76)', [68, 76])
report('Half / Full Flush (22/50)', [22, 50])

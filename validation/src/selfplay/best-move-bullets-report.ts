// Reads best-move-bullets-measure.ts's own output (post-#43, the corrected
// isCurrentRouteCandidate definition) and reports the three things
// decisions.md #43 asked for: the re-measured bullet distribution (item 4),
// how often a firing route-lean bullet names a fan worth < 6 points (item
// 2), and a mechanical breakdown of WHY the bullet is silent, to test the
// lockedInFans-absorption hypothesis against the credibility-gate and
// no-viable-candidate alternatives (item 3).
//
// Run (from repo root):
//   npm run selfplay:best-move-bullets-report --workspace=@mahjong-mcr/validation
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const OUT_DIR = fileURLToPath(new URL('../../selfplay-samples/', import.meta.url))

interface BulletSample {
  seed: number
  turnIndex: number
  shanten: number
  featureCount: number
  hasRouteLeanBullet: boolean
  routeLeanFanId: number | null
  routeLeanPoints: number | null
  rawViableCount: number
  selectedCount: number
  credibleSelectedCount: number
  credibleSelectedNonLockedCount: number
  lockedInFansCount: number
}

function loadJsonl<T>(path: string): T[] {
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as T)
}

const samples = loadJsonl<BulletSample>(OUT_DIR + 'best-move-bullets.jsonl')
console.log(`decision points=${samples.length}`)

function shantenBucket(s: number): string {
  if (s < 0) return 'complete'
  if (s === 0) return 'tenpai'
  if (s <= 3) return `${s}-shanten`
  return '4+-shanten'
}
const BUCKET_ORDER = ['tenpai', '1-shanten', '2-shanten', '3-shanten', '4+-shanten', 'complete']

// -----------------------------------------------------------------------
// Item 4 (re-measured against the corrected definition): feature-count
// distribution and route-lean fire rate, bucketed by shanten.
// -----------------------------------------------------------------------
console.log('\n=== item 4 (re-measured, post-#43): feature-count distribution, bucketed by shanten ===')
console.log('bucket | n | 0 bullets | 1 | 2 | 3 | mean')
for (const bucket of BUCKET_ORDER) {
  const atBucket = samples.filter((s) => shantenBucket(s.shanten) === bucket)
  if (atBucket.length === 0) continue
  const counts = [0, 0, 0, 0]
  for (const s of atBucket) counts[Math.min(s.featureCount, 3)]!++
  const mean = atBucket.reduce((sum, s) => sum + s.featureCount, 0) / atBucket.length
  const pct = (n: number) => ((100 * n) / atBucket.length).toFixed(1)
  console.log(
    `${bucket.padEnd(10)} | ${String(atBucket.length).padStart(6)} | ${pct(counts[0]!).padStart(5)}% | ${pct(counts[1]!).padStart(5)}% | ${pct(counts[2]!).padStart(5)}% | ${pct(counts[3]!).padStart(5)}% | ${mean.toFixed(2)}`,
  )
}

console.log('\n=== item 4: route-lean bullet fire rate (post-#43: locked candidates excluded), bucketed by shanten ===')
console.log('bucket | n | fires | rate')
for (const bucket of BUCKET_ORDER) {
  const atBucket = samples.filter((s) => shantenBucket(s.shanten) === bucket)
  if (atBucket.length === 0) continue
  const fires = atBucket.filter((s) => s.hasRouteLeanBullet).length
  console.log(`${bucket.padEnd(10)} | ${String(atBucket.length).padStart(6)} | ${String(fires).padStart(5)} | ${((100 * fires) / atBucket.length).toFixed(1)}%`)
}

const preTenpai = samples.filter((s) => s.shanten > 0)
const preTenpaiRate = preTenpai.length ? (100 * preTenpai.filter((s) => s.hasRouteLeanBullet).length) / preTenpai.length : NaN
console.log(`\npre-tenpai (shanten > 0) route-lean fire rate: ${preTenpaiRate.toFixed(1)}% (n=${preTenpai.length})`)

// -----------------------------------------------------------------------
// Item 2: when the bullet fires, how often is the named fan worth < 6
// points on its own (i.e. cannot alone clear MINIMUM_POINTS_TO_WIN)?
// -----------------------------------------------------------------------
console.log('\n=== item 2: when the route-lean bullet fires, is the named fan worth < 6 points alone? ===')
const fired = samples.filter((s) => s.hasRouteLeanBullet)
console.log(`fired: ${fired.length}`)
const under6 = fired.filter((s) => (s.routeLeanPoints ?? 0) < 6)
console.log(`named fan worth < 6 points: ${under6.length}/${fired.length} (${((100 * under6.length) / fired.length).toFixed(1)}%)`)
const byFan = new Map<number, { n: number; points: number }>()
for (const s of fired) {
  const key = s.routeLeanFanId!
  const entry = byFan.get(key) ?? { n: 0, points: s.routeLeanPoints! }
  entry.n++
  byFan.set(key, entry)
}
console.log('breakdown by named fanId (fanId: points pts, n, % of fires):')
for (const [fanId, { n, points }] of [...byFan.entries()].sort((a, b) => b[1].n - a[1].n)) {
  console.log(`  fan ${fanId}: ${points}pts, n=${n} (${((100 * n) / fired.length).toFixed(1)}%)`)
}
console.log('\n(bucketed by shanten)')
console.log('bucket | fires | named <6pts | rate')
for (const bucket of BUCKET_ORDER) {
  const atBucket = fired.filter((s) => shantenBucket(s.shanten) === bucket)
  if (atBucket.length === 0) continue
  const cheap = atBucket.filter((s) => (s.routeLeanPoints ?? 0) < 6).length
  console.log(`${bucket.padEnd(10)} | ${String(atBucket.length).padStart(5)} | ${String(cheap).padStart(11)} | ${((100 * cheap) / atBucket.length).toFixed(1)}%`)
}

// -----------------------------------------------------------------------
// Item 3: WHY is the bullet silent, bucketed by shanten — testing the
// lockedInFans-absorption hypothesis against the alternatives.
//   (A) no viable candidate at all (rawViableCount === 0)
//   (B) viable candidates existed, but NONE survived compatibility
//       filtering against lockedInFans, before the credibility gate ever
//       runs (selectedCount === 0 despite rawViableCount > 0) — the
//       absorption hypothesis, isolated from the credibility gate
//   (C) selected non-empty, but nothing passed the credibility gate
//       (credibleSelectedCount === 0)
//   (D) credibleSelected non-empty, but every member is locked (no
//       non-locked "current route" candidate to name)
// -----------------------------------------------------------------------
console.log('\n=== item 3: why is the route-lean bullet silent, bucketed by shanten ===')
console.log('bucket | silent n | (A) no viable | (B) absorbed pre-gate | (C) gate-excluded | (D) only-locked')
for (const bucket of BUCKET_ORDER) {
  const silent = samples.filter((s) => shantenBucket(s.shanten) === bucket && !s.hasRouteLeanBullet)
  if (silent.length === 0) continue
  const a = silent.filter((s) => s.rawViableCount === 0).length
  const b = silent.filter((s) => s.rawViableCount > 0 && s.selectedCount === 0).length
  const c = silent.filter((s) => s.selectedCount > 0 && s.credibleSelectedCount === 0).length
  const d = silent.filter((s) => s.credibleSelectedCount > 0 && s.credibleSelectedNonLockedCount === 0).length
  const pct = (n: number) => ((100 * n) / silent.length).toFixed(1)
  console.log(`${bucket.padEnd(10)} | ${String(silent.length).padStart(8)} | ${pct(a).padStart(12)}% | ${pct(b).padStart(21)}% | ${pct(c).padStart(17)}% | ${pct(d).padStart(15)}%`)
}

console.log('\n(supporting stat: mean lockedInFansCount among SILENT decisions, tenpai vs 1-shanten, tests whether tenpai silence correlates with richer lockedInFans)')
for (const bucket of ['tenpai', '1-shanten']) {
  const silent = samples.filter((s) => shantenBucket(s.shanten) === bucket && !s.hasRouteLeanBullet)
  const firing = samples.filter((s) => shantenBucket(s.shanten) === bucket && s.hasRouteLeanBullet)
  const mean = (arr: BulletSample[]) => (arr.length ? arr.reduce((sum, s) => sum + s.lockedInFansCount, 0) / arr.length : NaN)
  console.log(`  ${bucket}: mean lockedInFansCount silent=${mean(silent).toFixed(2)} (n=${silent.length}), firing=${mean(firing).toFixed(2)} (n=${firing.length})`)
}

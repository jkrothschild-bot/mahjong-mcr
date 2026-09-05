// Item B4' follow-up (docs/rules/decisions.md #54, follow-up addendum): reachable-rate/precision/
// recall are IDENTICAL by construction (route-lean-relative-margin-measure.ts),
// so nothing in the harness can detect whether B4' actually made narration
// BETTER — only different. This script is the human-evidence half: it
// reconstructs real `Hand` objects for a spread of the 6,380 changed decision
// points and calls the REAL production `computeRouteToPoints` +
// (newly-exported) `routeLeanFeature` directly — never a re-derived text
// template — to render the actual BEFORE (pre-B4', ignoring narrationEligible)
// and AFTER (shipped) lede for each.
//
// "BEFORE" is reconstructed by calling `routeLeanFeature` with the first
// non-locked entry of `credibleSelected` (the old, un-margined pick — exactly
// what `isCurrentRouteCandidate` returned before B4' added the
// `narrationEligible` check) against the SAME real `rtp` the AFTER call
// uses — correct, not an approximation, because B4' never touches
// `crediblePointsTotal`/`lockedInPoints` (the only other fields
// `routeLeanFeature` reads besides the candidate itself).
//
// Selection/distance logic below is a deliberate copy of
// route-lean-relative-margin-measure.ts's own (not imported from it — that
// script has no exports, by this repo's one-off-script convention) so the
// "changed" set here matches that script's count exactly; changed anything
// here, verify the total still reads 6,380 before trusting the sample.
//
// All 6,380 changed hands have OLD fanId 49 (All Pungs) per the margin
// measurement — reconstruction assumes every meld on these hands is
// pung/kong (never chow: a chow meld would disqualify All-Pungs candidacy
// entirely, so a hand where fan 49 was ever a candidate cannot hold one).
//
// Reuses the existing selfplay-samples/{samples,outcomes}.jsonl dataset (no
// fresh self-play run needed).
//
// Run (from repo root):
//   npm run selfplay:route-lean-sample --workspace=@mahjong-mcr/validation
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  allPungsShantenFromCounts,
  areExclusive,
  emptyHand,
  isCurrentRouteCandidate,
  isHonorTypeId,
  isRouteCompatible,
  isTerminalTypeId,
  parseSuited,
  routeLeanFeature,
  standardShantenFromCounts,
  STAGE3_FAN_IDS,
  TILE_TYPE_BY_ID,
  typeIdOfInstance,
  computeRouteToPoints,
  type FanTargetEstimate,
  type Hand,
  type Meld,
  type MinimumPointsStatus,
  type SuitChar,
  type TileInstanceId,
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

function loadJsonl<T>(path: string): T[] {
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as T)
}

const samples = loadJsonl<Sample>(OUT_DIR + 'samples.jsonl')
console.log(`samples=${samples.length}`)

// --- Selection, mirroring computeRouteToPoints' own shipped gate exactly (identical to route-lean-relative-margin-measure.ts) ---
function rawSimplesHonorsCount(sample: Sample, fanId: 68 | 76): number {
  const predicate = fanId === 76 ? isHonorTypeId : (id: TileTypeId) => isHonorTypeId(id) || isTerminalTypeId(id)
  let total = 0
  for (const [typeId, count] of Object.entries(sample.concealedCounts)) if (predicate(typeId as TileTypeId)) total += count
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
  for (const suit of ['C', 'D', 'B'] as const) if (suitCounts[suit] > bestCount) { bestCount = suitCounts[suit]; best = suit }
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
    } else if (fanId === 22) offendingHonors += count
  }
  return offendingSuited + offendingHonors
}
function rawCountFor(sample: Sample, c: CandidateRecord): number {
  if (c.fanId === 68 || c.fanId === 76) return rawSimplesHonorsCount(sample, c.fanId as 68 | 76)
  if (c.fanId === 22 || c.fanId === 50) return rawFlushCount(sample, c.fanId as 22 | 50)
  return c.tilesNeededCount
}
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

// --- candidateDistance, mirroring hints.ts's own function (identical to route-lean-relative-margin-measure.ts) ---
function candidateDistance(c: CandidateRecord, sample: Sample): number {
  if (c.fanId === 19) return sample.sevenPairsShanten + 1
  if (c.fanId === 49) return allPungsShantenFromCounts(sample.concealedCounts as Record<TileTypeId, number>, sample.meldCount) + 1
  if (c.fanId === 59 || c.fanId === 2 || c.fanId === 60 || c.fanId === 61) {
    const held = Math.round(c.completionProbability * 3)
    return 3 - held
  }
  return rawCountFor(sample, c)
}
const ROUTE_LEAN_RELATIVE_MARGIN = 3

// --- Reconstruct a real Hand from the stored summary ---
function idsForType(typeId: TileTypeId, count: number, used: Set<TileInstanceId>): TileInstanceId[] {
  const ids: TileInstanceId[] = []
  for (let i = 0; i < TILE_TYPE_BY_ID.length && ids.length < count; i++) {
    if (typeIdOfInstance(i) === typeId && !used.has(i)) {
      ids.push(i)
      used.add(i)
    }
  }
  if (ids.length < count) throw new Error(`Not enough physical copies of ${typeId} to reconstruct (need ${count})`)
  return ids
}

function reconstructHand(sample: Sample): Hand {
  const used = new Set<TileInstanceId>()
  const melds: Meld[] = sample.melds.map((m, i) => {
    if (m.kind === 'chow') throw new Error('chow meld on an All-Pungs-candidate hand — reconstruction assumption violated')
    const count = m.kind === 'kong' ? 4 : 3
    return {
      id: `0-${i}`,
      kind: m.kind as Meld['kind'],
      exposure: m.exposure as Meld['exposure'],
      tiles: idsForType(m.typeId as TileTypeId, count, used),
      ownerSeat: 0,
    }
  })
  const concealedTiles: TileInstanceId[] = []
  for (const [typeId, count] of Object.entries(sample.concealedCounts)) {
    concealedTiles.push(...idsForType(typeId as TileTypeId, count, used))
  }
  return { ...emptyHand(), concealedTiles, melds }
}

function fmtHandShape(sample: Sample): string {
  const meldsStr = sample.melds.map((m) => `${m.kind}(${m.typeId})`).join(' ')
  const concealedStr = Object.entries(sample.concealedCounts)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([t, n]) => `${t}x${n}`)
    .join(' ')
  return `melds=[${meldsStr}] concealed=[${concealedStr}]`
}

// --- Find every changed decision point (mirrors route-lean-relative-margin-measure.ts's own loop) ---
const changed: { sample: Sample; oldFanId: number; newFanId: number | undefined }[] = []
for (const s of samples) {
  const credible = selectCredible(s)
  if (credible.length === 0) continue
  const standardShanten = standardShantenFromCounts(s.concealedCounts as Record<TileTypeId, number>, s.meldCount)
  const standardSteps = standardShanten + 1
  const firstNonLocked = credible.find((c) => c.status !== 'locked')
  const oldFanId = firstNonLocked?.fanId
  let newFanId: number | undefined
  for (const c of credible) {
    if (c.status === 'locked') continue
    if (candidateDistance(c, s) - standardSteps > ROUTE_LEAN_RELATIVE_MARGIN) continue
    newFanId = c.fanId
    break
  }
  if (oldFanId !== undefined && oldFanId !== newFanId) {
    changed.push({ sample: s, oldFanId, newFanId })
  }
}
console.log(`changed decision points found: ${changed.length}`)

// Stride-sample 12 across the full changed list for spread, not just the first 12 encountered.
const N = 12
const picks = Array.from({ length: N }, (_, i) => changed[Math.floor((i * changed.length) / N)]!)

console.log(`\n=== ${N} sampled before/after ledes (stride-sampled across ${changed.length} changed decision points) ===\n`)

for (const [i, pick] of picks.entries()) {
  const { sample } = pick
  const hand = reconstructHand(sample)
  const rtp = computeRouteToPoints(hand)
  const counts = sample.concealedCounts as Record<TileTypeId, number>

  const beforeCandidate: FanTargetEstimate | undefined = rtp.credibleSelected.find((c) => c.status !== 'locked')
  const afterCandidate: FanTargetEstimate | undefined = rtp.credibleSelected.find((c) => isCurrentRouteCandidate(c, rtp))

  const beforeFeature = beforeCandidate ? routeLeanFeature(beforeCandidate, rtp, counts, hand.melds.length) : null
  const afterFeature = afterCandidate ? routeLeanFeature(afterCandidate, rtp, counts, hand.melds.length) : null

  console.log(`--- #${i + 1} (seed=${sample.seed} turn=${sample.turnIndex} shanten=${sample.shanten}) ---`)
  console.log(`hand: ${fmtHandShape(sample)}`)
  console.log(`BEFORE (fan ${pick.oldFanId}): ${beforeFeature ? beforeFeature.title : '(no bullet — nothing eligible)'}`)
  if (beforeFeature) console.log(`         ${beforeFeature.detail}`)
  console.log(`AFTER  (fan ${pick.newFanId ?? 'none'}): ${afterFeature ? afterFeature.title : '(no bullet — nothing narration-eligible)'}`)
  if (afterFeature) console.log(`         ${afterFeature.detail}`)
  console.log()
}

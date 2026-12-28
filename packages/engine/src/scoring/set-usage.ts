import { allSets, parseSuited, type CombinedSet } from './set-helpers.js'
import { pointsForFanMatch } from './registry.js'
import type { FanMatch, HandContext } from './types.js'

// These fans combine numbered sets by their ranks/suits. Hand-wide tile
// properties, concealment, kong counts and the pair are separate evidence;
// they do not consume a chow/pung for this purpose.
const COMBINATION_FANS = new Set([13, 14, 15, 16, 23, 24, 28, 29, 30, 32, 39, 41, 42, 51, 65, 69, 70, 71, 72])
const COUNTABLE_COMBINATION_FANS = new Set([65, 69, 70, 71, 72])
interface Usage { fanId: number; mask: number }

function bitCount(mask: number): number {
  let count = 0
  for (; mask; mask &= mask - 1) count++
  return count
}

function sameSuit(sets: readonly CombinedSet[]): boolean {
  const parsed = sets.map(set => parseSuited(set.typeId))
  return parsed.every(value => value !== null) && new Set(parsed.map(value => value!.suit)).size === 1
}

function differentSuits(sets: readonly CombinedSet[]): boolean {
  const parsed = sets.map(set => parseSuited(set.typeId))
  return parsed.every(value => value !== null) && new Set(parsed.map(value => value!.suit)).size === sets.length
}

function ranks(sets: readonly CombinedSet[]): number[] {
  return sets.map(set => parseSuited(set.typeId)!.rank).sort((a, b) => a - b)
}

function sameRank(sets: readonly CombinedSet[]): boolean {
  return new Set(ranks(sets)).size === 1
}

function shifted(sets: readonly CombinedSet[], allowed: readonly number[]): boolean {
  const values = ranks(sets)
  const shift = values[1]! - values[0]!
  return allowed.includes(shift) && values.every((rank, index) => rank === values[0]! + index * shift)
}

function matchingFans(sets: readonly CombinedSet[]): number[] {
  const chows = sets.every(set => set.kind === 'chow')
  const pungs = sets.every(set => set.kind !== 'chow')
  const suited = sets.every(set => parseSuited(set.typeId) !== null)
  if (!suited) return []
  const same = sameSuit(sets)
  const different = differentSuits(sets)
  const values = ranks(sets)
  const matches: number[] = []
  if (sets.length === 2) {
    if (pungs && different && sameRank(sets)) matches.push(65)
    if (chows && same && sameRank(sets)) matches.push(69)
    if (chows && different && sameRank(sets)) matches.push(70)
    if (chows && same && values[1]! - values[0]! === 3) matches.push(71)
    if (chows && same && values[0] === 1 && values[1] === 7) matches.push(72)
  } else if (sets.length === 3) {
    if (chows && same && sameRank(sets)) matches.push(23)
    if (pungs && same && shifted(sets, [1])) matches.push(24)
    if (chows && same && values.join() === '1,4,7') matches.push(28)
    if (chows && same && shifted(sets, [1, 2])) matches.push(30)
    if (pungs && different && sameRank(sets)) matches.push(32)
    if (chows && different && values.join() === '1,4,7') matches.push(39)
    if (chows && different && sameRank(sets)) matches.push(41)
    if (pungs && different && shifted(sets, [1])) matches.push(42)
    if (chows && different && shifted(sets, [1])) matches.push(51)
  }
  return matches
}

const optionCache = new Map<string, readonly FanMatch[][]>()

function setUsageOptions(ctx: HandContext, matches: readonly FanMatch[]): readonly FanMatch[][] {
  if (!ctx.decomposition) return [[]]
  const sets = allSets(ctx.melds, ctx.decomposition)
  const eligible = new Set(matches.filter(match => COMBINATION_FANS.has(match.fanId)).map(match => match.fanId))
  const key = `${sets.map(set => `${set.kind}:${set.typeId}`).join('|')}/${[...eligible].sort((a, b) => a - b).join(',')}`
  const cached = optionCache.get(key)
  if (cached) return cached
  const usages: Usage[] = []
  for (let mask = 1; mask < 1 << sets.length; mask++) {
    const subset = sets.filter((_, index) => mask & 1 << index)
    if (subset.length < 2) continue
    const fans = subset.length === 4 ? [13, 14, 15, 16, 29].filter(fan => eligible.has(fan)) : matchingFans(subset)
    for (const fanId of fans) {
      // Existing detectors remain authoritative for named primary patterns.
      // Two-set units are enumerated individually so disjoint Short
      // Straights / Terminal Chows can count more than once (App.1 pp.39–40).
      if (COUNTABLE_COMBINATION_FANS.has(fanId) || eligible.has(fanId)) usages.push({ fanId, mask })
    }
  }
  usages.sort((a, b) => a.fanId - b.fanId || a.mask - b.mask)
  const options = new Map<string, FanMatch[]>()
  const visit = (used: number, chosen: readonly Usage[]) => {
    const counts = new Map<number, number>()
    for (const usage of chosen) counts.set(usage.fanId, (counts.get(usage.fanId) ?? 0) + 1)
    const option = [...counts].sort(([a], [b]) => a - b).map(([fanId, count]) => ({ fanId, count }))
    options.set(option.map(match => `${match.fanId}:${match.count}`).join(','), option)
    for (const usage of usages) {
      if ((usage.mask & ~used) === 0) continue
      // mcr_EN.pdf §3.9.1(5), p.19: Non-Separation and Account-Once.
      // A fresh set may join an already-used set only once; after that it
      // cannot be brought back for another overlapping combination. Search
      // every legal order rather than greedily favoring one named fan.
      if (bitCount(usage.mask & used) > 1) continue
      // Non-Identical: the same physical set cannot form the SAME fan twice.
      if (chosen.some(prior => prior.fanId === usage.fanId && (prior.mask & usage.mask) !== 0)) continue
      visit(used | usage.mask, [...chosen, usage])
    }
  }
  visit(0, [])
  const result = [...options.values()]
  // Only derived, public set signatures are cached. The cap bounds memory;
  // cache state never changes the selected score or deterministic ordering.
  if (optionCache.size >= 2048) optionCache.clear()
  optionCache.set(key, result)
  return result
}

/** Resolve physical-set usage before returning aggregated FanMatch counts.
 * Appendix 1 p.36 Mixed Straight example2 explicitly permits Short Straight
 * OR Mixed Double Chow, not both; p.39 Outside Hand example2 and p.40
 * Concealed Hand permit independent repeated two-set bonuses. */
export function resolveSetUsage(
  ctx: HandContext,
  matches: readonly FanMatch[],
  resolveConflicts: (matches: readonly FanMatch[]) => FanMatch[],
): FanMatch[] {
  if (!ctx.decomposition || allSets(ctx.melds, ctx.decomposition).length < 2) return resolveConflicts(matches)
  const independent = matches.filter(match => !COMBINATION_FANS.has(match.fanId))
  let best: FanMatch[] = []
  let bestPoints = -1
  let bestKey = ''
  for (const option of setUsageOptions(ctx, matches)) {
    const resolved = resolveConflicts([...independent, ...option].sort((a, b) => a.fanId - b.fanId))
    const points = resolved.reduce((sum, match) => sum + pointsForFanMatch(match), 0)
    const key = resolved.map(match => `${String(match.fanId).padStart(2, '0')}:${4 - match.count}`).join(',')
    if (points > bestPoints || (points === bestPoints && key < bestKey)) {
      best = resolved
      bestPoints = points
      bestKey = key
    }
  }
  return best
}

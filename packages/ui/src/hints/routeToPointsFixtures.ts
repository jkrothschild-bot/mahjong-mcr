import type { FanTargetEstimate, RouteToPointsResult, TileTypeId } from '@mahjong-mcr/engine'

// Keep each candidate as one object shared by reference across every route
// array, matching computeRouteToPoints' live contract.
const dragonPungCandidate: FanTargetEstimate = {
  fanId: 59,
  points: 2,
  status: 'inProgress',
  tilesNeeded: { kind: 'acquire', tiles: ['DG'] },
  unitProgress: { held: 2, of: 3 },
  completionProbability: 0.67,
  probabilityBasis: 'shanten',
  displayPrecision: 'exact',
  distance: 1,
  value: 1.34,
}

const sevenPairsCandidate: FanTargetEstimate = {
  fanId: 19,
  points: 24,
  status: 'inProgress',
  tilesNeeded: { kind: 'acquire', tiles: ['C2', 'C5', 'D4', 'D8', 'B1', 'B6'] },
  completionProbability: 0.14,
  probabilityBasis: 'shanten',
  displayPrecision: 'exact',
  distance: 6,
  value: 3.36,
}

const halfFlushCandidate: FanTargetEstimate = {
  fanId: 50,
  points: 6,
  status: 'inProgress',
  tilesNeeded: { kind: 'shed', tiles: ['C2', 'C5', 'D4', 'D8'] },
  completionProbability: 0.22,
  probabilityBasis: 'heuristic',
  displayPrecision: 'rough',
  distance: 4,
  value: 1.32,
}

const allSimplesCandidate: FanTargetEstimate = {
  fanId: 68,
  points: 2,
  status: 'inProgress',
  tilesNeeded: { kind: 'shed', tiles: ['WE'] },
  completionProbability: 0.31,
  probabilityBasis: 'heuristic',
  displayPrecision: 'rough',
  distance: 1,
  value: 0.62,
}

// decisions.md #51 (item #2 Pass B3): Prevalent Wind is 'heuristic' BASIS
// (classification-convention, decisions.md #35) but 'exact' displayPrecision
// — the one family where the two fields diverge. Dedicated fixture so the
// badge/proximity fix has a direct regression test, not just Dragon Pung's
// (which agrees on both fields and so can't catch this specific bug class).
const prevalentWindCandidate: FanTargetEstimate = {
  fanId: 60,
  points: 2,
  status: 'inProgress',
  tilesNeeded: { kind: 'acquire', tiles: ['WE'] },
  unitProgress: { held: 2, of: 3 },
  completionProbability: 0.67,
  probabilityBasis: 'heuristic',
  displayPrecision: 'exact',
  distance: 1,
  value: 1.34,
}

export const windExactPrecisionFixture: RouteToPointsResult = {
  candidates: [prevalentWindCandidate],
  selected: [prevalentWindCandidate],
  lockedInPoints: 0,
  bestCaseTotal: 2,
  credibleSelected: [prevalentWindCandidate],
  crediblePointsTotal: 2,
  minimumPointsStatus: 'reachable',
  standardShanten: 2,
  narrationEligible: [prevalentWindCandidate],
}
export const windExactPrecisionConcealedCounts: Readonly<Record<TileTypeId, number>> = { WE: 2 }

export const reachableFixture: RouteToPointsResult = {
  candidates: [dragonPungCandidate],
  selected: [dragonPungCandidate],
  lockedInPoints: 2,
  bestCaseTotal: 4,
  credibleSelected: [dragonPungCandidate],
  crediblePointsTotal: 4,
  minimumPointsStatus: 'reachable',
  standardShanten: 2,
  narrationEligible: [dragonPungCandidate],
}
// dragonPungCandidate's completionProbability (0.67 ≈ 2/3) is what drives
// its "N of 3 held" proximity text — concealedCounts isn't actually read
// for an acquire-kind candidate, but kept consistent with that same 2-held
// shape for anyone reading the fixture.
export const reachableConcealedCounts: Readonly<Record<TileTypeId, number>> = { DG: 2 }

export const currentWaitsFallShortFixture: RouteToPointsResult = {
  candidates: [],
  selected: [],
  lockedInPoints: 2,
  bestCaseTotal: 2,
  credibleSelected: [],
  crediblePointsTotal: 2,
  minimumPointsStatus: 'currentWaitsFallShort',
  standardShanten: 0,
  narrationEligible: [],
}
export const currentWaitsFallShortConcealedCounts: Readonly<Record<TileTypeId, number>> = {}

export const sharpDisagreementFixture: RouteToPointsResult = {
  candidates: [sevenPairsCandidate, halfFlushCandidate, allSimplesCandidate],
  selected: [sevenPairsCandidate],
  lockedInPoints: 0,
  bestCaseTotal: 24,
  credibleSelected: [],
  crediblePointsTotal: 0,
  minimumPointsStatus: 'unknown',
  standardShanten: 4,
  narrationEligible: [],
}
// Deliberately exercises both proximity-bucket extremes on ONE result:
// halfFlushCandidate's tilesNeeded dedupes to 4 types (C2/C5/D4/D8), but C2
// is held as a PAIR here (count 2) — raw offending count 5, "a long way
// off," the exact dedup-vs-raw divergence decisions.md #41 fixed the
// CREDIBILITY gate for. allSimplesCandidate's single offending WE tile has
// raw count 1, "close" — the same boundary passesCredibilityGate itself
// uses (item #2 Pass A's own justification for that cut point).
export const sharpDisagreementConcealedCounts: Readonly<Record<TileTypeId, number>> = { C2: 2, C5: 1, D4: 1, D8: 1, WE: 1 }

export const meldedNothingToOfferFixture: RouteToPointsResult = {
  candidates: [],
  selected: [],
  lockedInPoints: 0,
  bestCaseTotal: 0,
  credibleSelected: [],
  crediblePointsTotal: 0,
  minimumPointsStatus: 'unknown',
  standardShanten: 3,
  narrationEligible: [],
}
export const meldedNothingToOfferConcealedCounts: Readonly<Record<TileTypeId, number>> = {}

// decisions.md #54 (item B4'): a credible candidate several steps further
// out than the hand's own standard progress is EXCLUDED from
// `narrationEligible` even though it's still a real, counted member of
// `credibleSelected` — the live evidence-hand shape (melded pung, standard
// shanten 0, an All-Pungs-style candidate at shanten 5). Dedicated fixture
// so RouteToPointsTab's own `routeRole` has a direct regression test for
// "Ceiling only," not "Current route," in this exact situation — the engine
// test suite (fan-targets.test.ts/hints.test.ts) covers the underlying rule
// itself in more depth; this fixture only proves the UI reads
// `narrationEligible` at all.
const routeDamageBeyondMarginCandidate: FanTargetEstimate = {
  fanId: 49,
  points: 6,
  status: 'inProgress',
  tilesNeeded: { kind: 'acquire', tiles: ['C1'] },
  completionProbability: 0.33,
  probabilityBasis: 'shanten',
  displayPrecision: 'exact',
  distance: 6,
  value: 2,
}
export const routeDamageBeyondMarginFixture: RouteToPointsResult = {
  candidates: [routeDamageBeyondMarginCandidate],
  selected: [routeDamageBeyondMarginCandidate],
  lockedInPoints: 0,
  bestCaseTotal: 6,
  credibleSelected: [routeDamageBeyondMarginCandidate],
  crediblePointsTotal: 6,
  minimumPointsStatus: 'unknown',
  standardShanten: 0,
  narrationEligible: [], // excluded: shanten 5 vs standard shanten 0, gap far beyond the margin
}
export const routeDamageBeyondMarginConcealedCounts: Readonly<Record<TileTypeId, number>> = { C1: 1 }

import type { FanTargetEstimate, RouteToPointsResult, TileTypeId } from '@mahjong-mcr/engine'

// Keep each candidate as one object shared by reference across every result
// array, matching computeRouteToPoints' live contract. Hand Coach v1
// (decisions.md #58): RouteToPointsResult carries only `candidates` and
// `lockedInPoints` — no selection, ceiling/credible total, or status.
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
}

export const windExactPrecisionFixture: RouteToPointsResult = {
  candidates: [prevalentWindCandidate],
  lockedInPoints: 0,
}
export const windExactPrecisionConcealedCounts: Readonly<Record<TileTypeId, number>> = { WE: 2 }

export const reachableFixture: RouteToPointsResult = {
  candidates: [dragonPungCandidate],
  lockedInPoints: 2,
}
// dragonPungCandidate's completionProbability (0.67 ≈ 2/3) is what drives
// its "N of 3 held" proximity text — concealedCounts isn't actually read
// for an acquire-kind candidate, but kept consistent with that same 2-held
// shape for anyone reading the fixture.
export const reachableConcealedCounts: Readonly<Record<TileTypeId, number>> = { DG: 2 }

export const sharpDisagreementFixture: RouteToPointsResult = {
  candidates: [sevenPairsCandidate, halfFlushCandidate, allSimplesCandidate],
  lockedInPoints: 0,
}
// Deliberately exercises both proximity-bucket extremes on ONE result:
// halfFlushCandidate's tilesNeeded dedupes to 4 types (C2/C5/D4/D8), but C2
// is held as a PAIR here (count 2) — raw offending count 5, "a long way
// off," the exact dedup-vs-raw divergence decisions.md #41 fixed the
// (now-removed) credibility gate for; rawOffendingTileCount itself survives
// as a purely factual proximity description (decisions.md #58).
// allSimplesCandidate's single offending WE tile has raw count 1, "close."
export const sharpDisagreementConcealedCounts: Readonly<Record<TileTypeId, number>> = { C2: 2, C5: 1, D4: 1, D8: 1, WE: 1 }

export const meldedNothingToOfferFixture: RouteToPointsResult = {
  candidates: [],
  lockedInPoints: 0,
}
export const meldedNothingToOfferConcealedCounts: Readonly<Record<TileTypeId, number>> = {}

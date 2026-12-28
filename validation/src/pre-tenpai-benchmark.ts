import { analyzeReadyHand } from '../../packages/engine/src/ready-hand.js'
import { analyzePreTenpai } from '../../packages/engine/src/pre-tenpai.js'
import { computeBestMoveHint } from '../../packages/engine/src/hints.js'
import { representativePreTenpaiStates } from '../../packages/engine/src/testing/pre-tenpai-corpus.js'
import { typeIdOfInstance } from '../../packages/engine/src/tiles.js'

const rows = []
for (const { key, state } of representativePreTenpaiStates()) {
  const hand = state.players[0].hand
  const ready = analyzeReadyHand(state, 0)
  const old = ready.recommendedDiscard ?? computeBestMoveHint(hand, { prevailingWind: state.prevailingWind, seatWind: state.players[0].seatWind })?.recommendedDiscard
  const start = performance.now()
  const analysis = analyzePreTenpai(state, 0)
  const elapsedMs = performance.now() - start
  const next = ready.recommendedDiscard ?? analysis.recommendedDiscard
  const before = analysis.discards.find(item => item.tileType === typeIdOfInstance(old!))
  const after = analysis.discards.find(item => item.tileType === typeIdOfInstance(next!))
  rows.push({
    key, before: typeIdOfInstance(old!), after: typeIdOfInstance(next!),
    phase1Preserved: ready.recommendedDiscard !== undefined,
    elapsedMs: Number(elapsedMs.toFixed(1)), generated: analysis.generatedTargets, scored: analysis.scoredTargets,
    beforeQualifyingDistance: before?.nearestQualifyingDistance ?? null,
    afterQualifyingDistance: after?.nearestQualifyingDistance ?? null,
    beforeQualifyingExamples: before?.nearestQualifyingExamples ?? 0,
    afterQualifyingExamples: after?.nearestQualifyingExamples ?? 0,
    beforeQualifyingUsefulCopies: before?.nearestQualifyingUsefulCopies ?? 0,
    afterQualifyingUsefulCopies: after?.nearestQualifyingUsefulCopies ?? 0,
    beforeStandardDistance: before?.routes.find(route => route.shape === 'standard')?.distance ?? null,
    afterStandardDistance: after?.routes.find(route => route.shape === 'standard')?.distance ?? null,
    beforeFlexibility: Number((before?.flexibility ?? 0).toFixed(2)),
    afterFlexibility: Number((after?.flexibility ?? 0).toFixed(2)),
  })
}
const elapsed = rows.map(row => row.elapsedMs).sort((a, b) => a - b)
const percentile = (p: number) => elapsed[Math.ceil(p * elapsed.length) - 1]
console.log(JSON.stringify({
  corpus: rows.length, medianMs: percentile(.5), p95Ms: percentile(.95), maxMs: elapsed.at(-1),
  changed: rows.filter(row => row.before !== row.after).length,
  unchanged: rows.filter(row => row.before === row.after).length,
  standardWorse: rows.filter(row => row.beforeStandardDistance !== null && row.afterStandardDistance !== null && row.afterStandardDistance > row.beforeStandardDistance).length,
  rows,
}, null, 2))

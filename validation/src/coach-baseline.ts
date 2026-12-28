// Run only against a frozen source snapshot created before a change. The
// normal reusable audit does not depend on these local historical bundles.
import { writeFile, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { representativePreTenpaiStates } from '../../packages/engine/src/testing/pre-tenpai-corpus.js'
import { mixedChowsCoachState } from '../../packages/engine/src/testing/coach-audit-corpus.js'
import { typeIdOfInstance } from '../../packages/engine/src/tiles.js'

const directory = resolve(process.argv[2] ?? '.coach-engine-baseline.local')
const output = process.argv[3] ?? 'docs/verification/engine-wide-baseline.json'
const engines = await Promise.all(['40', '160', 'all'].map(name => import(pathToFileURL(resolve(directory, `engine-${name}.mjs`)).href)))
interface BaselineRun {
  budget: number | 'all'
  elapsedMs: number
  recommendation: string | null
  scored: number
  reachable: number
  partial: boolean
  candidates: { type: string; distance: number | null; examples: number; usefulCopies: number; flexibility: number }[]
}
const rows: { key: string; runs: BaselineRun[] }[] = []
for (const { key, state } of [...representativePreTenpaiStates(), { key: 'mixed-chows-replay', state: mixedChowsCoachState() }]) {
  const runs: BaselineRun[] = []
  for (const [index, budget] of [40, 160].entries()) {
    const started = performance.now()
    const analysis = engines[index]!.analyzePreTenpai(state, 0)
    runs.push({ budget, elapsedMs: performance.now() - started, recommendation: analysis.recommendedDiscard === undefined ? null : typeIdOfInstance(analysis.recommendedDiscard), scored: analysis.scoredTargets, reachable: analysis.reachableTargets, partial: analysis.scoreBudgetReached,
      candidates: analysis.discards.map((item: { tileType: string; nearestQualifyingDistance: number | null; nearestQualifyingExamples: number; nearestQualifyingUsefulCopies: number; flexibility: number }) => ({ type: item.tileType, distance: item.nearestQualifyingDistance, examples: item.nearestQualifyingExamples, usefulCopies: item.nearestQualifyingUsefulCopies, flexibility: item.flexibility })),
    })
  }
  if (key === 'mixed-chows-replay') {
    const started = performance.now()
    const analysis = engines[2]!.analyzePreTenpai(state, 0)
    runs.push({ budget: 'all', elapsedMs: performance.now() - started, recommendation: typeIdOfInstance(analysis.recommendedDiscard), scored: analysis.scoredTargets, reachable: analysis.reachableTargets, partial: analysis.scoreBudgetReached,
      candidates: analysis.discards.map((item: { tileType: string; nearestQualifyingDistance: number | null; nearestQualifyingExamples: number; nearestQualifyingUsefulCopies: number; flexibility: number }) => ({ type: item.tileType, distance: item.nearestQualifyingDistance, examples: item.nearestQualifyingExamples, usefulCopies: item.nearestQualifyingUsefulCopies, flexibility: item.flexibility })),
    })
  }
  rows.push({ key, runs })
  console.log(`${key}: ${runs.map(run => `${run.budget}:${run.recommendation} (${run.elapsedMs.toFixed(0)}ms)`).join(' / ')}`)
}
const percentile = (values: number[], fraction: number) => values.toSorted((a, b) => a - b)[Math.ceil(values.length * fraction) - 1]
const result = {
  created: new Date().toISOString(), note: 'Frozen pre-change engine and scorer; only the target score budget was substituted. Diagnostic example counts do not establish strategy quality.',
  provenance: JSON.parse(await readFile(resolve(directory, 'manifest.json'), 'utf8')) as unknown,
  corePositions: 30, recommendationChanges40to160: rows.slice(0, 30).filter(row => row.runs[0]!.recommendation !== row.runs[1]!.recommendation).length,
  partial40: rows.slice(0, 30).filter(row => row.runs[0]!.partial).length, partial160: rows.slice(0, 30).filter(row => row.runs[1]!.partial).length,
  performance: [0, 1].map(index => ({ budget: index === 0 ? 40 : 160, medianMs: percentile(rows.slice(0, 30).map(row => row.runs[index]!.elapsedMs), .5), p95Ms: percentile(rows.slice(0, 30).map(row => row.runs[index]!.elapsedMs), .95) })), rows,
}
await writeFile(output, `${JSON.stringify(result, null, 2)}\n`)
console.log(`Saved ${output}`)

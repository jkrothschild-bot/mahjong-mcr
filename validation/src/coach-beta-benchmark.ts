import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { cpus } from 'node:os'
import { analyzePreTenpai } from '../../packages/engine/src/pre-tenpai.js'
import { targetedCoachPositions } from '../../packages/engine/src/testing/coach-audit-corpus.js'
import { freshCoachPositions } from './fresh-coach-positions.js'
import { typeIdOfInstance } from '../../packages/engine/src/tiles.js'

const value = (key: string, fallback: string) => process.argv.find(arg => arg.startsWith(`--${key}=`))?.slice(key.length + 3) ?? fallback
const baseline = await import(pathToFileURL(resolve(value('baseline', '../.beta-prep.local/phase4-engine.mjs'))).href) as { analyzePreTenpai: typeof analyzePreTenpai }
const fresh = freshCoachPositions()
const positions = [
  ...targetedCoachPositions().filter(item => ['mixed-chows-replay', 'small-fans', 'opened-small-fans'].includes(item.key)),
  ...fresh.filter(item => item.key === 'evaluation-play-29120001-early' || item.key === 'evaluation-play-29120001-late'),
  ...fresh.filter(item => ['fresh-sevenPairs-30120103', 'fresh-thirteenOrphans-30120204', 'fresh-knittedStraight-30120406'].includes(item.key)),
]
interface Timing { ms: number; partial: boolean; discard: string | null }
const rows: { key: string; round: number; before: Timing; after: Timing }[] = []
for (const position of positions) {
  baseline.analyzePreTenpai(position.state, 0); analyzePreTenpai(position.state, 0)
  for (let round = 0; round < 3; round++) {
    const timed = (fn: typeof analyzePreTenpai) => {
      const start = performance.now()
      const result = fn(position.state, 0)
      return { ms: performance.now() - start, partial: result.scoreBudgetReached,
        discard: result.recommendedDiscard === undefined ? null : typeIdOfInstance(result.recommendedDiscard) }
    }
    let before: Timing, after: Timing
    if (round % 2) { after = timed(analyzePreTenpai); before = timed(baseline.analyzePreTenpai) }
    else { before = timed(baseline.analyzePreTenpai); after = timed(analyzePreTenpai) }
    rows.push({ key: position.key, round, before, after })
  }
}
const percentile = (values: number[], quantile: number) => values.toSorted((a, b) => a - b)[Math.ceil(values.length * quantile) - 1]
const summary = (key: 'before' | 'after') => ({ medianMs: percentile(rows.map(row => row[key].ms), .5), p95Ms: percentile(rows.map(row => row[key].ms), .95) })
const report = { hardware: { cpu: cpus()[0]?.model, node: process.version }, positions: positions.length, samplesPerVersion: rows.length,
  note: 'Paired warm-cache normal analyses, alternating order after one warm-up per engine. Before is the locally frozen Phase4 source. Scoring corrections may intentionally change decisions; timing is not physical-device or win-rate evidence.',
  before: summary('before'), after: summary('after'), rows }
await writeFile(resolve(value('output', '../docs/verification/beta-performance.json')), JSON.stringify(report, null, 2))
console.log(JSON.stringify({ before: report.before, after: report.after, samples: rows.length }))

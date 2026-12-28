// Reconstruct material bounded-search differences from an audit, without
// production hand/seed exceptions or a separate scoring implementation.
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { freshCoachPositions } from './fresh-coach-positions.js'
import { analyzePreTenpai } from '../../packages/engine/src/pre-tenpai.js'
import { typeIdOfInstance } from '../../packages/engine/src/tiles.js'

const value = (key: string, fallback: string) => process.argv.find(arg => arg.startsWith(`--${key}=`))?.slice(key.length + 3) ?? fallback
const input = JSON.parse(await readFile(resolve(value('input', '../docs/verification/beta-fresh-audit.json')), 'utf8')) as {
  fresh: boolean; rows: { key: string; disagreement: string }[]
}
if (!input.fresh) throw new Error('This review expects the fresh corpus')
const positions = freshCoachPositions()
const rows = []
for (const row of input.rows.filter(row => row.disagreement === 'different-supported-tradeoff')) {
  const position = positions.find(position => position.key === row.key)
  if (!position) throw new Error(`Cannot reconstruct ${row.key}`)
  const normal = analyzePreTenpai(position.state, 0)
  const deeper = analyzePreTenpai(position.state, 0, { scoreBudget: normal.reachableTargets <= 192 ? 'all' : 384 })
  const selectedType = normal.recommendedDiscard === undefined ? null : typeIdOfInstance(normal.recommendedDiscard)
  rows.push({ key: row.key, normal: normal.discards[0], deeper: deeper.discards[0],
    normalChoiceAtDeeper: deeper.discards.find(discard => discard.tileType === selectedType),
    partial: normal.scoreBudgetReached, deeperPartial: deeper.scoreBudgetReached,
    closeCallCommunicated: normal.comparison?.closeCall, comparisonReasons: normal.comparison?.reasons,
    normalPlans: normal.plans?.map(plan => ({ key: plan.key, distance: plan.distance, support: plan.methodSupport })),
    deeperPlans: deeper.plans?.map(plan => ({ key: plan.key, distance: plan.distance, support: plan.methodSupport })),
  })
}
await writeFile(resolve(value('output', '../docs/verification/beta-recommendation-tradeoffs.json')), JSON.stringify({
  note: 'These remain bounded comparisons, not optimal-play or win-rate claims. Every displayed example was independently reconstructed by the main audit.', rows,
}, null, 2))
console.log(`Reviewed ${rows.length} material same-distance differences`)

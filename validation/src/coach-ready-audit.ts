import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { freshCoachPositions } from './fresh-coach-positions.js'
import { analyzeReadyHand } from '../../packages/engine/src/ready-hand.js'
import { computePlayerVisibleTiles, unseenInstanceOfType } from '../../packages/engine/src/player-visible.js'
import { deriveWinLegalityContext } from '../../packages/engine/src/scoring/derive-context.js'
import { scoreHandDetailed } from '../../packages/engine/src/scoring/score-hand.js'

const output = resolve(process.argv.find(arg => arg.startsWith('--output='))?.slice(9) ?? 'coach-ready-audit.latest.local/report.json')
const positions = freshCoachPositions()
const rows = []
const shapes = new Set<string>()
let scenarios = 0
const errors: string[] = []
for (const { key, state } of positions) {
  const ready = analyzeReadyHand(state, 0)
  const groups = [{ projectedState: state, ...ready.current }, ...ready.discards]
  let waits = 0
  for (const group of groups) {
    const projected = group.projectedState
    const visible = computePlayerVisibleTiles(projected, 0)
    for (const completion of group.completions) {
      waits++
      const tile = unseenInstanceOfType(visible, completion.tileType)
      if (tile === undefined || visible.unseenCounts[completion.tileType] !== completion.unseenCopies) {
        errors.push(`${key}: unavailable or miscounted wait ${completion.tileType}`)
        continue
      }
      for (const [index, scenario] of [...completion.primary, ...completion.additional].entries()) {
        const actual = scoreHandDetailed({
          concealedTiles: [...projected.players[0].hand.concealedTiles, tile], melds: projected.players[0].hand.melds,
          ...deriveWinLegalityContext(projected, 0, scenario.winMethod, tile),
          isLastTileOfWall: false, isLastDiscardOfGame: false, wonOnKongReplacement: index === 3,
        })
        if (actual.basicPoints !== scenario.score.basicPoints || JSON.stringify(actual.fanMatches) !== JSON.stringify(scenario.score.fanMatches) || scenario.meetsMinimum !== (actual.basicPoints >= 8)) {
          errors.push(`${key}: score/eligibility mismatch for ${completion.tileType}/${scenario.label}`)
        }
        if (actual.winningShape) shapes.add(actual.winningShape.specialShape ?? 'standard')
        scenarios++
      }
    }
  }
  rows.push({ key, waits, currentWin: !!ready.currentWin, ordinaryQualifyingCopies: ready.current.summary.qualifyingCopies })
}
if (shapes.size !== 5) errors.push(`Only ${shapes.size}/5 winning structures checked`)
const report = { positions: positions.length, positionsWithWaits: rows.filter(row => row.waits > 0).length, scenarios,
  winningStructures: [...shapes].sort(), errors, rows }
await mkdir(dirname(output), { recursive: true })
await writeFile(output, JSON.stringify(report, null, 2))
console.log(JSON.stringify({ positions: report.positions, positionsWithWaits: report.positionsWithWaits, scenarios, winningStructures: report.winningStructures, errors: errors.length }))
if (errors.length) process.exitCode = 1

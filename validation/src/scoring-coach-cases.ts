// Exact task positions, scored by the same engine as the real game; this is a
// diagnostic runner, never a production dependency. Output goes only to the
// explicit directory, preserving validation/cases and prior user reports.
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { deriveWinLegalityContext, scoreHand, typeIdOfInstance } from '@mahjong-mcr/engine'
import { buildScoringCoachState, projectScoringCoachDiscard, SCORING_COACH_FIXTURES } from '../../packages/engine/src/testing/scoring-coach-fixtures.js'
import { buildPmgbInput } from './build-pmgb-input.js'
import type { GeneratedCase } from './case-types.js'

const outputDirectory = process.argv[2]
if (!outputDirectory) throw new Error('Pass an isolated output directory: npx tsx validation/src/scoring-coach-cases.ts <directory>')
const cases = []
let serial = 0
for (const fixture of SCORING_COACH_FIXTURES) {
  for (const [discard, winningType] of fixture.checks) {
    const state = projectScoringCoachDiscard(buildScoringCoachState(fixture), 0, discard)
    const winningTile = state.wall.tiles.find((tile) => typeIdOfInstance(tile) === winningType)
    if (winningTile === undefined) throw new Error(`${fixture.key}: no available ${winningType}`)
    for (const winMethod of ['discard', 'selfDraw'] as const) {
      const context = deriveWinLegalityContext(state, 0, winMethod, winningTile)
      const hand = state.players[0].hand
      const generated: GeneratedCase = {
        seed: 2026122600 + serial++, label: `${fixture.key}:discard-${discard ?? 'none'}:win-${winningType}:${winMethod}`,
        concealedTiles: [...hand.concealedTiles, winningTile], melds: hand.melds, winningTile, winMethod,
        ...context, flowerCount: 0,
        isLastTileOfWall: context.isLastTileOfWall ?? false,
        isLastDiscardOfGame: context.isLastDiscardOfGame ?? false,
        wonOnKongReplacement: context.wonOnKongReplacement ?? false,
        isLastCopyOfItsKind: context.isLastCopyOfItsKind ?? false,
        prevailingWind: fixture.round, seatWind: fixture.seat,
      }
      cases.push({ seed: generated.seed, label: generated.label, ours: scoreHand(generated), pmgb: buildPmgbInput(generated) })
    }
  }
}
mkdirSync(outputDirectory, { recursive: true })
const path = resolve(outputDirectory, 'scoring-coach.json')
writeFileSync(path, JSON.stringify({ cases }, null, 2))
console.log(`Wrote ${cases.length} focused scoring cases to ${path}`)
for (const item of cases) console.log(`${item.label}: ${item.ours.basicPoints} [${item.ours.fanMatches.map((fan) => `${fan.fanId}x${fan.count}`).join(',')}]`)

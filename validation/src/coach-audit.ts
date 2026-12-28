import { mkdir, writeFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { cpus } from 'node:os'
import { pathToFileURL } from 'node:url'
import { analyzePreTenpai, type PreTenpaiAnalysis } from '../../packages/engine/src/pre-tenpai.js'
import { analyzeReadyHand } from '../../packages/engine/src/ready-hand.js'
import { typeIdOfInstance } from '../../packages/engine/src/tiles.js'
import { FAN_REGISTRY } from '../../packages/engine/src/scoring/registry.js'
import { activePhysicalTiles, coachAuditPositions, permuteHiddenCoachTiles, rotateCoachPhysicalCopies, exhaustCoachType, exposeCoachGroup } from '../../packages/engine/src/testing/coach-audit-corpus.js'
import { checkSelectedCoachEvidence } from '../../packages/engine/src/testing/coach-evidence-checks.js'
import { freshCoachPositions, FRESH_DEVELOPMENT_SEED, FRESH_EVALUATION_SEED } from './fresh-coach-positions.js'
import { deriveScoringPlans } from '../../packages/engine/src/strategy/scoring-plans.js'

const args = process.argv.slice(2)
const value = (name: string, fallback: string) => args.find(arg => arg.startsWith(`--${name}=`))?.split('=').slice(1).join('=') ?? fallback
const release = args.includes('--release')
const fresh = args.includes('--fresh')
const output = resolve(value('output', 'coach-audit.latest.local/report.json'))
const savedPositions = resolve(dirname(output), `${basename(output, '.json')}-positions`)
const games = Number(value('games', fresh ? '40' : release ? '12' : '1'))
const comparisonBudget = Number(value('comparison-budget', release ? '384' : '256'))
const baselinePath = value('baseline', '')
const baselineEngine = baselinePath ? await import(pathToFileURL(resolve(baselinePath)).href) as { analyzePreTenpai: typeof analyzePreTenpai } : undefined
const all = fresh ? freshCoachPositions(games) : [...coachAuditPositions('development', release ? 3 : 0), ...coachAuditPositions('evaluation', games)]
const quickKeys = new Set(['mixed-chows-replay', 'seven-pairs', 'thirteen-orphans', 'honors-knitted', 'knitted-straight', 'small-fans', 'ready-B', 'ready-E'])
let positions = release || fresh ? all : all.filter(item => quickKeys.has(item.key) || item.source === 'seeded-play')
const requestedCase = value('case', '')
if (requestedCase) positions = all.filter(item => requestedCase.split(',').includes(item.key))
if (!positions.length) throw new Error('No matching positions; use --case=<corpus key> or --release')
const rows: Record<string, unknown>[] = []
const timings: number[] = []
let errors = 0
const signature = (analysis: PreTenpaiAnalysis) => JSON.stringify({
  tile: analysis.recommendedDiscard === undefined ? null : typeIdOfInstance(analysis.recommendedDiscard),
  candidates: analysis.discards.map(item => ({ type: item.tileType, distance: item.nearestQualifyingDistance, quality: item.quality })).sort((a, b) => a.type.localeCompare(b.type)),
  plans: analysis.plans?.map(plan => ({ key: plan.key, distance: plan.distance, useful: plan.usefulTiles })),
})
await mkdir(dirname(output), { recursive: true })
for (const position of positions) {
  const { state, key } = position
  const before = JSON.stringify(state)
  const problems: string[] = []
  const physical = activePhysicalTiles(state)
  if (physical.length !== 144 || new Set(physical).size !== 144) problems.push('physical tile conservation failed')
  const ready = analyzeReadyHand(state, 0)
  const baselineStart = performance.now()
  const baseline = baselineEngine?.analyzePreTenpai(state, 0)
  const baselineMs = performance.now() - baselineStart
  const start = performance.now()
  const normal = analyzePreTenpai(state, 0, { includeDiscardExamples: true })
  const elapsedMs = performance.now() - start
  timings.push(elapsedMs)
  const evidence = checkSelectedCoachEvidence(state, normal)
  problems.push(...evidence.errors)
  if (JSON.stringify(state) !== before) problems.push('analysis mutated its input')
  if (normal.recommendedDiscard !== undefined && !state.players[0].hand.concealedTiles.includes(normal.recommendedDiscard)) problems.push('discard is not held')
  // A complete comparison is affordable only on the finite generated set;
  // larger positions explicitly remain partial diagnostic comparisons.
  const full = normal.reachableTargets <= 192
  const highStart = performance.now()
  const diagnostic = normal.diagnostics?.scoringComplete ? normal : analyzePreTenpai(state, 0, { scoreBudget: full ? 'all' : comparisonBudget, includeDiscardExamples: true })
  problems.push(...checkSelectedCoachEvidence(state, diagnostic).errors.map(error => `deeper: ${error}`))
  const higherMs = performance.now() - highStart
  const selectedType = normal.recommendedDiscard === undefined ? null : typeIdOfInstance(normal.recommendedDiscard)
  const highType = diagnostic.recommendedDiscard === undefined ? null : typeIdOfInstance(diagnostic.recommendedDiscard)
  const selectedAtHigh = diagnostic.discards.find(item => item.tileType === selectedType)
  const bestAtHigh = diagnostic.discards[0]
  const sameQuality = selectedAtHigh && bestAtHigh && selectedAtHigh.nearestQualifyingDistance === bestAtHigh.nearestQualifyingDistance && JSON.stringify(selectedAtHigh.quality) === JSON.stringify(bestAtHigh.quality)
  const disagreement = selectedType === highType ? 'same' : sameQuality ? 'tie' : 'different-supported-tradeoff'
  const missedCloser = bestAtHigh?.nearestQualifyingDistance !== null && bestAtHigh?.nearestQualifyingDistance !== undefined &&
    bestAtHigh.nearestQualifyingDistance < (normal.discards[0]?.nearestQualifyingDistance ?? Infinity)
  if (missedCloser && normal.diagnostics?.scoringComplete) problems.push('complete result missed a closer qualifying finish')
  const normalPlans = new Set(normal.plans?.map(plan => plan.key))
  // Compare plans for the SAME proposed discard, even when deeper search
  // prefers a different discard. Otherwise these are different retained hands.
  const higherSelectedPlans = highType === selectedType ? diagnostic.plans ?? [] : deriveScoringPlans(
    diagnostic.discardExamples?.find(item => item.tileType === selectedType)?.examples ?? [], diagnostic.scoreBudgetReached, state.players[0].hand.melds.length)
  const deeperAlternatives = higherSelectedPlans.filter(plan => !normalPlans.has(plan.key))
  const missedViableAlternatives = deeperAlternatives.filter(plan => plan.distance <= (normal.plans?.[0]?.distance ?? Infinity))
  // Every generated position gets a hidden-information invariance check;
  // release runs also permute physical copies and input order.
  if (signature(analyzePreTenpai(permuteHiddenCoachTiles(state), 0)) !== signature(normal)) problems.push('hidden distribution changed advice')
  if (release || quickKeys.has(key)) {
    const reversed = JSON.parse(before) as typeof state
    reversed.players[0].hand.concealedTiles.reverse()
    if (signature(analyzePreTenpai(reversed, 0)) !== signature(normal)) problems.push('concealed input order changed advice')
    if (signature(analyzePreTenpai(rotateCoachPhysicalCopies(state), 0)) !== signature(normal)) problems.push('physical copies changed advice')
  }
  let exhaustedCheck = false
  let contextContrasts = 0
  if (position.source === 'targeted' || position.source === 'regression') {
    const windChanged = JSON.parse(before) as typeof state
    windChanged.prevailingWind = state.prevailingWind === 'east' ? 'south' : 'east'
    const exposed = exposeCoachGroup(state)
    for (const contrast of [windChanged, ...(exposed ? [exposed] : [])]) {
      const checked = analyzePreTenpai(contrast, 0)
      problems.push(...checkSelectedCoachEvidence(contrast, checked).errors)
      const tiles = activePhysicalTiles(contrast)
      if (tiles.length !== 144 || new Set(tiles).size !== 144) problems.push('context contrast broke physical copies')
      contextContrasts++
    }
  }
  if (position.expectedStructure && normal.scoredExamples?.[0]?.missingTiles[0]) {
    const type = normal.scoredExamples[0].missingTiles[0].type
    const exhausted = exhaustCoachType(state, type)
    const checked = analyzePreTenpai(exhausted, 0)
    if ((checked.scoredExamples ?? []).some(example => example.missingTiles.some(tile => tile.type === type))) problems.push('exhausted type still required by a displayed example')
    problems.push(...checkSelectedCoachEvidence(exhausted, checked).errors)
    exhaustedCheck = true
  }
  const row = { key, stage: position.stage, source: position.source, seed: state.seed, elapsedMs, higherMs,
    recommendation: selectedType, authoritativeReadyRecommendation: ready.recommendedDiscard === undefined ? null : typeIdOfInstance(ready.recommendedDiscard),
    ...(baseline ? { before: { elapsedMs: baselineMs, partial: baseline.scoreBudgetReached, scored: baseline.scoredTargets,
      recommendation: baseline.recommendedDiscard === undefined ? null : typeIdOfInstance(baseline.recommendedDiscard) } } : {}),
    legalWinPriority: !!ready.currentWin, scored: normal.scoredTargets, reachable: normal.reachableTargets,
    partial: normal.scoreBudgetReached, higherPartial: diagnostic.scoreBudgetReached, higherRecommendation: highType,
    comparisonComplete: !!diagnostic.diagnostics?.scoringComplete, melds: state.players[0].hand.melds.length, expectedStructure: position.expectedStructure,
    missedViableAlternatives: missedViableAlternatives.map(plan => ({ key: plan.key, distance: plan.distance, methodSupport: plan.methodSupport })),
    scoredScenarioWork: normal.diagnostics?.scoredScenarioWork, higherScored: diagnostic.scoredTargets,
    disagreement, missedCloser, examplesChecked: evidence.examples, scenariosRescored: evidence.scenarios, exhaustedCheck, contextContrasts,
    plans: normal.plans?.map(plan => ({ name: plan.fanMatches.map(fan => FAN_REGISTRY[fan.fanId]!.name).join(' + '), shape: plan.shape, distance: plan.distance, methodSupport: plan.methodSupport })), problems,
  }
  rows.push(row); errors += problems.length
  if (problems.length || missedCloser || disagreement === 'different-supported-tradeoff') {
    const publicPosition = { key, seed: state.seed, phase: state.phase, currentSeat: state.currentSeat, prevailingWind: state.prevailingWind, dealerSeat: state.dealerSeat, wallRemaining: state.wall.backIndex - state.wall.frontIndex + 1,
      players: state.players.map(player => ({ seat: player.seat, wind: player.seatWind, concealed: player.seat === 0 ? player.hand.concealedTiles : undefined, melds: player.hand.melds.filter(meld => player.seat === 0 || meld.exposure === 'exposed'), discards: player.discards, flowers: player.hand.flowers })) }
    await mkdir(savedPositions, { recursive: true })
    await writeFile(resolve(savedPositions, `${key}.json`), JSON.stringify({ row, publicPosition, reproduce: `npm run coach:audit --workspace=@mahjong-mcr/validation -- --release ${fresh ? '--fresh ' : ''}--games=${games} --case=${key}` }, null, 2))
  }
  console.log(`${key}: ${selectedType} / ${highType}; ${elapsedMs.toFixed(0)}ms; ${problems.length ? problems.join('; ') : 'evidence OK'}`)
}
const percentile = (fraction: number) => timings.toSorted((a, b) => a - b)[Math.ceil(timings.length * fraction) - 1]
const report = { created: new Date().toISOString(), profile: release ? 'release' : 'quick', hardware: { cpu: cpus()[0]?.model, logicalCpus: cpus().length, node: process.version },
  ...(fresh ? { fresh: true, seeds: { development: FRESH_DEVELOPMENT_SEED, evaluation: FRESH_EVALUATION_SEED }, construction: 'New seeded legal play plus generated winning structures with physical tile removals/replacements; original regressions run separately.' } : {}),
  note: 'Higher-budget disagreement is coverage evidence, not proof of optimal play. Hidden invariance and score reconstruction are independent checks; scorer rule correctness is checked separately against rulebook fixtures and MahjongGB.',
  positions: rows.length, errors, medianMs: percentile(.5), p95Ms: percentile(.95), partialResults: rows.filter(row => row.partial).length,
  changedRecommendations: rows.filter(row => row.recommendation !== row.higherRecommendation).length, ties: rows.filter(row => row.disagreement === 'tie').length,
  positionsWithMissedAlternatives: rows.filter(row => (row.missedViableAlternatives as unknown[]).length > 0).length,
  completeComparisons: rows.filter(row => row.comparisonComplete).length,
  missedCloser: rows.filter(row => row.missedCloser).length, rows }
await writeFile(output, `${JSON.stringify(report, null, 2)}\n`)
console.log(JSON.stringify({ output, positions: report.positions, errors, medianMs: report.medianMs, p95Ms: report.p95Ms, partial: report.partialResults, missedCloser: report.missedCloser }))
if (errors || report.missedCloser) process.exitCode = 1

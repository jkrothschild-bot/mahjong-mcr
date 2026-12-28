import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mulberry32, nextSeed } from '../../packages/engine/src/rng.js'
import { scoreHand, scoreHandCandidates, type ScoreHandParams } from '../../packages/engine/src/scoring/score-hand.js'
import { computeSettlement } from '../../packages/engine/src/scoring/settlement.js'
import { FAN_REGISTRY } from '../../packages/engine/src/scoring/registry.js'
import { runTargetedGenerators } from './generators/targeted.js'
import { generateStandardHand } from './generators/standard.js'
import { generateSevenPairsHand } from './generators/seven-pairs.js'
import { generateThirteenOrphansHand } from './generators/thirteen-orphans.js'
import { buildPmgbInput } from './build-pmgb-input.js'
import type { GeneratedCase } from './case-types.js'
import { typeIdOfInstance } from '../../packages/engine/src/tiles.js'

const args = process.argv.slice(2)
const option = (name: string, fallback: string) => args.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback
const count = Number(option('count', '1200'))
const seed = Number(option('seed', '20260805'))
const directory = resolve(option('output', 'coach-scoring-audit.latest.local'))
const baselinePath = option('baseline', '')
const baseline = baselinePath ? await import(pathToFileURL(resolve(baselinePath)).href) as { scoreHand: typeof scoreHand } : undefined
const rng = mulberry32(seed)
const hands: GeneratedCase[] = runTargetedGenerators(seed)
while (hands.length < count) {
  const handSeed = nextSeed(rng)
  const handRng = mulberry32(handSeed)
  const roll = handRng.next()
  hands.push(roll < .85 ? generateStandardHand(handSeed, handRng, { preferHonorSets: roll > .55 }) : roll < .95 ? generateSevenPairsHand(handSeed, handRng) : generateThirteenOrphansHand(handSeed, handRng))
}
const covered = new Map<number, string>()
const failures: { seed: number; label: string; context: string }[] = []
const cases = []
const methodCases = []
let infeasibleMethodContexts = 0
let scenarios = 0
for (const hand of hands) {
  const variations: [string, ScoreHandParams][] = [['original', hand], ...(['discard', 'selfDraw', 'robKong'] as const).map(method => [method, {
    ...hand, winMethod: method, isLastTileOfWall: false, isLastDiscardOfGame: false, wonOnKongReplacement: false,
  }] as [string, ScoreHandParams])]
  for (const [context, params] of variations) {
    const result = scoreHand(params)
    const contextHand = { ...hand, ...params, winningTile: hand.winningTile }
    // An opponent needs the other three copies to offer an added kong.
    // Keep all context calls for scorer path coverage, but never present
    // a physically impossible method as an independent rules discrepancy.
    const feasibleMethod = params.winMethod !== 'robKong' || ![...hand.concealedTiles, ...hand.melds.flatMap(meld => meld.tiles)]
      .some(tile => tile !== hand.winningTile && typeIdOfInstance(tile) === typeIdOfInstance(hand.winningTile))
    if (feasibleMethod) methodCases.push({ seed: hand.seed, label: `${hand.label}/${context}`, input: contextHand,
      winningTileType: typeIdOfInstance(hand.winningTile), ours: result,
      alternatives: scoreHandCandidates(params), pmgb: buildPmgbInput(contextHand) })
    else infeasibleMethodContexts++
    for (const fan of result.fanMatches) if (!covered.has(fan.fanId)) covered.set(fan.fanId, `${hand.seed}/${hand.label}/${context}`)
    if (baseline && JSON.stringify(result) !== JSON.stringify(baseline.scoreHand(params))) failures.push({ seed: hand.seed, label: hand.label, context })
    scenarios++
  }
  cases.push({ seed: hand.seed, label: hand.label, input: hand, winningTileType: typeIdOfInstance(hand.winningTile), ours: scoreHand(hand), alternatives: scoreHandCandidates(hand), pmgb: buildPmgbInput(hand) })
}
// Fan81 lives in settlement, not in scoreHand's qualifying basic points.
for (const winMethod of ['discard', 'selfDraw', 'robKong'] as const) for (let flowers = 0; flowers <= 8; flowers++) {
  const result = computeSettlement({ winnerSeat: 0, discarderSeat: 1, basicPoints: 7, flowerPoints: flowers, winMethod })
  const expected = winMethod === 'selfDraw' ? 3 * (15 + flowers) : 31 + flowers
  if (result.basicPoints !== 7 || result.payments[0] !== expected || Object.values(result.payments).reduce((a, b) => a + b, 0) !== 0) failures.push({ seed: 0, label: 'flower settlement', context: `${winMethod}/${flowers}` })
}
covered.set(81, 'settlement: 0..8 flowers × discard/selfDraw/robKong; basicPoints stays7')
const uncovered = Object.values(FAN_REGISTRY).filter(fan => !covered.has(fan.id)).map(fan => fan.id)
await mkdir(directory, { recursive: true })
await mkdir(resolve(directory, 'cases'), { recursive: true })
await writeFile(resolve(directory, 'cases', 'cases.json'), JSON.stringify({ cases }, null, 2))
await mkdir(resolve(directory, 'method-cases'), { recursive: true })
await writeFile(resolve(directory, 'method-cases', 'cases.json'), JSON.stringify({ cases: methodCases }, null, 2))
const report = { seed, hands: hands.length, scenarios, flowers: 27, covered: Object.fromEntries(covered), uncovered, failures,
  independentScenarios: methodCases.length,
  infeasibleMethodContexts,
  note: 'All81 paths execute with positive evidence, flowers separately. Compare cases/ for the original sample and method-cases/ for all four context variants. Baseline equality is optional preservation evidence, not independent rule correctness. Context variants exercise scoring methods; they do not claim every hypothetical event is reachable in that game.' }
await writeFile(resolve(directory, 'report.json'), JSON.stringify(report, null, 2))
console.log(JSON.stringify({ directory, hands: hands.length, scenarios, fansCovered: covered.size, uncovered, failures: failures.length }))
if (uncovered.length || failures.length) process.exitCode = 1

import { describe, expect, it } from 'vitest'
import { analyzePreTenpai } from '../pre-tenpai.js'
import { coachAuditPositions, targetedCoachPositions } from '../testing/coach-audit-corpus.js'
import { supportFor } from './scoring-plans.js'
import { generateAllKnittedTargets } from './generate-targets.js'
import { countsFromInstances } from './tile-counts.js'
import { representativePreTenpaiStates } from '../testing/pre-tenpai-corpus.js'
import { typeIdOfInstance } from '../tiles.js'

describe('plan-specific evidence and reusable templates', () => {
  it.each(['evaluation-play-1765452-middle', 'evaluation-play-1773371-middle'])('refines unverified closer structures despite a clear scored leader: %s', key => {
    const state = coachAuditPositions('evaluation', 12).find(position => position.key === key)!.state
    const normal = analyzePreTenpai(state, 0)
    expect(normal.discards[0]!.nearestQualifyingDistance).toBeLessThanOrEqual(4)
    expect(normal.scoredTargets).toBeGreaterThan(40)
    expect(normal.diagnostics!.scoredScenarioWork).toBeLessThanOrEqual(2048)
  }, 30000)
  it('uses bounded extra work to resolve the saved close availability comparison', () => {
    const state = coachAuditPositions('development', 3).find(position => position.key === 'development-play-925839-late')!.state
    const normal = analyzePreTenpai(state, 0)
    const larger = analyzePreTenpai(state, 0, { scoreBudget: 384 })
    expect(typeIdOfInstance(normal.recommendedDiscard!)).toBe('B9')
    expect(normal.recommendedDiscard).toBe(larger.recommendedDiscard)
    expect(normal.discards[0]!.nearestQualifyingDistance).toBe(4)
    expect(normal.discards[0]!.quality!.robustCopies).toBeGreaterThan(19)
    expect(normal.diagnostics!.scoredScenarioWork).toBeLessThanOrEqual(2048)
    expect(normal.scoreBudgetReached).toBe(true)
  }, 30000)
  it('retains production evidence when a diagnostic adds scoring work', () => {
    const state = representativePreTenpaiStates()[0]!.state
    const normal = analyzePreTenpai(state, 0, { includeDiscardExamples: true })
    const larger = analyzePreTenpai(state, 0, { scoreBudget: 256, includeDiscardExamples: true })
    const keys = (value: typeof normal) => new Set(value.discardExamples!.flatMap(item => item.examples.map(example => JSON.stringify(example.targetCounts))))
    const before = keys(normal), after = keys(larger)
    expect([...before].every(key => after.has(key))).toBe(true)
    expect(after.size).toBeGreaterThan(before.size)
    expect(normal.diagnostics!.scoredScenarioWork).toBeLessThanOrEqual(2048)
    expect(normal.scoredTargets).toBeLessThanOrEqual(160)
  }, 30000)
  it('does not borrow a qualifying method from a different awarded combination', () => {
    const state = targetedCoachPositions().find(position => position.key === 'below-eight-nearby')!.state
    const analysis = analyzePreTenpai(state, 0, { scoreBudget: 'all' })
    const melded = analysis.plans!.find(plan => plan.fanMatches.some(fan => fan.fanId === 53))!
    expect(melded).toBeDefined()
    expect(melded.methodSupport).toBe('discardOnly')
    expect(melded.robustCopies).toBe(0)
    for (const example of melded.examples) {
      expect(example.scenarios.some(scenario => scenario.winMethod === 'selfDraw' && scenario.basicPoints >= 8)).toBe(true)
      expect(example.scenarios.filter(scenario => scenario.supportsPlan).every(scenario => scenario.winMethod === 'discard')).toBe(true)
      expect(supportFor(example)).toBe('discardOnly')
    }
  })

  it('recomputes template distances for each hand and cannot leak caller mutation', () => {
    const positions = targetedCoachPositions()
    const first = countsFromInstances(positions.find(position => position.key === 'honors-knitted')!.state.players[0].hand.concealedTiles)
    const second = countsFromInstances(positions.find(position => position.key === 'knitted-straight')!.state.players[0].hand.concealedTiles)
    const baseline = generateAllKnittedTargets(first, 0)
    const next = generateAllKnittedTargets(second, 0)
    expect(next.map(target => target.distance)).not.toEqual(baseline.map(target => target.distance))
    baseline[0]!.counts.C1 = 99
    expect(generateAllKnittedTargets(first, 0)[0]!.counts.C1).not.toBe(99)
  })
})

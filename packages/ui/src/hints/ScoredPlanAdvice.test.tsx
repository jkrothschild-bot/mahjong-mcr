import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { analyzePreTenpai } from '@mahjong-mcr/engine'
import { mixedChowsCoachState, targetedCoachPositions } from '../../../engine/src/testing/coach-audit-corpus.js'
import { StrategicBestMove } from './StrategicAdvice.js'
import { StrategicHandPlan, StrategicScoring } from './StrategicViews.js'
import { handCounts, retainedBlocks, scoringPlanName } from './strategicPresentation.js'
import { strategicFallback } from './strategicFallback.js'

describe('shared scored plans across the five hand structures', () => {
  it.each(['standard', 'sevenPairs', 'thirteenOrphans', 'honorsAndKnittedTiles', 'knittedStraight'] as const)('explains actual engine evidence for %s', shape => {
    const position = targetedCoachPositions().find(item => item.expectedStructure === shape)!
    const analysis = analyzePreTenpai(position.state, 0)
    const originalAnalysis = JSON.stringify(analysis)
    const plans = analysis.plans!
    expect(plans.length).toBeGreaterThan(0)
    expect(plans.some(plan => plan.shape === shape)).toBe(true)
    for (const plan of plans) expect(plan.examples.some(example => example.scenarios.some(scenario => scenario.basicPoints >= 8))).toBe(true)

    const view = render(<StrategicBestMove analysis={analysis} hand={position.state.players[0].hand} />)
    const advice = screen.getByTestId('strategic-best-move')
    const expected = plans.slice(0, 2).map(scoringPlanName)
    expect(within(advice).getAllByTestId('advice-scoring-plan').map(item => item.querySelector('p')!.textContent)).toEqual(expected)
    expect(advice).toHaveTextContent('Look for')
    expect(within(advice).queryByRole('region', { name: 'Five winning structures' })).not.toBeInTheDocument()

    view.rerender(<StrategicHandPlan analysis={analysis} hand={position.state.players[0].hand} />)
    expect(screen.getByTestId('strategic-hand-plan')).toHaveTextContent(expected[0]!)
    const fallback = strategicFallback(analysis)
    if (fallback) {
      const retained = handCounts(position.state.players[0].hand, analysis.recommendedDiscard)
      retained[fallback.draw] = (retained[fallback.draw] ?? 0) + 1
      // Independently subtract the projected held tiles from the actual
      // scored target. The explanation must preserve every needed copy.
      const target = fallback.example.targetCounts!
      expect(target).toBeDefined()
      const missing = target.map(tile => ({ type: tile.type, count: Math.max(0, tile.count - (retained[tile.type] ?? 0)) }))
        .filter(tile => tile.count > 0)
      expect(missing.toSorted((a, b) => a.type.localeCompare(b.type))).toEqual(fallback.remaining.map(({ type, count }) => ({ type, count })).toSorted((a, b) => a.type.localeCompare(b.type)))
      expect(fallback.distance).toBeLessThanOrEqual(fallback.mainDistance)
      expect(screen.getByTestId('strategic-fallback')).toHaveTextContent(scoringPlanName(fallback.plan))
    } else expect(screen.queryByTestId('strategic-fallback')).not.toBeInTheDocument()
    expect(JSON.stringify(analysis)).toBe(originalAnalysis)
    const example = plans[0]!.examples[0]!
    const blocks = retainedBlocks(example)
    if (blocks.length > 0) {
      const retained = new Map<string, number>()
      for (const block of blocks) for (const tile of block.retained) retained.set(tile.type, (retained.get(tile.type) ?? 0) + tile.count)
      expect(Object.fromEntries(retained)).toEqual(Object.fromEntries(example.retainedTiles.map(tile => [tile.type, tile.count])))
      expect(screen.getByRole('region', { name: 'One scored arrangement' })).toBeInTheDocument()
    }

    view.rerender(<StrategicScoring analysis={analysis} />)
    const primary = screen.getByLabelText('Primary scoring plans')
    expect(within(primary).getAllByTestId('scoring-plan').map(item => item.querySelector('h5')!.textContent)).toEqual(expected)
    for (const card of within(primary).getAllByTestId('scoring-plan')) {
      const cells = within(card).getAllByRole('cell')
      expect(cells).toHaveLength(2)
      expect(cells.some(cell => /At least 8/.test(cell.textContent ?? ''))).toBe(true)
    }
  }, 30000)

  it('surfaces scoring ideas on the mixed-chows replay without a shape-only recommendation', () => {
    const state = mixedChowsCoachState()
    const analysis = analyzePreTenpai(state, 0)
    const plans = analysis.plans!
    expect(plans.some(plan => plan.fanMatches.some(fan => fan.fanId === 39))).toBe(true)
    expect(plans.some(plan => plan.fanMatches.some(fan => fan.fanId === 51))).toBe(true)
    const view = render(<StrategicBestMove analysis={analysis} hand={state.players[0].hand} />)
    expect(screen.getByTestId('strategic-best-move')).not.toHaveTextContent('Aim for Four groups and a pair')
    for (const plan of plans.slice(0, 2)) expect(screen.getByTestId('strategic-best-move')).toHaveTextContent(scoringPlanName(plan))
    expect(screen.getByTestId('strategic-best-move')).not.toHaveTextContent('Release this tile while keeping')
    const fallback = strategicFallback(analysis)!
    expect(fallback).toBeDefined()
    expect(fallback.plan.shape).toBe('standard')
    expect(fallback.plan.key).not.toBe(plans[0]!.key)
    view.rerender(<StrategicHandPlan analysis={analysis} hand={state.players[0].hand} />)
    expect(screen.getByTestId('strategic-fallback')).toHaveTextContent('Another scoring combination within Four groups and a pair')
    expect(screen.getByTestId('strategic-fallback')).toHaveTextContent(scoringPlanName(fallback.plan))
  }, 30000)

  it('does not turn a structural or incomplete plan payload into a supported score claim', () => {
    const analysis = analyzePreTenpai(mixedChowsCoachState(), 0)
    const unproved = { ...analysis, plans: analysis.plans!.map(plan => ({ ...plan, examples: [] })), scoredExamples: [] }
    const view = render(<StrategicScoring analysis={unproved} />)
    expect(screen.queryByTestId('scoring-plan')).not.toBeInTheDocument()
    expect(screen.getByText('No eight-point finish verified yet')).toBeInTheDocument()
    expect(screen.getByText(/Unchecked finishes remain unknown/)).toBeInTheDocument()
    const unrelated = { ...analysis, plans: analysis.plans!.map(plan => ({ ...plan,
      examples: plan.examples.map(example => ({ ...example, scenarios: example.scenarios.map(scenario => ({ ...scenario, supportsPlan: false })) })),
    })) }
    view.rerender(<StrategicScoring analysis={unrelated} />)
    expect(screen.queryByTestId('scoring-plan')).not.toBeInTheDocument()
  }, 30000)

  it('distinguishes a qualifying counterpart method that uses another combination', () => {
    const state = targetedCoachPositions().find(position => position.key === 'below-eight-nearby')!.state
    const analysis = analyzePreTenpai(state, 0, { scoreBudget: 'all' })
    const melded = analysis.plans!.find(plan => plan.fanMatches.some(fan => fan.fanId === 53))!
    const focused = { ...analysis, plans: [melded] }
    const view = render(<StrategicBestMove analysis={focused} hand={state.players[0].hand} />)
    expect(screen.getByTestId('strategic-best-move')).toHaveTextContent('The shown combination uses a discard win.')
    view.rerender(<StrategicScoring analysis={focused} />)
    const card = screen.getByTestId('scoring-plan')
    expect(within(card).getByText('Qualifies via another pattern')).toBeInTheDocument()
    expect(within(card).getAllByRole('cell').every(cell => /points/.test(cell.textContent ?? ''))).toBe(true)
  })
})

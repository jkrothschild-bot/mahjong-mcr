import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { analyzePreTenpai } from '@mahjong-mcr/engine'
import { mixedChowsCoachState, targetedCoachPositions } from '../../../engine/src/testing/coach-audit-corpus.js'
import { buildScoringCoachState } from '../../../engine/src/testing/scoring-coach-fixtures.js'
import { StrategicBestMove } from './StrategicAdvice.js'
import { StrategicHandPlan, StrategicScoring } from './StrategicViews.js'
import { featuredPlans, handCounts, retainedBlocks, scoringPlanName } from './strategicPresentation.js'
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
    const expected = featuredPlans(analysis).map(scoringPlanName)
    expect(within(advice).getAllByTestId('advice-scoring-plan').map(item => item.querySelector('p')!.textContent)).toEqual(expected)
    expect(advice).toHaveTextContent('Collect')
    expect(advice).toHaveTextContent('before flowers')
    if (plans[0]!.claimInvalidates) {
      expect(advice).toHaveTextContent(/Keep it closed|No more melds/)
    }
    expect(within(advice).queryByRole('region', { name: 'Five winning structures' })).not.toBeInTheDocument()

    view.rerender(<StrategicHandPlan analysis={analysis} hand={position.state.players[0].hand} />)
    expect(screen.getByTestId('strategic-hand-plan')).toHaveTextContent(expected[0]!)
    const arrangement = screen.getByRole('region', { name: 'One scored arrangement' })
    expect(within(arrangement).getAllByRole('img')).toHaveLength(14)
    expect(arrangement.querySelectorAll('[data-missing="true"]')).toHaveLength(plans[0]!.distance)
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

  it('explains the North hand using the actual ranked finishes and their winning tiles', () => {
    const state = buildScoringCoachState({
      key: 'advice-straight', seat: 'north', round: 'east',
      hand: 'C1 C7 C8 C8 C8 D4 D5 D6 D7 B2 B3 WW WN DR',
      exposed: [], publicExtra: 'D9 WN', checks: [],
    })
    const analysis = analyzePreTenpai(state, 0)
    const view = render(<StrategicBestMove analysis={analysis} hand={state.players[0].hand} />)
    const [main, alternative] = screen.getAllByTestId('advice-scoring-plan')
    expect(main).toHaveTextContent('All Chows + All Simples + Mixed Double Chow + Short Straight')
    expect(main).toHaveTextContent(/Discard win 8 points\s*Self-draw 10 points/)
    expect(main).toHaveTextContent('Keep concealed')
    expect(alternative).toHaveTextContent('Mixed Straight + All Chows + Mixed Double Chow')
    expect(alternative).toHaveTextContent(/Discard win 14 points\s*Self-draw 16 points/)
    expect(alternative).toHaveTextContent('With 2 Characters last')
    expect(alternative).toHaveTextContent('Build the straight with 9 Characters; 1 Bamboo')
    expect(alternative).toHaveTextContent('Mixed Straight reaches 8')
    expect(alternative).toHaveTextContent('matching chow')
    for (const card of [main, alternative]) expect(card).toHaveTextContent('4 more tiles needed')
    expect(analysis.plans![1]!.examples[0]!.missingTiles.map(tile => tile.type)).toEqual(['C2', 'C3', 'C9', 'B1'])
    view.rerender(<StrategicHandPlan analysis={analysis} hand={state.players[0].hand} />)
    const plan = screen.getByTestId('strategic-hand-plan')
    expect(plan).toHaveTextContent('Pass on meld claims')
    fireEvent.click(screen.getByText('When to consider another strategy'))
    fireEvent.click(screen.getByRole('button', { name: /Another arrangement/ }))
    expect(plan.querySelector('details')!.open).toBe(false)
    expect(plan.querySelector('[data-tile="D8"][data-missing="true"]')).toBeInTheDocument()
    expect(plan.querySelector('[data-tile="D2"][data-missing="true"]')).not.toBeInTheDocument()
    fireEvent.click(screen.getByText('When to consider another strategy'))
    fireEvent.click(screen.getByRole('button', { name: /View alternative arrangement/ }))
    expect(plan).not.toHaveTextContent('Pass on meld claims')
    expect(plan).not.toHaveTextContent('reaches 8')
  })

  it('shows the West hand with one verified collection per plan and a switchable target', () => {
    const state = buildScoringCoachState({
      key: 'advice-west', seat: 'west', round: 'east',
      hand: 'C2 C4 C4 C5 C6 C7 D2 D2 D2 B1 B3 B5 B8 B9',
      exposed: [], publicExtra: '', checks: [],
    })
    const analysis = analyzePreTenpai(state, 0)
    const hand = state.players[0].hand
    const view = render(<StrategicBestMove analysis={analysis} hand={hand} />)
    const cards = screen.getAllByTestId('advice-scoring-plan')
    expect(cards[0]).toHaveTextContent('Self-draw 8 points')
    expect(cards[0]).toHaveTextContent('Discard win scores 6 (below 8)')
    expect(cards[0]).toHaveTextContent('With 4 Bamboo or 7 Bamboo last')
    expect(cards[1]).toHaveTextContent('Two Concealed Pungs + All Simples')
    expect(cards[1]).toHaveTextContent('Self-draw 8 points')
    const targets = cards.map(card => [...card.querySelectorAll('[data-tile]')].map(tile => tile.getAttribute('data-tile')))
    expect(targets).toEqual([['B4', 'B6', 'B7'], ['C2', 'C4', 'B4']])
    expect(within(screen.getByLabelText('Useful for both plans')).getByRole('img', { name: '4 Bamboo' })).toBeVisible()
    view.rerender(<StrategicHandPlan analysis={analysis} hand={hand} />)
    for (const index of [0, 1]) {
      if (index === 1) {
        fireEvent.click(screen.getByText('When to consider another strategy'))
        fireEvent.click(screen.getByRole('button', { name: /View the alternative from Advice/ }))
        expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent(scoringPlanName(featuredPlans(analysis)[1]!))
      }
      const arrangement = screen.getByRole('region', { name: 'One scored arrangement' })
      expect([...arrangement.querySelectorAll('[data-missing="true"]')].map(tile => tile.getAttribute('data-tile')).sort()).toEqual(targets[index]!.sort())
      expect(arrangement.querySelectorAll('[data-missing="false"]')).toHaveLength(11)
      expect(within(screen.getByLabelText('Surplus tiles')).getAllByRole('img')).toHaveLength(2)
    }
    view.rerender(<StrategicScoring analysis={analysis} />)
    const scoring = screen.getByLabelText('Primary scoring plans')
    expect(within(scoring).getAllByRole('list', { name: 'Self-draw fan contributions' })[0]).toBeVisible()
    expect(within(scoring).getAllByRole('cell')[1]).toHaveTextContent('8 points')
  })

  it('keeps all four declared kong tiles outside the concealed groups', () => {
    const state = targetedCoachPositions().find(position => position.key === 'exposed-kong')!.state
    const analysis = analyzePreTenpai(state, 0)
    render(<StrategicHandPlan analysis={analysis} hand={state.players[0].hand} />)
    const arrangement = screen.getByRole('region', { name: 'One scored arrangement' })
    expect(within(arrangement).getAllByRole('img')).toHaveLength(15)
    expect(arrangement.querySelectorAll('[data-tile="D4"][data-missing="false"]')).toHaveLength(4)
    expect(arrangement).toHaveTextContent('Exposed kong')
  })

  it('surfaces scoring ideas on the mixed-chows replay without a shape-only recommendation', () => {
    const state = mixedChowsCoachState()
    const analysis = analyzePreTenpai(state, 0)
    const plans = analysis.plans!
    expect(plans.some(plan => plan.fanMatches.some(fan => fan.fanId === 39))).toBe(true)
    expect(plans.some(plan => plan.fanMatches.some(fan => fan.fanId === 51))).toBe(true)
    const view = render(<StrategicBestMove analysis={analysis} hand={state.players[0].hand} />)
    expect(screen.getByTestId('strategic-best-move')).not.toHaveTextContent('Aim for Four groups and a pair')
    for (const plan of featuredPlans(analysis)) expect(screen.getByTestId('strategic-best-move')).toHaveTextContent(scoringPlanName(plan))
    expect(screen.getByTestId('strategic-best-move')).not.toHaveTextContent('Release this tile while keeping')
    const fallback = strategicFallback(analysis)!
    expect(fallback).toBeDefined()
    expect(fallback.plan.shape).toBe('standard')
    expect(fallback.plan.key).not.toBe(plans[0]!.key)
    view.rerender(<StrategicHandPlan analysis={analysis} hand={state.players[0].hand} />)
    const guidance = screen.getByTestId('strategic-fallback')
    expect(guidance).toHaveTextContent(scoringPlanName(fallback.plan))
    fireEvent.click(screen.getByText('When to consider another strategy'))
    fireEvent.click(within(guidance).getByRole('button', { name: 'View alternative arrangement' }))
    const missing = screen.getByRole('region', { name: 'One scored arrangement' }).querySelectorAll<HTMLElement>('[data-missing="true"]')
    expect([...missing].map(tile => tile.dataset.tile).sort()).toEqual(
      fallback.example.missingTiles.flatMap(tile => Array(tile.count).fill(tile.type)).sort())
    fireEvent.click(screen.getByText('When to consider another strategy'))
    fireEvent.click(screen.getByRole('button', { name: /View main plan/ }))
    expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent(scoringPlanName(plans[0]!))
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
    expect(screen.getByTestId('strategic-best-move')).toHaveTextContent('Melded Hand needs four exposed groups and a discard win')
    expect(screen.getByTestId('strategic-best-move')).toHaveTextContent('another pattern')
    view.rerender(<StrategicScoring analysis={focused} />)
    const card = screen.getByTestId('scoring-plan')
    expect(within(card).getByText('Qualifies via another pattern')).toBeInTheDocument()
    expect(within(card).getAllByRole('cell').every(cell => /points/.test(cell.textContent ?? ''))).toBe(true)
  })
})

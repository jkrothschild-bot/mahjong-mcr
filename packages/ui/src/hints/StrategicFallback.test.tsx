import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { buildDeck, typeIdOfInstance, type Hand, type PreTenpaiAnalysis, type StrategicScoringPlan, type TileTypeId } from '@mahjong-mcr/engine'
import { StrategicHandPlan } from './StrategicViews.js'
import { featuredPlans, scoringPlanName } from './strategicPresentation.js'
import { strategicFallback } from './strategicFallback.js'

type Shape = StrategicScoringPlan['shape']
type TileNeed = [TileTypeId, number?, number?]
const shapes: Shape[] = ['standard', 'sevenPairs', 'thirteenOrphans', 'honorsAndKnittedTiles', 'knittedStraight']

// UI-boundary evidence fixtures exercise the selection policy, not scoring
// legality. Real-engine evidence across all five shapes is tested separately
// in ScoredPlanAdvice.test.tsx. No application code imports these fixtures.
function plan(needs: TileNeed[], fanId = 39, shape: Shape = 'standard'): StrategicScoringPlan {
  const missingTiles = needs.map(([type, count = 1, unseen = 4]) => ({ type, count, unseen }))
  const fanMatches = [{ fanId, count: 1 }]
  const distance = missingTiles.reduce((sum, tile) => sum + tile.count, 0)
  return {
    key: `${shape}:${fanId}`, shape, fanMatches, distance, missingTiles, retainedTiles: [],
    usefulTiles: missingTiles.map(({ type, unseen }) => ({ type, unseen })),
    examples: [{ shape, distance, retainedTiles: [], missingTiles, scenarios: missingTiles.flatMap(tile =>
      (['discard', 'selfDraw'] as const).map(winMethod => ({ winMethod, winningTileType: tile.type, basicPoints: 12, fanMatches, supportsPlan: true }))) }],
    claimInvalidates: shape !== 'standard', requiresConcealmentPoints: false, claimConstraint: 'recheckScore',
    methodSupport: 'bothMethods', coverage: 'partial', robustCopies: 8, qualifyingCopies: 8, bottleneck: 0.25,
  }
}

function analysis(...plans: StrategicScoringPlan[]): PreTenpaiAnalysis {
  return {
    recommendedDiscard: 0, discards: [{ tile: 0, tileType: 'C1', nearestQualifyingDistance: 2,
      nearestQualifyingExamples: 1, nearestQualifyingUsefulCopies: 8, flexibility: 0,
      routes: shapes.map(shape => ({ shape, distance: shape === plans[0]?.shape ? plans[0].distance : 1,
        distanceEvidence: 'structuralEstimate', usefulTiles: [{ type: 'B9', unseen: 4 }],
        supportingTiles: [], missingTiles: [], completedExamples: 0, claimInvalidates: false })),
    }], plans, scoredExamples: [], searchDepth: 5,
    scoredTargets: 2, generatedTargets: 10, reachableTargets: 10, scoreBudgetReached: true, generationBounded: true, assumptions: '',
  }
}

it('offers a flexible finish one tile farther away but keeps distant options out of Advice', () => {
  const main = plan([['C1'], ['C2']])
  const similar = plan([['B1'], ['B2']], 51)
  for (const option of [main, similar]) {
    option.methodSupport = 'selfDrawOnly'
    option.examples[0]!.scenarios = option.examples[0]!.scenarios.filter(s => s.winMethod === 'selfDraw')
  }
  const distant = plan([['B4'], ['B5'], ['B6'], ['B7']], 28)
  const flexible = plan([['C5'], ['C6'], ['C7']], 41)
  expect(featuredPlans(analysis(main, similar, distant, flexible))).toEqual([main, flexible])
  expect(featuredPlans(analysis(main, similar, distant))).toEqual([main, similar])
})

const mainPlan = () => plan([['C1'], ['C2']])
const methodOnly = (value: StrategicScoringPlan, method: 'discard' | 'selfDraw') => {
  value.examples[0]!.scenarios = value.examples[0]!.scenarios.filter(scenario => scenario.winMethod === method)
  return value
}

describe('evidence-based Hand plan fallback', () => {
  it('omits nearby unscored structures rather than recommending the closest route', () => {
    const value = analysis(mainPlan())
    render(<StrategicHandPlan analysis={value} />)
    expect(strategicFallback(value)).toBeUndefined()
    expect(screen.queryByTestId('strategic-fallback')).not.toBeInTheDocument()
    expect(screen.queryByText('If the tiles don’t come')).not.toBeInTheDocument()
    expect(screen.queryByText('Another supported scoring plan')).not.toBeInTheDocument()
  })

  it('offers a supported alternative without a switch prompt when both plans benefit from the same draws', () => {
    const alternative = plan([['C1'], ['C2']], 51)
    render(<StrategicHandPlan analysis={analysis(mainPlan(), alternative)} />)
    fireEvent.click(screen.getByText('When to consider another strategy'))
    expect(screen.queryByTestId('strategic-fallback')).not.toBeInTheDocument()
    expect(screen.queryByText(/If you draw/)).not.toBeInTheDocument()
    const button = screen.getByRole('button', { name: /View alternative arrangement/ })
    expect(button).toHaveTextContent(scoringPlanName(alternative))
    fireEvent.click(button)
    expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent(scoringPlanName(alternative))
  })

  it('omits a verified high-scoring alternative that still needs too many draws', () => {
    const alternative = plan([['B1'], ['B2'], ['B3'], ['B4']], 51, 'sevenPairs')
    alternative.examples[0]!.scenarios.forEach(scenario => { scenario.basicPoints = 88 })
    expect(strategicFallback(analysis(mainPlan(), alternative))).toBeUndefined()
  })

  it('requires a draw that improves the alternative relative to every checked main finish', () => {
    const main = mainPlan()
    const anotherMain = plan([['B1'], ['B2']]).examples[0]!
    main.examples.push(anotherMain)
    // B1/B2 look different from the main representative, but another main
    // finish advances too. That is not a reason to change strategy.
    expect(strategicFallback(analysis(main, plan([['B1'], ['B2']], 51)))).toBeUndefined()
  })

  it('does not call a scoring variant already in the displayed collection task a strategy change', () => {
    const main = mainPlan()
    const alternative = plan([['B1'], ['B2']], 51)
    const value = analysis(main, alternative)
    value.scoredExamples = [main.examples[0]!, alternative.examples[0]!]
    expect(strategicFallback(value)).toBeUndefined()
  })

  it('considers scoring combinations within the same structure and explains a concrete pivot', () => {
    const alternative = plan([['B1'], ['B2'], ['B3']], 51)
    const value = analysis(mainPlan(), alternative)
    const before = JSON.stringify(value)
    const fallback = strategicFallback(value)!
    expect(fallback.plan).toBe(alternative)
    expect(fallback.distance).toBe(fallback.mainDistance)
    render(<StrategicHandPlan analysis={value} />)
    const explanation = screen.getByTestId('strategic-fallback')
    expect(explanation).toHaveTextContent(scoringPlanName(alternative))
    expect(explanation).toHaveTextContent('If you draw 1 Bamboo')
    expect(explanation).toHaveTextContent('Both plans would need 2 more tiles')
    const needed = within(explanation).getByLabelText('Tiles to collect after the draw')
    expect(within(needed).getAllByRole('img').map(tile => tile.dataset.tile)).toEqual(['B2', 'B3'])
    expect(within(explanation).getByRole('img', { name: '1 Bamboo' })).toHaveAttribute('title', '1 Bamboo · 4 unseen copies')
    expect(explanation).not.toHaveTextContent('useful copies')
    expect(explanation).not.toHaveTextContent('Then collect 2, 3 Bamboo')
    expect(JSON.stringify(value)).toBe(before)
    expect(strategicFallback(value)).toEqual(fallback)
  })

  it.each(shapes)('uses the same policy for a competitive %s alternative', shape => {
    const mainShape = shape === 'standard' ? 'sevenPairs' : 'standard'
    const alternative = plan([['B1'], ['B2']], 51, shape)
    const fallback = strategicFallback(analysis(plan([['C1'], ['C2']], 39, mainShape), alternative))!
    expect(fallback.plan.shape).toBe(shape)
    expect(fallback.distance).toBeLessThan(fallback.mainDistance)
  })

  it.each(shapes)('does not replace a strong %s plan with a distant structure', shape => {
    const alternativeShape = shape === 'standard' ? 'sevenPairs' : 'standard'
    expect(strategicFallback(analysis(plan([['C1'], ['C2']], 39, shape),
      plan([['B1'], ['B2'], ['B3'], ['B4']], 51, alternativeShape)))).toBeUndefined()
  })

  it('searches beyond the second plan instead of automatically recommending it', () => {
    const poor = plan([['B1'], ['B2'], ['B3'], ['B4']], 51)
    const competitive = plan([['D1'], ['D2']], 52)
    expect(strategicFallback(analysis(mainPlan(), poor, competitive))?.plan).toBe(competitive)
  })

  it.each([0, 1])('rejects an impossible missing pair with only %s unseen copies', unseen => {
    expect(strategicFallback(analysis(mainPlan(), plan([['B1', 2, unseen], ['B2']], 51)))).toBeUndefined()
  })

  it('does not promote a scarce finish just because its structure is close', () => {
    expect(strategicFallback(analysis(mainPlan(), plan([['B1', 2, 2]], 51)))).toBeUndefined()
  })

  it('can reconsider a currently scarce plan once its scarce tile actually arrives', () => {
    const alternative = plan([['B1', 1, 1], ['B2'], ['B3']], 51)
    const fallback = strategicFallback(analysis(mainPlan(), alternative))!
    expect(fallback.draw).toBe('B1')
    expect(fallback.remaining.map(tile => tile.type)).toEqual(['B2', 'B3'])
    expect(fallback.distance).toBe(fallback.mainDistance)
  })

  it('can remove a final-tile restriction by drawing that tile earlier in a checked finish', () => {
    const alternative = plan([['B1'], ['B2']], 51)
    alternative.examples[0]!.scenarios.filter(scenario => scenario.winningTileType === 'B1').forEach(scenario => { scenario.supportsPlan = false })
    const fallback = strategicFallback(analysis(mainPlan(), alternative))!
    expect(fallback.draw).toBe('B1')
    expect(fallback.commonMethods).toEqual(['discard', 'selfDraw'])
    expect(fallback.remaining.map(tile => tile.type)).toEqual(['B2'])
  })

  it('rejects fewer live qualifying copies at equal distance even when scarcity is equal', () => {
    const main = plan([['C1', 1, 2], ['C2', 1, 4]])
    const alternative = plan([['B1', 1, 2], ['B2', 1, 2], ['B3', 1, 2]], 51)
    expect(strategicFallback(analysis(main, alternative))).toBeUndefined()
  })

  it('does not trade a both-method plan for a self-draw-only or discard-only finish', () => {
    for (const method of ['selfDraw', 'discard'] as const) {
      expect(strategicFallback(analysis(mainPlan(), methodOnly(plan([['B1'], ['B2']], 51), method)))).toBeUndefined()
    }
  })

  it('retains winning-method and call restrictions for a supported pivot', () => {
    const main = methodOnly(mainPlan(), 'selfDraw')
    const alternative = methodOnly(plan([['B1'], ['B2']], 51, 'sevenPairs'), 'selfDraw')
    render(<StrategicHandPlan analysis={analysis(main, alternative)} />)
    expect(screen.getByTestId('strategic-fallback')).toHaveTextContent('Self-draw works with every remaining final tile')
    expect(screen.getByTestId('strategic-fallback')).toHaveTextContent('A chow, pung or exposed kong rules out this hand')
  })

  it.each(['selfDraw', 'discard'] as const)('does not turn shared %s support into an exclusive winning-method requirement', method => {
    const main = methodOnly(mainPlan(), method)
    // The scarce B1 makes it the only competitive trigger. After it is
    // drawn, B2 can finish by either method, whereas B3 needs `method`.
    const alternative = plan([['B1', 1, 1], ['B2'], ['B3']], 51)
    alternative.examples[0]!.scenarios.filter(scenario => scenario.winningTileType === 'B3' && scenario.winMethod !== method)
      .forEach(scenario => { scenario.basicPoints = 7; scenario.supportsPlan = false })
    const value = analysis(main, alternative)
    const fallback = strategicFallback(value)!
    expect(fallback.draw).toBe('B1')
    expect(fallback.commonMethods).toEqual([method])
    expect(alternative.examples[0]!.scenarios.filter(scenario => scenario.winningTileType === 'B2' && scenario.supportsPlan)
      .map(scenario => scenario.winMethod)).toEqual(['discard', 'selfDraw'])
    render(<StrategicHandPlan analysis={value} />)
    const explanation = screen.getByTestId('strategic-fallback')
    expect(explanation).not.toHaveTextContent(`This finish needs ${method === 'selfDraw' ? 'a self-draw' : 'a discard win'}`)
    expect(explanation).toHaveTextContent(`${method === 'selfDraw' ? 'Self-draw' : 'A discard win'} works with every remaining final tile`)
    expect(explanation).toHaveTextContent('Other methods may depend on the final tile')
  })

  it('distinguishes closed-hand points from a structure that forbids calls', () => {
    const alternative = plan([['B1'], ['B2']], 51)
    alternative.requiresConcealmentPoints = true
    for (const scenario of alternative.examples[0]!.scenarios) {
      const draw = scenario.winMethod === 'selfDraw'
      scenario.fanMatches = [...scenario.fanMatches, { fanId: draw ? 56 : 62, count: 1 }]
      scenario.basicPoints = draw ? 10 : 8
    }
    render(<StrategicHandPlan analysis={analysis(mainPlan(), alternative)} />)
    expect(screen.getByTestId('strategic-fallback')).toHaveTextContent('Pass on meld claims')
    expect(screen.getByTestId('strategic-fallback')).toHaveTextContent('needs the concealed hand bonus')
    expect(screen.getByTestId('strategic-fallback')).not.toHaveTextContent('rules out this hand')
  })

  it('counts a second held copy as a useful draw and preserves remaining multiplicities', () => {
    const main = plan([['C1', 1, 2], ['C2', 1, 2]])
    const alternative = plan([['B1', 2], ['B2']], 51)
    const value = analysis(main, alternative)
    const hand: Hand = { concealedTiles: [buildDeck().find(tile => typeIdOfInstance(tile) === 'B1')!], melds: [], flowers: [] }
    const fallback = strategicFallback(value)!
    expect(fallback.draw).toBe('B1')
    expect(fallback.remaining.find(tile => tile.type === 'B1')?.count).toBe(1)
    render(<StrategicHandPlan analysis={value} hand={hand} />)
    expect(screen.getByTestId('strategic-fallback')).toHaveTextContent('If you draw 1 Bamboo')
    const tiles = screen.getByLabelText('Tiles to collect after the draw')
    expect(within(tiles).getAllByRole('img').map(tile => tile.dataset.tile)).toEqual(['B1', 'B2'])
    expect(within(tiles).getByRole('img', { name: '1 Bamboo' })).toHaveAttribute('title', '1 Bamboo · 3 unseen copies')
  })

  it.each(['unsupported', 'belowEight', 'missingEvidence'] as const)('omits %s plan evidence', kind => {
    const alternative = plan([['B1'], ['B2']], 51)
    if (kind === 'missingEvidence') alternative.examples = []
    else alternative.examples[0]!.scenarios.forEach(scenario => {
      if (kind === 'unsupported') scenario.supportsPlan = false
      else scenario.basicPoints = 7
    })
    expect(strategicFallback(analysis(mainPlan(), alternative))).toBeUndefined()
  })

  it('requires a qualifying self-draw score before describing the draw as a completed win', () => {
    const alternative = methodOnly(plan([['B1']], 51), 'discard')
    expect(strategicFallback(analysis(mainPlan(), alternative))).toBeUndefined()
    const drawable = plan([['B1']], 51)
    render(<StrategicHandPlan analysis={analysis(mainPlan(), drawable)} />)
    expect(screen.getByTestId('strategic-fallback')).toHaveTextContent('by self-draw')
    expect(screen.queryByText(/Then collect/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Tiles to collect after the draw')).not.toBeInTheDocument()
  })

  it('omits a redundant plan identity and old payloads without scored plans', () => {
    expect(strategicFallback(analysis(mainPlan(), plan([['B1'], ['B2']])))).toBeUndefined()
    const value = analysis(mainPlan())
    delete value.plans
    expect(strategicFallback(value)).toBeUndefined()
  })
})

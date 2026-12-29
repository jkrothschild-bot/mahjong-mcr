import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { analyzePreTenpai, computePlayerVisibleTiles, type GameState } from '@mahjong-mcr/engine'
import { suppliedHonourAdviceState } from '../../../engine/src/testing/discard-advice-fixtures.js'
import { exhaustCoachType, mixedChowsCoachState, targetedCoachPositions } from '../../../engine/src/testing/coach-audit-corpus.js'
import { StrategicBestMove } from './StrategicAdvice.js'

function adviceFor(state: GameState, options: Parameters<typeof analyzePreTenpai>[2] = {}) {
  const analysis = analyzePreTenpai(state, 0, options)
  render(<StrategicBestMove analysis={analysis} state={state} forSeat={0} hand={state.players[0].hand}
    unseenCounts={computePlayerVisibleTiles(state, 0).unseenCounts} />)
  return { analysis, advice: screen.getByTestId('strategic-best-move') }
}

describe('evidence-based discard advice wording', () => {
  it('explains the supplied four-honour tie and its actual All Chows plans', () => {
    const { advice, analysis } = adviceFor(suppliedHonourAdviceState())
    expect(advice).toHaveTextContent('Discard East Wind')
    expect(screen.getByTestId('equally-effective-discards')).toHaveTextContent('Green Dragon, Red Dragon, North Wind are equally effective alternatives')
    expect(advice).toHaveTextContent('by all checked ranking measures')
    expect(advice).toHaveTextContent('All honours must eventually leave the hand')
    expect(advice).toHaveTextContent('East Wind (prevalent wind), Green Dragon, Red Dragon, North Wind (seat wind): 2 points')
    expect(advice).toHaveTextContent('not earned yet')
    expect(advice).toHaveTextContent('below 8')
    expect(advice).toHaveTextContent('Self-draw')
    expect(advice).toHaveTextContent('Flexible draws for both plans')
    expect(advice).not.toHaveTextContent('Release this tile while keeping')
    expect(analysis.discards[0]!.nearestQualifyingDistance).toBe(4)
    if (analysis.comparison?.partial) expect(advice).toHaveTextContent('further analysis may change this suggestion')
  })

  it.each(['east', 'south'] as const)('explains ordinary, double-value and dragon honours with seat %s', seatWind => {
    const state = suppliedHonourAdviceState()
    state.players[0].seatWind = seatWind
    const { advice } = adviceFor(state)
    expect(advice).toHaveTextContent('Discard North Wind')
    expect(advice).toHaveTextContent('North Wind: 1 point')
    expect(advice).toHaveTextContent(seatWind === 'east' ? 'East Wind (prevalent wind and seat wind): 4 points' : 'Green Dragon, Red Dragon, East Wind (prevalent wind): 2 points')
    expect(advice).toHaveTextContent('whole-hand exclusions apply')
  })

  it('keeps a suited exact tie separate from merely close alternatives', () => {
    const state = targetedCoachPositions().find(position => position.key === 'knitted-straight')!.state
    adviceFor(state)
    expect(screen.getByTestId('equally-effective-discards')).toHaveTextContent('Characters')
    expect(screen.queryByTestId('honour-pung-potential')).not.toBeInTheDocument()
  })

  it('explains the concrete advantage over a close discard without calling it equal', () => {
    const { advice } = adviceFor(mixedChowsCoachState())
    expect(screen.getByTestId('close-discards')).toHaveTextContent('White Dragon is a close alternative, with different checked results')
    expect(advice).toHaveTextContent('more checked finishing copies that work with either a discard win or self-draw')
    expect(screen.queryByTestId('equally-effective-discards')).not.toBeInTheDocument()
  })

  it('does not turn dead honours or unavailable draws into useful future copies', () => {
    const state = exhaustCoachType(suppliedHonourAdviceState(), 'WE')
    const { advice, analysis } = adviceFor(state)
    expect(computePlayerVisibleTiles(state, 0).unseenCounts.WE).toBe(0)
    expect(advice).toHaveTextContent('Too few unseen copies remain to develop East Wind into a pung')
    expect(screen.queryByTestId('equally-effective-discards')).not.toBeInTheDocument()
    const view = render(<StrategicBestMove analysis={{ ...analysis, plans: analysis.plans!.map(plan => ({ ...plan,
      usefulTiles: [{ type: 'WE', unseen: 0 }],
    })) }} />)
    expect(view.container).not.toHaveTextContent('Look for East Wind')
  })

  it('explains honour pungs as a different route from Seven Pairs', () => {
    const state = targetedCoachPositions().find(position => position.key === 'seven-pairs')!.state
    const { advice } = adviceFor(state)
    expect(advice).toHaveTextContent('equally effective alternative')
    expect(advice).toHaveTextContent('Pungs would be a different route from Seven Pairs')
    expect(advice).not.toHaveTextContent('All honours must eventually leave')
  })

  it('labels a severely limited search without promoting unverified equality', () => {
    const { advice } = adviceFor(suppliedHonourAdviceState(), { scoreBudget: 0 })
    expect(screen.queryByTestId('equally-effective-discards')).not.toBeInTheDocument()
    expect(advice).toHaveTextContent('No eight-point finish was verified')
    expect(advice).not.toHaveTextContent('objectively superior')
  })

  it('does not define a Knitted Straight All Chows example as four chows', () => {
    const state = suppliedHonourAdviceState()
    const analysis = analyzePreTenpai(state, 0)
    render(<StrategicBestMove analysis={{ ...analysis, plans: analysis.plans!.slice(0, 2).map(plan => ({ ...plan, shape: 'knittedStraight' })) }} />)
    expect(screen.getByTestId('strategic-best-move')).toHaveTextContent('All Chows, which uses no honours')
    expect(screen.getByTestId('strategic-best-move')).not.toHaveTextContent('four chows and a pair')
  })

  it('limits equality to ranking measures when scoring plans or final-tile conditions differ', () => {
    const analysis = analyzePreTenpai(suppliedHonourAdviceState(), 0)
    render(<StrategicBestMove analysis={{ ...analysis,
      discards: analysis.discards.map((discard, index) => ({ ...discard, methodSupport: 'conditional', planKeys: [`plan-${index}`] })),
      comparison: { ...analysis.comparison!, equallyEffective: analysis.comparison!.equallyEffective!.map(item => ({ ...item, methodSupport: 'conditional' })) },
    }} />)
    const equal = screen.getByTestId('equally-effective-discards')
    expect(equal).toHaveTextContent('by all checked ranking measures')
    expect(equal).toHaveTextContent('Their scoring combinations and final-tile conditions may differ')
    expect(equal).not.toHaveTextContent('matching winning methods')
  })

  it('does not invent differences for legacy comparison payloads', () => {
    const analysis = analyzePreTenpai(suppliedHonourAdviceState(), 0)
    render(<StrategicBestMove analysis={{ ...analysis, comparison: {
      closeCall: true, alternatives: analysis.comparison!.alternatives, reasons: [],
    } }} />)
    expect(screen.getByTestId('close-discards')).toHaveTextContent('under the checked conditions')
    expect(screen.getByTestId('close-discards')).not.toHaveTextContent('different checked results')
    expect(screen.queryByTestId('equally-effective-discards')).not.toBeInTheDocument()
  })
})

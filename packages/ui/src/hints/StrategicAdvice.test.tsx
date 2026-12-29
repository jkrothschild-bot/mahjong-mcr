import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { analyzePreTenpai, fanMetaForMatch } from '@mahjong-mcr/engine'
import { northKnittedState } from '../../../engine/src/testing/pre-tenpai-corpus.js'
import { buildScoringCoachState } from '../../../engine/src/testing/scoring-coach-fixtures.js'
import { StrategicBestMove } from './StrategicAdvice.js'
import { StrategicHandPlan, StrategicScoring } from './StrategicViews.js'
import { groupScoredExamples, interchangeableDrawCount, primaryExamples, scoringPlanName } from './strategicPresentation.js'

describe('focused pre-tenpai Hand Coach views', () => {
  it('makes an unchecked closer structure explicit even without a named alternative', () => {
    const analysis = analyzePreTenpai(northKnittedState(), 0)
    render(<StrategicBestMove analysis={{ ...analysis, scoreBudgetReached: true,
      comparison: { closeCall: true, alternatives: [], reasons: ['An unverified closer structural alternative remains.'] },
    }} />)
    expect(screen.getByTestId('strategic-best-move')).toHaveTextContent('A closer structure remains unchecked')
  })
  it('keeps Advice compact with a real discard face, concrete benefit and plan link', () => {
    const state = northKnittedState()
    const analysis = analyzePreTenpai(state, 0)
    const onHandPlan = vi.fn()
    render(<StrategicBestMove analysis={analysis} hand={state.players[0].hand} onHandPlan={onHandPlan} />)
    const advice = screen.getByTestId('strategic-best-move')
    expect(advice).toHaveTextContent('Discard 6 Bamboo')
    expect(within(advice).getByRole('img', { name: '6 Bamboo' })).toBeInTheDocument()
    expect(advice).toHaveTextContent('1–2–3 Characters and 2–3–4 Characters')
    expect(within(advice).getByRole('region', { name: 'Supported scoring plans' })).toBeInTheDocument()
    for (const plan of analysis.plans!.slice(0, 2)) expect(advice).toHaveTextContent(scoringPlanName(plan))
    expect(screen.queryByRole('region', { name: 'Five winning structures' })).not.toBeInTheDocument()
    expect(advice).not.toHaveTextContent('27')
    expect(advice).toHaveTextContent('5 more tiles needed')
    fireEvent.click(screen.getByText('Why keep 2 Characters?'))
    expect(advice).toHaveTextContent('Discarding 2 Characters would break both runs')
    expect(advice).toHaveTextContent('one benefit')
    fireEvent.click(screen.getByRole('button', { name: 'See what to collect →' }))
    expect(onHandPlan).toHaveBeenCalledOnce()
  })

  it('shows retained groups and proves interchangeable five-type finishes only for this position', () => {
    const state = northKnittedState()
    const before = JSON.stringify(state)
    const analysis = analyzePreTenpai(state, 0)
    render(<StrategicHandPlan analysis={analysis} hand={state.players[0].hand} />)
    expect(screen.getByTestId('strategic-hand-plan')).toHaveTextContent('After discarding 6 Bamboo')
    const plan = screen.getByTestId('strategic-hand-plan')
    const arrangement = within(plan).getByRole('region', { name: 'One scored arrangement' })
    expect(arrangement.querySelectorAll('[data-missing="false"]')).toHaveLength(9)
    expect(arrangement.querySelectorAll('[data-missing="true"]')).toHaveLength(5)
    expect(plan).toHaveTextContent('Keep it closed')
    expect(plan.querySelectorAll('details')).toHaveLength(1)
    const other = screen.getByText('When to consider another strategy').closest('details')!
    expect(other.open).toBe(false)
    fireEvent.click(within(other).getByText('When to consider another strategy'))
    expect(other).not.toHaveTextContent('27 useful copies')
    expect(within(other).getByRole('img', { name: 'West Wind' })).toHaveAttribute('title', 'West Wind · 3 unseen copies')
    expect(screen.getByText('Collect any 5 different types below')).toBeInTheDocument()
    expect(within(screen.getByLabelText('Useful draw candidates')).getAllByRole('img')).toHaveLength(7)
    expect(plan).not.toHaveTextContent('Check the points')
    expect(JSON.stringify(state)).toBe(before)
  })

  it('never generalises a capped, bounded or incomplete family into any-five advice', () => {
    const analysis = analyzePreTenpai(northKnittedState(), 0)
    expect(interchangeableDrawCount(analysis)).toBe(5)
    expect(interchangeableDrawCount({ ...analysis, scoreBudgetReached: true })).toBeUndefined()
    expect(interchangeableDrawCount({ ...analysis, generationBounded: true })).toBeUndefined()
    expect(interchangeableDrawCount({ ...analysis, generationBounded: undefined })).toBeUndefined()
    expect(interchangeableDrawCount({ ...analysis, scoredExamples: analysis.scoredExamples!.slice(1) })).toBeUndefined()
    render(<StrategicHandPlan analysis={{ ...analysis, scoreBudgetReached: true }} />)
    expect(screen.queryByText('Collect any 5 different types below')).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'One scored arrangement' }).querySelectorAll('[data-missing="true"]')).toHaveLength(5)
  })

  it('preserves multiple required copies in an unrelated early-game example', () => {
    const state = buildScoringCoachState({
      key: 'phase21-required-pair', seat: 'east', round: 'west', hand: 'C6 D9',
      exposed: ['C2 C3 C4', 'D4 D4 D4', 'B6 B7 B8', 'WS WS WS'], publicExtra: '', checks: [],
    })
    const analysis = analyzePreTenpai(state, 0)
    const missing = primaryExamples(analysis)[0]!.missingTiles[0]!
    expect(missing.count).toBe(2)
    const view = render(<StrategicBestMove analysis={analysis} hand={state.players[0].hand} />)
    expect(within(screen.getAllByTestId('advice-scoring-plan')[0]!).getAllByRole('img')).toHaveLength(2)
    const pictured = within(screen.getAllByTestId('advice-scoring-plan')[0]!).getAllByRole('img').map(tile => tile.dataset.tile)
    view.rerender(<StrategicHandPlan analysis={analysis} hand={state.players[0].hand} />)
    expect(screen.queryByText(/Collect any/)).not.toBeInTheDocument()
    const completeSet = screen.getByRole('region', { name: 'One scored arrangement' })
    expect(pictured[0]).toEqual(pictured[1])
    expect([...completeSet.querySelectorAll<HTMLElement>('[data-missing="true"]')].map(tile => tile.dataset.tile)).toEqual(pictured)
  })

  it('groups the north examples by actual fan contributions and winning method', () => {
    const analysis = analyzePreTenpai(northKnittedState(), 0)
    const onFanClick = vi.fn()
    render(<StrategicScoring analysis={analysis} onFanClick={onFanClick} />)
    const plans = screen.getAllByTestId('scoring-plan')
    expect(plans).toHaveLength(3)
    expect(plans.map(plan => within(plan).getAllByRole('cell', { hidden: true }).map(cell => cell.textContent?.split(' points')[0])).toSorted()).toEqual([['12', '16'], ['24', '28'], ['24', '28']].toSorted())
    expect(plans.map(plan => plan.textContent)).toEqual(expect.arrayContaining([
      expect.stringContaining('12 checked finishes'), expect.stringContaining('6 checked finishes'), expect.stringContaining('3 checked finishes'),
    ]))
    expect(screen.queryByRole('region', { name: 'Five winning structures' })).not.toBeInTheDocument()
    fireEvent.click(within(plans[0]!).getByText('Show this plan’s worked finish'))
    expect(within(plans[0]!).getByText('Any of these missing types can be the final tile for this example.')).toBeInTheDocument()
    const claimFans = within(plans[0]!).getByRole('list', { name: 'Discard win fan contributions' })
    const fan = analysis.plans![0]!.examples[0]!.scenarios.find(item => item.winMethod === 'discard')!.fanMatches[0]!
    fireEvent.click(within(claimFans).getByRole('button', { name: fanMetaForMatch(fan).name }))
    expect(onFanClick).toHaveBeenCalledWith(fan.fanId)
  })

  it('keeps a lower self-draw score separate from a qualifying discard score', () => {
    const analysis = analyzePreTenpai(buildScoringCoachState('B'), 0)
    render(<StrategicScoring analysis={analysis} />)
    const cells = within(screen.getAllByTestId('scoring-plan')[0]!).getAllByRole('cell')
    expect(cells[0]).toHaveTextContent('8 points')
    expect(cells[1]).toHaveTextContent('4 points')
    expect(cells[1]).toHaveTextContent('Below 8')
  })

  it('shows a farther qualifying finish instead of presenting only a nearer under-eight structure', () => {
    const state = buildScoringCoachState({
      key: 'phase21-below8-nearby', seat: 'east', round: 'west', hand: 'C6 D9',
      exposed: ['C2 C3 C4', 'D4 D4 D4', 'B6 B7 B8', 'WS WS WS'], publicExtra: '', checks: [],
    })
    const analysis = analyzePreTenpai(state, 0)
    expect(analysis.discards[0]!.tileType).toBe('D9')
    expect(analysis.discards[0]!.routes.find(route => route.shape === 'standard')!.distance).toBe(1)
    expect(analysis.scoredExamples!.some(example => example.distance === 1 && example.scenarios.every(scenario => scenario.basicPoints < 8))).toBe(true)
    const shown = primaryExamples(analysis)
    expect(shown).toHaveLength(3)
    expect(shown.every(example => example.distance === 2)).toBe(true)
    expect(shown.every(example => example.missingTiles.length === 1 && example.missingTiles[0]!.count === 2)).toBe(true)
    render(<StrategicScoring analysis={analysis} />)
    const cells = within(screen.getAllByTestId('scoring-plan')[0]!).getAllByRole('cell')
    expect(cells[0]).toHaveTextContent('13 points')
    expect(cells[1]).toHaveTextContent('9 points')
  })

  it('labels missing or exclusively below-eight score evidence honestly', () => {
    const analysis = analyzePreTenpai(northKnittedState(), 0)
    const view = render(<StrategicScoring analysis={{ ...analysis, scoredExamples: undefined, plans: undefined }} />)
    expect(screen.getByText('No scored finish available yet')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    const belowEight = analyzePreTenpai(buildScoringCoachState({
      key: 'phase21-only-under-eight', seat: 'east', round: 'west', hand: 'C6 D9',
      exposed: ['C2 C3 C4', 'D4 D4 D4', 'B6 B7 B8', 'WS WS WS'], publicExtra: '', checks: [],
    }), 0)
    view.rerender(<StrategicScoring analysis={{ ...belowEight, plans: [], scoredExamples: belowEight.scoredExamples!.filter(example => example.distance === 1) }} />)
    expect(screen.getByText('No eight-point finish verified yet')).toBeInTheDocument()
    expect(screen.queryByText(/checked examples reach at least 8/)).not.toBeInTheDocument()
    expect(screen.getByText(/Discard win: 7; self-draw: 3/)).toBeInTheDocument()
  })

  it('keeps winning-tile conditions separate even when the score ranges overlap', () => {
    const analysis = analyzePreTenpai(buildScoringCoachState('D'), 0, { scoreBudget: 'all', searchDepth: 2, includeDiscardExamples: true })
    const conditioned = analysis.discardExamples!.find(item => item.tileType === 'C9')!.examples.find(example => example.missingTiles.length === 2 && example.missingTiles.some(tile => tile.type === 'C6') && example.missingTiles.some(tile => tile.type === 'C7'))!
    const groups = groupScoredExamples([conditioned])
    expect(groups.map(group => ({ final: group.finishes[0]!.finalTiles, discard: group.discard!.basicPoints, selfDraw: group.selfDraw!.basicPoints }))).toEqual([
      { final: ['C6'], discard: 6, selfDraw: 7 }, { final: ['C7'], discard: 11, selfDraw: 12 },
    ])
  })
})

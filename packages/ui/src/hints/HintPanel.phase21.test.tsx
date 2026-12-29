import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { analyzePreTenpai, analyzeReadyHand, projectReadyHandDiscard, typeIdOfInstance, type GameState, type PreTenpaiAnalysis } from '@mahjong-mcr/engine'
import { phase21CoachState } from '../../../engine/src/testing/phase21-coach-state.js'
import { buildScoringCoachState } from '../../../engine/src/testing/scoring-coach-fixtures.js'
import { HintPanel } from './HintPanel.js'

// Real engine evidence crosses the same asynchronous boundary as production.
// Tabs never calculate their own strategy, and a result is delivered only on
// request so pending, failed and replaced positions are independently covered.
class CoachWorker {
  static instances: CoachWorker[] = []
  onmessage: ((event: MessageEvent<{ result?: PreTenpaiAnalysis; error?: string }>) => void) | null = null
  onerror: (() => void) | null = null
  postMessage = vi.fn()
  terminate = vi.fn()
  constructor() { CoachWorker.instances.push(this) }
  deliver(result: PreTenpaiAnalysis) { this.onmessage?.({ data: { result } } as MessageEvent<{ result: PreTenpaiAnalysis }>) }
  fail() { this.onerror?.() }
}

function propsFor(state: GameState) {
  return {
    hand: state.players[0].hand, state, forSeat: 0 as const,
    prevailingWind: state.prevailingWind, seatWind: state.players[0].seatWind,
    selectedTypeId: null, onClose: vi.fn(), onOpenEncyclopedia: vi.fn(),
  }
}

function choose(name: string) { fireEvent.click(screen.getByRole('tab', { name })) }
function deliver(result: PreTenpaiAnalysis, worker = CoachWorker.instances.at(-1)!) { act(() => worker.deliver(result)) }
const exampleState = phase21CoachState()
const exampleAnalysis = analyzePreTenpai(exampleState, 0)

beforeEach(() => {
  CoachWorker.instances = []
  vi.stubGlobal('Worker', CoachWorker)
})
afterEach(() => vi.unstubAllGlobals())

describe('Phase 2.1 shared Hand Coach presentation', () => {
  it.each(['mcr', 'practice'] as const)('does not propose a second discard while waiting for the next draw in %s', rulesMode => {
    const state = projectReadyHandDiscard(exampleState, 0, exampleState.players[0].hand.concealedTiles[0]!)
    render(<HintPanel {...propsFor(state)} rulesMode={rulesMode} />)
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Wait for your next draw before choosing a discard')
    expect(screen.queryByText('Why this discard')).not.toBeInTheDocument()
    expect(CoachWorker.instances).toHaveLength(0)
  })
  it('uses the faithful table fixture without replacing any physical tile', () => {
    const state = phase21CoachState()
    expect(state.dealerSeat).toBe(1)
    expect(state.prevailingWind).toBe('east')
    expect(state.players.map(player => player.seatWind)).toEqual(['north', 'east', 'south', 'west'])
    expect(state.players.map(player => player.hand.flowers.length)).toEqual([1, 0, 1, 2])
    expect(state.players.map(player => player.discards.map(typeIdOfInstance))).toEqual([[], ['WS'], ['WW'], ['D1']])
    expect(state.wall.tiles).toHaveLength(84)
    expect(state.phase).toBe('awaitingDiscard')
    expect(state.currentSeat).toBe(0)
    const physicalTiles = [...state.wall.tiles, ...state.players.flatMap(player => [
      ...player.hand.concealedTiles, ...player.hand.flowers, ...player.discards,
      ...player.hand.melds.flatMap(meld => meld.tiles),
    ])]
    expect(physicalTiles).toHaveLength(144)
    expect(new Set(physicalTiles).size).toBe(144)
  })

  it('gives Advice, Hand plan, Scoring and Safety distinct jobs for one immutable proposal', () => {
    const state = phase21CoachState()
    const before = JSON.stringify(state)
    const props = propsFor(state)
    render(<HintPanel {...props} />)
    expect(screen.getByRole('dialog', { name: 'Hand Coach' })).toBeInTheDocument()
    expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual(['Advice', 'Hand plan', 'Scoring', 'Safety'])
    expect(screen.getByRole('tab', { name: 'Advice' })).toHaveAttribute('aria-selected', 'true')
    expect(CoachWorker.instances).toHaveLength(1)
    expect(CoachWorker.instances[0]!.postMessage).toHaveBeenCalledWith({ state, forSeat: 0 })
    deliver(exampleAnalysis)
    const advice = screen.getByRole('tabpanel')
    expect(advice).toHaveTextContent('Discard 6 Bamboo')
    expect(advice).toHaveTextContent('Honors and Knitted Tiles')
    expect(within(advice).queryByRole('region', { name: 'Five winning structures' })).not.toBeInTheDocument()
    expect(within(advice).queryByRole('table')).not.toBeInTheDocument()
    expect(advice.querySelector('img')).not.toBeNull()

    choose('Hand plan')
    const plan = screen.getByRole('tabpanel')
    expect(plan).toHaveTextContent('After discarding 6 Bamboo')
    expect(plan).toHaveTextContent(/any (5|five) different/i)
    expect(plan).toHaveTextContent(/concealed|closed/i)
    expect(plan).not.toHaveTextContent('Scoring Opportunities')
    expect(plan.querySelectorAll('details').length).toBeGreaterThan(0)
    expect(plan).not.toHaveTextContent('27 useful copies')
    expect(within(plan).getByLabelText('Useful draw candidates').querySelector('[data-tile="WW"]')).toHaveAttribute('aria-description', '3 unseen copies')

    plan.scrollTop = 250
    choose('Scoring')
    const scoring = screen.getByRole('tabpanel')
    expect(scoring.scrollTop).toBe(0)
    expect(scoring).toHaveTextContent('After discarding 6 Bamboo')
    expect(scoring).toHaveTextContent('Lesser')
    expect(scoring).toHaveTextContent('Greater')
    expect(scoring).toHaveTextContent('Knitted Straight')
    const cards = within(scoring).getAllByTestId('scoring-plan')
    expect(cards).toHaveLength(3)
    expect(cards.map(card => [...card.querySelectorAll('td')].map(cell => Number(cell.textContent?.match(/^\d+/)?.[0]))).toSorted())
      .toEqual([[12, 16], [24, 28], [24, 28]].toSorted())
    expect(cards.map(card => Number(card.textContent?.match(/(\d+) checked finish/)?.[1])).toSorted((a, b) => a - b)).toEqual([3, 6, 12])
    expect(within(scoring).queryByRole('region', { name: 'Five winning structures' })).not.toBeInTheDocument()

    choose('Safety')
    const safety = screen.getByRole('tabpanel')
    expect(safety).toHaveTextContent('6 Bamboo')
    expect(safety).toHaveTextContent('3 unseen of 4')
    expect(safety).not.toHaveTextContent('Knitted')
    expect(safety).not.toHaveTextContent(/points/)
    expect(CoachWorker.instances).toHaveLength(1)
    expect(JSON.stringify(state)).toBe(before)
    expect(state.players[0].hand.concealedTiles).toContain(exampleAnalysis.recommendedDiscard)
    expect(state.players[0].discards).toEqual([])
  })

  it('keeps a user-selected tile as the Safety subject while retaining the shared proposal', () => {
    render(<HintPanel {...propsFor(phase21CoachState())} selectedTypeId="WW" />)
    deliver(exampleAnalysis)
    choose('Safety')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('West')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('3 unseen of 4')
    choose('Hand plan')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('After discarding 6 Bamboo')
  })

  it('keeps all views pending together and ignores replaced workers including late errors', () => {
    const firstState = phase21CoachState()
    const firstProps = propsFor(firstState)
    const { rerender } = render(<HintPanel {...firstProps} />)
    const firstWorker = CoachWorker.instances[0]!
    for (const tab of ['Advice', 'Hand plan', 'Scoring']) {
      choose(tab)
      expect(screen.getByRole('tabpanel')).toHaveTextContent(/analys/i)
      expect(screen.queryByText('After discarding 6 Bamboo')).not.toBeInTheDocument()
    }
    deliver(exampleAnalysis, firstWorker)
    expect(screen.getByRole('tabpanel')).toHaveTextContent('After discarding 6 Bamboo')

    const nextState = phase21CoachState()
    nextState.prevailingWind = 'south'
    rerender(<HintPanel {...propsFor(nextState)} />)
    expect(firstWorker.terminate).toHaveBeenCalledOnce()
    expect(CoachWorker.instances).toHaveLength(2)
    act(() => { firstWorker.deliver(exampleAnalysis); firstWorker.fail() })
    expect(screen.getByRole('tabpanel')).toHaveTextContent(/analys/i)
    expect(screen.queryByText('After discarding 6 Bamboo')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    act(() => CoachWorker.instances[1]!.fail())
    for (const tab of ['Advice', 'Hand plan', 'Scoring']) {
      choose(tab)
      expect(screen.getByRole('alert')).toHaveTextContent(/failed/i)
      expect(screen.queryByTestId('strategic-best-move')).not.toBeInTheDocument()
      expect(screen.getByRole('tabpanel')).not.toHaveTextContent('Greater Honours')
    }
  })

  it('connects the focused tab and panel for keyboard navigation', () => {
    render(<HintPanel {...propsFor(phase21CoachState())} />)
    const advice = screen.getByRole('tab', { name: 'Advice' })
    fireEvent.keyDown(advice, { key: 'ArrowRight' })
    const plan = screen.getByRole('tab', { name: 'Hand plan' })
    expect(plan).toHaveAttribute('aria-selected', 'true')
    expect(plan).toHaveFocus()
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', plan.id)
    expect(plan).toHaveAttribute('aria-controls', screen.getByRole('tabpanel').id)
    fireEvent.keyDown(plan, { key: 'End' })
    expect(screen.getByRole('tab', { name: 'Safety' })).toHaveFocus()
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Safety' }), { key: 'Home' })
    expect(advice).toHaveFocus()
  })

  it.each([
    ['E', 'D6', '7 pts', '8 pts'],
    ['B', 'C6', '8 pts', '4 pts'],
  ])('preserves method-specific ready-hand scores across Advice and Scoring: %s', (key, tileType, discardScore, drawScore) => {
    const state = buildScoringCoachState(key)
    render(<HintPanel {...propsFor(state)} />)
    expect(CoachWorker.instances).toHaveLength(0)
    for (const tab of ['Advice', 'Scoring']) {
      choose(tab)
      const row = screen.getByTestId(`wait-${tileType}`)
      expect(within(row).getAllByTestId('scenario-score').map(cell => cell.textContent)).toEqual([discardScore, drawScore])
      expect(row).toHaveTextContent('Below minimum')
    }
    choose('Hand plan')
    const plan = screen.getByRole('tabpanel')
    if (key === 'E') expect(plan).toHaveTextContent('Wait to draw 6 Dots or 9 Dots yourself')
    else expect(plan).not.toHaveTextContent('Wait to draw')
  })

  it.each(['unavailable', 'failed'] as const)('keeps the same below-eight fallback and visible copy count when the worker is %s', availability => {
    const state = buildScoringCoachState({
      key: 'phase21-fallback', seat: 'east', round: 'west', hand: 'C6 D9',
      exposed: ['C2 C3 C4', 'D4 D4 D4', 'B6 B7 B8', 'WS WS WS'], publicExtra: '', checks: [],
    })
    const before = JSON.stringify(state)
    expect(analyzeReadyHand(state, 0).recommendedDiscard).toBeUndefined()
    if (availability === 'unavailable') vi.stubGlobal('Worker', undefined)
    render(<HintPanel {...propsFor(state)} selectedTypeId="D9" />)
    if (availability === 'failed') act(() => CoachWorker.instances[0]!.fail())
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Discard 9 Dots')
    for (const tab of ['Advice', 'Scoring']) {
      choose(tab)
      const row = screen.getByTestId('wait-C6')
      expect(within(row).getAllByTestId('scenario-score').map(cell => cell.textContent)).toEqual(['7 pts', '3 pts'])
      expect(within(row).getAllByRole('cell')[0]).toHaveTextContent(/^3$/)
      if (tab === 'Scoring') expect(screen.getByRole('tabpanel')).toHaveTextContent('After discarding 9 Dots')
    }
    choose('Hand plan')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('After discarding 9 Dots')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('6 Characters')
    choose('Safety')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('9 Dots')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('3 unseen of 4')
    expect(JSON.stringify(state)).toBe(before)
  })

  it('prioritises an available legal Hu over every discard and never starts a worker', () => {
    const state = buildScoringCoachState('E')
    const drawnTile = state.wall.tiles.find(tile => typeIdOfInstance(tile) === 'D6')!
    state.wall.tiles = state.wall.tiles.filter(tile => tile !== drawnTile)
    state.wall.backIndex--
    state.players[0].hand.concealedTiles.push(drawnTile)
    state.phase = 'awaitingDiscard'
    state.lastDrawnTile = drawnTile
    expect(analyzeReadyHand(state, 0).currentWin?.score.basicPoints).toBe(8)
    render(<HintPanel {...propsFor(state)} />)
    expect(screen.getByTestId('current-legal-win')).toHaveTextContent('Mahjong is available now')
    expect(screen.queryByTestId('strategic-best-move')).not.toBeInTheDocument()
    expect(CoachWorker.instances).toHaveLength(0)
  })

  it('keeps Practice free of the Full MCR search and eight-point requirement', () => {
    const state = phase21CoachState()
    state.rulesMode = 'practice'
    render(<HintPanel {...propsFor(state)} rulesMode="practice" />)
    expect(screen.queryByRole('tab', { name: 'Scoring' })).not.toBeInTheDocument()
    expect(CoachWorker.instances).toHaveLength(0)
    for (const tab of ['Advice', 'Hand plan']) {
      choose(tab)
      expect(screen.getByRole('tabpanel')).not.toHaveTextContent(/8.point|eight.point|Knitted/i)
    }
    choose('Hand plan')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('make four groups and a pair')
  })
})

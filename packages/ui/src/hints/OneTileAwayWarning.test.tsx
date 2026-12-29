import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { analyzePreTenpai, analyzeReadyHand, projectReadyHandDiscard, typeIdOfInstance, type GameState, type Meld, type PreTenpaiAnalysis, type Seat } from '@mahjong-mcr/engine'
import { phase21CoachState } from '../../../engine/src/testing/phase21-coach-state.js'
import { buildScoringCoachState } from '../../../engine/src/testing/scoring-coach-fixtures.js'
import { withTableSets } from './tableSetsFixture.js'
import { HintPanel } from './HintPanel.js'

class CoachWorker {
  static latest: CoachWorker | undefined
  onmessage: ((event: MessageEvent<{ result?: PreTenpaiAnalysis }>) => void) | null = null
  onerror: (() => void) | null = null
  postMessage = vi.fn()
  terminate = vi.fn()
  constructor() { CoachWorker.latest = this }
}

const ONE = 'One tile away: the East player has four sets on the table and needs only a pair. Any discard could complete their hand, if it scores 8 points.'

function show(state: GameState, rulesMode: 'mcr' | 'practice' = 'mcr') {
  return render(<HintPanel hand={state.players[0].hand} state={state} forSeat={0} prevailingWind={state.prevailingWind} seatWind={state.players[0].seatWind} onClose={() => {}} onOpenEncyclopedia={() => {}} rulesMode={rulesMode} />)
}
const warning = () => screen.queryByTestId('one-tile-away')

beforeEach(() => { CoachWorker.latest = undefined; vi.stubGlobal('Worker', CoachWorker) })
afterEach(() => vi.unstubAllGlobals())

describe('one tile away warning', () => {
  // phase21CoachState seats: 0 North (the player), 1 East, 2 South, 3 West.
  it('shows above pending and finished strategic advice, on the Advice tab only', () => {
    const state = withTableSets(phase21CoachState(), 1)
    show(state)
    expect(screen.getByRole('status')).toHaveTextContent('Analysing scoring routes')
    expect(warning()!.textContent).toBe(ONE)
    act(() => CoachWorker.latest!.onmessage!({ data: { result: analyzePreTenpai(state, 0) } } as MessageEvent<{ result: PreTenpaiAnalysis }>))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Discard')
    expect(screen.getByRole('tabpanel').firstElementChild).toBe(warning())
    expect(warning()!.textContent).toBe(ONE)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    for (const name of ['Hand plan', 'Scoring']) {
      fireEvent.click(screen.getByRole('tab', { name }))
      expect(warning()).not.toBeInTheDocument()
    }
  })

  it('names several opponents by wind, never by seat number', () => {
    show(withTableSets(phase21CoachState(), 3, 1))
    expect(warning()!.textContent).toBe('One tile away: the East and West players each have four sets on the table and need only a pair. Any discard could complete a hand, if it scores 8 points.')
  })

  it('shows with ready-hand advice', () => {
    const state = withTableSets(buildScoringCoachState('A'), 1)
    expect(analyzeReadyHand(state, 0).recommendedDiscard).toBeDefined()
    show(state)
    expect(screen.getByTestId('ready-hand-advice')).toBeInTheDocument()
    expect(warning()).toHaveTextContent('the South player has')
  })

  it.each(['failed', 'unavailable'] as const)('shows with fallback advice when the analysis is %s', reason => {
    if (reason === 'unavailable') vi.stubGlobal('Worker', undefined)
    show(withTableSets(phase21CoachState(), 1))
    if (reason === 'failed') act(() => CoachWorker.latest!.onerror!())
    expect(screen.getByTestId('best-move-confidence')).toBeInTheDocument()
    expect(warning()!.textContent).toBe(ONE)
  })

  it('counts a concealed kong as one of the four sets', () => {
    const state = withTableSets(phase21CoachState(), 1)
    const melds = state.players[1].hand.melds
    const type = typeIdOfInstance(melds[0]!.tiles[0]!)
    const fourth = state.wall.tiles.find(tile => typeIdOfInstance(tile) === type)!
    expect(fourth).toBeDefined()
    state.wall = { ...state.wall, tiles: state.wall.tiles.filter(tile => tile !== fourth), backIndex: state.wall.backIndex - 1 }
    melds[0] = { ...melds[0]!, kind: 'kong', exposure: 'concealed', kongSource: 'concealed', tiles: [...melds[0]!.tiles, fourth] } satisfies Meld
    show(state)
    expect(warning()!.textContent).toBe(ONE)
  })

  it("does not change with opponents' concealed tiles", () => {
    const state = withTableSets(phase21CoachState(), 1)
    const { unmount } = show(state)
    const before = warning()!.textContent
    unmount()
    const [held, drawn] = [state.players[1].hand.concealedTiles[0]!, state.wall.tiles[0]!]
    expect(typeIdOfInstance(held)).not.toBe(typeIdOfInstance(drawn))
    state.players[1].hand.concealedTiles = [drawn]
    state.wall = { ...state.wall, tiles: [held, ...state.wall.tiles.slice(1)] }
    show(state)
    expect(warning()!.textContent).toBe(before)
  })

  it('stays away with three sets, in Practice, or when it is not the player’s discard', () => {
    const four = withTableSets(phase21CoachState(), 1)
    const three = withTableSets(phase21CoachState(), 1)
    three.players[1].hand.concealedTiles.push(...three.players[1].hand.melds.pop()!.tiles)
    const waiting = projectReadyHandDiscard(four, 0, four.players[0].hand.concealedTiles[0]!)
    for (const [state, mode] of [[three, 'mcr'], [four, 'practice'], [waiting, 'mcr'], [{ ...four, currentSeat: 1 as Seat }, 'mcr']] as const) {
      const { unmount } = show(state, mode)
      expect(screen.getByRole('tabpanel')).not.toBeEmptyDOMElement()
      expect(warning()).not.toBeInTheDocument()
      unmount()
    }
  })

  it('stays away when only the player has four sets', () => {
    show(buildScoringCoachState('B'))
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Discard')
    expect(warning()).not.toBeInTheDocument()
  })

  it('stays away when the player can win now', () => {
    const state = withTableSets(buildScoringCoachState('E'), 1)
    const drawn = state.wall.tiles.find(tile => typeIdOfInstance(tile) === 'D6')!
    state.wall = { ...state.wall, tiles: state.wall.tiles.filter(tile => tile !== drawn), backIndex: state.wall.backIndex - 1 }
    state.players[0].hand.concealedTiles.push(drawn)
    state.phase = 'awaitingDiscard'
    state.lastDrawnTile = drawn
    show(state)
    expect(screen.getByTestId('current-legal-win')).toBeInTheDocument()
    expect(warning()).not.toBeInTheDocument()
  })
})

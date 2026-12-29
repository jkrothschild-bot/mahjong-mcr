import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { applyMove } from '@mahjong-mcr/engine'
import {
  TILE_TYPE_BY_ID,
  emptyHand,
  seatWindFor,
  typeIdOfInstance,
  type GamePhase,
  type GameState,
  type Hand,
  type PlayerState,
  type Seat,
  type TileTypeId,
  type Wall,
} from '@mahjong-mcr/engine'
import { ScoreScreen } from './ScoreScreen.js'

const ZERO_SCORES: Record<Seat, number> = { 0: 0, 1: 0, 2: 0, 3: 0 }

function idsFor(typeId: TileTypeId, count: number): number[] {
  const ids: number[] = []
  for (let i = 0; i < TILE_TYPE_BY_ID.length && ids.length < count; i++) {
    if (typeIdOfInstance(i) === typeId) ids.push(i)
  }
  if (ids.length < count) throw new Error(`Not enough tiles of type ${typeId} (wanted ${count})`)
  return ids
}

function handWith(concealedTiles: number[]): Hand {
  return { ...emptyHand(), concealedTiles }
}

// Same tenpai fixture as deriveScoreContext.test.ts and moves.test.ts:
// chow(C3,C4,+C5) + chow(B7,B8,B9) + pung(DW,DW,DW) + pung(DG,DG,DG) + pair(C9,C9).
// Two dragon pungs (rather than one dragon pung + a plain chow) so this
// clears moves.ts's 8-point win-legality minimum on a self-draw win.
function tenpaiWaitingOnC5(): number[] {
  return [
    ...idsFor('C3', 1),
    ...idsFor('C4', 1),
    ...idsFor('B7', 1),
    ...idsFor('B8', 1),
    ...idsFor('B9', 1),
    ...idsFor('DW', 3),
    ...idsFor('DG', 3),
    ...idsFor('C9', 2),
  ]
}

function baseState(hands: [Hand, Hand, Hand, Hand], opts: { currentSeat?: Seat; phase?: GamePhase; wall?: Wall } = {}): GameState {
  const players = hands.map(
    (hand, seat): PlayerState => ({ seat: seat as Seat, seatWind: seatWindFor(seat as Seat, 0), hand, discards: [], score: 0 }),
  ) as [PlayerState, PlayerState, PlayerState, PlayerState]

  return {
    seed: 1,
    handNumber: 1,
    prevailingWind: 'east',
    dealerSeat: 0,
    wall: opts.wall ?? { tiles: idsFor('C1', 1), frontIndex: 0, backIndex: 0 },
    players,
    currentSeat: opts.currentSeat ?? 0,
    phase: opts.phase ?? 'awaitingDiscard',
    actionLog: [],
  }
}

function selfDrawWinState(): GameState {
  const [c5] = idsFor('C5', 1)
  let state = baseState([handWith(tenpaiWaitingOnC5()), handWith([]), handWith([]), handWith([])], {
    phase: 'awaitingDraw',
    wall: { tiles: [c5!, ...idsFor('C6', 4)], frontIndex: 0, backIndex: 4 },
  })
  state = applyMove(state, 0, { kind: 'draw' })
  state = applyMove(state, 0, { kind: 'selfDrawWin' })
  return state
}

function practiceWinState(winnerSeat: Seat = 0): GameState {
  const [c5] = idsFor('C5', 1)
  const waiting = [
    ...idsFor('C3', 1), ...idsFor('C4', 1),
    ...idsFor('D4', 1), ...idsFor('D5', 1), ...idsFor('D6', 1),
    ...idsFor('B7', 1), ...idsFor('B8', 1), ...idsFor('B9', 1),
    ...idsFor('DW', 3), ...idsFor('C9', 2),
  ]
  const hands = [handWith([]), handWith([]), handWith([]), handWith([])] as [Hand, Hand, Hand, Hand]
  hands[winnerSeat] = handWith(waiting)
  let state: GameState = { ...baseState(hands, { currentSeat: winnerSeat, phase: 'awaitingDraw', wall: { tiles: [c5!, ...idsFor('C6', 4)], frontIndex: 0, backIndex: 4 } }), rulesMode: 'practice' }
  state = applyMove(state, winnerSeat, { kind: 'draw' })
  return applyMove(state, winnerSeat, { kind: 'selfDrawWin' })
}

describe('ScoreScreen', () => {
  it('renders nothing while the hand is still in progress', () => {
    const state = baseState([handWith([]), handWith([]), handWith([]), handWith([])])
    const { container } = render(<ScoreScreen state={state} matchScores={ZERO_SCORES} onNextHand={() => {}} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows a no-winner panel for an exhaustive draw', () => {
    const state: GameState = {
      ...baseState([handWith([]), handWith([]), handWith([]), handWith([])]),
      phase: 'handEnded',
      result: { outcome: 'exhaustiveDraw' },
    }
    render(<ScoreScreen state={state} matchScores={ZERO_SCORES} onNextHand={() => {}} />)
    expect(screen.getByTestId('score-screen-draw')).toBeInTheDocument()
    expect(screen.queryByTestId('score-screen-win')).not.toBeInTheDocument()
    expect(screen.getByTestId('score-screen-human-result')).toHaveTextContent('Nobody won, so no points changed hands.')
    for (const seat of [0, 1, 2, 3]) expect(screen.getByTestId(`score-screen-settlement-${seat}`)).toHaveTextContent(/^0$/)
  })

  it('shows the winner, a non-empty fan breakdown, and a balanced settlement for a self-draw win', () => {
    const state = selfDrawWinState()
    render(<ScoreScreen state={state} matchScores={ZERO_SCORES} onNextHand={() => {}} />)

    expect(screen.getByTestId('score-screen-win')).toHaveTextContent('You won')
    expect(screen.getByTestId('score-screen-human-result')).toHaveTextContent(/^You received \d+: \d+ from each player\.$/)
    const fanItems = screen.getByRole('list', { name: 'Fan breakdown' }).querySelectorAll('[role="listitem"]')
    expect(fanItems.length).toBeGreaterThan(0)

    const total = ([0, 1, 2, 3] as const)
      .map((seat) => {
        const el = screen.getByTestId(`score-screen-settlement-${seat}`)
        return Number(el.textContent)
      })
      .reduce((sum, amount) => sum + amount, 0)
    expect(total).toBe(0)
  })

  it('shows an informational MCR score and progression choices for a sub-8 Practice win', () => {
    const onNextHand = vi.fn()
    const onContinueLearning = vi.fn()
    render(<ScoreScreen state={practiceWinState()} rulesMode="practice" matchScores={ZERO_SCORES} onNextHand={onNextHand} onContinueLearning={onContinueLearning} />)
    expect(screen.getByTestId('score-screen-win')).toHaveTextContent('You win the hand')
    expect(screen.getByText(/winning method: self-drawn/i)).toBeInTheDocument()
    expect(screen.getByText(/completed four groups and a pair/i)).toBeInTheDocument()
    expect(screen.getByText(/MCR point total: 6 points/i)).toBeInTheDocument()
    expect(screen.getByText(/ignores the normal 8-point minimum/i)).toBeInTheDocument()
    expect(screen.getByTestId('practice-no-match-score')).toHaveTextContent(/does not affect match score/i)
    expect(screen.queryByTestId('score-screen-human-result')).not.toBeInTheDocument()
    expect(screen.queryByTestId('score-screen-settlement-0')).not.toBeInTheDocument()
    expect(screen.queryByText('Match total')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Practice Another Hand' }))
    fireEvent.click(screen.getByRole('button', { name: 'Continue Learning' }))
    expect(onNextHand).toHaveBeenCalledOnce()
    expect(onContinueLearning).toHaveBeenCalledOnce()
  })

  it('describes a bot Practice win from the winner perspective and keeps the human hand separate', () => {
    render(<ScoreScreen state={practiceWinState(1)} rulesMode="practice" matchScores={{ 0: -20, 1: 60, 2: -20, 3: -20 }} onNextHand={() => {}} />)

    expect(screen.getByRole('heading', { name: 'South wins the hand' })).toBeInTheDocument()
    expect(screen.getByText(/South completed four groups and a pair/i)).toBeInTheDocument()
    expect(screen.queryByText(/You completed four groups and a pair/i)).not.toBeInTheDocument()
    expect(screen.getByText("South's completed-hand fan breakdown")).toBeInTheDocument()
    expect(screen.getByText(/MCR point total: 6 points/i)).toBeInTheDocument()

    const human = screen.getByTestId('practice-human-hand-at-end')
    expect(human).toHaveTextContent('Your hand was incomplete when play ended')
    expect(human).toHaveTextContent('not assigned a completed-hand MCR score')
    expect(screen.queryByTestId('score-screen-settlement-1')).not.toBeInTheDocument()
    expect(screen.queryByTestId('score-screen-match-score-1')).not.toBeInTheDocument()
  })

  it('renders per-seat match scores', () => {
    const state = selfDrawWinState()
    render(<ScoreScreen state={state} matchScores={{ 0: 16, 1: -8, 2: -4, 3: -4 }} onNextHand={() => {}} />)
    expect(screen.getByTestId('score-screen-match-score-0')).toHaveTextContent('+16')
    expect(screen.getByTestId('score-screen-match-score-1')).toHaveTextContent('-8')
  })

  it('calls onFanClick with the fan id when a fan name is clicked (only when the prop is provided)', () => {
    const state = selfDrawWinState()
    const { rerender } = render(<ScoreScreen state={state} matchScores={ZERO_SCORES} onNextHand={() => {}} />)
    // Without onFanClick, fan names render as plain text, not buttons.
    expect(screen.getByRole('list', { name: 'Fan breakdown' }).querySelector('button')).not.toBeInTheDocument()

    const onFanClick = vi.fn()
    rerender(<ScoreScreen state={state} matchScores={ZERO_SCORES} onNextHand={() => {}} onFanClick={onFanClick} />)
    const firstFanButton = screen.getByRole('list', { name: 'Fan breakdown' }).querySelector('button')!
    fireEvent.click(firstFanButton)
    expect(onFanClick).toHaveBeenCalledWith(expect.any(Number))
  })

  it('only shows "Review this hand" when onReviewHand is provided, and calls it when clicked', () => {
    const state = selfDrawWinState()
    const { rerender } = render(<ScoreScreen state={state} matchScores={ZERO_SCORES} onNextHand={() => {}} />)
    expect(screen.queryByRole('button', { name: 'Review this hand' })).not.toBeInTheDocument()

    const onReviewHand = vi.fn()
    rerender(<ScoreScreen state={state} matchScores={ZERO_SCORES} onNextHand={() => {}} onReviewHand={onReviewHand} />)
    fireEvent.click(screen.getByRole('button', { name: 'Review this hand' }))
    expect(onReviewHand).toHaveBeenCalledTimes(1)
  })

  it('calls onNextHand when the button is clicked', () => {
    const onNextHand = vi.fn()
    const state = selfDrawWinState()
    render(<ScoreScreen state={state} matchScores={ZERO_SCORES} onNextHand={onNextHand} />)
    fireEvent.click(screen.getByRole('button', { name: 'Next hand' }))
    expect(onNextHand).toHaveBeenCalledTimes(1)
  })

  it('offers Finish match instead of another hand when the match is complete', () => {
    const onMatchComplete = vi.fn()
    const state: GameState = { ...baseState([handWith([]), handWith([]), handWith([]), handWith([])]), phase: 'handEnded', result: { outcome: 'exhaustiveDraw' } }
    render(<ScoreScreen state={state} matchScores={ZERO_SCORES} onNextHand={() => {}} matchCompleted onMatchComplete={onMatchComplete} />)
    fireEvent.click(screen.getByRole('button', { name: 'Finish match' }))
    expect(onMatchComplete).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: 'Next hand' })).not.toBeInTheDocument()
  })
})

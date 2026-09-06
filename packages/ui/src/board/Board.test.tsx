import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { startHand, startMatch, typeIdOfInstance, type GameState } from '@mahjong-mcr/engine'
import { sortByMode } from '../hand/handOrder.js'
import { HUMAN_SEAT } from '../game/humanSeat.js'
import { Board } from './Board.js'

const ZERO_SCORES = { 0: 0, 1: 0, 2: 0, 3: 0 } as const

function stateWithLastDrawnTile(): { state: GameState; drawnTile: number } {
  const state = startHand({ seed: 42, handNumber: 1, prevailingWind: 'east', dealerSeat: 0 })
  const [drawnTile] = state.players[HUMAN_SEAT].hand.concealedTiles
  return { state: { ...state, lastDrawnTile: drawnTile }, drawnTile: drawnTile! }
}

describe('Board', () => {
  it.each([
    [1, 3],
    [3, 1],
  ] as const)('keeps side holder tops aligned when seat %i has eight flowers and seat %i has none', (heavySeat, lightSeat) => {
    const state = startHand({ seed: 42, handNumber: 1, prevailingWind: 'east', dealerSeat: 0 })
    const players = state.players.map((player) => ({
      ...player,
      hand: {
        ...player.hand,
        flowers: player.seat === heavySeat ? Array.from({ length: 8 }, (_, index) => 136 + index) : [],
      },
    })) as GameState['players']
    render(
      <Board
        state={{ ...state, players }}
        matchState={startMatch(1)}
        matchScores={ZERO_SCORES}
        isHumanTurn={false}
        selectedTileId={null}
        onTileClick={() => {}}
        selectedTypeId={null}
        onInspectTile={() => {}}
        enableSharedLayout={false}
      />,
    )

    const topOf = (seat: number) => {
      const holder = screen.getByTestId(`seat-${seat}-wooden-rack`).closest<HTMLElement>('.absolute')!
      return Number.parseFloat(holder.style.top) + Number.parseFloat(holder.style.marginTop)
    }
    expect(topOf(heavySeat)).toBeCloseTo(topOf(lightSeat))
  })

  // The former 'first fresh-deal frame' test was removed with the initial-deal
  // presentation layer itself: Board no longer accepts an intermediate deal
  // frame, so there is no pre-deal wall/empty-hand state left to assert. The
  // replacement guarantee is the opposite assertion — App.test.tsx's "renders a
  // fresh game directly as the authoritative completed post-deal board".
  // See docs/product-learning-strategy.md §9.
  it('renders the authoritative dealt hand, never a full 144-tile pre-deal wall', () => {
    const state = startHand({ seed: 42, handNumber: 1, prevailingWind: 'east', dealerSeat: 0 })
    const { container } = render(
      <Board
        state={state}
        matchState={startMatch(1)}
        matchScores={ZERO_SCORES}
        isHumanTurn={false}
        selectedTileId={null}
        onTileClick={() => {}}
        selectedTypeId={null}
        onInspectTile={() => {}}
      />,
    )

    expect(screen.getByTestId('game-board')).not.toHaveAttribute('data-initial-deal')
    expect(container.querySelectorAll('[data-wall-layer]').length).toBeLessThan(144)
    expect(screen.queryAllByTestId(/^hand-tile-/).length).toBeGreaterThan(0)
  })

  it('marks the active seat with a non-colour border state and a visible turn label', () => {
    const state = startHand({ seed: 42, handNumber: 1, prevailingWind: 'east', dealerSeat: 0 })
    render(
      <Board
        state={state}
        matchState={startMatch(1)}
        matchScores={ZERO_SCORES}
        isHumanTurn={true}
        selectedTileId={null}
        onTileClick={() => {}}
        selectedTypeId={null}
        onInspectTile={() => {}}
      />,
    )

    const activeBand = screen.getByTestId(`seat-${state.currentSeat}-turn`).parentElement!
    expect(activeBand).toHaveAttribute('data-active-turn', 'true')
    expect(activeBand.className).toContain('border-emerald')
    expect(screen.getByTestId(`seat-${state.currentSeat}-turn`)).toHaveTextContent('Your turn')
  })

  it("marks GameState.lastDrawnTile in the human's hand while it is their discard turn", () => {
    const { state, drawnTile } = stateWithLastDrawnTile()

    render(
      <Board
        state={state}
        matchState={startMatch(1)}
        matchScores={ZERO_SCORES}
        isHumanTurn={true}
        selectedTileId={null}
        onTileClick={() => {}}
        selectedTypeId={null}
        onInspectTile={() => {}}
      />,
    )

    expect(screen.getByTestId(`hand-tile-${drawnTile}`).className).toContain('ring-sky-400')
  })

  it("does not mark any tile as just-drawn when it isn't the human's turn to discard", () => {
    const { state, drawnTile } = stateWithLastDrawnTile()

    render(
      <Board
        state={state}
        matchState={startMatch(1)}
        matchScores={ZERO_SCORES}
        isHumanTurn={false}
        selectedTileId={null}
        onTileClick={() => {}}
        selectedTypeId={null}
        onInspectTile={() => {}}
      />,
    )

    expect(screen.getByTestId(`hand-tile-${drawnTile}`).className).not.toContain('ring-sky-400')
  })

  it("reveals every bot seat's concealed tiles once the hand has ended, instead of leaving them as backs", () => {
    const state = startHand({ seed: 42, handNumber: 1, prevailingWind: 'east', dealerSeat: 0 })
    const endedState: GameState = { ...state, phase: 'handEnded' }

    render(
      <Board
        state={endedState}
        matchState={startMatch(1)}
        matchScores={ZERO_SCORES}
        isHumanTurn={false}
        selectedTileId={null}
        onTileClick={() => {}}
        selectedTypeId={null}
        onInspectTile={() => {}}
      />,
    )

    for (const seat of [1, 2, 3] as const) {
      expect(screen.queryAllByTestId(new RegExp(`^seat-${seat}-back-`))).toHaveLength(0)
      const revealed = screen.getAllByTestId(new RegExp(`^seat-${seat}-revealed-`))
      expect(revealed.length).toBe(endedState.players[seat]!.hand.concealedTiles.length)
    }
  })

  it("defaults the human hand back to suit-sorted after a Restart lands on hand 1 again, not a reconcile against the abandoned match's hand 1", () => {
    // Both hands are GameState.handNumber 1 — matching a real Restart, which
    // always begins a new match back at hand 1 (see useHandOrder's own
    // comment on why it must key off GameState.seed, not handNumber, to
    // tell these apart). Different seeds give genuinely unrelated deals.
    const stateA = startHand({ seed: 1, handNumber: 1, prevailingWind: 'east', dealerSeat: 0 })
    const stateB = startHand({ seed: 2, handNumber: 1, prevailingWind: 'east', dealerSeat: 0 })

    const props = {
      matchState: startMatch(1),
      matchScores: ZERO_SCORES,
      isHumanTurn: false,
      selectedTileId: null,
      onTileClick: () => {},
      selectedTypeId: null,
      onInspectTile: () => {},
    } as const

    const { rerender } = render(<Board state={stateA} {...props} />)
    rerender(<Board state={stateB} {...props} />)

    const renderedOrder = screen.getAllByTestId(/^hand-tile-/).map((el) => Number(el.getAttribute('data-tile-id')))
    const expectedOrder = sortByMode(stateB.players[HUMAN_SEAT].hand.concealedTiles, 'suit')
    expect(renderedOrder.map(typeIdOfInstance)).toEqual(expectedOrder.map(typeIdOfInstance))
  })
})

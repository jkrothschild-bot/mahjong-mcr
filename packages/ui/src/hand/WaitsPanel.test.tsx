import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { emptyHand, startHand, TILE_TYPE_BY_ID, typeIdOfInstance, type GameState, type Hand, type TileInstanceId, type TileTypeId } from '@mahjong-mcr/engine'
import { WaitsPanel } from './WaitsPanel.js'

function idsFor(typeId: TileTypeId, count: number): TileInstanceId[] {
  const ids: TileInstanceId[] = []
  for (let i = 0; i < TILE_TYPE_BY_ID.length && ids.length < count; i++) {
    if (typeIdOfInstance(i) === typeId) ids.push(i)
  }
  if (ids.length < count) throw new Error(`Not enough tiles of type ${typeId} (wanted ${count})`)
  return ids
}

function stateWith(concealedTiles: TileInstanceId[]): GameState {
  const state = startHand({ seed: 1, handNumber: 1, prevailingWind: 'east', dealerSeat: 0 })
  const hand: Hand = { ...emptyHand(), concealedTiles }
  state.players[0]!.hand = hand
  return state
}

describe('WaitsPanel', () => {
  it('renders nothing when the hand is not tenpai', () => {
    const state = stateWith([...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1)])
    const { container } = render(<WaitsPanel state={state} forSeat={0} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows both sides of the C3-C4 two-sided wait, with real scores and an expandable set of other winning conditions', () => {
    const state = stateWith([
      ...idsFor('C3', 1),
      ...idsFor('C4', 1),
      ...idsFor('D4', 1),
      ...idsFor('D5', 1),
      ...idsFor('D6', 1),
      ...idsFor('B7', 1),
      ...idsFor('B8', 1),
      ...idsFor('B9', 1),
      ...idsFor('DW', 3),
      ...idsFor('C9', 2),
    ])
    render(<WaitsPanel state={state} forSeat={0} />)

    const panel = screen.getByTestId('waits-panel')
    expect(panel).toBeInTheDocument()
    expect(screen.getByTestId('wait-C2')).toBeInTheDocument()
    expect(screen.getByTestId('wait-C5')).toBeInTheDocument()
    expect(panel).toHaveTextContent(/pts if claimed/)
    expect(panel).toHaveTextContent(/pts if self-drawn/)

    const c2 = screen.getByTestId('wait-C2')
    expect(c2).toHaveTextContent('Other winning conditions')
    expect(c2).toHaveTextContent(/robbing a kong/i)
    expect(c2).toHaveTextContent(/kong's replacement tile/i)
  })

  // Section 4 (decisions.md #58): grounded in the REAL current table state,
  // not a partial (wind-only) context — an empty wall makes a self-draw
  // right now genuinely Last Tile Draw (+8), and this must show up in the
  // PRIMARY score itself, not require a caller to separately guess at it.
  it('reflects the real current wall state in the primary self-draw score (Last Tile Draw)', () => {
    const concealedTiles = [
      ...idsFor('C3', 1),
      ...idsFor('C4', 1),
      ...idsFor('D4', 1),
      ...idsFor('D5', 1),
      ...idsFor('D6', 1),
      ...idsFor('B7', 1),
      ...idsFor('B8', 1),
      ...idsFor('B9', 1),
      ...idsFor('DW', 3),
      ...idsFor('C9', 2),
    ]
    // Scoped to the dedicated scenario-score testid, not a regex over the
    // block's whole textContent — a below-minimum scenario's own "Minimum
    // to win: 8 pts" chip also ends in "pts", ambiguous for any pattern
    // matching on "pts" alone. Scenario order within the block is fixed
    // (discard, self-draw, then the two "Other winning conditions" entries)
    // — index 1 is always the primary self-draw score.
    const selfDrawPoints = (container: HTMLElement) => Number(within(container).getAllByTestId('scenario-score')[1]!.textContent)

    const ordinary = stateWith(concealedTiles)
    const { unmount } = render(<WaitsPanel state={ordinary} forSeat={0} />)
    const ordinaryPoints = selfDrawPoints(screen.getByTestId('wait-C2'))
    unmount()

    const wallEmpty = { ...ordinary, wall: { ...ordinary.wall, frontIndex: 1, backIndex: 0 } }
    render(<WaitsPanel state={wallEmpty} forSeat={0} />)
    expect(selfDrawPoints(screen.getByTestId('wait-C2'))).toBe(ordinaryPoints + 8) // Last Tile Draw
  })

  // The below-minimum redesign this test file's own history motivated: a
  // real fixture where the primary self-draw scenario genuinely falls
  // short must show BOTH facts — the actual score and the rulebook
  // minimum — as separate, clearly labelled elements, never a single
  // muted aside easy to miss, and never a claim that the hand "cannot win."
  it('shows the score and the rulebook minimum as two separate facts when a scenario falls short', () => {
    const state = stateWith([
      ...idsFor('D4', 1), ...idsFor('D5', 1), ...idsFor('D6', 1),
      ...idsFor('B7', 1), ...idsFor('B8', 1), ...idsFor('B9', 1),
      ...idsFor('DW', 3), ...idsFor('C9', 2), ...idsFor('DG', 2),
    ])
    render(<WaitsPanel state={state} forSeat={0} />)

    const c9 = screen.getByTestId('wait-C9')
    expect(within(c9).getAllByTestId('scenario-score')[0]).toHaveTextContent('5 pts') // Decision #67, discard-completed pung.
    expect(within(c9).getAllByTestId('scenario-minimum')[0]).toHaveTextContent('Minimum to win: 8 pts')
    expect(c9).not.toHaveTextContent(/cannot|impossible|not eligible/i)

    // The OTHER wait on this hand (DG) meets the minimum on both real
    // primary scenarios — no minimum chip should appear for it at all.
    const dg = screen.getByTestId('wait-DG')
    expect(within(dg).queryAllByTestId('scenario-minimum')).toHaveLength(0)
  })
})

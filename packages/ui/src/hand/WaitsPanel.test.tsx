import { render, screen } from '@testing-library/react'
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
    const ordinary = stateWith(concealedTiles)
    const { unmount } = render(<WaitsPanel state={ordinary} forSeat={0} />)
    const ordinaryText = screen.getByTestId('wait-C2').textContent!
    unmount()

    const wallEmpty = { ...ordinary, wall: { ...ordinary.wall, frontIndex: 1, backIndex: 0 } }
    render(<WaitsPanel state={wallEmpty} forSeat={0} />)
    const wallEmptyText = screen.getByTestId('wait-C2').textContent!

    const selfDrawPoints = (text: string) => Number(/(\d+) pts if self-drawn/.exec(text)![1])
    expect(selfDrawPoints(wallEmptyText)).toBe(selfDrawPoints(ordinaryText) + 8) // Last Tile Draw
  })
})

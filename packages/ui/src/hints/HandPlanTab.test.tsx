import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { emptyHand, startHand, TILE_TYPE_BY_ID, typeIdOfInstance, type GameState, type Hand, type Meld, type TileInstanceId, type TileTypeId, type Wind } from '@mahjong-mcr/engine'
import { HandPlanTab } from './HandPlanTab.js'

function idsFor(typeId: TileTypeId, count: number): TileInstanceId[] {
  const ids: TileInstanceId[] = []
  for (let i = 0; i < TILE_TYPE_BY_ID.length && ids.length < count; i++) {
    if (typeIdOfInstance(i) === typeId) ids.push(i)
  }
  if (ids.length < count) throw new Error(`Not enough tiles of type ${typeId} (wanted ${count})`)
  return ids
}

function handWith(concealedTiles: TileInstanceId[], melds: Meld[] = []): Hand {
  return { ...emptyHand(), concealedTiles, melds }
}

// WaitsPanel now reads real table state (Section 4) rather than a bare
// Hand — installs the same hand into seat 0 of a freshly-dealt game so its
// scoring stays consistent with what computeHandPlan (still hand+wind
// based) is asked about in the same render.
function stateWith(hand: Hand, prevailingWind: Wind, seatWind: Wind): GameState {
  const state = startHand({ seed: 1, handNumber: 1, prevailingWind, dealerSeat: 0 })
  state.players[0]!.hand = hand
  state.players[0]!.seatWind = seatWind
  return state
}

function currentShapeSummary() {
  // The route table below repeats shanten numbers per-shape (e.g. a route
  // row can also read "8-shanten"), so a bare screen.getByText(/shanten/)
  // is ambiguous now that Stage 1's route table lives on this tab too —
  // scope to the summary line specifically.
  return screen.getByText(/current shape/i).nextElementSibling!
}

describe('HandPlanTab', () => {
  it('states the closest shape pre-tenpai, with no fan warning', () => {
    const hand = handWith([...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1)])
    render(<HandPlanTab hand={hand} prevailingWind="east" seatWind="east" state={stateWith(hand, 'east', 'east')} forSeat={0} />)
    expect(currentShapeSummary()).toHaveTextContent('Closest shape: Standard')
    expect(screen.getByRole('list', { name: 'Route table' })).toHaveTextContent('Standard')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  // The header used to repeat a bare shanten figure (or "Tenpai"/"Complete")
  // that always exactly matched one row already in the table below — pure
  // duplication. It now states which shape is closest instead, a fact the
  // table doesn't already spell out on its own.
  it('never repeats a bare shanten figure in the header', () => {
    const hand = handWith([...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1)])
    render(<HandPlanTab hand={hand} prevailingWind="east" seatWind="east" state={stateWith(hand, 'east', 'east')} forSeat={0} />)
    expect(currentShapeSummary()).not.toHaveTextContent(/shanten/i)
    expect(currentShapeSummary()).not.toHaveTextContent(/tenpai/i)
    expect(currentShapeSummary()).toHaveTextContent('Closest shape:')
  })

  it('lists an already-exposed dragon pung as locked in', () => {
    const dragonPung: Meld = { id: '0-0', kind: 'pung', exposure: 'exposed', tiles: idsFor('DW', 3), ownerSeat: 0 }
    const hand = handWith([...idsFor('C1', 1), ...idsFor('C4', 1)], [dragonPung])
    render(<HandPlanTab hand={hand} prevailingWind="east" seatWind="east" state={stateWith(hand, 'east', 'east')} forSeat={0} />)
    expect(screen.getByRole('list', { name: 'Locked-in fans' })).toHaveTextContent('Dragon Pung')
  })

  // Same mixed-value shanpon fixture (C9/DG) verified computationally in
  // the engine's hints.test.ts: C9-discard scores 7, everything else 8+.
  // The OLD superseded behaviour was a single BLANKET "your current waits
  // fall short" headline/banner covering the whole hand — removed
  // (decisions.md #58) since it was a negative eligibility claim computed
  // from partial context. What replaces it (Section 4) is the opposite
  // shape: a per-SCENARIO caveat attached only to the one losing branch,
  // never a standalone alarm — this test now confirms exactly that shape.
  it('shows the 8-point-minimum caveat only on the specific scenario that falls short, never as a standalone alert', () => {
    const hand = handWith([
      ...idsFor('D4', 1),
      ...idsFor('D5', 1),
      ...idsFor('D6', 1),
      ...idsFor('B7', 1),
      ...idsFor('B8', 1),
      ...idsFor('B9', 1),
      ...idsFor('DW', 3),
      ...idsFor('C9', 2),
      ...idsFor('DG', 2),
    ])
    render(<HandPlanTab hand={hand} prevailingWind="east" seatWind="north" state={stateWith(hand, 'east', 'north')} forSeat={0} />)
    expect(currentShapeSummary()).toHaveTextContent('Closest shape: Standard')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(currentShapeSummary()).not.toHaveTextContent(/8-point minimum/)

    const c9 = screen.getByTestId('wait-C9')
    expect(within(c9).getAllByTestId('scenario-score')[0]).toHaveTextContent('5 pts') // Decision #67, discard-completed pung.
    expect(within(c9).getAllByTestId('scenario-minimum')[0]).toHaveTextContent('Minimum to win: 8 pts')
    const dg = screen.getByTestId('wait-DG')
    expect(within(dg).queryAllByTestId('scenario-minimum')).toHaveLength(0)
  })

  it('preserves real ready-hand waits and their scores inside Hint', () => {
    const hand = handWith([
      ...idsFor('C3', 1), ...idsFor('C4', 1),
      ...idsFor('D4', 1), ...idsFor('D5', 1), ...idsFor('D6', 1),
      ...idsFor('B7', 1), ...idsFor('B8', 1), ...idsFor('B9', 1),
      ...idsFor('DW', 3), ...idsFor('C9', 2),
    ])
    render(<HandPlanTab hand={hand} prevailingWind="east" seatWind="east" state={stateWith(hand, 'east', 'east')} forSeat={0} />)

    const waits = screen.getByRole('region', { name: 'Ready hand — waits' })
    expect(waits).toHaveTextContent('2 Characters')
    expect(waits).toHaveTextContent('5 Characters')
    expect(waits).toHaveTextContent(/pts if claimed/)
    expect(waits).toHaveTextContent(/pts if self-drawn/)
  })

  // KICKOFF-phase10 gap fix, verbatim example from the task: a hand
  // 4-shanten by Seven Pairs and 5-shanten by Standard (the same live hand
  // hints.test.ts's kickoffLiveHand fixture uses) has only a 1-shanten gap
  // — inside VIABLE_ROUTE_SHANTEN_MARGIN — so BOTH routes still show as
  // viable in the table, even though the header names a single closest
  // shape (Seven Pairs, 4 < 5 — an unambiguous numeric fact, not a tie).
  // "Closest" and "still viable" are two different, coexisting facts; this
  // fixture is exactly where they diverge.
  it('names the numerically closest shape while still marking both routes viable', () => {
    const hand = handWith([
      ...idsFor('C1', 1), ...idsFor('C2', 3), ...idsFor('C6', 1), ...idsFor('C9', 1),
      ...idsFor('D4', 1),
      ...idsFor('B3', 1), ...idsFor('B5', 2), ...idsFor('B8', 1),
      ...idsFor('WE', 1), ...idsFor('WS', 1), ...idsFor('WN', 1),
    ])
    render(<HandPlanTab hand={hand} prevailingWind="east" seatWind="north" state={stateWith(hand, 'east', 'north')} forSeat={0} />)

    expect(currentShapeSummary()).toHaveTextContent('Closest shape: Seven Pairs')
    const routeTable = screen.getByRole('list', { name: 'Route table' })
    expect(routeTable).toHaveTextContent('5-shanten') // Standard
    expect(routeTable).toHaveTextContent('4-shanten') // Seven Pairs
    const standardRow = screen.getByText('Standard (4 sets + pair)').closest('li')!
    const sevenPairsRow = screen.getByText('Seven Pairs').closest('li')!
    expect(standardRow).toHaveTextContent('●') // both marked viable
    expect(sevenPairsRow).toHaveTextContent('●')
  })

  // The other half of the same fix: same "Closest shape" wording either
  // way — the header states a fact, never a recommendation — but here
  // Standard is unambiguously closest (tenpai) while Seven Pairs sits
  // several shanten back (only 3 of its 8 needed pairs exist).
  it('names the closest shape when it clearly leads, same wording as a near tie', () => {
    const hand = handWith([
      ...idsFor('C3', 1),
      ...idsFor('C4', 1),
      ...idsFor('B7', 1),
      ...idsFor('B8', 1),
      ...idsFor('B9', 1),
      ...idsFor('DW', 3),
      ...idsFor('DG', 3),
      ...idsFor('C9', 2),
    ])
    render(<HandPlanTab hand={hand} prevailingWind="east" seatWind="north" state={stateWith(hand, 'east', 'north')} forSeat={0} />)
    expect(currentShapeSummary()).toHaveTextContent('Closest shape: Standard')
  })

  it('hides the fan-scoring waits panel in Practice mode', () => {
    const hand = handWith([
      ...idsFor('C3', 1), ...idsFor('C4', 1),
      ...idsFor('D4', 1), ...idsFor('D5', 1), ...idsFor('D6', 1),
      ...idsFor('B7', 1), ...idsFor('B8', 1), ...idsFor('B9', 1),
      ...idsFor('DW', 3), ...idsFor('C9', 2),
    ])
    render(<HandPlanTab hand={hand} prevailingWind="east" seatWind="east" state={stateWith(hand, 'east', 'east')} forSeat={0} rulesMode="practice" />)
    expect(screen.queryByRole('region', { name: 'Ready hand — waits' })).not.toBeInTheDocument()
  })
})

import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { emptyHand, startHand, TILE_TYPE_BY_ID, typeIdOfInstance, type Hand, type TileInstanceId, type TileTypeId } from '@mahjong-mcr/engine'
import { HintPanel } from './HintPanel.js'

function idsFor(typeId: TileTypeId, count: number): TileInstanceId[] {
  const ids: TileInstanceId[] = []
  for (let i = 0; i < TILE_TYPE_BY_ID.length && ids.length < count; i++) {
    if (typeIdOfInstance(i) === typeId) ids.push(i)
  }
  if (ids.length < count) throw new Error(`Not enough tiles of type ${typeId} (wanted ${count})`)
  return ids
}

function handWith(concealedTiles: TileInstanceId[]): Hand {
  return { ...emptyHand(), concealedTiles }
}

const state = startHand({ seed: 1, handNumber: 1, prevailingWind: 'east', dealerSeat: 0 })

describe('HintPanel', () => {
  it('opens on the Hand Coach tab by default, with real content', () => {
    const hand = handWith([...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1)])
    render(<HintPanel hand={hand} prevailingWind="east" seatWind="east" state={state} forSeat={0} selectedTypeId={null} onClose={() => {}} onOpenEncyclopedia={() => {}} />)
    expect(screen.getByRole('tab', { name: 'Hand Coach' })).toHaveAttribute('aria-selected', 'true')
  })

  it('switches among all four tabs with correct selection state', () => {
    const hand = handWith([...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1)])
    render(<HintPanel hand={hand} prevailingWind="east" seatWind="east" state={state} forSeat={0} selectedTypeId={null} onClose={() => {}} onOpenEncyclopedia={() => {}} />)

    fireEvent.click(screen.getByRole('tab', { name: 'Hand plan' }))
    expect(screen.getByRole('tab', { name: 'Hand plan' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Hand Coach' })).toHaveAttribute('aria-selected', 'false')
    // The route table now repeats shanten numbers per-shape, so a bare
    // /shanten/ text query is ambiguous — just assert the Hand plan tab's
    // own content rendered.
    expect(screen.getByRole('list', { name: 'Route table' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Scoring Opportunities' }))
    expect(screen.getByRole('tab', { name: 'Scoring Opportunities' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Hand plan' })).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByTestId('route-to-points-panel')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Tile Discard Safety' }))
    expect(screen.getByRole('tab', { name: 'Tile Discard Safety' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText(/Tap any tile/)).toBeInTheDocument()
  })

  it('keeps Practice guidance completion-focused and removes Scoring Opportunities', () => {
    const hand = handWith([...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1)])
    render(<HintPanel hand={hand} prevailingWind="east" seatWind="east" state={state} forSeat={0} selectedTypeId={null} onClose={() => {}} onOpenEncyclopedia={() => {}} rulesMode="practice" />)
    expect(screen.queryByRole('tab', { name: 'Scoring Opportunities' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'Hand plan' }))
    expect(screen.getByText(/make four groups and a pair/i)).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Route table' }).querySelectorAll('[role="listitem"]')).toHaveLength(1)
    expect(screen.getByRole('list', { name: 'Route table' })).toHaveTextContent('Standard')
  })

  it('shows a safety rating on the Tile Discard Safety tab once a tile is selected', () => {
    const hand = handWith([...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1)])
    render(
      <HintPanel hand={hand} prevailingWind="east" seatWind="east" state={state} forSeat={0} selectedTypeId="C5" onClose={() => {}} onOpenEncyclopedia={() => {}} />,
    )
    fireEvent.click(screen.getByRole('tab', { name: 'Tile Discard Safety' }))
    expect(screen.getByTestId('tile-safety-rating')).toBeInTheDocument()
  })

  it('calls onClose when the Close button is clicked', () => {
    const onClose = vi.fn()
    const hand = handWith([...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1)])
    render(<HintPanel hand={hand} prevailingWind="east" seatWind="east" state={state} forSeat={0} selectedTypeId={null} onClose={onClose} onOpenEncyclopedia={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('calls onOpenEncyclopedia when the Fan encyclopedia link is clicked', () => {
    const onOpenEncyclopedia = vi.fn()
    const hand = handWith([...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1)])
    render(
      <HintPanel
        hand={hand}
        prevailingWind="east"
        seatWind="east"
        state={state}
        forSeat={0}
        selectedTypeId={null}
        onClose={() => {}}
        onOpenEncyclopedia={onOpenEncyclopedia}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Fan encyclopedia' }))
    expect(onOpenEncyclopedia).toHaveBeenCalledOnce()
  })

  it('moves by pointer drag while leaving the surrounding board layer interactive', () => {
    const hand = handWith([...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1)])
    render(<HintPanel hand={hand} prevailingWind="east" seatWind="east" state={state} forSeat={0} selectedTypeId={null} onClose={() => {}} onOpenEncyclopedia={() => {}} />)

    const layer = screen.getByTestId('hint-window-layer')
    const panel = screen.getByTestId('hint-panel')
    const move = screen.getByRole('button', { name: 'Move Hand Coach window' })
    expect(layer).toHaveClass('pointer-events-none')
    expect(panel).toHaveClass('pointer-events-auto')
    expect(layer).not.toHaveClass('bg-black/50')

    fireEvent.pointerDown(move, { button: 0, pointerId: 7, clientX: 100, clientY: 100 })
    fireEvent.pointerMove(move, { pointerId: 7, clientX: 160, clientY: 140 })
    fireEvent.pointerUp(move, { pointerId: 7, clientX: 160, clientY: 140 })
    expect(panel).toHaveStyle({ transform: 'translate3d(60px, 40px, 0)' })
  })

  it('supports keyboard movement and Home to recenter', () => {
    const hand = handWith([...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1)])
    render(<HintPanel hand={hand} prevailingWind="east" seatWind="east" state={state} forSeat={0} selectedTypeId={null} onClose={() => {}} onOpenEncyclopedia={() => {}} />)

    const panel = screen.getByTestId('hint-panel')
    const move = screen.getByRole('button', { name: 'Move Hand Coach window' })
    fireEvent.keyDown(move, { key: 'ArrowRight' })
    fireEvent.keyDown(move, { key: 'ArrowDown', shiftKey: true })
    expect(panel).toHaveStyle({ transform: 'translate3d(24px, 48px, 0)' })

    fireEvent.keyDown(move, { key: 'Home' })
    expect(panel).toHaveStyle({ transform: 'translate3d(0px, 0px, 0)' })
  })

  it('does not render the Hand Coach for a bot seat', () => {
    const hand = handWith([...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1)])
    render(<HintPanel hand={hand} prevailingWind="east" seatWind="south" state={state} forSeat={1} selectedTypeId={null} onClose={() => {}} onOpenEncyclopedia={() => {}} />)
    expect(screen.queryByTestId('hint-panel')).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Scoring Opportunities' })).not.toBeInTheDocument()
  })
})

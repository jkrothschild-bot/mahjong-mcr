import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { startHand, type GameState } from '@mahjong-mcr/engine'
import { getBoardRegions, MIN_DESIGN_WIDTH } from '../stage/stageLayout.js'
import { applyDevOccupancy } from '../dev/devOccupancy.js'
import { DiscardField } from './DiscardField.js'

function freshState(): GameState {
  return startHand({ seed: 1, handNumber: 1, prevailingWind: 'east', dealerSeat: 0 })
}

// A discard used to only register as a drop when dragged precisely onto
// DiscardField's own "you" sub-zone — the player had to aim at one specific
// quadrant of the shared field rather than anywhere within it. Now the whole
// field (every zone combined, the area bounded by the wall ring) is one
// drop target.
describe('DiscardField drop target', () => {
  it('spans the entire shared discard field (all four zones), not just the "you" sub-zone', () => {
    render(<DiscardField state={freshState()} />)

    // Positioned's own outer wrapper carries the actual rendered box size —
    // the div under test (data-testid) is its child, sized via h-full/w-full.
    const wrapper = screen.getByTestId('discard-zone-drop-target').parentElement!

    const regions = getBoardRegions(MIN_DESIGN_WIDTH).discards
    const expectedWidth = regions.east.x + regions.east.width - regions.west.x
    const expectedHeight = regions.west.height

    expect(wrapper.style.width).toBe(`${expectedWidth}px`)
    expect(wrapper.style.height).toBe(`${expectedHeight}px`)
    // Sanity: strictly wider than a single zone — proves this isn't still
    // just the old "you"-only target under a renamed testid.
    expect(expectedWidth).toBeGreaterThan(regions.you.width)
  })

  it('renders exactly one drop target for the whole field, not one per zone', () => {
    render(<DiscardField state={freshState()} />)
    expect(screen.getAllByTestId('discard-zone-drop-target')).toHaveLength(1)
  })
})

describe('seat-oriented discard attribution', () => {
  it('renders no wind labels and leaves a visible gap between north and human rivers', () => {
    render(<DiscardField state={applyDevOccupancy(freshState(), 'preview', 0)} />)
    expect(screen.queryByTestId(/discard-zone-label-/)).not.toBeInTheDocument()

    const bounds = (zone: HTMLElement) => [...zone.querySelectorAll('[data-testid^="discard-tile-"]')].map((tile) => {
      const box = tile.parentElement as HTMLElement
      const top = Number.parseFloat(box.style.top) + Number.parseFloat(box.style.marginTop)
      return { top, bottom: top + Number.parseFloat(box.style.height) }
    })
    const north = bounds(screen.getByTestId('discard-zone-north'))
    const human = bounds(screen.getByTestId('discard-zone-you'))
    expect(Math.min(...human.map((box) => box.top)) - Math.max(...north.map((box) => box.bottom))).toBeGreaterThan(0)
  })

  it('uses the same tile size in every river and keeps north below the top wall', () => {
    render(<DiscardField state={applyDevOccupancy(freshState(), 'preview', 0)} />)

    const firstTileBox = (zone: string) => {
      const tile = screen.getByTestId(`discard-zone-${zone}`).querySelector<HTMLElement>('[data-testid^="discard-tile-"]')!
      return tile.parentElement as HTMLElement
    }
    const boxes = ['west', 'you', 'north', 'east'].map(firstTileBox)
    expect(new Set(boxes.map((box) => box.style.width))).toHaveProperty('size', 1)
    expect(new Set(boxes.map((box) => box.style.height))).toHaveProperty('size', 1)

    const north = firstTileBox('north')
    const northTop = Number.parseFloat(north.style.top) + Number.parseFloat(north.style.marginTop)
    const topWall = getBoardRegions(MIN_DESIGN_WIDTH).wall.top
    expect(northTop).toBeGreaterThanOrEqual(topWall.y + topWall.height)
  })

  it('shifts only bot rivers inward without changing sizes or allowing full grids to collide', () => {
    render(<DiscardField state={applyDevOccupancy(freshState(), 'preview', 0)} />)

    const bounds = (zone: string) => {
      const tiles = [...screen.getByTestId(`discard-zone-${zone}`).querySelectorAll<HTMLElement>('[data-testid^="discard-tile-"]')]
      const rects = tiles.map((tile) => {
        const box = tile.closest<HTMLElement>('.absolute')!
        const left = Number.parseFloat(box.style.left) + Number.parseFloat(box.style.marginLeft)
        const top = Number.parseFloat(box.style.top) + Number.parseFloat(box.style.marginTop)
        const width = Number.parseFloat(box.style.width)
        const height = Number.parseFloat(box.style.height)
        return {
          left,
          right: left + width,
          top,
          bottom: top + height,
          width,
          height,
          naturalWidth: Number.parseFloat(tile.style.width),
          naturalHeight: Number.parseFloat(tile.style.height),
        }
      })
      return {
        left: Math.min(...rects.map((rect) => rect.left)),
        right: Math.max(...rects.map((rect) => rect.right)),
        top: Math.min(...rects.map((rect) => rect.top)),
        bottom: Math.max(...rects.map((rect) => rect.bottom)),
        tileWidth: rects[0]!.naturalWidth,
        tileHeight: rects[0]!.naturalHeight,
      }
    }

    const regions = getBoardRegions(MIN_DESIGN_WIDTH)
    const west = bounds('west')
    const north = bounds('north')
    const east = bounds('east')
    const human = bounds('you')
    const westShift = (west.left + west.right) / 2 - (regions.discards.west.x + regions.discards.west.width / 2)
    const eastShift = regions.discards.east.x + regions.discards.east.width / 2 - (east.left + east.right) / 2

    expect(westShift).toBeGreaterThan(0)
    expect(eastShift).toBeCloseTo(westShift)
    expect(north.top).toBeGreaterThan(regions.wall.top.y + regions.wall.top.height)
    expect(human.bottom).toBeCloseTo(regions.discards.you.y + regions.discards.you.height)
    expect(west.right).toBeLessThanOrEqual(north.left)
    expect(east.left).toBeGreaterThanOrEqual(north.right)
    expect(new Set([west.tileWidth, north.tileWidth, east.tileWidth, human.tileWidth])).toHaveProperty('size', 1)
    expect(new Set([west.tileHeight, north.tileHeight, east.tileHeight, human.tileHeight])).toHaveProperty('size', 1)
  })
})

// At reveal, a hand won off a discard renders the claimed tile with the
// winner's hand instead (Board.tsx) — so the river must not draw it too.
describe('DiscardField omitTileId', () => {
  function stateWithDiscards(): { state: GameState; discarded: number } {
    const state = freshState()
    const discarded = state.players[0].hand.concealedTiles[0]!
    const withDiscard: GameState = {
      ...state,
      players: state.players.map((p, i) =>
        i === 0
          ? { ...p, discards: [...p.discards, discarded], hand: { ...p.hand, concealedTiles: p.hand.concealedTiles.slice(1) } }
          : p,
      ) as GameState['players'],
    }
    return { state: withDiscard, discarded }
  }

  it('omits exactly the given tile from its river', () => {
    const { state, discarded } = stateWithDiscards()
    render(<DiscardField state={state} omitTileId={discarded} />)
    expect(screen.queryByTestId(`discard-tile-${discarded}`)).not.toBeInTheDocument()
  })

  it('renders the tile normally when omitTileId is null', () => {
    const { state, discarded } = stateWithDiscards()
    render(<DiscardField state={state} omitTileId={null} />)
    expect(screen.getByTestId(`discard-tile-${discarded}`)).toBeInTheDocument()
  })

  it('gives only the latest discard a temporary physical emphasis', () => {
    const { state, discarded } = stateWithDiscards()
    render(<DiscardField state={state} latestDiscardId={discarded} />)

    const tile = screen.getByTestId(`discard-tile-${discarded}`)
    expect(tile).toHaveAttribute('data-latest-discard', 'true')
    expect(tile.className).toContain('ring-sky-300')
    expect(tile).toHaveAttribute('title', 'Latest discard')
  })
})

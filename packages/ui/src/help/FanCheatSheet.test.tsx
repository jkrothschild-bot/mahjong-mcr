import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ALL_FANS, FAN_REGISTRY } from '@mahjong-mcr/engine'
import { FanCheatSheet } from './FanCheatSheet.js'
import { CHEAT_SHEET_PAGE_POINT_GROUPS, CHEAT_SHEET_PRINT_PAGE_POINT_GROUPS, FAN_CHEAT_SHEET_EXAMPLES } from './fanCheatSheetExamples.js'

describe('FanCheatSheet', () => {
  it('renders the required point groups across exactly two pages', () => {
    render(<FanCheatSheet onClose={() => {}} />)
    const pages = screen.getAllByTestId('cheat-sheet-page')
    expect(pages).toHaveLength(2)
    for (const [index, pointGroups] of CHEAT_SHEET_PAGE_POINT_GROUPS.entries()) {
      expect(pages[index]).toHaveAttribute('data-page', String(index + 1))
      for (const points of pointGroups) expect(within(pages[index]!).getByTestId(`cheat-sheet-group-${points}`)).toBeInTheDocument()
    }
  })

  it('shows one page at a time on screen and switches pages accessibly', () => {
    render(<FanCheatSheet onClose={() => {}} />)
    const pageOne = screen.getByRole('tabpanel', { name: 'Page 1' })
    const pages = screen.getAllByTestId('cheat-sheet-page')
    expect(pageOne).toBeVisible()
    expect(pages[1]).not.toBeVisible()
    expect(screen.getByRole('tab', { name: 'Page 1' })).toHaveAttribute('aria-selected', 'true')

    fireEvent.click(screen.getByRole('tab', { name: 'Page 2' }))
    expect(pageOne).not.toBeVisible()
    expect(screen.getByRole('tabpanel', { name: 'Page 2' })).toBeVisible()
    expect(screen.getByText('Showing page 2 of 2')).toBeInTheDocument()
  })

  it('provides a dedicated three-page print split without changing the two screen tabs', () => {
    render(<FanCheatSheet onClose={() => {}} />)
    const printPages = screen.getAllByTestId('cheat-sheet-print-page')
    expect(printPages).toHaveLength(3)
    expect(screen.getAllByRole('tab')).toHaveLength(2)
    const printedFanIds = printPages.flatMap((printPage) => [...printPage.querySelectorAll('[data-print-fan-id]')].map((row) => row.getAttribute('data-print-fan-id')))
    expect(printedFanIds).toHaveLength(81)
    expect(new Set(printedFanIds)).toHaveProperty('size', 81)
    for (const [index, expectedPointGroups] of CHEAT_SHEET_PRINT_PAGE_POINT_GROUPS.entries()) {
      expect(printPages[index]).toHaveAttribute('data-page', String(index + 1))
      expect(printPages[index]).toHaveTextContent(`Page ${index + 1} of 3`)
      const actualPointGroups = [...printPages[index]!.querySelectorAll('[data-print-points]')].map((group) => Number(group.getAttribute('data-print-points')))
      expect(actualPointGroups).toEqual([...expectedPointGroups])
      const expectedFanIds = ALL_FANS.filter((fan) => expectedPointGroups.includes(fan.points as never)).map((fan) => String(fan.id))
      const actualFanIds = [...printPages[index]!.querySelectorAll('[data-print-fan-id]')].map((row) => row.getAttribute('data-print-fan-id'))
      expect(actualFanIds).toEqual(expectedFanIds)
    }
    expect(document.querySelector('.cheat-sheet-print-column')).toBeNull()
    expect(document.querySelector('.cheat-sheet-print-root')).not.toHaveTextContent(/continued/i)
  })

  it('uses all 81 authoritative fan names and values exactly once', () => {
    render(<FanCheatSheet onClose={() => {}} />)
    const fans = Object.values(FAN_REGISTRY).sort((a, b) => a.id - b.id)
    expect(fans).toHaveLength(81)
    expect(screen.getAllByTestId(/^cheat-sheet-fan-/)).toHaveLength(81)
    for (const fan of fans) {
      const row = screen.getByTestId(`cheat-sheet-fan-${fan.id}`)
      expect(row).toHaveTextContent(fan.name)
      expect(row).toHaveTextContent(`${fan.points} pt${fan.points === 1 ? '' : 's'}`)
      expect(screen.getAllByTestId(`cheat-sheet-fan-${fan.id}`)).toHaveLength(1)
      expect(FAN_CHEAT_SHEET_EXAMPLES[fan.id]?.length).toBeGreaterThan(0)
    }
  })

  it('shows every authoritative fan description and expanded pattern examples', () => {
    render(<FanCheatSheet onClose={() => {}} />)
    for (const fan of ALL_FANS) expect(screen.getByTestId(`cheat-sheet-fan-${fan.id}`)).toHaveTextContent(fan.ruleText)
    expect(FAN_CHEAT_SHEET_EXAMPLES[1]).toHaveLength(12)
    expect(FAN_CHEAT_SHEET_EXAMPLES[4]).toHaveLength(13)
    expect(FAN_CHEAT_SHEET_EXAMPLES[6]).toHaveLength(14)
    expect(FAN_CHEAT_SHEET_EXAMPLES[81]).toHaveLength(8)
    expect(screen.getByRole('img', { name: 'Representative tile pattern for Big Four Winds' })).toBeInTheDocument()
  })

  it('explains the flower exception and beginner learning order', () => {
    render(<FanCheatSheet onClose={() => {}} />)
    const screenPages = document.querySelector('.cheat-sheet-screen-pages') as HTMLElement
    expect(within(screenPages).getByText(/Flowers score 1 point each but do not count toward the 8-point minimum/i)).toBeInTheDocument()
    expect(within(screenPages).getByText(/learn the common 1, 2, 6 and 8 point fans first/i)).toBeInTheDocument()
  })

  it('renders long fan names in full without truncation styling', () => {
    render(<FanCheatSheet onClose={() => {}} />)
    const screenPages = document.querySelector('.cheat-sheet-screen-pages') as HTMLElement
    for (const name of ['Lesser Honors and Knitted Tiles', 'Greater Honors and Knitted Tiles', 'All Terminals and Honors', 'Three-Suited Terminal Chows', 'Out with Replacement Tile', 'Pung of Terminals or Honors']) {
      const label = within(screenPages).getByText(name)
      expect(label).toHaveClass('cheat-sheet-fan-name')
      expect(label).not.toHaveClass('truncate', 'overflow-hidden', 'whitespace-nowrap')
    }
  })

  it('offers printing and traps keyboard focus until it closes', () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {})
    const onClose = vi.fn()
    render(<FanCheatSheet onClose={onClose} />)
    const close = screen.getByRole('button', { name: 'Close 81-Fan Cheat Sheet' })
    const printButton = screen.getByRole('button', { name: 'Print / Save as PDF' })
    expect(close).toHaveFocus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(screen.getByRole('tab', { name: 'Page 1' })).toHaveFocus()
    fireEvent.click(printButton)
    expect(print).toHaveBeenCalledOnce()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledOnce()
    print.mockRestore()
  })
})

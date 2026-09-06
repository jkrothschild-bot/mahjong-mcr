import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RouteToPointsPanel } from './RouteToPointsTab.js'
import {
  meldedNothingToOfferConcealedCounts,
  meldedNothingToOfferFixture,
  reachableConcealedCounts,
  reachableFixture,
  sharpDisagreementConcealedCounts,
  sharpDisagreementFixture,
  windExactPrecisionConcealedCounts,
  windExactPrecisionFixture,
} from './routeToPointsFixtures.js'

describe('RouteToPointsPanel', () => {
  // decisions.md #48 (item #2 Pass A): the old single "Measured shape" /
  // "Developing pattern" chip conflated HOW a number was derived with HOW
  // CLOSE the hand is. Provenance ("Exact"/"Rough estimate") and proximity
  // are now two independent facts on the same line, and NEITHER basis ever
  // renders completionProbability as a percentage.
  it('separates provenance from proximity, and keeps completionProbability out of the DOM as a percentage for either basis', () => {
    render(<RouteToPointsPanel result={sharpDisagreementFixture} lockedInFans={[]} concealedCounts={sharpDisagreementConcealedCounts} />)

    const measured = screen.getByTestId('route-candidate-exact') // Seven Pairs
    const developing = screen.getAllByTestId('route-candidate-rough') // Half Flush, All Simples
    expect(measured).toHaveTextContent('◆ Exact')
    expect(measured).toHaveTextContent('6 tile types still needed') // sevenPairsCandidate's own 6-tile tilesNeeded
    expect(measured).toHaveClass('border-sky-700')
    for (const row of developing) {
      expect(row).toHaveTextContent('◇ Rough estimate')
      expect(row).toHaveClass('border-dashed', 'border-amber-800')
      expect(row).not.toHaveTextContent('%')
      expect(row.textContent).not.toMatch(/(?:0[.]22|0[.]31|22 percent|31 percent)/i)
    }
    // halfFlushCandidate: raw offending count 5 (C2 held as a pair, decisions.md
    // #41's own dedup-vs-raw divergence) -> "a long way off".
    expect(screen.getByText('Half Flush').closest('li')).toHaveTextContent('a long way off')
    // allSimplesCandidate: raw offending count 1 -> "close".
    expect(screen.getByText('All Simples').closest('li')).toHaveTextContent('close')
  })

  it('shows dragon/wind-style families as an exact "N of 3 held" count, not a word bucket', () => {
    render(<RouteToPointsPanel result={reachableFixture} lockedInFans={[]} concealedCounts={reachableConcealedCounts} />)
    expect(screen.getByText('Dragon Pung').closest('li')).toHaveTextContent('2 of 3 held')
  })

  // decisions.md #51 (item #2 Pass B3): Prevalent Wind is probabilityBasis
  // 'heuristic' (classification-convention, decisions.md #35) but
  // displayPrecision 'exact' — the one family where the two fields diverge.
  // Before this fix, the badge was driven by probabilityBasis directly and
  // would have printed "◇ Rough estimate" next to an exact "2 of 3 held"
  // count. Also confirms sort order: an exact-precision candidate sorts
  // into the SAME tier as other exact candidates, not the rough one.
  it('badges a heuristic-basis, exact-precision family (Prevalent Wind) as Exact, not Rough estimate', () => {
    render(<RouteToPointsPanel result={windExactPrecisionFixture} lockedInFans={[]} concealedCounts={windExactPrecisionConcealedCounts} />)
    const row = screen.getByText('Prevalent Wind').closest('li')!
    expect(row).toHaveTextContent('◆ Exact')
    expect(row).not.toHaveTextContent('◇ Rough estimate')
    expect(row).toHaveTextContent('2 of 3 held')
    expect(row).toHaveAttribute('data-testid', 'route-candidate-exact')
  })

  it('names the fans behind locked-in points', () => {
    render(<RouteToPointsPanel result={reachableFixture} lockedInFans={[{ fanId: 61, count: 1 }]} concealedCounts={reachableConcealedCounts} />)
    const locked = screen.getByRole('list', { name: 'Route locked-in fans' })
    expect(locked).toHaveTextContent('Seat Wind')
    expect(locked).toHaveTextContent('2 pts')
  })

  it('opens fan explanations from candidate and locked-in fan names', () => {
    const onFanClick = vi.fn()
    render(
      <RouteToPointsPanel
        result={sharpDisagreementFixture}
        lockedInFans={[{ fanId: 61, count: 1 }]}
        concealedCounts={sharpDisagreementConcealedCounts}
        onFanClick={onFanClick}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Seven Pairs' }))
    expect(onFanClick).toHaveBeenLastCalledWith(19)

    fireEvent.click(screen.getByRole('button', { name: 'Seat Wind' }))
    expect(onFanClick).toHaveBeenLastCalledWith(61)
  })

  it('renders a useful neutral state when no candidate stands out', () => {
    render(<RouteToPointsPanel result={meldedNothingToOfferFixture} lockedInFans={[]} concealedCounts={meldedNothingToOfferConcealedCounts} />)
    const empty = screen.getByTestId('route-candidates-empty')
    expect(empty).toHaveTextContent('No fan target stands out from this shape yet.')
    expect(empty).toHaveTextContent('Improve the hand\'s basic structure')
    expect(within(empty).queryByRole('alert')).not.toBeInTheDocument()
  })

  // Hand Coach v1 (decisions.md #58): no result-level status, ranking, or
  // combined total survives to be rendered — nothing in the DOM may imply
  // one exists.
  it('never renders a minimum-points status banner or a combined points total', () => {
    render(<RouteToPointsPanel result={sharpDisagreementFixture} lockedInFans={[]} concealedCounts={sharpDisagreementConcealedCounts} />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByText(/Current best route|Absolute ceiling|Ceiling only|Current route/)).not.toBeInTheDocument()
  })
})

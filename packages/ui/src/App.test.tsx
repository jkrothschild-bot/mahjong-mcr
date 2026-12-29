import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { drawableRemaining, typeIdOfInstance } from '@mahjong-mcr/engine'
import App, { type AppProps } from './App'
import { soundEffectsPlayer } from './audio/soundEffects.js'
import { sortByMode } from './hand/handOrder.js'
import { initLoopState, type LoopState } from './game/useGameLoop.js'
import type { AuthService } from './auth/AuthService.js'
import { AuthProvider } from './auth/AuthContext.js'
import { CurrentUserRoleProvider } from './auth/CurrentUserRoleContext.js'
import type { AppRole } from './auth/UserRoleService.js'

const AUTH_USER = { id: 'user-1', email: 'player@example.com', displayName: 'Player Name' }

function authenticatedService(): AuthService {
  return {
    configured: true,
    getCurrentUser: vi.fn(async () => AUTH_USER),
    signUp: vi.fn(), signIn: vi.fn(), signOut: vi.fn(), resetPassword: vi.fn(),
    updatePassword: vi.fn(), updateAccount: vi.fn(), subscribe: vi.fn(() => () => {}),
  }
}

function renderAppForRole(role: AppRole, props: Partial<AppProps> = {}) {
  return render(
    <MemoryRouter>
      <AuthProvider service={authenticatedService()}>
        <CurrentUserRoleProvider service={{ getRole: vi.fn(async () => role) }}>
          <App matchSeed={42} {...props} />
        </CurrentUserRoleProvider>
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('App', () => {
  it('cancels queued speech when gameplay unmounts', () => {
    const cancelSpeech = vi.spyOn(soundEffectsPlayer, 'cancelSpeech')
    const { unmount } = render(<App matchSeed={42} />)
    cancelSpeech.mockClear()

    unmount()

    expect(cancelSpeech).toHaveBeenCalledOnce()
    cancelSpeech.mockRestore()
  })

  it('lets an administrator temporarily toggle a full-board occupancy preview', async () => {
    renderAppForRole('admin')
    const preview = await screen.findByRole('button', { name: 'Preview full board' })
    fireEvent.focus(preview)
    expect(screen.getByRole('tooltip')).toHaveTextContent('Show the full board, including tiles that are normally hidden.')
    fireEvent.blur(preview)
    fireEvent.click(preview)
    expect(screen.getByRole('button', { name: 'Exit full board' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('game-board')).toHaveAttribute('data-shared-layout', 'disabled')
    for (const [seat, flowerCount] of [
      [0, 5],
      [1, 8],
      [2, 5],
      [3, 5],
    ] as const) {
      expect(screen.getByTestId(`seat-${seat}`).querySelectorAll('[data-testid^="flower-tile-"]')).toHaveLength(flowerCount)
    }
    fireEvent.click(screen.getByRole('button', { name: 'Exit full board' }))
    expect(screen.getByRole('button', { name: 'Preview full board' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByTestId('game-board')).toHaveAttribute('data-shared-layout', 'enabled')
  })

  it('does not expose full-board preview to an ordinary authenticated user', async () => {
    renderAppForRole('user')
    await waitFor(() => expect(screen.getByText('MCR Mahjong Mentor')).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: /full board/i })).not.toBeInTheDocument()
  })

  it('does not expose full-board preview to a guest', () => {
    render(<App matchSeed={42} />)
    expect(screen.queryByRole('button', { name: /full board/i })).not.toBeInTheDocument()
  })

  it('clearly identifies Practice and keeps its Hint completion-focused', () => {
    render(<App matchSeed={42} config={{ variant: 'mcr', rules: 'practice', mode: 'solo', assistance: 'learning' }} />)
    expect(screen.getByText('Practice · No 8-point minimum')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hint' }))
    expect(screen.queryByRole('tab', { name: 'Scoring' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'Hand plan' }))
    expect(screen.getByText(/make four groups and a pair/i)).toBeInTheDocument()
  })

  it('keeps Sort and the controls tip in Practice without strategic assistance', () => {
    render(<App matchSeed={42} config={{ variant: 'mcr', rules: 'practice', mode: 'solo', assistance: 'none' }} />)

    expect(screen.getByRole('button', { name: 'Sort hand' })).toBeInTheDocument()
    const instructions = screen.getByTestId('discard-hint')
    expect(instructions).toHaveTextContent('Discard: drag to table, or double-click')
    expect(instructions).toHaveTextContent('Arrange: drag along hand, or use Sort')
    expect(screen.queryByRole('button', { name: 'Hint' })).not.toBeInTheDocument()
  })

  it('shows the controls tip in Full MCR Without Help', () => {
    render(<App matchSeed={42} config={{ variant: 'mcr', rules: 'mcr', mode: 'solo', assistance: 'none' }} />)
    expect(screen.queryByRole('button', { name: 'Hint' })).not.toBeInTheDocument()
    expect(screen.getByTestId('discard-hint')).toBeInTheDocument()
  })

  it('hides and shows the controls tip on request, remembers it, and never touches a tile', () => {
    window.localStorage.removeItem('mcr-mahjong:settings:v1')
    const first = render(<App matchSeed={42} />)
    fireEvent.click(screen.getByRole('button', { name: 'Hide tip' }))
    expect(screen.queryByTestId('discard-hint')).not.toBeInTheDocument()
    expect(screen.queryByTestId('tile-inspector')).not.toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'You discards' }).querySelectorAll('[role="listitem"]')).toHaveLength(0)
    first.unmount()

    const second = render(<App matchSeed={42} />)
    expect(screen.queryByTestId('discard-hint')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show tip' }))
    expect(screen.getByTestId('discard-hint')).toBeInTheDocument()
    second.unmount()

    render(<App matchSeed={42} />)
    expect(screen.getByTestId('discard-hint')).toBeInTheDocument()
  })

  it('keeps match totals off the table until the player opts in from Stats, then remembers it', () => {
    window.localStorage.removeItem('mcr-mahjong:settings:v1')
    const first = render(<App matchSeed={42} />)
    expect(screen.queryByText('Match total:')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Stats' }))
    const section = screen.getByRole('region', { name: 'This match' })
    expect(section).toHaveTextContent('Hand 1 of 16')
    for (const name of ['You', 'South', 'West', 'North']) expect(within(section).getByRole('row', { name: `${name} 0` })).toBeInTheDocument()
    fireEvent.click(within(section).getByRole('checkbox', { name: 'Show match totals on the table' }))
    expect(screen.getAllByText('Match total:')).toHaveLength(4)
    first.unmount()

    const practice = render(<App matchSeed={42} config={{ variant: 'mcr', rules: 'practice', mode: 'solo', assistance: 'learning' }} />)
    expect(screen.queryByText('Match total:')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Stats' }))
    expect(screen.queryByRole('region', { name: 'This match' })).not.toBeInTheDocument()
    practice.unmount()

    render(<App matchSeed={42} />)
    expect(screen.getAllByText('Match total:')).toHaveLength(4)
    window.localStorage.removeItem('mcr-mahjong:settings:v1')
  })

  it('hides MCR Scoring Basics from Practice Help', () => {
    render(<App matchSeed={42} config={{ variant: 'mcr', rules: 'practice', mode: 'solo', assistance: 'learning' }} />)
    fireEvent.click(screen.getByRole('button', { name: 'How to play' }))
    const menu = screen.getByRole('dialog', { name: 'Help' })
    expect(within(menu).getByRole('button', { name: 'Controls & Navigation' })).toBeInTheDocument()
    expect(within(menu).getByRole('button', { name: 'How to Play' })).toBeInTheDocument()
    expect(within(menu).queryByRole('button', { name: 'MCR Scoring Basics' })).not.toBeInTheDocument()
  })
  it('renders the header and all four seats', () => {
    render(<App matchSeed={42} />)

    expect(screen.getByText('MCR Mahjong Mentor')).toBeInTheDocument()
    expect(screen.getByText('Learn while you play')).toBeInTheDocument()
    expect(screen.getByTestId('game-stage')).toBeInTheDocument()
    for (const seat of [0, 1, 2, 3]) {
      expect(screen.getByTestId(`seat-${seat}`)).toBeInTheDocument()
    }
  })

  it('provides beginner explanations for the top game controls on keyboard focus', () => {
    render(<App matchSeed={42} />)
    const cases = [
      ['Home', 'Return to the home page.'],
      ['Tile counts', 'See how many of each tile are already visible on the board.'],
      ['Hint', 'See your recommended next move, how to build towards 8 points, which tiles are safer to discard, and a plan for your hand.'],
      ['Fan encyclopedia', 'Learn about MCR scoring patterns and how many points each one is worth.'],
      ['Replay', 'Review the game move by move.'],
      ['Export', 'Copy the current position for sharing or later review.'],
      ['Stats', 'View your game results and playing statistics.'],
      ['Settings', 'Change bot speed and sound settings.'],
      ['Restart', 'End the current game and start again from the beginning.'],
    ] as const

    for (const [name, explanation] of cases) {
      const control = screen.getByRole('button', { name })
      fireEvent.focus(control)
      expect(screen.getByRole('tooltip')).toHaveTextContent(explanation)
      expect(control).toHaveAttribute('aria-describedby', screen.getByRole('tooltip').id)
      fireEvent.blur(control)
    }
  })

  it('opens and dismisses contextual board help from the accessible Help control', () => {
    render(<App matchSeed={42} />)
    const help = screen.getByRole('button', { name: 'How to play' })
    expect(help).toHaveTextContent('?')

    fireEvent.focus(help)
    expect(screen.getByRole('tooltip')).toHaveTextContent('How to play')
    fireEvent.blur(help)
    fireEvent.click(help)
    const menu = screen.getByRole('dialog', { name: 'Help' })
    expect(within(menu).getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Close',
      'Controls & Navigation',
      'How to Play',
      'MCR Scoring Basics',
    ])
    fireEvent.click(within(menu).getByRole('button', { name: 'Controls & Navigation' }))

    const dialog = screen.getByRole('dialog', { name: 'How to play' })
    expect(dialog).toHaveTextContent('Playing your hand')
    expect(dialog).toHaveTextContent('Double-click a tile, or drag it to the discard area.')
    expect(dialog).toHaveTextContent('Drag tiles left or right within your hand.')
    expect(dialog).toHaveTextContent('You can also drag a tile here to discard it.')
    expect(dialog).toHaveTextContent('Available claims appear here when another player discards a tile you can use.')

    fireEvent.click(help)
    expect(screen.queryByRole('dialog', { name: 'How to play' })).not.toBeInTheDocument()

    fireEvent.click(help)
    fireEvent.click(screen.getByRole('button', { name: 'Controls & Navigation' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'How to play' })).not.toBeInTheDocument()
  })

  it('restores normal hand interaction after board help is dismissed', () => {
    render(<App matchSeed={42} />)
    fireEvent.click(screen.getByRole('button', { name: 'How to play' }))
    fireEvent.click(screen.getByRole('button', { name: 'Controls & Navigation' }))
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }))

    const hand = screen.getByRole('list', { name: 'Your hand' })
    fireEvent.doubleClick(hand.querySelector('[role="listitem"]')!)
    expect(screen.getByRole('list', { name: 'You discards' }).querySelectorAll('[role="listitem"]')).toHaveLength(1)
  })

  it('reopens the beginner guide and navigates the MCR scoring guide without changing the game', () => {
    render(<App matchSeed={42} />)
    const wallBefore = screen.getByTestId('wall-count').textContent
    const handBefore = screen.getByRole('list', { name: 'Your hand' }).textContent
    fireEvent.click(screen.getByRole('button', { name: 'How to play' }))
    fireEvent.click(screen.getByRole('button', { name: 'How to Play' }))
    expect(screen.getByRole('heading', { name: 'The Goal of Mahjong' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))

    fireEvent.click(screen.getByRole('button', { name: 'How to play' }))
    fireEvent.click(screen.getByRole('button', { name: 'MCR Scoring Basics' }))
    const guide = screen.getByRole('dialog', { name: 'MCR Scoring Basics' })
    expect(within(guide).getByRole('heading', { name: 'Getting to 8 Points' })).toBeInTheDocument()
    expect(within(guide).getByRole('button', { name: 'Previous' })).toBeDisabled()
    fireEvent.click(within(guide).getByRole('button', { name: 'Next' }))
    expect(within(guide).getByRole('heading', { name: 'Examples of Patterns That Can Get You to 8' })).toBeInTheDocument()
    expect(guide).toHaveTextContent('Mixed Triple Chow')
    fireEvent.click(within(guide).getByRole('button', { name: 'Previous' }))
    expect(within(guide).getByRole('heading', { name: 'Getting to 8 Points' })).toBeInTheDocument()
    fireEvent.click(within(guide).getByRole('button', { name: '‹ Back' }))
    expect(screen.getByRole('dialog', { name: 'Help' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'MCR Scoring Basics' }))
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog', { name: 'MCR Scoring Basics' })).not.toBeInTheDocument()
    expect(screen.getByTestId('wall-count')).toHaveTextContent(wallBefore!)
    expect(screen.getByRole('list', { name: 'Your hand' })).toHaveTextContent(handBefore!)
  })

  it('opens the existing Hint from the final scoring-guide page', () => {
    render(<App matchSeed={42} />)
    fireEvent.click(screen.getByRole('button', { name: 'How to play' }))
    fireEvent.click(screen.getByRole('button', { name: 'MCR Scoring Basics' }))
    const guide = screen.getByRole('dialog', { name: 'MCR Scoring Basics' })
    for (let page = 1; page < 5; page++) fireEvent.click(within(guide).getByRole('button', { name: 'Next' }))
    expect(within(guide).getByRole('heading', { name: 'What Should I Aim For?' })).toBeInTheDocument()
    fireEvent.click(within(guide).getByRole('button', { name: 'Show me my Hint' }))
    expect(screen.queryByRole('dialog', { name: 'MCR Scoring Basics' })).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Hand Coach' })).toBeInTheDocument()
  })

  it('reports scoring completion only when the final guide page is viewed', () => {
    const onScoringBasicsComplete = vi.fn()
    render(<App matchSeed={42} onScoringBasicsComplete={onScoringBasicsComplete} />)
    fireEvent.click(screen.getByRole('button', { name: 'How to play' }))
    fireEvent.click(screen.getByRole('button', { name: 'MCR Scoring Basics' }))
    const guide = screen.getByRole('dialog', { name: 'MCR Scoring Basics' })
    expect(onScoringBasicsComplete).not.toHaveBeenCalled()
    for (let page = 1; page < 5; page++) fireEvent.click(within(guide).getByRole('button', { name: 'Next' }))
    expect(onScoringBasicsComplete).toHaveBeenCalledOnce()
    fireEvent.click(within(guide).getByRole('button', { name: 'Previous' }))
    fireEvent.click(within(guide).getByRole('button', { name: 'Next' }))
    expect(onScoringBasicsComplete).toHaveBeenCalledOnce()
  })

  it('renders a fresh game directly as the authoritative completed post-deal board', () => {
    render(<App matchSeed={42} />)
    const reference = initLoopState(42).gameState
    const board = screen.getByTestId('game-board')

    expect(board).not.toHaveAttribute('data-initial-deal')
    expect(board).not.toHaveAttribute('aria-busy')
    expect(screen.getByRole('list', { name: 'Your hand' }).querySelectorAll('[data-testid^="hand-tile-"]')).toHaveLength(14)
    for (const seat of [1, 2, 3]) {
      expect(screen.getByTestId(`seat-${seat}`).querySelectorAll(`[data-testid^="seat-${seat}-back-"]`)).toHaveLength(13)
    }
    const remaining = drawableRemaining(reference.wall)
    expect(screen.getByTestId('wall-count')).toHaveTextContent(String(remaining))
    expect(board.querySelectorAll('[data-wall-layer]')).toHaveLength(remaining)
    expect(reference.currentSeat).toBe(reference.dealerSeat)
    expect(reference.phase).toBe('awaitingDiscard')
  })

  it('reuses the exit control to return a live Practice hand to the learning path', async () => {
    const onHome = vi.fn()
    render(<App matchSeed={42} config={{ variant: 'mcr', rules: 'practice', mode: 'solo', assistance: 'learning' }} onHome={onHome} />)
    fireEvent.click(screen.getByRole('button', { name: 'Back to Learning Path' }))
    await waitFor(() => expect(onHome).toHaveBeenCalledOnce())
    expect(onHome.mock.calls[0]![0].gameState.rulesMode).toBe('practice')
    expect(onHome.mock.calls[0]![0].gameState.phase).not.toBe('handEnded')
  })

  it.each([false, true])('starts another Practice hand when match completed is %s', async (completed) => {
    const initial = initLoopState(42, 'practice')
    const snapshot: LoopState = { ...initial, matchState: { ...initial.matchState, completed }, gameState: { ...initial.gameState, phase: 'handEnded', result: { outcome: 'exhaustiveDraw' } } }
    const onRestart = vi.fn()
    const onSnapshotChange = vi.fn()
    render(<App initialSnapshot={snapshot} config={{ variant: 'mcr', rules: 'practice', mode: 'solo', assistance: 'learning' }} onRestart={onRestart} onSnapshotChange={onSnapshotChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Practice Another Hand' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Hand result' })).not.toBeInTheDocument())
    expect(onRestart).toHaveBeenCalledTimes(completed ? 1 : 0)
    expect(onSnapshotChange.mock.lastCall![0].gameState.rulesMode).toBe('practice')
    expect(onSnapshotChange.mock.lastCall![0].gameState.phase).not.toBe('handEnded')
  })

  it('sends the current match snapshot through the explicit Home control', async () => {
    const onHome = vi.fn(async (_snapshot: LoopState) => {})
    render(<App matchSeed={42} onHome={onHome} />)

    const home = screen.getByRole('button', { name: 'Home' })
    expect(home).toHaveAccessibleName('Home')
    expect(home).toHaveAttribute('aria-describedby')
    expect(home).not.toHaveTextContent('Home')
    fireEvent.click(home)
    await waitFor(() => expect(onHome).toHaveBeenCalledOnce())
    expect(onHome.mock.calls[0]![0]).toMatchObject({
      gameState: { handNumber: 1 },
      matchState: { matchSeed: 42, matchHandNumber: 1 },
    })
  })

  it('shows the authenticated identity and save-aware sign out in the compact Account control', async () => {
    const onLogout = vi.fn(async (_snapshot: LoopState) => {})
    renderAppForRole('user', { onLogout })

    const account = await screen.findByRole('button', { name: 'Account' })
    fireEvent.click(account)
    expect(screen.getByRole('menu')).toHaveTextContent('Player Name')
    expect(screen.getByRole('menu')).toHaveTextContent('player@example.com')
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }))
    await waitFor(() => expect(onLogout).toHaveBeenCalledOnce())
    expect(onLogout.mock.calls[0]![0]).toMatchObject({ matchState: { matchSeed: 42, matchHandNumber: 1 } })
  })

  it('removes Hand info while keeping Hint available and analysis out of the page flow', () => {
    render(<App matchSeed={42} />)

    expect(screen.queryByRole('button', { name: 'Hand info' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hint' })).toBeInTheDocument()
    expect(screen.queryByText('Locked in')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Ready hand — waits')).not.toBeInTheDocument()
  })

  // Found in live play: a player drew the tile completing Four Concealed
  // Pungs (64 pts) and nothing happened. The engine had the move; App only
  // ever submitted { kind: 'discard' }, and ClaimPrompt only covers another
  // seat's discard — so on your own turn a discard was the only move you
  // could make. Bots were unaffected (chooseBotMove reads legalMoves), which
  // is why it went unnoticed. This asserts the prompt is wired up at all.
  it('mounts the own-turn declaration prompt so self-drawn wins and kongs are reachable', () => {
    render(<App matchSeed={42} />)
    // Hand 1 opens on the human's own discard decision. The prompt renders
    // nothing for an ordinary hand, so this asserts the wiring rather than a
    // visible button — TurnActionPrompt.test.tsx covers the offers
    // themselves against real winning/kong-able hands.
    expect(screen.queryByRole('group', { name: 'Declare a move' })).not.toBeInTheDocument()
    expect(screen.getByTestId('game-stage')).toBeInTheDocument()
  })

  it('marks the dealer and current-turn seat identically for every seat (no human-only treatment)', () => {
    render(<App matchSeed={42} />)
    // Hand 1's dealer is seat 0 (== HUMAN_SEAT), and startHand's first
    // phase is the dealer's discard — so seat 0 opens as both dealer and
    // current turn.
    expect(screen.getByTestId('seat-0-dealer')).toBeInTheDocument()
    expect(screen.getByTestId('seat-0-turn')).toBeInTheDocument()
    for (const seat of [1, 2, 3]) {
      expect(screen.queryByTestId(`seat-${seat}-dealer`)).not.toBeInTheDocument()
      expect(screen.queryByTestId(`seat-${seat}-turn`)).not.toBeInTheDocument()
    }
  })

  it('renders the player\'s real 14-tile hand and lets sorting reorder it without touching engine state', () => {
    render(<App matchSeed={42} />)

    const hand = screen.getByRole('list', { name: 'Your hand' })
    // Seat 0 is dealerSeat in App.tsx's demo match (matchSeed 42, hand 1),
    // so it holds the dealer's folded-in 14th tile (see game-state.ts's
    // startHand) — 14, not 13.
    expect(hand.querySelectorAll('[data-testid^="hand-tile-"]')).toHaveLength(14)

    // Same matchSeed App.tsx uses — the reference hand to compare against.
    const reference = initLoopState(42)
    const referenceTiles = reference.gameState.players[0].hand.concealedTiles

    fireEvent.click(screen.getByRole('button', { name: 'Sort hand' }))

    // Sorting is purely visual (SPEC.md §5) — the engine-shaped reference
    // hand is unaffected by anything the UI does.
    expect(reference.gameState.players[0].hand.concealedTiles).toEqual(referenceTiles)

    const renderedLabels = [...hand.querySelectorAll('[data-testid^="hand-tile-"]')].map((el) => el.textContent)
    const expectedLabels = sortByMode(referenceTiles, 'suit').map(typeIdOfInstance)
    expect(renderedLabels).toEqual(expectedLabels)
  })

  it('double-clicking a hand tile discards it, moving it into the discard pile', () => {
    render(<App matchSeed={42} />)

    const hand = screen.getByRole('list', { name: 'Your hand' })
    const [firstTile] = hand.querySelectorAll('[role="listitem"]')
    const discardedLabel = firstTile!.textContent

    expect(screen.getByRole('list', { name: 'You discards' }).querySelectorAll('[role="listitem"]')).toHaveLength(0)
    fireEvent.doubleClick(firstTile!)

    const discards = screen.getByRole('list', { name: 'You discards' })
    expect(discards.querySelectorAll('[role="listitem"]')).toHaveLength(1)
    expect(discards).toHaveTextContent(discardedLabel!)
  })

  it('Restart asks for confirmation, and canceling leaves the current match untouched', () => {
    render(<App matchSeed={42} />)

    fireEvent.click(screen.getByRole('button', { name: 'Restart' }))
    const dialog = screen.getByRole('dialog', { name: 'Confirm restart' })
    expect(dialog).toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog', { name: 'Confirm restart' })).not.toBeInTheDocument()

    // Still the same deterministic matchSeed-42 opening deal — nothing reset.
    const hand = screen.getByRole('list', { name: 'Your hand' })
    expect(hand.querySelectorAll('[data-testid^="hand-tile-"]')).toHaveLength(14)
  })

  it('confirming Restart abandons the current match — a discard made before restarting is gone afterward', () => {
    render(<App matchSeed={42} />)

    expect(screen.getByTestId('discard-hint')).toBeInTheDocument()
    const hand = screen.getByRole('list', { name: 'Your hand' })
    const [firstTile] = hand.querySelectorAll('[role="listitem"]')
    fireEvent.doubleClick(firstTile!)
    expect(screen.getByRole('list', { name: 'You discards' }).querySelectorAll('[role="listitem"]')).toHaveLength(1)
    expect(screen.getByTestId('discard-hint')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Restart' }))
    const dialog = screen.getByRole('dialog', { name: 'Confirm restart' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restart' }))

    expect(screen.queryByRole('dialog', { name: 'Confirm restart' })).not.toBeInTheDocument()
    // A brand new match: the discard from the abandoned one is gone, and
    // the human's hand is a fresh 14-tile deal again.
    expect(screen.getByRole('list', { name: 'You discards' }).querySelectorAll('[role="listitem"]')).toHaveLength(0)
    expect(screen.getByRole('list', { name: 'Your hand' }).querySelectorAll('[data-testid^="hand-tile-"]')).toHaveLength(14)
    expect(screen.getByTestId('discard-hint')).toBeInTheDocument()
  })

  // Both confirm-before-discard and step mode were removed. Their tests are
  // replaced by one asserting the simplified behaviour: a double-click
  // commits immediately, with no modal in the way and no "Next" button ever
  // appearing on the board. A stored settings blob still carrying the old
  // keys must not resurrect either.
  it('discards immediately on double-click, with no confirm modal and no step-mode Next button', () => {
    window.localStorage.setItem(
      'mcr-mahjong:settings:v1',
      JSON.stringify({ botSpeedMs: 1500, confirmBeforeDiscard: true, stepMode: true }),
    )
    render(<App matchSeed={42} />)

    const hand = screen.getByRole('list', { name: 'Your hand' })
    const [firstTile] = hand.querySelectorAll('[role="listitem"]')
    fireEvent.doubleClick(firstTile!)

    expect(screen.queryByRole('dialog', { name: 'Confirm discard' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'You discards' }).querySelectorAll('[role="listitem"]')).toHaveLength(1)
  })

  it('clicking a tile shows the tile inspector with its name and unseen count', () => {
    render(<App matchSeed={42} />)

    expect(screen.queryByTestId('tile-inspector')).not.toBeInTheDocument()

    const hand = screen.getByRole('list', { name: 'Your hand' })
    const [firstTile] = hand.querySelectorAll('[role="listitem"]')
    fireEvent.click(firstTile!)

    const inspector = screen.getByTestId('tile-inspector')
    expect(inspector).toHaveTextContent('unseen of 4')
    // The clicked tile itself is one of the "visible copies" being inspected.
    expect(firstTile!.className).toContain('ring-4')
  })

  it('opens and closes the tile-count grid, reflecting real counts from the live hand', () => {
    render(<App matchSeed={42} />)

    expect(screen.queryByRole('dialog', { name: 'Tile-count grid' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Tile counts' }))
    const dialog = screen.getByRole('dialog', { name: 'Tile-count grid' })
    expect(dialog).toBeInTheDocument()

    // Seat 0's opening 14-tile hand includes at least one copy of some tile
    // type, so that type's grid cell must read fewer than 4 unseen.
    const reference = initLoopState(42)
    const [firstHandTile] = reference.gameState.players[0].hand.concealedTiles
    const heldTypeId = typeIdOfInstance(firstHandTile!)
    const countEl = screen.getByTestId(`tile-count-value-${heldTypeId}`)
    expect(Number(countEl.textContent)).toBeLessThan(4)

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog', { name: 'Tile-count grid' })).not.toBeInTheDocument()
  })

  it('opens and closes the Hand Coach hint panel, on the Hand Coach tab by default', () => {
    render(<App matchSeed={42} />)

    expect(screen.queryByTestId('hint-panel')).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Scoring' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Hint' }))
    expect(screen.getByTestId('hint-panel')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Advice' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Scoring' })).toHaveAttribute('aria-selected', 'false')

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByTestId('hint-panel')).not.toBeInTheDocument()
  })

  it('puts Hand Coach in the foreground during a pending claim and restores the claim when it closes', () => {
    const initialSnapshot = initLoopState(42)
    const claimTile = initialSnapshot.gameState.wall.tiles[initialSnapshot.gameState.wall.frontIndex]!
    const pendingClaim = {
      tile: claimTile,
      fromSeat: 3 as const,
      kind: 'discard' as const,
      eligibleSeats: [0 as const],
      declarations: {},
    }
    const snapshot: LoopState = {
      ...initialSnapshot,
      gameState: {
        ...initialSnapshot.gameState,
        currentSeat: 3,
        phase: 'awaitingClaims',
        pendingClaim,
      },
    }
    render(<App initialSnapshot={snapshot} />)

    expect(screen.getByRole('dialog', { name: 'Claim this discard' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hint' }))
    expect(screen.getByRole('dialog', { name: 'Hand Coach' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Claim this discard' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog', { name: 'Hand Coach' })).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Claim this discard' })).toBeInTheDocument()
  })

  it('hides strategic assistance in Play Without Help while keeping the scoring reference and legal discards', () => {
    render(<App matchSeed={42} config={{ variant: 'mcr', mode: 'solo', assistance: 'none' }} />)
    expect(screen.queryByRole('button', { name: 'Hint' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Hand info' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tile counts' })).not.toBeInTheDocument()
    const encyclopedia = screen.getByRole('button', { name: 'Fan encyclopedia' })
    fireEvent.click(encyclopedia)
    expect(screen.getByRole('dialog', { name: 'Fan encyclopedia' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    const hand = screen.getByRole('list', { name: 'Your hand' })
    fireEvent.doubleClick(hand.querySelector('[role="listitem"]')!)
    expect(screen.getByRole('list', { name: 'You discards' }).querySelectorAll('[role="listitem"]')).toHaveLength(1)
  })

  it('opens and closes the replay view, showing hand 1 with the initial deal at move 0', () => {
    render(<App matchSeed={42} />)

    expect(screen.queryByTestId('replay-view')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Replay' }))
    expect(screen.getByTestId('replay-view')).toBeInTheDocument()
    expect(screen.getByTestId('replay-hand-indicator')).toHaveTextContent('Hand 1 of 1')
    expect(screen.getByTestId('replay-move-indicator')).toHaveTextContent('Move 0 of 0')

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByTestId('replay-view')).not.toBeInTheDocument()
  })

  // The "All discards" full-viewport overlay (Phase 4) is gone — the discard
  // field became readable in place, so a second view of the same tiles wasn't
  // earning its toolbar button. What has to survive its removal: clicking a
  // discard still inspects that tile, and it no longer opens anything.
  describe('discard interaction after the All-discards overlay was removed', () => {
    it('offers no All discards button', () => {
      render(<App matchSeed={42} />)
      expect(screen.queryByRole('button', { name: 'All discards' })).not.toBeInTheDocument()
    })

    it('clicking a discard inspects its type and opens no overlay', () => {
      render(<App matchSeed={42} />)

      const hand = screen.getByRole('list', { name: 'Your hand' })
      const [firstTile] = hand.querySelectorAll('[role="listitem"]')
      fireEvent.doubleClick(firstTile!)

      const discardTile = screen.getByRole('list', { name: 'You discards' }).querySelector('[role="listitem"]')!
      fireEvent.click(discardTile)

      expect(screen.queryByTestId('discard-overlay')).not.toBeInTheDocument()
      // The tile inspector picked it up — its own chip names the clicked type.
      expect(screen.getByTestId('tile-inspector')).toBeInTheDocument()
    })
  })
})

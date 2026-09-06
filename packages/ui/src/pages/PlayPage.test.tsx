import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_GAME_CONFIG } from '../app/gameConfig.js'
import type { AuthService } from '../auth/AuthService.js'
import { AuthProvider } from '../auth/AuthContext.js'
import { initLoopState } from '../game/useGameLoop.js'
import type { SavedGame } from '../persistence/savedGameTypes.js'
import { PlayPage } from './PlayPage.js'
import { MAHJONG_BASICS_COMPLETED_KEY } from '../help/mahjongBasicsProgress.js'
import { LearningProgressProvider } from '../learning/LearningProgressContext.js'
import { GUEST_LEARNING_PROGRESS_KEY, saveLocalLearningProgress, type LearningProgress } from '../learning/learningProgress.js'
import type { ProfileService } from '../auth/ProfileService.js'

const persistenceMocks = vi.hoisted(() => ({ loadActiveGame: vi.fn(), clearActiveGame: vi.fn() }))
vi.mock('../persistence/persistenceCoordinator.js', () => ({
  gamePersistenceForUser: () => ({ loadActiveGame: persistenceMocks.loadActiveGame, clearActiveGame: persistenceMocks.clearActiveGame }),
}))

const ACTIVE_GAME: SavedGame = { schemaVersion: 1, id: 'active-session', status: 'active', startedAt: '2026-08-07T00:00:00.000Z', savedAt: '2026-08-07T01:00:00.000Z', config: DEFAULT_GAME_CONFIG, game: initLoopState(42) }

const authService: AuthService = {
  configured: true,
  getCurrentUser: vi.fn(async () => null),
  signUp: vi.fn(async () => ({ user: null, requiresEmailVerification: false })),
  signIn: vi.fn(async () => { throw new Error('not used') }),
  signOut: vi.fn(async () => {}),
  resetPassword: vi.fn(async () => {}),
  updatePassword: vi.fn(async () => {}),
  updateAccount: vi.fn(async (updates) => ({ id: 'user-1', email: updates.email ?? 'player@example.com', ...(updates.displayName !== undefined ? { displayName: updates.displayName } : {}) })),
  subscribe: vi.fn(() => () => {}),
}

const profileService: ProfileService = {
  savePreferredAssistance: vi.fn(async () => {}),
  saveAccountProfile: vi.fn(async () => {}),
  loadLearningProgress: vi.fn(async (): Promise<LearningProgress> => ({ tutorialCompletedAt: null, practiceCompletedAt: null, scoringBasicsCompletedAt: null })),
  saveLearningProgress: vi.fn(async () => {}),
}

function renderPlay() {
  render(<MemoryRouter initialEntries={['/play']}><AuthProvider service={authService}><LearningProgressProvider service={profileService}><Routes><Route path="/play" element={<PlayPage />} /><Route path="/game" element={<h1>Game destination</h1>} /></Routes></LearningProgressProvider></AuthProvider></MemoryRouter>)
}

describe('PlayPage new-game guard', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
    persistenceMocks.loadActiveGame.mockReset().mockResolvedValue(ACTIVE_GAME)
    persistenceMocks.clearActiveGame.mockReset().mockResolvedValue(undefined)
  })

  it('preserves an existing session until replacement is confirmed', async () => {
    renderPlay()
    fireEvent.click(screen.getByRole('button', { name: 'Start Learning Game' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start Learning Game' }))
    let dialog = await screen.findByRole('dialog', { name: 'Start a new game?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(persistenceMocks.clearActiveGame).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Start Learning Game' }))
    dialog = await screen.findByRole('dialog', { name: 'Start a new game?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Start New Game' }))
    await waitFor(() => expect(persistenceMocks.clearActiveGame).toHaveBeenCalledOnce())
    expect(await screen.findByRole('heading', { name: 'Game destination' })).toBeInTheDocument()
  })

  it('describes the guidance choice clearly and defaults to the recommended guided option', () => {
    renderPlay()
    expect(screen.getByRole('heading', { name: 'How much guidance would you like?' })).toBeInTheDocument()
    expect(screen.getByText(/both options use the full MCR rules and 8-point minimum/i)).toBeInTheDocument()
    const guided = screen.getByRole('radio', { name: 'Guide Me As I Play' })
    const independent = screen.getByRole('radio', { name: "I'll Play Independently" })
    expect(guided).toBeChecked()
    expect(independent).not.toBeChecked()
    expect(screen.getByText('Recommended')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start Learning Game' })).toBeInTheDocument()

    fireEvent.click(independent)
    expect(independent).toBeChecked()
    expect(screen.getByRole('button', { name: 'Start Game' })).toBeInTheDocument()
  })

  it('offers all four optional learning steps in their recommended order', () => {
    renderPlay()
    fireEvent.click(screen.getByRole('button', { name: 'Start Learning Game' }))
    expect(screen.getByRole('button', { name: 'Learn MCR Mahjong' })).toBeInTheDocument()
    const headings = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
    expect(headings).toEqual(['Learn Mahjong', 'Practice Mahjong', 'Learn MCR Scoring', 'Play MCR'])
    expect(screen.getByRole('button', { name: 'Learn Scoring' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start Learning Game' })).toBeInTheDocument()
    expect(screen.getByText(/full 8-point minimum, strategy hints, hand planning and discard safety/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start Practice' })).toBeInTheDocument()
  })

  it('reuses the scoring guide and completes it only after the final page is viewed', () => {
    renderPlay()
    fireEvent.click(screen.getByRole('button', { name: 'Start Learning Game' }))
    fireEvent.click(screen.getByRole('button', { name: 'Learn Scoring' }))
    let guide = screen.getByRole('dialog', { name: 'MCR Scoring Basics' })
    expect(guide).toHaveTextContent('Getting to 8 Points')
    fireEvent.click(within(guide).getByRole('button', { name: 'Close' }))
    expect(screen.queryByText('Completed ✓')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Learn Scoring' }))
    guide = screen.getByRole('dialog', { name: 'MCR Scoring Basics' })
    for (let page = 1; page < 5; page++) fireEvent.click(within(guide).getByRole('button', { name: 'Next' }))
    expect(within(guide).getByRole('heading', { name: 'What Should I Aim For?' })).toBeInTheDocument()
    fireEvent.click(within(guide).getByRole('button', { name: 'Close' }))
    expect(screen.getByText('Completed ✓')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Learn Scoring' })).toBeEnabled()
  })

  it('does not complete Practice merely by starting it', async () => {
    persistenceMocks.loadActiveGame.mockResolvedValue(null)
    renderPlay()
    fireEvent.click(screen.getByRole('button', { name: 'Start Learning Game' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start Practice' }))
    expect(await screen.findByRole('heading', { name: 'Game destination' })).toBeInTheDocument()
    const progress = JSON.parse(window.localStorage.getItem(GUEST_LEARNING_PROGRESS_KEY) ?? '{}') as Partial<LearningProgress>
    expect(progress.practiceCompletedAt).toBeFalsy()
  })

  it('navigates forward and backward through the beginner guide', () => {
    renderPlay()
    fireEvent.click(screen.getByRole('button', { name: 'Start Learning Game' }))
    fireEvent.click(screen.getByRole('button', { name: 'Learn MCR Mahjong' }))
    const guide = screen.getByRole('dialog', { name: 'Beginner Mahjong Guide' })
    expect(within(guide).getByRole('heading', { name: 'The Goal of Mahjong' })).toBeInTheDocument()
    fireEvent.click(within(guide).getByRole('button', { name: 'Next' }))
    expect(within(guide).getByRole('heading', { name: 'Tiles and Groups' })).toBeInTheDocument()
    fireEvent.click(within(guide).getByRole('button', { name: 'Back' }))
    expect(within(guide).getByRole('heading', { name: 'The Goal of Mahjong' })).toBeInTheDocument()
  })

  it('teaches the hand and the engine-backed table rules', () => {
    renderPlay()
    fireEvent.click(screen.getByRole('button', { name: 'Start Learning Game' }))
    fireEvent.click(screen.getByRole('button', { name: 'Learn MCR Mahjong' }))
    const guide = screen.getByRole('dialog', { name: 'Beginner Mahjong Guide' })
    expect(guide).toHaveTextContent('Learn the Hand')

    for (let step = 0; step < 3; step++) fireEvent.click(within(guide).getByRole('button', { name: /^Next/ }))
    expect(guide).toHaveTextContent('Learn the Table')
    expect(guide).toHaveTextContent(/East \(Dealer\) goes first/i)
    expect(guide).toHaveTextContent(/East.*South.*West.*North.*back to East/i)
    fireEvent.click(within(guide).getByRole('button', { name: 'Next' }))
    expect(guide).toHaveTextContent(/Chow = previous player only/i)
    expect(guide).toHaveTextContent(/Pung, Kong, or Mahjong = any player/i)

    fireEvent.click(within(guide).getByRole('button', { name: 'Next' }))
    expect(guide).toHaveTextContent(/Winds and Dragons.*cannot form Chows/i)
    expect(guide).toHaveTextContent(/do not take the normal wall draw first/i)

    fireEvent.click(within(guide).getByRole('button', { name: 'Next' }))
    expect(guide).toHaveTextContent(/declare a Kong.*replacement tile/i)
    expect(guide).toHaveTextContent(/Flowers are exposed.*replaced with another tile/i)

    fireEvent.click(within(guide).getByRole('button', { name: 'Next' }))
    expect(guide).toHaveTextContent(/Mahjong.*priority over meld claims.*Chow, Pung or Kong/i)
    expect(guide).toHaveTextContent(/Pung or Kong.*priority over Chow/i)
  })

  it('completes the guide, remembers completion, and starts an ordinary Learning Mode game', async () => {
    persistenceMocks.loadActiveGame.mockResolvedValue(null)
    renderPlay()
    fireEvent.click(screen.getByRole('button', { name: 'Start Learning Game' }))
    fireEvent.click(screen.getByRole('button', { name: 'Learn MCR Mahjong' }))
    const guide = screen.getByRole('dialog', { name: 'Beginner Mahjong Guide' })
    for (let step = 0; step < 8; step++) fireEvent.click(within(guide).getByRole('button', { name: /^Next/ }))
    expect(within(guide).getByRole('heading', { name: 'You’re ready for the next step!' })).toBeInTheDocument()
    expect(guide).toHaveTextContent('Practice: Make four groups and a pair — there is no 8-point minimum.')
    expect(guide).toHaveTextContent('Full MCR: Your winning hand must also be worth at least 8 points.')
    fireEvent.click(within(guide).getByRole('button', { name: 'Start Full MCR' }))
    expect(window.localStorage.getItem(MAHJONG_BASICS_COMPLETED_KEY)).toBe('true')
    expect(await screen.findByRole('heading', { name: 'Game destination' })).toBeInTheDocument()
    expect(window.sessionStorage.getItem('mcr-mahjong:current-game-config:v1')).toContain('"assistance":"learning"')
    expect(window.sessionStorage.getItem('mcr-mahjong:current-game-config:v1')).toContain('"rules":"mcr"')
  })

  it('opens the authoritative scoring guide from the tutorial completion screen', () => {
    renderPlay()
    fireEvent.click(screen.getByRole('button', { name: 'Start Learning Game' }))
    fireEvent.click(screen.getByRole('button', { name: 'Learn MCR Mahjong' }))
    const tutorial = screen.getByRole('dialog', { name: 'Beginner Mahjong Guide' })
    for (let step = 0; step < 8; step++) fireEvent.click(within(tutorial).getByRole('button', { name: /^Next/ }))

    expect(within(tutorial).getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
      'Practice Mahjong',
      'Learn MCR Scoring',
      'Play MCR',
    ])
    fireEvent.click(within(tutorial).getByRole('button', { name: 'Learn Scoring' }))

    expect(screen.queryByRole('dialog', { name: 'Beginner Mahjong Guide' })).not.toBeInTheDocument()
    const scoringGuide = screen.getByRole('dialog', { name: 'MCR Scoring Basics' })
    expect(within(scoringGuide).getByRole('heading', { name: 'Getting to 8 Points' })).toBeInTheDocument()
    expect(window.localStorage.getItem(MAHJONG_BASICS_COMPLETED_KEY)).toBe('true')
  })

  it('starts Practice from the tutorial and persists the explicit rules mode', async () => {
    persistenceMocks.loadActiveGame.mockResolvedValue(null)
    renderPlay()
    fireEvent.click(screen.getByRole('button', { name: 'Start Learning Game' }))
    fireEvent.click(screen.getByRole('button', { name: 'Learn MCR Mahjong' }))
    const guide = screen.getByRole('dialog', { name: 'Beginner Mahjong Guide' })
    for (let step = 0; step < 8; step++) fireEvent.click(within(guide).getByRole('button', { name: /^Next/ }))
    fireEvent.click(within(guide).getByRole('button', { name: 'Start Practice' }))
    expect(await screen.findByRole('heading', { name: 'Game destination' })).toBeInTheDocument()
    expect(window.sessionStorage.getItem('mcr-mahjong:current-game-config:v1')).toContain('"rules":"practice"')
  })

  it('does not force a returning player through the completed guide', () => {
    window.localStorage.setItem(MAHJONG_BASICS_COMPLETED_KEY, 'true')
    renderPlay()
    fireEvent.click(screen.getByRole('button', { name: 'Start Learning Game' }))
    expect(screen.getByText('Completed ✓')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Beginner Mahjong Guide' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start Learning Game' })).toBeInTheDocument()
  })

  it('keeps every journey action available after all lesson milestones are complete', () => {
    saveLocalLearningProgress(null, {
      tutorialCompletedAt: '2026-08-20T00:00:00.000Z',
      practiceCompletedAt: '2026-08-21T00:00:00.000Z',
      scoringBasicsCompletedAt: '2026-08-22T00:00:00.000Z',
    })
    renderPlay()
    fireEvent.click(screen.getByRole('button', { name: 'Start Learning Game' }))
    expect(screen.getAllByText('Completed ✓')).toHaveLength(3)
    for (const action of ['Learn MCR Mahjong', 'Start Practice', 'Learn Scoring', 'Start Learning Game']) {
      expect(screen.getByRole('button', { name: action })).toBeEnabled()
    }
  })

  it('starts the independent Full MCR game without showing the Learning Journey', async () => {
    persistenceMocks.loadActiveGame.mockResolvedValue(null)
    renderPlay()
    fireEvent.click(screen.getByLabelText("I'll Play Independently"))
    fireEvent.click(screen.getByRole('button', { name: 'Start Game' }))
    expect(await screen.findByRole('heading', { name: 'Game destination' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Learn MCR Mahjong' })).not.toBeInTheDocument()
    expect(window.sessionStorage.getItem('mcr-mahjong:current-game-config:v1')).toContain('"assistance":"none"')
    expect(window.sessionStorage.getItem('mcr-mahjong:current-game-config:v1')).toContain('"rules":"mcr"')
  })
})

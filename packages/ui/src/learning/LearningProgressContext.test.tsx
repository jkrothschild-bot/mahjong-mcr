import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthService } from '../auth/AuthService.js'
import { AuthProvider } from '../auth/AuthContext.js'
import type { AuthUser } from '../auth/authTypes.js'
import type { ProfileService } from '../auth/ProfileService.js'
import {
  EMPTY_LEARNING_PROGRESS,
  GUEST_LEARNING_PROGRESS_KEY,
  completeMilestone,
  milestoneCompleted,
  saveLocalLearningProgress,
  type LearningProgress,
} from './learningProgress.js'
import { LearningProgressProvider, useLearningProgress } from './LearningProgressContext.js'

const USER: AuthUser = { id: 'learner-1', email: 'learner@example.com' }

function authService(user: AuthUser | null): AuthService {
  return {
    configured: true,
    getCurrentUser: vi.fn(async () => user),
    signUp: vi.fn(), signIn: vi.fn(), signOut: vi.fn(), resetPassword: vi.fn(),
    updatePassword: vi.fn(), updateAccount: vi.fn(), subscribe: vi.fn(() => () => {}),
  }
}

function Harness() {
  const { progress, loading, complete } = useLearningProgress()
  if (loading) return <p>Loading</p>
  return <><p>{milestoneCompleted(progress, 'tutorial') ? 'Tutorial done' : 'Tutorial open'}</p><p>{milestoneCompleted(progress, 'practice') ? 'Practice done' : 'Practice open'}</p><p>{milestoneCompleted(progress, 'scoringBasics') ? 'Scoring done' : 'Scoring open'}</p><button onClick={() => complete('practice')}>Complete Practice</button></>
}

function setup(user: AuthUser | null, cloud: LearningProgress = EMPTY_LEARNING_PROGRESS) {
  const service: ProfileService = {
    savePreferredAssistance: vi.fn(async () => {}),
    saveAccountProfile: vi.fn(async () => {}),
    loadLearningProgress: vi.fn(async () => cloud),
    saveLearningProgress: vi.fn(async () => {}),
  }
  render(<AuthProvider service={authService(user)}><LearningProgressProvider service={service}><Harness /></LearningProgressProvider></AuthProvider>)
  return service
}

describe('LearningProgressProvider', () => {
  beforeEach(() => window.localStorage.clear())

  it('keeps a guest milestone in browser persistence', async () => {
    setup(null)
    await screen.findByText('Practice open')
    fireEvent.click(screen.getByRole('button', { name: 'Complete Practice' }))
    expect(screen.getByText('Practice done')).toBeInTheDocument()
    expect(window.localStorage.getItem(GUEST_LEARNING_PROGRESS_KEY)).toContain('practiceCompletedAt')
  })

  it('restores account progress and saves new completion against that account', async () => {
    const cloud = completeMilestone(EMPTY_LEARNING_PROGRESS, 'tutorial', '2026-08-20T00:00:00.000Z')
    const service = setup(USER, cloud)
    await screen.findByText('Tutorial done')
    fireEvent.click(screen.getByRole('button', { name: 'Complete Practice' }))
    await waitFor(() => expect(service.saveLearningProgress).toHaveBeenLastCalledWith(USER.id, expect.objectContaining({ tutorialCompletedAt: cloud.tutorialCompletedAt, practiceCompletedAt: expect.any(String) })))
  })

  it('merges guest milestones into the signed-in profile before clearing the guest copy', async () => {
    saveLocalLearningProgress(null, completeMilestone(EMPTY_LEARNING_PROGRESS, 'scoringBasics', '2026-08-21T00:00:00.000Z'))
    const service = setup(USER, completeMilestone(EMPTY_LEARNING_PROGRESS, 'tutorial', '2026-08-20T00:00:00.000Z'))
    await screen.findByText('Scoring done')
    expect(screen.getByText('Tutorial done')).toBeInTheDocument()
    expect(service.saveLearningProgress).toHaveBeenCalledWith(USER.id, expect.objectContaining({ tutorialCompletedAt: expect.any(String), scoringBasicsCompletedAt: expect.any(String) }))
    expect(window.localStorage.getItem(GUEST_LEARNING_PROGRESS_KEY)).toBeNull()
  })
})

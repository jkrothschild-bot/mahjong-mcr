import { beforeEach, describe, expect, it } from 'vitest'
import {
  completeMilestone,
  EMPTY_LEARNING_PROGRESS,
  GUEST_LEARNING_PROGRESS_KEY,
  LEGACY_MAHJONG_BASICS_COMPLETED_KEY,
  loadLocalLearningProgress,
  mergeLearningProgress,
  milestoneCompleted,
  saveLocalLearningProgress,
} from './learningProgress.js'

describe('learning progress persistence', () => {
  beforeEach(() => window.localStorage.clear())

  it('persists guest completion across a fresh read', () => {
    saveLocalLearningProgress(null, completeMilestone(EMPTY_LEARNING_PROGRESS, 'practice', '2026-08-23T01:00:00.000Z'))
    expect(window.localStorage.getItem(GUEST_LEARNING_PROGRESS_KEY)).toContain('practiceCompletedAt')
    expect(milestoneCompleted(loadLocalLearningProgress(null), 'practice')).toBe(true)
  })

  it('imports the existing tutorial-completion marker', () => {
    window.localStorage.setItem(LEGACY_MAHJONG_BASICS_COMPLETED_KEY, 'true')
    expect(milestoneCompleted(loadLocalLearningProgress(null), 'tutorial')).toBe(true)
  })

  it('merges local and account records without losing the earliest completion', () => {
    const tutorial = completeMilestone(EMPTY_LEARNING_PROGRESS, 'tutorial', '2026-08-23T02:00:00.000Z')
    const earlierTutorial = completeMilestone(EMPTY_LEARNING_PROGRESS, 'tutorial', '2026-08-22T02:00:00.000Z')
    const scoring = completeMilestone(EMPTY_LEARNING_PROGRESS, 'scoringBasics', '2026-08-23T03:00:00.000Z')
    expect(mergeLearningProgress(tutorial, earlierTutorial, scoring)).toEqual({
      tutorialCompletedAt: '2026-08-22T02:00:00.000Z',
      practiceCompletedAt: null,
      scoringBasicsCompletedAt: '2026-08-23T03:00:00.000Z',
    })
  })
})

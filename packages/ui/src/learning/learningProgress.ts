export type LearningMilestone = 'tutorial' | 'practice' | 'scoringBasics'

export interface LearningProgress {
  tutorialCompletedAt: string | null
  practiceCompletedAt: string | null
  scoringBasicsCompletedAt: string | null
}

export const EMPTY_LEARNING_PROGRESS: LearningProgress = {
  tutorialCompletedAt: null,
  practiceCompletedAt: null,
  scoringBasicsCompletedAt: null,
}

export const GUEST_LEARNING_PROGRESS_KEY = 'mcr-mahjong:learning-progress:guest:v1'
export const USER_LEARNING_PROGRESS_KEY_PREFIX = 'mcr-mahjong:learning-progress:user:v1:'
export const LEGACY_MAHJONG_BASICS_COMPLETED_KEY = 'mcr-mahjong:mahjong-basics-completed:v1'

const FIELD_BY_MILESTONE: Record<LearningMilestone, keyof LearningProgress> = {
  tutorial: 'tutorialCompletedAt',
  practice: 'practiceCompletedAt',
  scoringBasics: 'scoringBasicsCompletedAt',
}

function storageKey(userId: string | null): string {
  return userId ? `${USER_LEARNING_PROGRESS_KEY_PREFIX}${userId}` : GUEST_LEARNING_PROGRESS_KEY
}

function timestamp(value: unknown): string | null {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : null
}

export function parseLearningProgress(value: unknown): LearningProgress {
  if (typeof value !== 'object' || value === null) return { ...EMPTY_LEARNING_PROGRESS }
  const candidate = value as Partial<LearningProgress>
  return {
    tutorialCompletedAt: timestamp(candidate.tutorialCompletedAt),
    practiceCompletedAt: timestamp(candidate.practiceCompletedAt),
    scoringBasicsCompletedAt: timestamp(candidate.scoringBasicsCompletedAt),
  }
}

export function loadLocalLearningProgress(userId: string | null, storage: Storage = window.localStorage): LearningProgress {
  try {
    const raw = storage.getItem(storageKey(userId))
    const progress = raw === null ? { ...EMPTY_LEARNING_PROGRESS } : parseLearningProgress(JSON.parse(raw))
    if (!userId && progress.tutorialCompletedAt === null && storage.getItem(LEGACY_MAHJONG_BASICS_COMPLETED_KEY) === 'true') {
      progress.tutorialCompletedAt = new Date(0).toISOString()
    }
    return progress
  } catch {
    return { ...EMPTY_LEARNING_PROGRESS }
  }
}

export function saveLocalLearningProgress(userId: string | null, progress: LearningProgress, storage: Storage = window.localStorage): void {
  try {
    storage.setItem(storageKey(userId), JSON.stringify(progress))
    if (!userId && progress.tutorialCompletedAt) storage.setItem(LEGACY_MAHJONG_BASICS_COMPLETED_KEY, 'true')
  } catch {
    // Learning remains available if local storage is blocked or full.
  }
}

export function clearGuestLearningProgress(storage: Storage = window.localStorage): void {
  try {
    storage.removeItem(GUEST_LEARNING_PROGRESS_KEY)
    storage.removeItem(LEGACY_MAHJONG_BASICS_COMPLETED_KEY)
  } catch {
    // A verified cloud copy still exists; stale local data is harmless.
  }
}

export function completeMilestone(progress: LearningProgress, milestone: LearningMilestone, completedAt = new Date().toISOString()): LearningProgress {
  const field = FIELD_BY_MILESTONE[milestone]
  return progress[field] ? progress : { ...progress, [field]: completedAt }
}

export function mergeLearningProgress(...records: readonly LearningProgress[]): LearningProgress {
  const earliest = (field: keyof LearningProgress) => records.map((record) => record[field]).filter((value): value is string => value !== null).sort()[0] ?? null
  return {
    tutorialCompletedAt: earliest('tutorialCompletedAt'),
    practiceCompletedAt: earliest('practiceCompletedAt'),
    scoringBasicsCompletedAt: earliest('scoringBasicsCompletedAt'),
  }
}

export function milestoneCompleted(progress: LearningProgress, milestone: LearningMilestone): boolean {
  return progress[FIELD_BY_MILESTONE[milestone]] !== null
}


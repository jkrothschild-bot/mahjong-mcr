import { completeMilestone, LEGACY_MAHJONG_BASICS_COMPLETED_KEY, loadLocalLearningProgress, milestoneCompleted, saveLocalLearningProgress } from '../learning/learningProgress.js'

export function hasCompletedMahjongBasics(): boolean {
  return milestoneCompleted(loadLocalLearningProgress(null), 'tutorial')
}

export function markMahjongBasicsCompleted(): void {
  saveLocalLearningProgress(null, completeMilestone(loadLocalLearningProgress(null), 'tutorial'))
}

export const MAHJONG_BASICS_COMPLETED_KEY = LEGACY_MAHJONG_BASICS_COMPLETED_KEY

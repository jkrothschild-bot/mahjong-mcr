import type { GameConfig } from '../app/gameConfig.js'
import type { LearningProgress } from '../learning/learningProgress.js'

export interface ProfileService {
  savePreferredAssistance(userId: string, assistance: GameConfig['assistance']): Promise<void>
  saveAccountProfile(userId: string, profile: { displayName: string | null; preferredAssistance: GameConfig['assistance'] }): Promise<void>
  loadLearningProgress(userId: string): Promise<LearningProgress>
  saveLearningProgress(userId: string, progress: LearningProgress): Promise<void>
}

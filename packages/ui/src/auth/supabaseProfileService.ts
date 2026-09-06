import type { GameConfig } from '../app/gameConfig.js'
import type { ProfileService } from './ProfileService.js'
import { getSupabaseClient } from './supabaseClient.js'
import { parseLearningProgress, type LearningProgress } from '../learning/learningProgress.js'

class SupabaseProfileService implements ProfileService {
  async savePreferredAssistance(userId: string, assistance: GameConfig['assistance']): Promise<void> {
    const client = getSupabaseClient()
    if (!client) return
    const { error } = await client.from('profiles').upsert({ id: userId, preferred_assistance: assistance, updated_at: new Date().toISOString() }, { onConflict: 'id' })
    if (error) throw error
  }

  async saveAccountProfile(userId: string, profile: { displayName: string | null; preferredAssistance: GameConfig['assistance'] }): Promise<void> {
    const client = getSupabaseClient()
    if (!client) return
    const { error } = await client.from('profiles').upsert({ id: userId, display_name: profile.displayName, preferred_assistance: profile.preferredAssistance, updated_at: new Date().toISOString() }, { onConflict: 'id' })
    if (error) throw error
  }

  async loadLearningProgress(userId: string): Promise<LearningProgress> {
    const client = getSupabaseClient()
    if (!client) return parseLearningProgress(null)
    const { data, error } = await client.from('profiles').select('tutorial_completed_at,practice_completed_at,scoring_basics_completed_at').eq('id', userId).maybeSingle()
    if (error) throw error
    const row = data as { tutorial_completed_at?: unknown; practice_completed_at?: unknown; scoring_basics_completed_at?: unknown } | null
    return parseLearningProgress(row ? {
      tutorialCompletedAt: row.tutorial_completed_at,
      practiceCompletedAt: row.practice_completed_at,
      scoringBasicsCompletedAt: row.scoring_basics_completed_at,
    } : null)
  }

  async saveLearningProgress(userId: string, progress: LearningProgress): Promise<void> {
    const client = getSupabaseClient()
    if (!client) return
    const { error } = await client.from('profiles').upsert({
      id: userId,
      tutorial_completed_at: progress.tutorialCompletedAt,
      practice_completed_at: progress.practiceCompletedAt,
      scoring_basics_completed_at: progress.scoringBasicsCompletedAt,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'id' })
    if (error) throw error
  }
}

export const profileService: ProfileService = new SupabaseProfileService()

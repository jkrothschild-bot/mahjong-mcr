/* oxlint-disable react/only-export-components -- Provider and hook intentionally share one context module. */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from '../auth/AuthContext.js'
import { profileService } from '../auth/supabaseProfileService.js'
import type { ProfileService } from '../auth/ProfileService.js'
import {
  clearGuestLearningProgress,
  completeMilestone,
  EMPTY_LEARNING_PROGRESS,
  loadLocalLearningProgress,
  mergeLearningProgress,
  saveLocalLearningProgress,
  type LearningMilestone,
  type LearningProgress,
} from './learningProgress.js'

interface LearningProgressContextValue {
  progress: LearningProgress
  loading: boolean
  complete: (milestone: LearningMilestone) => void
}

const LearningProgressContext = createContext<LearningProgressContextValue | null>(null)

export function LearningProgressProvider({ children, service = profileService }: { children: ReactNode; service?: ProfileService }) {
  const auth = useAuth()
  const userId = auth.user?.id ?? null
  const [progress, setProgress] = useState<LearningProgress>(() => loadLocalLearningProgress(null))
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (auth.loading) return
    let active = true
    const load = async () => {
      if (!userId) {
        if (active) { setProgress(loadLocalLearningProgress(null)); setLoading(false) }
        return
      }
      const guest = loadLocalLearningProgress(null)
      const cached = loadLocalLearningProgress(userId)
      try {
        const cloud = await service.loadLearningProgress(userId)
        const merged = mergeLearningProgress(cloud, cached, guest)
        await service.saveLearningProgress(userId, merged)
        saveLocalLearningProgress(userId, merged)
        clearGuestLearningProgress()
        if (active) setProgress(merged)
      } catch {
        const recovered = mergeLearningProgress(cached, guest)
        saveLocalLearningProgress(userId, recovered)
        if (active) setProgress(recovered)
      } finally {
        if (active) setLoading(false)
      }
    }
    setLoading(true)
    void load()
    return () => { active = false }
  }, [auth.loading, service, userId])

  const complete = useCallback((milestone: LearningMilestone) => {
    const current = loadLocalLearningProgress(userId)
    const next = completeMilestone(mergeLearningProgress(current, progress), milestone)
    saveLocalLearningProgress(userId, next)
    setProgress(next)
    if (userId) void service.saveLearningProgress(userId, next).catch(() => {})
  }, [progress, service, userId])

  const value = useMemo(() => ({ progress, loading, complete }), [progress, loading, complete])
  return <LearningProgressContext.Provider value={value}>{children}</LearningProgressContext.Provider>
}

export function useLearningProgress(): LearningProgressContextValue {
  return useContext(LearningProgressContext) ?? { progress: EMPTY_LEARNING_PROGRESS, loading: false, complete: () => {} }
}


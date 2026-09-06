import { beforeEach, describe, expect, it, vi } from 'vitest'
import { profileService } from './supabaseProfileService.js'

const database = vi.hoisted(() => ({
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  maybeSingle: vi.fn(),
  upsert: vi.fn(),
}))

vi.mock('./supabaseClient.js', () => ({ getSupabaseClient: () => ({ from: database.from }) }))

describe('SupabaseProfileService learning progress', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    database.from.mockReturnValue({ select: database.select, upsert: database.upsert })
    database.select.mockReturnValue({ eq: database.eq })
    database.eq.mockReturnValue({ maybeSingle: database.maybeSingle })
    database.upsert.mockResolvedValue({ error: null })
  })

  it('loads account milestone timestamps from the profile', async () => {
    database.maybeSingle.mockResolvedValue({ data: {
      tutorial_completed_at: '2026-08-20T00:00:00.000Z',
      practice_completed_at: null,
      scoring_basics_completed_at: '2026-08-22T00:00:00.000Z',
    }, error: null })

    await expect(profileService.loadLearningProgress('user-1')).resolves.toEqual({
      tutorialCompletedAt: '2026-08-20T00:00:00.000Z',
      practiceCompletedAt: null,
      scoringBasicsCompletedAt: '2026-08-22T00:00:00.000Z',
    })
    expect(database.from).toHaveBeenCalledWith('profiles')
    expect(database.eq).toHaveBeenCalledWith('id', 'user-1')
  })

  it('saves milestone timestamps on the existing account profile', async () => {
    await profileService.saveLearningProgress('user-1', {
      tutorialCompletedAt: '2026-08-20T00:00:00.000Z',
      practiceCompletedAt: '2026-08-21T00:00:00.000Z',
      scoringBasicsCompletedAt: null,
    })

    expect(database.upsert).toHaveBeenCalledWith(expect.objectContaining({
      id: 'user-1',
      tutorial_completed_at: '2026-08-20T00:00:00.000Z',
      practice_completed_at: '2026-08-21T00:00:00.000Z',
      scoring_basics_completed_at: null,
    }), { onConflict: 'id' })
  })
})

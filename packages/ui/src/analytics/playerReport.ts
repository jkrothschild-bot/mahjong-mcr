import { getSupabaseClient } from '../auth/supabaseClient.js'

export interface PlayerRow {
  visitorId: string
  firstSeen: string
  lastSeen: string
  /** Null when this browser only looked around. */
  firstPlayed: string | null
  visits: number
  gamesStarted: number
  handsFinished: number
  hintsOpened: number
  /** Two-letter code from the most recent visit, or null if not recorded. */
  country: string | null
  /** Active time in seconds, or null if this browser predates time recording. */
  siteSeconds: number | null
  playSeconds: number | null
  hasAccount: boolean
  /** Why this browser counts as the administrator's own, or null if it doesn't. */
  own: 'signed_in' | 'marked' | null
}

export interface PlayerReport {
  generatedAt: string
  seenAt: string | null
  total: number
  visitors: PlayerRow[]
}

export interface PlayerReportService {
  load(since: Date | null): Promise<PlayerReport>
  setOwn(visitorId: string, own: boolean): Promise<void>
  markSeen(generatedAt: string): Promise<void>
}

interface RawRow {
  visitor_id: string; first_seen: string; last_seen: string; first_played: string | null
  visits: number; games_started: number; hands_finished: number; hints_opened: number
  country?: string | null; site_seconds?: number | null; play_seconds?: number | null; has_account: boolean; own: PlayerRow['own']
}

async function callAdmin(name: string, args: Record<string, unknown>): Promise<unknown> {
  const client = getSupabaseClient()
  if (!client) throw new Error('Supabase is not configured')
  const { data, error } = await client.rpc(name, args)
  if (error) throw error
  return data
}

export const playerReportService: PlayerReportService = {
  async load(since) {
    const raw = await callAdmin('admin_player_report', { p_since: since?.toISOString() ?? null }) as { generated_at: string; seen_at: string | null; total: number; visitors: RawRow[] }
    return {
      generatedAt: raw.generated_at,
      seenAt: raw.seen_at,
      total: raw.total,
      visitors: raw.visitors.map((row) => ({
        visitorId: row.visitor_id, firstSeen: row.first_seen, lastSeen: row.last_seen, firstPlayed: row.first_played,
        visits: row.visits, gamesStarted: row.games_started, handsFinished: row.hands_finished, hintsOpened: row.hints_opened,
        country: row.country ?? null, siteSeconds: row.site_seconds ?? null, playSeconds: row.play_seconds ?? null, hasAccount: row.has_account, own: row.own ?? null,
      })),
    }
  },
  async setOwn(visitorId, own) { await callAdmin('admin_set_own_visitor', { p_visitor_id: visitorId, p_own: own }) },
  async markSeen(generatedAt) { await callAdmin('admin_mark_players_seen', { p_seen_at: generatedAt }) },
}

const COUNTRY_NAMES = new Intl.DisplayNames(undefined, { type: 'region' })

export function countryName(code: string | null): string {
  if (!code) return 'Country unknown'
  try { return COUNTRY_NAMES.of(code) ?? code } catch { return code }
}

function duration(seconds: number): string {
  const minutes = Math.round(seconds / 60)
  if (minutes < 1) return 'under 1 min'
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}

export function timeSpent(row: PlayerRow): string {
  if (row.siteSeconds === null) return 'Time not recorded'
  const site = `${duration(row.siteSeconds)} on the site`
  return row.playSeconds ? `${duration(row.playSeconds)} playing, ${site} in total` : site
}

export function isNewPlayer(row: PlayerRow, seenAt: string | null): boolean {
  return row.own === null && row.firstPlayed !== null && (seenAt === null || Date.parse(row.firstPlayed) > Date.parse(seenAt))
}

import { useCallback, useEffect, useState, type ReactElement } from 'react'
import { Navigate } from 'react-router-dom'
import { getVisitorId } from '../analytics/analyticsIdentity.js'
import { countryName, isNewPlayer, playerReportService, timeSpent, type PlayerReport, type PlayerReportService, type PlayerRow } from '../analytics/playerReport.js'
import { useCurrentUserRole } from '../auth/CurrentUserRoleContext.js'
import { AppHeader } from '../components/AppHeader.js'
import { SiteFooter } from '../components/SiteFooter.js'

const PERIODS = [{ label: 'Last 7 days', days: 7 }, { label: 'Last 30 days', days: 30 }, { label: 'All time', days: null }] as const
const BUTTON = 'min-h-11 rounded-lg border border-emerald-900/25 bg-white px-4 text-sm font-semibold text-emerald-950 hover:bg-emerald-50 disabled:opacity-60'
const TIME = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

export function PlayerReportPage({ service = playerReportService }: { service?: PlayerReportService }) {
  const { status } = useCurrentUserRole()
  if (status === 'loading') return <div className="grid min-h-svh place-items-center bg-[#fbfaf5] text-stone-600">Loading…</div>
  if (status === 'unauthenticated') return <Navigate to="/login" replace />
  // The database refuses non-administrators too; this only avoids a dead end.
  if (status !== 'admin') return <Navigate to="/" replace />
  return <Report service={service} />
}

function Report({ service }: { service: PlayerReportService }) {
  const [days, setDays] = useState<number | null>(7)
  const [report, setReport] = useState<PlayerReport | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(true)
  const [refresh, setRefresh] = useState(0)
  const thisBrowser = getVisitorId()

  useEffect(() => {
    let current = true
    const load = async () => {
      setBusy(true)
      setError(null)
      try {
        // Whoever opens this page is the administrator, so this browser is theirs.
        await service.setOwn(thisBrowser, true)
        const next = await service.load(days === null ? null : new Date(Date.now() - days * 86_400_000))
        if (current) setReport(next)
      } catch {
        if (current) setError('Unable to load the player report. Check that the player report database update has been run in Supabase, then refresh.')
      } finally {
        if (current) setBusy(false)
      }
    }
    void load()
    return () => { current = false }
  }, [days, refresh, service, thisBrowser])

  const change = useCallback(async (action: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await action()
      setRefresh((value) => value + 1)
    } catch {
      setError('Unable to save that change. Please try again.')
      setBusy(false)
    }
  }, [])

  const others = report?.visitors.filter((row) => row.own === null) ?? []
  const players = others.filter((row) => row.firstPlayed !== null)
  const lookers = others.filter((row) => row.firstPlayed === null)
  const mine = report?.visitors.filter((row) => row.own !== null) ?? []
  const fresh = players.filter((row) => isNewPlayer(row, report?.seenAt ?? null))
  const ordered = [...fresh, ...players.filter((row) => !fresh.includes(row))]
  const row = (visitor: PlayerRow) => <VisitorRow key={visitor.visitorId} visitor={visitor} fresh={fresh.includes(visitor)} thisBrowser={visitor.visitorId === thisBrowser} busy={busy} onSetOwn={(own) => void change(() => service.setOwn(visitor.visitorId, own))} />

  return <div className="flex min-h-svh flex-col bg-[#fbfaf5] text-stone-900"><AppHeader />
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-10 sm:px-8">
      <h1 className="font-serif text-4xl font-semibold text-emerald-950">Player report</h1>
      <p className="mt-3 max-w-2xl text-stone-600">Each entry is one browser, not one named person. Your own browsers are kept separate.</p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <label className="text-sm font-semibold text-stone-700">Active in <select className="ml-2 min-h-11 rounded-lg border border-stone-300 bg-white px-3" value={days ?? 'all'} onChange={(event) => setDays(event.target.value === 'all' ? null : Number(event.target.value))}>{PERIODS.map((period) => <option key={period.label} value={period.days ?? 'all'}>{period.label}</option>)}</select></label>
        <button type="button" className={BUTTON} disabled={busy} onClick={() => setRefresh((value) => value + 1)}>{busy ? 'Loading…' : 'Refresh'}</button>
      </div>
      {error && <p role="alert" className="mt-6 rounded-lg bg-red-50 p-4 text-red-800">{error}</p>}
      {report && <>
        <section aria-label="Summary" className={`mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5 ${fresh.length > 0 ? 'border-amber-400 bg-amber-50' : 'border-stone-200 bg-white'}`}>
          <div>
            <p className="text-2xl font-semibold text-emerald-950">{fresh.length === 0 ? 'No new players' : `${fresh.length} new ${fresh.length === 1 ? 'player' : 'players'}`}</p>
            <p className="mt-1 text-sm text-stone-600">{report.seenAt ? `Since you marked them as seen on ${TIME.format(new Date(report.seenAt))}` : 'You haven’t marked any players as seen yet'}</p>
          </div>
          {fresh.length > 0 && <button type="button" className={BUTTON} disabled={busy} onClick={() => void change(() => service.markSeen(report.generatedAt))}>Mark as seen</button>}
        </section>
        <VisitorSection title="Players" empty="Nobody else has played in this period.">{ordered.map(row)}</VisitorSection>
        <VisitorSection title="Looked but didn’t play" empty="Nobody in this period.">{lookers.map(row)}</VisitorSection>
        <VisitorSection title="You" empty="None of your browsers in this period.">{mine.map(row)}</VisitorSection>
        {report.total > report.visitors.length && <p className="mt-6 text-sm text-stone-600">Showing the {report.visitors.length} most recent of {report.total} browsers.</p>}
      </>}
    </main><SiteFooter /></div>
}

function VisitorSection({ title, empty, children }: { title: string; empty: string; children: ReactElement[] }) {
  return <section className="mt-10" aria-label={title}>
    <h2 className="font-serif text-2xl font-semibold text-emerald-950">{title} <span className="text-stone-500">({children.length})</span></h2>
    {children.length === 0 ? <p className="mt-3 text-stone-600">{empty}</p> : <ul className="mt-3 divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white">{children}</ul>}
  </section>
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

function VisitorRow({ visitor, fresh, thisBrowser, busy, onSetOwn }: { visitor: PlayerRow; fresh: boolean; thisBrowser: boolean; busy: boolean; onSetOwn: (own: boolean) => void }) {
  const name = `${visitor.hasAccount ? 'Account' : 'Guest'} ${visitor.visitorId.slice(0, 8)}`
  return <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
    <div className="min-w-0">
      <p className="font-semibold">{name}<span className="font-normal text-stone-700"> · {countryName(visitor.country)}</span>{fresh && <span className="ml-2 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-bold text-emerald-950">New</span>}</p>
      <p className="mt-1 text-sm font-semibold text-emerald-900">{timeSpent(visitor)}</p>
      <p className="mt-1 text-sm text-stone-700">{plural(visitor.gamesStarted, 'game')} started · {plural(visitor.handsFinished, 'hand')} finished · {plural(visitor.hintsOpened, 'hint')} opened · {plural(visitor.visits, 'visit')}</p>
      <p className="mt-1 text-sm text-stone-600">First seen {TIME.format(new Date(visitor.firstSeen))} · Last active {TIME.format(new Date(visitor.lastSeen))}</p>
    </div>
    {thisBrowser ? <span className="text-sm text-stone-600">This browser</span>
      : visitor.own === 'signed_in' ? <span className="text-sm text-stone-600">Signed in as an administrator</span>
        : <button type="button" className={BUTTON} disabled={busy} aria-label={`${visitor.own ? 'Not me' : 'This is me'}: ${name}`} onClick={() => onSetOwn(visitor.own === null)}>{visitor.own ? 'Not me' : 'This is me'}</button>}
  </li>
}

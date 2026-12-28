import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AppHeader } from '../components/AppHeader.js'
import { SiteFooter } from '../components/SiteFooter.js'
import { loadPreferredAssistance, storeCurrentGameConfig } from '../app/gameConfigStorage.js'
import type { GameConfig } from '../app/gameConfig.js'
import { useAuth } from '../auth/AuthContext.js'
import { profileService } from '../auth/supabaseProfileService.js'
import { useAnalytics } from '../analytics/AnalyticsContext.js'
import { trackSafely } from '../analytics/AnalyticsService.js'
import { gamePersistenceForUser } from '../persistence/persistenceCoordinator.js'
import { StartNewGameDialog } from '../components/StartNewGameDialog.js'
import { BeginnerGuide } from '../help/BeginnerGuide.js'
import { McrScoringGuide } from '../help/McrScoringGuide.js'
import { useLearningProgress } from '../learning/LearningProgressContext.js'
import { milestoneCompleted } from '../learning/learningProgress.js'

export function PlayPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const learningView = searchParams.get('learning')
  const guideOpen = learningView === 'tutorial' || learningView === 'path'
  const scoringGuideOpen = learningView === 'scoring'
  const setGuideOpen = (open: boolean) => setSearchParams(open ? { learning: 'tutorial' } : {}, { replace: !open })
  const setScoringGuideOpen = (open: boolean) => setSearchParams({ learning: open ? 'scoring' : 'path' }, { replace: !open })
  const auth = useAuth()
  const analytics = useAnalytics()
  const { progress, complete } = useLearningProgress()
  const [assistance, setAssistance] = useState<GameConfig['assistance']>(loadPreferredAssistance)
  const [confirmNewGame, setConfirmNewGame] = useState(false)
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState<string | null>(null)
  const [learningChoice, setLearningChoice] = useState(false)
  const [pendingRulesMode, setPendingRulesMode] = useState<'mcr' | 'practice'>('mcr')
  const launch = (rules: 'mcr' | 'practice') => {
    const config: GameConfig = { variant: 'mcr', rules, mode: 'solo', assistance }
    trackSafely(analytics, assistance === 'learning' ? 'learning_mode_selected' : 'without_help_selected')
    storeCurrentGameConfig(config)
    if (auth.user) void profileService.savePreferredAssistance(auth.user.id, assistance).catch(() => {})
    navigate('/game', { state: { config } })
  }
  const startGame = async (rules: 'mcr' | 'practice' = 'mcr') => {
    setPendingRulesMode(rules)
    const persistence = gamePersistenceForUser(auth.user?.id ?? null)
    const active = await persistence.loadActiveGame()
    if (active) { setStartError(null); setConfirmNewGame(true); return }
    launch(rules)
  }
  const continueFromModeChoice = () => {
    if (assistance === 'learning') { setLearningChoice(true); return }
    void startGame()
  }
  const finishGuideAndStart = (rules: 'mcr' | 'practice' = 'mcr') => {
    if (learningView === 'tutorial') complete('tutorial')
    setSearchParams({ learning: 'path' }, { replace: true })
    void startGame(rules)
  }
  const finishGuideAndLearnScoring = () => {
    if (learningView === 'tutorial') complete('tutorial')
    setSearchParams({ learning: 'path' }, { replace: true })
    setScoringGuideOpen(true)
  }
  const replaceAndStart = async () => {
    setStarting(true)
    setStartError(null)
    try {
      await gamePersistenceForUser(auth.user?.id ?? null).clearActiveGame()
      setConfirmNewGame(false)
      launch(pendingRulesMode)
    } catch {
      setStartError('Unable to replace the saved game right now. Please try again.')
    } finally {
      setStarting(false)
    }
  }
  return (
    <>
    <div aria-hidden={(guideOpen && !confirmNewGame) || scoringGuideOpen || undefined} className="flex min-h-svh flex-col bg-[#fbfaf5] text-stone-900"><AppHeader />
      <main className={`mx-auto flex w-full flex-1 flex-col justify-center px-5 py-12 sm:px-8 ${learningChoice ? 'max-w-7xl' : 'max-w-4xl'}`}>
        {learningChoice ? <>
        <p className="text-center text-sm font-bold uppercase tracking-[0.2em] text-emerald-800">Learning Mode</p>
        <h1 className="mt-3 text-center font-serif text-4xl font-semibold text-emerald-950 sm:text-5xl">Choose where to begin</h1>
        <p className="mt-4 text-center text-stone-600">Follow the steps, or jump straight into MCR.</p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <LearningStepCard step="01" title="Learn Mahjong" description="Learn the tiles, turns, groups and how to make a Mahjong hand." action="Learn MCR Mahjong" completed={milestoneCompleted(progress, 'tutorial')} onClick={() => setGuideOpen(true)} tone="green" />
          <LearningStepCard step="02" title="Practice Mahjong" description="Make four groups and a pair. There is no 8-point minimum." action="Start Practice" completed={milestoneCompleted(progress, 'practice')} onClick={() => void startGame('practice')} tone="amber" />
          <LearningStepCard step="03" title="Learn MCR Scoring" description="Learn a few common ways to reach the 8-point minimum. You don’t need to memorise all 81 patterns." action="Learn Scoring" completed={milestoneCompleted(progress, 'scoringBasics')} onClick={() => setScoringGuideOpen(true)} tone="green" />
          <LearningStepCard step="04" title="Play MCR" description="Play with the full 8-point minimum, strategy hints, hand planning and discard safety." action="Start Learning Game" status="Full game" onClick={() => void startGame('mcr')} tone="plain" />
        </div>
        <button type="button" onClick={() => setLearningChoice(false)} className="mx-auto mt-6 min-h-11 px-4 font-semibold text-emerald-900 underline">Back</button>
        </> : <>
        <p className="text-center text-sm font-bold uppercase tracking-[0.2em] text-emerald-800">Solo · Chinese Official Mahjong</p>
        <h1 className="mt-3 text-center font-serif text-4xl font-semibold text-emerald-950 sm:text-5xl">How much guidance would you like?</h1>
        <p className="mx-auto mt-4 max-w-2xl text-center leading-7 text-stone-600">Both options use the full MCR rules and 8-point minimum. Choose how much help you’d like while you play.</p>
        <fieldset className="mt-10 grid gap-4 md:grid-cols-2"><legend className="sr-only">Assistance mode</legend>
          <ModeCard checked={assistance === 'learning'} onChange={() => setAssistance('learning')} title="Guide Me As I Play" badge="Recommended" description="I’m still learning. Give me hints, explain my options and help me understand how to build a winning hand." secondary="Includes strategy hints, hand planning, scoring guidance and discard safety." />
          <ModeCard checked={assistance === 'none'} onChange={() => setAssistance('none')} title="I'll Play Independently" description="I know how to play MCR and don’t need strategy or scoring guidance while I play." secondary="Play the same full MCR game without coaching or recommendations." />
        </fieldset>
        <button type="button" onClick={continueFromModeChoice} className="mx-auto mt-8 min-h-12 min-w-48 rounded-xl bg-amber-400 px-7 py-3 font-bold text-emerald-950 shadow-lg shadow-amber-700/15 hover:bg-amber-300">{assistance === 'learning' ? 'Start Learning Game' : 'Start Game'}</button>
        </>}
      </main><SiteFooter /><StartNewGameDialog open={confirmNewGame} busy={starting} error={startError} onConfirm={() => void replaceAndStart()} onCancel={() => { setConfirmNewGame(false); setStartError(null) }} /></div>
      {guideOpen && !confirmNewGame && <BeginnerGuide key={learningView} startAtLearningPath={learningView === 'path'} practiceCompleted={milestoneCompleted(progress, 'practice')} scoringCompleted={milestoneCompleted(progress, 'scoringBasics')} finishLabel="Start Playing and Learn the Game" onFinish={() => finishGuideAndStart('mcr')} onStartPractice={() => finishGuideAndStart('practice')} onLearnScoring={finishGuideAndLearnScoring} onStartMcr={() => finishGuideAndStart('mcr')} onClose={() => setGuideOpen(false)} />}
      {scoringGuideOpen && <McrScoringGuide onBack={() => setScoringGuideOpen(false)} onClose={() => setScoringGuideOpen(false)} onFinalPageViewed={() => complete('scoringBasics')} />}
    </>
  )
}

function LearningStepCard({ step, title, description, action, completed = false, status, onClick, tone }: { step: string; title: string; description: string; action: string; completed?: boolean; status?: string; onClick: () => void; tone: 'green' | 'amber' | 'plain' }) {
  const cardStyle = tone === 'green' ? 'border-emerald-700 bg-emerald-50' : tone === 'amber' ? 'border-amber-300 bg-amber-50' : 'border-stone-300 bg-white'
  const buttonStyle = tone === 'amber' ? 'bg-amber-400 text-emerald-950 hover:bg-amber-300' : 'bg-emerald-900 text-white hover:bg-emerald-800'
  return <section className={`flex min-h-64 flex-col rounded-2xl border-2 p-6 shadow-sm ${cardStyle}`}>
    <div className="flex min-h-7 items-start justify-between gap-2"><span className="text-sm font-bold tracking-[0.15em] text-emerald-800">{step}</span>{completed ? <span className="rounded-full bg-emerald-200 px-2 py-1 text-xs font-bold text-emerald-900">Completed ✓</span> : status ? <span className="rounded-full bg-stone-200 px-2 py-1 text-xs font-bold text-stone-700">{status}</span> : null}</div>
    <h2 className="mt-4 font-serif text-2xl font-semibold text-emerald-950">{title}</h2>
    <p className="mt-3 leading-6 text-stone-600">{description}</p>
    <button type="button" onClick={onClick} className={`mt-auto min-h-12 rounded-xl px-5 font-bold ${buttonStyle}`}>{action}</button>
  </section>
}

function ModeCard({ checked, onChange, title, badge, description, secondary }: { checked: boolean; onChange: () => void; title: string; badge?: string; description: string; secondary?: string }) {
  return (
    <label className={`relative flex min-h-52 cursor-pointer flex-col rounded-2xl border-2 p-6 shadow-sm transition ${checked ? 'border-emerald-700 bg-emerald-50 ring-2 ring-emerald-700/10' : 'border-stone-200 bg-white hover:border-emerald-500/60'}`}>
      <input type="radio" aria-label={title} name="assistance" value={title} checked={checked} onChange={onChange} className="absolute right-5 top-5 size-5 accent-emerald-800" />
      {badge && <span className="w-fit rounded-full bg-amber-200 px-3 py-1 text-xs font-bold text-amber-900">{badge}</span>}
      <h2 className="mt-5 font-serif text-2xl font-semibold text-emerald-950">{title}</h2>
      <p className="mt-3 max-w-sm leading-7 text-stone-600">{description}</p>
      {secondary && <p className="mt-3 max-w-sm text-sm leading-6 text-stone-500">{secondary}</p>}
    </label>
  )
}

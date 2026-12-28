import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FAN_REGISTRY, type TileTypeId } from '@mahjong-mcr/engine'
import { TileFaceContent } from '../tiles/TileFaceContent.js'
import { FanCheatSheet } from './FanCheatSheet.js'
import { MCR_SCORING_EXAMPLES, type ScoringGuideExample, type ScoringGuideGroup } from './mcrScoringGuideExamples.js'

export interface McrScoringGuideProps {
  onBack: () => void
  onClose: () => void
  onShowHint?: () => void
  onViewAllPatterns?: () => void
  onFinalPageViewed?: () => void
}

function fan(id: number) { return FAN_REGISTRY[id]! }

function Tile({ typeId }: { typeId: TileTypeId }) {
  return <span className="relative block h-11 w-8 shrink-0 overflow-hidden rounded border border-stone-400 bg-stone-50 shadow-sm sm:h-14 sm:w-10"><TileFaceContent typeId={typeId} /></span>
}

function TileRow({ tiles, label }: { tiles: readonly TileTypeId[]; label: string }) {
  return <div aria-label={label} className="flex flex-wrap items-center justify-center gap-0.5">{tiles.map((tile, index) => <Tile key={`${tile}-${index}`} typeId={tile} />)}</div>
}

function GroupRow({ groups, label }: { groups: readonly ScoringGuideGroup[]; label: string }) {
  return <div aria-label={label} className="flex flex-wrap justify-center gap-2">{groups.map((group, index) => <div key={`${group.kind}-${index}`} className="rounded-lg bg-stone-100 p-1"><TileRow tiles={group.tiles} label={`${label}, group ${index + 1}`} /></div>)}</div>
}

function PatternCard({ name, fanId, explanation, children }: { name: string; fanId: number; explanation: string; children: ReactNode }) {
  return <section className="rounded-xl border border-stone-200 bg-white p-3 shadow-sm"><div className="flex items-start justify-between gap-3"><h2 className="font-semibold text-emerald-950">{name}</h2><span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-sm font-bold text-emerald-900">{fan(fanId).points} points ✓</span></div><p className="mt-1 text-sm leading-5 text-stone-600">{explanation}</p><div className="mt-3">{children}</div></section>
}

function CompleteExample({ example, label }: { example: ScoringGuideExample; label: string }) {
  return <div><GroupRow groups={example.groups} label={`${label}, four groups`} /><div className="mt-2 flex items-center justify-center gap-2 text-xs font-semibold text-stone-500"><span>Pair</span><TileRow tiles={[example.pair, example.pair]} label={`${label}, pair`} /></div></div>
}

function PageOne() {
  return <div className="space-y-4"><p className="text-base leading-6">In MCR Mahjong, making <strong>four groups and a pair isn’t enough.</strong> Your winning hand must also be worth at least <strong>8 points.</strong></p><div className="grid gap-3 sm:grid-cols-2"><section className="rounded-xl border-2 border-red-200 bg-red-50 p-4"><h2 className="font-semibold text-stone-900">Your hand</h2><p>4 groups + pair <span className="text-emerald-700">✓</span></p><p className="mt-3 font-semibold">MCR score</p><p className="text-2xl font-bold text-red-700">5 points ✕</p><p className="font-semibold text-red-700">You still need 3 more points.</p></section><section className="rounded-xl border-2 border-emerald-300 bg-emerald-50 p-4"><h2 className="font-semibold text-stone-900">Your hand</h2><p>4 groups + pair <span className="text-emerald-700">✓</span></p><p className="mt-3 font-semibold">MCR score</p><p className="text-2xl font-bold text-emerald-800">9 points ✓</p><p className="font-bold text-emerald-800">Mahjong!</p></section></div><p className="rounded-xl bg-sky-50 p-3 text-sky-950">You usually don’t need one pattern worth exactly 8 points. Several compatible scoring patterns can combine to take your hand to 8 or more.</p><p className="text-sm font-semibold text-stone-600">You don’t need to memorise all 81 scoring patterns. Start by recognising a few useful ones.</p></div>
}

function PageTwo() {
  const triple = MCR_SCORING_EXAMPLES.mixedTripleChow
  const straight = MCR_SCORING_EXAMPLES.mixedStraight
  return <div className="space-y-3"><p>These are just a few common examples. In MCR, many different fan combinations can add up to the 8-point minimum.</p><div className="grid gap-3 lg:grid-cols-2"><PatternCard name={fan(41).name} fanId={41} explanation="Make the same Chow in all three suits. This pattern reaches the 8-point minimum on its own."><GroupRow groups={triple.groups.slice(0, 3)} label="Mixed Triple Chow pattern: 2 3 4 in Bamboo, Characters and Dots" /><p className="mt-2 text-center text-sm font-semibold text-emerald-800">The same number sequence repeats in every suit.</p></PatternCard><PatternCard name={fan(39).name} fanId={39} explanation="Make 1–9 using three Chows, with each Chow in a different suit. This pattern reaches the 8-point minimum on its own."><GroupRow groups={straight.groups.slice(0, 3)} label="Mixed Straight pattern: 1 2 3 Bamboo, 4 5 6 Characters, 7 8 9 Dots" /><p className="mt-2 text-center text-sm text-stone-600">The suits can be arranged differently; together the Chows must make 1 through 9.</p></PatternCard></div></div>
}

function PageThree() {
  const allPungs = MCR_SCORING_EXAMPLES.allPungs
  const halfFlush = MCR_SCORING_EXAMPLES.halfFlush
  const shifted = MCR_SCORING_EXAMPLES.mixedShiftedChows
  return <div className="space-y-3"><p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950"><strong>Useful patterns to learn first:</strong> these are worth 6 points. They don’t win by themselves, but you only need another 2 valid points.</p><div className="grid gap-3 sm:grid-cols-2"><PatternCard name={fan(49).name} fanId={49} explanation="Four Pungs or Kongs and a pair, with no Chows."><GroupRow groups={allPungs.groups} label="All Pungs pattern" /></PatternCard><PatternCard name={fan(50).name} fanId={50} explanation="Use tiles from only one numbered suit plus Honour tiles (Winds or Dragons)."><GroupRow groups={halfFlush.groups.slice(0, 2)} label="Half Flush numbered-suit groups" /><div className="mt-2 flex items-center justify-center gap-2 text-xs font-semibold"><span>plus Honours</span><TileRow tiles={['DR', 'DR']} label="Red Dragon honour pair" /></div></PatternCard><PatternCard name={fan(51).name} fanId={51} explanation="Three Chows in different suits whose starting numbers step up by one."><GroupRow groups={shifted.groups.slice(0, 3)} label="Mixed Shifted Chows pattern: 2 3 4, 3 4 5, 4 5 6" /></PatternCard><PatternCard name={fan(52).name} fanId={52} explanation="Your winning hand contains Bamboo, Characters, Dots, a Wind and a Dragon."><TileRow tiles={['B7', 'C2', 'D5', 'WE', 'DR']} label="All five tile types: Bamboo, Characters, Dots, a Wind and a Dragon" /><p className="mt-2 text-center text-xs text-stone-500">These tiles show the five required types, not a complete hand.</p></PatternCard></div></div>
}

function CombinationCard({ title, example, breakdown }: { title: string; example: ScoringGuideExample; breakdown: readonly number[] }) {
  return <section className="rounded-xl border border-emerald-200 bg-white p-3"><h2 className="font-semibold text-emerald-950">{title}</h2><CompleteExample example={example} label={title} /><div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm font-bold">{breakdown.map((fanId, index) => <span key={fanId} className="contents"><span className="rounded bg-stone-100 px-2 py-1">{fan(fanId).name} {fan(fanId).points}</span>{index < breakdown.length - 1 && <span>+</span>}</span>)}<span>=</span><span className="rounded bg-emerald-100 px-2 py-1 text-emerald-900">{example.expectedBasicPoints} points ✓</span></div></section>
}

function PageFour() {
  return <div className="space-y-4"><div className="rounded-xl bg-emerald-950 p-4 text-center text-lg font-bold text-white"><span className="text-amber-300">6-point pattern</span> + 2 more valid points = Mahjong ✓</div><p className="text-sm text-stone-600">Scoring elements do not all combine, so these are complete hands checked by the game’s scorer—not promises that every 2-point pattern works with every plan.</p><div className="grid gap-3 lg:grid-cols-2"><CombinationCard title="All Pungs plus Dragon Pung" example={MCR_SCORING_EXAMPLES.allPungsDragon} breakdown={[49, 59]} /><CombinationCard title="Half Flush plus your Seat Wind" example={MCR_SCORING_EXAMPLES.halfFlushSeatWind} breakdown={[50, 61]} /></div></div>
}

const PLANS = [
  ['Lots of pairs or triples', 'Consider All Pungs'],
  ['Mostly one suit + Winds/Dragons', 'Consider Half Flush'],
  ['Same numbers across suits', 'Look for Mixed Triple Chow'],
  ['1–9 developing across three suits', 'Look for Mixed Straight'],
  ['Chows stepping across three suits', 'Look for Mixed Shifted Chows'],
] as const

function PageFive({ onShowHint, onViewAllPatterns, onOpenCheatSheet }: Pick<McrScoringGuideProps, 'onShowHint' | 'onViewAllPatterns'> & { onOpenCheatSheet: () => void }) {
  return <div className="space-y-4"><ol className="grid gap-3 sm:grid-cols-2"><li className="rounded-xl bg-stone-100 p-3"><strong>1. Read your starting tiles</strong><p className="mt-1 text-sm">Look for pairs, triples, one-suit concentration, repeated Chow numbers, or a developing 1–9.</p></li><li className="rounded-xl bg-stone-100 p-3"><strong>2. Choose a realistic main plan</strong><div className="mt-2 space-y-1 text-sm">{PLANS.map(([signal, plan]) => <p key={signal}><span className="font-semibold">{signal}</span> <span aria-hidden="true">→</span> {plan}</p>)}</div></li><li className="rounded-xl bg-stone-100 p-3"><strong>3. Check whether it reaches 8</strong><p className="mt-1 text-sm">Your main pattern doesn’t always need to be worth 8 by itself. Smaller compatible points may take you over the minimum.</p></li><li className="rounded-xl bg-sky-50 p-3"><strong>4. Use Hint when unsure</strong><p className="mt-1 text-sm">Hint can show you the best route to 8 from your current hand.</p>{onShowHint && <button type="button" onClick={onShowHint} className="mt-3 min-h-11 rounded-lg bg-indigo-700 px-4 font-bold text-white hover:bg-indigo-600">Show me my Hint</button>}</li></ol>{onViewAllPatterns && <div className="text-center"><button type="button" onClick={onViewAllPatterns} className="min-h-11 rounded-lg border border-emerald-700 px-4 font-semibold text-emerald-900 hover:bg-emerald-50">View All Scoring Patterns</button></div>}<section className="rounded-xl border border-emerald-200 bg-emerald-50 p-4"><h2 className="font-serif text-lg font-semibold text-emerald-950">Don’t worry about memorising all 81 fans</h2><p className="mt-1 text-sm leading-5 text-stone-700">One of the tricky parts of MCR is that there are 81 different scoring combinations (fans). You do not need to remember them all. As you play, you will gradually learn the common ones.</p><p className="mt-2 text-sm leading-5 text-stone-700">We’ve created a two-page cheat sheet showing all 81 fans with their point values and simple tile examples.</p><button type="button" onClick={onOpenCheatSheet} className="mt-3 min-h-11 rounded-lg border border-emerald-700 bg-white px-4 font-semibold text-emerald-900 hover:bg-emerald-100">View the 81-Fan Cheat Sheet</button></section></div>
}

const PAGES = [
  { title: 'Getting to 8 Points', render: () => <PageOne /> },
  { title: 'Examples of Patterns That Can Get You to 8', render: () => <PageTwo /> },
  { title: 'Get Close With 6 Points', render: () => <PageThree /> },
  { title: 'Add Smaller Points', render: () => <PageFour /> },
] as const

export function McrScoringGuide({ onBack, onClose, onShowHint, onViewAllPatterns, onFinalPageViewed }: McrScoringGuideProps) {
  const [page, setPage] = useState(0)
  const [cheatSheetOpen, setCheatSheetOpen] = useState(false)
  const finalPageReported = useRef(false)
  const lastPage = PAGES.length
  const title = page === lastPage ? 'What Should I Aim For?' : PAGES[page]!.title
  useEffect(() => { const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !cheatSheetOpen) onClose() }; document.addEventListener('keydown', closeOnEscape); return () => document.removeEventListener('keydown', closeOnEscape) }, [cheatSheetOpen, onClose])
  useEffect(() => {
    if (page !== lastPage || finalPageReported.current) return
    finalPageReported.current = true
    onFinalPageViewed?.()
  }, [lastPage, onFinalPageViewed, page])
  return <><div className="fixed inset-0 z-[90] grid place-items-center bg-black/60 p-2 sm:p-4"><div role="dialog" aria-modal="true" aria-hidden={cheatSheetOpen || undefined} aria-label="MCR Scoring Basics" className="flex max-h-[calc(100svh-1rem)] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-neutral-600 bg-[#fbfaf5] text-stone-900 shadow-2xl sm:max-h-[calc(100svh-2rem)]"><header className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-200 bg-white px-3 py-2 sm:px-5"><button type="button" onClick={onBack} className="min-h-11 rounded-lg border border-stone-300 px-3 font-semibold hover:bg-stone-100">‹ Back</button><span className="min-w-0 text-center text-sm font-bold text-emerald-900 sm:text-base">MCR Scoring Basics</span><button type="button" onClick={onClose} className="min-h-11 rounded-lg border border-stone-300 px-3 font-semibold hover:bg-stone-100">Close</button></header><main className="min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-6"><p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">Page {page + 1} of 5</p><h1 className="mt-1 font-serif text-2xl font-semibold text-emerald-950 sm:text-3xl">{title}</h1><div className="mt-4">{page === lastPage ? <PageFive onShowHint={onShowHint} onViewAllPatterns={onViewAllPatterns} onOpenCheatSheet={() => setCheatSheetOpen(true)} /> : PAGES[page]!.render()}</div></main><footer className="flex shrink-0 items-center justify-between gap-3 border-t border-stone-200 bg-white px-3 py-2 sm:px-5"><span className="text-sm font-semibold text-stone-500">{page + 1} of 5</span><div className="flex gap-2"><button type="button" disabled={page === 0} onClick={() => setPage((current) => current - 1)} className="min-h-11 rounded-lg border border-emerald-800 px-4 font-semibold text-emerald-900 disabled:opacity-40">Previous</button><button type="button" disabled={page === lastPage} onClick={() => setPage((current) => current + 1)} className="min-h-11 rounded-lg bg-emerald-900 px-5 font-bold text-white disabled:opacity-40">Next</button></div></footer></div></div>{cheatSheetOpen && <FanCheatSheet onClose={() => setCheatSheetOpen(false)} />}</>
}

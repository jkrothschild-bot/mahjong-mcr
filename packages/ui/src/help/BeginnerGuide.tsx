import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { TileTypeId } from '@mahjong-mcr/engine'
import { TileFaceContent } from '../tiles/TileFaceContent.js'

export interface BeginnerGuideProps { initialStep?: number; startAtLearningPath?: boolean; practiceCompleted?: boolean; scoringCompleted?: boolean; finishLabel: string; onFinish: () => void; onClose: () => void; onStartPractice?: () => void; onLearnScoring?: () => void; onStartMcr?: () => void }
const COMPLETE_GROUPS: readonly (readonly TileTypeId[])[] = [['B3', 'B4', 'B5'], ['C2', 'C2', 'C2'], ['D6', 'D7', 'D8'], ['WE', 'WE', 'WE'], ['DR', 'DR']]

function Tiles({ tiles, label }: { tiles: readonly TileTypeId[]; label: string }) {
  return <div aria-label={label} className="flex flex-wrap justify-center gap-1">{tiles.map((tile, index) => <div key={`${tile}-${index}`} className="relative h-16 w-11 shrink-0 overflow-hidden rounded-md border border-stone-400 bg-stone-50 shadow sm:h-20 sm:w-14"><TileFaceContent typeId={tile} /></div>)}</div>
}
function CompleteHand() { return <div className="flex flex-wrap justify-center gap-2">{COMPLETE_GROUPS.map((group, index) => <div key={index} className="rounded-lg border-2 border-emerald-300 bg-emerald-50 p-1"><Tiles tiles={group} label={`Completed hand group ${index + 1}`} /></div>)}</div> }
function ClaimRow({ source, chow }: { source: string; chow: boolean }) {
  return <div className="grid grid-cols-[minmax(8rem,1fr)_repeat(4,minmax(3.25rem,auto))] items-center gap-1 rounded-lg bg-stone-50 p-2 text-center text-xs sm:gap-3 sm:text-sm"><strong className="text-left">{source}</strong><span>Chow<br/><b className={chow ? 'text-emerald-700' : 'text-red-700'}>{chow ? '✓' : '✕'}</b></span>{['Pung', 'Kong', 'Mahjong'].map((claim) => <span key={claim}>{claim}<br/><b className="text-emerald-700">✓</b></span>)}</div>
}

interface Lesson { section: 'Learn the Hand' | 'Learn the Table'; title: string; content: ReactNode }
const LESSONS: readonly Lesson[] = [
  { section: 'Learn the Hand', title: 'The Goal of Mahjong', content: <><p>Most winning Mahjong hands contain <strong>4 groups and 1 pair.</strong></p><CompleteHand /><p>A complete hand must also meet MCR’s scoring requirement.</p></> },
  {
    section: 'Learn the Hand', title: 'Meet the Tiles', content: <>
      <p>Mahjong tiles come in three numbered suits, plus Honour tiles.</p>
      <div className="grid gap-3 md:grid-cols-3">
        {([
          ['Characters', ['C1', 'C5', 'C9']],
          ['Bamboo', ['B1', 'B5', 'B9']],
          ['Dots', ['D1', 'D5', 'D9']],
        ] as const).map(([name, tiles]) => <div key={name} className="rounded-xl bg-stone-100 p-3 text-center">
          <h3 className="mb-2 font-semibold">{name}</h3>
          <Tiles tiles={tiles} label={`${name} tiles`} />
          <p className="mt-2 text-sm">Numbered from 1 to 9</p>
        </div>)}
        <div className="rounded-xl bg-stone-100 p-3 text-center md:col-span-3">
          <h3 className="mb-2 font-semibold">Honour Tiles</h3>
          <div className="grid gap-3 md:grid-cols-2"><div>
          <h4 className="text-sm font-semibold">Winds</h4>
          <Tiles tiles={['WE', 'WS', 'WW', 'WN']} label="Winds: East, South, West, North" />
          <p className="mt-1 text-sm">East, South, West, North</p>
          </div><div><h4 className="text-sm font-semibold">Dragons</h4>
          <Tiles tiles={['DR', 'DG', 'DW']} label="Dragons: Red, Green, White" />
          <p className="mt-1 text-sm">Red, Green, White</p>
          </div></div>
        </div>
      </div>
      <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-950"><strong>Remember:</strong> Characters, Bamboo and Dots are numbered suits. Winds and Dragons are Honour tiles.</p>
    </>,
  },
  {
    section: 'Learn the Hand', title: 'Build Sets and a Pair', content: <>
      <p>During the game, you combine tiles into sets. A normal winning hand is made from four sets and one pair.</p>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl bg-stone-100 p-3">
          <h3 className="mb-2 font-semibold">Chow — a sequence</h3>
          <Tiles tiles={['B3', 'B4', 'B5']} label="Chow: 3 4 5 Bamboo" />
          <p className="mt-2 text-sm leading-5">Three consecutive numbered tiles from the same suit.</p>
          <p className="mt-1 text-sm leading-5">Chows cannot use Winds or Dragons.</p>
        </div>
        <div className="rounded-xl bg-stone-100 p-3">
          <h3 className="mb-2 font-semibold">Pung — three of a kind</h3>
          <Tiles tiles={['D6', 'D6', 'D6']} label="Pung of 6 Dots" />
          <p className="mt-2 text-sm leading-5">Three identical tiles.</p>
        </div>
        <div className="rounded-xl bg-stone-100 p-3">
          <h3 className="mb-2 font-semibold">Kong — four of a kind</h3>
          <Tiles tiles={['C8', 'C8', 'C8', 'C8']} label="Kong of 8 Characters" />
          <p className="mt-2 text-sm leading-5">Four identical tiles. A Kong still counts as one set.</p>
        </div>
        <div className="rounded-xl bg-stone-100 p-3">
          <h3 className="mb-2 font-semibold">Pair — two of a kind</h3>
          <Tiles tiles={['DR', 'DR']} label="Pair of Red Dragons" />
          <p className="mt-2 text-sm leading-5">Two identical tiles. A normal winning hand needs one pair.</p>
        </div>
      </div>
      <div className="rounded-xl bg-emerald-950 p-4 text-center font-semibold text-white">
        <p>Winning hand = <span className="inline-block text-amber-300">Set + Set + Set + Set + Pair</span></p>
      </div>
    </>,
  },
  { section: 'Learn the Hand', title: 'A Legal MCR Hand', content: <><CompleteHand /><div className="rounded-2xl bg-emerald-950 p-5 text-white"><p className="text-xl font-semibold">A complete-looking hand is not always enough. In MCR, your hand normally needs at least <span className="text-amber-300">8 points</span> to win.</p></div><p>You do not need to memorise the scoring patterns. Learning Mode will identify opportunities and guide you towards a legal winning hand.</p></> },
  { section: 'Learn the Table', title: 'Your Turn and Claims', content: <><div className="flex flex-wrap items-center justify-center gap-3 text-center"><div className="rounded-xl bg-emerald-50 p-5 font-semibold">Draw one tile</div><span aria-hidden="true" className="text-2xl">→</span><div className="rounded-xl bg-amber-50 p-5 font-semibold">Choose one tile to discard</div></div><p className="rounded-xl bg-emerald-50 p-3">On your turn, you always draw one tile from the wall, then choose and discard one tile from your hand.</p><div className="rounded-xl border border-amber-300 bg-amber-50 p-3"><h3 className="font-semibold">Who goes first?</h3><p>The player sitting East (Dealer) goes first.</p></div><div><h3 className="font-semibold">How turns go</h3><p>Play then continues to the next player in turn order:</p><div className="mt-2 flex flex-wrap items-center justify-center gap-2 font-bold text-emerald-900"><span>East</span><span>→</span><span>South</span><span>→</span><span>West</span><span>→</span><span>North</span><span>→</span><span>back to East</span></div></div><p>Sometimes you can claim another player’s discard to make a <strong>Chow, Pung, Kong, or Mahjong</strong> instead of waiting to draw the tile.</p></> },
  { section: 'Learn the Table', title: 'Who Can You Claim From?', content: <><div className="mx-auto grid max-w-sm grid-cols-3 gap-2 text-center text-sm"><div/><div className="rounded-lg bg-stone-100 p-2">Player across</div><div/><div className="rounded-lg bg-amber-100 p-2 font-semibold">Previous player</div><div className="rounded-full bg-emerald-900 p-4 font-bold text-white">You</div><div className="rounded-lg bg-stone-100 p-2">Next player</div></div><div className="space-y-2 overflow-x-auto"><ClaimRow source="Previous player’s discard" chow /><ClaimRow source="Any other player’s discard" chow={false} /></div><p className="rounded-lg border-l-4 border-amber-400 bg-amber-50 p-3"><strong>Remember:</strong> Chow = previous player only. Pung, Kong, or Mahjong = any player, when the claim is otherwise legal.</p></> },
  { section: 'Learn the Table', title: 'After You Claim', content: <><div className="grid gap-4 sm:grid-cols-2"><div className="rounded-xl border border-stone-200 p-4"><h3 className="font-semibold text-emerald-900">Chow or Pung</h3><p>The group becomes exposed on the table. You then discard a tile—you do not take the normal wall draw first.</p></div><div className="rounded-xl border border-stone-200 p-4"><h3 className="font-semibold text-emerald-900">Honour tiles</h3><Tiles tiles={['WE', 'WE', 'WE']} label="Pung of East Winds" /><p>Winds and Dragons can form Pungs and Kongs, but they cannot form Chows.</p></div></div></> },
  { section: 'Learn the Table', title: 'Kongs and Flowers', content: <><div className="grid gap-4 sm:grid-cols-2"><div className="rounded-xl bg-emerald-50 p-4"><h3 className="font-semibold">Kong replacement</h3><Tiles tiles={['C8', 'C8', 'C8', 'C8']} label="Kong of 8 Characters" /><p>When you declare a Kong, you receive a replacement tile before continuing your turn.</p></div><div className="rounded-xl bg-amber-50 p-4"><h3 className="font-semibold">Flowers</h3><Tiles tiles={['F1', 'S1']} label="Flower and Season tiles" /><p>Flowers are exposed rather than kept in your hand. They give you points but do not form part of your winning hand. When you receive a Flower, draw a replacement tile.</p></div></div></> },
  { section: 'Learn the Table', title: 'Winning and Claim Priority', content: <><p>You can complete Mahjong by <strong>drawing the winning tile yourself</strong> or by <strong>claiming another player’s discard</strong> when allowed.</p><div className="grid gap-4 sm:grid-cols-2"><div className="rounded-xl bg-emerald-50 p-4"><h3 className="font-semibold">Claim priority</h3><p>If several players want the same discard, the claim with higher priority wins.</p><ul className="mt-2 list-disc pl-5"><li><strong>Mahjong</strong> has priority over meld claims (Chow, Pung or Kong).</li><li><strong>Pung or Kong</strong> takes priority over Chow.</li></ul></div><div className="rounded-xl border border-sky-200 bg-sky-50 p-4"><h3 className="font-semibold">What are meld claims?</h3><p>Meld claims are how you make groups from your hand using a tile discarded by another player: <strong>Chow, Pung or Kong.</strong></p></div></div><div className="rounded-2xl bg-emerald-950 p-5 text-white"><p>A complete-looking hand normally still needs at least <strong className="text-amber-300">8 points</strong>. Learning Mode will help with scoring opportunities as you play.</p></div></> },
]
function FinalActions({ finishLabel, onFinish, onStartPractice, onLearnScoring, onStartMcr, practiceCompleted, scoringCompleted }: Pick<BeginnerGuideProps, 'finishLabel' | 'onFinish' | 'onStartPractice' | 'onLearnScoring' | 'onStartMcr' | 'practiceCompleted' | 'scoringCompleted'>) {
  const recommendScoring = practiceCompleted && !scoringCompleted
  if (onStartPractice && onLearnScoring && onStartMcr) return <div className="grid w-full gap-3 md:grid-cols-3">
    <section className={`flex flex-col rounded-xl border-2 p-4 text-left ${practiceCompleted ? 'border-emerald-300 bg-emerald-50' : 'border-amber-300 bg-amber-50'}`}>
      {practiceCompleted && <p className="text-sm font-bold text-emerald-800">✓ Completed</p>}
      <h2 className="font-serif text-xl font-semibold text-emerald-950">Practice Mahjong</h2>
      <p className="mt-2 mb-4 text-sm leading-6 text-stone-600">Get comfortable making four groups and a pair without worrying about the 8-point minimum.</p>
      <button type="button" onClick={onStartPractice} className={`mt-auto min-h-12 rounded-xl px-5 font-bold text-emerald-950 ${practiceCompleted ? 'border border-emerald-700 hover:bg-emerald-100' : 'bg-amber-400 hover:bg-amber-300'}`}>{practiceCompleted ? 'Practice Again' : 'Start Practice'}</button>
    </section>
    <section className={`flex flex-col rounded-xl border-2 p-4 text-left ${recommendScoring ? 'border-amber-400 bg-amber-50' : 'border-sky-300 bg-sky-50'}`}>
      {recommendScoring && <p className="mb-2 text-sm font-bold text-amber-900">Recommended next step</p>}
      {scoringCompleted && <p className="text-sm font-bold text-emerald-800">✓ Completed</p>}
      <h2 className="font-serif text-xl font-semibold text-emerald-950">Learn MCR Scoring</h2>
      <p className="mt-2 mb-4 text-sm leading-6 text-stone-600">Learn a few common scoring patterns and practical ways to reach the 8-point minimum.</p>
      <button type="button" onClick={onLearnScoring} className={`mt-auto min-h-12 rounded-xl px-5 font-bold ${recommendScoring ? 'bg-amber-400 text-emerald-950 hover:bg-amber-300' : 'bg-sky-800 text-white hover:bg-sky-700'}`}>Learn Scoring</button>
    </section>
    <section className="flex flex-col rounded-xl border border-emerald-700 bg-emerald-50 p-4 text-left">
      <h2 className="font-serif text-xl font-semibold text-emerald-950">Play MCR</h2>
      <p className="mt-2 mb-4 text-sm leading-6 text-stone-600">Jump into the full game with the 8-point minimum and Learning Mode assistance.</p>
      <button type="button" onClick={onStartMcr} className="mt-auto min-h-12 rounded-xl bg-emerald-900 px-5 font-bold text-white hover:bg-emerald-800">Start Full MCR</button>
    </section>
  </div>
  return <div className="flex max-w-md flex-col items-stretch gap-2 text-center"><button type="button" onClick={onFinish} className="min-h-12 rounded-xl bg-amber-400 px-7 font-bold text-emerald-950 hover:bg-amber-300"><span aria-hidden="true">▶ </span>{finishLabel}{finishLabel.startsWith('Start Playing') && <span className="block text-xs font-semibold">Learn by playing with guidance</span>}</button>{finishLabel.startsWith('Start Playing') && <p className="text-sm leading-5 text-stone-600">You’ll be taken to a Learning Mode game where you play and get guidance as you go.</p>}</div>
}

export function BeginnerGuide({ initialStep = 0, startAtLearningPath = false, practiceCompleted = false, scoringCompleted = false, finishLabel, onFinish, onClose, onStartPractice, onLearnScoring, onStartMcr }: BeginnerGuideProps) {
  const [step, setStep] = useState(startAtLearningPath ? LESSONS.length : Math.max(0, Math.min(initialStep, LESSONS.length)))
  const scrollContainer = useRef<HTMLDivElement>(null)
  useEffect(() => { if (scrollContainer.current) scrollContainer.current.scrollTop = 0 }, [step])
  const final = step === LESSONS.length
  const lesson = LESSONS[Math.min(step, LESSONS.length - 1)]!
  useEffect(() => { const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }; document.addEventListener('keydown', closeOnEscape); return () => document.removeEventListener('keydown', closeOnEscape) }, [onClose])
  return <div ref={scrollContainer} className="fixed inset-0 z-[90] overflow-y-auto bg-[#fbfaf5] text-stone-900" role="dialog" aria-modal="true" aria-label="Beginner Mahjong Guide"><main className="mx-auto flex min-h-full w-full max-w-5xl flex-col px-5 py-6 sm:px-8 sm:py-10"><div className="flex items-center justify-between gap-3"><span className="text-sm font-bold uppercase tracking-[0.18em] text-emerald-800">Learn MCR Mahjong</span><button type="button" onClick={onClose} className="min-h-11 rounded-lg border border-stone-300 px-4 font-semibold hover:bg-stone-100">Close</button></div><div className="mx-auto my-auto w-full rounded-2xl border border-stone-200 bg-white p-5 shadow-xl shadow-emerald-950/5 sm:p-8"><p className="text-sm font-semibold text-emerald-700">{final ? 'Learning Path' : lesson.section}</p><p className="mt-1 text-xs font-semibold text-stone-500">{final ? 'Choose your next step' : `Step ${step + 1} of ${LESSONS.length}`}</p><h1 className="mt-2 font-serif text-3xl font-semibold text-emerald-950 sm:text-4xl">{final ? 'You’re ready for the next step!' : lesson.title}</h1><div className="mt-6 space-y-5 text-base leading-7 text-stone-700">{final ? <><p>You know the basics. Practise making a Mahjong hand, learn how MCR scoring works, or jump straight into a full game.</p><div className="rounded-xl bg-emerald-50 p-4 text-emerald-950"><p><strong>Practice:</strong> Make four groups and a pair — there is no 8-point minimum.</p><p className="mt-1"><strong>Full MCR:</strong> Your winning hand must also be worth at least 8 points.</p></div></> : lesson.content}</div><div className={`mt-8 flex gap-3 border-t border-stone-100 bg-white pt-4 ${final ? 'flex-col items-start' : 'sticky bottom-0 flex-wrap items-start justify-between'}`}>{final ? <><FinalActions practiceCompleted={practiceCompleted} scoringCompleted={scoringCompleted} finishLabel={finishLabel} onFinish={onFinish} onStartPractice={onStartPractice} onLearnScoring={onLearnScoring} onStartMcr={onStartMcr} /><button type="button" onClick={() => setStep((current) => current - 1)} className="min-h-12 rounded-xl border border-emerald-800 px-6 font-bold text-emerald-900">Review Previous Step</button></> : <><button type="button" disabled={step === 0} onClick={() => setStep((current) => current - 1)} className="min-h-12 rounded-xl border border-emerald-800 px-6 font-bold text-emerald-900 disabled:invisible">Back</button><button type="button" onClick={() => setStep((current) => current + 1)} className="min-h-12 rounded-xl bg-emerald-900 px-7 font-bold text-white hover:bg-emerald-800">{LESSONS[step + 1] && LESSONS[step + 1]!.section !== lesson.section ? `Next: ${LESSONS[step + 1]!.section}` : 'Next'}</button></>}</div></div></main></div>
}

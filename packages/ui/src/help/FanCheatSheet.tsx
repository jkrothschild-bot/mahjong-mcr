import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ALL_FANS, type TileTypeId } from '@mahjong-mcr/engine'
import { TileFaceContent } from '../tiles/TileFaceContent.js'
import { CHEAT_SHEET_PAGE_COLUMNS, CHEAT_SHEET_PRINT_PAGE_POINT_GROUPS, FAN_CHEAT_SHEET_EXAMPLES } from './fanCheatSheetExamples.js'

export interface FanCheatSheetProps {
  onClose: () => void
}

const ALL_REGISTERED_FANS = ALL_FANS

function MiniTile({ typeId }: { typeId: TileTypeId }) {
  return <span className="cheat-sheet-mini-tile relative block h-8 w-6 shrink-0 overflow-hidden rounded-[3px] border border-stone-400 bg-stone-50"><TileFaceContent typeId={typeId} /></span>
}

function FanRow({ fanId, includeTestId = true }: { fanId: number; includeTestId?: boolean }) {
  const fan = ALL_REGISTERED_FANS[fanId - 1]!
  return (
    <li data-testid={includeTestId ? `cheat-sheet-fan-${fan.id}` : undefined} data-print-fan-id={includeTestId ? undefined : fan.id} className="cheat-sheet-fan-row grid min-w-0 gap-2 rounded-md border border-emerald-950/10 bg-white/80 px-3 py-2.5 shadow-sm">
      <span className="cheat-sheet-fan-copy min-w-0">
        <span className="cheat-sheet-fan-body flex flex-col">
          <span role="img" className="cheat-sheet-fan-example order-last mt-2 flex flex-wrap items-center gap-0.5" aria-label={`Representative tile pattern for ${fan.name}`}>
            <span aria-hidden="true" className="flex flex-wrap gap-0.5">
              {FAN_CHEAT_SHEET_EXAMPLES[fan.id]!.map((typeId, index) => <MiniTile key={`${typeId}-${index}`} typeId={typeId} />)}
            </span>
          </span>
          <span className="cheat-sheet-fan-heading order-first flex items-start justify-between gap-2"><span className="cheat-sheet-fan-name text-sm font-bold leading-snug text-stone-900">{fan.name}</span><span className="cheat-sheet-fan-points shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-extrabold text-emerald-950">{fan.points} pt{fan.points === 1 ? '' : 's'}</span></span>
          <span className="cheat-sheet-fan-description mt-1 block text-xs leading-relaxed text-stone-600">{fan.ruleText}</span>
        </span>
      </span>
    </li>
  )
}

function PointGroup({ points, includeTestId = true, printPageNumber }: { points: number; includeTestId?: boolean; printPageNumber?: number }) {
  const fans = ALL_REGISTERED_FANS.filter((fan) => fan.points === points)
  const headingId = includeTestId ? `cheat-sheet-${points}-points` : `cheat-sheet-print-${points}-points-page-${printPageNumber}`
  return (
    <section data-testid={includeTestId ? `cheat-sheet-group-${points}` : undefined} data-print-points={includeTestId ? undefined : points} aria-labelledby={headingId} className="cheat-sheet-point-group break-inside-avoid">
      <h3 id={headingId} className="mb-1.5 border-b border-emerald-800/30 text-sm font-extrabold uppercase tracking-wide text-emerald-950">{points} point{points === 1 ? '' : 's'}</h3>
      <ul className="cheat-sheet-fan-grid grid grid-cols-1 gap-2">
        {fans.map((fan) => <FanRow key={fan.id} fanId={fan.id} includeTestId={includeTestId} />)}
      </ul>
    </section>
  )
}

function ScreenSheetPage({ pageNumber, visible }: { pageNumber: 1 | 2; visible: boolean }) {
  const columns = CHEAT_SHEET_PAGE_COLUMNS[pageNumber - 1]!
  return (
    <article id={`fan-cheat-sheet-page-${pageNumber}`} role="tabpanel" aria-labelledby={`fan-cheat-sheet-tab-${pageNumber}`} aria-hidden={!visible} style={visible ? undefined : { display: 'none' }} data-testid="cheat-sheet-page" data-page={pageNumber} className="cheat-sheet-page rounded-lg bg-[#fbf7e9] p-4 text-stone-900 shadow-lg ring-1 ring-emerald-950/15 sm:p-6">
      <header className="flex items-start justify-between gap-4 border-b-2 border-emerald-900 pb-2">
        <div><h2 className="font-serif text-xl font-bold text-emerald-950 sm:text-2xl">MCR 81-Fan Cheat Sheet</h2><p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-800">Mahjong Competition Rules</p></div>
        <p className="shrink-0 text-xs font-bold text-stone-600">Page {pageNumber} of 2</p>
      </header>
      {pageNumber === 1 ? (
        <div className="cheat-sheet-message my-2 rounded-md bg-emerald-950 px-3 py-2 text-xs leading-5 text-white"><p>The tricky part of MCR is that there are 81 scoring combinations (fans). You only need 8 points to win, and many winning hands combine several smaller fans.</p><p className="font-bold text-amber-200">Flowers score 1 point each but do not count toward the 8-point minimum.</p></div>
      ) : (
        <p className="cheat-sheet-message my-2 rounded-md bg-amber-100 px-3 py-2 text-xs font-semibold leading-5 text-amber-950">Tip: learn the common 1, 2, 6 and 8 point fans first. You will naturally learn the rarer hands as you play.</p>
      )}
      <div className="cheat-sheet-groups grid gap-4 lg:grid-cols-3 lg:items-start">
        {columns.map((pointGroups, columnIndex) => <div key={columnIndex} className="cheat-sheet-column grid gap-4">{pointGroups.map((points) => <PointGroup key={points} points={points} />)}</div>)}
      </div>
      <footer className="mt-2 border-t border-emerald-900/20 pt-1 text-[10px] text-stone-500">Examples show the tiles relevant to each fan; some are pattern fragments, not complete hands. Use the Fan Encyclopedia for exclusions.</footer>
    </article>
  )
}

function PrintSheetPage({ pageNumber }: { pageNumber: 1 | 2 | 3 }) {
  const pointGroups = CHEAT_SHEET_PRINT_PAGE_POINT_GROUPS[pageNumber - 1]!
  return (
    <article data-testid="cheat-sheet-print-page" data-page={pageNumber} className="cheat-sheet-print-page bg-[#fbf7e9] text-stone-900">
      <header className="cheat-sheet-print-header">
        <div><h2>MCR 81-Fan Cheat Sheet</h2><p>Mahjong Competition Rules</p></div>
        <p className="cheat-sheet-print-page-number">Page {pageNumber} of 3</p>
      </header>
      {pageNumber === 1 && (
        <div className="cheat-sheet-print-intro">
          <p>The tricky part of MCR is that there are 81 scoring combinations (fans). You only need 8 points to win, and many winning hands combine several smaller fans.</p>
          <p><strong>Flowers score 1 point each but do not count toward the 8-point minimum.</strong></p>
        </div>
      )}
      <div className="cheat-sheet-print-groups">
        {pointGroups.map((points) => <PointGroup key={points} points={points} includeTestId={false} printPageNumber={pageNumber} />)}
      </div>
      <footer>Examples highlight the tiles relevant to each fan; some are pattern fragments rather than complete hands. See the Fan Encyclopedia for full details and exclusions.</footer>
    </article>
  )
}

export function FanCheatSheet({ onClose }: FanCheatSheetProps) {
  const [page, setPage] = useState<1 | 2>(1)
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const returnFocusTo = document.activeElement instanceof HTMLElement ? document.activeElement : null
    closeButtonRef.current?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const focusable = [...(dialogRef.current?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])') ?? [])].filter((element) => !element.hasAttribute('disabled'))
      if (focusable.length === 0) return
      const first = focusable[0]!
      const last = focusable[focusable.length - 1]!
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => { document.removeEventListener('keydown', handleKeyDown); returnFocusTo?.focus() }
  }, [onClose])

  return (
    <>
    <div className="cheat-sheet-modal-root fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-2 sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="fan-cheat-sheet-title" className="cheat-sheet-dialog-shell flex max-h-[calc(100svh-1rem)] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-emerald-950/40 bg-[#eee8d5] shadow-2xl sm:max-h-[calc(100svh-2rem)]">
        <header className="cheat-sheet-screen-controls flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-emerald-950/20 bg-[#fbf7e9] px-3 py-2 text-stone-900 sm:px-5">
          <div><h1 id="fan-cheat-sheet-title" className="font-serif text-lg font-bold text-emerald-950">MCR 81-Fan Cheat Sheet</h1><p className="text-xs text-stone-600">Quick visual overview — the Fan Encyclopedia has the full details.</p></div>
          <div role="tablist" aria-label="Cheat sheet pages" className="order-3 flex w-full justify-center rounded-lg bg-emerald-950/10 p-1 sm:order-none sm:w-auto">
            {([1, 2] as const).map((pageNumber) => <button id={`fan-cheat-sheet-tab-${pageNumber}`} key={pageNumber} type="button" role="tab" aria-selected={page === pageNumber} aria-controls={`fan-cheat-sheet-page-${pageNumber}`} onClick={() => setPage(pageNumber)} className={`min-h-10 rounded-md px-4 text-sm font-bold ${page === pageNumber ? 'bg-emerald-950 text-white shadow-sm' : 'text-emerald-950 hover:bg-white/70'}`}>Page {pageNumber}</button>)}
          </div>
          <div className="flex shrink-0 gap-2"><button type="button" onClick={() => window.print()} className="min-h-11 rounded-lg border border-emerald-800 px-3 text-sm font-semibold text-emerald-900 hover:bg-emerald-50">Print / Save as PDF</button><button ref={closeButtonRef} type="button" aria-label="Close 81-Fan Cheat Sheet" onClick={onClose} className="min-h-11 rounded-lg bg-emerald-950 px-4 text-sm font-bold text-white hover:bg-emerald-900">Close</button></div>
        </header>
        <p aria-live="polite" className="sr-only">Showing page {page} of 2</p>
        <main className="cheat-sheet-pages min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          <div className="cheat-sheet-screen-pages">
            <ScreenSheetPage pageNumber={1} visible={page === 1} />
            <ScreenSheetPage pageNumber={2} visible={page === 2} />
          </div>
        </main>
      </div>
    </div>
    {createPortal(
      <div aria-hidden="true" className="cheat-sheet-print-root hidden">
        <PrintSheetPage pageNumber={1} />
        <PrintSheetPage pageNumber={2} />
        <PrintSheetPage pageNumber={3} />
      </div>,
      document.body,
    )}
    </>
  )
}

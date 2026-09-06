export interface GameHelpMenuProps {
  open: boolean
  onClose: () => void
  onHowToPlay: () => void
  onControls: () => void
  onScoringBasics: () => void
  showScoringBasics: boolean
}

export function GameHelpMenu({ open, onClose, onHowToPlay, onControls, onScoringBasics, showScoringBasics }: GameHelpMenuProps) {
  if (!open) return null
  const option = 'min-h-12 rounded-lg border border-neutral-600 bg-neutral-800 px-4 text-left font-semibold hover:bg-neutral-700'
  return <div className="fixed inset-0 z-[70] grid place-items-center bg-black/45 p-4" onPointerDown={onClose}>
    <div role="dialog" aria-label="Help" className="w-full max-w-sm rounded-xl border border-neutral-600 bg-neutral-950 p-5 text-neutral-100 shadow-2xl" onPointerDown={(event) => event.stopPropagation()}>
      <div className="flex items-center justify-between"><h2 className="text-xl font-semibold">Help</h2><button type="button" onClick={onClose} className="min-h-11 rounded-md border border-neutral-600 px-3">Close</button></div>
      <div className="mt-4 grid gap-3"><button type="button" className={option} onClick={onControls}>Controls &amp; Navigation</button><button type="button" className={option} onClick={onHowToPlay}>How to Play</button>{showScoringBasics && <button type="button" className={option} onClick={onScoringBasics}>MCR Scoring Basics</button>}</div>
    </div>
  </div>
}

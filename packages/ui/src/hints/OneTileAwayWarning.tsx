import type { Wind } from '@mahjong-mcr/engine'

const WIND_ORDER: readonly Wind[] = ['east', 'south', 'west', 'north']
const WIND_NAME: Record<Wind, string> = { east: 'East', south: 'South', west: 'West', north: 'North' }

// SPEC.md §6. A fact about sets everyone can see, not a rating: it never calls
// a tile safe or dangerous. The bold label, not the colour, carries the meaning.
export function OneTileAwayWarning({ winds }: { winds: readonly Wind[] }) {
  if (winds.length === 0) return null
  const names = WIND_ORDER.filter(wind => winds.includes(wind)).map(wind => WIND_NAME[wind])
  const text = names.length === 1
    ? `the ${names[0]} player has four sets on the table and needs only a pair. Any discard could complete their hand, if it scores 8 points.`
    : `the ${names.slice(0, -1).join(', ')} and ${names.at(-1)} players each have four sets on the table and need only a pair. Any discard could complete a hand, if it scores 8 points.`
  return (
    <p data-testid="one-tile-away" className="mb-3 rounded-md border border-amber-500 bg-amber-950/40 p-2 text-sm text-amber-100">
      <strong>One tile away:</strong> {text}
    </p>
  )
}

import { typeIdOfInstance, type TileTypeId } from '@mahjong-mcr/engine'
import { tileDisplayName } from '../board/tileNames.js'
import { TileFaceContent } from '../tiles/TileFaceContent.js'
import { tileFaceCompactClassName } from '../tiles/tileStyles.js'
import type { ScoredExample, ScoredScenario } from './strategicPresentation.js'

export function CoachTile({ type, missing = false, small = false, unseen }: {
  type: TileTypeId; missing?: boolean; small?: boolean; unseen?: number
}) {
  const name = tileDisplayName(type) + (missing ? ' — missing' : '')
  const availability = unseen === undefined ? undefined : `${unseen} unseen cop${unseen === 1 ? 'y' : 'ies'}`
  return <div className={missing ? 'rounded ring-2 ring-amber-300 ring-offset-1 ring-offset-neutral-900' : ''}>
    <div className={tileFaceCompactClassName({ extra: small ? '!h-12 !w-10' : '' })}
      role="img" aria-label={name} aria-description={availability} title={availability ? `${name} · ${availability}` : name} data-tile={type} data-missing={missing}>
      <TileFaceContent typeId={type} />
    </div>
  </div>
}

export function TileStrip({ tiles, label, small }: { tiles: readonly { type: TileTypeId; count: number }[]; label: string; small?: boolean }) {
  return <div aria-label={label} className="flex flex-wrap gap-1">
    {tiles.flatMap(tile => Array.from({ length: tile.count }, (_, copy) => <CoachTile key={`${tile.type}-${copy}`} type={tile.type} small={small} />))}
  </div>
}

export function AvailableTiles({ tiles, label }: {
  tiles: readonly { type: TileTypeId; count: number; unseen: number }[]
  label: string
}) {
  return <div aria-label={label} className="flex flex-wrap gap-2">
    {tiles.map(tile => <div key={tile.type} className="flex flex-col items-center gap-1">
      <div className="flex gap-1">
        {Array.from({ length: tile.count }, (_, copy) => <CoachTile key={copy} type={tile.type} small unseen={tile.unseen} />)}
      </div>
      <span className="text-xs text-neutral-300">{tile.unseen} unseen</span>
    </div>)}
  </div>
}

type Group = { label: string; tiles: TileTypeId[]; declared?: boolean }

// Only the concealed portion is in the scorer's decomposition. Consume its
// copies once, then lay out the remainder of a knitted hand by suit.
export function targetGroups(example: ScoredExample, scenario: ScoredScenario) {
  const groups: Group[] = (example.calls ?? []).map(call => ({
    label: `${call.exposure === 'exposed' ? 'Exposed' : 'Concealed'} ${call.kind}`,
    tiles: call.tiles.map(typeIdOfInstance), declared: true,
  }))
  const remaining = new Map((example.targetCounts ?? []).map(tile => [tile.type, tile.count]))
  const take = (label: string, tiles: TileTypeId[]) => {
    groups.push({ label, tiles })
    for (const type of tiles) remaining.set(type, (remaining.get(type) ?? 0) - 1)
  }
  const shape = scenario.winningShape
  if (shape?.decomposition) {
    for (const set of shape.decomposition.sets) take(set.type === 'chow' ? 'Chow' : 'Pung', [...set.tiles])
    take('Pair', [shape.decomposition.pair, shape.decomposition.pair])
  }
  const rest = [...remaining].flatMap(([type, count]) => Array<TileTypeId>(Math.max(0, count)).fill(type))
  if (shape?.specialShape === 'sevenPairs') {
    for (let i = 0; i < rest.length; i += 2) take('Pair', rest.slice(i, i + 2))
  } else if (shape?.specialShape === 'thirteenOrphans') {
    const pair = rest.find(type => remaining.get(type) === 2)
    if (pair) take('Pair', [pair, pair])
    take('Orphans', rest.filter(type => type !== pair))
  } else if (shape?.specialShape === 'knittedStraight' || shape?.specialShape === 'honorsAndKnittedTiles') {
    for (const suit of ['C', 'D', 'B']) {
      const run = rest.filter(type => type.startsWith(suit) && /[1-9]$/.test(type))
      if (run.length) take('Knitted', run)
    }
    const honours = rest.filter(type => !/[1-9]$/.test(type))
    if (honours.length) take('Honours', honours)
  } else if (!shape?.decomposition && rest.length) take('Target tiles', rest)
  const held = new Map(example.retainedTiles.map(tile => [tile.type, tile.count]))
  return groups.map(group => ({
    label: group.label,
    tiles: group.tiles.map(type => {
      const count = held.get(type) ?? 0
      if (!group.declared && count > 0) held.set(type, count - 1)
      return { type, missing: !group.declared && count === 0 }
    }),
  }))
}

export function TargetHand({ example, scenario }: { example: ScoredExample; scenario: ScoredScenario }) {
  const groups = targetGroups(example, scenario)
  return <section aria-label="One scored arrangement" className="flex flex-col gap-3 rounded-lg bg-emerald-950/50 p-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h5 className="font-semibold text-emerald-100">One winning arrangement</h5>
      <span className="flex items-center gap-2 text-amber-100"><span className="h-4 w-3 rounded-sm border-2 border-amber-300" />Missing tile</span>
    </div>
    <div className="flex flex-wrap gap-x-5 gap-y-3">
      {groups.map(({ label, tiles }, index) => <div key={index} className="max-w-full">
        <p className="mb-1 text-sm text-neutral-200">{label}</p>
        <div className="flex flex-wrap gap-1.5" aria-label={`${label} ${index + 1}`}>
          {tiles.map(({ type, missing }, i) => <CoachTile key={i} type={type} missing={missing} small />)}
        </div>
      </div>)}
    </div>
  </section>
}

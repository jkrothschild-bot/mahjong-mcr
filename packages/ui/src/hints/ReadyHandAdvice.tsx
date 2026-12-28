import { groupConcealedByType, typeIdOfInstance, type GameState, type ReadyHandAnalysis, type Seat, type TenpaiCompletion } from '@mahjong-mcr/engine'
import { tileDisplayName } from '../board/tileNames.js'
import { CompletionTable } from '../hand/CompletionTable.js'

export interface ReadyHandAdviceProps {
  analysis: ReadyHandAnalysis
  state: GameState
  forSeat: Seat
  onFanClick?: (fanId: number) => void
  fallbackTile?: number
}

function CopyEvidence({ completion }: { completion: TenpaiCompletion }) {
  const known = completion.knownCopies
  const tileName = tileDisplayName(completion.tileType)
  const tileHog = completion.primary.some(scenario => scenario.score.fanMatches.some(match => match.fanId === 64))
  return <p className="text-xs text-neutral-300">
    <strong>{tileName}: {completion.unseenCopies} unseen.</strong>{' '}
    {known.concealed > 0 && `You hold ${known.concealed}. `}
    {known.ownMelds > 0 && `${known.ownMelds} ${known.ownMelds === 1 ? 'is' : 'are'} in your melds. `}
    {known.publicDiscards > 0 && `${known.publicDiscards} ${known.publicDiscards === 1 ? 'is' : 'are'} in public discards. `}
    {known.otherMelds > 0 && `${known.otherMelds} ${known.otherMelds === 1 ? 'is' : 'are'} in opponents’ exposed melds. `}
    {tileHog && 'Using all four copies without a kong earns Tile Hog (2 points).'}
  </p>
}

export function ReadyHandAdvice({ analysis, state, forSeat, onFanClick, fallbackTile }: ReadyHandAdviceProps) {
  if (analysis.currentWin) return <div data-testid="current-legal-win" className="rounded-lg border border-emerald-600 bg-emerald-950/30 p-3 text-sm">
    <p className="font-semibold text-emerald-200">Mahjong is available now.</p>
    <p className="text-neutral-200">{analysis.currentWin.score.basicPoints} points under the current winning conditions. {analysis.currentClaim ? 'Select Win in the current claim prompt.' : 'Declare the win in the current prompt.'}</p>
  </div>

  if (analysis.currentClaim) return <div data-testid="current-claim-result" className="rounded-lg border border-sky-700 bg-sky-950/30 p-3 text-sm">
    <p className="font-semibold text-sky-200">Current offered {tileDisplayName(typeIdOfInstance(analysis.currentClaim.tile))}</p>
    <p>{analysis.currentClaim.score.basicPoints} points by {analysis.currentClaim.winMethod === 'robKong' ? 'robbing a kong' : 'claiming this discard'}; {analysis.currentClaim.canDeclare ? 'Mahjong is available' : 'below the 8-point minimum under this event'}.</p>
  </div>

  const selected = analysis.discards.find(discard => discard.tile === (analysis.recommendedDiscard ?? fallbackTile))
  const waits = selected ?? analysis.current
  if (waits.completions.length === 0 && waits.exhaustedTileTypes.length === 0) return null
  const discardName = selected ? tileDisplayName(selected.tileType) : null
  const retained = state.players[forSeat].hand.concealedTiles.filter(tile => tile !== selected?.tile)
  const pairs = Object.entries(groupConcealedByType(retained)).filter(([, count]) => count === 2).map(([type]) => tileDisplayName(type))
  const live = waits.completions.filter(completion => completion.unseenCopies > 0)
  const both = live.filter(completion => completion.primary.every(scenario => scenario.meetsMinimum))
  const selfOnly = live.filter(completion => !completion.primary[0].meetsMinimum && completion.primary[1].meetsMinimum)
  const discardOnly = live.filter(completion => completion.primary[0].meetsMinimum && !completion.primary[1].meetsMinimum)
  const alternativeRoutes = analysis.discards.filter(discard => discard.tile !== selected?.tile && discard.summary.qualifyingCopies > 0)
  const tradeoffs = alternativeRoutes.filter(discard => selected && (
    discard.summary.selfDrawQualifyingCopies > selected.summary.selfDrawQualifyingCopies ||
    discard.summary.discardQualifyingCopies > selected.summary.discardQualifyingCopies
  ))
  return <section data-testid="ready-hand-advice" className="flex min-w-0 flex-col gap-3 rounded-lg border border-sky-700 bg-sky-950/30 p-3 text-sm">
    <div>
      <h4 className="font-semibold text-neutral-100">{discardName ? `Discard ${discardName}.` : 'Current hand — waiting tiles'}</h4>
      {!analysis.recommendedDiscard && selected && <p className="text-xs text-neutral-400">Structural fallback: no immediate finish qualifies in the ordinary scenarios checked.</p>}
      {analysis.recommendedDiscard && selected && <p className="text-neutral-200">This keeps {selected.summary.qualifyingCopies} unseen cop{selected.summary.qualifyingCopies === 1 ? 'y' : 'ies'} that qualify under at least one ordinary win method.</p>}
      {pairs.length > 0 && <p className="text-neutral-200">Keep {pairs.length === 2 ? 'both pairs' : pairs.length === 1 ? 'your pair' : 'these pairs'}: {pairs.join(', ')}.</p>}
      <p className="mt-1 text-neutral-200">{waits.summary.winningTileTypes} winning tile type{waits.summary.winningTileTypes === 1 ? '' : 's'}, {waits.summary.unseenCopies} unseen cop{waits.summary.unseenCopies === 1 ? 'y' : 'ies'}.</p>
      <p className="text-xs text-neutral-400">Some may be in other players’ hands. Counts describe visible evidence, not win odds.</p>
    </div>
    {both.length > 0 && <p>You can declare Mahjong on {both.map(c => tileDisplayName(c.tileType)).join(' or ')} from a discard or self-draw under these conditions.</p>}
    {selfOnly.map(c => <p key={c.tileType}>{tileDisplayName(c.tileType)} scores {c.primary[0].score.basicPoints} on a discard and {c.primary[1].score.basicPoints} self-drawn; only self-draw reaches eight under these conditions.</p>)}
    {discardOnly.map(c => <p key={c.tileType}>{tileDisplayName(c.tileType)} scores {c.primary[0].score.basicPoints} on a discard and {c.primary[1].score.basicPoints} self-drawn; only a discard reaches eight under these conditions.</p>)}
    {waits.summary.qualifyingCopies === 0 && <p className="text-amber-200">None of the available finishes reaches eight in the stated ordinary scenarios. Improve the hand’s scoring or structure; a special winning event may change the score.</p>}
    <CompletionTable completions={waits.completions} onFanClick={onFanClick} />
    {live.map(completion => <CopyEvidence key={completion.tileType} completion={completion} />)}
    {waits.exhaustedTileTypes.length > 0 && <p className="text-amber-200">No unseen copies of {waits.exhaustedTileTypes.map(tileDisplayName).join(', ')} remain: all four copies are accounted for in your hand or visible tiles. Keep developing another finish.</p>}
    {selected && analysis.discards.filter(discard => discard.tile !== selected.tile && discard.exhaustedTileTypes.length > 0 && discard.summary.qualifyingCopies === 0).slice(0, 2).map(discard => <p key={discard.tile} className="text-xs text-neutral-400">Discarding {tileDisplayName(discard.tileType)} instead would leave {discard.exhaustedTileTypes.map(tileDisplayName).join(', ')} as an exhausted wait with no qualifying unseen copy.</p>)}
    {selected && analysis.discards.filter(discard => {
      if (discard.tile === selected.tile || discard.completions.length > 0) return false
      const hand = discard.projectedState.players[forSeat].hand
      return hand.melds.length === 4 && hand.concealedTiles.length === 1 && analysis.visible.unseenCounts[typeIdOfInstance(hand.concealedTiles[0]!)] === 0
    }).slice(0, 2).map(discard => <p key={discard.tile} className="text-xs text-neutral-400">Discarding {tileDisplayName(discard.tileType)} instead would require a fifth {tileDisplayName(typeIdOfInstance(discard.projectedState.players[forSeat].hand.concealedTiles[0]!))} to complete the pair. All four copies are already accounted for.</p>)}
    {tradeoffs.map(discard => <p key={discard.tile} className="text-xs text-neutral-300">
      Alternatively discard {tileDisplayName(typeIdOfInstance(discard.tile))}: {discard.summary.selfDrawQualifyingCopies} unseen copies qualify on self-draw and {discard.summary.discardQualifyingCopies} on a discard. This trades claim access against self-draw chances; neither route guarantees a win.
    </p>)}
    <p className="text-xs text-neutral-400">Assumes the same visible copies and winds, with no future last-wall, kong-replacement or robbing-a-kong bonus. Public last-copy status is included. Fan details state each scenario.</p>
  </section>
}

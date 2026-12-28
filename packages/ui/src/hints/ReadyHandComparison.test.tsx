import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { analyzeReadyHand, typeIdOfInstance } from '@mahjong-mcr/engine'
import { buildScoringCoachState, type ScoringCoachFixture } from '../../../engine/src/testing/scoring-coach-fixtures.js'
import { ReadyHandAdvice } from './ReadyHandAdvice.js'

function pairedFinish(publicExtra = ''): ScoringCoachFixture {
  return {
    key: 'ready-equal-wait-counts', seat: 'east', round: 'east', hand: 'C6 D6',
    exposed: ['DR DR DR', 'DG DG DG', 'WE WE WE', 'C1 C2 C3'], publicExtra, checks: [],
  }
}

describe('ready-hand discard comparisons', () => {
  it('uses visible suit pressure to break equal wait totals without promising safety', () => {
    const state = buildScoringCoachState(pairedFinish('C1 C2 C3 C7 C8 C9'))
    const opponent = state.players[1]
    const publicTiles = opponent.discards
    opponent.discards = []
    opponent.hand.melds = [publicTiles.slice(0, 3), publicTiles.slice(3)].map((tiles, index) => ({
      id: `safety-${index}`, kind: 'chow', exposure: 'exposed', ownerSeat: 1, tiles,
    }))
    const analysis = analyzeReadyHand(state, 0)
    expect(typeIdOfInstance(analysis.recommendedDiscard!)).toBe('D6')
    expect(analysis.discards[0]!.summary).toEqual(analysis.discards[1]!.summary)
    render(<ReadyHandAdvice analysis={analysis} state={state} forSeat={0} />)
    expect(screen.getByTestId('ready-hand-advice')).toHaveTextContent('visible-table safety evidence favours this discard')
    expect(screen.getByTestId('ready-hand-advice')).toHaveTextContent('not a guarantee against an opponent winning')
  })
  it('identifies a suited exact tie by wait counts and explains each retained tile and live finish', () => {
    const state = buildScoringCoachState(pairedFinish())
    const analysis = analyzeReadyHand(state, 0)
    const originalState = JSON.stringify(state)
    const originalAnalysis = JSON.stringify(analysis)
    expect(typeIdOfInstance(analysis.recommendedDiscard!)).toBe('C6')
    expect(analysis.discards.map(discard => discard.summary)).toEqual([
      { winningTileTypes: 1, unseenCopies: 3, discardQualifyingCopies: 3, selfDrawQualifyingCopies: 3, qualifyingCopies: 3 },
      { winningTileTypes: 1, unseenCopies: 3, discardQualifyingCopies: 3, selfDrawQualifyingCopies: 3, qualifyingCopies: 3 },
    ])
    render(<ReadyHandAdvice analysis={analysis} state={state} forSeat={0} />)
    const equal = screen.getByTestId('ready-equal-alternatives')
    expect(equal).toHaveTextContent('6 Dots is an equally effective alternative by the checked wait counts')
    expect(equal).toHaveTextContent('matching counts for discard wins and self-draws')
    const details = screen.getByText('What do the equally effective choices retain?').closest('details')!
    expect(details.open).toBe(false)
    fireEvent.click(screen.getByText('What do the equally effective choices retain?'))
    expect(details).toHaveTextContent('Discarding 6 Characters retains 6 Dots; qualifying waits: 6 Dots (3 unseen, discard or self-draw)')
    expect(details).toHaveTextContent('Discarding 6 Dots retains 6 Characters; qualifying waits: 6 Characters (3 unseen, discard or self-draw)')
    expect(details).toHaveTextContent('do not compare every future plan, eventual score or tile safety')
    expect(screen.getByTestId('wait-D6')).toBeInTheDocument()
    expect(JSON.stringify(state)).toBe(originalState)
    expect(JSON.stringify(analysis)).toBe(originalAnalysis)
  })

  it('does not call a self-draw-only choice equal to a choice with both winning methods', () => {
    const state = buildScoringCoachState({
      key: 'ready-method-counts', seat: 'south', round: 'west', hand: 'C6 B3 B4 B5 B6',
      exposed: ['DG DG DG', 'DR DR DR', 'C1 C2 C3'], publicExtra: 'C6 B3 B3 B6 B6', checks: [],
    })
    const analysis = analyzeReadyHand(state, 0)
    expect(typeIdOfInstance(analysis.recommendedDiscard!)).toBe('B3')
    const restricted = analysis.discards.find(discard => discard.tileType === 'C6')!
    expect(restricted.summary).toMatchObject({ qualifyingCopies: 2, discardQualifyingCopies: 0, selfDrawQualifyingCopies: 2 })
    render(<ReadyHandAdvice analysis={analysis} state={state} forSeat={0} />)
    const equal = screen.getByTestId('ready-equal-alternatives')
    expect(equal).toHaveTextContent('6 Bamboo is an equally effective alternative')
    expect(equal).not.toHaveTextContent('6 Characters')
    expect(screen.getByTestId('ready-method-comparison')).toHaveTextContent('Discarding 6 Characters has the same total of qualifying unseen copies, but 0 qualify on a discard instead of 2')
  })

  it('does not advertise an exhausted alternative as an equally effective finish', () => {
    const state = buildScoringCoachState(pairedFinish('C6 C6 C6'))
    const analysis = analyzeReadyHand(state, 0)
    const exhausted = analysis.discards.find(discard => discard.tileType === 'D6')!
    expect(exhausted.summary.qualifyingCopies).toBe(0)
    expect(exhausted.exhaustedTileTypes).toContain('C6')
    render(<ReadyHandAdvice analysis={analysis} state={state} forSeat={0} />)
    expect(screen.queryByTestId('ready-equal-alternatives')).not.toBeInTheDocument()
    expect(screen.getByTestId('ready-hand-advice')).toHaveTextContent('Discarding 6 Dots instead would leave 6 Characters as an exhausted wait with no qualifying unseen copy')
  })

  it('uses actual retained pairs for Seven Pairs ties without describing them as chows', () => {
    const state = buildScoringCoachState({
      key: 'ready-seven-pairs-tie', seat: 'south', round: 'east',
      hand: 'C1 C1 C4 C4 D2 D2 D5 D5 B3 B3 B6 B6 WE WN', exposed: [], publicExtra: '', checks: [],
    })
    const analysis = analyzeReadyHand(state, 0)
    render(<ReadyHandAdvice analysis={analysis} state={state} forSeat={0} />)
    expect(screen.getByTestId('ready-equal-alternatives')).toHaveTextContent('North Wind is an equally effective alternative')
    const details = screen.getByText('What do the equally effective choices retain?').closest('details')!
    expect(details).toHaveTextContent('retains pairs of 1 Characters, 4 Characters, 2 Dots, 5 Dots, 3 Bamboo, 6 Bamboo')
    expect(details).toHaveTextContent('qualifying waits: North Wind (3 unseen, discard or self-draw)')
    expect(details).not.toHaveTextContent('chow')
  })
})

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { emptyHand, startHand, TILE_TYPE_BY_ID, typeIdOfInstance, type GameState, type Hand, type TileInstanceId, type TileTypeId } from '@mahjong-mcr/engine'
import { HintPanel } from './HintPanel.js'
import { withTableSets } from './tableSetsFixture.js'
import { phase21CoachState } from '../../../engine/src/testing/phase21-coach-state.js'

function idsFor(typeId: TileTypeId, count: number): TileInstanceId[] {
  const ids: TileInstanceId[] = []
  for (let i = 0; i < TILE_TYPE_BY_ID.length && ids.length < count; i++) {
    if (typeIdOfInstance(i) === typeId) ids.push(i)
  }
  if (ids.length < count) throw new Error(`Not enough tiles of type ${typeId} (wanted ${count})`)
  return ids
}

function stateWith(concealedTiles: TileInstanceId[]): { state: GameState; hand: Hand } {
  const state = startHand({ seed: 7, handNumber: 1, prevailingWind: 'east', dealerSeat: 0 })
  const hand: Hand = { ...emptyHand(), concealedTiles }
  state.players[0]!.hand = hand
  return { state, hand }
}

// Property test (Section 5): no player-facing string anywhere in the Hand
// Coach panel may assert that a completion cannot qualify, cannot reach 8,
// or cannot legally win, before an actual winning event — the hard rule
// this whole subsystem exists to satisfy (decisions.md #58). A per-scenario
// "(below the 8-point minimum)" caveat is fine (it's scoped to one stated
// scenario, not a blanket claim) — these patterns specifically target
// blanket/whole-hand negative eligibility language, not scenario-scoped
// factual statements.
const FORBIDDEN_PATTERNS: RegExp[] = [
  /cannot\s+(reach|qualify|win|legally)/i,
  /can'?t\s+(reach|qualify|win)/i,
  /won'?t\s+(reach|qualify|win)/i,
  /not\s+eligible\s+to\s+win/i,
  /impossible\s+to\s+(win|reach|qualify)/i,
  /no\s+route\s+to\s+(the\s+)?8/i,
  /never\s+(reach|qualify|win)/i,
  /unreachable/i,
]

function sweepAllTabs(hand: Hand, state: GameState, rulesMode: 'mcr' | 'practice') {
  const texts: string[] = []
  render(
    <HintPanel
      hand={hand}
      prevailingWind="east"
      seatWind="east"
      state={state}
      forSeat={0}
      onClose={() => {}}
      onOpenEncyclopedia={() => {}}
      rulesMode={rulesMode}
    />,
  )
  texts.push(document.body.textContent ?? '')
  for (const name of ['Hand plan', 'Scoring']) {
    const tab = screen.queryByRole('tab', { name })
    if (!tab) continue
    fireEvent.click(tab)
    texts.push(document.body.textContent ?? '')
  }
  return texts.join('\n')
}

describe('property: no player-facing string claims a completion cannot qualify pre-win', () => {
  it('an early-game, far-from-tenpai hand never renders a forbidden phrase', () => {
    const { hand, state } = stateWith([
      ...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1),
      ...idsFor('D2', 1), ...idsFor('D5', 1), ...idsFor('D8', 1),
      ...idsFor('B3', 1), ...idsFor('B6', 1), ...idsFor('B9', 1),
      ...idsFor('WE', 1), ...idsFor('WS', 1), ...idsFor('WW', 1), ...idsFor('WN', 1),
    ])
    const text = sweepAllTabs(hand, state, 'mcr')
    for (const pattern of FORBIDDEN_PATTERNS) expect(text).not.toMatch(pattern)
  })

  // The exact shape most likely to tempt a blanket negative claim: a tenpai
  // hand where one real wait scores BELOW the minimum (decisions.md #58's
  // whole reason for existing) — must still never read as "this hand can't
  // win," only as a caveat scoped to that one wait/scenario.
  it('a tenpai hand with a real below-minimum wait never renders a forbidden phrase', () => {
    const { hand, state } = stateWith([
      ...idsFor('D4', 1), ...idsFor('D5', 1), ...idsFor('D6', 1),
      ...idsFor('B7', 1), ...idsFor('B8', 1), ...idsFor('B9', 1),
      ...idsFor('DW', 3), ...idsFor('C9', 2), ...idsFor('DG', 2),
    ])
    const text = sweepAllTabs(hand, state, 'mcr')
    expect(text).toMatch(/Minimum to win: 8 pts/) // the real, scenario-scoped fact is expected, stated plainly
    for (const pattern of FORBIDDEN_PATTERNS) expect(text).not.toMatch(pattern)
  })

  it('a hand with no credible Scoring Opportunities candidate never renders a forbidden phrase', () => {
    const { hand, state } = stateWith([
      ...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1),
      ...idsFor('D2', 1), ...idsFor('D5', 1), ...idsFor('D8', 1),
      ...idsFor('B3', 1), ...idsFor('B6', 1), ...idsFor('B9', 1),
    ])
    const text = sweepAllTabs(hand, state, 'mcr')
    for (const pattern of FORBIDDEN_PATTERNS) expect(text).not.toMatch(pattern)
  })

  it('the one-tile-away warning never renders a forbidden phrase, for one or several opponents', () => {
    for (const seats of [[1], [1, 3]] as const) {
      const state = withTableSets(phase21CoachState(), ...seats)
      const text = sweepAllTabs(state.players[0].hand, state, 'mcr')
      expect(text).toContain('One tile away:')
      for (const pattern of FORBIDDEN_PATTERNS) expect(text).not.toMatch(pattern)
      cleanup()
    }
  })

  it('Practice mode never renders a forbidden phrase either', () => {
    const { hand, state } = stateWith([
      ...idsFor('C1', 1), ...idsFor('C4', 1), ...idsFor('C7', 1),
      ...idsFor('D2', 1), ...idsFor('D5', 1), ...idsFor('D8', 1),
      ...idsFor('B3', 1), ...idsFor('B6', 1), ...idsFor('B9', 1),
    ])
    const text = sweepAllTabs(hand, state, 'practice')
    for (const pattern of FORBIDDEN_PATTERNS) expect(text).not.toMatch(pattern)
  })
})

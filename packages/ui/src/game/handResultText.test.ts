import { describe, expect, it } from 'vitest'
import { computeSettlement, type HandResult, type Seat } from '@mahjong-mcr/engine'
import type { HandOutcome } from './deriveScoreContext.js'
import { formatSigned, humanResultSentence } from './handResultText.js'

const nameOf = (seat: Seat) => ['You', 'South', 'West', 'North'][seat]!

// An 11-point hand: 10 from fans, 1 from a flower.
function sentence(winnerSeat: Seat, winMethod: NonNullable<HandResult['winMethod']>, loserSeat?: Seat): string {
  const settlement = computeSettlement({ winnerSeat, basicPoints: 10, flowerPoints: 1, winMethod, discarderSeat: loserSeat })
  expect(Object.values(settlement.payments).reduce((sum, amount) => sum + amount, 0)).toBe(0)
  const outcome: HandOutcome = { settlement, winnerSeat, winningShape: null, scoreResult: { basicPoints: 10, fanMatches: [] } as unknown as HandOutcome['scoreResult'] }
  return humanResultSentence({ outcome: 'win', winnerSeats: [winnerSeat], winMethod, loserSeat }, outcome, nameOf)
}

describe('humanResultSentence', () => {
  it('explains every way a hand can end', () => {
    expect(sentence(1, 'discard', 2)).toBe('You paid 8 because South won. Every player pays at least 8 when someone else wins.')
    expect(sentence(1, 'discard', 0)).toBe('You paid 19 because South won with your discard: 8, plus 11 for the hand.')
    expect(sentence(1, 'selfDraw')).toBe('You paid 19 because South drew the winning tile: 8, plus 11 for the hand.')
    expect(sentence(0, 'discard', 3)).toBe('You received 35: 19 from North, who discarded the winning tile, and 8 from each of the others.')
    expect(sentence(0, 'selfDraw')).toBe('You received 57: 19 from each player.')
    expect(humanResultSentence({ outcome: 'exhaustiveDraw' }, null, nameOf)).toBe('Nobody won, so no points changed hands.')
  })

  it('does not call a robbed kong a discard', () => {
    expect(sentence(1, 'robKong', 0)).toBe('You paid 19 because South won by robbing your kong: 8, plus 11 for the hand.')
    expect(sentence(1, 'robKong', 2)).toBe('You paid 8 because South won. Every player pays at least 8 when someone else wins.')
    expect(sentence(0, 'robKong', 1)).toBe('You received 35: 19 from South, whose kong you robbed, and 8 from each of the others.')
  })
})

describe('match totals over two hands', () => {
  it('adds up as the owner worked out by hand', () => {
    const first = computeSettlement({ winnerSeat: 0, basicPoints: 11, flowerPoints: 0, winMethod: 'discard', discarderSeat: 1 }).payments
    const second = computeSettlement({ winnerSeat: 1, basicPoints: 11, flowerPoints: 0, winMethod: 'discard', discarderSeat: 2 }).payments
    expect(([0, 1, 2, 3] as const).map((seat) => formatSigned(first[seat] + second[seat]))).toEqual(['+27', '+16', '-27', '-16'])
  })
})

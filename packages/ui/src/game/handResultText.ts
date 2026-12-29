import type { HandResult, Seat } from '@mahjong-mcr/engine'
import type { HandOutcome } from './deriveScoreContext.js'
import { HUMAN_SEAT } from './humanSeat.js'

export function formatSigned(amount: number): string {
  return amount > 0 ? `+${amount}` : String(amount)
}

// The human player's result in one sentence, with its reason. Every amount is
// read from the engine's settlement (docs/rules/decisions.md #10); nothing
// here calculates a payment. "The hand" is basic plus flower points — the
// figure the same screen shows as "MCR point total" — and the fixed part is
// whatever the engine charged beyond it.
export function humanResultSentence(result: HandResult, outcome: HandOutcome | null, nameOf: (seat: Seat) => string): string {
  if (!outcome) return 'Nobody won, so no points changed hands.'

  const { settlement, winnerSeat } = outcome
  const { payments } = settlement
  const payer = result.winMethod === 'selfDraw' ? undefined : result.loserSeat
  const robbedKong = result.winMethod === 'robKong'

  if (winnerSeat === HUMAN_SEAT) {
    const received = payments[HUMAN_SEAT]
    const others = ([0, 1, 2, 3] as const).filter((seat) => seat !== HUMAN_SEAT)
    if (payer === undefined) return `You received ${received}: ${-payments[others[0]!]} from each player.`
    const bystander = others.find((seat) => seat !== payer)!
    const reason = robbedKong ? 'whose kong you robbed' : 'who discarded the winning tile'
    return `You received ${received}: ${-payments[payer]} from ${nameOf(payer)}, ${reason}, and ${-payments[bystander]} from each of the others.`
  }

  const winner = nameOf(winnerSeat)
  const paid = -payments[HUMAN_SEAT]
  if (payer !== undefined && payer !== HUMAN_SEAT) {
    return `You paid ${paid} because ${winner} won. Every player pays at least ${paid} when someone else wins.`
  }
  const handPoints = settlement.basicPoints + settlement.flowerPoints
  const reason = payer === undefined
    ? `${winner} drew the winning tile`
    : robbedKong ? `${winner} won by robbing your kong` : `${winner} won with your discard`
  return `You paid ${paid} because ${reason}: ${paid - handPoints}, plus ${handPoints} for the hand.`
}

import type { StrategicDiscard } from '../pre-tenpai.js'
import type { TileInstanceId, TileTypeId } from '../tiles.js'
import type { MethodSupport } from './scoring-plans.js'

export interface StrategicAlternative {
  tile: TileInstanceId
  tileType: TileTypeId
  distance: number | null
  methodSupport: MethodSupport
  relationship?: 'equal' | 'close'
}

export interface StrategicDiscardComparison {
  closeCall: boolean
  alternatives: StrategicAlternative[]
  reasons: string[]
  // Optional only for compatibility with older serialized analysis payloads.
  status?: 'clearPreference' | 'equalAlternatives' | 'closeAlternatives' | 'uncertain'
  equallyEffective?: StrategicAlternative[]
  closeAlternatives?: StrategicAlternative[]
  partial?: boolean
  unknownCloser?: boolean
}

/** The actual strategic ranking, before the existing structural/honour-value
 * tie-break and stable tile ordering. Counts of generated examples measure
 * enumeration coverage and deliberately do not affect this comparison. */
export function compareStrategicDiscards(a: StrategicDiscard, b: StrategicDiscard): number {
  const da = a.nearestQualifyingDistance ?? Infinity
  const db = b.nearestQualifyingDistance ?? Infinity
  if (da !== db) return da - db
  const qa = a.quality
  const qb = b.quality
  if (qa && qb) {
    if (qa.robustCopies !== qb.robustCopies) return qb.robustCopies - qa.robustCopies
    if (qa.qualifyingCopies !== qb.qualifyingCopies) return qb.qualifyingCopies - qa.qualifyingCopies
    if (qa.bottleneck !== qb.bottleneck) return qa.bottleneck - qb.bottleneck
    if (qa.planDiversity !== qb.planDiversity) return qb.planDiversity - qa.planDiversity
  }
  if (a.flexibility !== b.flexibility) return b.flexibility - a.flexibility
  return 0
}

/** Equality describes checked ranking evidence, never overall optimal play.
 * Missing scored evidence and different win-method support must not be
 * presented as equivalent merely because their aggregate counts coincide. */
export function equallyEffectiveStrategicDiscards(a: StrategicDiscard, b: StrategicDiscard): boolean {
  return a.nearestQualifyingDistance !== null && b.nearestQualifyingDistance !== null &&
    a.quality !== undefined && b.quality !== undefined &&
    a.methodSupport !== undefined && a.methodSupport === b.methodSupport &&
    compareStrategicDiscards(a, b) === 0
}

export function classifyStrategicDiscards(
  selected: StrategicDiscard | undefined,
  discards: readonly StrategicDiscard[],
  { partial, unknownCloser }: { partial: boolean; unknownCloser: boolean },
): StrategicDiscardComparison {
  const others = discards.filter(item => item.tile !== selected?.tile)
  const equal = selected ? others.filter(item => equallyEffectiveStrategicDiscards(selected, item)) : []
  // Keep the established close-call threshold as a qualitative comparison;
  // it is explicitly distinct from equality in every ranking metric.
  const close = selected ? others.filter(item => !equal.includes(item) &&
    item.nearestQualifyingDistance === selected.nearestQualifyingDistance &&
    Math.abs((item.quality?.robustCopies ?? 0) - (selected.quality?.robustCopies ?? 0)) <= 4 &&
    Math.abs(item.nearestQualifyingUsefulCopies - selected.nearestQualifyingUsefulCopies) <= 4).slice(0, 3) : []
  const describe = (item: StrategicDiscard, relationship: 'equal' | 'close'): StrategicAlternative => ({
    tile: item.tile, tileType: item.tileType, distance: item.nearestQualifyingDistance,
    methodSupport: item.methodSupport ?? 'conditional', relationship,
  })
  const equallyEffective = equal.map(item => describe(item, 'equal'))
  const closeAlternatives = close.map(item => describe(item, 'close'))
  const verified = selected?.nearestQualifyingDistance !== null && selected?.nearestQualifyingDistance !== undefined
  return {
    closeCall: equallyEffective.length > 0 || closeAlternatives.length > 0 || unknownCloser,
    alternatives: [...equallyEffective, ...closeAlternatives], equallyEffective, closeAlternatives,
    status: partial || unknownCloser || !verified ? 'uncertain'
      : equallyEffective.length > 0 ? 'equalAlternatives'
        : closeAlternatives.length > 0 ? 'closeAlternatives' : 'clearPreference',
    partial, unknownCloser,
    reasons: [
      verified
        ? 'Compares incoming tiles including the winner, distinct useful unseen copies, winning-method flexibility and the scarce copies required by a complete finish.'
        : 'No qualifying finish was verified within the checked search. This is a structural suggestion, not a finding that a legal win is impossible.',
      ...(partial ? ['Unscored finishes remain unknown; the recommendation is a bounded comparison, not proof of optimal play.'] : []),
      ...(unknownCloser ? ['An unverified closer structural alternative remains; reassess as new tiles arrive.'] : []),
    ],
  }
}

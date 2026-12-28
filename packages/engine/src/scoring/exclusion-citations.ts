// A guard against docs/rules/decisions.md #23's exact failure mode: an
// exclusion-table entry justified ONLY by matching PyMahjongGB's behavior,
// with no independent docs/rules/mcr_EN.pdf citation. That kind of entry is
// invisible to the PyMahjongGB cross-check forever once it ships — both
// engines then agree, so no harness run, however large, can ever flag it
// again. Only a human re-reading the primary source caught item #23 (see
// decisions.md #32). This module makes that class of error impossible to
// land silently, without requiring every pre-existing entry to be
// individually re-cited right now (decisions.md #32's "Open follow-up work"
// explicitly deferred that backfill).
//
// Mechanism: GRANDFATHERED_PAIRS is a frozen SNAPSHOT of every pair in
// exclusions.ts's RAW_EXCLUSION_PAIRS as of the day this guard was added
// (2026-08-06) — a hardcoded copy, not a live reference, so it can never
// silently grow to cover a pair added later. exclusions.test.ts's guard
// test asserts every pair currently in RAW_EXCLUSION_PAIRS is EITHER in
// this frozen snapshot (grandfathered, no citation required yet) OR has a
// real, non-empty entry in CITATIONS below (required for anything new).
// Backfilling a grandfathered pair's real citation later is as simple as
// adding it to CITATIONS — the guard doesn't care which category currently
// covers a pair, only that every pair is covered by at least one.
export const GRANDFATHERED_PAIRS: readonly [number, number][] = [
  [8, 18], [11, 18], [6, 19], [6, 76], [54, 59], [32, 65], [41, 70], [48, 67],
  [57, 74], [28, 71], [28, 72], [38, 73], [56, 80], [1, 38], [1, 49], [1, 60],
  [1, 61], [1, 73], [2, 54], [2, 59], [3, 50], [3, 75], [4, 22], [4, 62],
  [4, 73], [5, 79], [6, 22], [6, 62], [6, 79], [7, 52], [7, 62], [7, 79],
  [8, 49], [8, 55], [8, 73], [8, 76], [9, 38], [9, 73], [10, 54], [10, 59],
  [11, 49], [11, 55], [11, 73], [12, 49], [12, 62], [13, 19], [13, 22],
  [13, 63], [13, 69], [13, 72], [13, 76], [14, 24], [14, 64], [14, 69],
  [15, 23], [15, 49], [16, 71], [18, 49], [18, 73], [19, 62], [19, 79],
  [20, 52], [20, 62], [21, 49], [21, 68], [22, 76], [23, 24], [23, 69],
  [25, 76], [26, 76], [26, 68], [27, 76], [29, 69], [29, 72], [29, 76],
  [29, 63], [31, 68], [34, 52], [34, 62], [36, 76], [37, 76], [40, 75],
  [44, 80], [46, 80], [47, 58], [53, 79], [63, 76], [68, 76], [77, 78],
  [77, 79], [78, 79],
]

// Real citations for pairs added or changed AFTER this guard existed. Every
// entry here needs an actual rulebook grounding — a section/page + quote,
// or an explicit "derived from fan N's own already-quoted text" — never a
// PyMahjongGB source citation alone with nothing else (that's exactly what
// item #23 had, and exactly what this map exists to prevent from
// recurring). Keyed by pairKey(a, b) below.
export const CITATIONS: ReadonlyMap<string, string> = new Map([
  [pairKey(38, 73), 'Replaced whole-fan exclusion by set-level suppression: 2014 CEJ App.1 pp94–95 defines Big Three Winds as three wind pungs; mcr_EN.pdf App.1 p41 fan73 awards a terminal pung, and §3.9.1.5 Non-Repeat suppresses only inevitably implied units. The fourth terminal pung is not implied by fan38. decisions #67.'],
  [pairKey(5, 49), 'mcr_EN.pdf §3.9.1.5 Non-Repeat; 2014 CEJ App.1 pp71–72 fan5 and §3.8.1 p43 fan49: four kongs necessarily forms four pung-or-kong sets plus a pair, so All Pungs is inevitably implied. Three Kongs does not imply the fourth set is a pung. decisions #67.'],
  [pairKey(48, 66), 'mcr_EN.pdf §3.9.1.5 Non-Repeat; 2014 CEJ §3.8.1 fan48 and fan66 Chinese definitions (pp42/45), App.1 p100: two concealed kongs necessarily supply the two concealed pung/kong sets. Three Concealed Pungs is not implied. decisions #67.'],
  [pairKey(4, 76), 'mcr_EN.pdf §3.9.1.5 Non-Repeat: an inevitably implied fan is not added. Nine Gates (4), §3.8.1 / 2014 CEJ App.1 p71, requires one numbered suit; it necessarily implies No Honors (76). This is the same implication as Full Flush (22) excluding76, preserved when Nine Gates supersedes Full Flush. decisions #67.'],
  [
    pairKey(28, 71),
    'Not a whole-fan exclusion: docs/rules/mcr_EN.pdf Appendix1 p.32, Pure Straight example1 explicitly combines Pure Straight with either Pure Double Chow, Short Straight or Two Terminal Chows. §3.9.1(5), p.19 applies Non-Separation and Account-Once to the physical chow instances; set-usage.ts implements this instead of RAW_EXCLUSION_PAIRS.',
  ],
  [
    pairKey(28, 72),
    'Not a whole-fan exclusion: docs/rules/mcr_EN.pdf Appendix1 p.32, Pure Straight example1 explicitly permits an additional Two Terminal Chows. Only a two-chow subset entirely inside the already-counted straight is implied. Physical-set usage is resolved by set-usage.ts under §3.9.1(5), p.19.',
  ],
  [
    pairKey(41, 70),
    'Not a whole-fan exclusion: docs/rules/mcr_EN.pdf Appendix1 p.36, Mixed Triple Chow example2 explicitly permits either Pure Double Chow or Mixed Double Chow, not both. The fourth chow may combine once with a chow of the primary pattern under §3.9.1(5), p.19; set-usage.ts selects the legal contribution.',
  ],
  [
    pairKey(57, 67),
    'docs/rules/mcr_EN.pdf §3.8.1 p.17 and Appendix 1 p.39, fan 57 worked example 2: one Melded Kong and one Concealed Kong are 6 points. The named combined award uses both kongs, so also adding the component Concealed Kong (fan 67) would count the same kong twice under §3.9.1.5 Non-Repeat. docs/rules/decisions.md #62.',
  ],
  [
    pairKey(21, 76),
    'docs/rules/mcr_EN.pdf §3.8.1 p.15: All Even Pungs (21) — "A hand formed with Pungs or Kongs of 2, 4, 6, and 8 ' +
      'tiles, with a pair of the same" — every set AND the pair is restricted to even-numbered suit ranks, which ' +
      'structurally excludes honor tiles (no numeric rank at all), trivially satisfying No Honors (76: "formed ' +
      'entirely of suit tiles, without Winds or Dragons"). docs/rules/decisions.md #26/#33.',
  ],
  [
    pairKey(31, 76),
    'docs/rules/mcr_EN.pdf §3.8.1 p.16: All Fives (31) — "A hand in which every set (chow, pung, kong, pair) ' +
      'includes the number \'5\'" — every group must contain a suited rank-5 tile, structurally excluding honor ' +
      'tiles, trivially satisfying No Honors (76). docs/rules/decisions.md #26/#33.',
  ],
  [
    pairKey(18, 55),
    'docs/rules/mcr_EN.pdf §3.8.1 p.15: All Terminals and Honors (18) — "The pair(s), Pungs or Kongs is all made up ' +
      'of 1 or 9 Number Tiles and Honor Tiles" — a strictly narrower condition than Outside Hand (55: "Hand includes ' +
      'Terminals and Honors in each element or set, including the Pair"), same shape as this table\'s existing ' +
      '[8,55]/[11,55] (18 is the union of 8 and 11). docs/rules/decisions.md #30(d)/#33.',
  ],
  [
    pairKey(25, 36),
    'docs/rules/mcr_EN.pdf §3.8.1 p.15: Upper Tiles (25) restricts every tile to ranks {7,8,9} ' +
      '(fans-24.ts\'s UPPER_RANKS); Upper Four (36) restricts every tile to ranks {6,7,8,9} (fans-12.ts\'s ' +
      'UPPER_FOUR_RANKS) — a strict superset, so an Upper Tiles hand trivially also satisfies Upper Four for the ' +
      'same tiles. docs/rules/decisions.md #34.',
  ],
  [
    pairKey(27, 37),
    'docs/rules/mcr_EN.pdf §3.8.1 p.15: Lower Tiles (27) restricts every tile to ranks {1,2,3} (LOWER_RANKS); ' +
      'Lower Four (37) restricts every tile to ranks {1,2,3,4} (LOWER_FOUR_RANKS) — a strict superset, same shape ' +
      'as [25,36] above. docs/rules/decisions.md #34.',
  ],
  [
    pairKey(29, 70),
    'docs/rules/mcr_EN.pdf §3.8.1 p.15: Three-Suited Terminal Chows (29) requires a 1-2-3 AND a 7-8-9 chow in each ' +
      'of two suits (fans-16.ts\'s detectThreeSuitedTerminalChows: sets.length===4, all chows, exactly this shape ' +
      '— no room for an unrelated 5th set) — the two 1-2-3 chows (same numbers, different suits) are trivially one ' +
      'Mixed Double Chow (70: "two chows of the same numbers but in different suits"), and the two 7-8-9 chows are ' +
      'a second, independent instance for the same 4 physical sets. Both flat fans, so a whole-fan exclusion is ' +
      'architecturally safe (fan 29 consumes all 4 sets by construction, unlike fan 73\'s countable case — item ' +
      '#24). docs/rules/decisions.md #34.',
  ],
  [
    pairKey(15, 24),
    'Derived from fans-24.ts\'s own detectPureShiftedPungs fix (docs/rules/decisions.md #34): Four Pure Shifted ' +
      'Pungs (15: all 4 sets same-suit pungs, consecutively shifted, §3.8.1 p.14) trivially contains a qualifying ' +
      '3-subset for Pure Shifted Pungs (24, §3.8.1 p.15) once that detector was fixed to search any 3-combination ' +
      'instead of requiring exactly 3 pung-type sets in the whole hand. Both flat fans (count always 1), so a ' +
      'whole-fan exclusion is architecturally safe.',
  ],
  [
    pairKey(16, 30),
    'Derived from fans-16.ts\'s own detectPureShiftedChows fix (docs/rules/decisions.md #34): Four Shifted Chows ' +
      '(16: all 4 sets same-suit chows, consecutively shifted by 1 or 2, §3.8.1 p.14) trivially contains a ' +
      'qualifying 3-subset for Pure Shifted Chows (30, §3.8.1 p.15) once that detector was fixed the same way as ' +
      'detectPureShiftedPungs — see [15,24]\'s citation just above for the identical reasoning, applied to chows.',
  ],
  [
    pairKey(17, 48),
    'docs/rules/mcr_EN.pdf App.1 p.28: Three Kongs (17) — "May combine with Three Concealed Pengs if the Kongs ' +
      'are all concealed"; its worked example\'s combined-fan list names no Two Concealed Kongs (48). Confirmed by ' +
      'omission across all its examples, not a PyMahjongGB-only source. docs/rules/decisions.md #61.',
  ],
  [
    pairKey(17, 57),
    'docs/rules/mcr_EN.pdf App.1 p.28: Three Kongs (17)\'s worked example combined-fan list names no Two Melded ' +
      'Kongs (57), despite the hand containing melded kongs. docs/rules/decisions.md #61.',
  ],
  [
    pairKey(17, 67),
    'docs/rules/mcr_EN.pdf App.1 p.28: Three Kongs (17) — "(Points for concealment may be added)" (§3.8.1 p.14) ' +
      'is disambiguated by the detailed entry to mean Three Concealed Pungs credit specifically, not Concealed ' +
      'Kong (67) — the worked example\'s combined-fan list names no Concealed Kong despite the hand containing a ' +
      'concealed kong. docs/rules/decisions.md #61.',
  ],
  [
    pairKey(17, 74),
    'docs/rules/mcr_EN.pdf App.1 p.28: Three Kongs (17)\'s worked example combined-fan list names no Melded Kong ' +
      '(74), despite the hand containing melded kongs. docs/rules/decisions.md #61.',
  ],
  [
    pairKey(5, 48),
    'docs/rules/mcr_EN.pdf App.1 p.25: Four Kongs (5) — "Points for concealed pungs may be added" (concealed ' +
      'PUNGS, not concealed KONGS) — all three worked examples\' combined-fan lists name no Two Concealed Kongs ' +
      '(48). docs/rules/decisions.md #61.',
  ],
  [
    pairKey(5, 57),
    'docs/rules/mcr_EN.pdf App.1 p.25: Four Kongs (5)\'s three worked examples\' combined-fan lists name no Two ' +
      'Melded Kongs (57). docs/rules/decisions.md #61.',
  ],
  [
    pairKey(5, 67),
    'docs/rules/mcr_EN.pdf App.1 p.25: Four Kongs (5) — "Points for concealed pungs may be added" names the ' +
      'concealed-PUNG family only; its worked examples name no Concealed Kong (67). docs/rules/decisions.md #61.',
  ],
  [
    pairKey(5, 74),
    'docs/rules/mcr_EN.pdf App.1 p.25: Four Kongs (5)\'s three worked examples\' combined-fan lists name no ' +
      'Melded Kong (74). docs/rules/decisions.md #61.',
  ],
])

export function pairKey(a: number, b: number): string {
  return a < b ? `${a},${b}` : `${b},${a}`
}

const GRANDFATHERED_KEYS: ReadonlySet<string> = new Set(GRANDFATHERED_PAIRS.map(([a, b]) => pairKey(a, b)))

// Returns true if this pair is covered — either grandfathered (pre-existing,
// no citation required yet) or has a real citation in CITATIONS. Returns
// false if it's neither, which the guard test in exclusions.test.ts treats
// as a hard failure: a genuinely new, uncited exclusion pair.
export function isCovered(a: number, b: number): boolean {
  const key = pairKey(a, b)
  return GRANDFATHERED_KEYS.has(key) || (CITATIONS.get(key)?.trim().length ?? 0) > 0
}

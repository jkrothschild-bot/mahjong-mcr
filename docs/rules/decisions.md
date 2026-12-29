# Rulebook decisions

Rulings on MCR rule details that were ambiguous, underspecified in SPEC.md/PLAN.md,
or (initially) not checkable because `docs/rules/mcr_EN.pdf` hadn't been added to the
repo yet. Per CLAUDE.md: never implement a scoring/structural rule from memory — every
entry here must cite an actual rulebook section, or be marked provisional and revisited.

The rulebook was added in session 4 and cross-checked via a research pass (full extract:
`mcr_EN.pdf`, 42 pages, World Mahjong Organization). Three of the six original provisional
defaults below turned out to be **wrong**, not just unconfirmed — the engine code has been
corrected to match. See each item's status.

## Standing methodological rules

- **Any threshold sweep against `validation/src/selfplay/` reports RECALL (P(flagged
  'reachable' | the hand actually goes on to win) — the complement question to precision)
  alongside precision (PPV), not precision alone.** Items #37 and #41 both optimized and
  reported precision only; item #54 found this let a since-considered gate (the All Pungs
  credibility gate) look like a clean win on precision while cutting the pre-tenpai
  reachable-rate ~10x with no recall check to catch the corresponding collapse in coverage.
  For a TEACHING coach specifically, near-total silence is its own failure mode, not a
  neutral non-issue — recall must be checked every time precision is, from here on.

- **Before adding a new consumer to an EXISTING predicate or field in this subsystem, state
  what question it answers and check the new consumer is asking that same question.** This is
  the fourth time a single name has quietly served two different questions and only one
  consumer's needs got checked when a second was added:
  1. `tilesNeeded` (fan-targets.ts) answered "which tiles are relevant" for BOTH acquire
     families (tiles to draw) and shed families (tiles to discard) under one flat list, until
     decisions.md #47 split it into a tagged `TileTargetList` — a UI rendering both under one
     "Helpful tiles" label was answering the acquire question with shed data.
  2. `probabilityBasis` answered BOTH "which machinery computed this number" (an internal
     ranking/gating distinction) and "how precise may a UI claim this number is" until
     decisions.md #51 split off `displayPrecision` — Prevalent/Seat Wind is 'heuristic' basis
     (no multi-unit structure) but an exact count, the one family where the two answers
     diverge, and code that read `probabilityBasis` for the display question got it wrong.
  3. `isCurrentRouteCandidate` answered BOTH "should the coach NAME this as current route" and
     "should the coach PROTECT this in the discard tie-break" — item E4 (this entry) considered
     splitting it and chose not to (a coherence argument, not an oversight this time), but the
     question still had to be asked and answered explicitly, not assumed.
  4. `selectCompatibleRoute`'s sort comparator answered BOTH "what's the absolute ceiling"
     (bestCaseTotal, a possibility question — raw points) and "what should be featured"
     (credibleSelected, a proximity question — decayed value) under one shared pre-sort order,
     until item E1 (this entry) parameterized it.
  The pattern each time: a predicate/field is built to answer ONE real question, a second
  consumer arrives later and reuses it because the types line up, and nobody re-derives
  whether the second consumer is actually asking the SAME question. Sometimes the answer is
  "yes, same question, share it" (E4); sometimes it's "no, split it" (#47, #51, E1). Either way,
  the check has to happen — "the types match" is not "the question matches."

## Confirmed

1. **Robbing the kong (qiang gang)** — only a *promoted/added* kong (pung→kong upgrade)
   opens a win-claim window. Concealed kong is not robbable.
   **Status: CONFIRMED, §3.8/Appendix 1 Fan #47 "Robbing The Kong" (p.37)**, defined
   exclusively as winning off a tile added to an existing melded pung to form a kong — no
   other robbing scenario is described anywhere. A kong claimed directly from a discard
   doesn't need a separate rob mechanic since Hu already outranks Kong claims on a discard
   (§3.7.1). The rulebook never states outright that a concealed kong "cannot" be robbed,
   but Robbing-the-Kong's sole definition covers only the promotion case — no engine change
   needed here, original M1 implementation matches.

2. **Multi-simultaneous win (multi-ron)** — disallowed. If more than one seat could win off
   the same discard, the seat nearest in turn order after the discarder wins.
   **Status: CONFIRMED, §3.7.2.4 (p.13), exact quote**: "Only one player can win. When more
   than one person declares 'Hu' on a discard, the nearest next player following the
   discarder is the winner." No engine change needed, original M1 implementation matches.

3. **Dead wall — CORRECTED, was wrong.** There is no fixed dead-wall reserve. The term
   "dead wall" never appears in the rulebook; §3.4.30 defines a Draw Game as occurring when
   "the wall has been completely depleted" — the entire 144-tile wall is drawn down (minus
   what's dealt), with kong/flower replacements simply coming from the opposite ("back") end
   of the same single pool (§3.4.20, §3.6.8). The initial deal (53 tiles: dealer 14, others
   13) is confirmed correct (§3.5.7.5), but M1's `DEAD_WALL_SIZE = 14` reserved-buffer model
   was invented, not sourced, and has been removed — `packages/engine/src/wall.ts` now draws
   to full exhaustion (144 tiles total, minus whatever was dealt).
   **Resolved (was "Open")**: whether normal draws and back-end replacement draws could meet
   before the physical 144 count is exhausted turned out not to need a rulebook answer —
   Phase 8's two-pointer `Wall` (item 17 below) makes it arithmetically impossible. Every draw
   consumes exactly one tile from exactly one end, so `frontIndex`/`backIndex` cannot cross;
   the pointers meeting *is* the wall being empty, not a separate case requiring a tie-break
   rule.

4. **Dealer rotation — CORRECTED, was wrong.** The dealer passes to the next seat
   unconditionally after every hand — no repeat on a dealer win, no repeat on an exhaustive
   draw. A complete game/session is a fixed 4 rounds × 4 hands = 16 hands, no more, no fewer.
   **Status: CONFIRMED (as strongly as the available text supports), §3.4.8 and §3.6.2**,
   both stating the dealer/dice pass to the next player after every hand "regardless of
   whether he wins the hand or not," with no stated exception, combined with §3.4.3's
   definition of a round (everybody dealer once = 4 hands). `packages/engine/src/match.ts`'s
   `advanceMatch` has been rewritten to rotate unconditionally; `repeatCount` field removed.
   **Residual uncertainty**: this is unusual relative to most mahjong variants (where dealer
   repeat-on-win is near-universal), and the one appendix that would have a rotation detail
   chart (Appendix 4, "Procedures for Seat Rotation") is listed in the table of contents but
   **not physically present** in this 42-page PDF. If a more complete copy of the rulebook
   ever turns up, re-check this against Appendix 4 specifically before treating it as final.

5. **Seven pairs** — two sub-questions, split status:
   - **Fully concealed (no melds)**: suggestively supported, not a direct quote.
     §3.7.2.2's shape notation for Seven Pairs shows no meld option (unlike the standard
     shapes, which explicitly allow melded pung/kong), and Fan #19 excludes combining with
     "Concealed Hand" as a separate fan — consistent with Seven Pairs being inherently fully
     concealed, but no sentence states this outright. **Status: still provisional**, kept as
     the engine's default since no evidence contradicts it.
   - **Exactly 7 distinct pairs** (vs. one tile counted twice via its 4 copies): **genuinely
     unaddressed** — checked every "Seven Pairs" and "Tile Hog" (Fan #64, p.40) occurrence
     including all worked examples; nothing clarifies it. **Status: still provisional**,
     kept as the conservative default (safer to under-accept a rare edge case).

6. **Hand shapes — CORRECTED, was wrong.** M1 originally implemented only two winning
   shapes (four-sets-plus-pair, seven pairs). **The rulebook recognizes four**, per §3.7.2.2
   (p.13) itself — a Chapter 7 structural fact, not just a Chapter 8 scoring-table fact:
   1. Four sets + a pair (already implemented)
   2. Seven Pairs (already implemented)
   3. **Thirteen Orphans** — one of each terminal/honor type (13 distinct types) + a
      duplicate of any one of them as the pair (14 tiles, 1 pair). Not yet implemented —
      tracked as follow-up work in this same fix pass.
   4. **Lesser/Greater Honors and Knitted Tiles** — 14 *single* tiles with **no pair at
      all**, a genuine exception to "every winning hand has a pair." Exact tile-composition
      split between "Lesser" and "Greater" variants lives in Fan #20 (Greater, 24 pts, p.30)
      and Fan #34 (Lesser, 12 pts, p.34) in the Chapter 8 fan list, not Chapter 7 itself —
      needs the fan-list extraction to pin down precisely before implementing; tracked as
      follow-up work, not done in this pass (see PLAN.md M2 session notes).
   **Status: CONFIRMED shapes exist (§3.7.2.2, p.13); Thirteen Orphans implemented in this
   fix.**
   **Deferral CLOSED 2026-08-05 (item #20).** Item 4's tile-composition split was in fact
   pinned down in the very next session (item #12, below) and the fan-20/34 detectors were
   written against it — but the *shape-recognition* half of this deferral silently never
   happened: nobody wired the resulting shape into `decomposeHand`/`isWinningHand`, so the
   deferral note here kept saying "not yet implemented" for years after the detectors
   actually were, while `isWinningHand` kept returning `false` for every hand needing them.
   Found by the validation harness (item #19) and fixed in item #20, which also covers fan 35
   (Knitted Straight) — a related but structurally distinct shape this item never mentioned
   at all.

## Newly confirmed (not originally in this doc)

7. **Flowers vs. the 8-point minimum** — flower/bonus-tile points do NOT count toward the
   8-point minimum required to declare a win; they're pure bonus points added after a hand
   already qualifies on its own fan. **Status: CONFIRMED, §3.11.6.6 (p.22)**: the hand must
   be "worth 8 points or more (not counting the points for Flowers)"; also Fan #81 (p.41) and
   Fan #43 "Chicken Hand" (p.36). Already assumed correctly in SPEC.md; relevant for M2, no
   M1 engine change needed (M1 has no scoring yet).

8. **Discard-claim priority — CONFIRMED exact wording.** Hu > Pung/Kong > Chow.
   **§3.7.1 (p.13)**: "A call for 'Hu' takes priority over claims for Kong, Pung, or Chow."
   **§3.6.7**: "A call for pung takes priority over a call for chow." Matches M1's existing
   implementation exactly, no change needed.

9. **Combination/exclusion principles — CONFIRMED, exact names and text (§3.9.1.5, p.18-19)**
   for M2 scoring to implement directly, using the book's own terminology (not generic
   "category limit" language):
   1. **The Non-Repeat Principle**: "When a fan is inevitably implied or included by another
      fan, both fan may not be scored."
   2. **The Non-Separation Principle ("Unbreakable")**: "After combining sets to create a
      fan, it is forbidden to rearrange those same sets to create a different fan."
   3. **The Non-Identical Principle**: "Once a set has been used to create a fan, it is not
      allowed to use the same set together with other sets to create the same fan again."
   4. **Freedom to Choose the Highest Points ("the High-versus-Low Principle")**: "If you can
      use a set to form both a high-score fan and a low-score fan, it is your right to choose
      the high-score fan."
   5. **The Account-Once Principle ("Exclusionary rule")**: "When you have combined some sets
      to create a fan, you can only combine any remaining sets once with a set that has
      already been used."

10. **Settlement/payment formulas — CONFIRMED, exact quotes (§3.9.1.2-3, p.18)** for M2:
    "Extra Points" = flat 8, paid by every non-winner regardless of method.
    - **Self-drawn win**: each of the 3 other players pays `8 + BasicPoints` to the winner.
    - **Discard win**: the discarder pays `8 + BasicPoints`; the other two players each pay
      `8` (Extra Points only).

11. **"Concealed" pung/kong for scoring purposes (fans like #12 Four Concealed Pungs, #33
    Three Concealed Pungs, #56 Fully Concealed Hand, #62 Concealed Hand) — a set completed by
    the winning tile itself (self-draw or discard) still counts as concealed**, as long as it
    was never claimed with an explicit call mid-hand. Implemented in
    `scoring/set-helpers.ts`'s `CombinedSet.concealed`: true for every set derived from
    `decomposeHand`'s concealed-tile decomposition (which includes the appended winning tile)
    and for a concealed kong; false only for an exposed meld (a pung/chow/kong actually
    claimed from a discard, or a promoted kong).
    **Superseded 2026-12-28 by #67:** a discard-completed pung is not concealed;
    a concealed hand remains a separate concept. The following is historical.
    Status: **provisional** — this is the common interpretation across most mahjong rulesets,
    but not a statement I found explicitly in the available MCR text. Revisit if a rulebook
    passage addressing this specific nuance turns up (e.g. while implementing fan #56/#62,
    which hinge on the same distinction).

12. **Greater Honors and Knitted Tiles (fan #20) — exact tile-composition rule**, resolved by
    rendering Appendix 1 page 29's worked example directly (image, not text extraction — the
    tile diagrams are pictures that `pdftotext` can't read). The example shows: all 7 distinct
    honors (E/S/W/N/Red/Green/White) + 7 suit singles split 3+2+2 across three DIFFERENT
    knitted sequences ({1,4,7}/{2,5,8}/{3,6,9}), one sequence per suit — e.g. Characters 1,7
    (2 of "1-4-7"), Dots/Bamboo covering the other two sequences. Implemented as: 14 distinct
    singles total (no pair, no melds — matches §3.7.2.2 shape 3), exactly 7 honors, and the
    remaining 7 suit tiles partitioned so each suit's ranks all share one knitted-sequence
    residue (`rank % 3`) and all three sequences are used across the three suits.
    Status: **the 7/7 honor-vs-suit split and the "3 different sequences, one per suit" rule
    are confirmed by the example**; the specific 3/2/2 per-suit count is *not* asserted as a
    fixed formula — only that specific example happens to use it — the implemented rule
    allows any non-empty per-suit split summing to 7, which is the more general reading both
    the text and the example support. Revisit if a cleaner example or additional worked case
    ever contradicts the "any non-empty split" assumption.

13. **Fan #45 (Last Tile Claim) and fan #46 (Out with Replacement Tile) textually overlap —
    confirmed in the rulebook's own summary table (§3.8.1 p.16, rendered directly as an image
    to check this precisely), not an extraction error.** Fan 45: "The last tile (of the game)
    discarded by another player." Fan 46's own text, verbatim: "Going out (making mahjong) off
    the discard which is the last tile in the game. Going out (making mahjong) on the
    replacement tile drawn after achieving a kong (not on a Flower replacement)." Fan 46's
    first clause is the *identical* condition as fan 45's entire definition. No exclusion
    between 45 and 46 is stated anywhere (unlike fan 44's explicit "points for Self-Drawn may
    not be combined" note, or fan 47's "points for Last Tile may not be combined" note).
    Implemented literally: both fans fire together whenever a discard win happens to be the
    literal last discard of the game (scoring 8+8=16 for that specific rare event), per
    `scoring/fans-8.ts`'s `detectLastTileClaim`/`detectOutWithReplacementTile`.
    **Superseded 2026-12-28 by #67:** the authorized 2014 Chinese text limits
    fan46 to a kong replacement draw. The following is historical.
    Status: **provisional** — this reads as a genuine rulebook redundancy (or an intentional
    double-award for a specific rare event) rather than a translation artifact, but no
    corroborating source was checked. Revisit if this combination ever looks wrong in practice
    (e.g. once the scorer is wired into live play and this scenario actually occurs).

14. **M2's final three point tiers (4/2/1) — the fan-scoring system is now 100% complete
    (81/81 fans have metadata; 78 have detectors — 43 and 81 are deliberate whole-scorer/
    settlement fallbacks, not per-fan detectors).** Several judgment calls made closing out
    this last stretch:
    - **A real architectural bug, found and fixed**: fans 6 (Seven Shifted Pairs), 7
      (Thirteen Orphans), and 19 (Seven Pairs) re-derived their shape from raw
      `concealedTiles` instead of checking `ctx.specialShape`/`ctx.decomposition`. Since
      `scoreHand` trials the *same* 14 tiles as several independent candidates (the special
      shape, plus every standard decomposition `decomposeHand` finds), an ungated detector
      could fire on a standard-decomposition candidate too, illegitimately stacking a
      pair-based fan onto sets that candidate is reading as chows/pungs instead — a direct
      violation of the Non-Separation Principle (§3.9.1.5). Surfaced once the 1/2-point
      tiers added chow/pair-based fans that could piggyback this way (Seven Shifted Pairs
      jumped from a clean 88 to 95). Fixed by gating all three on `ctx.specialShape`.
    - **Outside Hand (55)** implemented literally: every set (chow, pung, kong) *and* the
      pair must individually contain a terminal or honor tile — a chow only qualifies if it
      touches a terminal (1-2-3 or 7-8-9, not a middle run), a pung/kong/pair qualifies only
      if its own tile type *is* one (a pung is 3 identical tiles, so "contains" and "is" are
      equivalent for it).
    - **One Voided Suit (75)** implemented as *exactly* 2 suits used, not "at most 2" —
      a 1-suit hand is Half/Full Flush's territory instead. Not a direct rulebook quote;
      the alternate ("at most 2") reading would make this fan silently stack onto every
      Half/Full Flush hand too, which reads wrong. **Status: provisional.**
    - **Last Tile (58)**, **Prevalent Wind (60)** / **Seat Wind (61)** all need context the
      live engine doesn't populate yet (cross-table tile visibility; a prevailing/seat wind
      concept at all — `game-state.ts` has neither). Added as new optional `HandContext`
      fields (`isLastCopyOfItsKind`, `prevailingWind`, `seatWind`), same "declared now, wired
      from real game state later" pattern as the 8-point tier's win-circumstance fields.
    - **Edge/Closed/Single Wait (77/78/79)** — implemented properly, not approximated: added
      a `winningTile` context field, then for a given decomposition candidate, removed that
      tile from the hand and checked *all 34 standard tile types* against
      `isWinningHand` to count how many independently complete the pre-win 13 tiles. Each
      fan's own text includes "(not valid if waiting for more than one tile)" — this is
      exactly that check, not a simplification: only when exactly one type completes the
      hand does a shape get classified (pair-match → Single; middle-of-a-chow → Closed;
      the "3" of 1-2-3 or "7" of 7-8-9 specifically → Edge, since no tile exists on the far
      side of either). The one residual limitation: it evaluates one decomposition candidate
      at a time, consistent with how every other fan here works.
    - **Several new DERIVED exclusions** (same "not a literal rulebook quote, but a direct
      logical consequence" category as the earlier `[8,18]`/`[11,18]`/`[6,19]` entries),
      needed because this session introduced the first *generic, per-unit countable* fans
      (Dragon Pung 59, Double Pung 65, Mixed Double Chow 70, Concealed Kong 67, Melded Kong
      74) — each of which unavoidably also fires whenever a same-family *named exact-count*
      fan fires for the same physical sets: `[54,59]`, `[32,65]`, `[41,70]`, `[48,67]`,
      `[57,74]`, `[38,73]`. Also added `[28,71]`/`[28,72]` (Pure Straight trivially contains
      a Short Straight and a Two-Terminal-Chows sub-shape), `[56,80]` (Fully Concealed Hand
      requires self-draw by definition, same as Self-Drawn), and `[6,76]` (Seven Shifted
      Pairs can never include an honor tile — honors have no rank — so it's unconditionally
      also "No Honors").
    - **Fan 81 (Flower Tiles)** has no detector in `fans-1.ts`, same as Chicken Hand (43):
      it's scored via `settlement.ts`'s separate `flowerPoints`, never as a `basicPoints`
      fan match.

15. **8-point win-legality gate now enforced (M5) — cross-references item #7.** §3.9.1.1
    (p.18), exact quote: "when all its associated Fan are added, they must total at least 8
    points or more." Item #7 already confirmed flower points are excluded from this check;
    what was still missing, until M5, was the check itself — `moves.ts` only ever verified
    *structural* completeness (`isWinningHand`), never the point total, so a hand scoring 1-7
    points (Chicken Hand's 8-point fallback, fan 43, only fires when a hand would otherwise
    score exactly 0 named fans — not when it scores some small amount under 8) could be, and
    was, declared a legal win. Fixed via `scoring/derive-context.ts`'s
    `buildProspectiveScoreHandParams`/`MINIMUM_POINTS_TO_WIN`, wired into `moves.ts` at both
    advisory sites (`legalDiscardPhaseMoves`, `computeClaimOptionsForSeat`) and as a safety-net
    throw in `finalizeWin`. Proven with a fixture scoring exactly 4 points (Dragon Pung +
    Concealed Hand) that used to pass and is now correctly rejected.

## Non-rulebook additions (explicitly NOT sourced from mcr_EN.pdf)

15. **Shanten calculator (M4, `packages/engine/src/shanten.ts`)** — the three formulas
    below are standard mahjong-theory results (shanten-calculation literature), not derived
    from or citable to `mcr_EN.pdf`, which never discusses "how close to winning" as a
    structural concept. Recorded here explicitly so they are never later mistaken for a
    rulebook-sourced rule the way every other entry in this file is:
    - **Standard shape (4 sets + pair)**: `shanten = 8 - 2*(melds + S) - T - P`, where `S` =
      complete sets, `T` = partial sets (taatsu), capped so `melds + S + T <= 4`, and `P` = 1
      if a pair is reserved as the head. Verified against this repo's own `tenpaiWaitingOnC5`
      fixture and a battery of hand-built cases spanning shanten -1 through the theoretical
      max of 8.
    - **Seven Pairs**: `shanten = 6 - pairs + max(0, 7 - kinds)`.
    - **Thirteen Orphans**: `shanten = 13 - kinds - hasPair`.
    All three are cross-checked computationally against the already-rulebook-validated
    `isWinningHand` (M1) via a property test (`shanten <= -1 <=> isWinningHand`), so while the
    *formulas* are borrowed theory, their *behavior* is still validated against this project's
    ground truth, not just against each other.

16. **Defense/danger indicator (M5, `packages/engine/src/defense.ts`) — deliberately NOT
    rulebook-sourced, and not meant to be.** SPEC.md §9 frames this as a teaching heuristic
    ("teaches the defensive half of strategy"), not a rules mechanic, so `assessTileSafety`'s
    three signals (every opponent already discarded a tile → low risk; an opponent with 2+
    exposed melds concentrated in that tile's suit → high risk; nobody having discarded it yet
    this deep into the hand → medium/"untested") are common cross-variant mahjong strategy
    conventions, not MCR rules. In particular, the classic "genbutsu" safety read (a tile an
    opponent already discarded can't complete their hand) is a Japanese-mahjong furiten
    convention — MCR's own furiten status is genuinely unconfirmed in the available rulebook
    text (never addressed anywhere in `mcr_EN.pdf`), so this is presented in the UI as a
    heuristic signal, not a guarantee.
    **Furiten point resolved by #68, 2026-12-29:** treated as no such rule in MCR. The rating
    is no longer shown in the UI.

17. **Wall pointer model — CORRECTED, was wrong (Phase 8 live-wall investigation).** Kong
    replacement draws (concealed, added, claimed) and every flower replacement — including
    flower replacements that occur during the initial deal — come from the **back end** of the
    wall, not the front. **Status: CONFIRMED, unambiguous, cited twice**: §3.6.8 "How to Kong"
    (p.12) says so directly for kong replacements ("take a replacement tile from the back end
    of the wall"); §3.4.20 "Flower replacement ('Bu Hua')" (p.6) — a general glossary
    definition, not scoped to dealing — says the same for flowers, and is exercised again
    verbatim at §3.5.7 item 6 (p.11) for the deal-time flower check specifically. Ordinary turn
    draws and the initial deal's own primary tiles come from the front (§3.5.7 item 5, p.10,
    "clockwise from the break").

    Before this fix, `packages/engine/src/wall.ts`'s `Wall` was a single `{ tiles, drawIndex }`
    monotonic counter — every draw (deal, normal turn, AND every kong/flower replacement) came
    from the same front-advancing index. This was a genuine rules deviation in the engine, not
    merely a rendering gap: `moves.ts` silently drew every replacement from the wrong end.
    Fixed to `{ tiles, frontIndex, backIndex }`, two independent pointers; `drawTile`/
    `drawWithFlowerReplacement` now take an explicit `'front' | 'back'` end, and every call site
    in `moves.ts` passes the correct one. Confirmed behaviorally identical in every way that
    matters to scoring: `drawableRemaining` (`backIndex - frontIndex + 1`) still matches the
    old `tiles.length - drawIndex` count draw-for-draw, so fan 44 (Last Tile Draw), fan 45
    (Last Tile Claim), and fan 46 (Out with Replacement Tile) — which only depend on wall
    emptiness and action-log adjacency, never on which physical tile is drawn — fire on exactly
    the same turns as before. Full fan/scoring suite (246 tests) re-run after the fix with zero
    behavioral changes to any existing test's expectations.

    **Open (real, flagged, not resolved)**: the rulebook states the physical draw direction for
    the *initial deal* explicitly (§3.5.7 item 5, "clockwise from the break"), but never
    restates it for ordinary post-deal turn draws (§3.6.3 only says a player draws, not which
    direction along the wall). Continuing the same physical direction is a reasonable inference
    by continuity, used for Phase 8's rendering, but is not a directly quoted rule for the
    in-play case.

    **Rendering convention, not a rulebook rule**: this app's wall renders as one shared ring
    (top/bottom/left/right of the discard field), not four separate per-seat walls the way a
    physical table has them, and the engine models no real dice/break-point at all (a
    pre-shuffled array drawn sequentially is statistically identical to a dice-rolled break —
    nothing about fairness depends on simulating the roll). Phase 8's rendering anchors the
    break position to the current dealer's seat (`state.dealerSeat`, already tracked, already
    replay-safe, already rotates hand-to-hand per item #4), per §3.5.7 item 5's "counting from
    the right-hand end of the dealer's own wall" — the closest faithful mapping onto a single
    shared ring. The rulebook does not itself dictate a convention for a single shared ring, so
    this is documented here as an explicit UI decision, not a rules citation.

18. **Route-aware discard ranking, Stage 1 (`packages/engine/src/bots/policy.ts`'s
    `rankDiscards`/`computeRouteRegret`, KICKOFF-phase10-strategy-coach.md) — deliberately NOT
    rulebook-sourced.** Like item #15's shanten calculator, this is mahjong-strategy theory
    (a discard-ranking heuristic), not anything `mcr_EN.pdf` addresses — the rulebook defines
    what a legal/winning hand and its score are, never how a player *should* choose among legal
    discards. Two hand-tuned constants govern it, both named and commented in `policy.ts` as
    explicitly Stage-2-replaceable, not derived from theory:
    - `EARLY_GAME_MIN_SHANTEN = 3` — at or above this many shanten from tenpai, ranking
      considers which alternate hand-shape "routes" (Standard/Seven Pairs/Thirteen Orphans) a
      candidate discard keeps alive, not just raw outs; below it, ranking is exactly the
      pre-Stage-1 greedy rule (most outs, then honor/terminal-first, then fixed type order).
    - `VIABLE_ROUTE_SHANTEN_MARGIN = 1` — a route counts as "in play" this turn if the best any
      candidate discard could achieve for it is within this many shanten of the overall best
      achievable shanten.
    Both were picked and verified against this phase's own fixture hands (`hints.test.ts`,
    `policy.test.ts`), not by feel alone.

    **Self-play merge gate — INCONCLUSIVE, not confirmed either way (2026-08-03).** The doc's own
    merge gate (`bots/selfplay-compare.test.ts`, `SELFPLAY_COMPARE=1` — not part of the default
    suite) was actually run at the specified "several hundred seeds": 300 seeds, `newWins=122
    oldWins=142 draws=36`. This entry previously claimed the gate was "checked... per the doc's
    own merge gate" without citing that number — that was wrong; the number was never a pass.
    Read honestly, though, it is *not* a confirmed regression either: 264 decisive games, and
    under a null of "no real difference" (p=0.5 each) the expected split is 132/132 with sd ≈
    √(264 × 0.25) ≈ 8.1. 122 is (132 − 122) / 8.1 ≈ 1.2 sd below expectation, two-tailed p ≈ 0.22
    — well short of significant. The earlier pre-cap diagnostic cited above the constants
    (119 vs 145, same 300-seed scale) is ≈ 1.6 sd, also not significant on its own. Critically,
    the two runs are **not independent confirmations** of each other — same seed range, same
    engine, one is just the other with `MAX_UKEIRE_SACRIFICE_FOR_FLEXIBILITY` added — so they
    don't compound into stronger evidence of a real effect. Resolving this properly needs on the
    order of 2000 seeds — not yet run. See KICKOFF-phase10-strategy-coach.md's "State of play"
    section for the decision this blocks and what to do once a real number exists.

    **Third data point, 300 seeds, 2026-08-06 — still not the 2000-seed run this needs, reported
    honestly as a third underpowered sample, not a resolution.** Run at the tail end of an
    unrelated scoring-validation session (time-permitting work, explicitly no code changes made
    based on the result): `newWins=117 oldWins=132 draws=51 mixedWins=0`. 249 decisive games,
    expected split 124.5/124.5 under the null, sd ≈ √(249 × 0.25) ≈ 7.9. 117 is
    (124.5 − 117) / 7.9 ≈ 0.95 sd below expectation, two-tailed p ≈ 0.34 — the *weakest* signal
    of the three runs, individually. **Important caveat this run adds, not just repeats**: this
    test always sweeps seeds `0..SEED_COUNT-1` from zero, so all three 300-seed runs used the
    *exact same seed range* — this run is not a fresh independent sample of NEW seeds, it's a
    re-measurement of the same 300 hands under whatever `packages/engine` looked like at the
    time. Between the second run (2026-08-03) and this one, substantial unrelated scoring-engine
    work landed (this session's own Step 4/5 fixes, plus everything since) — `legalMoves`'s win
    detection and the shanten/route computations `rankDiscards` depends on both consume
    `scoreHand`'s output, so a changed engine can genuinely change how these exact same seeds
    play out, which is presumably why the tally differs from run 2 rather than reproducing it
    bit-for-bit. So this is a third measurement under a third distinct condition, not a third
    independent sample in the statistical sense — pooling it with the first two for a combined
    significance test would be invalid without accounting for that.

    **Honest read of all three together: neutral to slightly negative, not "no consistent
    signal."** All three runs land on the SAME side (`newWins < oldWins`) by a comparable
    magnitude (≈1.6, ≈1.2, ≈0.95 sd), and none individually clears conventional significance. A
    naive pool (treating all three as independent, which per the caveat above they are not) gives
    `newWins=358 oldWins=419` across 777 decisive games — (388.5 − 358) / √(777 × 0.25) ≈ 2.19 sd,
    two-tailed p ≈ 0.03, which WOULD cross p<0.05 if the independence assumption held. It doesn't
    fully hold (same seed range every time, two of three runs sharing one engine state), so this
    pooled figure is illustrative of "the direction keeps repeating," not a valid combined test —
    treat it as a reason to actually run the real 2000-fresh-seed test, not as a substitute for
    it. **Still no code changed based on any of this** at the time it was written — see the
    revert below, decided the same day on the strength of these three runs together.

    **REVERTED, 2026-08-06 — the negative branch of this item's own decision tree
    (`KICKOFF-phase10-strategy-coach.md`).** Three self-play runs now exist, all 300 seeds:
    `oldWins=145 newWins=119` (pre-cap diagnostic), `oldWins=142 newWins=122` (the doc's own
    merge gate, actually run), `oldWins=132 newWins=117` (the third run above). **Every run lands
    on the same side — the regret-aware ranking has never once shown newWins >= oldWins, the
    doc's own stated bar for keeping it — and none individually reaches significance.** Per the
    reasoning above, the three are not independent samples (shared seed range 0-299 throughout;
    runs 2 and 3 additionally share engine state with each other more than with run 1), so this
    is NOT "three failed attempts to prove a regression" — it's better read as "the ranking has
    had three chances, under three different conditions, to show a real benefit, and has not
    shown one in any of them." That is the basis for reverting: not a confirmed-significant
    regression, but an unvalidated constant with zero supporting evidence across every
    opportunity it's had to produce any, kept in production code making real bot/hint decisions.
    Reverted `rankDiscards` (`bots/policy.ts`) to the pre-Stage-1 greedy comparator
    (`legacyDiscardCompare` alone) — removed `computeRouteRegret` and its two ranking-side
    constants (`EARLY_GAME_MIN_SHANTEN`, `MAX_UKEIRE_SACRIFICE_FOR_FLEXIBILITY`) from that file
    entirely. **Display-side Stage 1 work is explicitly KEPT, per the doc's own reasoning that
    it — not the ranking — is what actually fixed the reported problem**: `evaluateDiscards`'
    per-candidate routes, `BestMoveHint`'s structured output, confidence, alternatives, and both
    rebuilt tabs all still work exactly as before. This required relocating (not deleting)
    `computeRouteRegret` and `VIABLE_ROUTE_SHANTEN_MARGIN` from `policy.ts` into `hints.ts` —
    the KICKOFF doc's own claim that "`hints.ts`'s features/routeTable computation doesn't
    depend on `rankDiscards`' comparator logic itself" was correct in spirit but understated in
    practice: `hints.ts` imported `computeRouteRegret`/`VIABLE_ROUTE_SHANTEN_MARGIN` from
    `policy.ts` directly, for confidence/alternatives/route-viability, not merely
    `evaluateDiscards`' routes — a real code dependency the split had to account for, found by
    attempting the revert and reading the actual import graph, not by re-trusting the doc's own
    prediction. Both fixture tests asserting the old regret-aware recommendation (`kickoffLiveHand`
    in `hints.test.ts`) were updated to the new, correct, greedy recommendation (a 2C, exactly the
    pre-Stage-1 answer) rather than deleted — the route table still correctly shows Standard and
    Seven Pairs both structurally alive regardless of which tile is recommended, since viability is
    judged against the best any candidate could achieve, not the recommended candidate alone; this
    is the concrete case for "the coach shows the flexibility, the bot doesn't need to enforce it."
    Full engine + UI suites green (packages/engine 445 passed/1 skipped; packages/ui 395 passed),
    typecheck clean, both packages.

    **A properly-powered run remains available if this question is ever reopened**: 2000 seeds, a
    FRESH seed range (not `0..1999` from the same generator, which would just re-run seeds 0-299
    yet again as a prefix — pick a disjoint range or add a seed-offset parameter to
    `selfplay-compare.test.ts`), and a raised test timeout (the current hardcoded 20 minutes fits
    ~300 seeds at ~1.5s/seed; 2000 needs roughly 50 minutes). None of that was done here — this
    session's third run stayed at 300 seeds specifically because the timeout couldn't be changed
    without editing the test file, which was out of scope for a "report honestly, change no code"
    request.

    **Downstream effect on Stage 2's own premise** (this item's original text, still accurate):
    with Stage 1's ranking now confirmed-negative-in-direction (not confirmed-significant, but
    never once positive either) rather than merely unresolved, Stage 2's depth-2 evaluation
    ("flexibility falls out of the arithmetic instead of a penalty constant") is now THE thing
    being bet on to make route-awareness pay for itself in bot play — see
    `KICKOFF-phase10-strategy-coach.md`'s updated state-of-play. Stage 2 itself was not started
    this session.

19. **Validation harness Stage 1 (`KICKOFF-validation-harness.md`) — the PyMahjongGB cross-check
    now exists and has been run for real (2026-08-05).** 1200 hands generated (seed range: run
    seed `20260805`, per-hand seeds derived from it via the engine's own `mulberry32`/`nextSeed`;
    52 hand-crafted "targeted" cases plus 1148 random cases across the standard/seven-pairs/
    thirteen-orphans shapes — see `validation/README.md` for the exact rerun command),
    scored by both this engine's `scoreHand` and PyMahjongGB 1.3.0, compared at both the
    points level and the exact fan-multiset level (`validation/compare.py`). **This is the
    first number CLAUDE.md's scoring-validation rule can point to; see item below restoring
    that rule to a truthful state.**
    - **Coverage: 77/81 fans exercised at least once.** The 4 uncovered are fan 81 (Flower
      Tiles — out of scope by design, every generated case has `flowerCount: 0` since
      `scoreHand` never takes one) and fans 20/34/35 (Greater/Lesser Honors and Knitted
      Tiles, Knitted Straight) — a genuine, newly-found engine gap, not a generator
      shortfall: see the next bullet.
    - **NEW real bug, more severe than item #6's "not yet implemented" framing suggested:
      `decomposeHand` has no notion of a "knitted" set at all**, so `isWinningHand` returns
      `false` for every hand fans 20/34/35 require — a player could never even legally
      declare such a hand won (`moves.ts`'s win-legality gate calls `isWinningHand`
      directly), and `scoreHand` returns `{fanMatches: [], basicPoints: 0}` for one, not even
      Chicken Hand's 8-point floor. The three fans' own detector functions are correctly
      implemented and unit-tested (`fans-24.test.ts`/`fans-12.test.ts`) — the gap is entirely
      in candidate generation never producing a matching `HandContext` for the detectors to
      run against, meaning they are currently dead code. Permanent fixture:
      `packages/engine/src/win-detection.test.ts`'s "KNOWN BUG" `describe` block (two cases:
      a valid Knitted Straight and a valid Greater Honors and Knitted Tiles hand, both
      asserting `isWinningHand(...) === false`, which is the wrong answer). **Not fixed here**
      per this phase's "no game logic changes" scope — tracked below.
    - **Six confirmed engine bugs, each a missing entry in `exclusions.ts`'s Non-Repeat table,
      found by cross-referencing PyMahjongGB's own suppression logic
      (`fan_calculator.cpp`'s `adjust_fan_table`) fan-by-fan.** Each has a permanent fixture in
      `packages/engine/src/scoring/exclusions.test.ts` (plus one in `fans-2.test.ts` for the
      Tile Hog case, which is a detector bug rather than a missing exclusion) asserting the
      current wrong `areExclusive(...) === false`; the fix (adding the pair, or for Tile Hog,
      correcting the chow-handling) is separate follow-up work, not done in this phase. 1200-hand
      occurrence counts (a hand can trip more than one):
      - 113x — Fully Concealed Hand (56) should be excluded by any fan whose own definition
        already requires full concealment: Nine Gates (4) and Four Concealed Pungs (12)
        explicitly (PyMahjongGB's own comment: "把不求人修正为自摸" — "correct Fully Concealed
        Hand to Self-Drawn"), plus Seven Shifted Pairs (6), Seven Pairs (19), and Thirteen
        Orphans (7) implicitly (PyMahjongGB's special-shape path never calls the function that
        sets Fully Concealed Hand at all). Missing: `[4,56]`, `[6,56]`, `[7,56]`, `[12,56]`,
        `[19,56]`.
      - 90x — Prevalent Wind (60) / Seat Wind (61) should exclude Pung of Terminals or Honors
        (73) for the *same physical wind pung* — PyMahjongGB never double-awards it. Missing:
        `[60,73]`, `[61,73]`.
      - 78x — **Tile Hog (64) detector bug, not a missing exclusion.** `detectTileHog`
        (`fans-2.ts`) sums a meld's contribution as `meldTileTypeId(meld)` (the chow's *lowest*
        tile) `+= meld.tiles.length`, which is correct for a pung/kong (all tiles really are
        that one type) but wrong for a chow: it attributes all 3 of the chow's *different*
        tiles to a single count bump on the low tile's type instead of crediting each of the
        3 distinct types +1. A real Tile Hog spanning an exposed pung plus an adjacent exposed
        chow is silently missed.
      - 52x — All Simples (68) / Pure Terminal Chows (13) should exclude No Honors (76) — the
        same pattern our table already has for 8 *other* fans ([8,76] etc.), just missed for
        these two. Missing: `[68,76]`, `[13,76]`.
      - 31x — Out with Replacement Tile (46) should exclude Self-Drawn (80) — its own
        definition requires self-draw (PyMahjongGB: "杠上开花不计自摸"), same pattern as the
        already-present `[44,80]`. Missing: `[46,80]`.
      - 1x — All Green (3) currently has **zero** exclusion entries at all; should exclude Half
        Flush (50) and One Voided Suit (75) (PyMahjongGB: "绿一色不计混一色、缺一门"). Missing:
        `[3,50]`, `[3,75]`.
    - **One confirmed point-value divergence, not yet triaged against the rulebook.** Fan 48
      "Two Concealed Kongs": `registry.ts` lists it at 8 points in its own tier (cited to
      §3.8.1); PyMahjongGB's `fan_value_table` lists the identically-named fan at 6 points,
      grouped with All Pungs/Half Flush/Mixed Shifted Chows/All Types/Melded Hand/Two Dragons
      Pungs. Recorded in `validation/fan-map.json`'s `_pointValueDivergence` note and filed
      `their_bug` in `validation/allowlist.py` provisionally (our own registry cites a
      rulebook section already; PyMahjongGB is "a second opinion, not an oracle" per
      `KICKOFF-validation-harness.md` 1e) — **genuinely needs a `rules-lawyer` pass against
      §3.8.1's table directly before either side is trusted over the other.**
    - **One genuine rulebook ambiguity, now backed by independent-implementation evidence —
      item #11 above.** PyMahjongGB marks a pung as *exposed* for scoring whenever it's
      completed by a discard or robbed-kong win (not a chow) — the common "a triplet completed
      by ron isn't concealed" convention from other mahjong families
      (`fan_calculator.cpp`: "点和的牌张，如果不能解释为顺子中的一张，那么将其解释为刻子，并标记这个
      刻子为明刻"). Item #11's provisional ruling says the opposite. This was, by a wide
      margin, the single largest source of mismatches in the 1200-hand run (96 hands
      classified `ambiguity`, plus it's the majority contributor inside several of the
      `our_bug` counts above via interaction — e.g. downgrading Four Concealed Pungs to Three
      Concealed Pungs also changes which Non-Repeat suppression applies). **Per
      `KICKOFF-validation-harness.md` 1e's explicit instruction, item #11's ruling is NOT
      changed here without a rulebook citation** — this entry exists so the evidence is on
      record for whoever revisits it. Still provisional.
    - **180 of 1200 hands (15%) remain genuinely unclassified** — mostly combinations of the
      root causes above (e.g. a hand hitting both the concealment ambiguity AND a missing
      Fully-Concealed-Hand exclusion simultaneously isn't caught by either classifier pattern
      alone) plus at least one more not-yet-isolated interaction involving Outside Hand (55)
      that a `targeted-1-big-four-winds` case surfaced but wasn't chased to a root cause.
      Tracked as follow-up, not swept under the rug — see `validation/compare.py`'s own
      `--json-report` output for the full list, reproducible from `runSeed=20260805`.
    - **`CLAUDE.md`'s scoring-validation rule restored to a truthful, satisfiable state** (was
      unconditionally unsatisfiable since it was written — see that file's own updated wording
      and `validation/README.md` for how to rerun).

20. **Knitted-tile shapes (fans 20/34/35) are now reachable — item #19's bug fixed, 2026-08-05.**
    `win-detection.ts` gained `isHonorsAndKnittedTiles` (the shared shape behind fans 20/34: 14
    distinct single tiles, no pair, no melds — honor count 5/6/7, suit tiles partitioned across
    the 3 suits with each suit's ranks sharing one knitted sequence and all three sequences
    used) and `knittedStraightRemainders` (fan 35: the 9-tile knitted pattern stands in for 3 of
    the standard 4 sets, decomposing whatever's left via the same core search `decomposeHand`
    already used — extracted into `decomposeWithSetsNeeded` so both share one implementation).
    Both are wired into `isWinningHand` and `scoreHandDetailed`'s candidate generation. Tile
    compositions implement item #6's shape-4 recognition and item #12's Greater-Honors split
    exactly as already ruled there; no new tile-composition ruling was needed for fans 20/34.
    - **Fan 35's structure verified directly against `mcr_EN.pdf` via `rules-lawyer` before
      implementing** (not from the pre-existing `fans-12.ts` code comment alone, per CLAUDE.md's
      "never implement from memory" rule — that comment turned out to be correct, but it hadn't
      been independently re-checked since it was written). **§3.8.1 p.15 and Appendix 1 p.34,
      exact quote**: "A special Straight which is formed not with standard chows but with 3
      different Knitted sequences. For example, 1-4-7 of Dots, 2-5-8 of Characters, and 3-6-9 of
      Bamboos - but not necessarily in this order." Confirmed as the pair+extra-set shape (NOT
      fan 20/34's no-pair 14-singles shape) by: (a) the text itself calling it "a special
      Straight" — the rulebook's term for a set-based shape (fan 28 Pure Straight, fan 39 Mixed
      Straight), never used for the no-pair shapes; (b) fans 20/34's own text explicitly says
      "singles" and fan 35's never does; (c) Appendix 1 p.34's three worked examples, one
      captioned "Combined with Tile Hog" (fan 64) — Tile Hog requires a repeated tile type
      appearing outside a Kong, structurally impossible under a no-duplicate 14-distinct-singles
      shape, so the example alone rules out the no-pair reading.
    - **Real bug found and fixed in the SAME pass, before it ever shipped**: 7 existing fan
      detectors trusted `allSets(ctx.melds, ctx.decomposition)` to represent the hand's complete
      4-set picture — true for every candidate type that existed before this fix, but violated
      by the new Knitted Straight candidate (whose `decomposition` covers only the 0-1 real sets
      left over after the 9 knitted tiles are set aside; the other 3 "sets" are invisible to
      `allSets()`). Detectors making a universal claim across `sets` (`.every(...)` or an
      equivalent loop) without first checking `sets.length === 4` would pass vacuously or
      incompletely on the short list. Found by a full audit of every `allSets(` call site in
      `scoring/fans-*.ts`, confirmed live via the validation harness (`targeted-35` scored a
      spurious "All Terminals and Honors" before the fix). Fixed by adding the same
      `sets.length !== 4` guard the safe detectors already used, to: `detectAllChows` (63,
      fans-2.ts), `detectOutsideHand` (55, fans-4.ts), `detectAllPungs` (49, fans-6.ts),
      `detectAllFives` (31, fans-16.ts), `detectAllEvenPungs` (21, fans-24.ts),
      `detectAllTerminalsAndHonors` (18, fans-32.ts), `detectAllTerminals` (8, fans-64.ts) and
      `detectAllHonors` (11, fans-64.ts) — **committed separately from this item** (its own
      commit, so it can be reverted alone if the guard pattern ever turns out wrong) even
      though it was found and fixed in the same working session. Every one of these guards is
      a structural no-op for every pre-existing candidate type (their `sets.length` was already
      always 4) — confirmed by the full 430-test engine suite staying green with zero
      behavioral change to any existing fixture. Regression test: `score-hand.test.ts`'s "does
      not let a Knitted Straight hand falsely trigger whole-hand-universal fans".
    - **Reaches the player, not just the scorer — verified end-to-end.** `moves.ts`'s
      `legalDiscardPhaseMoves`/`computeClaimOptionsForSeat` (the sole gate behind both
      `TurnActionPrompt`'s "Declare win" button and `ClaimPrompt`'s "Win" button) call
      `isWinningHand` directly with no other wiring needed — both UI prompts are driven purely
      by `legalMoves`, so the win-detection.ts fix propagates automatically. Added UI-level
      tests for both paths: `TurnActionPrompt.test.tsx`'s "offers a self-drawn win on a Knitted
      Straight hand" and `ClaimPrompt.test.tsx`'s "offers a win when a discard completes a
      Knitted Straight hand".
    - **Harness re-run after the fix**: coverage rose from 77/81 to **80/81** — the only fan
      still uncovered is #81 (Flower Tiles), out of scope by design (§19). Added 3 new targeted
      generators (`targeted-20/34/35`) to `validation/`'s harness itself, which had been
      deliberately skipping these fans pending exactly this fix. `targeted-20` (Greater Honors)
      scores an EXACT match against PyMahjongGB (24 pts both sides). `targeted-35` (Knitted
      Straight) also scores an exact match (15 pts: fan 35 + Concealed Hand + Pung of Terminals
      or Honors on both sides) — direct confirmation that App.1 p.35's Example 3 caption
      ("Combined with... Pung of Terminals or Honors") is correctly implemented.
      `targeted-34` (Lesser Honors) does NOT match — see the next two `ambiguity`/`their_bug`
      findings below, both new.
    - **Historical finding, reversed by item #62 (2026-12-26):** PyMahjongGB's `calculate_honors_and_knitted_tiles`
      additionally sets `KNITTED_STRAIGHT` whenever `LESSER_HONORS_AND_KNITTED_TILES` fires AND
      the hand's suited-tile count is exactly 9 (`if (numbered_cnt == 9) { fan_table[
      KNITTED_STRAIGHT] = 1; }`) — i.e. it stacks fan 35 onto ANY 5-honor/9-suit Lesser Honors
      hand, even though that hand has no pair and no extra set at all (the no-pair 14-singles
      shape, not fan 35's shape). Not supported by §3.8.1/App.1 p.34's text (see above) — filed
      `their_bug` in `validation/allowlist.py`, not implemented at the time. Direct reinspection
      of Appendix 1 p.34, fan 34's third worked example explicitly lists Knitted Straight
      together with Lesser Honors and Knitted Tiles for the nine-suited/five-honor shape.
      That worked example controls this case; the pair-plus-set inference here was too broad.
      The engine now awards the combination and the obsolete allowlist entry is removed (#62).
    - **New evidence for the already-provisional item #13**: the same `targeted-34` case's win
      circumstance happened to land on a plain last-discard win, and our engine's fan 46 (Out
      with Replacement Tile) fired alongside fan 45 (Last Tile Claim) per item #13's reading —
      but PyMahjongGB's `adjust_by_win_flag` gates fan 46 ONLY on `WIN_FLAG_ABOUT_KONG`, a
      completely separate flag from `WIN_FLAG_WALL_LAST` (which alone drives fan 44/45), and
      never stacks 46 onto a plain last-discard win. Item #13 already said "revisit if this
      combination ever looks wrong in practice" — recorded here as that revisit. Still
      provisional; not changed without a direct rulebook citation resolving the overlap either
      way. Filed `ambiguity` in `validation/allowlist.py`.
    - **Harness classifier improved in the same pass**: `validation/allowlist.py`'s
      `classify_mismatch` now peels off every recognized pattern from a mismatch's fan-name diff
      iteratively (not just checking one family at a time), so a hand tripping two independent
      known causes at once — like `targeted-34` above — gets a composed classification instead
      of falling through to unclassified. **This is re-attribution, not resolution**: the 126
      hands that moved out of "unclassified" (181 → 55) were already-mismatched hands that the
      simpler single-family classifier couldn't explain; none of them are newly fixed, and no
      engine behavior changed in this step — only which citation(s) a mismatch is filed under.
    - **A real misattribution this exact change caught, worth recording precisely**: item #19's
      "31x — Out with Replacement Tile should exclude Self-Drawn (missing `[46,80]`)" count was
      wrong from the moment it was written, not a regression introduced by the classifier
      change. The old single-family check (`all_diff_names <= {"Out with Replacement Tile",
      "Self-Drawn"}`) matches a diff of size 1 just as trivially as size 2, so every one of
      those 31 hands — confirmed by direct query, all 31, zero exceptions — was actually a bare
      `{"Out with Replacement Tile"}` diff: item #13's overlap (fan 45/46 both firing on a plain
      last-discard win), not a `[46,80]` Self-Drawn double-count at all. The new peeling
      classifier checks item #13's narrower pattern first and correctly reclassifies all 31 as
      `ambiguity`; the `[46,80]` `our_bug` citation now has **zero** confirmed occurrences in
      this 1200-hand sample (verified directly against the current run, not inferred). **This
      does not mean `[46,80]` is not a real bug** — `fan_calculator.cpp`'s "杠上开花不计自摸" is
      still a direct, unambiguous statement that PyMahjongGB excludes fan 80 whenever fan 46
      fires, and `exclusions.test.ts`'s fixture for it stands on that source-level evidence
      regardless of sample luck — it means this specific 1200-hand/seed-20260805 sample has
      never yet produced a hand that isolates `[46,80]` cleanly from item #13's overlap (would
      need a hand where BOTH fan 46 fires AND our engine's Self-Drawn detector separately fires
      alongside it, on a kong-replacement self-draw specifically — `targeted-46-out-with-
      replacement`'s own case doesn't isolate it either, see that generator). Before fixing
      `[46,80]` in Step 3, re-verify this specific citation empirically rather than trusting the
      family definition alone — the family as currently written is technically correct (a real
      bug) but has not been seen in isolation, only in a form that reads as something else.

21. **Fan 48 "Two Concealed Kongs" point value — CONFIRMED 8 points, `registry.ts` was already
    correct.** Resolved via the same `rules-lawyer` pass as item #20. **§3.8.1 p.16** (summary
    table, the "8" tier spanning fans 43-48: Chicken Hand, Last Tile Draw, Last Tile Claim, Out
    with Replacement Tile, Robbing The Kong, **Two Concealed Kongs**) and **Appendix 1 p.37**
    ("8-Point Fan" section, fan 48's own heading and worked example) both independently state 8
    points, matching `registry.ts` exactly. PyMahjongGB's 6-point figure describes the
    rulebook's ACTUAL 6-point tier (fans 49-54: All Pungs, Half Flush, Mixed Shifted Chows, All
    Types, Melded Hand, Two Dragons Pungs — a real 6-point group, just for different fans) — a
    mismap on PyMahjongGB's side, not a rulebook ambiguity. **No engine change** — `registry.ts`
    stands as-is. Filed `their_bug` in `validation/allowlist.py` with this citation, replacing
    the earlier provisional filing from item #19.

22. **Step 3, fix 1/6: Prevalent Wind (60) / Seat Wind (61) now exclude Pung of Terminals or
    Honors (73) — `[60,73]`/`[61,73]` added to `exclusions.ts`.** Same "named exact-count
    wind/honor fan implies the generic per-unit Pung of Terminals or Honors fan" pattern already
    present in the original rulebook-transcribed table for fans 1/4/8/9/11/18 and the derived
    entry for fan 38 (§3.9.1.5's Non-Repeat Principle: "when a fan is inevitably implied or
    included by another fan, both fan may not be scored") — a Prevalent Wind or Seat Wind pung
    is, by definition, also a wind pung, which trivially satisfies 73's per-pung count for that
    same physical pung. Not a literal quote in either fan's own rulebook text (derived, like
    [38,73]). Evidence this was actually missing: PyMahjongGB's `fan_calculator.cpp` never
    double-awards a wind pung already claimed by the seat/prevalent-wind check in
    `adjust_by_packs_traits` (see the fixture's own comment in `exclusions.test.ts` for the exact
    empirical case). Fixture: `exclusions.test.ts`'s two `it` blocks in the "KNOWN BUG — missing
    exclusion pairs" describe, both flipped `toBe(false) // SHOULD be true` → `toBe(true)`.
    **Harness re-run (1200 hands, seed 20260805, regenerated so `ours` reflects the fix):**
    `our_bug` total 449 → 376 (−73, all ex-`[60,73]`/`[61,73]` hands either now match PyMahjongGB
    exactly or fall through to the item #11 concealment ambiguity alone); `ambiguity` 137 → 156
    (+19, hands that used to combine this bug with item #11's ambiguity now show the ambiguity
    alone); `their_bug` unchanged at 6; **unclassified unchanged at 55** (no new mismatches
    introduced); coverage unchanged at 80/81. Full engine suite green (430 passed, 1 skipped).

23. **Step 3, fix 2/6: Fully Concealed Hand (56) now excluded by five fans that already
    structurally require full concealment — `[4,56]`/`[6,56]`/`[7,56]`/`[12,56]`/`[19,56]`
    added to `exclusions.ts`.** Nine Gates (4), Seven Shifted Pairs (6), Thirteen Orphans (7),
    Four Concealed Pungs (12), and Seven Pairs (19) can each never contain an exposed meld by
    their own definition, so a self-drawn win on any of them was double-scoring the concealment
    itself as both the named fan's value and Fully Concealed Hand's 6pts on top — same
    Non-Repeat Principle (§3.9.1.5) shape as item #22 and the existing `[56,80]` derived entry.
    Not a literal quote in any of the six fans' own rulebook text. Evidence: PyMahjongGB's
    `adjust_fan_table` explicitly downgrades Fully Concealed Hand to plain Self-Drawn for Nine
    Gates and Four Concealed Pungs ("把不求人修正为自摸"), and its special-shape scoring path
    never calls the self-drawn-concealment setter at all for the other three, so 56 can
    structurally never fire for those either. Fixture: `exclusions.test.ts`'s "Fully Concealed
    Hand should be excluded..." describe (renamed from "KNOWN BUG — ..." now that it's fixed),
    all five `it` blocks flipped to `toBe(true)`. **Harness re-run:** `our_bug` 376 → 286 (−90);
    `ambiguity` unchanged at 156; `their_bug` unchanged at 6; **unclassified unchanged at 55**;
    coverage unchanged at 80/81. Full engine suite green (430 passed, 1 skipped).

24. **Correction to item #22: Prevalent/Seat Wind vs Pung of Terminals or Honors needed a
    set-level fix in the detector, not a whole-fan `exclusions.ts` entry — the `[60,73]`/
    `[61,73]` pairs are now REMOVED.** Found while re-running the harness after item #22 landed:
    of the mismatches still citing that family, most had a diff of `{'Pung of Terminals or
    Honors'}` alone, with NO wind fan present — a symptom the family's loose name-overlap check
    (`remaining & family`) shouldn't have been claiming credit for. Direct inspection (seed
    601187264) showed why: our engine scored `{Three Concealed Pungs, All Pungs, Dragon Pung,
    Prevalent Wind, Seat Wind, One Voided Suit, Self-Drawn}` — missing `Pung of Terminals or
    Honors` entirely — while PyMahjongGB scored the same set PLUS `Pung of Terminals or Honors:
    1`, alongside Prevalent Wind and Seat Wind, not instead of them. Fan 73 is a **countable**
    per-unit fan (one `FanMatch` with an aggregated count across every qualifying pung in the
    hand); `resolveFanConflicts` drops a whole `FanMatch`, not a per-set contribution — so the
    `[60,73]`/`[61,73]` pairwise entries were zeroing out fan 73's ENTIRE count (including
    credit for the hand's fourth, unrelated terminal pung) whenever a wind pung was merely
    *present*, not just excluding the one physical pung that actually overlaps.
    **rules-lawyer consulted** (full transcript context: fan 73's own text, "A Dragon pung
    scores 2 points instead," is the only on-point precedent for how this fan resolves overlap,
    and it does so per physical set — confirmed by App.1 p.38's fan 57 example 1, which scores
    Dragon Pung AND Pung of Terminals or Honors side-by-side in the same hand for two different
    physical pungs). No rulebook passage states the Prevalent/Seat Wind exclusion's granularity
    directly (same "derived, not a literal quote" status as before), but fan 73's own dragon
    clause is the closest analogous case and it is unambiguously set-level. **Fix:**
    `detectPungOfTerminalsOrHonors` (`fans-1.ts`) now excludes any set whose `typeId` matches
    `ctx.prevailingWind`/`seatWind` from its own count — by construction, the same way it already
    excludes dragon pungs — instead of relying on a table-level exclusion. `exclusions.ts`'s
    `[60,73]`/`[61,73]` entries removed with a comment explaining why they don't belong there.
    `exclusions.test.ts`'s two fixtures rewritten to assert `areExclusive(60,73)`/`(61,73)` are
    `false` (a documented non-pair, not a bug), with new fixtures added to `fans-1.test.ts`
    covering: an unrelated terminal pung still counts alongside an excluded wind pung; the
    seat-wind case; and a "double wind" pung (matches both prevailing AND seat wind at once)
    excluded exactly once, not double-subtracted. Also removed the now-obsolete
    `[60,73]`/`[61,73]` entry from `validation/allowlist.py`'s `OUR_BUG_FAMILIES` — it was still
    catching 1 residual mismatch under a stale citation after this fix landed; that mismatch now
    correctly falls through to unclassified instead of being hidden behind a closed bug's name.
    **Harness re-run:** `our_bug` 191 → 121 (a further **−70** beyond item #22's own reported
    delta, confirming the whole-fan-drop mechanism was itself causing new mismatches, not just
    failing to fix old ones); `ambiguity` 156 → 195 (+39); `their_bug` unchanged at 6;
    unclassified 54 → 55 (+1, the one hand that was falsely claimed by the now-removed stale
    citation, now honestly reported as needing real triage); coverage unchanged at 80/81. Full
    engine suite green (433 passed, 1 skipped — 3 new fixtures added).

25. **Step 3, fix 3/6: Tile Hog (64) now correctly counts a chow's 3 distinct tile types
    individually, instead of misattributing all 3 to the chow's low tile.** `detectTileHog`
    (`fans-2.ts`) used to add `meld.tiles.length` to `counts[meldTileTypeId(meld)]` for every
    meld — correct for a pung/kong (all physical tiles really share one type) but wrong for a
    chow, where `meldTileTypeId` returns only the low tile's type (`meld.ts`'s "typeId =
    tiles[0]" convention, deliberately used elsewhere for representing a chow AS one set) — so a
    hand with an exposed pung of a tile PLUS an exposed chow starting at that same tile (a
    genuine 4th physical copy, real Tile Hog) silently read as 6 copies of the pung's type and
    never hit the `=== 4` check. Fixed by crediting each meld tile's own type individually via
    `typeIdOfInstance`, only using `meldTileTypeId` for the (correct, pung/kong-only) kong-type
    check. Not a rulebook ambiguity — a straightforward implementation bug; evidence was
    PyMahjongGB's cross-check (the single largest `our_bug` bucket, ~78-87 hands depending on
    which other fixes had already landed). Fixture: `fans-2.test.ts`'s Tile Hog describe, its
    "BUG: misses..." `it` renamed and flipped `toEqual([])` → `toEqual([{ fanId: 64, count: 1
    }])`. **Harness re-run (isolated: before/after this fix alone, both against the item #23
    baseline, before item #24's wind correction):** `our_bug` 286 → 191 (−95); unclassified 55 →
    54 (−1); `ambiguity`/`their_bug` unchanged; coverage unchanged at 80/81. Full engine suite
    green (430 passed, 1 skipped — no new tests, existing fixture flipped in place).

26. **Step 3, fix 4/6: All Simples (68) and Pure Terminal Chows (13) now exclude No Honors
    (76) — `[68,76]`/`[13,76]` added to `exclusions.ts`.** Both fans are flat (whole-hand
    condition, not countable) — All Simples (no terminal or honor tiles) and Pure Terminal Chows
    (one suit's 1-2-3 and 7-8-9 chows only) each structurally can never include an honor tile, so
    a hand satisfying either was double-scoring "no honors" as both the named fan's value and No
    Honors's 1pt on top — same shape as the 8 other already-present `[X,76]` entries (8, 22, 25,
    26, 27, 29, 36, 37, 63), just missed for these two when the table was transcribed. Unlike
    item #24's fan 73 case, both 76 and its excluding fans here are flat, so a whole-fan
    `exclusions.ts` entry is architecturally correct (no partial-credit-loss risk). Evidence:
    PyMahjongGB's `fan_calculator.cpp`, `"断幺不计无字"` ("All Simples doesn't count No Honors").
    Fixture: `exclusions.test.ts`'s two `it` blocks (moved out of the "KNOWN BUG" describe into
    their own, since fixed), flipped to `toBe(true)`. **Also removed a now-stale
    `OUR_BUG_FAMILIES` entry** from `validation/allowlist.py` (same pattern as item #24's
    cleanup): its frozenset was just `{"No Honors"}`, loose enough to keep claiming credit for 2
    residual mismatches after this fix landed. Direct inspection showed those 2 are a genuinely
    **different, still-open gap**: All Even Pungs (21) and All Fives (31) each also structurally
    exclude No Honors (both are pungs of numbered tiles only) but were never given `[21,76]`/
    `[31,76]` entries either — noted below as new follow-up, not fixed here (out of Step 3's
    original 6-bug scope). **Harness re-run:** `our_bug` 121 → 50 (−71, includes both this fix
    landing and the stale-family cleanup); unclassified unchanged at 55 (the 2 newly-honest
    hands are counted in the family-cleanup step below, not this one); coverage unchanged at
    80/81. Full engine suite green (433 passed, 1 skipped).

27. **New bug found while verifying item #25's Tile Hog fix — NOT one of Step 3's original 6:
    `detectTileHog` only ever reports count 1, even when TWO separate tile types are each
    hogged in the same hand.** `detectTileHog`'s loop does `return [{ fanId: 64, count: 1 }]` on
    the *first* qualifying type it finds instead of continuing to tally every qualifying type.
    PyMahjongGB scores this fan per qualifying type (cross-check evidence: several hands score
    `'Tile Hog': 2` on PyMahjongGB's side against our `count: 1`, e.g. seed 1823602851 — a hand
    with two independently-hogged tile types). **Fixture added, NOT fixed yet** (fixture-first
    per CLAUDE.md): `fans-2.test.ts`'s Tile Hog describe, new `it` "BUG: only counts the first
    tile-hogged type, not every qualifying type" asserts the current (wrong) `count: 1` for a
    hand with two hogged types; fix should make it `count: 2`. `validation/allowlist.py`'s
    `OUR_BUG_FAMILIES` entry for `"Tile Hog"` repointed to this new citation (the old
    chow-miscounting citation it used to describe is item #25, already fixed — reusing the same
    frozenset for a different citation was deliberate, not an oversight; see the entry's own
    comment). Item #25's fixture (the chow-miscounting bug) stays fixed and green — this is a
    separate, additional gap in the same detector, not a regression of that fix. Tracked below
    as new follow-up, not part of Step 3 proper — out of the originally authorized scope for
    this pass.

28. **Step 3, fix 5/6: Out with Replacement Tile (46) now excludes Self-Drawn (80) —
    `[46,80]` added to `exclusions.ts`.** Both fans are flat, so a whole-fan exclusion is
    architecturally safe (same reasoning as item #26, unlike item #24's fan 73 case). Fan 46's
    kong-replacement-draw path (`detectOutWithReplacementTile`'s `wonOnKongReplacement` branch)
    requires `winMethod === 'selfDraw'` by construction — exactly fan 80's entire definition —
    so every hand reaching 46 that way unavoidably also satisfies 80 for the same win. (Fan 46's
    other path, the last-discard-of-game branch, has `winMethod === 'discard'` and so never
    co-occurs with 80 at all — this pair is inert for that path, matching item #13's separately-
    tracked ambiguity, not a new conflict with it.) Evidence: PyMahjongGB's `fan_calculator.cpp`,
    `"杠上开花不计自摸"` ("Kong-replacement-flower doesn't count Self-Drawn"). Same pattern as the
    existing `[44,80]` (Last Tile Draw) entry. **Per item #20's flag, this pair had zero clean
    occurrences in the 1200-hand harness sample** (every apparent hit was actually item #13's
    unrelated ambiguity) — validated instead with a dedicated, deterministic integration test:
    `score-hand.test.ts`'s new "scores Out with Replacement Tile alone, not stacked with
    Self-Drawn, on a kong-replacement self-draw win", constructing a concealed-kong hand won by
    self-draw on the kong's own replacement tile and asserting fan 46 present, fan 80 absent
    (`fanIds` = `[46, 67, 73]` — Concealed Kong and Pung of Terminals or Honors are unavoidable
    structural freebies of using a wind kong at all, not part of what's being isolated). Fixture:
    `exclusions.test.ts`'s `it` moved out of "KNOWN BUG" into its own describe, flipped to
    `toBe(true)`. **Harness re-run:** `our_bug` 48 → 16 (−32, including items #25's/#26's own
    remaining tail plus this fix); `their_bug` 6 → 7 (+1); `ambiguity` 202 → 204 (+2);
    unclassified unchanged at 57; coverage unchanged at 80/81; the harness's own
    `targeted-46-out-with-replacement` case, which never isolated this pair before, no longer
    mismatches at all. Full engine suite green (435 passed, 1 skipped — 1 new integration test).

29. **Step 3, fix 6/6 (last of the original six): All Green (3) now excludes Half Flush (50)
    and One Voided Suit (75) — `[3,50]`/`[3,75]` added to `exclusions.ts`.** Fan 3 had no
    exclusion entries at all before this. All three fans are flat, so a whole-fan exclusion is
    architecturally safe. All Green (only Bamboo 2/3/4/6/8 + Green Dragon) trivially satisfies
    both Half Flush's (exactly one suit plus honors) and One Voided Suit's (exactly one suit
    used) own definitions for the same tiles. Evidence: PyMahjongGB's `fan_calculator.cpp`,
    `"绿一色不计混一色、缺一门"` ("All Green doesn't count Half Flush, One Voided Suit"). Fixture:
    `exclusions.test.ts`'s `it` moved out of "KNOWN BUG" into its own describe, flipped to
    `toBe(true)`; the "KNOWN BUG" header comment removed too, since this was the last fixture
    under it — every `it` in the file now asserts correct, fixed behavior. **Harness re-run:**
    `our_bug` 16 → 15 (−1); `their_bug`/`ambiguity` unchanged at 7/204; unclassified unchanged at
    57; coverage unchanged at 80/81. Full engine suite green (435 passed, 1 skipped).

    **Step 3 complete.** All six originally-confirmed exclusion/detector bugs from item #19 are
    fixed, each in its own commit, fixture-first, with a harness delta reported for every one:
    `[60,73]`/`[61,73]` (item #22, corrected to a detector-level fix in item #24), Fully
    Concealed Hand family (item #23), Tile Hog chow-counting (item #25), All Simples/Pure
    Terminal Chows vs No Honors (item #26), Out with Replacement Tile vs Self-Drawn (item #28),
    All Green family (this item). `our_bug` fell from 449 (item #19's original count, now
    understood as 7 bugs not 6 per CLAUDE.md's Step 0 correction) to 15.
    **Correction (see item #30): the "residual 15 splits between item #11 and item #27" claim
    two sentences above this note originally made is WRONG** — item #11 is classified
    `ambiguity`, not `our_bug`, and cannot be part of an `our_bug` count by construction. The
    true breakdown, re-derived in item #30, is 7 hands (item #27, Tile Hog) + 8 hands (a
    previously-unnamed eighth bug, also found in item #30). Left the original wrong sentence
    text just above unedited (rather than silently rewritten) so the correction is visible
    in-place; do not trust it, trust item #30 instead.

30. **Step 4/5 (2026-08-06): the ~55-57 unclassified mismatches triaged, the allowlist
    re-validated end-to-end, and FOUR new confirmed engine bugs found — one of them a
    regression in an already-shipped commit (item #23).** Full methodology: re-ran the harness
    fresh (`npm run generate -- 1200 20260805` against the current engine, then
    `compare.py --json-report`) rather than trusting item #29's stored numbers, added an
    `ourBugDetail` array to `compare.py`'s JSON report (mirroring the existing
    `unclassifiedDetail`) so every `our_bug` hand's seed/diff/citation is inspectable, not just
    aggregate counts — this is what surfaced the item #29 misattribution above. Every finding
    below follows the same triage protocol as Step 3: reproduce from the seed, consult
    `mcr_EN.pdf` directly (via `rules-lawyer` for the ones needing a fresh citation, or direct
    `Read` of the PDF pages myself for the highest-stakes one), classify, fixture-first for any
    `our_bug`, never fix engine logic to match PyMahjongGB without a citation.

    **(a) REGRESSION, not a fix — item #23 is WRONG and must be reverted.** Investigating why
    the "Fully Concealed Hand" `our_bug` citation was still catching 8 hands after item #23
    supposedly fixed exactly this family led to re-reading `mcr_EN.pdf`'s primary fan table
    (§3.8.1, p.14-15) directly. It explicitly annotates fans 4 (Nine Gates), 6 (Seven Shifted
    Pairs), 7 (Thirteen Orphans), 12 (Four Concealed Pungs), and 19 (Seven Pairs) with **"(Fully
    Concealed may be combined if Self-Drawn)"** — the literal opposite of what item #23 encoded
    into `exclusions.ts` as `[4,56]`/`[6,56]`/`[7,56]`/`[12,56]`/`[19,56]`. Item #23 was based on
    PyMahjongGB's `adjust_fan_table` behavior (`"把不求人修正为自摸"`) without the direct rulebook
    citation `KICKOFF-validation-harness.md` 1e requires before changing engine behavior to
    match PyMahjongGB — precisely the failure mode that document's own text warns is "the one
    failure mode that makes this phase actively harmful." **This is invisible to the harness
    cross-check by construction**: PyMahjongGB and our (post-#23) engine now share the SAME
    wrong answer for these five fans, so no mismatch is ever generated to catch it — only a
    direct rulebook re-read surfaced it. Fixture-first, not yet reverted:
    `exclusions.test.ts`'s "KNOWN REGRESSION" describe block still asserts the current (wrong)
    `areExclusive(...) === true` for all five pairs, annotated `// WRONG, should be false`, with
    the five exact rulebook quotes. **Reverting `exclusions.ts` itself is the highest-priority
    follow-up from this session — see the KICKOFF scheduling note below.**

    **(b) NEW bug: `detectFullyConcealedHand` (fan 56) and its sibling `detectConcealedHand`
    (fan 62) wrongly disqualify a hand containing a CONCEALED kong.** Both check
    `ctx.melds.length === 0` (fans-4.ts / fans-2.ts) — literally zero sets of any kind — but
    each fan's own rulebook text says "without any melds" specifically, and the same §3.8.1
    table consistently uses "meld"/"melded" to mean claimed-from-another-player throughout (fan
    5 "Four Kongs...may be concealed or melded"; fan 57 "One Melded Kong and one Concealed Kong
    are 6 points"; fans 67/74's Concealed-vs-Melded-Kong split) — a concealed kong a player
    declares themselves is definitionally not a "meld" under this vocabulary. Confirmed via
    `rules-lawyer` against the primary table AND Appendix 1 (p.16, p.39). This is the bug that
    was hiding behind item #23's now-stale citation — it produces the exact same
    `{"Fully Concealed Hand", "Self-Drawn"}` name-diff signature the old (fixed) missing-
    exclusion bug used to, so the allowlist kept crediting a closed bug for a live one until
    this session's `ourBugDetail` breakdown forced a look at the actual hands. Fixture-first, not
    fixed: two new `it`s in `fans-4.test.ts`/`fans-2.test.ts` (fan 56 and 62 respectively).
    `validation/allowlist.py`'s `OUR_BUG_FAMILIES` citation for this family repointed to the new
    fixtures (same name-frozenset, corrected root cause). 8 hands in the current 1200-hand run.

    **(c) NEW bug: `detectTwoConcealedPungs` (fan 66) wrongly excludes concealed kongs from its
    count.** The detector's own comment claimed fan 66's rulebook wording is deliberately
    "Pungs" only (no kongs), unlike fan 12/33's "Pungs or Kongs" — this distinction does not
    exist in the actual PDF text (confirmed via `rules-lawyer` AND independently by reading
    Appendix 1 p.40 myself): fan 66's own worked example is **"Concealed Pung; Concealed Kong,
    won with a discarded 3 Character... Combined with Double Pung, Concealed Kong..."** — the
    example itself composes "Two [Concealed Pungs]" from one concealed pung PLUS one concealed
    kong. Every sibling detector in this codebase (fans-16.ts's Three Concealed Pungs,
    fans-64.ts's Four Concealed Pungs) correctly filters `s.kind !== 'chow'` (pung-or-kong);
    `detectTwoConcealedPungs` filtering `s.kind === 'pung'` is the sole exception in the whole
    `scoring/` directory (checked via `grep -n "kind === 'pung'"` across every `fans-*.ts`) — an
    outlier against the codebase's own established convention, and apparently never
    independently re-verified against the PDF (violating CLAUDE.md's "never implement a scoring
    rule from memory" rule — the wrong claim had stood, uncited-to-the-actual-PDF, since this
    detector was first written). Fixture-first, not fixed: new `it` in `fans-2.test.ts`.
    **Known limitation, not resolved**: this bug produces the identical `{"Two Concealed
    Pungs"}` name-diff signature as the pre-existing item #11 concealment-completion ambiguity,
    and `classify_mismatch` cannot distinguish the two causes from fan names alone (no access to
    whether a hand actually contains a concealed kong) — flagged directly in
    `allowlist.py`'s `CONCEALMENT_FAMILY` comment. Some unknown fraction of the "148 hands"
    filed under item #11 below are actually this bug, not the concealment ambiguity; the item
    #11 count should no longer be read as clean.

    **(d) NEW bug: `exclusions.ts` is missing `[18, 55]`.** All Terminals and Honors (18: the
    pair/pungs/kongs are all 1/9/honor tiles) trivially implies Outside Hand's (55: every set,
    including the pair, includes a terminal or honor) weaker condition — the exact same
    "narrower named fan implies a broader one" shape already correctly transcribed for All
    Terminals (`[8,55]`) and All Honors (`[11,55]`) individually. Fan 18 is the union of 8 and
    11 (any hand satisfying either structurally satisfies 18's own condition too) and was simply
    missed. Confirmed directly against 6 real hands in the current run, every one showing fan 18
    present in `ourFans` alongside `Outside Hand`. Fixture-first, not fixed: new `it` in
    `exclusions.test.ts`. This was masquerading as an unexplained residue on top of item #11's
    concealment-family diff in 6 of the ~55 unclassified hands (Big Four Winds / All Terminals
    and Honors shapes where item #11 already explains 3 of the 4 diff names, leaving "Outside
    Hand" unexplained until this fix).

    **(e) NEW bug: `detectAllTypes` (fan 52) never fires for a Seven Pairs hand.** The detector
    bails out via `if (!ctx.decomposition) return []` before ever inspecting
    `ctx.specialShape`, so a Seven Pairs candidate (`decomposition: null, specialShape:
    'sevenPairs'`, per `score-hand.ts`'s candidate list) can never reach it. The detector's own
    comment asserted fan 52 needs "the 4 real sets plus the pair" (i.e. the standard shape only)
    — `rules-lawyer` confirmed this is a misreading: fan 52's own primary-table text ("each of
    the five sets is composed of a different type of tile") has no structural pung/kong/chow/
    pair requirement, and **fan 19 Seven Pairs's own Appendix 1 worked example (24-Point Fan
    section, Example 1: pairs of Dots/Bamboo/Characters/Red Dragon/East Wind/North Wind) is
    directly captioned "Combined with All Types."** This was the single largest unclassified
    bucket in the harness — 20 of the ~55 hands, every Seven Pairs hand whose 7 pairs happened
    to span all 5 categories. Fixture-first, not fixed: new `it` in `fans-6.test.ts`.

    **(f) Two named-but-previously-unfixtured gaps, now fixtured per this session's Part A
    instruction (still not fixed):** item #27 (`detectTileHog` undercounts when two separate
    tile types are each hogged — already fixtured in Step 3, unchanged) and the All Even
    Pungs (21) / All Fives (31) vs No Honors (76) missing exclusions first noted in item #26's
    allowlist cleanup but never fixtured until now — `exclusions.test.ts`'s new
    `[21,76]`/`[31,76]` block. Confirms all 15 of item #29's original `our_bug` hands: 7 explained
    by item #27 (Tile Hog), 8 by finding (b) above (NOT item #11 as item #29 wrongly claimed —
    see the correction appended to that item). Zero hands were left unexplained by these two
    named causes plus the new finding — i.e. Part A's "unnamed third bug" turned out to BE
    finding (b), not a separate fifth thing.

    **(g) Allowlist re-validated (`validation/allowlist.py`) — two entries were stale (matched
    zero hands, their underlying bugs already fixed by Step 3 but never removed from
    `OUR_BUG_FAMILIES`), removed:** the `"Out with Replacement Tile"/"Self-Drawn"` family
    (bug fixed in item #28) and the `"Half Flush"/"One Voided Suit"` All Green family (bug
    fixed in item #29) — both confirmed via direct citation-frequency query against the current
    run before removal, not assumed. The `"Fully Concealed Hand"/"Self-Drawn"` family's citation
    was corrected per (b) above rather than removed, since it still matches real hands, just for
    a different reason than its old text claimed. `KNITTED_STRAIGHT_BONUS_STACK_NAMES` (item
    #20's `their_bug`) was checked and confirmed NOT stale — it still matches 1 hand
    (`targeted-34`), combined with item #13's ambiguity in the same diff; earlier apparent
    "0 occurrences" was an artifact of grouping by final category bucket instead of citation
    string. `CONCEALMENT_FAMILY`'s overbreadth re (c) above is flagged in its own module comment
    rather than mechanically resolved (would need `classify_mismatch` to see raw hand data, not
    just fan-name diffs — out of scope for this pass).

    **(h) Residual ~29 unclassified, characterized but not all individually resolved:**
    - **~14 hands: benign decomposition ties, not a bug on either side.** A "Single Wait"
      (ours) vs "Closed Wait"/"Edge Wait" (PyMahjongGB) 1-for-1 swap (fans 77/78/79 are all
      worth exactly 1 point) where the hand's TOTAL points match exactly between engines in 12
      of these cases (the 2 remaining also combine with item #13's already-known ambiguity).
      §3.9.1's "Freedom to Choose the Highest Points" principle doesn't resolve which of two
      EQUALLY-scoring decompositions gets reported when a hand has more than one valid
      decomposition and the wait-shape differs between them — there is no rulebook-stated
      tiebreak, so two independent implementations can legitimately disagree on which 1-point
      wait-fan to report without either being wrong. Deliberately NOT added to `allowlist.py`
      as a blind name-based family (unlike the confirmed bugs above) — doing so would also
      swallow seed `4009266348`'s single non-tied case below, which is NOT a benign tie and
      needs to stay visible.
    - **6 hands: a harness (not engine) bug in `validation/src/win-circumstance.ts`.**
      `otherCopiesInOwnHand` sums matching-type tiles across ALL of a player's own melds,
      including the SAME exposed pung that `forcedLastCopy`'s very next check exists to detect
      (an exposed pung of exactly 3 matching the winning tile's type, which should force
      `isLastCopyOfItsKind = true`). Since an exposed pung's own 3 tiles always make
      `otherCopiesInOwnHand > 0`, `forcedLastCopy` returns `false` at its first line before ever
      reaching the `inAnyPack` check that was supposed to catch exactly this case — confirmed
      directly against 5 real hands, every one showing `is4thTile: false` recorded despite an
      exposed pung of the winning tile's own type sitting in `pack`. PyMahjongGB's own
      structural override (independent of the flag it's given, per this file's existing
      comment) correctly detects the real last-tile condition anyway, which is why these show
      up as PyMahjongGB-only "Last Tile" mismatches. A 6th hand (`targeted-58-last-tile`,
      generators/targeted.ts's hardcoded case) shows the same family from the other direction:
      it force-sets `isLastCopyOfItsKind: true` for a hand whose winning tile completes a PAIR
      (i.e. the winner's own remaining tiles DO hold another copy — the pair partner), which
      per this same file's documented PyMahjongGB-override logic should force FALSE, not TRUE.
      Not fixed here — this is validation-harness code, not `packages/engine`, and out of this
      session's authorized scope, but flagged clearly since it makes 6 of the ~55 unclassified
      hands look like open rules questions when they're actually a harness modeling bug.
    - **~9 hands: genuinely still open, individually under-investigated this session.**
      `targeted-4-nine-gates` (a `No Honors`/`Pung of Terminals or Honors` swap at equal total
      points — likely another benign multi-decomposition tie given Nine Gates' famous 9-way
      wait, not yet confirmed the way the fans-77/78/79 pattern above was);
      `targeted-8-all-terminals` (`Double Pung` ×2 on our side only, PyMahjongGB scores neither
      — plausibly another missing exclusion, e.g. `[8,65]`, unverified); `targeted-29-three-
      suited-terminal-chows` (`Mixed Double Chow` ×2 ours-only — plausibly `[29,70]`,
      unverified); `targeted-25-upper-tiles`/`targeted-27-lower-tiles` (an Upper/Lower Four vs
      Concealed Hand cascade resembling item #11's pattern but for fans not yet checked against
      `CONCEALMENT_FAMILY`'s exclusion partners); three `standard` hands showing PyMahjongGB
      scoring `Pure Shifted Pungs` or `Pure Shifted Chows` that our engine misses entirely
      (seeds `1613793028`, `3097971845`, `3563778031` — possibly a real detector gap, not just
      an exclusion, unverified); and seed `4009266348`, the one wait-type hand that is NOT a
      benign tie (PyMahjongGB scores 1 more point via `Single Wait` that we don't, on a hand
      structurally identical to a clean "waiting to pair a lone tile after 4 pungs" shape) —
      manually reconstructing this exact tile composition against the live engine
      (`scoreHandDetailed`) produces the CORRECT answer (matches PyMahjongGB's 75, with fan 79
      present), so this is most likely a second, distinct harness-generator artifact (the
      stored case's `ours: 74` doesn't reproduce from its own recorded tile composition) rather
      than a real `scoreHandDetailed` bug — inconclusive, not confirmed either way.
    None of these 9 have a fixture yet; do not assume they're `our_bug` vs `their_bug` vs
    harness-artifact without doing the same reproduce-then-cite work the confirmed items above
    got.

    **Harness re-run, final numbers for this session (1200 hands, seed 20260805, engine as of
    this session's fixture commits — see item #31):** `their_bug` 7 (unchanged), `ambiguity` 204
    (unchanged), `our_bug` 15 → 43 (+28: 8 finding-(b) + 6 finding-(d) + 20 finding-(e), net of
    the 2 already-counted-elsewhere items in (f) which were already in the 15), `unclassified`
    57 → 29. Full engine test suite green throughout (442 passed, 1 skipped — 7 new fixtures:
    fans-4.test.ts ×1, fans-2.test.ts ×2, fans-6.test.ts ×1, exclusions.test.ts ×3 new describe
    blocks covering 8 new `it`s total across the regression-confirmation and the two newly-cited
    missing exclusions). No engine logic changed — every finding above is fixture-only, per Part
    A/B's explicit instruction and CLAUDE.md's standing fixture-first rule.

31. **Step 5: final validated baseline, 2026-08-06 — SUPERSEDED by item #32's post-revert
    re-run below; kept here for the historical record of what Step 4/5 looked like before the
    revert.** 1200 hands, seed 20260805 (52 targeted + 1148 random across standard/seven-pairs/
    thirteen-orphans), scored by this engine's `scoreHand` and PyMahjongGB 1.3.0, compared at
    both the points and exact-fan-multiset level.
    **their_bug: 7 hands. ambiguity: 204 hands. our_bug: 43 HANDS, not 43 distinct bugs — these
    43 hands are explained by 6 distinct fixture-backed bug families (item #30 (b)-(f) plus the
    then-still-open item #23 regression, itself counted separately, not among the 43 — see item
    #32). unclassified: 29 hands (14 benign decomposition ties, not a bug on either side; 6
    trace to a bug in the VALIDATION HARNESS itself — `validation/src/win-circumstance.ts` —
    not engine debt at all; 9 genuinely still open, unverified — see item #30 (h) for the full
    breakdown of which hands are which). Coverage: 80/81 fans (only fan 81, Flower Tiles, out of
    scope by design).** Re-run command: `npm run generate
    --workspace=@mahjong-mcr/validation -- 1200 20260805 && python validation/compare.py
    --json-report validation/.report.json` from the repo root (requires the PyMahjongGB Python
    environment — see `validation/README.md`).

32. **Item #23 reverted (2026-08-06), the general lesson it teaches, and an audit of every
    other exclusion/detector change in items #19-#31 for the same defect.**

    **(a) The revert itself.** `exclusions.ts`'s `[4,56]`/`[6,56]`/`[7,56]`/`[12,56]`/`[19,56]`
    removed; `exclusions.test.ts`'s "KNOWN REGRESSION" describe block renamed and its five
    assertions flipped from the documented-wrong `true` to the correct `false`. No other test in
    the engine suite depended on the old (wrong) exclusion behavior (checked directly — grepped
    every `.test.ts` for `fanId.*56` outside the two files being edited). Full engine suite green
    throughout (442 passed, 1 skipped, unchanged — this was a pure revert, not a new fixture).

    **Harness re-run immediately surfaced a real, and correctly-directioned, consequence**: our
    engine now correctly scores Fully Concealed Hand (56) for a self-drawn Nine Gates/Seven
    Shifted Pairs/Thirteen Orphans/Four Concealed Pungs/Seven Pairs hand, but PyMahjongGB's own
    implementation still doesn't (per item #23's own citation of its `adjust_fan_table`
    behavior) — so this is now a **newly confirmed `their_bug`**, not a mismatch to hide. 108
    hands in the 1200-hand sample. `validation/allowlist.py` gained a new pattern
    (`FULLY_CONCEALED_COMBINES_SHAPE_NAMES`/`FULLY_CONCEALED_COMBINES_CITATION`) with a
    dedicated pre-check in `classify_mismatch` — needed because this new `their_bug` produces
    the EXACT SAME `{"Fully Concealed Hand", "Self-Drawn"}` diff shape as the still-open
    concealed-kong `our_bug` from item #30(b), just in the opposite direction (our side has the
    extra fan here; PyMahjongGB has it in #30(b)'s case). Disambiguated by checking whether any
    of the five shape names appear in the hand's full fan set, not just the diff — the
    concealed-kong bug is shape-independent, so this reliably tells the two apart. Verified: of
    the 116 hands citing this family before the fix, 108 were the new their_bug (shape hands)
    and 8 were the genuine still-open our_bug (concealed-kong hands, unchanged from item #30(b)'s
    own count). **Final re-run: their_bug 7 → 102 hands (+95: 108 newly-confirmed minus the fact
    some were already counted differently before), ambiguity 204 (unchanged), our_bug 43
    (unchanged — the revert didn't touch any of the 6 confirmed bug families, it only corrected
    which category a DIFFERENT set of hands falls into), unclassified 29 (unchanged). Full detail
    in `validation/.report.json` (gitignored, regenerate via item #31's command).**

    **(b) The general lesson, stated explicitly, not just as an item-#23-specific note:** an
    engine change justified ONLY by matching PyMahjongGB's behavior — with no independent
    `mcr_EN.pdf` citation — becomes PERMANENTLY invisible to this harness the moment it ships.
    Once both engines agree (even on the same wrong answer), there is no mismatch left to
    generate, so no future harness run, however many hands or seeds, can ever flag it again. The
    only thing that caught item #23 was a human going back and re-reading the primary rulebook
    table directly, for an unrelated reason (chasing why a citation looked stale). This is
    structurally the same failure mode as item #6's original knitted-shape deferral (both used
    the same "out of scope, revisit later" framing and both went undetected far longer than
    either should have) — the cross-check finding zero mismatches for a fan/exclusion is
    evidence of agreement, not evidence of correctness, and KICKOFF-validation-harness.md 1e's
    "do not fix to match PyMahjongGB without a citation" rule exists specifically to prevent
    this, not as a nice-to-have.

    **(c) Audit of every exclusion/detector change in items #19-#31 for the same defect —
    checked individually, not assumed clean.** For each, the question is: was the change
    justified SOLELY by PyMahjongGB's behavior, with no independent rulebook citation (either a
    direct `rules-lawyer`/PDF quote, or a self-evident logical entailment from the two fans'
    OWN already-rulebook-quoted definitions)?
    - **Item #23 ([4,56] family): DEFECTIVE — confirmed, reverted above.** Sole justification
      was `adjust_fan_table`'s PyMahjongGB behavior; no independent citation existed until this
      session's direct table re-read, which showed the opposite.
    - **Item #22 (`[60,73]`/`[61,73]`, later corrected by #24): a near-miss, flagged but not
      itself wrong.** Justified by pattern-analogy to fans 1/4/8/9/11/18's already-transcribed
      table entries plus PyMahjongGB's behavior as discovery evidence — **no fresh independent
      citation was obtained at the time it was written**, the same process gap item #23 had.
      It happened to be right (later independently confirmed by item #24's `rules-lawyer` pass,
      which was consulted for a different question — the exclusion's granularity — and
      incidentally reconfirmed the underlying finding). Worth remembering: this process gap
      produced one wrong answer (item #23) and one right-by-luck answer (item #22) in the same
      six-bug batch. Not re-opened; already independently verified via item #24, just not
      verified until after the fact.
    - **Items #20, #21, #24, #30(b), #30(c), #30(e): CLEAN.** Each has a direct `rules-lawyer`
      pass (or, for #30(c), an additional independent PDF re-read of Appendix 1 p.40 by hand)
      cited with exact section/page and quoted text, obtained BEFORE the fix/fixture was
      written, not after.
    - **Items #25, #26, #27, #28, #29, #30(d), #30(f): CLEAN, but via a different mechanism —
      self-evident logical entailment, not a fresh citation.** Each of these derives its
      conclusion directly from two fans' definitions that were ALREADY quoted verbatim
      elsewhere in this document or the primary table (e.g. item #26: All Simples's own text
      already says "without Terminal or Honor Tiles", so it structurally cannot fail No Honors's
      own "without Winds or Dragons" test — this is arithmetic on already-cited text, not a new
      interpretive claim requiring its own citation). PyMahjongGB's behavior served as the
      DISCOVERY signal (how the gap was found) and corroborating evidence, never as the SOLE
      justification. This is the legitimate way to use PyMahjongGB without falling into item
      #23's trap: as a hypothesis generator, checked against already-established rulebook text,
      not as the terminal authority.
    - **Conclusion: item #23 is the only defective entry found.** No other exclusion or detector
      change across items #19-#31 relied solely on PyMahjongGB's behavior without independent
      grounding. Item #22 is flagged as a process near-miss worth remembering, not as a second
      bug requiring action.

33. **All six confirmed Step 4/5 `our_bug` causes fixed (2026-08-06), a citation guard added
    first, and the validation harness's own bug fixed — final baseline: `our_bug` 0.** Full
    detail and per-fix harness deltas are in each fix's own commit message (`git log`); this
    entry records the session's shape and the final numbers, not a re-derivation of each fix.

    **(a) Citation guard added FIRST, before any exclusion edit**, per this session's explicit
    instruction and item #32(c)'s audit finding (nothing currently prevents an uncited exclusion
    from landing the way item #23 did). New `packages/engine/src/scoring/exclusion-citations.ts`:
    `GRANDFATHERED_PAIRS` is a frozen, hardcoded snapshot of every pair in `RAW_EXCLUSION_PAIRS`
    as of this commit (not a live reference — it cannot silently grow to cover a pair added
    later); anything not in that snapshot needs a real, non-empty entry in `CITATIONS`.
    `exclusions.test.ts`'s new guard test fails if any live pair is covered by neither. Verified
    the guard actually fires (not just "should" fire) by temporarily adding an uncited pair and
    confirming the test failed, then reverting — this is the one part of this item actually
    checked empirically rather than argued. Per this session's explicit instruction, no existing
    entries were backfilled with real citations; they remain grandfathered.

    **(b) All six causes fixed, each its own commit, each re-verified against `mcr_EN.pdf`
    before fixing (not against this session's own earlier conclusions or existing code
    comments) — fixture-first-then-fix throughout, per CLAUDE.md's standing rule:**
    - `detectTileHog` (#27) multi-type undercount — fixed to tally every qualifying type, not
      just the first.
    - `[21,76]`/`[31,76]` (All Even Pungs / All Fives vs No Honors) — added, cited directly to
      each fan's own already-quoted §3.8.1 text (a self-evident entailment, no fresh
      `rules-lawyer` pass needed).
    - `[18,55]` (All Terminals and Honors vs Outside Hand) — added, same self-evident-entailment
      basis as above (18 is the union of already-cited 8 and 11).
    - `detectAllTypes` never checking the Seven Pairs shape — fixed with a
      `specialShape === 'sevenPairs'` branch; this alone had been the single largest bug by hand
      count (20 of the original ~55 unclassified hands).
    - `detectFullyConcealedHand`/`detectConcealedHand` rejecting a concealed kong — re-verified
      via a FRESH, independent `rules-lawyer` pass per this session's explicit instruction (not
      reusing item #30(b)'s own citation), since this is the same rulebook territory item #23
      got wrong. The fresh pass found an even more direct citation than item #30(b) had: §3.6.8
      "How to Kong" states outright, "With a Concealed Kong, the hand can be considered to be
      Concealed (if nothing else is melded)."
    - `detectTwoConcealedPungs` excluding kongs from its count — same fresh-re-verification
      treatment; confirmed again via fan 66's own Appendix 1 worked example, which composes
      "Two [Concealed Pungs]" from one concealed pung plus one concealed kong.
    Both concealment fixes had real, caught-by-the-harness downstream effects on
    `score-hand.test.ts`'s existing `[46,80]` isolation fixture (a hand that now correctly scores
    two more fans than it used to) — updated in place, not treated as a regression, since the
    new totals are the fixes working as intended on a hand that happened to already exist as a
    fixture for something else.

    **(c) The validation harness's own bug (item #30(h), `win-circumstance.ts`'s
    `otherCopiesInOwnHand`) also fixed — NOT engine debt, but was inflating the apparent
    unclassified count.** The first fix attempt (scope the check to concealed tiles only,
    matching PyMahjongGB's own documented override) broke a DIFFERENT, previously-working
    robKong case, because the same function's return value fed a second, unrelated check (robKong
    physical feasibility) that genuinely needed melds included. Caught by re-running the harness
    and investigating the one new mismatch it produced — not assumed clean from the aggregate
    count dropping by roughly the expected amount. Correct fix: two separately-scoped functions.
    Also fixed a second, related bug in `generators/targeted.ts`'s `targeted-58-last-tile` case,
    which hardcoded `isLastCopyOfItsKind: true` for a hand whose (randomly picked) winning tile
    could land on the pair — forced instead to a tile with no other same-type copies anywhere in
    the hand.

    **Final baseline, 1200 hands, seed 20260805, this session's fixes fully applied:**
    **their_bug 110. ambiguity 194. our_bug 0. unclassified 23. Coverage 80/81 fans** (fan 81,
    Flower Tiles, out of scope by design). Full engine suite green throughout every step (446
    passed, 1 skipped). Re-run command unchanged from item #31.

    **The `our_bug`/`their_bug` numbers above are HAND counts, not distinct-cause counts** — read
    every count in this document the same way unless stated otherwise. The 0 `our_bug` reflects
    that all 6 distinct causes found in Step 4/5 are now fixed, not that only 6 hands existed;
    at the peak (item #31's post-triage, pre-fix snapshot) those 6 causes together explained 43
    hands. Of the 23 remaining `unclassified` hands: ~14 are benign equal-scoring decomposition
    ties (not a bug on either side — see item #30(h)'s first bullet, unaffected by anything in
    this item); the rest are the genuinely-still-open residual from item #30(h)'s third bullet,
    now minus `4009266348` and `targeted-4-nine-gates`'s prior framing, which should be
    re-examined against the current run rather than assumed identical to the earlier snapshot
    (see item #30(h) for what was known about each at the time it was written; this item does
    not re-verify that residual, only reports the current total).

34. **Part 1 re-triage of the unclassified residual against the CURRENT run (2026-08-06) —
    23 hands re-derived from scratch, not trusted from item #30(h)'s pre-fix snapshot.** Full
    per-hand fan-set detail pulled (not just diffs) for every hand not already an obvious
    equal-total tie, per `KICKOFF-validation-harness.md`'s explicit instruction to confirm
    rather than assume. **Found and fixed 5 more real bugs along the way** — see the previous
    commit's message for the full technical detail (`[25,36]`, `[27,37]`, `[29,70]`,
    `detectPureShiftedPungs`/`detectPureShiftedChows`'s exact-count bug, and the resulting
    `[15,24]`/`[16,30]` entries); this item records the re-triage's own findings and final
    breakdown.

    **(a) Confirmed: 15 of the 23 (was ~14 before one more resolved into this bucket) are
    benign equal-scoring decomposition ties, not a bug on either side.** Verified by directly
    checking `ours == pmgb` point totals for every hand whose diff is a "Single Wait" ↔
    "Closed Wait"/"Edge Wait" swap (fans 77/78/79, each worth exactly 1 point) — 13 hands are a
    clean 1-for-1 swap at equal totals; 2 more (`1589741832`, `768779158`) combine the same
    swap with the already-cited item #13 ambiguity (`Out with Replacement Tile`), confirmed by
    the point gap between `ours`/`pmgb` matching fan 46's exact value (8) in both cases, not an
    unequal/unexplained residual. No rulebook tiebreak exists for two equally-scoring
    decompositions (§3.9.1's "Freedom to Choose the Highest Points" principle resolves ties in
    favor of the higher score, not between two options that already tie) — this is genuinely
    undecidable in the sense that neither engine is wrong, not undecidable for lack of
    investigation.

    **(b) Found and fixed: 5 hands traced to the 5 new bugs above**, reclassified from
    unclassified into (in each case) a clean, structurally-verified root cause — not
    rules-lawyer-dependent, since each is a direct logical entailment from already-cited
    rulebook text or a straightforward detector-logic bug, matching the same "self-evident
    entailment" standard item #32(c)'s audit already validated as sound. One of the five
    (`targeted-27-lower-tiles`) turned out to be a compound case: fixing `[27,37]` peeled away
    its `Lower Four` component, and what was left underneath was just another instance of the
    benign wait-type tie in (a) — moved there, not double-counted.

    **(c) One hand's residual reclassified into the ALREADY-EXISTING item #11 ambiguity, not a
    new finding**: `targeted-25-upper-tiles`'s diff was `{Upper Four, Concealed Hand}` before
    the `[25,36]` fix; once `Upper Four` was correctly excluded, the sole remaining name
    (`Concealed Hand`) was already a member of `allowlist.py`'s `CONCEALMENT_FAMILY` — it
    reclassified automatically, with no further code change needed. Worth remembering
    generally: a hand that LOOKS like it needs new investigation can turn out to be an
    already-solved cause simply obscured by an unrelated, now-fixed name in the same diff — the
    same shape as item #30(d)'s `[18,55]` finding hiding behind item #11's diff in 6 other hands.

    **(d) Two hands genuinely still open, honestly characterized but NOT fully resolved —
    real uncertainty, not unexamined:**
    - `targeted-4-nine-gates` (seed `20260809`) and `targeted-8-all-terminals` (seed
      `20260811`): both hands' `Fully Concealed Hand`/`Self-Drawn` component IS already
      explained by item #32/#33's confirmed `their_bug` (PyMahjongGB not implementing the
      rulebook's stated Fully-Concealed-combines-with-these-5-shapes rule) — both hands' own
      fan sets include `Four Concealed Pungs`/`Nine Gates`, two of the five named shapes. But
      `classify_mismatch`'s `FULLY_CONCEALED_COMBINES_SHAPE_NAMES` check is a strict
      all-diff-names-must-be-exactly-these-two pre-check, not a peelable pattern like the rest
      of `ALL_PATTERNS` — so when EITHER hand's diff contains anything else, the whole hand
      falls through uncaught, even though part of it is fully explained. **This is a real
      classifier limitation, left unfixed this pass** (a deliberate scope decision, not an
      oversight — see the Open follow-up work entry below) so it's recorded honestly rather
      than silently working around it.
      - Nine Gates's OWN remaining residual (`No Honors` ours-only, `Pung of Terminals or
        Honors` pmgb-only) is a genuine open question, not resolved: Nine Gates is always
        single-suit, so `No Honors` (76) should always be structurally true for it, suggesting
        a possible missing `[4,76]` exclusion (matching the many `[X,76]` entries already
        found this project) — but `Pung of Terminals or Honors` appearing on PyMahjongGB's side
        (count 1) with NOTHING on ours is not explained by that alone. Manually re-decomposing
        this hand's own 14 tiles (`W1×3, W2,W3,W4, W5×2 [one is the winning tile], W6,W7,W8,
        W9×3`) into a standard 4-sets+pair shape (`111` pung + `234` chow + `55` pair + `678`
        chow + `999` pung) suggests PyMahjongGB might stack a regular per-unit fan onto Nine
        Gates from an ALTERNATE decomposition of the same tiles — but that reading would predict
        count 2 (both terminal pungs), not PyMahjongGB's actual count 1, so this hypothesis is
        NOT confirmed. Whether special shapes should ever additionally score regular per-unit
        fans from an alternate decomposition at all is a genuine rules-architecture question,
        not something resolved by inspection — needs a dedicated `rules-lawyer` pass in a future
        session, not a guess here.
      - All-Terminals' own remaining residual (`Double Pung` count 2, ours-only) is similarly
        unresolved: the hand's 4 pungs genuinely do form two independent same-rank/
        different-suit pairs (Characters-1/Dots-1 and Characters-9/Bamboo-9), so our count of 2
        is arithmetically defensible by Double Pung's own definition — but unlike `[25,36]`-
        style findings, this is NOT a universal logical entailment of All Terminals (a hand
        could easily have 4 terminal pungs with no rank collision at all), so there's no clean
        "always implied" argument to derive an exclusion from by inspection. Whether All
        Terminals structurally excludes Double Pung for some OTHER rulebook reason is unverified.
    - `4009266348` (seed, `standard`): unchanged from item #30(h)'s own investigation —
      manually reconstructing this hand's exact tile composition against the live engine
      produces the CORRECT answer (matches PyMahjongGB), so the stored case's own mismatch is
      most likely a harness-generator artifact distinct from anything fixed in items #33/#34,
      not a `scoreHand` bug. Not re-investigated further this pass (single hand, already
      time-boxed once).

    **Final re-triaged breakdown of the 23 (now 18 after (b)/(c)'s fixes): 15 benign ties (a),
    3 genuinely still open (d) — `targeted-4-nine-gates`, `targeted-8-all-terminals`,
    `4009266348`.** Harness re-run: `unclassified` 23 → 18, `ambiguity` 194 → 195 (the (c)
    reclassification), `our_bug`/`their_bug` unchanged at 0/110. Full suite green (452 passed,
    1 skipped), typecheck clean.

    **On the citation-backfill item**: deliberately NOT done this session, per explicit
    instruction. The guard (item #33(a)) already makes a NEW uncited exclusion impossible to
    land silently — the risk item #23 represented — and this session's own work is a second,
    independent data point that the EXISTING (grandfathered) table is behaving correctly: six
    more genuinely-new bugs were found and fixed via the harness cross-check in this pass alone
    (bringing the running total found via this method to 11 across items #30/#34), and not one
    of them turned out to be caused by an already-existing, wrongly-transcribed entry — every
    fix added something that was MISSING, never corrected something already present and wrong.
    `our_bug` sitting at 0 across a 1200-hand sample, sustained across two full triage passes
    now, is real evidence for the existing table's health, not proof of it — the citation
    backfill remains open but correctly deprioritized, not forgotten (see
    `KICKOFF-validation-harness.md`'s own updated list).

35. **Fan-target completion probability, `heuristic`-basis families (Phase 10 Stage 3,
    `packages/engine/src/fan-targets.ts`) — deliberately NOT sourced from `mcr_EN.pdf`, same
    posture as item #16's `defense.ts`.** `mcr_EN.pdf` defines what each fan IS, never how
    likely a partial hand is to complete one — there is no rulebook passage to cite for "how
    close" the way every other entry in this file cites one for "is it true." The `fanId`,
    `points`, and structural completion CONDITION each `heuristic`-basis estimator checks are
    all real, cited fan definitions (same as every detector in `scoring/fans-*.ts`); only the
    numeric `completionProbability` formula itself — a monotonic function of how many
    "offending" tiles remain relative to hand size, with constants picked against fixture hands
    the same way Stage 1's `EARLY_GAME_MIN_SHANTEN`/`VIABLE_ROUTE_SHANTEN_MARGIN` were — is
    non-rulebook. `FanTargetEstimate.probabilityBasis` marks each estimate `'shanten'` (reuses
    this project's own already-validated shanten/ukeire machinery — Seven Pairs, All Pungs,
    Dragon Pung/Big Three Dragons) or `'heuristic'` (this item — Half/Full Flush, All Simples/
    No Honors, Prevalent/Seat Wind) specifically so a future UI never presents the two as
    equivalently-precise percentages (owner review, `KICKOFF-phase10-strategy-coach.md`'s Stage
    3 design, CHANGE 2, 2026-08-07). Exact per-family formulas and constants are recorded in
    each estimator's own code comment in `fan-targets.ts`, not duplicated here — this entry is
    the umbrella citation for the CLASS of non-rulebook reasoning, matching how item #16 covers
    `defense.ts`'s three signals under one entry rather than three.

36. **`classifyWait`'s falsy-zero guard suppressed all three wait fans for one physical tile
    (fans 77/78/79) — a real engine bug, found 2026-08-09 by an independent review, NOT by the
    PyMahjongGB harness's own triage.** `scoring/fans-1.ts`'s `classifyWait` opened with
    `if (!ctx.winningTile || !ctx.decomposition) return null`. `TileInstanceId` is a 0-based
    index into `TILE_TYPE_BY_ID` and instance `0` is a real tile — the first physical copy of
    `C1` — so `!0 === true` made the guard treat a valid winning tile as absent. Whenever the
    winning tile was that specific copy, Edge Wait (77), Closed Wait (78) and Single Wait (79)
    all silently failed to fire.

    **Why this is worse than a 1-point display defect:** `moves.ts`'s `canDeclareWin` gates
    legality on `scoreHand(params).basicPoints >= MINIMUM_POINTS_TO_WIN`, so a hand whose 8th
    point comes from a wait fan was REJECTED as an illegal win when the winning tile happened to
    be instance 0. The identical hand was legal or illegal purely by which physical copy
    completed it — a direct violation of the invariant that a score depends only on tile TYPES
    plus context. Pinned by `score-hand.test.ts`'s companion fixture (7 vs 8 points on one hand)
    and `fans-1.test.ts`'s detector-level fixture.

    **Why 559 green tests missed it:** every existing fixture picks its own tile instances via
    `idsFor`, which naturally allocates low indices for the hand's FIRST-named type — so
    instance 0 only lands on the winning tile if a fixture happens to make `C1` both the pair
    and the win, which none did. Unit fixtures cannot systematically reach this class. The check
    that does is `property.test.ts`'s new `scoring is invariant under physical tile identity`
    test: re-map every tile in a scored hand to a different physical copy of the same type and
    assert the score is unchanged. It caught the bug in one run (47 failures / 12,000
    comparisons, every one traced to this single cause) and went to 0 after the fix.

    **Validation:** full suite green (561 passed, 1 skipped); typecheck clean. PyMahjongGB
    cross-check rerun for the fans touched per CLAUDE.md — 4,500 hands across three fresh seeds
    (`20260809`, `777001`, `424242`), `our_bug` 0, `unclassified` 69 → 54, no NEW
    `our_bug`/UNCLASSIFIED introduced. Note the pre-fix residual on those seeds (69/4500 = 1.53%)
    matched item #34's recorded 1200-hand rate (18/1200 = 1.5%) almost exactly, which is worth
    remembering: **a stable unclassified RATE across runs is not evidence of an absent bug.**
    This one sat inside that residual for two full triage passes, misread as more of the same
    benign `Single Wait` ↔ `Closed Wait` decomposition ties item #34(a) had already confirmed.
    The tell that separated it from a genuine tie was the points column, not the fan-name diff:
    a benign tie has `ours == pmgb` totals, these had `ours == pmgb - 1`.

37. **`computeRouteToPoints`'s `crediblePointsTotal` — a second, per-family-distance-gated
    selection, separate from `bestCaseTotal`, driving `minimumPointsStatus`'s pre-tenpai
    fallback (Phase 10 Stage 3, `packages/engine/src/hints.ts`) — deliberately NOT sourced from
    `mcr_EN.pdf`, same posture as item #16's `defense.ts` and item #35's `fan-targets.ts`
    `probabilityBasis`.** `mcr_EN.pdf` has nothing to say about how a coach should represent
    uncertainty about an incomplete hand; this is a calibration-driven design decision, backed
    by measurement, not a rulebook citation.

    **The defect, measured before any fix (`validation/src/selfplay/`'s calibration harness,
    2,000 self-played hands, `bots/policy.ts`'s production `chooseMove` on every seat):**
    `bestCaseTotal` sums FULL raw points for any `estimateFanTargets` candidate with merely
    nonzero `completionProbability`. Three families — Seven Pairs (19), Half/Full Flush
    (22/50), All Simples/No Honors (68/76) — return a nonzero candidate on almost any concealed
    hand regardless of actual distance, and are mutually route-compatible, so they routinely
    stack. Measured result: `bestCaseTotal >= MINIMUM_POINTS_TO_WIN` on 93.3% of PRE-TENPAI
    decision points (19,762+ sampled), making `minimumPointsStatus` 'reachable' almost
    unconditionally before tenpai — a coach that says "you can reach 8" on nearly every hand,
    which is not informative and was the original complaint that started this work. `'unknown'`
    occurred on only 6.7% of pre-tenpai samples, and 95.2% of those were melded hands where a
    declared meld structurally kills all three loose families at once — not, as might be
    guessed, hands merely far from tenpai.

    **Options considered** (full write-up: this session's own investigation transcript, not
    duplicated here — the short form): (a) weight the sum by `completionProbability` — rejected,
    since it numerically blends `'shanten'`- and `'heuristic'`-basis probabilities into one
    currency, exactly what `FanTargetEstimate.probabilityBasis`'s own comment (item #35)
    forbids, and stops answering "can this hand reach 8" at all. (b) a shared probability floor
    — workable but reintroduces a milder version of the same cross-basis tension (one threshold
    value implicitly treated as equally meaningful on both probability scales) and has no
    existing calibration anchor. (d) alone (gate `bestCaseTotal` itself) was rejected in favor
    of (c)+(d) together: **leave `bestCaseTotal` exactly as its own doc comment already
    describes it — an un-gated ceiling, still useful as an aspirational number — and drive
    `minimumPointsStatus` from a NEW, separate `crediblePointsTotal` instead**, computed via a
    per-family gate on each family's own NATIVE distance metric (shanten steps for Seven Pairs,
    via `sevenPairsShantenFromCounts` — the same function the estimator itself already calls —
    offending-tile count for the rest, via the candidate's own `tilesNeeded.length`) rather than
    a shared probability number. This sidesteps the mixed-basis problem entirely rather than
    relocating it: no two families' numbers are ever compared against each other, each is judged
    only against its own scale.

    **Thresholds, justified by measured movement, not by looking sensible (explicit instruction
    for this pass):** `SEVEN_PAIRS_CREDIBLE_SHANTEN_MAX` / `FLUSH_CREDIBLE_TILES_NEEDED_MAX` /
    `SIMPLES_HONORS_CREDIBLE_TILES_NEEDED_MAX`, all `= 1`. Swept `{1,1,1}` / `{2,2,2}` / `{3,3,3}`
    against the same 2,000-hand dataset, re-running `computeRouteToPoints`' own real
    `areExclusive`/`isRouteCompatible`/`STAGE3_FAN_IDS` selection logic with only the admission
    bar changed (so the sweep could never drift from what shipped). `{1,1,1}` won on both
    measures: the largest correction to the near-universal pre-tenpai reachable-rate (93.3% ->
    46.6%, vs. 53.5% at `{2,2,2}` and 62.2% at `{3,3,3}`), and the best precision — P(hand
    eventually finishes | `'reachable'`) vs. P(hand eventually finishes | not) — at shanten 1-3,
    the buckets that mattered (shanten 1: 22.4% vs. 17.0%, a 5.4-point gap, the widest of the
    three thresholds tried; shanten 2: 22.0% vs. 18.3%; shanten 3: 19.8% vs. 18.3%).
    Un-symmetric variants (e.g. `{1,2,2}`) were checked too and did not distinguish themselves
    from the symmetric `{2,2,2}` — the improvement comes from tightening all three together, not
    from any single family dominating.

    **Read the precision numbers honestly, not as a clean win (explicit instruction for this
    pass):** ground truth here is "did seat 0 eventually win the hand" (always >=8 points by
    construction of the win-legality gate, confirmed by a sanity check every report run
    performs). Seat 0 is always played by the same efficiency-only bot policy as every other
    seat — not a coached human optimizing for the 8-point minimum — and P(seat 0 eventually
    wins) sits nearly flat (~18-20%) across shanten 1 through 5 regardless of prediction. Most of
    the outcome variance is 4-player race/wall-exhaustion noise unrelated to hand quality at the
    sampled decision point, which caps how much precision lift ANY estimate-based signal can
    show against this ground truth. The clean, low-noise evidence the fix works is the
    reachable-rate correction (93.3% -> 46.6%, no longer near-universal); the precision numbers
    are corroborating, not the headline claim. The precision figures are also built from
    non-independent samples — every hand contributes multiple decision points, all sharing that
    one hand's single outcome label — so the effective sample size is ~2,010 hands, not the raw
    sample count, and the shanten-1 5.4-point gap carries no error bar; the `{1,1,1}` threshold
    rests on the reachable-rate correction above, not on that gap.

    **Amendment (2026-08-22, item #41 Part 2):** the `SIMPLES_HONORS_CREDIBLE_TILES_NEEDED_MAX`
    threshold above (`= 1`) was calibrated against `candidate.tilesNeeded.length` — DEDUPED by
    tile type — not a raw physical tile count. Item #41 found this currency choice itself was a
    bug (a concealed pung of one offending honor dedupes to the same "1" as a genuinely-isolated
    single tile) and re-swept the threshold against the corrected raw-physical-count currency for
    fans 68/76; see item #41 for the new number and its own measured justification.
    `FLUSH_CREDIBLE_TILES_NEEDED_MAX` (fans 22/50) was measured the same pass and knowingly left on
    the deduped currency — see item #41 for why.

    **Recorded, explicitly NOT addressed this pass (scoped instruction: gate three families,
    not ten):** of pre-tenpai samples still `crediblePointsTotal`-'reachable' after the `{1,1,1}`
    gate, 95.2% would flip to non-reachable if the other 7 families (All Pungs 49, Dragon Pung
    59, Big Three Dragons 2, Prevalent/Seat Wind 60/61) were excluded entirely too — they were
    comparatively invisible against the original inflation but dominate what is left once the
    worst three are fixed. A follow-up gating pass on those seven is very likely warranted;
    deliberately not built this session pending its own measurement.

    **A second, distinct, higher-priority gap found during this pass's shanten=-1 investigation,
    also explicitly NOT fixed here:** `computeWaits` (`waits.ts`) only computes anything at
    exactly `shanten === 0` — `if (calculateShanten(...).shanten !== 0) return []`. A hand that
    is ALREADY structurally complete (shanten -1) but under the 8-point minimum — confirmed via
    2 hand-decomposed real samples from the harness's own captured raw tile data, e.g. 4 exposed
    melds + a genuine concealed pair, correctly complete by the shanten formula — falls through
    `computeWaits` to `[]`, so `computeHandPlan`'s `bestCaseReachesMinimum` stays `null` even
    though the CURRENT score is trivially and exactly computable (no draw-simulation needed —
    the hand is sitting there, already formed). `minimumPointsStatus` then falls back to the
    same estimate-based logic as any earlier-game hand, reporting `'unknown'` on 39% of these
    samples (55/140 in the 2,000-hand dataset) for a position with a KNOWN, EXACT answer sitting
    unused. This is precisely the "1-7 point dead zone" trap SPEC §6 names as the panel's single
    most valuable thing to say, caught live and not hypothetically — a real bot was forced to
    break an already-formed hand because it didn't meet the minimum, and the coach's own
    behavior at that exact moment is nearly as uninformative as before this pass. Extending
    `computeWaits`'/`computeHandPlan`'s domain to cover shanten <= -1 is a real, scoped fix (not
    this pass — touches `waits.ts`, and needs its own design decision: what win-method context to
    assume for a hand that was never actually completed by a real draw/claim event).

    **Validation:** harness committed separately (`validation/src/selfplay/`, its own commit,
    before any production code) so the calibration numbers above are reproducible from a
    recorded seed range, not asserted from memory. No changes to `scoring/`, `win-detection.ts`,
    or `exclusions.ts` — `bestCaseTotal`'s own selection loop is untouched; `crediblePointsTotal`
    reuses the exact same compatibility functions via a shared `selectCompatibleRoute` helper so
    the two can never drift apart on anything but admission. Full engine suite green (567 tests,
    1 pre-existing skip), typecheck clean across all three workspaces (`engine`, `ui`,
    `validation`). Two new fixtures in `hints.test.ts`, one built from a REAL self-played hand
    (seed 0, turn 2 of the calibration dataset) rather than hand-constructed, pinning both the
    flip (`bestCaseTotal` 50, unchanged; `crediblePointsTotal` 7, correctly gated) and that the
    gate is a proximity requirement, not a blanket ban (a 5-pairs-plus-3-singles hand still
    admits Seven Pairs into `credibleSelected` once genuinely close).
38. **Initial deal order and physical wall mapping corrected (2026-08-16).**
    The engine previously handed out 13 rounds of one tile to each seat, and
    performed each Flower replacement immediately. That produced the right
    final tile *counts* but not the official physical deal. **Status:
    CONFIRMED, §3.5.7 items 4-6 (p.10-11)**: every player builds 18 two-high
    stacks (144 tiles total); the dealer takes the first four tiles, followed
    by South/West/North, repeated three times; East then takes the upper tiles
    of the first and third stacks ("one and three"), the other seats take one
    each, and only after the 53 primary tiles are distributed are Flowers
    exposed and replaced from the back, dealer first. `performInitialDeal`
    now owns that sequence and supplies deterministic presentation steps, so
    engine allocation and animation cannot drift. The shuffled array remains
    draw order; UI physical slots 48-53 map as `[48,52,49,50,51,53]` to show
    the one-and-three removal without changing wall order. The exact break is
    still item #17's dealer-anchored rendering convention, not dice metadata.
39. **`rankDiscards`' route-aware tie-break, and the tenpai ranking criterion it needed
    (2026-08-22) — a non-rulebook calibration ruling, same class as item #37.** `mcr_EN.pdf` has
    nothing to say about how a coach or bot should order discards that are already efficiency-
    equivalent; this is a design decision, backed by measurement, not a rulebook citation — same
    posture as items #16, #35, and #37.

    **The defect:** `computeBestMoveHint` was points-blind. `rankDiscards` (`bots/policy.ts`)
    narrows every discard decision to the best-`resultingShanten` (efficiency-tied) group via
    `evaluateDiscards`, then tie-broke purely on `legacyDiscardCompare` (ukeire, then honor/
    terminal flexibility, then a fixed type order) — never consulting `estimateFanTargets` or
    `computeRouteToPoints` at all. Found live, playtesting the new Route to Eight Points tab: a
    hand whose 8-point tab named All Pungs as the current route with 7 Dots among its helpful
    tiles, while Best Move recommended discarding 7 Dots — the two tabs contradicting each other
    in the same Strategy Coach modal.

    **Explicit scope constraint (owner instruction): not a points-aware discard SEARCH.**
    Efficiency still decides which discards are in the tied group (`rankDiscards`' own
    `resultingShanten` filter, unchanged) — route-awareness only orders WITHIN an already
    efficiency-tied group, as an additional tie-break layered onto `legacyDiscardCompare`, not a
    replacement for it.

    **First measurement (`validation/src/selfplay/tiebreak-measure.ts`, 200 hands, seeds
    5000-5199, production `chooseMove` on every seat, decisions ONLY observed — no bot behavior
    changed yet): ranked tied candidates by post-discard `crediblePointsTotal` at EVERY shanten,
    including tenpai.** 2,659 genuine tie-break decisions (2+ distinct tied types). Today's
    (pre-fix) top pick differed from that route-aware pick, and actively forwent credible points
    a same-efficiency alternative would have kept, on 27.5% of decisions overall — spiking to
    46.2% at tenpai (shanten 0). Not rare.

    **Owner review flagged the tenpai bucket's criterion as wrong, and — separately — asked
    whether that alone explained the 46.2% figure. It mostly didn't; the hypothesis was measured,
    not assumed, and the answer surprised both directions of the guess.** `crediblePointsTotal`
    is an estimate; at tenpai an EXACT answer already exists
    (`computeHandPlan`'s `bestCaseReachesMinimum`, built from real `computeWaits` + `scoreHand`
    over every wait and both win methods) — `minimumPointsStatus` itself already refuses to let
    the estimate outrank that exact answer (item #37), so ranking tenpai ties by the estimate
    was inconsistent with the engine's own precedence rule. A SECOND measurement, using a
    candidate corrected criterion (worst-case real score across the resulting waits — the same
    `allBasicPoints` `worstCaseReachesMinimum` already computes, taken as a value), found the
    tenpai divergence rate barely moved: 46.2% -> 44.3%, a real but modest 1.9-point drop, on the
    SAME 200 hands/seeds. **The "wrong criterion" hypothesis was measured and largely DISPROVED,
    not confirmed** — most of the tenpai divergence is a genuine property of the ukeire/flex
    tie-break at tenpai, not a measurement artifact. Recorded here explicitly so this correction
    doesn't get re-litigated from the discarded hypothesis later.

    **A second, independent correction followed immediately: worst-case-across-waits is itself
    the wrong AGGREGATION for a ranking, even though it's the right philosophy for a WARNING.**
    `worstCaseReachesMinimum`'s own doc comment frames that number as a caution ("some of your
    waits wouldn't reach the 8-point minimum") — a fundamentally different job from ranking
    candidates by value. `scoreHand` floors every winning hand at >=8 via Chicken Hand's own
    zero-fan minimum, so a wait scoring 1-7 is a DEAD wait — it can never legally be declared,
    not a "cheap" one. Averaging over or flooring against dead waits ranks a hand whose waits
    score {6, 6} (unwinnable on EITHER) ABOVE one scoring {4, 20} (winnable) — exactly backwards.

    **Final, shipped tenpai criterion: rank by the number of LIVE accepting tiles — waits whose
    resulting hand clears `MINIMUM_POINTS_TO_WIN` on at least one win method — tie-broken by the
    best real score among those live tiles. Dead waits are ignored entirely, never averaged in or
    floored against.** Pre-tenpai criterion is unchanged: post-discard `crediblePointsTotal`, the
    same gated/calibrated total `minimumPointsStatus`'s own pre-tenpai fallback already trusts,
    never `bestCaseTotal`'s inflated ceiling.

    **Guard (owner instruction): route-aware ordering is skipped entirely — falling back to the
    existing efficiency-only `legacyDiscardCompare` — whenever the baseline (pre-route-aware) top
    candidate's own resulting `minimumPointsStatus` is `'unknown'`.** Steering a beginner's
    discards toward a route the engine itself won't vouch for is worse than staying efficiency-
    neutral. `'unknown'` is reachable only pre-tenpai (`bestCaseReachesMinimum` is non-null
    exactly at tenpai — item #37), so this guard can never fire on the tenpai branch; there is
    always an exact answer there.

    ~~**This guard's OWN condition was wrong — see item #46 for the full account, kept there
    deliberately (not edited away here) so the reasoning that caught it survives, and nobody
    reinstates `minimumPointsStatus === 'unknown'` believing it was merely style.** Short form:
    this conflated "no combination of credible routes reaches 8 points yet" with "no route is
    worth protecting from THIS discard" — two different questions, and `'unknown'` answers only
    the first. It also keys on a condition true for the ORDINARY pre-tenpai hand (~53% of turns,
    items #37/#41), not a rare one — the guard disabled route protection almost exactly when a
    mid-hand player needed it most, the opposite of what this item's own reasoning intended.
    Re-specified, item #46, to `isCurrentRouteCandidate` finding nothing in `credibleSelected` —
    the identical predicate `routeLeanFeature` (item #42/#43) already uses to decide whether to
    print its "current route" bullet at all.~~ — **corrected, item #46 (2026-08-23).**

    **Implementation:** `routeAwareTieBreakValues` (`hints.ts`) computes the per-candidate value
    map (range-appropriate criterion + guard) and is exported; `rankDiscards` (`bots/policy.ts`)
    sorts by `legacyDiscardCompare` first (establishing the baseline the guard reads), applies
    the route-aware values as a primary key when non-null, and falls back to
    `legacyDiscardCompare` as the final tie-break either way. `chooseDiscard`/`chooseMove` and
    `computeBestMoveHint` both gained an optional `context: WinCircumstanceContext` parameter and
    now share this identical path (SPEC.md §6: "Hint engine and bot AI share the same evaluation
    core") — a bot's actual discard and Best Move's recommendation can no longer disagree, which
    is what a `hints.ts` <-> `bots/policy.ts` module cycle now exists to guarantee (function-level
    only — no top-level eager evaluation depends on it; verified safe via typecheck + the full
    suite, not assumed). `computeBestMoveHint`'s new `context` parameter is optional and defaults
    to `{}` — `BestMoveTab.tsx` does not thread `prevailingWind`/`seatWind` through yet (a small,
    independent lane-C follow-up: OPEN-WORK.md §A), so Prevalent/Seat Wind (fanId 60/61) simply
    never appear as route-aware candidates from that call site, same undefined-safe posture
    `estimateWindTargets` already has elsewhere.

    **By-product measurement of the FINAL, shipped behavior** (same script, rewritten to call the
    real exported `routeAwareTieBreakValues`/`rankDiscards` directly rather than a parallel
    reimplementation, so it cannot drift from production; same seed range, but now genuinely
    replayed — the fix changes actual bot play, so this is a different self-play population than
    the observe-only runs above, not a re-measurement of the same trajectories): 2,517 genuine
    tie-break decisions across the same 200 hands. Guard fires (falls back to efficiency-only) on
    37.8% of decisions overall — 0% at tenpai (as designed — `'unknown'` cannot occur there), 35-
    64% pre-tenpai depending on shanten. Production's actual pick differs from what a pre-fix,
    efficiency-only ranking would have chosen on 9.3% of decisions overall (234/2,517) — far
    lower than the first pass's 27.5%/46.2% headline figures, because those numbers were measuring
    a criterion that has since been shown wrong on two separate counts (crediblePointsTotal at
    tenpai; then worst-case-across-waits) — a more conservative, non-noisy criterion agrees with
    the old ranking far more often than either superseded approximation suggested. By shanten:
    0->9.6%, 1->5.5%, 2->8.7%, 3->10.6%, 4->21.0%, 5->50.0% (n=20 at shanten 5 — noisy, same
    non-independence caveat as below). This is reported as a by-product sanity check, not a gate
    — the decision to build was already made and measured (above); this only confirms the shipped
    code behaves as designed.

    **Non-independence (same posture as item #37's own precision-figures note): every measurement
    above comes from a handful of hundred-hand self-play runs, many decisions per hand, correlated
    within a hand's own trajectory — none of the rates in this item carry an error bar.**

    **Validation:** full engine suite green (570 tests, 1 pre-existing skip) and full UI suite
    green (487 tests) after the change; `policy.test.ts`'s headless-simulation timeout bumped
    45s -> 90s with a comment explaining why (every seat's discard decisions now pay the
    route-aware cost, not just a hint request for one seat) — measured, not guessed, same
    discipline as that test's own prior bump. `hints.test.ts` gained a fixture built from a real
    self-played hand reproducing the original justification-text bug (see the separate,
    independent fix below) rather than hand-constructed.

    **A separate, independently-fixed defect found alongside this one, same session:**
    `flexibilityFeature`'s "Keeps X alive" prose used to gate on `RouteRow.viable` alone — a
    GROUP-wide signal ("could SOME tied candidate still reach this shape") that stayed true even
    when the RECOMMENDED discard's own number for that shape was nowhere close, producing e.g.
    "Keeps Seven Pairs alive" on a hand whose own table showed Seven Pairs 3-shanten against
    Standard's 1 — a route the 8-point tab had independently flagged ceiling-only. Fixed by also
    requiring the recommended discard's own `route.shanten` stay within margin of its own
    `resultingShanten`; `RouteRow.viable` itself (the table's own display) is unchanged — still
    group-wide, per `kickoffLiveHand`'s existing, deliberately-preserved fixture.

    **AMENDED, item #44 (2026-08-23):** the PRE-TENPAI ranking criterion this item shipped
    (`crediblePointsTotal`) turned out to be a flaw in this item's OWN spec, not a later coding
    error — a set-membership sum, blind to how close a qualifying family actually is, so it
    cannot detect a discard that damages an already-credible family's own probability without
    eliminating it. Re-specified to `credibleValueTotal` (probability-weighted) — see item #44
    for the full account, the live repro, and the measured before/after divergence rate (10.5%
    of scored pre-tenpai ties). The TENPAI criterion this item shipped (live accepting tiles,
    then best real score) is UNCHANGED and was never in question.
40. **`estimateAllPungs` silently withheld a 0-shanten estimate — a tilesNeeded-naming failure
    used as a distance proxy, not a rulebook question (2026-08-22).** Found from a real exported
    live hand (East round, hand 4, seat 0): concealed West Wind x3, 1 Dots, Red Dragon, with
    exposed pung 3 Characters, exposed pung 6 Bamboo, exposed kong 7 Dots. `estimateAllPungs`
    returned `null` for this hand — verified directly (`estimateAllPungs(hand)` called against
    the reconstructed real hand, not inferred), and traced to confirm which of the function's
    three possible exits fired: not the chow-meld guard (no chow present), not `shanten ===
    Infinity` (the function's own `allPungsShantenFromCounts` computes shanten 0 for this hand —
    three melded pung/kong-equivalent sets plus the concealed West Wind triplet as a fourth,
    missing only the pair, since neither 1 Dots nor Red Dragon has a second copy). The actual
    exit was a THIRD condition: `if (status === 'inProgress' && tilesNeeded.length === 0) return
    null`. `tilesNeeded` is built only from concealed counts at exactly 2 (an existing
    pair-toward-pung's next copy) — a hand missing its pair ENTIRELY, from two untouched singles,
    has nothing to name there even at shanten 0. The guard conflated "I couldn't name a specific
    tile" with "this is too far off to bother," when the real distance metric (shanten) was
    already computed one line above it and simply went unconsulted.

    **Genuinely close, not genuinely impossible** — the estimator's own shanten math (correct)
    said one tile away; only its separate, best-effort tile-naming heuristic came up empty, and
    the guard let that empty result overrule the real answer.

    **Fix: removed the tilesNeeded-based skip entirely; `shanten === Infinity` (unchanged, already
    present) is the only "too far" gate this function needs.** `tilesNeeded` is now explicitly
    best-effort, including empty, for both possible reasons: a genuinely `'locked'` (complete)
    hand, or an `'inProgress'` hand whose distance is real but has no single tile to point at yet.
    `completionProbability` already decays smoothly with real shanten distance without needing an
    extra hard cutoff — same posture `estimateSevenPairs` already has (it never had an analogous
    tilesNeeded-driven skip at all, one of the findings from the audit below).

    **Audited every other estimator in `fan-targets.ts` for the same conflation (a real distance
    metric computed and then ignored in favor of a tilesNeeded-emptiness proxy) — `estimateAllPungs`
    was the only one with it.** `estimateHalfFullFlush` (fan 22/50) and `estimateSimplesAndHonors`
    (fan 68/76) also derive `status` from `tilesNeeded.length === 0`, but for those two families
    `tilesNeeded` genuinely IS the distance metric (a count of predicate-violating tiles still
    present) — zero violations really does mean complete, so the equivalence is correct there, not
    a conflation. `estimateSevenPairs`, `estimateDragonTargets`/windTarget's "too speculative"
    skips are gated on `concealedCount === 0` (a real zero-progress signal), not on tilesNeeded
    naming. Only `estimateAllPungs` had an independently-computed exact distance sitting unused
    next to a naming-based skip standing in for it.

    **Resulting ambiguity, handled:** `tilesNeeded: []` no longer implies `status === 'locked'`
    for any caller who might have assumed the reverse of the field's documented guarantee
    (`'locked'` always empties it, but empty does not always mean `'locked'`). `FanTargetEstimate`'s
    own doc comment corrected to say so explicitly — never infer `'locked'` from `tilesNeeded`,
    always read `.status`. Checked every consumer of `tilesNeeded.length` in `packages/engine` and
    `packages/ui`: `passesCredibilityGate` (`hints.ts`) never special-cases fan 49 (falls to its
    `default: return true`, unaffected either way); `RouteToPointsTab.tsx` already reads `.status`
    for its `locked` flag and only separately checks `tilesNeeded.length > 0` to decide whether to
    render a "Helpful tiles" line — so the new `inProgress` + empty-`tilesNeeded` combination now
    simply renders without that line, correctly, with no UI change required.

    **Two existing fixtures were passing BECAUSE of the bug, not despite it** — both updated
    rather than left green on the old assumption: `fan-targets.test.ts`'s "returns null when
    nothing is even a pair yet" (13 singles, shanten 8 — now correctly reports `inProgress`,
    empty `tilesNeeded`, `completionProbability` 0, not withheld) and `estimateFanTargets`'s
    "returns an empty array for a hand with no reachable v1 targets" (4 melded pungs across
    suits/honors + 1 concealed single — this is ALSO a genuine, maximally-distant All Pungs
    target under the same "four sets, missing only the pair" shape, independently confirming the
    bug wasn't specific to one hand). New regression fixture reproduces the real exported hand
    verbatim, asserting `status: 'inProgress'`, `tilesNeeded: []`, `completionProbability` ≈ 2/3
    (shanten 0 against this hand's own `worst = 8 - 2×3 = 2` scale).

    **Validation:** full engine suite green (571 tests, 1 pre-existing skip), typecheck clean
    across all three workspaces.
41. **Two more `estimateAllPungs` gaps on the SAME live hand item #40 was found from — a
    naming gap item #40's own fallback didn't cover, and a probability-monotonicity bug in the
    formula right below it (2026-08-22).**

    **1a — missing-pair naming, still incomplete after item #40.** Item #40 removed the guard
    that discarded the estimate outright, but left `tilesNeeded` computed only from concealed
    counts at exactly 2 (an existing pair-toward-pung's next copy). On the real hand itself
    (concealed West Wind pung + 1 Dots + Red Dragon, three sets melded) neither remaining single
    has a count-2 partner, so `tilesNeeded` stayed empty even after item #40's fix — the estimate
    was no longer withheld, but still named nothing on a hand at genuine 0-shanten, where BOTH
    singles are real single-wait tenpai targets (discard one, wait on the other). Fixed by a
    scoped fallback: when no count-2 group exists AND four pung/kong-equivalent sets (melded or
    concealed) are already complete, every remaining concealed single is named as a pair
    candidate. Deliberately scoped to that exact shape rather than "tilesNeeded is empty" in
    general — a hand merely far from complete (13 singles, shanten 8) has no real pair candidate
    to name, and naming every single there would misrepresent distance as near-completion the
    same way item #40's own guard once misrepresented naming failure as distance.

    **1b — `completionProbability`'s denominator penalized melds instead of ignoring them.** The
    formula used `worst = 8 - 2*meldCount` as both the shanten ceiling AND the probability
    denominator: `(worst - shanten) / (worst + 1)`. shanten is already an absolute distance-to-
    complete count — 0-shanten means "one tile away" whether that tile budget came from 3 melds
    or 0 — but scaling the denominator down with meldCount made the SAME shanten value score
    LOWER confidence the more melds a hand had. On the item #40 hand itself (meldCount 3,
    shanten 0): old formula gave `(2-0)/3 = 2/3`, while an equally-0-shanten concealed hand (0
    melds) gave `8/9` — same distance, different confidence, purely from how much of that
    distance was already locked in as melds, which is backwards: more committed progress should
    never score less confident than the same distance un-committed. Fixed by using a FIXED
    denominator (`ALL_PUNGS_WORST_SHANTEN = 8`, the true meldless worst case) regardless of
    `meldCount`, so `completionProbability` now depends only on shanten. The item #40 hand now
    reads `8/9`, matching what a concealed hand at the same shanten would show.

    **Audited every other `'shanten'`-basis estimator for the same meldCount-scaled-denominator
    pattern — `estimateAllPungs` was the only one with it.** `estimateSevenPairs` is structurally
    concealed-only (`hand.melds.length > 0` returns `null` immediately), so its fixed `(6 -
    shanten) / 7` denominator was never exposed to a meld-scaling choice in the first place.
    `estimateDragonTargets`/Big Three Dragons use `concealedCount / 3` and a discrete "how many
    of 3 dragons are already complete" count — neither is a shanten-scaled ratio at all, so
    there's no analogous denominator to get wrong.

    **Both fixes found on the SAME hand, not two unrelated bugs stacked coincidentally** — item
    #40's fixture (`fan-targets.test.ts`, the four-melded-pungs-plus-one-single case) was ALSO
    silently on the wrong side of 1a (empty `tilesNeeded` where a real target exists) and 1b
    (`completionProbability: 0` where the fixed-denominator formula gives `8/9`) the whole time;
    both existing fixtures updated in place rather than left green on the old assumption, same
    posture item #40 itself used for its own predecessor fixtures.

    **Part 2 — `passesCredibilityGate`'s admission bar for the OTHER two gated families
    (item #37's own Half/Full Flush 22/50 and All Simples/No Honors 68/76) was reading the
    wrong CURRENCY, not just an uncalibrated threshold.** `hints.ts`'s gate compared
    `candidate.tilesNeeded.length` against `SIMPLES_HONORS_CREDIBLE_TILES_NEEDED_MAX` /
    `FLUSH_CREDIBLE_TILES_NEEDED_MAX` (both `= 1`, item #37) — but `tilesNeeded` is deduped by
    tile TYPE (`FanTargetEstimate`'s own documented contract: it names distinct tiles to show a
    player, not a distance count). A concealed PUNG of a single offending type — three West Winds
    for No Honors, or three off-suit Dots for a Characters flush — dedupes to ONE type and passed
    the `{1}` gate exactly as easily as a hand with one genuinely-isolated offending tile, even
    though a pung represents 3 physical tiles standing in the way, not 1.

    **Measured before fixing (`validation/src/selfplay/raw-count-recalibrate.ts`, the same
    2,000-hand harness as item #37, reusing its `samples.jsonl`/`outcomes.jsonl`, seeds
    [5000,7000)):** among candidates that pass the deduped `{1}` gate, the real raw physical
    count is >1 for **48.0%** of All Simples/No Honors candidates (4,651/9,696) and **60.8%** of
    Half/Full Flush candidates (424/697). The standalone live-harness check
    (`selfplay:simples-honors-gate`, a fresh, independent 2,000-hand self-play run rather than a
    replay of the same dataset) found a smaller but still substantial 28.6%/30.0% split for fans
    68/76 respectively — the exact number moves with the dataset (expected, no error bar per
    item #37's own non-independence note) but the conclusion doesn't: this was never a rare edge
    case. Flush candidates are far rarer overall (697 vs. 9,696 gate-passers in the same
    dataset) so the ABSOLUTE volume of mis-admitted flush candidates is much smaller, but the
    PROPORTION affected is not smaller — an earlier draft of this fix assumed it would be
    ("few distinct off-suit types repeat identically") and that assumption was WRONG, caught by
    running the measurement instead of shipping the assumption. Both families are fixed together.

    **Fix:** `rawOffendingTileCount(concealedCounts, tilesNeeded)` — sums `concealedCounts` back
    over exactly the types already named in `tilesNeeded`. This works for both families without
    re-deriving either one's own offending predicate a second time in `hints.ts`: each
    estimator's own `tilesNeeded` is already exactly "every offending type, deduped" (see each
    family's own `tilesNeeded` line in `fan-targets.ts`), so re-expanding it against
    `concealedCounts` recovers the raw physical count directly. One shared helper, not two
    family-specific ones (an earlier draft had a `isHonorTypeId`/`isTerminalTypeId`-based
    predicate specific to 68/76 — replaced once the shared-helper approach was found, simpler and
    covering flush for free).

    **Re-swept `{1,1,1}` / `{2,2,2}` / `{3,3,3}` on the corrected raw currency, same dataset, same
    method as item #37 (Seven Pairs' gate held at 1 throughout — untouched by this currency
    question):**

    | flushMax / simplesHonorsMax | pre-tenpai reachable-rate | shanten-1 PPV | shanten-2 PPV | shanten-3 PPV |
    |---|---|---|---|---|
    | deduped `{1,1,1}` (shipped baseline, item #37) | 50.9% | 26.2% | 25.1% | 21.5% |
    | raw `{1,1,1}` | **47.4%** | **26.9%** | **25.8%** | **21.8%** |
    | raw `{2,2,2}` | 51.9% | 26.1% | 24.4% | 22.0% |
    | raw `{3,3,3}` | 58.2% | 25.6% | 23.7% | 21.5% |

    Raw `{1,1,1}` wins outright: it tightens the reachable-rate further than the deduped baseline
    (47.4% vs. 50.9% — correctly, since some deduped-baseline "reachable" calls were only that
    generous because of the dedup bug this pass fixes) while ALSO improving precision at every
    shanten bucket 1-3 versus the deduped baseline — both raw `{2,2,2}` and raw `{3,3,3}` are
    looser on both measures. **The threshold NUMBERS are therefore unchanged (still `= 1` for
    both constants) — only what they count changed.** `docs/rules/decisions.md` item #37 itself
    amended in place to note the currency this threshold was originally calibrated against.

    **Validation:** full engine suite green (572 tests, 1 pre-existing skip), typecheck clean
    across all three workspaces. Two new regression fixtures in `hints.test.ts` (one per family)
    pin the exact flip: a candidate whose `tilesNeeded` dedupes to one type, still admitted into
    the ungated `selected` walk, now correctly excluded from `credibleSelected`.

42. **Best Move's "shape lean" bullet was ungrounded and asymmetric — replaced with a route
    reading grounded in `computeRouteToPoints`, a same-tab context-mismatch bug fixed alongside
    it, and the resulting silence measured rather than assumed (2026-08-23).**

    **The bug, found live:** on a hand (5m5m 8m9m 6p6p 1s4s6s8s9s + an exposed pung of 3
    Bamboo), Best Move's "Why this is the strongest move" panel said "Your hand already leans
    towards chows — 4 types with a chow connection, vs. 2 paired or better," while the 8-point
    route tab, open in the same modal on the same hand, named All Pungs as the current route.
    `shapeLeanFeature` (`hints.ts`) counted `pairish` (types with 2+ ACTUAL copies) against
    `chowish` (types with ANY same-suit tile 1-2 ranks away — one physical tile, and only
    checked FORWARD, `delta = 1..2`, never backward) — not comparable units. On this hand: 2
    real completed pairs (5m5m, 6p6p) vs. 4 scattered singletons each merely touching a
    different neighbour (8m→9m; 4s→6s; 6s→8s; 8s→9s). The metric was also completely
    independent of the engine's own fan-value machinery — `estimateFanTargets`/
    `computeRouteToPoints` (Phase 10 Stage 3, items #35/#37/#40/#41) already existed and already
    disagreed with it on this exact hand, but Best Move never consulted them for this bullet.
    The discard itself (1 Bamboo, a genuine isolated singleton per `isolationFeature`) was
    correct — this was a wrong-REASON bug, not a wrong-move bug, but in a teaching tool the
    reason is the product.

    **Ruling (owner, general principle — not scoped to the chow case): Best Move never states a
    direction it can't price.** A shape lean is a fact about tiles; a route is a claim about
    points, and a beginner reads the first as the second. `shapeLeanFeature` deleted outright,
    not patched — replaced by `routeLeanFeature`, which reads
    `computeRouteToPoints(hand, context).credibleSelected[0]` (the SAME array
    `RouteToPointsTab.tsx`'s `routeRole` renders as "Current route" — the highest-value family
    that already survived `passesCredibilityGate`, items #37/#41) and phrases the bullet
    directly off that `FanTargetEstimate` (its real `points`/`tilesNeeded`/`status`), never a
    re-derived approximation. When `credibleSelected` is empty there is nothing to price, so
    this returns `null` and Best Move shows one fewer bullet — deliberately, per this same
    ruling: silence beats a wrong claim, including for a hand that LOOKS chow-shaped under the
    old heuristic. No fallback heuristic reinstated for that case.

    **Item 1 — a same-tab context mismatch, found while implementing the grounding fix, fixed
    in the same pass (not deferred).** `BestMoveTab.tsx` called `computeBestMoveHint(hand)` with
    NO context, while `RouteToPointsTab.tsx` (and `HandPlanTab.tsx`) already passed
    `{ prevailingWind, seatWind }`. Grounding Best Move's route-lean bullet in
    `computeRouteToPoints` is worthless if the two tabs call it with different arguments —
    Prevalent Wind (60) / Seat Wind (61) could never appear as a Best Move candidate even when
    RouteToPointsTab showed them as the hand's current route. `hints.ts`'s own doc comment on
    `computeBestMoveHint` had explicitly logged this as "a small, independent lane-C follow-up,
    not required for this fix to be correct" (decisions.md #39) — no longer true once Best Move
    reads `computeRouteToPoints` itself, so fixed here rather than left stranded again. Fix:
    `BestMoveTab.tsx` now takes `prevailingWind`/`seatWind` props (same shape as
    `HandPlanTab`/`RouteToPointsTab`) and passes them through; `HintPanel.tsx`'s render call
    updated to supply them (it already had both in scope for the other two tabs).

    **Item 3 — correction to an initial follow-up proposal.** A prior draft of this fix logged
    "add `estimateAllChows` (fan 63)" as the follow-up for Stage 3's missing chow coverage.
    Corrected: All Chows is 2 points and, even with a perfect estimator, could never carry a
    route to the 8-point minimum by itself — building it would be real cross-rank shanten-search
    work (unlike `estimateAllPungs`, chow blocks compete across adjacent RANKS within a suit, so
    a correct distance metric needs `standardShantenFromCounts`' own `searchBlocks()`-style
    search restricted to chow-only blocks, not a greedy count) for a candidate that could never
    move `crediblePointsTotal` past the minimum on its own. Logged instead, explicitly, in
    `OPEN-WORK.md §B`: the chow-based fans that CAN clear 8 alone — Pure Straight (28, 16pts),
    Three-Suited Terminal Chows (29, 16pts), Pure Shifted Chows (30, 16pts), Mixed Straight (39,
    8pts), Mixed Triple Chow (41, 8pts) — named individually so a future pass can't build the
    cheap, signal-free estimator and call the gap closed.

    **Item 4 — measured, not assumed (`validation/src/selfplay/best-move-bullets-measure.ts` +
    `best-move-bullets-report.ts`, a FRESH 400-hand self-play run, seeds [100000, 100400), 6,640
    of seat 0's own discard decisions, `BOT_PRESETS.balanced` both sides, real
    `{prevailingWind, seatWind}` context per decision — not a replay of `report.ts`'s stored
    summary-only dataset, which doesn't carry real tile-instance state):**
    **SUPERSEDED — see item #43.** This measurement was taken against a since-fixed bug: the
    first `routeLeanFeature` read `credibleSelected[0]` raw, without excluding LOCKED
    candidates, so it disagreed with `RouteToPointsTab.tsx`'s own definition of "current route"
    (item #43's finding — a locked, low-value family topping the sort could still win the
    bullet). The table below reflects that buggy definition; item #43 has the corrected
    re-measurement plus the item-2 (named-fan-value) and item-3 (tenpai-silence-cause) analysis
    the owner asked for on top of it.

    | shanten bucket | n | route-lean fires | 0 bullets | 1 | 2 | 3 |
    |---|---|---|---|---|---|---|
    | tenpai (0) | 2,655 | **42.1%** | 42.5% | 52.1% | 5.4% | 0.0% |
    | 1-shanten | 1,528 | 94.4% | 3.9% | 58.0% | 35.5% | 2.6% |
    | 2-shanten | 1,164 | 99.1% | 0.3% | 30.8% | 55.6% | 13.3% |
    | 3-shanten | 794 | 99.4% | 0.0% | 7.2% | 45.2% | 47.6% |
    | 4+-shanten | 469 | 99.8% | 0.0% | 1.1% | 17.3% | 81.7% |
    | pre-tenpai overall (shanten > 0) | 3,955 | **97.4%** | **1.6%** | — | — | — |

    **The pre-tenpai worry the owner raised did not materialize** — the {1,1,1} credibility
    gate (items #37/#41) tightened `minimumPointsStatus === 'reachable'` from ~93% to ~47% of
    pre-tenpai turns, and the concern was that `credibleSelected` riding on the same gate would
    go similarly quiet. It doesn't: `credibleSelected` non-empty (routeLeanFeature fires) is a
    substantially WEAKER condition than `minimumPointsStatus === 'reachable'` — a single
    genuinely-honor-free hand trivially LOCKS IN No Honors (fan 76, 1 point; `tilesNeeded = []`
    the instant no honor tile is held) or clears the flush/simples-honors gate on real structure
    long before the hand's TOTAL clears 8 points. Pre-tenpai silence is rare: 97.4% fire rate,
    only 1.6% of pre-tenpai decisions show zero bullets at all (isolation, route-lean, AND
    flexibility all absent simultaneously).

    **What the data found instead: TENPAI is where this bullet goes quietest (42.1%, vs. 94-99%
    at every earlier shanten), and 42.5% of tenpai decisions show zero bullets at all.** Not
    measured to a root cause this pass (would need per-candidate logging this run didn't
    capture), but two mechanisms in the code plausibly compound: (a) at tenpai,
    `computeHandPlan`'s `lockedInFans` switches from the meld-only `lockedInFansFromMelds` to
    the real waits-derived `intersectFanMatches` — a richer, more exact locked-in set that
    `selectCompatibleRoute` seeds `chosenFanIds` from, so more Stage-3 candidates get excluded
    via `areExclusive`/`isRouteCompatible` against something already real and locked in; ~~(b) a
    hand this close to done has usually committed to a specific shape, and if that shape is
    chow-based, item 3's own finding applies directly — none of the 10 Stage 3 families cover it
    structurally, so nothing is left to surface. Both point at the same place item 3 already
    flagged (missing chow-family coverage), rather than a new defect in this fix~~ — **item #43
    directly instrumented this instead of leaving both mechanisms as speculation: (a) is
    CONFIRMED as the dominant cause (57.4% of tenpai silence is exactly this exclusion, and it is
    LITERALLY ZERO at every pre-tenpai bucket — a clean mechanical split, not a guess); the (b)
    chow-gap explanation above was NOT the primary driver and should not have been offered as a
    headline explanation off an unmeasured hunch — see item #43's own table.** Recorded honestly
    as unverified-to-root-cause when first written, then tested rather than left that way — **Not
    a blocker for this ship** (per the owner's own framing: silence beats a wrong claim).

    **Validation:** full engine suite green (575 tests, 1 pre-existing skip) and full UI suite
    green (502 tests), typecheck clean across all three workspaces. Two new `hints.test.ts`
    fixtures: the exact live hand above (`credibleSelected[0].fanId === 49`, the route-lean
    bullet names "All Pungs" and never mentions "chow"), and a constructed hand with a
    genuinely-empty `credibleSelected` (no route-lean bullet, no "locked in" bullet either).

43. **Correction to item #42: `routeLeanFeature` read `credibleSelected[0]` raw and reintroduced
    the exact tab-disagreement #42 existed to close, plus items 2 and 3 measured on the corrected
    code (2026-08-23).**

    **The bug, caught before it shipped.** `RouteToPointsTab.tsx`'s own `routeRole` (line 49-53)
    never labels a LOCKED candidate "Current route" — it labels those "Locked into this shape"
    unconditionally, even when the same candidate also sits in `credibleSelected`. #42's first
    version of `routeLeanFeature` didn't check this: it read `credibleSelected[0]` raw, so a
    locked, low-value family topping the sort (locked candidates get `completionProbability = 1`,
    so their `value` is just their raw points — e.g. a trivially-locked No Honors at 1 point the
    instant a hand holds zero honor tiles) could still win Best Move's bullet, naming a fan the
    8-point tab itself would never call the current route. Exactly the disagreement #42 existed
    to close, reintroduced by #42's own first fix.

    **Fix: shared predicate, not a parallel re-check.** `isCurrentRouteCandidate(candidate,
    result)` — `candidate.status !== 'locked' && result.credibleSelected.includes(candidate)` —
    now lives in `hints.ts` and is EXPORTED; `RouteToPointsTab.tsx`'s `routeRole` and
    `computeBestMoveHint`'s route-lean pick both call it, so the two can never diverge on what
    "current route" means again (the owner's own framing: "two call sites computing which one is
    the current route is how we got here"). `routeLeanFeature`'s locked branch deleted outright
    (not repurposed) — a locked Stage-3 candidate's guarantee is already a narrower, weaker notion
    than `computeHandPlan.lockedInFans`'s own "Locked in" section (built from real melds/waits,
    not a Stage-3 estimator's own `status`), and `RouteToPointsTab` itself doesn't promote a
    locked Stage-3 candidate into that section either — Best Move now says nothing about it too,
    consistent with #42's own "silence beats a wrong claim" ruling. Two new `hints.test.ts`
    fixtures pin this: a hand where the locked candidate (Half Flush, value 6) sorts AHEAD of the
    real non-locked one (Dragon Pung, value 0.67) — proving the predicate actively skips it, not
    just happens to land on a non-locked entry already at index 0 — and a hand where the ONLY
    credible candidate is locked (No Honors), asserting total silence rather than a fallback to
    the locked one.

    **Item 2 — measured, not assumed: even restricted to a real non-locked "current route," is
    the named fan often too cheap to matter?** Re-using the same 400-hand self-play harness
    (`best-move-bullets-measure.ts`, rewritten to record `routeLeanFanId`/`routeLeanPoints` per
    firing, seeds [200000, 200400), 6,639 decisions):

    | | |
    |---|---|
    | route-lean bullet fired | 4,622 / 6,639 decisions |
    | named fan worth **< 6 points** | 785 / 4,622 (**17.0%**) |
    | named fan is All Pungs (49, 6pts) specifically | 3,696 / 4,622 (**80.0%**) |

    The full breakdown by named fan: 49 All Pungs 6pts (80.0%), 68 All Simples 2pts (6.1%), 59
    Dragon Pung 2pts (5.5%), 76 No Honors 1pt (3.3%), 19 Seven Pairs 24pts (2.4%), 60 Prevalent
    Wind 2pts (2.1%), 50 Half Flush 6pts (0.6%), 22 Full Flush 24pts (0.1%). The <6pt rate is
    fairly flat across shanten (14.9%-18.0% at 1-4-shanten, 16.5% at tenpai), so this isn't
    concentrated in one game phase.

    **A sharper cut than the owner's own "<6" threshold, worth surfacing alongside it: how often
    does the NAMED fan alone actually clear `MINIMUM_POINTS_TO_WIN` (8)?** Only fans 19 (Seven
    Pairs, 24pts) and 22 (Full Flush, 24pts) do, at 2.4% + 0.1% = **2.5% of fires**. The other
    97.5% of the time, "your hand already leans toward All Pungs [or Half Flush, Dragon Pung, All
    Simples, No Honors, Prevalent Wind], your current route" is honest and priced (decisions.md
    #42's own bar), but the named route alone cannot legally win — it necessarily needs to stack
    with a locked-in fan or another compatible family to cross 8. This is expected, not a defect:
    All Pungs (6pts) dominating at 80% is exactly the shanten-based, best-validated estimator
    (item #40/#41) firing on its natural domain (any hand with pair/pung structure), and stacking
    fans is how MCR hands actually score. **Not fixed or ruled on here per instruction ("don't
    invent one yet — measure first, propose after")** — flagged for the owner's own read: if the
    bullet's wording should ever change to reflect "a contributing fan" vs. "an outright route,"
    that is a wording/framing decision, not a grounding defect — `routeLeanFeature` is already
    reading the exact number `RouteToPointsTab.tsx`'s "Current route" row shows for the same
    candidate; the tab doesn't currently distinguish "8pts alone" from "part of a stack" either.

    **Item 3 — tested, not speculated: is the tenpai silence drop (#42's own finding) actually
    the missing chow-family coverage, as #42 speculated?** RULED OUT as the primary cause;
    CONFIRMED instead: `lockedInFans` absorption, exactly as the owner's alternative hypothesis
    predicted. Instrumented `selectCompatibleRoute`'s own three stages directly (raw
    `completionProbability > 0` candidates → `selected`, compatibility-filtered only → 
    `credibleSelected`, gate-filtered too) to classify every SILENT decision:

    | shanten | silent n | (A) no viable candidate | (B) absorbed pre-gate (lockedInFans exclusion) | (C) gate-excluded | (D) only a locked candidate survived |
    |---|---|---|---|---|---|
    | tenpai | 1,464 | 11.1% | **57.4%** | 29.0% | 2.4% |
    | 1-shanten | 370 | 3.0% | **0.0%** | 11.4% | 85.7% |
    | 2-shanten | 145 | 0.7% | 0.0% | 11.0% | 88.3% |
    | 3-shanten | 20 | 0.0% | 0.0% | 10.0% | 90.0% |

    (B) — a raw-viable candidate existed but `selected` (compatibility-filtered against
    `lockedInFans` ALONE, before the credibility gate ever runs) came back completely empty — is
    the DOMINANT cause of tenpai silence (57.4%) and is LITERALLY ZERO at every pre-tenpai
    bucket. That stark, clean split is exactly the owner's mechanism: at tenpai,
    `computeHandPlan.lockedInFans` switches from the melds-only `lockedInFansFromMelds` to the
    real waits-derived `intersectFanMatches` (richer, and real — not a Stage-3 estimator's own
    guess), and `selectCompatibleRoute` seeds its exclusion walk from exactly that set before any
    candidate is even offered to the credibility gate. Pre-tenpai, where `lockedInFans` is almost
    always empty or small, silence is instead dominated by (D) — a Stage-3 candidate trivially
    LOCKING ITSELF (No Honors/All Simples locking the moment a hand happens to hold zero
    honors/terminals) with no OTHER non-locked candidate yet existing to name — 85.7%-90.0% of
    pre-tenpai silence, vs. 2.4% at tenpai. **The item #42 write-up's own speculation — "plausibly
    tied to the missing chow-family coverage" — was not the primary driver and should not have
    been offered as the headline explanation; struck through there, corrected here.** Missing
    chow coverage may still contribute diffusely (e.g. to bucket A, "no viable candidate," at
    11.1% of tenpai silence) but this data doesn't isolate that contribution, and the dominant
    mechanism (B) has nothing to do with it — it would fire identically even if every Stage 3
    family that could ever exist were built, since it's about a REAL locked-in fan (from the
    hand's actual melds/waits) excluding a Stage-3 CANDIDATE for the same or a conflicting fan,
    not about missing estimator coverage.

    **Item 4 — re-measured against the corrected `isCurrentRouteCandidate` definition** (same
    harness, same 400-hand/6,639-decision run as items 2-3 above):

    | shanten bucket | n | route-lean fires | 0 bullets | 1 | 2 | 3 |
    |---|---|---|---|---|---|---|
    | tenpai (0) | 2,683 | **45.4%** | 39.7% | 53.3% | 6.9% | 0.0% |
    | 1-shanten | 1,505 | 75.4% | 18.5% | 48.7% | 30.8% | 2.1% |
    | 2-shanten | 1,134 | 87.2% | 6.3% | 30.4% | 49.0% | 14.2% |
    | 3-shanten | 855 | 97.7% | 0.5% | 5.6% | 42.7% | 51.2% |
    | 4+-shanten | 427 | 100.0% | 0.0% | 0.5% | 16.4% | 83.1% |
    | pre-tenpai overall (shanten > 0) | 3,921 | **86.4%** | — | — | — | — |

    Pre-tenpai fire rate drops from #42's (buggy) 97.4% to a still-healthy **86.4%** once
    locked-only "fires" are correctly excluded — the gap between the two numbers (11.0 points) is
    exactly the pre-tenpai (D) bucket above (a locked candidate with nothing non-locked behind
    it), which the old code wrongly counted as a fire. Tenpai stays the quietest bucket by a wide
    margin (45.4% vs. 75-100% pre-tenpai) — now explained by item 3's finding, not left as an
    open question.

    **Validation:** full engine suite green (577 tests, 1 pre-existing skip); full UI suite green
    on the `packages/ui/src/hints/**` scope this change touches (39/39, run in isolation — a
    concurrent, unrelated session's in-progress work elsewhere in `packages/ui` left one
    pre-existing failure in `RootApp.test.tsx` that does not reference any file this fix touches);
    typecheck clean across all three workspaces.

    **Copy addition (same day, wording only — item 2's own 2.5% finding is the reason, not a new
    values call):** `routeLeanFeature`'s detail now appends `computeRouteToPoints`'s own
    `crediblePointsTotal` as one short clause — "Credible total so far: N of `MINIMUM_POINTS_TO_WIN`."
    — so a beginner reading "6 points" off the named fan alone (item 2: only reaches the minimum
    ALONE 2.5% of the time) doesn't mistake it for the hand's whole case. Pinned by a new
    `hints.test.ts` fixture on the item #42 live hand (`crediblePointsTotal === 7`, detail matches
    `Credible total so far: 7 of 8.`).

44. **A third round on the same class of bug (#42/#43): a live hand where Best Move recommended
    breaking its own named route, one bullet claimed a route the 8-point tab didn't recognize,
    and a second, deeper flaw — the tie-break literally cannot see route damage — turned out to
    be a gap in the original #39 spec, not a coding error (2026-08-23).**

    **The bug, live, turn 1:** dealer East, hand 5m 8m 3p 4p 6p 9p 3s 6s 8s8s8s 9s West-Wind
    Green-Dragon — a CONCEALED pung of 3 Bamboo (8s), no melds declared. Best Move recommended
    discarding 8 Bamboo — breaking the hand's only pung — with bullet 1 naming All Pungs as the
    current route (directly contradicted by its own recommended discard) and bullet 2 saying
    "Keeps Seven Pairs alive" (Seven Pairs sits at shanten 5, nowhere near credible). Three
    compounding defects, plus a fourth flagged for a ruling:

    **Item 1 — `flexibilityFeature` was never grounded, the same gap #42 fixed for
    `routeLeanFeature` one bullet up.** It read `routeTable` (shanten SHAPES — Standard / Seven
    Pairs / Thirteen Orphans) and fired whenever the recommended discard's own per-shape shanten
    sat within `VIABLE_ROUTE_SHANTEN_MARGIN` of its `resultingShanten` — a pure EFFICIENCY signal,
    entirely independent of whether the named shape's Stage 3 fan (`credibleSelected`) is
    actually priced right now. On the live hand, Standard and Seven Pairs both sit at shanten 5 —
    `viableSpecial` passes — while `computeRouteToPoints` places Seven Pairs nowhere near
    `SEVEN_PAIRS_CREDIBLE_SHANTEN_MAX` (1) and `RouteToPointsTab.tsx` would label it "Ceiling
    only," never "Current route." Decisions.md #42's own ruling — the coach never states a
    direction it can't price — applies exactly the same way here.

    **Fix:** `flexibilityFeature` now takes the caller's own `routeToPoints` (`RouteToPointsResult`)
    and additionally filters `viableSpecial` down to shapes whose Stage 3 fanId is
    `isCurrentRouteCandidate` (the SAME shared predicate #43 built, via a new
    `SPECIAL_SHAPE_FAN_ID` shape→fanId map: `sevenPairs` → 19). `thirteenOrphans` is deliberately
    OMITTED from that map — fan 7 (88pts) has no Stage 3 estimator at all, so the lookup can never
    match it and the feature can never claim to keep it "alive," the same silence-not-fallback
    posture as the missing chow-family estimators (#42/#43). Two existing fixtures had to be
    corrected once measured against the real predicate rather than assumed: `kickoffLiveHand`'s
    own Seven Pairs candidate turns out to have NEVER been credible either
    (`isCurrentRouteCandidate` false, shanten 4) — the "still names the Seven Pairs route" test
    was asserting an overclaim that predates this pass and is now corrected to assert silence,
    with the route TABLE's own shanten display confirmed unchanged. The other existing fixture
    ("does not claim to keep a route alive...") is addressed together with item 2 below, since its
    own recommended discard changed too.

    **Audit of every remaining `HintFeature` producer, so this doesn't need a fourth round:**
    `HintFeature` has exactly three producers in the whole codebase (`grep -r HintFeature
    packages/` — one file, `hints.ts`) — `isolationFeature`, `routeLeanFeature`, and
    `flexibilityFeature`. `routeLeanFeature` was fixed in #42/#43. `flexibilityFeature` is fixed
    here. `isolationFeature` makes NO route/fan claim at all — "no neighbouring tiles... no second
    copy" is a raw tile-structure fact about the discarded tile itself, not a direction the coach
    is recommending pursuing, so it needs no pricing and is confirmed safe as-is. All three
    producers are now accounted for.

    **Item 2 — THE TIE-BREAK CANNOT DETECT ROUTE DAMAGE, a flaw in the original #39 spec, not a
    coding error (owner's own framing).** `routeAwareTieBreakValues`' pre-tenpai criterion,
    `crediblePointsTotal`, is a set-MEMBERSHIP sum: once a family's `completionProbability`
    clears zero and passes `passesCredibilityGate`, its FULL points count toward the total,
    regardless of how close it actually is. Discarding the third 8s (breaking the pung to a bare
    pair) leaves All Pungs still qualifying — `completionProbability` drops 0.22 -> 0.11, but
    stays nonzero and the family is ungated (not one of the three families #37/#41 actually gate)
    — so it still contributes its full 6 points; Dragon Pung, untouched by the discard, still
    contributes 2; `crediblePointsTotal` reads exactly 8 before AND after breaking the pung.
    Verified directly (`computeRouteToPoints` on both hands): identical.

    **Fix:** re-specified the pre-tenpai criterion to `credibleValueTotal` — `lockedInPoints +
    sum(credibleSelected.value)`, using each `FanTargetEstimate`'s own already-computed `value`
    (`completionProbability * points`) instead of raw `points`. Locked-in fans stay undiscounted
    (already certain — matches how a 'locked' `FanTargetEstimate`'s own `value` already equals its
    `points`). Same `credibleSelected` membership/gate as before — ONLY the per-candidate
    contribution changed, from "counted fully once qualifying" to "counted by how close it
    actually is." Scoped to the PRE-TENPAI branch only, per instruction — the TENPAI branch
    (shanten 0) uses a completely different, already-exact criterion (live accepting tiles, then
    best real score — computeWaits/scoreHand, decisions.md #39) that this doesn't touch and was
    never in question.

    **Confirmed on the live hand:** under the OLD criterion, discarding 8s scored `crediblePointsTotal
    8`, tied with 7 other candidates that don't touch the pung (C5/D3/D4/D6/D9/B3/B9 all also
    score 8) — the tie-break genuinely could not distinguish "break the pung" from "discard a
    harmless single," and fell back to raw ukeire, which happened to make 8s the unique highest
    (93 outs) and therefore the winner. Under the NEW criterion, discarding 8s scores
    `credibleValueTotal 1.333` (All Pungs' own value dropped from 1.333 to 0.667) — BELOW every
    pung-preserving candidate's 2.000 — so the recommendation flips to West Wind (a genuinely
    isolated single that damages nothing). Verified directly against the real
    `computeBestMoveHint`: `headline` changes from "Strongest discard available" to "Lowest-value
    singleton," matching the tile's real isolation status.

    **A second, independent instance of the SAME bug found while fixing the first:** the existing
    `hints.test.ts` fixture for flexibilityFeature's own #39-era shanten-margin check (a hand with
    4 pairs-toward-pungs plus assorted singles) had ALSO been silently exhibiting this defect —
    its OLD recommended discard, D3, ties on `crediblePointsTotal` (8) with 4 other candidates
    including the fixture's own genuine pairs (B5, B6), and legacy type-order arbitrarily broke
    the tie toward D3 — costing a real pair-toward-pung with no signal against it. Under the NEW
    criterion the recommendation correctly moves to B8 (a true single, costing no pair for either
    Standard or Seven Pairs — B8's own Seven Pairs shanten, 2, ties for the group's BEST, unlike
    D3's 3). This wasn't a hand constructed to prove the fix; it was ALREADY in the test suite for
    an unrelated reason and turned out to be a second live instance once measured — evidence this
    isn't a narrow, rare case. Fixture updated to reflect the corrected (and now provably better)
    recommendation.

    **Measured, not assumed
    (`validation/src/selfplay/route-damage-tiebreak-measure.ts`, a FRESH 400-hand self-play run,
    seeds [500000, 500400), `BOT_PRESETS.balanced` both sides — comparing the OLD and NEW
    criteria against each other on the SAME real `computeRouteToPoints` calls, scoped to
    PRE-TENPAI genuine ties only per the fix's own scope):**

    | shanten | n | guard-fired (`unknown` status) | NEW diverges from OLD (of scored) |
    |---|---|---|---|
    | 1 | 1,430 | 59.7% | **13.9%** |
    | 2 | 1,052 | 54.0% | 11.0% |
    | 3 | 677 | 46.8% | 8.1% |
    | 4 | 222 | 34.7% | 3.4% |
    | 5-6 | 25 | too small (n<25) to read | — |
    | **overall** | **3,406** | **53.5%** | **10.5%** (167/1,584 scored) |

    Roughly 1 in 9 pre-tenpai tied decisions where ranking actually applies (the guard didn't
    fire) gets a DIFFERENT top recommendation under the corrected criterion — not a rare edge
    case, concentrated at 1-2 shanten where genuine multi-family ties are most common. Diverging
    does not by itself prove every flip is a "fix" in the sense of being strictly better (no
    outcome-based win-rate comparison was run this pass — that would need a full self-play
    replay under each criterion, a larger undertaking not requested), but the MECHANISM measured
    directly on the two demonstrated hands above (route damage no longer invisible) generalizes:
    `credibleValueTotal` cannot equal `crediblePointsTotal` on a hand where a discard reduces some
    credible family's own probability without eliminating it, which is exactly the shape of the
    bug.

    **SUPERSEDED — see item #46.** The `guard-fired` column above (53.5% overall) measured the
    OLD, WRONG guard (`minimumPointsStatus === 'unknown'`) — item #46 found that guard's own
    CONDITION was incorrect (conflating "no route reaches 8 yet" with "no route worth
    protecting"), re-specified it, and re-ran this exact measurement against the corrected guard.
    The `guard-fired` percentages above no longer describe what ships; the divergence-rate
    MEASUREMENT METHOD (crediblePointsTotal vs credibleValueTotal, unaffected by the guard
    question) is still valid and unchanged — see item #46 for the current numbers.

    **Item 3 — `routeLeanFeature`'s empty-`tilesNeeded` copy claimed "already structurally close"
    unconditionally.** True only for the ONE case the missing-pair fallback
    (decisions.md #40/#41, `estimateAllPungs`) was built for: four pung/kong-equivalent sets
    already complete, nothing left to do but wait on a lone single. On the live hand, All Pungs'
    `tilesNeeded` is ALSO empty — but because NOTHING is at count 2 anywhere and only 1 of 4
    required sets is complete (`completeSets !== 4`, the fallback never triggers) — meaning
    UNNAMEABLE, not near: All Pungs is genuinely 6-shanten of 8 worst-case
    (`completionProbability` 0.22).

    **Fix:** the empty-`tilesNeeded` branch now reports `candidate.completionProbability` directly
    — "no single tile type stands out yet (about N% of the way there)" — the exact shanten-derived
    number the estimator already computed, correct whichever end of the range it falls on (this
    branch is reachable at genuinely high probability too, e.g. a 0-shanten hand the missing-pair
    fallback still doesn't cover — decisions.md #41's own doc comment already flags that gap as
    open), rather than a hardcoded assumption that only held for one specific historical case.

    **Item 4 — flagged for a ruling, NOT implemented this pass (instruction: propose, don't
    build):** `routeLeanFeature`'s "Credible total so far: N of 8" clause (decisions.md #43's own
    copy addition) sums RAW points across `credibleSelected` with no probability weighting — on
    the live hand, All Pungs (6pts @ 22%) plus Dragon Pung (2pts @ 33%) reads "8 of 8," presented
    to a beginner on turn 1 as though the hand were essentially done. Directly related to decisions.md
    #43's own finding that the 7 UNGATED Stage 3 families (everything except Seven Pairs/Flush/
    Simples-Honors) carry the large majority of what stays 'reachable' pre-tenpai — this specific
    failure mode (a fully-priced-looking total built from barely-started fragments) is a natural,
    frequent consequence of that same structural fact, not a rare edge case.

    Three options considered, not decided:
    - **(a) Swap the clause to `credibleValueTotal`** (the exact number item 2 above already
      built for the tie-break). Cheapest to implement — zero new formula — but risks the EXACT
      thing decisions.md #35 already warns against: it blends `completionProbability * points`
      across potentially MIXED `probabilityBasis` candidates ('shanten' and 'heuristic') into one
      fractional number presented as if uniformly precise, and a non-integer "point total" has no
      referent in real MCR scoring (every real score is a whole number) — arguably swaps one
      confusion for another, not obviously an improvement in what a BEGINNER reads off it.
    - **(b) Show it as a qualified integer, not a second number** — keep `crediblePointsTotal`
      (still a real, whole, meaningful ceiling) but append a plain-language nearness qualifier
      (e.g. naming the least-complete contributing family, or a coarse "still early" /
      "developing" / "close" tier) rather than a second numeric total.
    - **(c) Show two numbers side by side, mirroring RouteToPointsTab's own EXISTING pattern** —
      that tab already shows `crediblePointsTotal` ("Current best route") alongside
      `bestCaseTotal` ("Absolute ceiling") as two clearly-labeled numbers, not one blended figure.
      Best Move's single bullet could show "8 pts if it all comes together" next to a
      probability-qualified aside, reusing vocabulary a player has already seen in the other tab
      rather than inventing new UI language for one bullet.

    **RULING (owner, 2026-08-23): option (b).** (a) is DISQUALIFIED, not merely deprioritized —
    `credibleValueTotal` blends `completionProbability` across potentially mixed
    `probabilityBasis` families into one displayed figure, exactly what decisions.md #35 forbids;
    same reasoning the owner already applied rejecting probability-weighting for `bestCaseTotal`
    itself (item #37's own doc comment). (c) rejected as scope-creep, not wrong: it duplicates
    what `RouteToPointsTab` already shows in full — Best Move's bullet is one clause, not a
    second panel.

    **Also ruled: the clause was misnamed.** "Credible total so far" implies BANKED progress;
    what's actually banked is `lockedInPoints` (zero on the live hand — nothing was banked at
    all, despite the "so far" wording). The reworded copy must say what the number MEANS — a
    total IF the credible routes land, not a running score — and add nearness sourced from the
    estimates' OWN existing distances (`completionProbability`, already computed, no new scale
    invented), not a qualitative tier requiring its own calibration. Copy drafted separately (not
    wired in yet, pending review) — see the session's own working notes; will be recorded here
    once implemented.

    **`credibleValueTotal`'s own #35 exemption, made explicit (so this doesn't get silently
    "fixed" into a #35 violation, or deleted as one, by a future session that finds it and has to
    guess):** `credibleValueTotal` (item 2 above) already does the EXACT blend option (a) was
    just disqualified for — sums `value` (`completionProbability * points`) across
    `credibleSelected`, mixing `probabilityBasis` freely. This is DEFENSIBLE, unlike option (a),
    for exactly one reason: it is NEVER RENDERED. It exists solely as
    `routeAwareTieBreakValues`' own internal ordering key (decisions.md #39/#44), comparing
    candidates within ONE hand's own tied-discard group — a private sort key, not a number any
    player ever sees. The same doc-comment note now lives directly on `credibleValueTotal` itself
    in `hints.ts`. If a future session ever wants to DISPLAY this number — for this bullet, for
    the 8-point tab, anywhere — it must revisit decisions.md #35 first; this exemption is scoped
    to "internal ranking key only" and does not carry over to a display context.

    **Validation:** full engine suite green (581 tests, 1 pre-existing skip), full UI suite green
    on the `packages/ui/src/hints/**` scope this change touches (39/39), typecheck clean across
    all three workspaces. Five new/updated `hints.test.ts` fixtures: the live hand's three
    defects each pinned directly (no-damage discard, no ungrounded Seven-Pairs bullet, correct
    distance copy), plus the two corrected historical fixtures above.

45. **Item #44 item 4's copy, implemented — three review rounds, each catching a real defect,
    not style polish (2026-08-23).**

    **Final wording, `routeLeanFeature` (`hints.ts`):**
    ```
    ${points} point(s) if it comes together — ${N} tile type(s) still stand(s) in the way.
    That clears the 8-point minimum, at ${total} — ${nearness}.
    ```
    or, when `crediblePointsTotal < MINIMUM_POINTS_TO_WIN`:
    ```
    ...That takes your credible total to ${total} of 8 — ${nearness}.
    ```
    where `nearness` is `it's about ${pct}% there` for a `'shanten'`-basis candidate, or `it's
    still developing` for `'heuristic'`-basis — IDENTICAL wording in both the clears/doesn't-clear
    branches (see round 3 below for why). When `lockedInPoints > 0`, prefixed with `${N} of those
    already locked in; `.

    **Round 1 (own-review, before the owner saw the copy) caught two bugs in the very first
    draft:** (a) "Credible total so far" implies BANKED progress — what's actually banked is
    `lockedInPoints` (zero on the item #44 live hand, despite "so far" implying otherwise); (b)
    an early version of the nearness aside picked whichever `credibleSelected` member had the
    HIGHEST `completionProbability`, independent of which fan `routeLeanFeature`'s own first
    clause had already named — on the live hand this named Dragon Pung (33%) in the SAME bullet
    that had just named All Pungs as the current route two sentences earlier. Fixed: the nearness
    clause now always describes the SAME `candidate` the bullet's title already names, never a
    separately-selected "closest" pick.

    **Round 2 (owner review) caught the #35 HARD RULE the first draft violated silently:** all
    three worked examples in that draft happened to land on `'shanten'`-basis families (All
    Pungs, Seven Pairs, Dragon Pung), so `Math.round(completionProbability * 100)` was called
    unconditionally with no `probabilityBasis` gate — six of the ten Stage 3 families are
    `'heuristic'`-basis (Half/Full Flush 22/50, Prevalent/Seat Wind 60/61, All Simples/No Honors
    68/76), and decisions.md #35 forbids treating their `completionProbability` as a precise,
    displayable number. Fixed: `nearness` gates on `candidate.probabilityBasis` explicitly —
    number only for `'shanten'`, fixed qualitative wording (`it's still developing`) for
    `'heuristic'`, never a number. Pinned by a new fixture (Half Flush lean hand,
    `probabilityBasis: 'heuristic'`, confirmed the actual `isCurrentRouteCandidate`) asserting
    the rendered detail contains no `%` character at all.

    **Round 3 (owner review, twice) caught an arithmetic framing bug, then a wording bug in the
    fix for it:** (a) "N of 8" reads wrong once N exceeds 8 — real, not hypothetical: three of
    the four worked examples landed on `crediblePointsTotal` values of 10, 14, and 25. Fixed by
    branching the total's own lede on `crediblePointsTotal >= MINIMUM_POINTS_TO_WIN` ("clears the
    minimum, at N" vs. "takes your credible total to N of 8") rather than always dividing by 8.
    (b) The FIRST fix for (a) added a concessive — "though it's only N% there" — to the
    clears-branch, to surface the tension between "clears the minimum" and "still far off." This
    broke twice more, independently: it read backwards at high probability ("though it's only
    about 86% there" implies 86% is disappointing, when it isn't), and combined with the
    `lockedInPoints` prefix it produced "; though ..." — "though" directly after a semicolon,
    broken grammar. Rather than patch either with a magnitude threshold (which would have been
    exactly the kind of uncalibrated new scale decisions.md #35/#44's own reasoning already
    rejects), the concessive was DROPPED entirely: `nearness` reads identically regardless of
    which total-lede branch fired. The tension between "clears the minimum" and "the named fan
    itself is still far off" is left implicit in the two clauses sitting next to each other,
    not asserted as a value judgment in the copy.

    **Five worked cases, all from real `computeRouteToPoints` output (no invented numbers):**

    | # | Hand shape | Fan (basis) | Numbers | Rendered detail |
    |---|---|---|---|---|
    | 1 | item #44's live hand | All Pungs (shanten) | 6pt/22%/locked 0/total 8 | *"6 points if it comes together — no single tile type stands out yet. That clears the 8-point minimum, at 8 — it's about 22% there."* |
    | 2 | 6 pairs + 2 singles, near-tenpai | Seven Pairs (shanten) | 24pt/86%/locked 0/total 25 | *"24 points if it comes together — 2 tile types still stand in the way. That clears the 8-point minimum, at 25 — it's about 86% there."* |
    | 3 | 2 exposed dragon pungs | All Pungs (shanten) | 6pt/56%/locked 4/total 10 | *"6 points if it comes together — 1 tile type still stands in the way. That clears the 8-point minimum, at 10 — 4 of those already locked in; it's about 56% there."* |
    | 4 | 8 Characters + 2 Red Dragon + 1 offending Dots | Half Flush (**heuristic**) | 6pt/locked 0/total 14 | *"6 points if it comes together — 1 tile type still stands in the way. That clears the 8-point minimum, at 14 — it's still developing."* |
    | 5 | one lone concealed dragon, honor-free otherwise | No Honors (heuristic) | 1pt/locked 0/total 1 | *"1 point if it comes together — 1 tile type still stands in the way. That takes your credible total to 1 of 8 — it's still developing."* |

    Case 5 was added unprompted, specifically because cases 1-4 all happened to clear the
    minimum (crediblePointsTotal >= 8) and none exercised the "doesn't clear" branch — verifying
    a branch no example naturally reaches is exactly the kind of thing worth doing before
    wiring in, not after.

    **Also fixed while touching these lines (grammar, not requested, low-risk):**
    `points`/`point` and `stand`/`stands` singular agreement — the original code always used the
    plural form regardless of count (`1 points`, `1 tile type still stand`). Case 5 above is what
    surfaced it.

    **Validation:** full engine suite green (589 tests, 1 pre-existing skip), full UI suite green
    on `packages/ui/src/hints/**` (40/40), typecheck clean across all three workspaces. Two
    historical `hints.test.ts` fixtures updated to the new copy's exact text (one pinned with an
    exact-string `toBe`, not a partial `toMatch`, since this is the copy the owner reviewed
    line-by-line); one new fixture for the #35 no-percentage rule.

46. **`routeAwareTieBreakValues`' own GUARD condition was wrong — the recurring Best Move /
    8-point-route inconsistency traced to its root cause, and it's the guard specified in item
    #39, not a new bug class (2026-08-23).**

    **The bug, live, dealer East, turn N:** concealed 1m 1p 2p 5p5p 9p 5s 7s 8s 9s9s, exposed pung
    of 2 Characters. `computeRouteToPoints` on this hand: `crediblePointsTotal` 7 (of 8),
    `minimumPointsStatus: 'unknown'`. Best Move recommended discarding 9 Bamboo — one of the TWO
    tile types (`B9`, `D5`) the SAME panel's own bullet had just named as still needed for All
    Pungs, its current route. The guard (item #39: `if (baseline.minimumPointsStatus ===
    'unknown') return null`) fired, disabling route-aware ordering entirely and falling through
    to pure efficiency — which has no concept of "don't discard a tile the coach just said this
    hand needs."

    **Root cause, in the owner's own words, preserved here because item #39's original guard
    text alone doesn't make the error obvious:** the guard conflated "no route reaches 8 points
    yet" (`minimumPointsStatus`, a STATEMENT ABOUT THE WHOLE HAND'S TOTAL) with "no route is
    worth protecting from this discard" (a statement about ONE candidate's own tiles) — different
    questions, and `'unknown'` answers only the first. A hand can sit at `'unknown'` (total below
    8) while `credibleSelected` already names a single, real, `isCurrentRouteCandidate` route
    worth 6+ points on its own — exactly this hand: All Pungs alone is 6 points at 44% before any
    other family is even considered. Worse, `'unknown'` is not a rare pre-tenpai state to guard
    against — item #46's own re-measurement below found it covers the LARGE majority of pre-tenpai
    turns (the OLD guard's own 53.5% fire rate, item #44's table, now superseded) — so the guard
    disabled route protection almost exactly when a beginner most needed it, backwards from its
    own stated intent ("steering a beginner's discards toward a route the engine itself won't
    vouch for is worse than staying efficiency-neutral").

    **Fix:** re-specified to the SAME predicate `routeLeanFeature` (items #42/#43) already uses to
    decide whether Best Move prints its "current route" bullet at all —
    `isCurrentRouteCandidate` finding nothing in `baseline.credibleSelected`. The rule this
    enforces: if the coach is willing to SAY "your current route is X," the tie-break must protect
    X's own tiles; if the coach says nothing (no named route), staying efficiency-neutral remains
    correct — the owner's ORIGINAL instruction behind item #39's guard was right, only the
    CONDITION it was keyed on was wrong.

    **A THIRD, independently-found instance of the exact same bug, in the fixture that started
    the whole Strategy Coach phase.** `kickoffLiveHand` (KICKOFF-phase10-strategy-coach.md's own
    origin-story hand: a 2C triplet, a 5B pair, eight isolated singles) has always recommended
    discarding a 2C — the fixture's own long-standing doc comment frames this as "arithmetically
    defensible but strategically premature," treated as accepted, expected behavior since
    decisions.md #18's revert. It never was: the 2C triplet is this hand's ONLY contributor to
    `credibleSelected` (All Pungs, fanId 49), and discarding a copy of it measurably drops that
    route's own `value` (2.000 -> 1.333, the identical mechanism as the live hand above) — but
    `crediblePointsTotal` here (6) never reaches 8 either way, so the OLD guard let the damage
    through regardless, and nobody noticed because the fixture's own assertions never checked
    route protection, only raw ukeire. Under the corrected guard, the recommendation moves to 1C
    — a genuinely isolated single that costs the route nothing — confirmed directly (not assumed)
    by comparing `credibleValueTotal` after discarding 2C vs. after discarding 1C. Fixture updated
    accordingly; this is the SECOND historical fixture (after item #44's `D3`->`B8` one) found to
    have been silently exhibiting a defect this session's own work was built to fix.

    **Measured, not assumed — the SAME script as item #44
    (`route-damage-tiebreak-measure.ts`, updated to check the CORRECTED guard, since the script's
    own `guardFired` check previously mirrored the old, wrong condition), a FRESH 400-hand
    self-play run, seeds [700000, 700400):**

    | shanten | n | guard-fired (corrected) | NEW diverges from OLD (of scored) |
    |---|---|---|---|
    | 1 | 1,643 | 19.1% | **16.1%** |
    | 2 | 1,150 | 9.1% | 17.0% |
    | 3 | 634 | 2.7% | 18.3% |
    | 4 | 211 | 0.5% | 11.9% |
    | 5 | 29 | 3.4% | 3.6% |
    | **overall** | **3,667** | **11.9%** | **16.4%** (531/3,230 scored) |

    Two things this confirms directly, not by inference: (1) the guard-fire rate dropped from
    53.5% (item #44's OLD, wrong guard) to **11.9%** — route-aware ordering now actually applies
    to the large majority of pre-tenpai tied decisions, matching the fix's own intent; (2) the
    divergence rate itself ROSE, from 10.5% to **16.4%** — expected, not a red flag: many more
    decisions now reach the OLD-vs-NEW criterion comparison at all (guard firing far less often),
    and the newly-included population is exactly the "total below 8 but a real route is being
    threatened" cases the old guard used to hide from this measurement entirely. Same
    non-independence caveat as items #37/#39/#44 (multiple decisions per hand, no error bar).

    **Validation:** full engine suite green (590 tests, 1 pre-existing skip), typecheck clean
    across all three workspaces. Two new/updated `hints.test.ts` fixtures: the live hand above
    (asserts `minimumPointsStatus === 'unknown'` — the exact condition the old guard keyed on —
    while the recommendation correctly avoids the named-needed tile), and `kickoffLiveHand`
    rewritten to assert the corrected 1C recommendation plus the direct `credibleValueTotal`
    damage comparison.

47. **`FanTargetEstimate.tilesNeeded` carried two opposite meanings under one flat array — fixed
    at the type level — and a real, previously-undocumented Dragon Pung representational gap
    found while building this fix's own property test (2026-09-05).**

    **The bug, live:** `RouteToPointsTab.tsx` rendered `candidate.tilesNeeded` under one label,
    "Helpful tiles," for every Stage 3 family. But `tilesNeeded` splits into two families with
    OPPOSITE meanings: Seven Pairs (19), All Pungs (49), Dragon Pung/Big Three Dragons (59/2),
    and Prevalent/Seat Wind (60/61) name tiles the player still needs to DRAW ("acquire"); Half/
    Full Flush (22/50) and All Simples/No Honors (68/76) name tiles ALREADY IN HAND that
    disqualify the fan and must be discarded ("shed") — `fan-targets.ts`'s own doc comments
    already said this explicitly (e.g. estimateHalfFullFlush: "offending... tiles" as
    `tilesNeeded`), but nothing enforced it at the call site. A No Honors candidate was observed
    rendering "Helpful tiles: Red Dragon, South Wind, West Wind" — the exact three tiles that
    disqualify the fan, presented as if drawing them would help.

    **Fix: tag the direction at the type level, not with a per-fanId branch at the UI seam.**
    `TileTargetList = { kind: 'acquire'; tiles } | { kind: 'shed'; tiles }` replaces the flat
    `TileTypeId[]`; every one of the 10 estimators in `fan-targets.ts` now constructs its list via
    a shared `acquire(...)`/`shed(...)` helper matching its own already-documented semantics (no
    family's classification changed — this is a representation fix, not a logic change).
    `RouteToPointsTab.tsx` renders "Helpful tiles" for `kind: 'acquire'` and "Standing in the way"
    (reusing `routeLeanFeature`'s own existing phrase, decisions.md #44) for `kind: 'shed'`.
    `hints.ts`'s three consumers (`rawOffendingTileCount`'s two call sites, `routeLeanFeature`'s
    `tilesLeft`) and two `validation/src/selfplay/` calibration scripts updated to read
    `.tilesNeeded.tiles` — no behavior change at any of those sites, all three already only ever
    operated on `'shed'`-kind candidates (fans 22/50/68/76) or a length that's kind-agnostic.

    **Property test added (`fan-targets.test.ts`), per owner instruction — "no tile in an
    acquire list may itself disqualify its own fan":** a seeded pseudo-random hand+context
    generator (mulberry32, same style as `property.test.ts`'s own seed-sweep tests) sweeps 300
    hands; for every non-locked `'acquire'`-kind candidate `estimateFanTargets` returns, the test
    simulates drawing one more physical copy of each named tile and re-runs `estimateFanTargets`,
    asserting the SAME fanId's candidate is still present and its `value` did not drop. Caught
    zero direction-mislabeling regressions (none were expected — the fix above is purely
    representational) but caught something else, below.

    **A real, separately-scoped gap found BY this property test, not by the direction fix
    itself:** `estimateDragonTargets` (fan 59, Dragon Pung) shares ONE fanId across three
    distinct dragon types, always reporting only the single CLOSEST incomplete one. Drawing the
    exact tile the estimator itself named as `acquire` can complete that dragon pung CONCEALED
    (never declared as a meld) — and the function has no representation for "a concealed dragon
    pung just completed, not through a meld": it isn't added to `Big Three Dragons`' count-based
    bonus unless 2 others are already complete, and it isn't reported as a `'locked'` single-pung
    entry the way every other family in this file reports completion (Seven Pairs, All Pungs,
    Half/Full Flush, Simples/Honors, and Prevalent/Seat Wind all emit a `'locked'` entry on
    completion; Dragon Pung is the only one of the 10 that doesn't). The fanId-59 slot simply
    re-points at the next-weakest incomplete dragon (or disappears if none remain), so the
    reported candidate can look like it REGRESSED in value at the exact moment the player drew a
    tile that helped. Confirmed via direct repro: concealed Red Dragon x2 (`DR`) + Green Dragon
    x1 (`DG`), no White Dragon — `estimateDragonTargets` reports fan 59 pointing at `DR`, value
    1.333. Drawing the third `DR` (completing it): fan 59 now points at `DG` instead, value
    0.667 — a real regression in the reported number despite genuine progress (a real, banked
    2-point Dragon Pung) having just occurred.

    **Distinct from the ALREADY-tracked "Dragon Pung undercounting" gap** (found 2026-08-08,
    `KICKOFF-phase10-strategy-coach.md` / `OPEN-WORK.md §B`, still open): that gap is about
    `hints.ts`'s `selectCompatibleRoute` dropping a legitimate SECOND unit once fan 59 is already
    in `chosenFanIds` via a MELDED pung. This finding is upstream and narrower: a dragon pung
    completed CONCEALED (never melded at all) is invisible to BOTH `estimateDragonTargets` AND
    `computeHandPlan`'s `lockedInFansFromMelds` (melds-only, confirmed by reading its source) —
    so it never reaches `selectCompatibleRoute` in the first place, undercounting or not. The two
    gaps compound (a full fix needs both addressed) but are independent bugs with independent
    fixes.

    **Not fixed this pass — flagged for its own decision, not folded into this fix's scope
    (owner instruction: item #1's fix stays small and self-contained).** The property test
    documents the exception explicitly (`fan-targets.test.ts`, the `candidate.fanId === 59`
    skip in the acquire-list sweep) rather than silently weakening the check for the other 5
    acquire families, which do satisfy the invariant (verified directly, not assumed — the same
    300-hand sweep exercises Seven Pairs, All Pungs, Big Three Dragons, and Prevalent/Seat Wind
    without incident). Tracked in `OPEN-WORK.md §B` for cross-area visibility. A candidate fix
    (not yet reviewed or built): emit a `'locked'` fan-59 entry for each concealed-complete,
    not-yet-melded dragon pung, mirroring the file's own convention already used by every other
    family — but this also needs a `computeHandPlan.lockedInFansFromMelds` change (or an
    equivalent concealed-aware check) to avoid the completed pung staying invisible to
    `crediblePointsTotal`/`bestCaseTotal` entirely, which is a larger, more architecturally
    sensitive change than this pass's scope.

    **Validation:** full engine suite green (592 tests, 1 pre-existing skip), full UI suite green
    (572 tests), typecheck clean across all three workspaces (`engine`, `ui`, `validation`).
    `scoring/`, `win-detection.ts`, and `exclusions.ts` untouched — this is a Stage 3 coach-layer
    representation fix, not a scoring change.

48. **Item #2 Pass A: RouteToPointsTab's tier chip split into provenance + proximity, no
    percentage for either basis (2026-09-05).**

    **The bug:** the chip's single label ("Measured shape" / "Developing pattern") conflated HOW
    a number was derived (`probabilityBasis`) with HOW CLOSE the hand actually is
    (`completionProbability`) — a beginner reads both as "how close." A 14-singleton hand showed
    Seven Pairs as "MEASURED SHAPE" at `completionProbability` 0.0, the opposite of what a
    learner should take from it.

    **Fix, per owner's chosen option (2) with an amendment (no percentage for either basis,
    since `estimateSevenPairs`'s own comment already calls its number "NOT a literal draw-
    simulation" and `FanTargetEstimate`'s comment forbids treating the two bases as equally
    precise — a percentage violates both regardless of which basis it's attached to):** the chip
    now shows two independent facts on one line — a provenance badge ("◆ Exact" / "◇ Rough
    estimate", `probabilityBasis`-driven, unchanged logic from the old "Measured shape"/
    "Developing pattern" tier) and a proximity phrase, rendered differently per family:

    - **Dragon Pung/Big Three Dragons (59/2) and Prevalent/Seat Wind (60/61): "N of 3 held."**
      Exact — `Math.round(completionProbability * 3)` recovers the underlying discrete count
      losslessly (all four families' own formula is exactly `concealedCount / 3`, always a
      multiple of 1/3, never clamped in range).
    - **Seven Pairs (19) / All Pungs (49): "N tile types still needed"** — `tilesNeeded.tiles.length`
      directly, an already-computed exact count, not a shanten re-derivation. Falls back to "no
      specific tile stands out yet" for the documented empty-`tilesNeeded`-but-`inProgress` case
      (decisions.md #40/#41/#44 — All Pungs mid-distance with no count-1/count-2 structure to
      name).
    - **Half/Full Flush (22/50) and All Simples/No Honors (68/76): a word bucket** ("close" /
      "some way off" / "a long way off") from `rawOffendingTileCount` (hints.ts, now exported
      for this), reusing the SAME raw-physical-count currency `passesCredibilityGate` already
      gates on (decisions.md #41) rather than re-deriving an offending predicate in the UI.

    **A correction to the brief, made before writing, not after (per owner's own "confirm or
    correct" instruction): Prevalent/Seat Wind is tagged `probabilityBasis: 'heuristic'`, NOT
    `'shanten'`** — the brief's phrasing ("shanten families... for dragon/wind counters '2 of 3
    held'") assumed Wind sat in the shanten group. `fan-targets.ts`'s own `windTarget` comment
    says the `'heuristic'` tag is a CLASSIFICATION-CONVENTION choice (decisions.md #35: "no
    multi-unit structure backing it, just a single count"), not a claim the number itself is
    rough — it's the identical `concealedCount/3` formula as Dragon Pung. Applying the
    word-bucket treatment to Wind via `rawOffendingTileCount` would have been actively WRONG, not
    just imprecise: Wind's `tilesNeeded` is `'acquire'`-kind (decisions.md #47) — the wind tile
    itself, HELD not offending — so a higher raw count means CLOSER, the exact opposite of what
    the offending-tile bucket boundaries assume. Grouped with Dragon Pung's exact treatment
    instead; `probabilityBasis` itself is untouched, per instruction.

    **Bucket boundaries measured, not picked by feel (`validation/src/selfplay/
    heuristic-bucket-boundaries.ts`, new, reuses the EXISTING 33,300-sample dataset from item
    #41's own run, seeds [5000,7000) — no fresh self-play run needed):**

    | family | n | p25 | p50 | p75 | p90 |
    |---|---|---|---|---|---|
    | All Simples/No Honors (68/76) | 26,936 | 2 | 3 | 4 | 6 |
    | Half/Full Flush (22/50) | 25,805 | 5 | 6 | 7 | 8 |

    Chose `<=1` / `2-4` / `>=5`. The `<=1` "close" cutoff is not arbitrary — it's the EXACT
    boundary `passesCredibilityGate` already uses for both families (`FLUSH_CREDIBLE_TILES_NEEDED_MAX`
    / `SIMPLES_HONORS_CREDIBLE_TILES_NEEDED_MAX = 1`, decisions.md #41), so "close" in this chip
    reliably predicts "credible now" elsewhere in the same panel. `2-4` sits at or just past each
    family's own p75, `>=5` covers the tail. The two families' raw-count distributions differ
    sharply (Flush sits far higher — a Full/Half Flush candidate is a much bigger structural
    commitment than a Simples/Honors one), so under a SHARED boundary set most Flush candidates
    land in "a long way off" (79.8% of Flush's own `inProgress` candidates, vs. 19.3% for
    Simples/Honors) — read as the buckets correctly reflecting a real difference between the two
    families, not evidence the shared boundaries are miscalibrated for one of them.

    **Plumbing:** `rawOffendingTileCount` exported from `hints.ts` (was private). `RouteToPointsTab.tsx`
    now computes `concealedCounts` (`groupConcealedByType`, already-exported) and threads it
    through `RouteToPointsPanelProps`/`CandidateRow` — needed only by the two `'shed'` families;
    acquire-kind candidates never read it. `routeToPointsFixtures.ts` gained a matching
    `concealedCounts` companion export per fixture, one deliberately exercising both bucket
    extremes on the same result (a pair held toward Half Flush's own offending count -> "a long
    way off"; a single offending tile toward All Simples -> "close").

    **Not touched, per instruction:** `probabilityBasis`, `completionProbability`, every
    estimator in `fan-targets.ts`. This is a display-layer change only.

    **Validation:** full engine suite green (592 tests, 1 pre-existing skip), full UI suite green
    (573 tests), typecheck clean across all three workspaces.

49. **B1: the #47 Dragon Pung fanId-collision fix (2026-09-05).**

    `estimateDragonTargets` now pushes a `'locked'` fan-59 entry for EVERY dragon that's already
    a complete pung/kong — concealed-only (never declared, previously invisible everywhere) or
    melded (already covered by `lockedInFansFromMelds`, but safe to also report here:
    `selectCompatibleRoute`'s own `chosenFanIds` walk skips a duplicate fanId, so this never
    double-counts a melded one) — in ADDITION to the existing `'inProgress'` entry for the single
    closest incomplete dragon. Suppressed only when ALL THREE are complete
    (`completeCount === 3`): Big Three Dragons' own `'locked'` entry already states that fact
    once, more strongly (88pts) — three more "also locked" rows for the same three tiles would be
    redundant noise, not new information, in that one specific state.

    **Property test re-verified, not just re-asserted:** removed the fan-59 exclusion from
    `fan-targets.test.ts`'s "acquire-list tiles never disqualify their own fan" sweep and reran
    it — the strict check (no acquire-family value may drop after drawing its own named tile)
    passes UNMODIFIED, with a new explicit assertion (`exercisedFanIds.has(59)`) confirming fan
    59 is actually exercised by the 300-hand sweep, not silently skipped some other way. Nothing
    else was hiding behind the old exclusion.

    **Checked whether the same shared-fanId shape exists elsewhere among the 10 families, per
    instruction — it doesn't.** Prevalent Wind (60) and Seat Wind (61) are the obvious candidates
    to suspect (also wind-based, also a "how many of 3 copies held" formula) but each is a FIXED,
    single target tile (whichever wind is prevailing / whichever is the seat's own) — there is
    only ever ONE possible instance per fanId, never three competing ones the way dragon TYPES
    compete for fanId 59. Confirmed by inspecting every estimator's own return arity: Seven Pairs/
    All Pungs return at most one estimate (`| null`); Half/Full Flush's own fanId branches
    (`targetsFullFlush ? 22 : 50`) are mutually exclusive, never both; Simples/Honors and Wind
    targets each return arrays of at most 2 elements with STRUCTURALLY DISTINCT fanIds (76/68,
    60/61) by construction. Dragon Pung is the only family among the 10 where one fanId can name
    more than one independent unit — matching what the already-tracked "Dragon Pung undercounting"
    note already said, now independently reconfirmed rather than assumed.

    **A necessary UI-layer consequence, not separately requested but required for B1 to render
    correctly:** `RouteToPointsTab.tsx`'s candidate list previously keyed each row by
    `candidate.fanId` alone — safe only while every fanId was unique per hand, which B1 breaks
    (two `'locked'` fan-59 entries, or one locked plus one inProgress, can now coexist). Re-keyed
    by array index instead.

    **Validation:** full engine suite green (601 tests, 1 pre-existing skip), full UI suite green
    (583 tests), typecheck clean across all three workspaces.

50. **B2: stop inverting `completionProbability` for the "N of 3 held" display (2026-09-05).**

    Pass A's display derived the held count via `Math.round(completionProbability * 3)` —
    exactly the anti-pattern `hints.ts`'s own doc comment already warns against for Seven Pairs
    (recomputing shanten directly "rather than inverting completionProbability's own formula,
    which would silently break if that formula ever changes"). Added `unitProgress?: { held, of
    }` to `FanTargetEstimate` — populated by Dragon Pung/Big Three Dragons (59/2) and
    Prevalent/Seat Wind (60/61), the four families with an exact countable-unit structure;
    `undefined` for the other six. `RouteToPointsTab.tsx` reads it directly; no inversion
    anywhere.

    Checked whether Seven Pairs/All Pungs' "N tile types still needed" display was ALSO derived
    rather than read directly, per instruction — it wasn't: `tilesNeeded.tiles.length` is already
    an exact, directly-computed count (not a shanten re-derivation), so no change was needed
    there; confirmed, not assumed.

    **`proximityText`'s own branching generalized while touching it, per instruction ("land it on
    the new shape rather than retrofitting the old one")**: instead of a hardcoded fanId allowlist
    deciding which families get the "N tile types still needed" treatment, it now branches on
    `candidate.tilesNeeded.kind === 'acquire'` directly, checked AFTER `unitProgress` presence. A
    future acquire-kind family with no natural "of N" denominator falls through to the
    tile-types-needed branch automatically, without needing its fanId added to a list by hand —
    the same "fix the class, not the instance" posture as `tilesNeeded`'s own acquire/shed tagging
    (#47).

    **Validation:** full engine suite green (601 tests, 1 pre-existing skip), full UI suite green
    (583 tests), typecheck clean across all three workspaces.

51. **B3: `displayPrecision`, a display-precision field decoupled from `probabilityBasis`
    (2026-09-05) — option (b), decided by the owner, reasoning recorded here.**

    **The bug:** Prevalent/Seat Wind (60/61) render as "◇ Rough estimate · 2 of 3 held" — badge
    says rough, adjacent number is exact. `estimateWindTargets`'s own comment already justifies
    the `'heuristic'` tag by STRUCTURAL classification ("no multi-unit how-many-of-N structure
    backing it, just a single count"), not by precision — that was a fine distinction while
    `probabilityBasis` only fed internal ranking; it stopped being fine once item #2 Pass A made
    it also drive a user-visible "how much should you trust this number" badge.

    **Decision: option (b), a separate `displayPrecision: 'exact' | 'rough'` field, fully
    decoupled from `probabilityBasis`.** Before implementing, checked whether option (a)'s own
    stated condition ("selfplay impact nil") actually held, since that was the bar the owner set
    for it to be viable — it does, but not for the reason expected: `passesCredibilityGate`'s
    switch (`hints.ts`) has cases for fans 19/22/50/68/76 only; 60/61 already fall through to its
    `default: return true` branch, so `probabilityBasis` was NEVER read by the credibility gate
    for Wind in the first place. Re-tagging Wind to `'shanten'` would therefore have been safe
    re: selfplay calibration too — but (b) is still the right call regardless: it fixes the CLASS
    (one field serving two unrelated questions) rather than patching the one instance found so
    far, at zero cost now that the gate-routing risk is confirmed nil either way.

    **Semantics:** `probabilityBasis` continues to answer "which machinery computed this number"
    (internal — consulted by `passesCredibilityGate`'s routing and Best Move's own nearness
    wording, `hints.ts`); `displayPrecision` answers "should a viewer be told to trust this
    number as exact." Required on every estimator, values: `'exact'` for Seven Pairs/All
    Pungs/Dragon Pung/Big Three Dragons (19/49/59/2, matching their `'shanten'` tag) AND
    Prevalent/Seat Wind (60/61, the one family where the two fields diverge — `'heuristic'`
    basis, `'exact'` precision); `'rough'` for Half/Full Flush/Simples-Honors (22/50/68/76,
    matching `'heuristic'`). `probabilityBasis` itself untouched everywhere, per instruction —
    decisions.md #35's classification stands.

    **`RouteToPointsTab.tsx`'s badge AND candidate-list sort both switched from
    `probabilityBasis` to `displayPrecision`** — the sort needed the identical fix as the badge:
    an "◆ Exact"-badged Wind candidate sorting into the "rough" tier below genuinely-rough
    candidates would have been the same conflation resurfacing one control away. Also renamed
    the badge's test ids (`route-candidate-shanten`/`-heuristic` → `-exact`/`-rough`) to match —
    internal test hooks only, no behavior change, done now while the terminology was already
    being untangled rather than left to drift further from what the field is actually called.

    **New regression fixture:** `routeToPointsFixtures.ts` gained a dedicated
    `windExactPrecisionFixture` (Prevalent Wind, `probabilityBasis: 'heuristic'`,
    `displayPrecision: 'exact'`) since the existing Dragon Pung fixture agrees on both fields and
    can't catch a badge/basis divergence bug; a new `RouteToPointsTab.test.tsx` test asserts the
    row shows "◆ Exact" (never "◇ Rough estimate") and "2 of 3 held."

    **Validation:** full engine suite green (601 tests, 1 pre-existing skip), full UI suite green
    (584 tests), typecheck clean across all three workspaces.

52. **B5: Best Move's distance display counted the wrong quantity — things already held,
    not steps remaining (2026-09-05).**

    **The bug, live (evidence hand: melded pung of 5 Characters, concealed 1m2m3m 5p5p6p7p
    5s6s7s8s):** `routeLeanFeature` (`hints.ts`) narrated `candidate.tilesNeeded.tiles.length`
    as "N tile types still stand in the way." For All Pungs (fan 49), `tilesNeeded` names types
    at count 2 — pair-toward-pung groups the player ALREADY HOLDS, not tiles still to find.
    Verified directly: this hand is genuinely 5-shanten for All Pungs
    (`allPungsShantenFromCounts`), yet the bullet read "1 tile type still stands in the way" —
    a number that would have read the SAME (or smaller) if the hand were even closer, since it
    counts existing pairs, not remaining distance. Item #2 Pass A's own "N tile types still
    needed" display for Seven Pairs/All Pungs (decisions.md #48) carried the identical bug,
    confirmed before writing rather than assumed.

    **Fix:** a new `stepsRemaining(candidate, concealedCounts, meldCount)` helper in `hints.ts`
    calls the EXACT distance functions `passesCredibilityGate` already calls for these two
    families — `sevenPairsShantenFromCounts` (fan 19) and `allPungsShantenFromCounts` (fan 49,
    now exported from `fan-targets.ts` for this) — converting shanten (steps to TENPAI) into
    steps to WIN via `+ 1`. `routeLeanFeature`'s signature now takes `concealedCounts`/`meldCount`
    (already computed in `computeBestMoveHint`, just not previously threaded through). The old
    "no single tile type stands out yet" fallback (decisions.md #44 item 3) is now unreachable
    for fan 49: real shanten is always available regardless of whether a tile can be NAMED, so
    the evidence hand's own analogous case now reads "7 tiles away from completing it" instead
    of silence.

    **Checked whether any other family has the same confusion, per instruction — yes, a
    different shape of it.** Dragon Pung/Big Three Dragons/Prevalent/Seat Wind (59/2/60/61)
    always name exactly ONE tile type in `tilesNeeded` regardless of how many MORE copies are
    needed (1 vs 2) — not an overcount like Seven Pairs/All Pungs, but a CONSTANT that never
    reflected real distance either ("1 tile type still stands in the way" whether one copy or
    two remained). Fixed via `unitProgress` (decisions.md #50), which already carries the exact
    remaining count (`of - held`) for these four families — no new distance function needed.
    Confirmed live: concealed Red Dragon x1 plus assorted isolated singles/honors (nothing else
    outranks it) makes Dragon Pung the current route at `held: 1, of: 3` — now reads "2 tiles
    away from completing it," not a flat "1 tile type."

    **Half/Full Flush and All Simples/No Honors (22/50/68/76) are NOT affected** — their
    `tilesNeeded` is `'shed'`-kind (decisions.md #47): the named types genuinely ARE obstacles
    currently held that must be discarded, so "N tile types still stand in the way" is an
    accurate description for them, unlike the acquire-kind families above. `stepsRemaining`
    returns `null` for these and `routeLeanFeature` falls back to the original
    `tilesNeeded.tiles.length`-based wording, unchanged. **Flagged, not fixed, as a separate,
    lower-priority observation:** this deduped count is still a different CURRENCY than the raw
    physical count `passesCredibilityGate` itself uses for these same two families (decisions.md
    #41) — a currency mismatch, not a held-vs-remaining framing bug, and out of this pass's
    scope.

    **Existing fixtures updated, not left pinning the old (buggy) behavior:** two `hints.test.ts`
    fixtures asserted the OLD `tilesNeeded.tiles.length`-derived text verbatim (one via the exact
    "no single tile type stands out yet" fallback string, decisions.md #44 item 3; one via a
    literal "2 tile types still stand in the way" pin) — both updated to the corrected,
    shanten-verified numbers (7 and 5 respectively), with the arithmetic cross-checked against
    each fixture's own already-pinned `completionProbability`. New fixture added for the Dragon
    Pung case.

    **Validation:** full engine suite green (602 tests, 1 pre-existing skip), typecheck clean
    across all three workspaces. `scoring/`, `win-detection.ts`, `exclusions.ts` untouched.

    **Numbering note:** the owner's own numbering instruction assigned #52 to B4 and #53 to Pass
    C's scope-reversal entry, written before B5/B6 were known to need their own entries (the
    RESUME ordering runs B5/B6 before B4). Renumbered here: B5 is #52, B6 (next) is #53, B4
    becomes #54, and Pass C's entry becomes #55 — flagged explicitly rather than silently
    resolved, same posture as the #47/#48 renumbering earlier in this file.

53. **B6: Best Move's percentage gate was reading `probabilityBasis` after item #2 split
    display precision out of it (2026-09-05).**

    **The bug:** `routeLeanFeature`'s `nearness` line gated its `"it's about N% there"`
    percentage on `candidate.probabilityBasis === 'shanten'`. Once decisions.md #51 introduced
    `displayPrecision` (decoupled from `probabilityBasis` for exactly the Wind divergence),
    this became stale: Prevalent/Seat Wind is `probabilityBasis: 'heuristic'` but
    `displayPrecision: 'exact'`, so gating on basis directly suppressed a percentage the
    candidate's own precision says it's entitled to show — the SAME class of bug #51 fixed for
    RouteToPointsTab's badge, now found in the one remaining site that hadn't been migrated.
    Confirmed live before fixing: a hand making Prevalent Wind the current route at exactly 2/3
    progress read "it's still developing," not "it's about 67% there."

    **Fix:** `nearness` now gates on `candidate.displayPrecision === 'exact'`. Grepped every
    `completionProbability` render site across both `packages/engine` and `packages/ui`, per
    instruction — confirmed exactly ONE site renders it as a percentage
    (`Math.round(completionProbability * 100)`), this one; `RouteToPointsTab.tsx` never renders
    a raw percentage at all (item #2 Pass A's own, stricter policy — see below).

    **The stale rule comment corrected, not just deleted:** the old comment read "#35 HARD RULE:
    'heuristic'-basis candidates never get a displayed percentage; only 'shanten'-basis nearness
    is precise enough" — framing decisions.md #35 (a classification of WHICH MACHINERY computed
    a number) as if it also governed WHETHER a UI may render a percentage. It never did;
    `displayPrecision` is the field that answers that question, introduced explicitly (#51)
    because conflating the two is exactly what produced the "Measured shape" bug (#48). Rewrote
    the comment to say so, and to explicitly flag that this Best Move bullet and
    `RouteToPointsTab.tsx` now carry DELIBERATELY DIFFERENT percentage policies — this file still
    shows one for `'exact'`-precision candidates; `RouteToPointsTab.tsx` shows none for either
    tier, on its own reasoning (even an exact shanten-derived number is a monotonic proxy, not a
    literal draw probability, so that panel's chip prefers a proximity phrase instead) — so a
    future reader doesn't mistake the divergence for an unresolved inconsistency.

    **New regression tests:** the existing #45 fixture (Half Flush, `'heuristic'` basis AND
    `'rough'` precision — the two agree for this family) still correctly demonstrates the
    no-percentage case, comment updated to note why it no longer proves the general "heuristic
    never" rule. A new fixture (Prevalent Wind, same hand shape as B5's own Dragon Pung
    regression test, swapped to Wind) directly pins the corrected behavior: `probabilityBasis:
    'heuristic'`, `displayPrecision: 'exact'`, bullet reads "it's about 33% there," never "it's
    still developing."

    **Validation:** full engine suite green (604 tests, 1 pre-existing skip), typecheck clean
    across all three workspaces. `scoring/`, `win-detection.ts`, `exclusions.ts` untouched.

54. **B4's All Pungs credibility gate REJECTED after shipping-review — precision-only
    measurement missed a recall collapse (2026-09-05).**

    Item #52 swept a shanten-based credibility gate for All Pungs (fan 49) — the same family
    of fix items #37/#41 shipped for Seven Pairs/Flush/Simples-Honors — and found it improved
    shanten-1/2 precision substantially (26.9/25.8% → 34-37%) while cutting shanten-3 precision
    slightly (21.8% → 18.5-20.0%). Flagged for a decision rather than shipped, per the owner's
    own "no precision may degrade" rule.

    **Rejected outright, not just the shanten-3 dip — for a reason the sweep itself never
    measured:** the gate cut pre-tenpai reachable-rate from 47.4% to 3.4-7.1% — a ~10x
    reduction in how often the coach ever says "a route is open" pre-tenpai. #37's own gates
    (93.3% → 46.6%) made an uninformative-because-near-universal signal informative; this one
    would have made an already-informative signal go nearly silent. For a TEACHING coach, "no
    clear route yet" on a hand that goes on to win teaches the player the coach is wrong — a
    worse failure than an occasional overclaim. The sweep never measured this because it only
    ever reported precision (P(win | flagged)), never recall (P(flagged | win)) — see the new
    "Standing methodological rules" section at the top of this file, added here as a direct
    result.

    **`ALL_PUNGS_CREDIBLE_SHANTEN_MAX` and its `passesCredibilityGate` case reverted, uncommitted
    work discarded.** `validation/src/selfplay/all-pungs-gate-sweep.ts` KEPT — the measurement
    tooling is reusable regardless of this particular gate's rejection.

    **B4' shipped instead: a RELATIVE route-lean rule, no calibration needed, recall
    untouched by construction.** A fan candidate is no longer narrated as "current route"
    (`isCurrentRouteCandidate`) when its own distance is more than `ROUTE_LEAN_RELATIVE_MARGIN`
    (= 3) steps further out than the hand's own standard-shape shanten — scoped to NARRATION
    ONLY: `candidates`/`selected`/`credibleSelected`/`bestCaseTotal`/`crediblePointsTotal`/
    `minimumPointsStatus` are completely untouched, so recall (and precision, and reachable-rate)
    are unchanged by construction, not merely by measurement. `RouteToPointsResult` gained two
    new fields: `standardShanten` (the hand's own standard-shape shanten, read via the
    already-existing `standardShantenFromCounts`, NOT the min-collapsed one on
    `computeHandPlan.shanten` — that can be won by Seven Pairs/Thirteen Orphans instead, the
    wrong reference point) and `narrationEligible` (the subset of `credibleSelected` close
    enough to be named). `isCurrentRouteCandidate` now checks both `credibleSelected` AND
    `narrationEligible` membership.

    **Predicate and margin verified on two hands before implementing, per instruction, not
    after:**
    - Evidence hand (melded pung of 5 Characters, concealed 1m2m3m 5p5p6p7p 5s6s7s8s): standard
      shanten 0 (tenpai), All Pungs shanten 5 — gap 5, exceeds margin 3, correctly SUPPRESSED.
      All Simples (fan 68, genuinely 1 offending tile away) becomes "current route" instead.
    - Constructed hand (5 concealed honor pairs + 3 scattered cross-suit singles, no chow
      potential at all): standard shanten 3, Seven Pairs shanten 1 — gap −2, well within margin,
      correctly NOT suppressed; Seven Pairs stays "current route," matching that it's genuinely
      the best plan on this hand.

    **`candidateDistance` (the per-candidate "steps" number compared against standard)
    generalizes item B5's `stepsRemaining` to all 10 families** — B5 deliberately left the
    shed-kind families (22/50/68/76) returning `null` (a DISPLAY number wasn't needed for them
    there); this needs a comparable number for every family, so it falls back to
    `rawOffendingTileCount` for those two — the same raw-physical-count currency
    `passesCredibilityGate` already gates them on (#41), not a new invention. Not "+1"'d the way
    the shanten-based cases are; both scales are already treated as comparable-order-of-magnitude
    integers elsewhere in this file (every credibility-gate constant is calibrated to small
    integers like `1`), so this reuses that same posture rather than asserting a new one.

    **Harness re-run, all FOUR numbers reported (the new standing rule applied to itself):**
    reused the existing 33,300-sample dataset; sanity-checked against the frozen dataset's own
    stored values (33,300/33,300 match) before trusting anything measured on top.

    | metric | value | vs. #41 baseline |
    |---|---|---|
    | pre-tenpai reachable-rate | 47.4% | **identical, by construction** — B4' never touches `crediblePointsTotal` |
    | shanten-1 precision (PPV) | 26.9% | identical |
    | shanten-2 precision (PPV) | 25.8% | identical |
    | shanten-3 precision (PPV) | 21.8% | identical |
    | shanten-1 recall | 44.5% | **newly measured**, no prior baseline exists |
    | shanten-2 recall | 50.6% | newly measured |
    | shanten-3 recall | 55.7% | newly measured |
    | narrated current-route fanId changed | 6,380 / 25,408 decision points (25.11%) | new — the actual effect of B4' |

    Every one of the 6,380 changed decisions had fan 49 (All Pungs) as the suppressed fanId —
    confirming, independently of the earlier (rejected) gate sweep, that All Pungs alone
    accounts for the entire measured effect among the live self-play sample; no other family
    was ever the OLD pick in a case B4' changed.

    **Audit of the remaining `default: true` families, accepted as reported in the prior
    turn — logged here, not re-litigated:**
    - **Big Three Dragons (fan 2): self-limiting, no gate needed.** `estimateDragonTargets`
      structurally never proposes it before 2 of 3 dragon pungs are ALREADY complete.
    - **Dragon Pung (59) and Prevalent/Seat Wind (60/61): NOT self-limiting** (fire on just 1 of
      3 copies held, same shape as All Pungs) but real point values are small (2pts each), so
      their worst-case contribution to a false "reachable" is comparatively minor — B4''s own
      relative rule (general, not All-Pungs-specific) protects their NARRATION the same way it
      protects All Pungs', without needing a family-specific credibility gate for any of them.
      Not blocking Pass C.

    **New tests:** `hints.test.ts` gained two `computeRouteToPoints` fixtures (the evidence hand
    and the constructed "good" hand above) plus their `computeBestMoveHint` bullet-level
    assertions; `RouteToPointsTab.test.tsx` gained a dedicated `routeDamageBeyondMarginFixture`
    proving the UI actually reads `narrationEligible`, not just the engine's own internal logic.

    **Validation:** full engine suite green (606 tests, 1 pre-existing skip), full UI suite green
    (586 tests), typecheck clean across all three workspaces. `scoring/`, `win-detection.ts`,
    `exclusions.ts` untouched throughout both the rejected gate and the shipped relative rule.

    **Follow-up (2026-09-06): qualitative before/after review, since reachable-rate/precision/
    recall are identical by construction and cannot tell us whether B4' made narration BETTER,
    only different.** `route-lean-before-after-sample.ts` (new script) reconstructs real `Hand`
    objects for a stride sample of 12 of the 6,380 changed decision points and calls the real,
    now-exported `routeLeanFeature` directly (never a re-derived text template) to render the
    actual BEFORE and AFTER lede for each. Result: **9 of 12 sampled hands went from the
    All-Pungs claim to NO bullet at all** ("nothing narration-eligible") rather than to a
    different named route — e.g. seed 5231, turn 13, shanten 0 (already tenpai on a
    chow-and-pair shape: B6B7B8, two C3s, C4, C5, D2-D3-D4-D5-D6-D7), where the old bullet
    claimed "leans toward All Pungs... 8 tiles away from completing it" on a hand that was
    already DONE on a different shape — an actively wrong claim, not just an early one. Going
    silent there is a real improvement, not a wash. The other 3 of 12 found a genuine
    replacement (Dragon Pung twice, No Honors once). **The 9-of-12 silent cases are exactly the
    coverage gap Pass C exists to close**: several are chow-heavy hands (the seed 5231 example
    has a full run D2-D7, a strong Pure-Straight-shaped hand) that could show a real credible
    route if a chow-based Stage 3 estimator existed — see the explicit expectation below.
    `npm run selfplay:route-lean-sample --workspace=@mahjong-mcr/validation` reproduces this.

    **Explicit expectation for Pass C, recorded so a null result is legible as a null result and
    not silently dropped:** B4' currently only ever fires on All Pungs (fan 49) in the live
    self-play sample because every other `default: true` family is either gated (19/22/50/68/76)
    or near-by-construction (2/59/60/61, item #54's own audit above). Pure Straight (fan 28)
    arrives via Pass C UNGATED and far-capable (a hand can sit many shanten away from it while
    still nominally "credible" at `completionProbability > 0`) — structurally the same shape as
    All Pungs before this fix. **B4' SHOULD begin firing on Pure Straight** once Pass C ships:
    a real chow-heavy hand sitting several steps behind its own standard shanten should get
    suppressed from "current route" the same way the All-Pungs evidence hand was. Pass C's own
    entry (#56) must explicitly check and report whether this actually happens — if it never
    does, `ROUTE_LEAN_RELATIVE_MARGIN` or `candidateDistance`'s Pure-Straight branch is narrower
    than intended, not evidence that Pure Straight needed no protection.

55. **B7: Best Move's "Completes your wait" headline caveated when the tenpai it completes
    can't legally reach the minimum (2026-09-05).**

    Reported live: Best Move recommended a discard reaching tenpai with an unqualified
    "Completes your wait" headline, on a hand whose only wait scores under
    `MINIMUM_POINTS_TO_WIN` on every win method — `computeRouteToPoints`'s own
    `minimumPointsStatus` already says `currentWaitsFallShort` for this exact hand, but
    nothing in `computeBestMoveHint` ever consulted it. A beginner reading "Completes your
    wait" with no caveat has no way to know the recommended discard leads to an illegal-to-win
    hand at the table.

    **Shipped: the headline itself gains a caveat, attached inline (not a separate bullet),
    reusing the 8-point tab's own copy verbatim.** `MINIMUM_POINTS_STATUS_COPY` (headline/detail
    text for all three `MinimumPointsStatus` values) moved out of `RouteToPointsTab.tsx`'s
    UI-local `STATUS_COPY` into a new exported constant in `hints.ts`, so the two surfaces
    literally share one source of text and can never drift out of sync — `RouteToPointsTab.tsx`
    kept only presentation (className/icon) locally, renamed `STATUS_PRESENTATION`. `mcr` mode
    only, per instruction — `practice` mode already returns before this logic runs, so no
    separate mode check was added. Does not change `recommendedDiscard`, `confidence`, or
    `alternatives` — only the headline string gains text when the caveat applies.

    **First implementation was wrong, caught by construction before shipping:** the first pass
    read `routeToPoints.minimumPointsStatus` from the SAME `computeRouteToPoints(hand, context)`
    call `routeLeanFeature`/`flexibilityFeature` already use — but that call is computed on
    `hand` as-is, the PRE-discard hand `computeBestMoveHint` is choosing a discard FROM. A
    14-tile hand is essentially never itself at tenpai (it still holds the tile about to be
    shed), so `computeHandPlan`'s tenpai-exact `bestCaseReachesMinimum` is null on it almost
    always, and the caveat never fired — verified directly: on the reported hand, the
    pre-discard call reported `minimumPointsStatus: 'unknown'`, not `'currentWaitsFallShort'`.
    "Completes your wait" is a claim about the hand AFTER discarding `top.tile`; the caveat has
    to be grounded in that same post-discard hand. Fixed by constructing the post-discard hand
    (`hand.concealedTiles` minus `top.tile`) and checking ITS `computeHandPlan(...,
    context).bestCaseReachesMinimum` directly — only evaluated when the headline actually makes
    the completion claim (`top.resultingShanten === 0`), so this is a no-op cost on every other
    discard. Does not touch the existing `routeToPoints` variable or its callers at all.

    **New tests** (`hints.test.ts`, `describe('computeBestMoveHint'`): reuses the exact hand
    shape from `computeRouteToPoints`'s own `currentWaitsFallShort` fixture (melded pungs of
    Character-2/Dot-2, concealed B4-B9+WE) plus one extra isolated tile (West Wind) so there's
    an actual discard to make — discarding it returns to that already-verified
    `currentWaitsFallShort` tenpai, and the headline is asserted to contain both the base
    headline and `MINIMUM_POINTS_STATUS_COPY.currentWaitsFallShort`'s text verbatim. A second
    test (three melded pungs + a plain ryanmen wait, unambiguously reachable) asserts the
    headline stays exactly `'Completes your wait'`, uncaveated.

    **Validation:** full engine suite green (608 tests, 1 pre-existing skip), full UI suite
    green (586 tests), typecheck clean across all three workspaces.

56. **Pass C: Pure Straight (fan 28), the first chow-based Stage 3 estimator (2026-09-06).**

    Closes one of five items in the standing chow-based-fan coverage gap named at decisions.md
    #42/#43 (Pure Straight, Three-Suited Terminal Chows, Pure Shifted Chows, Mixed Straight,
    Mixed Triple Chow — the other four remain open, OPEN-WORK.md).

    **`estimatePureStraight` (fan-targets.ts).** §3.8.1 p.15 / App.1 p.32, same citation
    scoring/fans-16.ts's real `detectPureStraight` already uses. `probabilityBasis: 'shanten'` —
    a genuinely new distance metric, built the same way All Pungs' was: reserve exactly one
    copy of each present rank among the target suit's 9 (1 per rank — a chow only ever needs
    one), sum the resulting per-chow block value (2 if all 3 ranks present, 1 if 2, 0
    otherwise), then run the existing `searchBlocks` (shanten.ts, newly exported for this) on
    whatever's left for the 4th set/pair. Tries all 3 suits, keeps the best. **v1 scope limit,
    documented at the function itself:** a meld is always treated as generic "other" budget,
    never checked against whether it happens to already BE one of the three target chows —
    conservative (can only understate closeness), and cheap enough to accept given how rare
    "claimed a chow that's also part of your own straight" is in practice.

    **Compatibility table (fan-target-compatibility.ts), 10 new pairs against the existing 10
    families:** INCOMPATIBLE with Seven Pairs (19, structurally no chows), All Pungs (49,
    structurally no chows), Big Three Dragons (2, both need 3 of the hand's 4 set slots,
    6 distinct required sets exceeds 4 available), and All Simples (68, Pure Straight's own
    chow(1)/chow(7) necessarily include terminal ranks 1 and 9, which All Simples forbids
    entirely). COMPATIBLE with Half Flush (50), Full Flush (22), Dragon Pung (59), Prevalent
    Wind (60), Seat Wind (61), No Honors (76) — each has a constructive fixture. 91/91
    `fan-target-compatibility.test.ts` tests green (was 84; 7 new).

    **Real bug caught while wiring the display path, same class as item B5 (decisions.md #52):**
    `hints.ts`'s `stepsRemaining` had no `case 28` — Pure Straight is acquire-kind (`tilesNeeded`
    names tiles NOT held), so falling through to the shed-family fallback
    (`rawOffendingTileCount`, which counts CONCEALED occurrences of the named types) would have
    silently returned ~0 for a candidate whose real distance is often 3-6 — exactly the
    "counts the wrong quantity" defect class B5 fixed for Dragon Pung/All Pungs, caught before
    shipping this time, not after a live report. Fixed with an explicit case calling
    `pureStraightShantenFromCounts`.

    **Fixture test, the exact hand that scoped this pass** (concealed, no melds, 1m2m3m4m5m6m
    6p7p 1s7s8s South West RedDragon — two of the three straight chows already complete in
    Characters): Pure Straight appears as a candidate with acquire list `['C7','C8','C9']`,
    and `computeRouteToPoints`'s `minimumPointsStatus` moves from `'unknown'` ("no clear route
    yet") to `'reachable'` — the panel no longer goes silent on a hand two-thirds of the way to
    a real 16-point route.

    **Regression fallout, not a defect in Pure Straight itself:** adding an 11th, 16-point,
    initially-ungated family broke 11 pre-existing `hints.test.ts` fixtures, because several
    hand-crafted fixtures happen to contain enough straight-adjacent material (a real, if weak,
    Pure Straight candidate) to legitimately outrank the fan each test was built around — the
    SAME defect class B4' was built to contain, one point-tier up. Resolved by item #57 (Pass
    E), not by retargeting tests against an unfixed ranking function first — see that entry for
    why, and for how each of the 11 was ultimately resolved.

    **Validation:** harness re-run against `validation/src/selfplay/pure-straight-gate-sweep.ts`
    — run AFTER item #58 already removed the credibility-gate apparatus this swept, so these
    numbers arrive too late to justify shipping a gate; recorded anyway per the standing rule
    (never let a sweep's numbers evaporate) and because they're the concrete evidence behind
    item #58's own "Pure Straight inflates reachable-rate from 47.4% to ~88-91%" finding.
    Distance-based gate on Pure Straight (28) ALONE, all four standing-rule numbers, all other
    9 non-default gates unchanged, real `estimateFanTargets`/`computeHandPlan` throughout:

    | N (max distance) | PS admission-rate | reachable-rate | shanten1 PPV/recall | shanten2 PPV/recall | shanten3 PPV/recall |
    |---|---|---|---|---|---|
    | 0 (banned) | 0.0% | 45.7% | 27.6%/36.1% | 23.7%/44.7% | 20.7%/59.9% |
    | 1 | 0.0% | 45.7% | 27.6%/36.1% | 23.7%/44.7% | 20.7%/59.9% |
    | 2 | 0.4% | 46.1% | 28.3%/38.2% | 23.7%/44.7% | 20.7%/59.9% |
    | 3 | 5.7% | 50.3% | 26.2%/45.8% | 23.8%/47.3% | 20.7%/59.9% |
    | 4 | 32.3% | 67.3% | 24.5%/68.4% | 23.6%/68.7% | 20.4%/64.8% |
    | 5 | 70.3% | 85.4% | 24.2%/78.3% | 23.1%/94.4% | 21.4%/92.4% |
    | none (shipped) | 89.3% | 89.8% | 24.2%/78.8% | 22.9%/96.1% | 21.1%/99.7% |

    N=3 was under active consideration (best precision-vs-recall balance without collapsing
    admission to ~0) when item #58's instruction superseded the whole gate mechanism before a
    choice was finalized. Full engine + compatibility + fan-targets suites green as of this
    entry; `hints.test.ts`'s own count is covered under item #57.
    `validation/src/selfplay/pure-straight-gate-sweep.ts` itself is deleted by item #58's own
    cleanup (never committed — retrieve this exact table from this entry, not from source).

57. **Pass E: fix the ranking function itself, not its symptoms (2026-09-06).**

    Item #56's regression report proved two defects in the pre-existing `value =
    completionProbability * points` formula, not just a Pure-Straight-specific one:
    (1) INCOMPARABLE UNITS — `completionProbability` is a different formula with a different
    denominator per family (a shanten-derived fraction for some, an offending-tile ratio for
    others), and multiplying each by points and comparing the products performed, as the
    ranking function's core operation, exactly the comparison `probabilityBasis` exists to
    forbid a UI from making; (2) LINEAR WHERE REALITY IS CONVEX — a linear map let a far-off,
    high-point family's mere presence outrank a near-complete, low-point one on value alone.

    **E1 — the map:** every `FanTargetEstimate` now carries a first-class `distance: number` —
    steps-away-from-completion in ONE declared unit, computed by each estimator directly
    (shanten + 1 for acquire-kind shanten families; `unitProgress.of - held` for unit families;
    the RAW physical offending-tile count, decisions.md #41's currency, for shed-kind
    families) — replacing hints.ts's own `stepsRemaining`/`candidateDistance`, which used to
    re-derive the same numbers a second time from `tilesNeeded`/`unitProgress` after the fact.
    `value = points * DECAY_BASE ** distance` (`DECAY_BASE` a single swept constant, not yet
    tuned at time of writing — see the sweep entry once run). Declared, argued (not measured)
    unit-equivalence between a "tile to shed" and a "shanten step": 1:1, on the grounds that
    (a) both heuristic shed families are already tagged `displayPrecision: 'rough'`, the
    existing "don't claim more precision than this has" mechanism, and (b) no calibration data
    exists to derive a real conversion factor without fabricating the exact precision
    decisions.md #35 already prohibits for these two families.

    `bestCaseTotal` (documented as "the absolute best this hand could ever show" — a statement
    about POSSIBILITY) kept ranking by RAW POINTS, not decayed value — `selectCompatibleRoute`
    now takes an explicit `rankBy` comparator so the two walks (`selected`/bestCaseTotal on
    points; `credibleSelected` on decayed value) diverge deliberately in one shared function
    rather than by two callers happening to pass differently-sorted arrays. New invariant test
    (`bestCaseTotal >= crediblePointsTotal`, 500 random hands) — nothing previously checked
    that two different comparators over the same walk couldn't violate it.

    A uniform zero/distance-cutoff replacement for the existing `completionProbability <= 0`
    exclusion was tried DURING this pass and reverted: `completionProbability` was never
    actually broken by decayed value (it's its own field, computed exactly as before), and a
    single uniform distance threshold cannot reproduce every family's own real worst case at
    once (All Pungs/Pure Straight top out at shanten 8, Seven Pairs at 6 — a threshold generous
    enough for one wrongly readmitted an already-impossible candidate from the other, caught by
    a broken test before shipping). A second attempt (move the exclusion into each estimator,
    `return null` at exactly zero) was ALSO reverted: decisions.md #40 deliberately requires
    reporting a candidate honestly at 0%, not withholding it, and withholding broke exactly
    that fixture. The original guard, unchanged, was already correct.

    **E2 — an absolute lede floor:** `ABSOLUTE_LEDE_DISTANCE_MAX = 3` — a candidate more than 3
    steps from completion may not be named "current route," independent of the hand's own
    standard-shape progress and of what else is or isn't credible. Motivated by two live cases
    the decayed ranking alone didn't fix: a hand where Pure Straight was the ONLY credible
    non-locked candidate at distance 6, winning by elimination rather than proximity; and the
    B4' evidence hand itself, where Pure Straight's gap (distance 4 vs. All Simples' 1) sat
    exactly at B4's own relative margin's boundary (3, not > 3) and so was never caught by it.

    **B4' (decisions.md #54) deleted, not merely superseded — proven redundant, not just
    observed to overlap:** `standardSteps = standardShanten + 1` is never negative (shanten is
    never less than -1), so B4's firing condition (`distance - standardSteps > 3`) algebraically
    implies `distance > 3` whenever it fires — exactly E2's own condition. There is no
    distance/standardSteps combination where B4' excludes something E2 would not also exclude.
    **This proof holds only because both constants are 3 — an identity between two numbers that
    happen to share a value, not a structural guarantee. If either margin is ever retuned
    independently, the subsumption must be re-checked, not assumed to still hold.**
    `standardShanten` stays on `RouteToPointsResult` as informational context; nothing reads it
    for filtering anymore.

    **E3 — six of the 11 regressed fixtures were genuine retargets** (Pure Straight legitimately
    wins under the corrected formula), retargeted with the underlying mechanism preserved,
    not the specific fanId mechanically swapped in — `chowLookingButPungRoutedHand`
    (decisions.md #42's own "looks chow, isn't a real route" fixture) had its TILES redesigned,
    not just its expected fanId, since Pure Straight's real arrival meant the old tiles no
    longer demonstrated "looks chow, isn't real" at all. The six mechanical `fan-targets.test.ts`
    `.value` assertions the formula change itself required were fixed alongside.

    **E4 — audited every `isCurrentRouteCandidate` call site rather than assuming the usual
    two (narration, protection):** narration has THREE consumers (the headline bullet, the
    "Keeps X alive" flexibility bullet, and RouteToPointsTab's UI label), protection has one
    (`routeAwareTieBreakValues`, bots/policy.ts). Considered splitting into `isNarratableRoute`
    (with E2's floor) and `isProtectableRoute` (without it, for the tie-break alone) so the
    discard choice could keep protecting a real-but-speculative route the coach declines to
    name. Rejected: a coach whose actions and words disagree teaches the wrong lesson even when
    each half is individually defensible, and protecting a distance-4+ shape at efficiency's
    expense is generally bad play to begin with, not a hidden virtue the floor was
    suppressing — one predicate, one floor, for both sides. The remaining regressed fixture
    (#3, "route-damage-aware tie-break") retargeted on that basis: it now demonstrates the
    tie-break correctly falling back to the SAME plain-efficiency fallback that existed before
    route-awareness was added at all (decisions.md #39), in sync with the narration's own
    silence, rather than a discard that costs a pair.

    Recorded as a standing rule (top of this file): before adding a new consumer to an
    EXISTING predicate/field, state what question it answers and check the new consumer asks
    the SAME question — `isCurrentRouteCandidate` is the fourth instance of this exact failure
    mode in this subsystem (`tilesNeeded`, `probabilityBasis`, `selectCompatibleRoute`'s
    comparator being the other three), the first time the answer was "yes, share it," decided
    deliberately rather than discovered as an oversight.

    **Outstanding after this entry, later run (2026-09-06, same day) via
    `validation/src/selfplay/decay-base-sweep.ts`** — like the Pure Straight gate sweep above,
    this landed AFTER item #58 already deleted `DECAY_BASE`/`value` entirely, so it settles
    nothing about what to ship; recorded for the record, not as grounds to revive decay
    ranking. Full four standing-rule numbers per candidate base, same frozen 33,300-sample
    dataset:

    | base | reachable-rate | shanten1 PPV/recall | shanten2 PPV/recall | shanten3 PPV/recall |
    |---|---|---|---|---|
    | 0.3 | 87.6% | 24.4%/77.7% | 23.0%/91.3% | 21.2%/99.3% |
    | 0.4 | 89.7% | 24.2%/78.8% | 22.9%/95.9% | 21.1%/99.7% |
    | 0.5 (shipped) | 89.8% | 24.2%/78.8% | 22.9%/96.1% | 21.1%/99.7% |
    | 0.6 | 90.5% | 24.1%/80.0% | 23.0%/96.7% | 21.1%/99.5% |
    | 0.7 | 91.6% | 24.4%/82.4% | 22.9%/97.9% | 21.1%/99.8% |
    | 0.8 | 91.7% | 24.4%/82.5% | 22.9%/98.0% | 21.1%/99.8% |

    Narrated current-route fanId changes relative to the shipped base (0.5), same dataset:
    0.3 vs 0.5 5,114/24,533 (20.85%); 0.4 vs 0.5 3,336/24,533 (13.60%); 0.6 vs 0.5 3,576/24,706
    (14.47%); 0.7 vs 0.5 5,186/24,831 (20.89%); 0.8 vs 0.5 5,504/24,839 (22.16%). All bases
    move together on precision/recall (no base is a clear winner or loser on the standing-rule
    numbers alone) — the real finding of this sweep was that the whole formula's OWN currency
    (raw points × decayed distance) was the thing worth reconsidering, which item #58 then did
    by removing it rather than retuning its one free parameter.

    The two fixtures item #57 itself left deliberately unretargeted —
    `crediblePointsTotal gates the three worst-offending families...` (confirmed a different
    mechanism — compatibility exclusivity shrinking the ungated ceiling, not a ranking
    artefact) and `excludes a credible candidate that is several steps further out...` (the
    B4' evidence hand itself) — are now moot rather than resolved: item #58 deletes both
    fields they tested.

    **Validation:** full engine suite; typecheck clean across the engine workspace as of this
    entry. `validation/src/selfplay/decay-base-sweep.ts` itself is deleted by item #58's own
    cleanup (never committed — retrieve this exact table from this entry, not from source).

58. **Hand Coach v1: remove predictive ranking, add full-context tenpai scoring
    (2026-09-06).**

    Supersedes Pass E (item #57) and everything upstream of it in this subsystem's history
    (items #18, #37, #39, #41-#46, #48, #51, #53-#54, #56-#57) with a different governing
    rule, decided outside this session and handed in as a single instruction: **for the
    trial, the coach may state verifiable facts and explicitly conditional scoring results.
    It must not present predictions or claims of strategic optimality.** The `DECAY_BASE`
    sweep and the two fixtures item #57 held open pending it (`crediblePointsTotal gates the
    three worst-offending families...`, `excludes a credible candidate that is several steps
    further out...`) are moot, not resolved — the ranking apparatus they were about to tune
    or explain is deleted, not calibrated.

    **Removed entirely** (not renamed, not disabled behind a flag): `routeLeanFeature` (the
    "your hand already leans toward X, your current route" headline/bullet) and its
    `isCurrentRouteCandidate` predicate; `passesCredibilityGate` and its three per-family
    distance constants; `selectCompatibleRoute` and everything it fed — `selected`/
    `bestCaseTotal` (the ungated ceiling) and `credibleSelected`/`crediblePointsTotal` (the
    gated "credible" total); item E2's `ABSOLUTE_LEDE_DISTANCE_MAX`/`narrationEligible`;
    `MinimumPointsStatus`/`MINIMUM_POINTS_STATUS_COPY` and `computeHandPlan`'s
    `bestCaseReachesMinimum`/`worstCaseReachesMinimum`; `fan-targets.ts`'s decayed `value`
    field and `DECAY_BASE` constant. `RouteToPointsResult` is now just `candidates`
    (fan-targets.ts's own neutral fan-name order) and `lockedInPoints` — every candidate is
    an unranked, independent structural opportunity row; there is no combined total, ceiling,
    or status left to compute.

    **The B7 headline caveat (item #55) is gone with the apparatus it was built on, and on
    reflection it was itself a hard-rule violation, not merely superseded machinery:**
    "Completes your wait — your current waits fall short" is a negative eligibility claim
    stated before an actual win, computed from `computeWaits`' own PARTIAL context
    (seat/prevalent wind only — no self-draw, last-tile, replacement-tile, or
    robbing-a-kong bonuses). A fan the omitted context would have added (Last Tile Draw
    alone is 8 points) could make "won't reach 8" flatly wrong. Same reasoning removed
    `ScoreScreen.tsx`'s end-of-hand "Route-to-8 snapshot" line for the human's own unfinished
    Practice hand — a retrospective claim built on the same partial-context machinery is not
    made sound merely by being asked after the hand ended.

    `routeAwareTieBreakValues` (shared by `bots/policy.ts`'s `chooseDiscard` and Hand Coach)
    keeps its TENPAI branch — real `computeWaits`/`scoreHand` output, an internal ordering
    key never surfaced as a claim to a player — but its pre-tenpai branch (built on
    `credibleValueTotal`/`isCurrentRouteCandidate`) now always returns `null`, falling back
    to the plain efficiency tie-break that existed before item #39 added route-awareness at
    all. Preserves bot/game behaviour without expanding this into a bot rewrite, per
    instruction. `flexibilityFeature` ("Keeps Seven Pairs alive") is reworked, not deleted:
    its item #44 fan-pricing gate is gone (the apparatus it checked no longer exists), so it
    fires on shanten-margin alone with an explicit "structural progress, not yet a scored
    route" caveat in its own detail text — a factual claim Section 3 of the instruction keeps,
    correctly caveated instead of suppressed. This is a deliberate REVERSAL of item #44's own
    ruling for this one bullet, recorded so it isn't mistaken for a regression: #44 required
    suppression because the ungrounded claim it fixed had no caveat available at the time;
    Hand Coach v1's governing rule makes "state the caveat" the preferred fix over
    suppression wherever the underlying fact is real.

    **Added: full-context tenpai completion scoring**
    (`packages/engine/src/tenpai-completions.ts`, `computeTenpaiCompletions`). At tenpai,
    every structurally completing tile gets two scenarios grounded in the REAL current table
    state — wall emptiness, action log, visible discards/melds — via
    `scoring/derive-context.ts`'s `deriveWinLegalityContext`, the same function `moves.ts`'s
    own win-legality gate uses to judge an actual win, plus two explicitly-labelled
    hypotheticals (robbing a kong; a self-draw that turns out to be a kong's replacement) for
    branches no current fact settles. This is a genuine correctness upgrade over the
    replaced `computeWaits`-based `WaitsPanel`, which only ever passed seat/prevailing wind:
    Last Tile Draw, Last Tile Claim, and Last Tile (fans 44/45/58) now appear automatically
    when the real board supports them, instead of being silently omitted from a number
    presented as a normal case. `meetsMinimum` is checked per scenario, never aggregated —
    the same "never claim impossibility from partial coverage" discipline #37/#41 already
    established for the (now-removed) family-estimate side, applied here to the tenpai side
    instead of exempting it.

    **Standing lesson (already recorded at the top of this file, confirmed again here):**
    the dual-purpose-predicate pattern this subsystem kept producing is exactly what made
    Pass E (#57) and everything before it hard to remove cleanly — `isCurrentRouteCandidate`
    alone had three narration consumers plus one protection consumer, discovered only by
    auditing every call site rather than assuming. No new instance found this pass; this
    entry is here to confirm the rule held up under a full removal, not just an addition.

    **Tests:** `hints.test.ts` — of the 34 fixtures the removed apparatus touched, 2 were the
    original Pass C/E regressions (`crediblePointsTotal gates the three worst-offending
    families...`, `excludes a credible candidate that is several steps further out...`, both
    testing fields that no longer exist); the other 32 either tested `routeLeanFeature`/
    `isCurrentRouteCandidate`/`credibleSelected`/`minimumPointsStatus`/`bestCaseReachesMinimum`
    /`worstCaseReachesMinimum` directly (deleted, no retarget possible — the behaviour is
    gone) or were mechanical `.value` assertions in `fan-targets.test.ts` (redundant with
    their own `.distance` checks, dropped). The Pass C Pure Straight structural fixture
    (concealed, no melds, 1m2m3m4m5m6m 6p7p 1s7s8s South West RedDragon) is retargeted, not
    deleted, per explicit instruction: asserts candidate membership, points, `tilesNeeded`,
    and `completionProbability` — never a route recommendation or reachability claim.
    `fan-targets.test.ts`'s acquire-list monotonicity property test is retargeted from
    `.value` to `.distance` (the surviving field, same property). New coverage:
    `tenpai-completions.test.ts` (13 tests: structural-completion/score/eligibility
    separation, real wall/visible-copy grounding, fan exclusions, wind fans, a real
    below-minimum completion, a real eligibility flip via a genuine bonus, and a check that
    no scenario ever claims to be "exact") and `packages/ui/src/hints/preWinClaims.test.tsx`
    (a property test sweeping every Hand Coach tab across four representative hands,
    asserting no rendered string matches a blanket negative-eligibility pattern, while
    confirming the real scenario-scoped "(below the 8-point minimum)" caveat DOES render
    where it should).

    **Tier 4 (optimal-route ranking, fan-completion probabilities, probability-to-8,
    AI-optimal-discard claims) is explicitly not part of the trial or the current roadmap.**
    Reviving any of it needs a fresh, evidence-led decision, not a revert of this entry — see
    `KICKOFF-phase10-strategy-coach.md`'s own superseded-notice, added alongside this entry.

    **Validation:** full engine suite, 609 passed / 1 skipped / 0 failed; full UI suite,
    589/589 passed; both typecheck clean. No PyMahjongGB cross-check needed — no fan
    detector, exclusion rule, or scoring formula changed in this pass, only what gets
    computed from already-trusted `scoreHand` output and what gets displayed.

59. **Correction: MCR win/scoring shapes and shanten-supported shapes are different counts,
    5 vs. 3 (2026-09-08).**

    The Hand Coach v1 planning document (`Claude outputs/hint-engine-decision-v2.md`, the
    source of item #58's own instruction) said "shanten across the five supported MCR
    shapes" three times. That phrasing conflated two different layers, verified directly
    against source rather than assumed:

    - `win-detection.ts`/`score-hand.ts` support **five** shapes for win-detection and
      scoring: standard (`decomposeHand`), Seven Pairs (`isSevenPairs`), Thirteen Orphans
      (`isThirteenOrphans`), Honors and Knitted Tiles (`isHonorsAndKnittedTiles`, fans 20/34),
      and Knitted Straight (`knittedStraightRemainders`, fan 35) —
      `scoreHandDetailed`'s own candidate enumeration tries all five independently and keeps
      whichever scores highest. This part of the "five" claim is correct.
    - `shanten.ts` supports **three**: `standardShantenFromCounts`, `sevenPairsShantenFromCounts`,
      `thirteenOrphansShantenFromCounts` — no `Knitted` name anywhere in the file. Confirmed by
      grep, not inference.

    **The gap this creates:** Hand Plan's "Current shape" section (`HandPlanTab.tsx`,
    `computeHandPlan`) can show shanten/outs for standard, Seven Pairs, and Thirteen Orphans
    only. A hand genuinely working toward Honors and Knitted Tiles or Knitted Straight gets NO
    distance signal at all — not a wrong number, silence, the same "don't claim a direction
    the engine can't price" posture #42 already established elsewhere in this subsystem. Once
    such a hand actually COMPLETES, scoring is fully correct (both shapes have full
    win-detection/scoring support, exercised in item #19/#20's own fixtures) — this gap is
    pre-completion guidance only.

    Corrected wherever the wrong phrasing appeared: the three "five supported MCR shapes"
    instances in `Claude outputs/hint-engine-decision-v2.md` (a local planning artifact, not
    tracked by git, but corrected in place since it's the actual source others might read this
    claim from again); this file had no literal instance of the phrase (Section 3's own commit
    message made the three-vs-five correction but never promoted it into a permanent entry —
    this item is that promotion). The later Coach coverage is recorded in item #63;
    `shanten.ts` itself still contains the original three-shape API.

60. **Pre-tenpai discard tie-break now weighs pung value — East no longer ranked a better
    discard than North (2026-09-21).** Non-rulebook calibration ruling, same class as #39:
    mcr_EN.pdf says nothing about how to order equally efficient discards.

    **Reported defect.** Live game, East seat + East prevalent: 9C, East, North, Red, Green
    each left 5-shanten / 91 ukeire. With `routeAwareTieBreakValues` returning `null`
    pre-tenpai (#58), `legacyDiscardCompare` fell through to the fixed
    `ORDERED_STANDARD_TYPE_IDS` index, which put East (27) ahead of North (30) — i.e. both
    Hand Coach and the bots preferred throwing a 4-point wind (Prevalent 60 + Seat 61) over a
    1-point one (73). The Hand Coach also showed every honour at 100% with no reason given.

    **Change.** New `honour-value.ts` `pungValueOf(typeId, context)`: points of the per-set
    fans a pung of that ONE type would earn — 59 Dragon Pung, 60/61 wind, else 73 for
    terminals and guest winds (mirroring `detectPungOfTerminalsOrHonors`' own exclusion of
    dragons and seat/prevalent winds, #24); points read from `FAN_REGISTRY`. In
    `legacyDiscardCompare`, after honour/terminal-first and before type order, the lower value
    is discarded first. MCR mode only (practice mode passes no value context). Hand Coach adds
    a "Keeps your higher-value tiles" reason when an efficiency-tied alternative is worth more.
    Static rule facts only — not a revival of the predictive ranking #58 removed; multi-set
    fans (Big Three Dragons, All Pungs, ...) deliberately not modelled.

    **Known limits.** Ties at equal value (e.g. 9C vs North, both 1) still fall to type order;
    the alternatives' percentages stay efficiency-only by design (owner choice 2026-09-21 over
    blending value into the score, which would change bot play and need a calibrated weight):
    the UI now labels them "% efficient" and shows a "Pung N pts" chip per alternative
    (`RankedAlternative.pungPoints`, MCR mode only). Fixture:
    `packages/engine/src/honour-value.test.ts` (the reported hand).

61. **Three Kongs / Four Kongs were stacking with the kong-COUNT fans they supersede —
    fixed (2026-09-21).** Melded Kong (74), Two Melded Kongs (57), Concealed Kong (67), and
    Two Concealed Kongs (48) were all still scoring alongside Three Kongs (17) / Four Kongs
    (5), which should supersede them entirely.

    **Reported defect.** A self-drawn win with 3 kongs (2 melded, 1 concealed) scored Three
    Kongs (32) AND Two Melded Kongs (4) AND Concealed Kong (2) simultaneously — 59 points
    total instead of the correct 53 (61/183 settlement instead of 67/201).

    **Rulebook basis**, verified directly against `mcr_EN.pdf` (not PyMahjongGB, per this
    project's own citation-guard discipline — decisions.md #32). §3.8.1 p.14, fan 17 Three
    Kongs (32pts): "A hand containing three Kongs. (Points for concealment may be added)."
    App.1 p.28's detailed entry: "May combine with Three Concealed Pengs if the Kongs are
    all concealed" — its worked example's combined-fan list (Pure Shifted Pungs, Lower Four,
    All Pungs, Double Pung, All Simples, One Voided Suit) names none of Melded Kong / Two
    Melded Kongs / Concealed Kong / Two Concealed Kongs, despite the example hand containing
    kongs of both exposure types. Fan 5 Four Kongs (88pts), App.1 p.25: "Points for
    concealed PUNGS may be added" (concealed pungs, not concealed kongs) — same pattern,
    confirmed by all three of its worked examples likewise omitting the kong-count fans.
    §3.8.1 p.19's Non-Repeat Principle ("When a fan is inevitably implied or included by
    another fan, both fan may not be scored") is the general principle; fans 17/5's own
    "may combine with" carve-outs (naming only the concealed-PUNG family) plus the consistent
    absence from every worked example is the operative evidence — an inference from combining
    those, not one single verbatim "does not combine" sentence for each pair, same category
    of derivation as several existing `exclusions.ts` entries (e.g. [54,59], [32,65]).

    **Fix.** `exclusions.ts`: added direct pairs [17,48], [17,57], [17,67], [17,74], [5,48],
    [5,57], [5,67], [5,74] — Three/Four Kongs (32/88pts) always outscores any single
    kong-count fan's maximum possible value in a 3- or 4-kong hand, so `resolveFanConflicts`'
    existing "keep the higher-scoring side of a conflicting pair" mechanism drops the
    kong-count fan unconditionally; no per-fan detector changed (each stays a pure raw
    count, tested standalone — see fans-32/fans-88/fans-8/fans-4/fans-1/fans-2.ts's own
    comments). Concealed kongs already counted toward Two/Three/Four Concealed Pungs
    (12/33/66) via `set-helpers.ts`'s `allSets` (fixed earlier, decisions.md #30(c)/#33) —
    verified unaffected and still correct in combination with Three/Four Kongs.
    `exclusion-citations.ts`'s guard requires a real citation for each of these 8 new pairs
    (not grandfathered) — added, pointing back to this entry.

    `hints.ts`'s `lockedInFansFromMelds` had the identical bug independently: its own
    hand-rolled kong-count logic (never wired through `exclusions.ts` at all) unconditionally
    pushed 48/57/67/74 whenever the raw counts matched, with no 3-/4-kong suppression. Fixed
    by having it build its raw kong-fan candidates and run them through the same
    `resolveFanConflicts` `score-hand.ts` uses, instead of re-deriving the exclusion decision
    a second time — this project's "don't duplicate scoring logic" rule (CLAUDE.md).

    **Fixture.** `score-hand.test.ts`, describe block "Three Kongs / Four Kongs supersede the
    kong-count fans": the reported bug hand (3 kongs: 2 melded + 1 concealed, 1 melded pung,
    self-drawn on kong replacement) now scores 52 basic points (Three Kongs 32 + Out with
    Replacement Tile 8 + All Pungs 6 + Double Pung 2 + Pung of Terminals/Honors ×2 = 2 + No
    Honors 1 + Single Wait 1; +1 flower via `settlement.ts` separately = 53 total, matching
    the reported hand once its flower point is added back — flowers are never part of
    `scoreHand`'s own `basicPoints`), with a `computeSettlement` assertion confirming
    61/183 self-drawn settlement. Plus: same hand with the non-kong pung concealed instead
    (54, Two Concealed Pungs present); 3 melded kongs alone (no kong-count fans); 3 concealed
    kongs + 1 melded pung (Three Concealed Pungs, not Two Concealed Kongs); Four Kongs alone
    (Two Concealed Pungs still applies for 2 of its 4 kongs being concealed). `hints.test.ts`
    gets the parallel fixture for `lockedInFansFromMelds` (3 melded kongs).

    **Historical status at item #61; resolved in item #62.** `mcr_EN.pdf`
    p.17 (fan 57's own row) and its p.39 worked example both separately state "One Melded
    Kong and one Concealed Kong are 6 points" for the exact 1-melded+1-concealed (2 total
    kongs) composition — literally 6, not the 1+2=3 you'd get from adding Melded Kong (74,
    1pt) and Concealed Kong (67, 2pts). The engine currently scores this composition
    additively at 3, unchanged by this session. This matches
    summerinsects/ChineseOfficialMahjongHelper's own `calculate_kongs` reference
    implementation's DEFAULT behavior (its `SUPPORT_CONCEALED_KONG_AND_MELDED_KONG` flag is
    off by default — verified directly against that project's source this session, not
    assumed), but not `mcr_EN.pdf`'s own literal text. No existing fanId can represent a flat
    "6": fan 57 is fixed at 4pts/match in `FAN_REGISTRY`, and `FanMatch.count` only multiplies
    a registry-fixed per-fan point value — this composition doesn't fit the current 81-fan
    architecture without a design decision (e.g. a points-override affordance on `FanMatch`,
    or accepting the 3-point additive reading as the project's own ruling despite the literal
    text). It was left unimplemented in that session; item #62 documents the later
    rulebook-grounded implementation and its point-value representation.

62. **Scoring and ready-hand audit for the Red Dragon examples (2026-12-26).**
    The rulebook is `docs/rules/mcr_EN.pdf`; PyMahjongGB was used only as a diagnostic.
    Permanent fixtures: `scoring/ready-hand-regressions.test.ts`,
    `scoring/mixed-kongs-rule.test.ts`, `scoring-coach-parity.test.ts`,
    `ready-hand.test.ts`. No Practice scoring gate was changed.

    - **Mixed kongs:** §3.8.1 p.17 fan 57's row and Appendix 1 p.39's worked
      example both state that one melded and one concealed kong score **6** together.
      The old 74+67 sum gave 3. A `mixedKongs` variant of fan 57 now carries the
      six-point value; 74 and 67 are excluded for that same pair. The 81-ID registry
      remains intact, and UI and validation use the variant's displayed name and
      points. PyMahjongGB names the same combination but gives 5, so its point-only
      difference is reported with this citation rather than silently normalized.
    - **Knitted hands:** Appendix 1 p.34 fan 35 example 2 lists All Chows with a
      Knitted Straight, ordinary chow and suited pair. A blanket four-set guard
      incorrectly denied it. The detector now requires that actual remainder;
      pung, honor-pair and no-remainder controls remain negative. Appendix 1 p.34
      fan 34 example 3 explicitly combines Lesser Honors and Knitted Tiles with
      Knitted Straight when the nine suit singles form the knitted pattern.
      This corrects item #20's overbroad shape inference. Fan 63 absorbs No Honors.
    - **Robbing a kong:** §3.7.2(3)(2) p.13 calls it a discard win. Whole-hand
      Concealed Hand/Melded Hand tests now follow that method, independently of
      whether the tile completes an individual pung. Decision #11 remains
      provisional: §3.4.10 p.6 and fans 12/33/66 worked examples pp.27/33/40
      do not state whether a pung completed by the winning discard counts as
      concealed. The current ruling stays in place. Fixture F is 9/10 versus
      PyMahjongGB's 7/10; the difference can change whether Hu is legal.
    - **Preview and adjudication:** The ready-hand path checks all 34 tile types,
      scores ordinary discard and self-draw scenarios through `scoreHand`, and
      counts physical copies visible to the player. The A–H parity fixture
      compares each preview with `legalMoves`, `applyMove`, and post-win fan
      multisets. `derive-context.ts` now deduplicates public tile IDs when
      checking Last Tile, so a legacy river reference to a claimed meld tile
      cannot erase that four-point fan; the regression failed 6/7 before the
      fix and passes 10/11 after it. Flower points remain outside the
      eight-point gate (§3.11.6.6 p.22). The same 1,200 seeded cases had 44 changed scores, eight crossings
      into legal range, 80/81 fans covered (flower excluded), and zero new
      unclassified seeds; the unchanged 17 residuals are documented in the
      verification report.

63. **Phase 2 pre-tenpai Coach covers all five winning structures (2026-12-26).**
    The official `mcr_EN.pdf` §3.7.2.2 p.13 permits four ordinary sets and a
    pair, Seven Pairs, Thirteen Orphans, and fourteen singles for Lesser/Greater
    Honors and Knitted Tiles. Appendix 1 fans 20/34/35 (pp.29/34) establishes
    the knitted families, with fan 35's knitted straight plus a remainder as
    already resolved in items #20/#62. No new fan or exclusion rule is inferred
    from this strategic policy.

    The Coach now enumerates completed hands across those five structures,
    checks physical availability from the player's own tiles and public
    evidence, and scores a bounded set of actual completed examples through
    `scoreHand`. The existing `analyzeReadyHand` immediate qualifying advice
    takes priority; Practice retains its four-sets-and-pair teaching path.
    The full target/scoring experiment was reviewed, but its inaccurate
    single-search adaptive shortcut and multi-second depth-four/five scoring
    were not merged. Target generation alone was adapted with separate shape
    labels; ordinary special-shape distance is exhaustive, scoring is limited
    to forty targets within five incoming tiles, and the UI runs the work in
    an offline Web Worker. Bounded scoring is described as examples, never a
    guaranteed score or proof that a farther route is impossible.

    The North-seat regression has exactly 21 five-tile Honors/Knitted target
    hands; all 21 score at least eight in an ordinary modeled scenario. Both
    2 Characters and 6 Bamboo preserve all 21. 6 Bamboo additionally keeps
    the nearer Standard structure (7 versus 8 incoming tiles) and the
    Thirteen Orphans route; the general route comparator chooses it. See
    `docs/verification/pre-tenpai-phase2-2026-12-26.md` for the corpus,
    performance, and unresolved validation limits.

64. **Engine-wide scored-plan audit and physical set usage (2026-12-27).**
    `mcr_EN.pdf` §3.9.1(5), p.19 (Non-Separation, Non-Identical and
    Account-Once), Appendix1 Mixed Straight p.36 example2 and Concealed Hand
    p.40 require tracking actual sets. Aggregated fan-name exclusions alone
    awarded both extra bonuses using the same fourth chow in the supplied
    Mixed Straight hand (14/16 instead of13/15), and existence-only counting
    missed independent Short Straight units. `scoring/set-usage.ts` enumerates
    legal physical-set combinations within each scored decomposition and
    retains the highest legal result. Independent set bonuses remain allowed;
    three overbroad global pairs were removed with citation/test guards.
    Permanent regression fixtures precede the fix in `set-usage.test.ts`.
    The72-case targeted independent comparison has zero points or fan
    mismatches. The1200-case before/after comparison exercises80 non-flower
    fans with no new mismatches;17 pre-existing unclassified cases remain.

    Pre-tenpai planning now derives common scoring ideas from actual fan
    combinations, shares scored targets across discards, balances coverage,
    fully scores affordable families and refines unresolved comparisons.
    Counts of generated examples no longer decide discard ranking. Known
    public last-copy evidence includes the proposed discard; cache context
    distinguishes that fact from a hypothetical event. The ordinary ready
    and legal-Hu paths retain priority. See the engine-wide verification
    report and runnable seeded audit for evidence and limits.

65. **Hand Coach Phase 3: bounded coverage and plan-method attribution (2026-12-27).**
    This changes search scheduling and explanations, not fan definitions,
    exclusions, scoring totals or legal-win rules. Estimate distinct final-tile
    and method work before deciding whether a reachable family can be fully
    scored. Larger but inexpensive families now complete within a fixed
    scenario-work estimate; expensive families retain the
    40-target first pass and at most24 focused refinement targets. Refinement
    balances shapes and tile-distribution profiles among close contenders.
    Higher-budget diagnostics retain production evidence before adding work.

    Plan-specific method support now requires the same awarded combination.
    A finish qualifying through Melded Hand on a discard and another pattern
    on self-draw must not advertise both methods as support for Melded Hand.
    Both actual scores remain visible. Permanent engine/UI regressions cover
    this distinction. Immutable knitted templates are reused, with distances
    and returned count objects recalculated per hand.

    The generated scoring audit exercises all81 fans, including flowers in
    settlement separately; baseline equality covers4800 scoring scenarios.
    This is coverage and preservation evidence, not exhaustive correctness
    of all combinations. See [Phase3 verification](../verification/phase3-report.md)
    for paired coverage, performance, diverse-hand checks and remaining gaps.
    Phase4 remains paused for review.

66. **Hand Coach Phase 4: shared scoring work and bounded refinement (2026-12-27).**
    Owner authorized Phase4 following the Phase3 report. Profiling identified the
    same34-type wait uniqueness scan repeated for fans77/78/79. Their existing
    rulebook condition (§3.8.1 / Appendix1, each fan's "not valid if waiting
    for more than one tile") permits one shared scan and returning as soon
    as a second completing type is found. This is an equivalent computation,
    not a new rule interpretation. Individual detectors, fan ordering and
    highest-score/decomposition tie behavior remain. The new equivalence
    regression includes physical instance0 and reuses mutable test contexts
    to protect against stale caches.4800 scoring scenarios match the frozen
    Phase3 scorer, all81 paths run including flower settlement, and the
    independent1200-hand comparison retains exactly the prior discrepancies.

    Complete searches skip unused preliminary plan construction. Partial
    refinement uses distance/copy evidence without building unused plan cards;
    fan identities are reused only within a call. Measured scoring savings
    allow unresolved comparisons to retain their40+24 evidence and add
    balanced targets within an estimated2048 scenario-work allowance and
    a160-target partial cap. The larger diagnostics retain that evidence.
    The saved925839 late position now agrees with its larger comparison;
    this does not eliminate bounded-search uncertainty on other hands.

    Additional held-out seeds found two recommendation early-stopping cases:
    a clear scored five-tile leader suppressed refinement while unscored
    four-tile structures remained. Both were permanent failing fixtures
    before the general trigger was fixed. Unverified closer structures now
    trigger and receive refinement priority; remaining gaps explicitly mark
    Advice as uncertain. The repeatable audit now fails on missed closer
    qualifying finishes as well as invalid evidence, rather than only
    printing those quality failures in its summary.

    [Phase4 report](../verification/phase4-report.md) is the current source
    for release audits, timing, browser profiling and remaining limitations.
    No scores, discard choices or plan names are selected by fixture identity.

67. **Beta scoring clarification and release preparation (2026-12-28).**

    The owner explicitly authorized the [2014 CEJ rulebook](https://ooyamaneko.net/download/mahjong/mcr/MCR_20141120_CEJ.pdf),
    particularly its Chinese text and worked examples, for this review. The
    2006 rulebook remains the base; this is a limited documented clarification,
    not a wholesale edition migration or adoption of calculator conventions.
    Page references below are **printed pages**; add12 for the PDF page.
    The relevant diagrams were rendered and inspected, not inferred solely
    from extracted text or agreement with PyMahjongGB.

    - **#11 resolved:** 2014 App.1 fan12 pp76–77 shows a discard completing
      the **pair**, or a self-draw completing the fourth pung. Fan33 p91
      shows a discard completing a **fourth pung**, and explicitly combines
      Three Concealed Pungs with Concealed Hand. Thus a discard/robbed-kong
      completion does not conceal that individual pung. Whole-hand declared
      exposure remains a separate test. The shared concealed-pung counter
      applies to fans12/33/66, without changing tile/meld identities. If the
      winning copy can instead complete a chow, pair or knitted block in a
      legal parse, Freedom to Choose the Highest Points still applies.
    - **#13 resolved:** 2014 §3.8.1 and App.1 fan46 p100, Chinese text
      referring to a tile supplemented when declaring a kong, has no
      last-discard clause. Fan45 p99 covers the last discard separately.
      A flower followed by its replacement after konging does not earn46;
      the draw can still earn ordinary Self-Drawn. Both prospective legality
      and post-win derivation use the same corrected event interpretation.
    - **Nine Gates:** p71 explicitly excludes terminal-pung points. Its
      obligatory single suit also implies No Honors under §3.9.1.5 Non-Repeat,
      just as Full Flush does. Add `[4,76]`; retain Fully Concealed Hand on
      self-draw. This resolves the old targeted-4 residual without copying
      the independent calculator's extra terminal-pung point.
    - **All Terminals:** p74 explicitly adds **Double Pung twice** in its
      example. Retain our physical-set counting; the independent calculator's
      suppression is not grounds for removing these points.
    - Removing the broad concealment ambiguity classification exposed two
      more redundant combinations: **Four Kongs implies All Pungs** (fan5
      pp71–72 and fan49 definition, four pung-or-kong sets); **Two Concealed
      Kongs implies Two Concealed Pungs** (fans48/66 Chinese definitions,
      concealed pungs include concealed kongs). Apply Non-Repeat with
      `[5,49]` and `[48,66]`. Three Kongs does not imply All Pungs; two
      concealed kongs do not imply Three Concealed Pungs. Keep those
      combinations possible. Fan48 remains eight points, as p100 confirms.
    - New scoring seeds exposed **Big Three Winds suppressing an independent
      terminal pung**. Fan38 pp94–95 requires only three wind pungs; fan73
      (2006 App.1 p41) awards each qualifying terminal/wind pung. Non-Repeat
      suppresses the three implied wind units, not the unrelated fourth set.
      Replace whole-fan `[38,73]` with per-set suppression, following the
      already-correct Seat/Prevalent Wind approach. The rendered p95 examples
      corroborate suppression of the wind units; they do **not** themselves
      depict this fourth-terminal-pung case. A failing fixture preceded the
      correction.

    Permanent tests in `beta-release-rules.test.ts` cover all23 prior false
    eight-point qualifications, legal move rejection at the threshold,
    discard/self-draw/robbed-kong distinctions, alternate tile allocations,
    replacement events and the additional exclusion fixes. Older provisional
    score assertions were updated with citations while retaining their
    score/legality/UI protections. The threshold fixture F now scores7 on
    discard,10 on self-draw and15 when robbing a kong, rather than9/10/17.

    All17 old unexplained comparisons are individually retained in the beta
    evidence. Fifteen are equal-point legal winning-tile allocations; two
    of those first required the fan46 correction. Nine Gates and All
    Terminals retain specific, cited independent-calculator differences.
    The classifier now checks complete point deltas, known fan transformations
    and actual alternative decompositions/winning-tile allocations; equal
    totals alone and broad fan-name families cannot hide unknown differences.
    The fresh sample also verifies Greater/Lesser Honors and Knitted Tiles may add
    Fully Concealed Hand: fans20/34's Chinese/English table explicitly says so.

    Current results and reproduction commands are in
    [Beta readiness](../verification/Beta-Readiness-Report.md). Positive paths
    for all81 fans and generated comparisons are evidence, not exhaustive
    proof of all combinations. Future kong forecasting and win-rate strategy
    remain deferred.

68. **Safety tab removed; "one tile away" warning added (2026-12-29).**

    Owner's decision. The Hand Coach's Safety tab showed `assessTileSafety`'s
    Low/Medium/High rating (item #16). The owner's brief measured it in
    bot-only games, checking each possible discard against whether an
    opponent could actually win on it. These figures are quoted from that
    brief and were not re-measured when the change was made:

    - **It rarely said anything.** 98% of ratings in Practice and 93% in Full
      MCR were Medium.
    - **High did not pick out dangerous tiles.** On turns when an opponent had
      two or more exposed sets in one suit (385 Full MCR games):

      | Tile discarded | An opponent could win |
      |---|---|
      | In that suit | 363 / 15,248 = 2.4% |
      | In another suit | 633 / 27,208 = 2.3% |
      | Honour | 32 / 2,523 = 1.3% |

    - **The number of sets did matter.** Full MCR, all tiles:

      | Most exposed sets held by any opponent | An opponent could win |
      |---|---|
      | 0 to 2 | 0.5% |
      | 3 | 2.0% |
      | 4 | 4.7% |

    Limits: these are bot games, and turns within a game are related, so small
    differences are noise. Bots are also the opponents players face here.

    **Replacement.** Full MCR Advice now states one public fact: an opponent
    with four sets on the table (`opponentsOneTileAway`, `defense.ts`) needs
    only a pair. It gives no rating and does not change the recommended
    discard. In the same games some opponent had four exposed sets on about 7%
    of turns, and seat 0 met this in 87 of 385 games.

    **Furiten (item #16's open point) resolved: MCR has no such rule.** The old
    Low reason said an opponent who had discarded a tile could not be waiting
    on it. That is Japanese furiten. `mcr_EN.pdf` is silent: it states no such
    restriction, and the engine has never enforced one. Two secondary sources
    agree that a player may win on a tile they discarded earlier:
    [Tom Sloper's column 33](https://sloperama.com/mahjongg/column033.html)
    describes such a win in a story and contrasts it with Japanese rules, and
    [A Quick Introduction to MCR](https://mahjongsingapore.blogspot.com/2007/06/quick-introduction-to-mcr.html)
    says so directly ("No tile discard is sacred!"). Neither is an official
    rules text. Only the wording of the reason changed.

    **Unchanged:** the rating's levels and logic, which still break ties between
    otherwise equal discards. Whether they should is open: OPEN-WORK.md §A20.

## Open follow-up work

- **Engine-wide audit limits (items #64/#65/#66).** The five-incoming-tile horizon
  and partial target scoring still leave unknown plans; higher-budget
  disagreements are diagnostic rather than proof of optimal play. Retain
  saved public-position cases and expand separate evaluation seeds before
  claims about gameplay win rates. ~~The17 existing unclassified scorer
  cross-check cases are not resolved by this work.~~ Resolved by #67's
  rulebook review and verified tie classification. Performance measurements
  are from desktop hardware and browser emulation, not a physical iPad.
  Authoritative current results: [Phase4 report](../verification/phase4-report.md);
  [earlier engine-wide report](../verification/engine-wide-coach-report.md) retains
  the prior baseline. All81 positive paths are exercised, but exhaustive
  exclusions/overlaps and future-kong planning are not proved by that coverage.
  The inexpensive-family work estimate is not a hardware deadline; physical
  iPad latency and gameplay-strength trials remain required before stronger
  performance or optimal-play claims. Desktop WebKit's Phase3 run measured
  6–7.5s responses and timer gaps up to450ms. Phase4 profiles and reduces
  scoring latency; the remaining WebKit board-presentation pause still
  needs physical-device paint/input validation. Additional search coverage
  remains bounded, not a universal optimal-play or scoring-correctness proof.

- ~~**Melded Kong + Concealed Kong (1 of each, 2 kongs total) scored 3 against the
  rulebook's 6.**~~ Closed 2026-12-26 by item #62's cited fan variant and regression.
- ~~**Discard-completed pung concealment (item #11) remains provisional.**~~
  Resolved 2026-12-28 by #67's authorized 2014 worked examples. Historical:
  The
  official text and worked examples checked in item #62 do not settle whether
  the winning discard exposes that particular pung. Fixture F and the 8-point
  consequence remain pinned under the current ruling; revisit only with new
  official-rulebook evidence.
- ~~**Coach lacked knitted distances (item #59).**~~ Closed for Full MCR Coach
  by item #63's five-structure analyzer. The general `shanten.ts` API and bots
  still use three structures; bringing the strategic core into bot policy
  needs outcome and latency validation before changing live opponent behavior.
- **Phase 2 bounded-search limitations (item #63, updated by #64/#65).**
  ~~Only forty completed targets are fan-scored per hint~~ — superseded by
  affordable complete evaluation and focused bounded refinement. The
  five-incoming-tile horizon remains; absence of a
  verified example is not evidence that no legal finish exists. Standard,
  Seven Pairs and Thirteen Orphans distances beyond that horizon use existing
  structural shanten and may not account for exhausted combinations. Run
  gameplay-outcome trials and broaden fan-score coverage before calling this
  policy generally stronger than the previous bot/Coach ranking.
- **Hand Coach v1's own trial-scoped remaining work (item #58, 2026-09-06):**
  - *Deferred, per explicit instruction, not forgotten:* broad scorer fuzzing beyond
    `tenpai-completions.test.ts`'s targeted fixtures, and extending full-context completion
    scoring to 1-shanten. An uncommitted `packages/engine/src/property-play.test.ts` already
    exists in the working tree (whole-game invariants including "MCR wins always clear 8
    points" and "the win-legality gate and score screen agree") — predates this pass, not
    authored for it, but is exactly the broad-fuzzing direction the deferral points at; a
    future session should find and extend it rather than starting over.
  - *A narrow, low-priority gap noted but not fixed:* `RouteToPointsTab`'s opportunity rows
    filter out a candidate whose fanId is already locked in, but not a candidate that is
    STRUCTURALLY EXCLUSIVE with an already-locked-in fan from outside the melds `fan-targets.ts`
    itself reads (e.g. a fan locked in only via `computeHandPlan`'s tenpai-exact waits
    intersection, not from a declared meld). `fan-targets.ts`'s own estimators already refuse a
    candidate the MELDS structurally rule out; this is the narrower waits-only case, only
    reachable at tenpai, where the opportunity-row framing matters least (Section 4's tenpai
    completion scoring is the relevant surface there instead). Not fixed because no live case
    was found demonstrating it matters, not because it's believed impossible.
  - ~~**Two analysis scripts sit uncommitted in `validation/src/selfplay/`**~~ — **done
    (2026-09-07):** this turned out to be 13, not 2 — deleting item #58's own ranking apparatus
    broke typecheck on 10 files ALREADY committed at SHA `7ddd7d4` (`all-pungs-gate-sweep.ts`,
    `best-move-bullets-measure.ts`, `best-move-bullets-report.ts`, `raw-count-recalibrate.ts`,
    `report.ts`, `route-damage-tiebreak-measure.ts`, `route-lean-before-after-sample.ts`,
    `route-lean-relative-margin-measure.ts`, `sample.ts`, `tiebreak-measure.ts`), plus
    `simples-honors-gate-measure.ts` (same SHA, compiled fine but measured the same deleted
    gate — dead in purpose, not just compilation), plus the 2 originally uncommitted scripts
    (`decay-base-sweep.ts`, `pure-straight-gate-sweep.ts`). Verified first, per instruction:
    every one of the 13's own findings already existed as real numbers in this file's prose
    (items #37, #39, #41-#44, #54, #56) EXCEPT the last two, whose sweep tables had never been
    transcribed — added above, in items #56 and #57's own "Validation" sections, before
    deleting the scripts that produced them. All 13 deleted; the orphaned
    `validation/selfplay-samples/best-move-bullets.jsonl` output (no remaining reader) deleted
    with them. `heuristic-bucket-boundaries.ts` — the one script whose subject
    (Half/Full-Flush and All-Simples/No-Honors proximity-chip word-bucket boundaries) Section 3
    kept — is the sole survivor, re-run and confirmed against the still-live
    `selfplay-samples/{samples,outcomes}.jsonl` dataset (p25/p50/p75/p90 unchanged from its own
    prior recorded run). `validation/package.json` now lists only `generate` and
    `selfplay:bucket-boundaries`. Retrieve any of the 11 committed scripts with
    `git show 7ddd7d4:validation/src/selfplay/<file>`; the 2 that were never committed exist
    only as the tables now in items #56/#57 above.
  - *Tier 4 (optimal-route ranking, fan-completion probabilities, probability-to-8,
    AI-optimal-discard claims) is explicitly out of scope for the trial and the current
    roadmap* — see item #58's own note. Not "open work" to pick back up by default; reviving
    any of it needs a fresh, evidence-led decision.
- ~~**Dragon Pung (59) and Prevalent/Seat Wind (60/61) have no credibility gate and are NOT
  structurally self-limiting**~~ — **moot, item #58 (2026-09-06):** credibility gates
  (`passesCredibilityGate` and everything it fed) are deleted entirely, not tuned; there is no
  gate left for any family to be missing. (found during item #54's audit, 2026-09-05 — Big
  Three Dragons, the fourth `default: true` family, IS self-limiting: `estimateDragonTargets`
  never proposes it before 2 of 3 dragon pungs are already complete, so it needs no separate
  check). All three of 59/60/61 can fire on just 1 of 3 copies held, the same shape as All
  Pungs' (fan 49) rejected gate candidate — but their point values are small (2pts each), so
  item #54's own measurement found All Pungs alone accounted for 100% of the real self-play
  sample's narration changes; 59/60/61's contribution is real but small enough that item B4''s
  general relative-narration rule (not family-specific) already covers them without a dedicated
  gate. Not blocking Pass C or anything else — logged so a future session doesn't need to
  rediscover this from scratch if it ever needs to reason about why only fan 49 got singled out.
- **No Stage 3 (`fan-targets.ts`) estimator exists for any CHOW-based fan that can actually
  clear the 8-point minimum on its own** (item #42, 2026-08-23). Named explicitly, and
  explicitly NOT `estimateAllChows` (fan 63, only 2 points — see item #42's own correction for
  why that would be signal-free work): ~~Pure Straight (28, 16pts)~~ **shipped, item #56
  (2026-09-06, "Pass C").** Still missing: **Three-Suited Terminal Chows (29, 16pts), Pure
  Shifted Chows (30, 16pts), Mixed Straight (39, 8pts), Mixed Triple Chow (41, 8pts).** A
  chow-shaped hand outside Pure Straight's own shape still has no Stage 3 family to surface as
  a Scoring Opportunities candidate. **Item #43 measured the tenpai fire-rate drop directly and
  found `lockedInFans` absorption — not this gap — is the dominant cause (57.4% of tenpai
  silence); this gap may still contribute diffusely (a residual "no viable candidate at all"
  bucket, 11.1% of tenpai silence) but is not the headline explanation.** Note (item #58,
  2026-09-06): "Best Move route-lean bullet" is no longer a thing to surface toward — Hand
  Coach v1 removed cross-family route-lean narration entirely; any of these fans, once
  estimated, would only ever appear as an unranked Scoring Opportunities row.
  Still worth closing on its own merits — a chow-shaped hand simply has nothing to show, ever,
  regardless of lockedInFans. Also tracked in `OPEN-WORK.md §B` for cross-area visibility.
- **No Stage 3 estimator exists for Thirteen Orphans either** (fan 7, 88pts — found during item
  #44's `flexibilityFeature` audit, 2026-08-23). `flexibilityFeature` can name Seven Pairs as a
  priced route (Stage 3 fanId 19) but can NEVER name Thirteen Orphans, no matter how close a hand
  gets, since nothing prices it — silence, not a fallback claim, per decisions.md #42's ruling,
  but a real coverage gap: Thirteen Orphans is a genuinely playable, high-value (88pts, clears the
  minimum alone by a wide margin) route the coach currently has nothing to say about. Lower
  priority than the chow fans above (Thirteen Orphans hands are rarer and more recognizable to a
  player once shanten is low, per the route table's own always-shown shanten numbers) but named
  explicitly so it isn't rediscovered from scratch.
- ~~**A concealed-complete (never melded) Dragon Pung is invisible to the Strategy Coach
  entirely**~~ — **done, item #49 (2026-09-05):** `estimateDragonTargets` now emits a 'locked'
  fan-59 entry for every complete dragon, concealed or melded; `selectCompatibleRoute`'s existing
  chosenFanIds dedup (not a `lockedInFansFromMelds` change) keeps a melded one from
  double-counting. The SEPARATE "Dragon Pung undercounting" gap below (a second unit dropped once
  one fanId is already locked in) is NOT fixed by this and remains open.
- ~~**Highest priority, a live scoring regression:** revert `exclusions.ts`'s `[4,56]`/`[6,56]`/
  `[7,56]`/`[12,56]`/`[19,56]`~~ — **done, item #32(a) (2026-08-06).**
- ~~Add a test asserting every `exclusions.ts` entry carries a rulebook citation~~ — **done, item
  #33(a) (2026-08-06):** `exclusion-citations.ts` + `exclusions.test.ts`'s guard test. Existing
  entries were grandfathered, not backfilled — **backfilling real citations for the ~91
  grandfathered pairs remains open**, lower priority than it was before the guard existed (the
  guard's whole point is that a wrong NEW entry can no longer land silently; the grandfathered
  ones are unverified but not actively growing).
- ~~Fix `detectFullyConcealedHand`/`detectConcealedHand`~~ — **done, item #33(b).**
- ~~Fix `detectTwoConcealedPungs`~~ — **done, item #33(b).**
- ~~Add `exclusions.ts`'s `[18, 55]`~~ — **done, item #33(b).**
- ~~Add a `specialShape === 'sevenPairs'` branch to `detectAllTypes`~~ — **done, item #33(b).**
- ~~Fix `detectTileHog`'s multi-type undercount~~ — **done, item #33(b).**
- ~~Add `exclusions.ts`'s `[21,76]`/`[31,76]`~~ — **done, item #33(b).**
- ~~Fix `validation/src/win-circumstance.ts`'s `otherCopiesInOwnHand`~~ — **done, item #33(c).**
- ~~Re-triage the unclassified residual against the current run~~ — **done, item #34: 5 more bugs
  found and fixed ([25,36], [27,37], [29,70], the PureShiftedPungs/Chows exact-count bug and its
  [15,24]/[16,30] follow-on), 15 of 23 confirmed benign ties, 3 genuinely still open (below).**
- ~~**`classify_mismatch`'s `FULLY_CONCEALED_COMBINES_SHAPE_NAMES` check (item #32's their_bug) is
  a strict all-or-nothing pre-check**~~ — closed by #67's point-checked
  composable classifier and negative tests, 2026-12-28. Historical:
  It was a strict pre-check, not a peelable pattern like the rest of `ALL_PATTERNS` —
  found during item #34's re-triage: `targeted-4-nine-gates` and `targeted-8-all-terminals` both
  have this already-known cause as PART of their diff, but it doesn't get peeled off because
  something else is also present, so the whole hand falls through to unclassified instead of
  showing as "already explained + genuinely new residual." Low risk, well-scoped fix (make it a
  peelable entry with the same shape-name gate, not a strict subset check) — deliberately not
  done in item #34's pass to keep that session's own scope bounded.
- ~~**Two genuinely open rules questions from item #34(d), not yet resolved:**~~
  Both rules questions resolved by #67, 2026-12-28 (Nine Gates excludes
  No Honors; All Terminals explicitly permits Double Pung twice).
  The separate legacy generator-artifact seed below remains a low-priority
  reproducibility question, not an unexplained result in current audits.
  Historical questions:
  - Does Nine Gates (4) structurally exclude No Honors (76) (missing `[4,76]`, matching the
    many other `[X,76]` entries)? And separately: does PyMahjongGB stack regular per-unit fans
    (like Pung of Terminals or Honors) onto a special-shape hand from an alternate standard
    decomposition of the same tiles — and if so, does the rulebook support that, or is it
    another PyMahjongGB-specific behavior? `targeted-4-nine-gates`'s own residual doesn't
    resolve cleanly under either single hypothesis alone (see item #34(d) for the exact
    numbers that don't fit). Needs a dedicated `rules-lawyer` pass.
  - Does All Terminals (8) exclude Double Pung (65) for some rulebook reason not yet found?
    `targeted-8-all-terminals`'s own Double Pung count (2) is arithmetically defensible by
    fan 65's own definition, so this isn't a clean "always implied" case the way `[25,36]` was
    — needs independent verification, not assumed either way.
  - `4009266348` (seed): a likely harness-generator artifact (manual reconstruction produces
    the correct answer against the live engine), distinct from anything fixed in items
    #33/#34 — single hand, low priority, not re-investigated this pass.
- **Backfill real citations for the ~91 grandfathered exclusion pairs in
  `exclusion-citations.ts`** — deliberately deferred again in item #34 (explicit instruction).
  The guard already prevents a new uncited entry from landing; two full triage passes now
  (items #30 and #34, 11 genuinely-new bugs found and fixed total) have found the existing
  table's entries to be MISSING things, never WRONG about something already present — real,
  accumulating evidence the grandfathered table is healthy, not just an assumption. Still
  formally unverified pair-by-pair; still open; still correctly low priority.
- ~~Implement the "knitted" set concept~~ — **done, item #20.**
- ~~Get a `rules-lawyer` ruling on fan 48's point value~~ — **done, item #21 (no change needed).**
- ~~Triage the remaining ~55 unclassified mismatches~~ — **done, item #30.**
- Appendix 4 (seat/table rotation detail) is missing from the available PDF — if a more
  complete copy ever turns up, re-verify item #4 (dealer rotation) against it specifically.
- Fan encyclopedia (M5, `scoring/encyclopedia.ts`) example hands: v1 ships id/name/points/rule
  text only, no worked example hands per fan — constructing 81 valid, correctly-scored
  examples is a substantially larger task, tracked here rather than folded into M5.
- Phase 10's 2000-seed self-play regression question (item #18's "State of play" note) — still
  parked; see item #33's own session for whether it was picked up as time-permitting work.
- ~~**Short Straight (71) and Two Terminal Chows (72) are existence checks, so a hand containing
  TWO disjoint qualifying pairs of chows scores 1 where the rules give 2**~~ — closed
  2026-12-27 by item #64's physical-set allocation and permanent regressions.
  Historical finding (2026-08-09,
  same review as item #36; deliberately not fixed in that pass to keep its scope to the
  instance-0 bug). Both detectors in `fans-1.ts` `return [{ fanId, count: 1 }]` on the first
  match, with the trade-off stated in fan 71's own comment ("counting disjoint pairs would need
  extra bookkeeping this 1-point fan doesn't seem to warrant"). Unlike most entries here this
  is NOT a rulebook ambiguity — §3.9.1's Non-Identical Principle (a set used for one fan can't
  be reused for another) is exactly what makes two disjoint pairs two separate scorings, so the
  rules-side answer is not in doubt; only whether the bookkeeping is worth 1 point.
  **Confirmed live, not theoretical:** validation seed `1400279412` (chows D1-2-3 + D4-5-6 AND
  B3-4-5 + B6-7-8) scores 4 against PyMahjongGB's 5. Genuinely rare — across 4,500 hands the
  aggregate was Short Straight 250 vs 251, i.e. exactly one hand — so low priority as a POINTS
  defect. Worth weighing differently as a TEACHING defect: this project's whole purpose is
  showing a learner the correct fan breakdown, and a knowingly-wrong count is a different
  category of wrong from a rare one. Fix would be a maximum-disjoint-pairing count over the
  chow multiset, same shape as the per-rank counting fans 69/70 already do.

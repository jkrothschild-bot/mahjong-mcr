# MCR Mahjong Mentor

Single-player web game for learning Chinese Official Mahjong (MCR rules),
playable in browser and on iPad Safari. Built per SPEC.md and PLAN.md — read
both before any work.

Product intent — why the app is shaped the way it is, and the deliberate
Learn → Practice Mahjong → Full MCR progression — lives in
docs/product-learning-strategy.md. Read it before any structural, UX or
feature change, and before "simplifying" anything that looks redundant to an
experienced Mahjong player. It also records where the code currently diverges
from that intent.

## Non-negotiable rules
- Rules ground truth is docs/rules/mcr_EN.pdf ONLY. Never implement a scoring
  rule from memory; cite the rulebook section in code comments for every fan.
  **Limited owner-authorized clarification (2026-12-28):** beta preparation
  explicitly authorizes the 2014 CEJ edition's Chinese text/worked examples
  for the unresolved scoring review. See decisions.md #67 and
  docs/rules/README.md. This does not authorize copying other calculators'
  rules or an unreviewed wholesale edition migration.
- Suit numerals and wind/dragon letters are baked directly into tile face
  artwork (per docs/Mockups/mahjong-visual-design-spec-v6.md), never a
  separate corner badge or HTML overlay, and never toggleable off.
- Discard rivers are a fixed grid (six columns, new row after six) — tiles
  never overlap, fan, or cascade. This is a hard rule, not a style choice.
- Wall stacks and concealed bot hands use visually distinct tile backs with
  clear physical separation — never similar enough to require guessing.
- The Strategy Coach (hint system) is hidden by default and only appears when
  the player taps Hint — never automatic, never shown for bots. See SPEC.md
  §6 for its four focused views (Advice / Hand plan / Scoring / Safety),
  with deeper explanation available on demand.
- Any new or changed UI must be checked against SPEC.md §5a (information
  clarity) AND §5c (tactile/physical feel) before it's considered done — these
  are two separate bars. Visually polished but hard to read fails 5a; clear
  but flat-looking fails 5c.
- docs/Mockups/mahjong-seated-table-prototype-v6.html is the current UI
  baseline. Treat it as a refinable starting point, not a frozen artifact —
  known open gaps (sort toolbar, bot-turn indicator, on-demand coach, missing
  flower tiles, touch-target verification, asset licensing) are tracked in
  SPEC.md §5b and must be resolved in Session 5a, not silently dropped.
- packages/engine must stay pure TypeScript: no React/DOM imports, seeded RNG,
  fully serializable state (this also enables replay in M6 — don't shortcut it).
- Scoring changes are not done until validated: rulebook fixtures pass AND the
  PyMahjongGB cross-check in validation/ has been rerun for the fan(s) touched,
  introducing no NEW `our_bug`/UNCLASSIFIED mismatches (see
  validation/README.md for the exact command; validation/allowlist.py's module
  docstring for what `their_bug`/`ambiguity`/`our_bug`/UNCLASSIFIED mean). The
  harness exists and has been run for real, most recently 2026-08-06
  (historical results below; **current beta evidence supersedes those
  tallies in docs/verification/Beta-Readiness-Report.md and decision #67**)
  (docs/rules/decisions.md #34, superseding #19/#31/#32/#33: 1200 hands,
  seed 20260805, 80/81 fans covered). **Current tally, read as HAND
  counts, not distinct-cause counts: their_bug 110, ambiguity 195,
  our_bug 0, unclassified 18.** `our_bug` is genuinely 0 — every distinct
  engine bug found across TWO full triage passes (2026-08-06's Step 4/5
  triage, then a re-triage of its own unclassified residual the same day:
  `detectTileHog` undercounting; `[21,76]`/`[31,76]`, `[18,55]`,
  `[25,36]`/`[27,37]`, `[29,70]`, `[15,24]`/`[16,30]` missing exclusions;
  `detectFullyConcealedHand`/`detectConcealedHand`/`detectTwoConcealedPungs`
  mishandling concealed kongs; `detectAllTypes` never checking Seven
  Pairs; `detectPureShiftedPungs`/`detectPureShiftedChows`'s exact-count
  bug — 11 distinct causes in total) is fixed, each its own commit, each
  re-verified against `mcr_EN.pdf` before fixing — decisions.md #30/#34
  for the full list. Of the 18 `unclassified` hands, 15 are CONFIRMED
  (not just believed) benign equal-scoring decomposition ties — verified
  directly by checking `ours == pmgb` point totals, not assumed from the
  diff shape alone (two valid decompositions score the same total, no
  rulebook tiebreak exists, neither side is wrong). The remaining 3 are
  genuinely open (2 partial-rules-questions, 1 likely harness-generator
  artifact) — see decisions.md #34(d) and KICKOFF-validation-harness.md's
  open-items list for exactly what's unresolved in each.
  **A more severe class of defect was found and fixed on 2026-08-06
  (decisions.md #32): item #23, an already-SHIPPED commit, turned out to
  directly contradict `mcr_EN.pdf`'s own primary fan table** — it had
  "fixed" the engine to match PyMahjongGB's behavior with no independent
  rulebook citation, and was reverted once a direct table re-read caught it.
  **The general lesson matters more than this one instance: an engine
  change justified only by matching PyMahjongGB, with no independent
  citation, becomes invisible to this cross-check FOREVER once it ships** —
  both engines then agree, so no future run, however large, can ever flag
  it again; only a human re-reading the primary source catches it. An audit
  of every other exclusion/detector change in items #19-#31 found exactly
  one instance (item #23 itself) — but auditing once by hand doesn't
  prevent a repeat, so **a citation guard now exists and is load-bearing**:
  `packages/engine/src/scoring/exclusion-citations.ts` grandfathers every
  exclusion pair that existed before the guard, and requires a real,
  non-empty rulebook citation (not a bare PyMahjongGB source reference) for
  any pair added or changed after — `exclusions.test.ts`'s guard test fails
  otherwise. When touching `exclusions.ts`, add the citation to that file,
  not just a code comment. Don't cite "PyMahjongGB cross-check passes" for
  the WHOLE engine without qualification — it means clean *for the fans
  your change touches*, checked against the current baseline in
  decisions.md #34, not zero mismatches system-wide (some are expected
  forever: PyMahjongGB's own house-rule extensions, and one still-
  provisional rulebook ambiguity, #11). Stage 2 (CI integration, gating
  every push) is separate follow-up work, not started.
- Local testing is risk-based; the highest-risk touched area sets the required
  coverage. For low-risk wording, labels, help text, tooltips, colours, and CSS,
  run relevant component tests and visual checks, plus the affected workspace
  typecheck where appropriate. Presentation-only changes do not need engine
  tests. For medium-risk UI behaviour, navigation, responsiveness, controls, and
  hint-result presentation, run affected UI unit tests and relevant browser
  tests, plus the affected workspace typecheck. Expand only when dependencies or
  shared components warrant it. For high-risk scoring, hint ranking, tile
  availability, winning-hand validation, game rules, persistence, authentication,
  and shared architecture, run comprehensive relevant regression tests and the
  full local suite where warranted. Scoring changes also require the validation
  above. Cross-category changes use the highest applicable risk. Never skip a
  relevant test to save time. Review concise summaries first, inspect detailed
  logs on failure, and avoid rerunning successful unaffected checks. GitHub CI
  retains the full regression suite for every main push and pull request; do not
  duplicate that full run locally for low- or medium-risk changes without a
  dependency-based reason. Pages deployment must follow successful CI for the
  same commit.
- Every scoring bug found becomes a permanent test fixture before it is fixed.
- Record any rulebook-ambiguity ruling in docs/rules/decisions.md.
- **Nothing is deferred until it is written down outside this session.** Any
  time work is postponed, descoped, "left as a follow-up", or reported at a
  stop condition as remaining — record it before the session ends. Rules and
  scoring items go to docs/rules/decisions.md § Open follow-up work; UI and
  layout items go to OPEN-WORK.md §A; everything else gets a link from
  OPEN-WORK.md's map table. Reporting an item only in the chat transcript
  does NOT count as recording it — that is exactly how the edge-strip
  topology, the latest-discard overlay footprint, and the phase-9 bot-seat
  follow-up went unowned for three phases each (see OPEN-WORK.md §A).
  OPEN-WORK.md is an INDEX: link to the authoritative section, never copy its
  contents, or the two copies will drift.
- When a deferred item is CLOSED, strike it through where it was recorded with
  a one-line reason and date — don't delete it, and don't leave it reading as
  open. A checklist that still lists finished work stops being trusted and
  inflates the apparent size of what's left (see OPEN-WORK.md §C for three
  SPEC.md §5b items that were done in code but still read as open).
- `git status` is a load-bearing part of the stop-condition report, so it must
  stay clean of noise. .gitattributes normalises line endings for this reason
  (OPEN-WORK.md §D1) — if `git status` ever shows unexplained modified files
  again, say so plainly rather than reporting around them.
- Overflow is additive, never rescaling: a region past its soft occupancy
  limit keeps its fixed tile size and extends along its long axis into
  adjacent neutral space. It never shrinks retroactively, and layout never
  reflows mid-hand. This is the general form of a shrink-during-play bug
  already removed twice from this project — it applies to every region,
  regardless of which layout/topology work is in progress when you read this.

## Conventions
- TypeScript strict; Vitest for tests; small commits with clear messages.
- UI: React + Vite + Tailwind; SVG/raster tile assets; touch targets ≥ 44px (iPad).
- Current milestone lives in PLAN.md §2 — work only on the current milestone.

## Movements

Tile order in hand is player-controlled state stored in the client; never auto-sort in game logic.
Every tile has a stable unique ID that persists from wall to hand to discard/meld. Never destroy and recreate tile objects when they change zones — move the same object between zone collections.
UI renders tiles by ID and zone. Do not hard-code layouts that teleport tiles between states; keep zone-to-zone movement in one place so animation can be added later.

That stable-ID rule is the single most important line — it's what makes the animation trivially addable later, and it's exactly the kind of thing an agent will skip if you don't state it.


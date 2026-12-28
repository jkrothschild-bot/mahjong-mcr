# Scoring and Hand Coach verification — 2026-12-26

The working tree contained unrelated owner changes before this task. They were
preserved. The local trial entry is development-only. No backend, model call,
hosted data change, or commit was involved.

## Supplied positions

Points below are **basic fan points before flowers**. ✓ means at least eight
under the stated ordinary method; – means below eight. Each type's unseen
count is from physical tiles known to this player, after the proposed discard.
The scorer already gave A–F's shown points at baseline; the Coach previously
lacked a projected-discard table. G/H were 15/17 at baseline.

| Case | Discard | Winning tile | Unseen | Discard before → after | Self-draw before → after |
|---|---|---|---:|---|---|
| A | Red Dragon | North | 2 | 8✓ → 8✓ | 9✓ → 9✓ |
| A | Red Dragon | 5 Dots | 1 | 9✓ → 9✓ | 10✓ → 10✓ |
| B | 4 Dots | 6 Characters | 2 | 8✓ → 8✓ | 4– → 4– |
| C | 6 Characters | 3 Bamboo | 3 | 7– → 7– | 8✓ → 8✓ |
| C | 6 Characters | 6 Bamboo | 3 | 7– → 7– | 8✓ → 8✓ |
| C | 3 Bamboo | 6 Characters | 1 | 8✓ → 8✓ | 9✓ → 9✓ |
| C | 6 Bamboo | 6 Characters | 1 | 8✓ → 8✓ | 9✓ → 9✓ |
| D | 8 Characters | 7 Characters | 1 | 10✓ → 10✓ | 11✓ → 11✓ |
| D | 9 Characters | 3 Bamboo | 2 | 4– → 4– | 5– → 5– |
| E | none | 6 Dots | 4 | 7– → 7– | 8✓ → 8✓ |
| F | none | 4 Dots | 2 | 9✓ → 9✓ | 10✓ → 10✓ |
| G | none | 4 Dots | 4 | 15✓ → 16✓ | 17✓ → 18✓ |
| H | none | 4 Dots | 4 | 15✓ → 16✓ | 17✓ → 18✓ |

F remains a documented rule ambiguity. PyMahjongGB scores 7/10 because it
treats a discard-completed pung as exposed; the project's provisional ruling
counts it concealed. This can change whether Hu is legal. The official PDF
§3.4.10 p.6 and fan 12/33/66 examples pp.27/33/40 do not settle that
individual-set distinction. The claim and whole-hand concealment tests remain
separate. G/H's extra two points come from fan 63 All Chows with Knitted
Straight, explicitly combined in Appendix 1 p.34 fan 35 example 2, which
absorbs No Honors. The same page's fan 34 example 3 establishes its
combination with Knitted Straight for the nine-suited/five-honor hand.

An additional rulebook-grounded repair affects mixed kongs: §3.8.1 p.17 and
Appendix 1 p.39 say one melded plus one concealed kong score six points.
Previously the engine summed fans 74 and 67 to three. PyMahjongGB awards
five to its named combination, so the harness reports that one-point
reference disagreement rather than normalizing it away.

## Actual app copy

The development trial mounted the real `App`, Coach, engine, and tile
counter. These are excerpts observed in a headless Chromium desktop run.

| Case | Player-facing excerpt |
|---|---|
| A | “Discard Red Dragon. This keeps 3 unseen copies that qualify under at least one ordinary win method. Keep both pairs: 5 Dots, North Wind. 2 winning tile types, 3 unseen copies.” Table: 5 Dots 1 unseen, 9/10; North Wind 2 unseen, 8/9. “You hold 2. 1 is in your melds. Using all four copies without a kong earns Tile Hog (2 points).” |
| B | “Discard 4 Dots. … 6 Characters scores 8 on a discard and 4 self-drawn; only a discard reaches eight under these conditions. … Discarding 6 Characters instead would require a fifth 4 Dots to complete the pair. All four copies are already accounted for.” |
| E | “6 Dots scores 7 on a discard and 8 self-drawn; only self-draw reaches eight under these conditions.” The table labels 7 “Below minimum” and 8 “Qualifies”, and defines qualification as before flowers. In the live trial, the app first automatically draws for this 13-tile waiting fixture, so the Coach also presents the resulting legal discard choice. |

The A North claim displayed “Mahjong is available now. 8 points under the
current winning conditions. Select Win in the current claim prompt.” Its Win action settled. The E 7-point discard
offered no Win action. The Coach showed no scoring tab in Practice mode.
An additional fixture reproduces an old-save river that still references a
tile already in a claimed meld. Last Tile preview incorrectly fell from
10/11 to 6/7; deduplicating that physical public ID restores 10/11.

## Verification

- `npm run typecheck`: passed in all three workspaces.
- Focused engine A–H parity, scoring regressions, ready-hand tests: passed.
- Focused UI Coach tests: passed.
- `npm run build`: passed after the final engine change.
- Full `npm test`: 665 engine tests passed, one existing skip; 600 UI
  tests passed; 21 Playwright cases passed on desktop and two iPad layouts.
  The preview server was started separately so Playwright could reuse it;
  the first automatic server-shutdown run had stalled on Windows. One
  subsequent run exposed and fixed a test race when the game paused for a
  claim prompt. The final exact `npm test` command exited 0.
- Real app Chromium trial: desktop 1440×900, iPad Pro 11 landscape and
  portrait. In all three, the dialog stayed in the viewport and scrolled;
  Coach, Hand plan, and Scoring Opportunities agreed on Red Dragon; opening
  Hint did not alter any hand or river tile; after double-clicking Red Dragon,
  the Coach showed the current waiting hand. Touch-enabled browser contexts
  were used for both iPad sizes. Screenshots: `coach-desktop.png`,
  `coach-ipad-landscape.png`, `coach-ipad-portrait.png`.
- Representative `analyzeReadyHand` timing, 50 local runs each, median/p95:
  A 10.0/11.2 ms, B 3.7/4.6 ms, C 14.6/17.8 ms, D 9.7/10.7 ms,
  E 12.0/13.9 ms, G 7.0/8.5 ms. Analysis is on demand and memoized while
  the same state remains in the panel.
- Same 1,200 generated cases, seed `20260805`: baseline 304 point and 316
  fan-multiset mismatches, final 319 and 305. Forty-four engine outputs
  changed and eight rose across the eight-point boundary. Coverage stayed
  80/81 fans (flower deliberately absent). The 17 unclassified cases are
  precisely the same seeds as baseline; no new unclassified or confirmed
  engine bugs. The **isolated original scorer** produced five mismatches
  on the 26 focused A–H method cases, four then unclassified; the final
  scorer has one mismatch, F's known ambiguity, and no unclassified case.
  Baseline and final comparison JSON are beside this report. Registry
  entries are not validation coverage.

The unchanged 17 comparison residuals include wait-type assignment ties and
multiple-difference hands tracked in `docs/rules/decisions.md` #30/#34 and
the harness's open-work section. Their exact seeds and fan differences are
in `final-comparison.json`. The older fan 45/46 last-discard overlap ruling
(decision #13) is also still provisional. These are not claimed resolved by
this milestone.

The task's isolated baseline repository, generated case JSON and browser
check script remain under `validation/.task-scoring-coach/`. Automatic
approval review rejected recursive removal because those artifacts may be
valuable evidence. They do not affect the app or its build.

## Reproduce A locally

From the repository root, run
`npm run dev --workspace=@mahjong-mcr/ui`, then open
`http://localhost:5173/mahjong-mcr/coach-trial.html?case=A` and click
**Hint**. Double-click the Red Dragon tile, then click **Hint** again to
see the waiting hand. Use `?case=A&claim=WN` to inspect a qualifying North
claim, or `?case=E&claim=D6` to see that a 7-point discard does not offer
Win. The trial page is served only by Vite development mode and contains
fixture setup, not a separate scorer or hard-coded advice.

The ready-hand and scoring changes are ready for a local learning trial,
subject to decision #11's disclosed ambiguity. Multi-turn prediction,
opponent modelling, broad redesign and the existing knitted-shanten
follow-up remain outside this milestone.

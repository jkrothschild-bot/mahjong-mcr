# Phase 2 pre-tenpai Hand Coach verification — 2026-12-26

## Implementation and rule source

`packages/engine/src/pre-tenpai.ts` evaluates all five winning structures
recognized by `win-detection.ts`: Standard, Seven Pairs, Thirteen Orphans,
Lesser/Greater Honors and Knitted Tiles, and Knitted Straight. The official
`docs/rules/mcr_EN.pdf` §3.7.2.2 p.13 gives the special hand structures;
Appendix 1 fans 20/34/35 (pp.29/34) gives the knitted scoring patterns.
Decision #62's fan 34/35 combination ruling remains in force. No scorer
detector, fan value, or exclusion rule was changed in this phase.

The analyzer reuses the production win detector and scorer for completed
examples. A reviewed target-generation subset from `experiment/nearest-wins`
was adapted, with shape labels retained even when one tile vector satisfies
multiple structures. Complete knitted families provide exact structural
distance; existing shanten functions provide the other three structures
beyond the scored horizon. The player's concealed tiles, own melds, public
melds and discards, and proposed discard determine tile availability.
Opponents' concealed tiles are never inspected. Phase 1 immediate qualifying
waits continue to take priority; Practice retains its original lesson path.

The UI runs pre-tenpai analysis in a Web Worker, on demand. It shows a
five-route plan with supporting tiles, one example's missing tiles and their
unseen counts, other available structures, and whether another meld claim
would close the structure. Verified completed-hand examples are labeled as
examples. The search scores at most 40 targets within five incoming tiles;
no speculative point total is presented as guaranteed.

## Experiment review and implementation choice

The branch reports under `docs/experiments/nearest-wins-experiment.md` and
the separate nearest-wins worktree were read before implementation. Its
unbounded per-discard scoring had multi-second depth-four/five latency.
Round 4's single-search adaptive shortcut disagreed with per-discard search
on 13/324 depth-three and 230/324 depth-four decisions in its 20-deal
comparison. This phase uses its deterministic target construction only,
not that shortcut or its scoring policy. The score cap and five-tile horizon
are fixed, and the worker keeps gameplay input responsive while it runs.

## Supplied North-seat position

The permanent fixture is in `testing/pre-tenpai-corpus.ts`; four otherwise
unreported bonus tiles account for the specified wall count of 84 without
altering standard-tile evidence. East is prevailing, North is seat wind;
there are no melds and the public standard-tile discards are South, West,
and 1 Dot.

The independently imported experiment generator and the production Phase 2
analyzer each found exactly **21 distinct completed hands at five incoming
tiles**, all Honors and Knitted Tiles. The current production scorer gives
all 21 at least eight points under an ordinary discard or self-draw scenario.
Both discarding **2 Characters** and **6 Bamboo** preserve all 21.

| Discard | Nearest verified qualifying examples | Standard distance | Knitted Straight distance | Result |
|---|---:|---:|---:|---|
| 2 Characters (previous) | 21 at five tiles | 8, structural estimate | 7, completed structure | Loses both 123 and 234 Character chows |
| 6 Bamboo (Phase 2) | 21 at five tiles | 7, structural estimate | 6, completed structure | Preserves both chows, Seven Pairs and Thirteen Orphans alternatives |

The general comparator first checks nearest verified qualifying distance,
then distinct verified examples and useful unseen copies, then the five-route
flexibility score. It selects 6 Bamboo without a fixture-specific rule.
Meaningless exact ties retain the previous ranking. The live app browser
trial displayed 6 Bamboo, all 21 examples, all five routes, and unchanged
hand and wall counts; no page error occurred.

## Thirty-position comparison

`validation/src/pre-tenpai-benchmark.ts` measures 25 deterministic seeded
opening hands plus the supplied position and Phase 1 fixtures A–D. Phase 1
fixtures E–H remain covered by the existing ready-hand and scoring parity
tests. The complete per-position output is
`validation/.task-scoring-coach/phase2-benchmark.json`. This is a bounded
candidate-quality comparison, **not** a gameplay win-rate trial.

| Outcome under the bounded comparison | Positions |
|---|---:|
| Recommendation changed | 15 |
| Recommendation unchanged, including A–D | 15 |
| Newly found or closer verified qualifying route among changes | 3 |
| Same distance with more verified examples among changes | 6 |
| Same verified coverage with greater five-route flexibility among changes | 6 |
| Worse known Standard distance | 1 |

The Standard-distance tradeoff is seed `73260`: old discard 1 Characters
had Standard distance 6 but no verified qualifying completion in the bounded
search; new discard 7 Dots has Standard distance 7 and 40 verified
qualifying examples at five incoming tiles. This is a strategic tradeoff,
not evidence that actual game outcomes improve. No changed recommendation
had a worse nearest *verified* qualifying distance in this corpus, but the
scoring cap prevents a general no-regression claim.

The changed recommendations were:

| Position | Before → after | Main measured difference |
|---|---|---|
| seed 73001 | C1 → DG | Qualifying distance 5 → 4 |
| seed 73075 | D1 → B4 | Verified examples 2 → 27 |
| seed 73186 | C4 → D7 | Greater route flexibility |
| seed 73223 | D9 → C4 | Greater route flexibility |
| seed 73260 | C1 → D7 | No verified route → 5-tile route; Standard 6 → 7 |
| seed 73334 | WW → D9 | Greater route flexibility |
| seed 73371 | B1 → B6 | Verified examples 5 → 11 |
| seed 73445 | DG → C9 | Greater route flexibility |
| seed 73519 | B9 → B5 | Greater structural flexibility; no verified finish in horizon |
| seed 73630 | WW → C2 | Qualifying distance 4 → 3 |
| seed 73667 | D9 → DG | Verified examples 20 → 23 |
| seed 73704 | B9 → WW | Verified examples 2 → 3 |
| seed 73815 | B2 → C1 | Verified examples 15 → 17 |
| seed 73852 | C9 → C3 | Verified examples 12 → 15 |
| supplied North position | C2 → B6 | Same 21 knitted finishes; stronger other structures |

Elapsed local engine analysis for these 30 states: **median 971 ms, p95
1,934 ms, maximum 2,731 ms**; supplied fixture 508 ms. These are wall
times for the worker calculation on this Windows machine, not UI input
latency. The production build emitted a dedicated worker bundle and the
entire analysis runs offline. No wall, action log, tile order, or game state
is mutated by opening the Coach.

## Scoring and test validation

- `npm run typecheck` and `npm run build` passed across applicable workspaces.
- Final engine suite: 668 passed, one existing skip. UI suite: 601 passed.
- Playwright: 21 desktop/iPad cases passed with the installed browser outside
  the sandbox. The sandboxed `npm test` attempt passed engine/UI suites but
  could not launch Playwright's virtualized browser path; its test server
  lingered during teardown. Separate installed-browser execution passed.
- The Phase 2 live-app fixture passed through the real App and Web Worker.
  Its hand count stayed 14 and wall count stayed 84 after opening each Coach
  tab. Hidden-opponent-identity swaps left engine advice identical; adding a
  useful public discard changed the unseen count.
- The unchanged production scorer was compared against the same 1,200
  Phase 1 generated cases. Its JSON report is byte-equivalent in parsed
  content to Phase 1's `final-comparison.json`: 319 point and 305 fan
  mismatches, 136 `their_bug`, 179 rule ambiguities, zero confirmed engine
  bugs, 17 unchanged unclassified cases, and 80/81 fans exercised. The
  comparison command exits 1 because those 17 remain unclassified; it is
  not a clean cross-check.

## Remaining limitations

The 40-target score cap can miss a nearer or better scoring route. Scores
are examples under ordinary win methods and current winds; future draws,
opponent decisions, rare win circumstances and flowers are not forecast.
Standard, Seven Pairs and Thirteen Orphans distances beyond five tiles use
structural shanten estimates and do not fully solve tile-exhaustion
feasibility. The Coach's new scoring-aware pre-tenpai policy is deliberately
not used by bots, whose previous behavior and latency were preserved; the
shared-policy intent in `SPEC.md` remains open for measured outcome work.
No multi-hand gameplay outcome study was completed, so the 30-position
comparison establishes better bounded route coverage, not a proven win-rate
gain. The 17 scoring cross-check residuals and decision #11's
discard-completed-pung ambiguity remain unresolved from Phase 1.

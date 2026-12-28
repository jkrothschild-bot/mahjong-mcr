# Hand Coach Phase 3 verification — 2026-12-27

Phase 3 continues the existing engine-wide implementation. Phase 4 remains
paused for review. Changes remain uncommitted; prior unrelated working-tree
changes were preserved.

## Scope reviewed

The [engine brief](../experiments/MCR-Hand-Coach-Engine-Brief.md), prior
[completion report](engine-wide-coach-report.md), scoring coverage table,
saved differences and current tests were reviewed before continuing. The
existing implementation already supplied five structural searches, physical
set usage for overlapping fans, exact ready/Hu priority, shared scored plans,
focused tabs, generated legal-play audits and offline worker analysis.
Those remain the starting point; this pass does not duplicate them.

## Changes

- Full scoring is selected by estimated final-tile/method work as well as
  target count. Larger inexpensive families can finish without increasing
  the expensive-family 40+24 target bound. This reduces unknown coverage;
  it does not extend the five-incoming-tile horizon or guarantee optimal play.
- The first pass covers all discards. Refinement balances shapes and tile
  profiles among close contenders. Larger diagnostics retain the production
  evidence before adding targets, making sensitivity comparisons meaningful.
- A plan's winning-method support now requires its own awarded combination.
  A discard finish using Melded Hand cannot borrow self-draw support from
  another pattern. Plan ranking and useful-copy counts use that distinction.
  Scoring retains both actual totals and identifies a counterpart that
  qualifies through another pattern. Advice describes the shown combination.
- Finite knitted templates are reused. Each call receives its own counts
  and recalculated distances, with regression protection against mutation.
- The recommendation audit adds paired frozen-baseline measurements and
  round-wind/exposed-group contrasts. An independent small-horizon test
  enumerates every available one/two-incoming finish of an open hand and
  checks generator coverage. A new generated scoring command exercises all 81
  positive paths and method contrasts, including flowers separately.

## Scoring preservation

No fan detector, exclusion rule, scorer, legal-win threshold or settlement
implementation changed in this Phase 3 pass. The starting bundle's SHA256 is
`005cad430096a3ba4ab15c2bc7cfab97ea1af6b9d460c2a84ee743684512e7ee`.
The optional local frozen bundle is `.phase3-baseline.local/engine.mjs`.

The [generated scoring run](phase3-scoring-coverage.json) covers 1200 hands,
4800 scoring scenarios and 27 flower-settlement checks: all 81 fans have
positive execution evidence; no missing coverage, baseline changes or
settlement failures. This preserves the Phase1/2 scoring improvements,
including the mixed-chows 13/15 correction. Recommendation choices can
change when additional evidence is evaluated; they are not frozen fixtures.

The [independent comparison](phase3-independent-scoring.json) retains the
same 1200-case baseline: 136 other-engine differences, 179 ambiguity cases,
zero classified `our_bug`, and 17 unclassified cases. It returns nonzero
because those 17 remain unresolved. It is not a clean system-wide cross-check.
The [81-fan source/test/planning table](engine-wide-scoring-coverage.md)
remains applicable. Positive execution and baseline agreement do not prove
every exclusion or overlapping combination correct.

## Tests

| Check | Result |
|---|---|
| Engine suite |694 passed; one existing skip |
| UI suite |628 passed |
| End-to-end suite |21 passed across desktop and iPad landscape/portrait projects |
| Typecheck |Passed across workspaces |
| Production build |Passed; development fixtures remain outside the build |
| CLI smoke check |Passed with a generated report and zero evidence errors |

The full root test command passed. UI and end-to-end checks were rerun
after the final plan-attribution presentation guards. The known Windows
preview teardown stall (OPEN-WORK.md D8) occurred after all assertions passed;
stopping only that run's preview child allowed successful runner completion.
No assertion or test protection was removed.

## Paired recommendation audit

The [release evidence](phase3-final-audit.json) contains 77 positions:
the established development corpus, nine generated development-play
positions and eighteen generated evaluation-play positions, alongside rare
structures and ready-hand regressions. Both engines ran on the same states.

| Measure | Before | Phase 3 |
|---|---:|---:|
| Partial results |62/77 (80.5%) |56/77 (72.7%) |
| Fully scored within the checked horizon |15 |21 |
| Normal recommendation changed from baseline |— |0/77 |
| Selected completed examples reconstructed |— |3678 |
| Winning-method/final-tile scenarios rescored |— |29038 |
| Round-wind/exposed-group contrasts |— |34 |
| Evidence errors |— |0 |
| Missed closer qualifying finish in diagnostic comparisons |— |0 |

Six previously partial families now complete: seed73149 (170 targets),
mixed-chows (186), Thirteen Orphans (97), evaluation1710019 late (209),
evaluation1725857 middle (102), and evaluation1749614 late (75).
This confirms additional coverage on unrelated generated hands, without
forcing a recommendation change. Complete means the generated set within
five incoming tiles; it does not mean every eventual Mahjong possibility.

Higher-budget comparisons change four proposed types. Three have equivalent
comparison metrics and are reported as ties. The remaining known case is
`development-play-925839-late`: normal proposes 8 Dots; higher160 proposes
9 Bamboo. Both require four incoming tiles. Normal robust-copy support is
19 versus 18; additional targets raise 9 Bamboo to 27. Both results remain
partial. The panel reports a close call. [Reproduced metrics](phase3-material-differences.json)
and [public position](phase3-final-audit-positions/development-play-925839-late.json)
preserve the case. This is a genuine remaining coverage-dependent ranking,
not a newly discovered scoring defect or a closer missed finish.

The zero-error and zero-missed-closer counts apply to this sample. Neither
the sample nor the larger bounded comparison proves optimal discard play.

## Performance

Hardware: Intel Core i7-9700 at 3GHz, eight logical CPUs, Node 24.14.0.
The paired 77-position run measured median 1310ms / p95 3528ms before,
and median 1350ms / p95 3917ms after. Automated tests and browser processes
ran concurrently, so these are shared-workload observations, not isolated
latency guarantees. More complete coverage costs time; this is not a
general speedup claim. Search remains in the offline UI worker.

A separate [idle paired measurement](phase3-idle-performance.json) ran
six varied positions three times each, alternating engine order, without
concurrent test/audit jobs. Medians per position:

| Position | Before ms | After ms | Scored targets before → after |
|---|---:|---:|---:|
| Opening seed73001 |728 |736 |64 →64 |
| Opening seed73149 |1289 |2835 |64 →170 (complete) |
| Open ready regression B |42 |43 |32 →32 (complete) |
| Mixed-chows replay |1344 |3233 |64 →186 (complete) |
| Seven Pairs |1342 |1404 |64 →64 |
| Knitted Straight |2785 |2588 |64 →64 |

This deliberately selected set explains the latency trade-off; it is not a
representative gameplay distribution. The exact ready-hand path remains
authoritative and can display advice before speculative worker analysis.

Fresh browser runs without concurrent test/audit jobs returned advice in
439–3894ms in Chromium; the largest sampled 20ms timer gap was 65ms.
Desktop WebKit's narrow/iPad-sized mixed replay took 6023–7464ms, with
timer gaps up to 450ms. All checks passed layout/overflow assertions, but
WebKit responsiveness needs further profiling. These timer samples are a
main-thread diagnostic, not a touch/input-latency guarantee. The earlier
loaded runs are retained as [Chromium](phase3-loaded-browser.json) and
[WebKit](phase3-webkit-loaded-browser.json) evidence; neither should be
mistaken for physical iPad results. Worker transfer, presentation work and
runtime costs need measurement before claiming a specific cause or
increasing budgets further.

## Explanations and screenshots

All tabs use the same state/discard analysis. Advice presents the move,
supported scoring ideas and a next decision; Hand plan shows actual retained
blocks, missing copies and claim constraints; Scoring gives worked totals
and expandable details; Safety explains public-evidence risk. Ready wins
and qualifying waits retain priority over speculative planning.

Mixed-chows screenshots: [Advice](phase3-mixed-chows-replay-Advice.png),
[Hand plan](phase3-mixed-chows-replay-Hand-plan.png),
[Scoring](phase3-mixed-chows-replay-Scoring.png),
[Safety](phase3-mixed-chows-replay-Safety.png).
Other structures use `phase3-{seven-pairs,thirteen-orphans,honors-knitted,knitted-straight}-{Advice,Hand-plan,Scoring,Safety}.png`.
[Chromium evidence](phase3-browser.json) records all five structures plus
390px narrow and1024px iPad-sized checks. External requests were blocked.
Advice fits its viewport in every checked layout; every tab has zero
horizontal overflow. Hand-plan detail can require vertical scrolling.
WebKit checks are recorded separately in [browser evidence](phase3-webkit-browser.json).

Examples from the actual shared analysis:

| Structure | Discard | Scoring idea | Incoming tiles including winner |
|---|---|---|---:|
| Standard mixed chows |Red Dragon |Mixed Shifted Chows; Mixed Straight + Mixed Double Chow |5 |
| Seven Pairs |Red Dragon |Seven Pairs; exact ready-hand view shows White Dragon at 24/28 points |1 |
| Thirteen Orphans |5 Characters |Thirteen Orphans; knitted honours are a more distant alternative |2 |
| Honours and Knitted Tiles |6 Bamboo |Lesser Honors; Lesser Honors + Knitted Straight |5 |
| Knitted Straight |6 Characters |Knitted Straight + All Chows |2 |

These are dynamic outcomes, not production cases or fixed expected choices.
The Phase 3 gains here are coverage and truthful method attribution; the
77-position sample does not demonstrate different top-discard choices or
improved gameplay win rates versus the latest completed implementation.

## Reproduce

From the repository root:

```powershell
npm run coach:audit --workspace=@mahjong-mcr/validation
npm run coach:audit:release --workspace=@mahjong-mcr/validation -- --games=6 --comparison-budget=160
npm run coach:scoring-audit --workspace=@mahjong-mcr/validation
python validation/compare.py --cases-dir validation/coach-scoring-audit.latest.local/cases
npm test
npm run typecheck
npm run build
```

The release audit uses separate fixed development and evaluation seeds;
`--games=12` expands held-out play automatically. Both CLIs accept a frozen
engine via `--baseline=path` and retained output via `--output=path`; paths
resolve from the validation workspace. See [validation instructions](../../validation/README.md#hand-coach-phase-3-offline-audit)
for browser checks and baseline creation. Generated fixtures stay outside
the production bundle. All recommendation work remains offline.

## Remaining limits

Searches beyond five incoming tiles, new future-kong planning and expensive
partially scored families still leave unknown plans. Higher-budget results
are diagnostic rather than optimal-play proof. No win probability or
gameplay-strength claim is made. All 81 positive paths do not exhaust fan
interactions; the 17 existing independent discrepancies still need separate
rulebook-based investigation. Desktop WebKit's 6–7.5-second response and
450ms sampled timer gap remain a measured performance gap. Physical iPad
Safari latency and touch checks remain required; desktop WebKit and viewport
emulation are not device tests.
The scenario-work estimate is a scheduling heuristic, not a time deadline.
These gaps are recorded under decisions.md #65/Open follow-up work and
OPEN-WORK.md; Phase 4 stays paused pending review.

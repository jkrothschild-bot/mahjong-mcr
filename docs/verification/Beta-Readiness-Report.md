# Hand Coach beta readiness — 2026-12-28

The automated release checks support a **controlled beta**, with physical
iPad acceptance still required before claiming device sign-off. No material
scoring defect remains known from this review. This is not an exhaustive
proof of all fan combinations or mathematically optimal play. Nothing has
been deployed, published or committed at the time of this readiness audit;
prior unrelated work is retained. The owner subsequently authorized
publication to main/Pages on2026-12-28; see the
[publication record](Beta-Publication-Report.md). Physical iPad acceptance
may be completed during beta testing, as explicitly approved by the owner.

## Scoring findings and authority

The owner explicitly authorized the [2014 CEJ rulebook](https://ooyamaneko.net/download/mahjong/mcr/MCR_20141120_CEJ.pdf)
for this review. Chinese definitions and rendered worked examples resolve the
2006 ambiguities. [Decision67](../rules/decisions.md) records the reasoning;
code citations and the exclusion guard remain in place. Printed pages are
twelve less than PDF pages.

| Finding | Resolution and rule evidence |
|---|---|
| Discard-completed concealed pung, decision11 | Count the completed pung as exposed for concealed-pung fans, while testing Concealed Hand separately. Four Concealed Pungs' discard example completes the pair (2014 pp76–77); Three Concealed Pungs' discard example completes the fourth pung and combines Concealed Hand (p91). Legal alternate chow/pair allocations retain the highest permitted score. |
| Last discard receiving fan46, decision13 | Fan45 covers the last discard. Fan46 is only a kong replacement draw; a subsequent flower replacement does not qualify (2014 pp99–100). Prospective and post-win event derivation agree. |
| Nine Gates extra No Honors | Remove the necessarily implied fan under Non-Repeat; retain the explicitly permitted Fully Concealed Hand. The p71 definition also excludes terminal-pung points, a justified difference from the independent calculator. |
| Four Kongs + All Pungs; Two Concealed Kongs + Two Concealed Pungs | Remove the necessarily implied lower fans under Non-Repeat. Three Kongs/All Pungs and Two Concealed Kongs/Three Concealed Pungs remain possible combinations. |
| Big Three Winds suppressing a fourth terminal pung | Suppress only the three implied wind units. An unrelated terminal pung still earns its point: fan38's three-wind definition (2014 pp94–95), fan73's per-set award (2006 App.1 p41), and Non-Repeat. A fresh scoring seed exposed this46→47-point defect; a failing fixture preceded the fix. |
| All Terminals/Double Pung difference | Keep our points: the2014 p74 example explicitly adds Double Pung twice. |
| Concealed special structures on self-draw | Retain Fully Concealed Hand, including Greater/Lesser Honors and Knitted Tiles, explicitly permitted by their Chinese/English table definitions. Do not adopt the independent calculator's plain Self-Drawn substitution. |

All23 previously false eight-point qualifications now score below eight.
They are permanent fixtures, including an actual legal-move rejection at
the boundary. FixtureF now scores **7 on discard,10 on self-draw,15 when
robbing a kong**, replacing9/10/17. The restrictions on an individual pung
do not remove the separate Concealed Hand award. The flower chain, ordinary
last discard, self-drawn fourth pung and discard-completed pair have
positive/negative regression coverage.

All17 prior unexplained cases were reviewed individually:

- Fifteen are equal-point legal winning-tile allocations; two also needed
  the erroneous fan46 award removed before their totals agreed.
- Nine Gates and All Terminals retain the specific cited calculator
  differences above.
- [Resolution matrix](beta-scoring-resolution.json) records every old
  case and all23 threshold corrections. [Original inputs](beta-initial-scoring-findings.json)
  remain available for review.

The classifier now requires the complete point delta and every residual fan
difference to be explained. Equal totals alone are insufficient. It verifies
actual alternative decompositions or legal winning-tile allocations, and
physically checks the All Terminals Double Pung units. Six negative/positive
classifier tests protect against hiding new failures in broad ambiguity
families. The old concealment and last-discard ambiguity allowlists are gone.

| Independent comparison | Scenarios | Cited calculator differences | Verified equal-point ties | Ambiguous / our bug / unexplained |
|---|---:|---:|---:|---:|
| Original1200-hand baseline | 1200 | 152 | 15 | 0 / 0 / 0 |
| Fresh1200-hand seed20261228 | 1200 | 136 | 15 | 0 / 0 / 0 |
| Baseline feasible method variants | 3835 | 469 | 45 | 0 / 0 / 0 |
| Fresh feasible method variants | 3842 | 428 | 45 | 0 / 0 / 0 |

These rows overlap; they are not four independent collections of hands.
Each1200-hand scoring run executes4800 original/discard/self-draw/robbed-kong
contexts and exercises all80 basic-point fans. The27 flower settlement checks
cover fan81 separately and ensure flowers do not repair a sub-eight basic
score. Independent comparison omits physically impossible robbed-kong
variants where the winner already holds another copy (965 baseline,958
fresh); all context calls still execute for scorer path coverage. Last-copy
visibility is retained when the winning method changes.

Some eight-point disagreements correctly remain: the fresh method comparison
contains five scenarios from three hands where our official six-point mixed
kong value qualifies and PyMahjongGB's five-point convention does not. These
are cited differences under decision62, not unresolved threshold defects.
The prior23 false qualifications are all corrected.

Evidence: [baseline cross-check](beta-scoring-baseline-crosscheck.json),
[fresh cross-check](beta-fresh-scoring-crosscheck.json),
[baseline method comparison](beta-baseline-method-crosscheck.json),
[fresh method comparison](beta-fresh-method-crosscheck.json),
[baseline81-path audit](beta-baseline-81-fan-audit.json),
[fresh81-path audit](beta-fresh-81-fan-audit.json).

## Fresh recommendation evaluation

[Final150-position audit](beta-fresh-audit.json) uses development seed28120001
and evaluation seed29120001, disjoint from the Phase1–4 corpus. It includes
129 actual seeded-play snapshots (43 each early/middle/late) plus21 generated
nearby/ready/special-structure and near-threshold positions. Sixty-five have
exposed sets; ten additional checks exhaust a useful tile type. Every
position conserves all144 unique physical tile identities.

| Measure | Result |
|---|---:|
| Unsupported or inconsistent scoring evidence | 0 |
| Missed closer qualifying finishes against deeper search | 0 |
| Changed recommended discards | 7/150 |
| Of those, equal-quality ties | 4 |
| Material same-distance trade-offs | 3 |
| Normal partial searches | 122/150 |
| Complete comparisons | 38, including7 ready positions with no pre-tenpai worker search |
| Positions with additional viable plan identities at equal/closer distance | 27 |
| Sample median /95th percentile normal analysis | 856 /1754ms |

Alternative-plan comparisons use the **same proposed discard**, even when
the deeper search prefers another discard. The27 count measures additional
plan identities within the normal leader's distance, not every possible
finish or variant of an already-known plan. These are incomplete-search
coverage limits, not unsupported recommendations. Scoring exposes all
currently verified plans through its expandable list.

The three [reconstructed material comparisons](beta-recommendation-tradeoffs.json)
remain partial and have the same nearest qualifying distances4,5,4. At the
deeper budget, the leading choices have respectively44 versus43 robust
copies, equal22 copies with different plan breadth, and31 versus30 robust
copies. All three normal results already mark the choice as close and state
that unscored finishes remain unknown. Increasing the interactive budget to
chase these small differences was not justified by responsiveness needs.

This is fresh generated-position evaluation, not a blind win-rate trial.
The fresh scoring review found the wind suppression bug, which was promoted
to a regression before correction. During validation, a Seven Pairs
constructor was found to select an ambiguous quadruple-chow hand whose best
parse was standard. It now generates distinct pair hands. The three affected
positions and all seven changed-discard rows reran their full checks;
[initial evidence](beta-fresh-initial-audit.json) and
[ten rechecks](beta-fresh-rechecks.json) are retained, with provenance in the
final report. No production branch recognizes those cases or seeds.

Checks include physical conservation, scorer reconstruction of normal and
deeper examples, scoring-method support, input immutability, hidden-tile
permutations, physical-copy rotations, concealed input order, wind/exposure
contrasts and exhausted tiles. The supplementary [ready audit](beta-fresh-ready-audit.json)
checks150 positions,11 with waits, and80 ordinary/conditional completion
scenarios across **all five winning structures**, with zero errors.

The sample timings above include concurrent suite/browser activity. Use the
separate paired idle measurements below to assess runtime changes.

## Presentation and browser validation

Advice remains the concise discard/reason/strongest-plans view. Hand plan
shows retained groups, needed copies and reconsideration. Scoring provides
verified worked finishes and both winning methods' breakdowns. Safety uses
public tile information for the same proposed discard. Their shared
analysis and Phase1–4 scoring/search improvements are retained, with the
intentional rule corrections listed above.

One additional state-update defect was corrected: after a discard, Advice
could fall back to proposing another discard during the waiting turn. It
now asks the player to wait for their next draw; exact current wins/offered
winning tiles still take priority. Both Practice and Full MCR have new
regressions. [Live hand-change evidence](beta-hand-change-browser.json)
checks14→13 held copies, removal of the old strategic result and the new
wait message. Existing tests also reject late results/errors from replaced
workers.

[Chromium](beta-browser.json) covers all five structures, desktop1440×900,
narrow390×844 and iPad-sized1024×768. [WebKit](beta-webkit-browser.json)
covers narrow and iPad-sized mixed positions with a Safety tab switch while
analysis runs. Every tab has zero horizontal overflow; Advice fits its
panel. Detailed Hand plan content intentionally scrolls. Thirteen
additional scoring plans in the mixed example were expanded and a worked
finish opened, beyond the first two recommended plans. Tile artwork and
board layout were retained.

Screenshots:
[Advice](beta-mixed-chows-replay-Advice.png),
[Hand plan](beta-mixed-chows-replay-Hand-plan.png),
[Scoring](beta-mixed-chows-replay-Scoring.png),
[Safety](beta-mixed-chows-replay-Safety.png),
[additional plans](beta-mixed-chows-replay-Scoring-expanded.png),
[narrow Scoring](beta-narrow-mixed-Scoring.png).
The actual mixed example still shows13/15 for its Mixed Straight finish;
Seven Pairs shows its ordinary24/28-point White Dragon wait. Nothing is
selected by a demonstration-hand signature.

## Performance and remaining limits

On the Intel Core i7-9700 / Node24.14.0, the
[paired warm-cache benchmark](beta-performance.json) covers eight diverse
positions and24 samples per version, alternating engine order after warm-up.
The frozen Phase4 source measured **869ms median /1928ms p95**; the corrected
engine measured **887ms /1934ms** (+2.0% median, +0.3% p95 in this run).
The Phase4 search budgets and work-sharing improvements remain; this task
does not spend additional interactive work to chase diagnostic alternatives.

Separate mixed-hand browser measurements, outside the full suite activity:

| Browser / layouts | Advice response | Largest sampled20ms timer gap |
|---|---:|---:|
| Chromium desktop/narrow/iPad-sized | 1834–1848ms | 61ms |
| WebKit narrow/iPad-sized | 2869–4560ms | 457ms |
| Prior Phase4 WebKit narrow/iPad-sized | 2921–4592ms | 462ms |

See [Chromium measurements](beta-idle-browser.json) and
[WebKit measurements](beta-idle-webkit-browser.json). These are desktop
browser samples, not physical iPad guarantees. The earlier concurrent
pending-tab run reached a631ms gap and839ms Safety-switch response in the
iPad-sized WebKit page; this remaining responsiveness limit is not hidden
by the faster worker numbers.

[Fresh WebKit profiling](beta-webkit-profile.json) again isolates board
presentation: the normal timer gap was513ms; a CSS layout/paint containment
control still measured518ms, while hiding the board reduced it to59ms.
React's largest recorded update was40ms. These are one-sample controls in
a fixed order, not a causal performance benchmark. Containment did not
remove the pause; neither diagnostic CSS change is shipped. This supports
retaining §A15 for device paint/input work rather than risking tile layout
or artwork changes in release preparation.

[Network-disconnected worker checks](beta-offline-worker.json) pass in
Chromium and WebKit. After loading the actual worker assets, all network is
disabled and a different hand is sent to the worker using a copy-conserving
hand/wall swap. Both return a held discard and14 qualifying plans, score160
targets and issue **zero requests during calculation** (615/797ms). This
verifies offline calculation after loading, not cold offline installation or
an app-shell caching feature.

Physical iPad testing is **not performed**.

| Remaining item | Severity / release treatment |
|---|---|
| Physical iPad touch/paint/input acceptance; WebKit presentation pause | Medium; owner checklist required before iPad sign-off. Automated desktop beta evidence is complete. |
| Bounded search leaves additional equal-distance plans and occasional discard trade-offs | Low for a trainer with explicit partial/close-call text; documented, not an optimal-play guarantee. |
| Every possible fan overlap/exclusion is not formally proved | Ongoing validation limit; no unexplained material discrepancy remains in the audited samples. |
| Future kong forecasting, win-rate optimisation, broader bot policy | Deferred enhancements; not beta blockers. |

The five-incoming-tile horizon and bounded scoring leave unknown alternatives.
Deeper comparisons are themselves partial in112 positions. All81 positive
fan paths do not prove every exclusion/overlap. The legacy generator artifact
noted under decision34 remains a reproducibility follow-up, not a current
unexplained comparison. Future kong forecasting, win-rate optimisation and
broader bot-policy changes remain deferred.

## Release checks

- Full `npm test`:731 engine tests passed,631 UI tests passed,21 E2E checks
  passed across Chromium desktop and WebKit iPad viewports. One pre-existing
  engine skip remains (opt-in self-play ranking comparison); no test
  protection was removed. The final command exited0 without manual cleanup.
- Six Python classifier tests passed. Both original/fresh scoring audits
  and all feasible method comparisons have zero unclassified/our-bug cases.
- Typecheck and production build passed. The exclusion citation guard and
  all previous regression fixtures remain active. Presentation assertions
  that encoded the provisional scores were updated with rule citations.
- Windows E2E teardown now exits normally. A single-Node shell launcher
  still hung; using Playwright global setup to build/own/close Vite through
  its API resolved the taskkill dependency. All assertions and the build
  requirement remain; no manual cleanup was needed in the final full run.
- An earlier concurrent suite run had a transient administrator-button
  lookup timeout; the isolated36-test App run and final full suite passed.
  No unrelated authentication code was changed to mask it.

## Physical iPad acceptance checklist — owner action

Record device, iPadOS/Safari version and orientation. These checks remain open:

1. Open a loaded Full MCR game in Safari in portrait and landscape; confirm
   hand tiles, discards and the Coach Close/tab buttons remain reachable.
2. Request advice on an early mixed hand. Tap Safety/Hand plan while it
   calculates; note any frozen input or pause that feels disruptive.
3. Read Advice without scrolling. Expand another scoring plan and its worked
   finish; scroll the detail panel without moving the board unexpectedly.
4. Close Coach, discard, reopen it, and continue to the next human draw.
   Confirm there is no stale recommendation and the new hand gets new advice.
5. Check a ready hand's discard versus self-draw points, then a Practice
   hand. Confirm the eight-point requirement is only enforced in Full MCR.
6. After assets have loaded, test local calculation without external network
   access. Check touch targets and tile legibility at the preferred text/tile
   setting. Record unacceptable pauses, clipping or mis-taps before iPad
   beta sign-off.

## Reproduce

Run from the repository root; generated case directories resolve from the
validation workspace:

```powershell
npm run coach:audit:release --workspace=@mahjong-mcr/validation -- --fresh --games=40 --output=../docs/verification/beta-fresh-audit.json
npm run coach:ready-audit --workspace=@mahjong-mcr/validation -- --output=../docs/verification/beta-fresh-ready-audit.json
npm run coach:scoring-audit --workspace=@mahjong-mcr/validation -- --seed=20261228 --output=beta-fresh-scoring.local
python validation/compare.py --cases-dir validation/beta-fresh-scoring.local/cases
python validation/compare.py --cases-dir validation/beta-fresh-scoring.local/method-cases
python -m unittest discover -s validation -p 'test_*.py'
npm test
npm run typecheck
npm run build
```

For the original scoring sample, omit `--seed` and write to a separate local
directory. Use `--case=<key>` for a focused recommendation recheck.
From `packages/ui`, with Vite running on5174, run
`node scripts/verify-coach-engine.mjs` with the environment options documented
in validation/README.md. Recommendations use the offline TypeScript engine;
the external calculator is a local validation dependency only.

Additional reproducible probes, with Vite on5174 and current built assets:
`node scripts/verify-coach-offline.mjs` and
`node scripts/profile-coach-webkit.mjs` from `packages/ui`. The paired engine
benchmark runs with `npx tsx src/coach-beta-benchmark.ts --baseline=<frozen-engine.mjs>`
from `validation`; the frozen source bundle was created locally before this
task's scoring changes and is not a shipped asset.

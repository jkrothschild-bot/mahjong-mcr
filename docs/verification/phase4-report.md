# Hand Coach Phase 4 — final engineering update

The owner authorized Phase4 following the Phase3 report. This pass targets measured
scoring/search overhead, bounded close-decision coverage and release
verification. Existing scoring rules, Practice/Full MCR separation, tile
identities, offline operation and the four focused views remain intact.
Changes are uncommitted and prior unrelated work is preserved.

## Implementation

- CPU profiling identified repeated structural wait scans as a major cost.
  Edge, Closed and Single Wait now share one classification per scoring
  candidate. A second completing type ends the uniqueness scan immediately.
  The existing rule and individual detector APIs are preserved; fan sequence
  and decomposition tie order are unchanged. There is no cross-hand cache.
- Complete searches skip an unused preliminary planning pass. Partial
  refinement computes only its required distance/copy evidence. Plan fan
  identities are reused within a call without retaining mutable hand data.
- Close comparisons retain the first40 targets and24 focused refinements,
  then add balanced evidence within an estimated2048 final-tile/method-work
  allowance and160-target partial cap. Affordable complete families still
  finish. The extra work is conditional and deterministic, uses no fixture
  identifiers and is supported by measured scoring savings.
- New regressions protect shared wait classification, mutable-context
  isolation, the scenario-work bound, diagnostic evidence retention and the
  saved availability comparison. Larger-budget diagnostics retain the normal
  evidence. Defaults are256 targets for the quick comparison and384 for
  release comparisons.
- The held-out audit exposed an early-stopping defect: a clear leader among
  scored five-tile plans could suppress refinement while closer structures
  remained unchecked. Two failing regressions were recorded before fixing
  the general trigger. Refinement now prioritizes those unknown closer
  structures, even with a clear scored leader. Advice explicitly warns when
  a closer structure still remains unverified.
- The development-only trial can record React render timings with
  `&profile=1`. The browser runner can test switching to Safety while the
  worker is pending (`COACH_CHECK_PENDING=1`). Neither instrumentation nor
  test fixtures enter the production bundle.

## Scoring preservation

The frozen Phase3 engine is `.phase4-baseline.local/engine.mjs`, SHA256
`b066ffb101b05bf2c7220bc443e90e453d7716a44ec82d556b979ff29045e4c8`.
No fan definition, exclusion, winning method, threshold or settlement rule
changed. The optimization uses the existing wait fan rule: rulebook §3.8.1
and Appendix1 fans77–79 prohibit these fans on a multi-type wait; a second
completing type therefore establishes the same negative result as a full
scan. Existing cited fixtures and instance-zero protections remain.

[Generated scoring evidence](phase4-scoring-coverage.json):1200 hands,
4800 scoring scenarios and27 separate flower-settlement checks; all81 fans
exercised; zero baseline differences, uncovered fans or settlement failures.
An additional [held-out seed](phase4-heldout-scoring.json) repeats1200 hands
and4800 scenarios with the same result:9600 scenario comparisons across
two seeded runs, all81 paths in both, with54 flower-settlement checks total.

[Independent comparison](phase4-independent-scoring.json): unchanged from
Phase3 —136 known other-engine differences,179 ambiguity cases, zero
classified `our_bug`,17 unclassified cases. That command intentionally
returns nonzero for the unresolved cases. Baseline equality is preservation
evidence, not proof of every81-fan interaction. The existing
[source/test/planning table](engine-wide-scoring-coverage.md) remains valid.

## Profiling and limitations

The [idle paired measurement](phase4-idle-performance.json) uses six varied
positions, three repetitions each and alternating engine order, without
concurrent automated jobs. Medians on the same i7-9700 / Node24.14.0:

| Position | Phase3 ms | Phase4 ms | Targets before → after |
|---|---:|---:|---:|
| Opening seed73001 |739 |756 |64 →160 |
| Opening seed73149 |2840 |1100 |170 →170 (complete) |
| Open ready regression B |43 |27 |32 →32 (complete) |
| Mixed-chows replay |3256 |1148 |186 →186 (complete) |
| Seven Pairs |1429 |1391 |64 →160 |
| Knitted Straight |2636 |1683 |64 →102 |

This selected sample explains the trade-off; it is not a representative
gameplay distribution. One opening costs17ms more while evaluating2.5×
as many targets. The mixed replay scores the same complete family in about
65% less time. The live UI prioritizes exact ready-hand advice and avoids
starting the speculative worker when a qualifying wait is already available.

WebKit profiling distinguishes the remaining presentation delay from
recommendation calculation: React's result render measured about4ms, while
the subsequent timer gap was approximately480ms. A diagnostic run hiding
the board removed that post-result gap; forcing a compositing layer did
not. See [visible-board profile](phase4-browser-profile.json),
[hidden-board control](phase4-browser-profile-hidden-board.json) and
[compositing control](phase4-browser-profile-composited-board.json).
These development-only controls were not applied to production styling.
They implicate board painting/presentation rather than the coach's React
calculation, without proving a platform-specific rendering cause.

Physical iPad Safari paint/input latency remains unverified. The five-tile
horizon and partial scoring still leave unknown routes; scenario work is
an estimate, not a wall-clock deadline. Higher-budget disagreements remain
diagnostic, not proof of optimal play. Future-kong construction, gameplay
win-rate calibration and the17 existing scoring discrepancies remain
separate work. No win-probability or optimal-play claim is made.

## Validation

The [final95-position audit](phase4-final-audit.json) passed with zero
evidence errors and zero missed closer qualifying finishes. It reconstructed
8508 selected completed examples and rescored69142 winning-method/final-tile
scenarios, plus34 wind/exposed-group contrasts and hidden/input-order/copy
invariance checks. The [quick11-position audit](phase4-quick-audit.json)
also passed both evidence and closer-finish gates.

| Paired release measure | Phase3 baseline | Phase4 |
|---|---:|---:|
| Positions |95 |95 |
| Scored targets across positions |5602 |10855 |
| Partial results |71 |71 |
| Median analysis ms |1199 |976 |
| p95 analysis ms |3658 |2201 |

The final run evaluates substantially more targets inside partial families
while retaining24 complete results. Seven proposed discard types change
from the frozen baseline; this is not a claim that all seven are better
plays. The known availability comparison and two missed four-tile finishes
have direct evidence/regressions. Two same-distance differences remain
against384 targets (no equivalent-metric ties). Maximum measured normal
scenario-work estimate was2048. These are desktop shared-workload timings;
idle measurements below isolate selected comparisons.

| Check | Result |
|---|---|
| Full engine suite |698 passed; one existing skip |
| Full UI suite |629 passed |
| End-to-end suite |21 passed; desktop and iPad landscape/portrait |
| Typecheck and build |Passed across workspaces |
| Generated scoring comparison |9600 unchanged scenarios across two seeds; all81 fans exercised in each |
| Pending Safety interaction |Passed on narrow and iPad-sized WebKit layouts |

The full root `npm test` passed. The known Windows preview teardown stall
(OPEN-WORK.md D8) recurred only after all21 tests passed; stopping that
run's identified preview child allowed the runner to exit successfully.
No assertion or regression protection was removed. The pending-interaction
runner initially needed its status selector scoped to the coach because the
drag library also exposes a status region; the corrected check passed.
One unrelated administrator-preview test timed out in a loaded full run.
Its complete36-test file and the subsequent complete629-test UI rerun both
passed without modifying the test or its protections.

The prior material difference (`development-play-925839-late`) now proposes
9 Bamboo in both the normal and384-target analyses, with verified four-tile
finishes. This is covered by a permanent general-engine regression; the
production scheduler does not inspect the seed or hand signature.

The final384-target diagnostics expose two other bounded comparisons:
seed73482 converges to equal distance, robust/qualifying copies and scarcity
for Green Dragon/North Wind, with a difference in supported-plan breadth;
seed73556 discovers additional robust copies after3 Characters (95 versus91
after Green/White Dragon). Both normal panels report close alternatives.
See [reconstructed metrics](phase4-final-material-differences.json) and the saved
public positions under `phase4-final-audit-positions/`. Neither case
reveals invalid scoring or a closer missed finish. These remain coverage
limits rather than fixture-specific tuning targets.

## Reproduce

From the repository root:

```powershell
npm run coach:audit --workspace=@mahjong-mcr/validation
npm run coach:audit:release --workspace=@mahjong-mcr/validation -- --games=12 --comparison-budget=384
npm run coach:scoring-audit --workspace=@mahjong-mcr/validation
python validation/compare.py --cases-dir validation/coach-scoring-audit.latest.local/cases
npm test
npm run typecheck
npm run build
```

Both audit CLIs accept a frozen engine using `--baseline=path`; paths resolve
from the validation workspace. Browser reproduction: start Vite on port5174;
from `packages/ui`, set `COACH_EVIDENCE_PREFIX=phase4` and run
`node scripts/verify-coach-engine.mjs`. Set `COACH_BROWSER=webkit` and
`COACH_CASES=ipad-mixed,narrow-mixed` for WebKit. External requests are blocked.
Pending-interaction runs should use their own evidence prefix because
their response times include the deliberate tab interaction.

Recommendation audits now return nonzero for evidence errors **or** a missed
closer qualifying finish in their larger comparison. The [first95-position
run](phase4-release-audit.json) is retained as discovery evidence: its two
missed closer routes led to the trigger fix above. Final results use
`phase4-final-audit.json`; the earlier run must not be read as the final
quality result. Bounded differences at the same qualifying distance remain
reported for inspection and are not automatically classified as invalid play.
The two discovered evaluation cases were promoted to regression protection;
the final95-position run retests that same corpus after the general fix.
It is not an additional blind evaluation or a gameplay win-rate trial.

## Browser verification and screenshots

[Chromium results](phase4-browser.json) cover all five structures plus390px
narrow and1024px iPad-sized layouts. [WebKit results](phase4-webkit-browser.json)
cover the narrow and iPad-sized mixed replay. All four tabs passed, external
requests were blocked, Advice fit without vertical scrolling and every tab
had zero horizontal overflow. Detailed Hand plan content still scrolls.

Fresh idle response ranges: Chromium418–2308ms (maximum sampled20ms timer
gap48.5ms); WebKit2921–4592ms (maximum gap462ms). The seven-pairs exact-ready
case completed before any timer samples; its zero gap means no sample,
not zero input latency. These are desktop measurements, not physical iPad
guarantees. WebKit is faster than Phase3's6023–7464ms mixed replay but its
board-presentation pause remains open under OPEN-WORK.md A15.

Mixed replay: [Advice](phase4-mixed-chows-replay-Advice.png),
[Hand plan](phase4-mixed-chows-replay-Hand-plan.png),
[Scoring](phase4-mixed-chows-replay-Scoring.png),
[Safety](phase4-mixed-chows-replay-Safety.png).
Other structures use `phase4-{seven-pairs,thirteen-orphans,honors-knitted,knitted-straight}-{Advice,Hand-plan,Scoring,Safety}.png`.

Recommendations, scores and explanations in these captures are generated
by the actual App/worker/engine. The supplied replay still shows13/15 for
the Mixed Straight example. Unrelated Seven Pairs advice prioritizes its
exact White Dragon wait, Orphans retains its terminal/honour plan, and
Knitted Straight identifies its actual retained pattern. None is a
production hand-signature case.

The work tree remains intentionally dirty with prior user changes and this
implementation. No commit, reset, stash or unrelated cleanup was performed.
Generated scratch bundles/profiles are ignored under `.phase4-baseline.local`;
the retained report, audit data and screenshots are review artifacts.

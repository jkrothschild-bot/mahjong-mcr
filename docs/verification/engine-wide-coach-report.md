# Engine-wide Hand Coach implementation and audit

2026-12-27. Existing unrelated and previous Phase1/2/2.1 work is preserved. Changes remain uncommitted.

## Implemented

- **Scoring:** physical set masks now resolve combinations within each decomposition, maximizing the legal counted result under the rulebook's Account-Once and Non-Identical principles. The supplied Mixed Straight finish scores13 on a discard and15 on self-draw, replacing14/16. Independent chow pairs can still earn separate bonuses, and independent repeated Short Straights are counted. Three overbroad fan-name exclusions were replaced by set-scoped handling. Primary-source citations and permanent regressions are in `scoring/set-usage.ts`, its tests, and decisions.md #64.
- **Planning:** target hands are deduplicated across shapes for scoring, then scheduled across discards, structures and distinct structural profiles. Production keeps a40-target first pass, fully evaluates families with at most64 unique targets, and permits24 shared refinement targets for unresolved decisions. Ranking uses distance including the winner, distinct useful-copy availability, both-method support, complete-set scarcity and distinct scoring plans. Raw example counts no longer rank discards. Partial coverage remains explicit.
- **Evidence:** actual fan combinations define shared scored plans. Each retains concrete tiles and multiplicities, winning parse, existing calls, method, final tile and scorer totals. Small compatible fans receive consideration together. Known public Last Tile evidence is included, with separate cache contexts when the proposed discard makes the third copy public.
- **Presentation:** Advice immediately names the strongest one or two supported scoring ideas and helpful next draws; Hand plan explains actual blocks/pair/claim conditions; Scoring gives worked method-specific examples. All use the engine's shared ordered plans. Legal Hu and qualifying ready-hand advice retain priority; Practice remains separate. No external AI or recommendation service is used.
- **Reusable audit:** generated legal-play positions, targeted rare structures, independent example reconstruction, hidden/input-order/physical-copy invariance, exhaustion contrasts and normal-versus-larger/full diagnostic comparison. Reproducible disagreements save the seed, public position and command. Test/diagnostic generators stay outside the production bundle.

## Results

| Check | Observed result |
|---|---|
| Independent broad scoring comparison |1200 hands;80 non-flower fans awarded; zero new mismatches versus the frozen baseline |
| Existing discrepancies |136 known other-engine differences,179 ambiguity cases,17 unchanged unclassified cases; zero classified `our_bug` |
| Affected set-usage combinations |72 suit/call/method variations; zero point or fan-multiset differences against MahjongGB |
| Fast recommendation audit |11 positions; zero evidence errors; zero missed closer qualifying finishes in tested comparisons |
| Larger seeded audit |68 positions;2800 selected completed examples and21634 method/final-tile scenarios reconstructed; zero evidence errors |
| Coverage uncertainty |53/68 normal results partial;4 recommendation differences at the larger bound,3 of them equivalent metric ties |
| Full unit suite |690 engine tests and627 UI tests passed; one existing engine skip |
| Typecheck/build |Passed across workspaces; production build excludes the development fixture page |
| Browser verification |Six desktop/narrow cases passed with external requests blocked; all five structures demonstrated and no horizontal clipping |

The [81-fan table](engine-wide-scoring-coverage.md) lists implementation paths, positive/source-test references, exclusion coverage and planning roles. It distinguishes detector fans, Chicken Hand's fallback, public events, method-dependent support and separately settled flowers. Source-test references are evidence of coverage, not a proof of every interaction. See [broad scoring before](engine-wide-scoring-before.json), [after](engine-wide-scoring-after.json), and [targeted cross-check](engine-wide-set-usage-crosscheck.json).

All21 end-to-end tests passed across desktop and iPad landscape/portrait projects.
The known Windows preview teardown stall (OPEN-WORK.md D8) recurred after
every check reported passing; stopping only that run's preview child allowed
the runner to finish successfully. No test assertion was skipped or weakened.

## Before and after

The old engine was bundled before any changes, including its scorer, and run at40 and160 targets on the same30-position corpus. The brief's baseline is reproduced exactly:26/30 partial at40,25/30 partial at160, and six changed recommended types. This sensitivity does not establish which move is best. [Frozen baseline and hashes](engine-wide-baseline.json).

The mixed replay had186 reachable targets: old40 chose8 Bamboo; all186 chose Red Dragon. The new normal64-target result chooses **Red Dragon** and agrees with the fully evaluated diagnostic. Advice immediately shows **Mixed Shifted Chows** and **Mixed Straight**, with actual retained blocks and useful draws. White Dragon is identified as a close alternative. [Advice screenshot](engine-wide-mixed-chows-replay-Advice.png), [Hand plan](engine-wide-mixed-chows-replay-Hand-plan.png), [Scoring](engine-wide-mixed-chows-replay-Scoring.png).

Examples from unrelated structures, all derived from current engine evidence:

| Structure | Proposed discard | Supported scoring idea | Incoming distance |
|---|---|---|---:|
| Seven Pairs |Red Dragon |Seven Pairs; immediate verified ready-hand advice takes priority in the live panel |1 |
| Thirteen Orphans |5 Characters |Thirteen Orphans; knitted honours as a more distant pivot |2 |
| Honours and Knitted Tiles |6 Bamboo |Lesser Honors; Lesser Honors plus Knitted Straight |5 |
| Knitted Straight |6 Characters |Knitted Straight plus All Chows |2 |

Screenshots use `engine-wide-{seven-pairs,thirteen-orphans,honors-knitted,knitted-straight}-{Advice,Hand-plan,Scoring}.png` in this folder. [Browser measurements and advice text](engine-wide-browser.json).

## Performance and responsiveness

Hardware: Intel Core i7-9700 @3GHz,8 logical CPUs; Node24.14.0. These are measured desktop results under development workload, not an iPad performance promise.

- Frozen old40: median1012ms, p952075ms on the30-position corpus. Old160: median2494ms, p956296ms.
- New quick11-position audit: median1399ms, p953486ms. Larger68-position audit: median1092ms, p952950ms. These corpora differ; the numbers do **not** establish a like-for-like speedup. The new engine supplies richer evidence and may score64 targets.
- Actual browser response times for the five structures ranged467–3304ms. While the worker ran, the maximum observed20ms timer gap was58ms. Advice fit its content viewport without scrolling, including the390px narrow mixed replay; no horizontal overflow occurred. Worker calculations remain off the main UI thread. See the browser JSON for each measurement.

## Investigated remaining disagreement

`development-play-925839-late`: normal chooses8 Dots, higher160 chooses9 Bamboo. Both are four incoming tiles away. At the normal bound, robust distinct-copy support is19 versus18; additional scored targets raise9 Bamboo to27, while8 Dots remains19. Both runs are partial. This is a genuine coverage-dependent availability comparison, not a closer missed finish or invalid score. The normal panel exposes the close alternative and partial-search warning. [Full investigation](engine-wide-material-disagreement.json). The other three changed recommendations have equivalent comparison metrics under the larger result and are reported as ties, not material quality gains.

The audit found zero missed **closer** qualifying routes in this sample; that is a bounded sample result, not a general optimality guarantee. Higher-budget comparison is diagnostic. Future release runs should increase held-out evaluation games and revisit saved differences. No win probability or gameplay-strength claim is made.

## Run it

From the repository root:

```powershell
# Fast scoring regression fixtures
npx vitest run --root packages/engine src/scoring/set-usage.test.ts src/scoring/planning-roles.test.ts
# Fast diverse recommendation audit
npm run coach:audit --workspace=@mahjong-mcr/validation
# Larger seeded release audit (default12 held-out games)
npm run coach:audit:release --workspace=@mahjong-mcr/validation
# Reproduce this report's68-position run
npm run coach:audit:release --workspace=@mahjong-mcr/validation -- --games=3 --comparison-budget=160
# A reproducible individual position
npm run coach:audit:release --workspace=@mahjong-mcr/validation -- --case=seed-73001
# Independent affected-fan cross-check (requires validation/requirements.txt)
npx tsx validation/src/scoring-set-usage-cases.ts
python validation/compare.py --cases-dir validation/set-usage-cases.local
```

Default audit output is the ignored `validation/coach-audit.latest.local/report.json`; use `--output=path` to retain a report elsewhere. Nonzero evidence errors fail the command. Public-position disagreement files sit alongside the report. The30 development seeds and separate evaluation seed sequence are fixed in `testing/coach-audit-corpus.ts`; increasing `--games` automatically exercises new legal-play positions without a new brief.

Browser reproduction: run Vite on port5174, then from `packages/ui` run `node scripts/verify-coach-engine.mjs`. The development-only `coach-trial.html?case=audit:<key>` entry uses real App/worker/engine analysis and contains no recommendations or scores.

## Limits

This is an audited reusable engine improvement, not exhaustive validation of all81-fan interactions or optimal Mahjong play. The five-tile horizon, partial scoring,17 pre-existing independent-scorer discrepancies and unmeasured gameplay win-rate effects remain recorded under decisions.md #64. Flowers remain outside the8-point qualification total. Physical iPad Safari performance/touch checks remain OPEN-WORK.md A4; the new screenshots check Chromium and narrow layouts. Existing broader iPad end-to-end flows remain in the full suite.

The working tree remains intentionally dirty with prior user work plus this implementation. Nothing was committed or reset. Temporary Python packages were removed, and generated scoring/audit scratch data is kept in ignored `.local` directories.

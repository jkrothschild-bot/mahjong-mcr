# Validation harness

## Engine-wide Hand Coach audit

Run from the repository root:

```sh
npm run coach:audit --workspace=@mahjong-mcr/validation
npm run coach:audit:release --workspace=@mahjong-mcr/validation
npm run coach:audit:release --workspace=@mahjong-mcr/validation -- --games=24 --comparison-budget=256
npm run coach:audit:release --workspace=@mahjong-mcr/validation -- --case=seed-73001
```

The quick audit uses eleven diverse positions. Release mode adds the30-position
development corpus, targeted five-shape/open/kong/ready regressions, and separate
fixed-seed legal-play evaluation games sampled early/middle/late. `--games=N`
controls evaluation size. `--output=path` chooses the JSON report location;
the default `validation/coach-audit.latest.local` directory is ignored by Git.
Errors fail the command. Higher-budget recommendation differences and missed
closer routes are recorded separately with public positions and reproduction
commands; partial searches never imply impossibility or optimality.

Every selected example is rebuilt with actual available physical copies and
re-scored by method/final tile, independently of the target-score cache.
The audit checks mutation, hidden-information/input-order/physical-copy
invariance, exhausted tiles and coherent supporting fan combinations.
Scorer rules are separately checked against rulebook fixtures and MahjongGB.
For the affected set-usage combinations:

```sh
npx tsx validation/src/scoring-set-usage-cases.ts
python validation/compare.py --cases-dir validation/set-usage-cases.local
```

See [the engine-wide report](../docs/verification/engine-wide-coach-report.md)
and [81-fan coverage table](../docs/verification/engine-wide-scoring-coverage.md).

Cross-checks this engine's scoring (`packages/engine/src/scoring`) against
**PyMahjongGB**, an independent MCR fan calculator, per
`KICKOFF-validation-harness.md`. This is Stage 1: a seeded hand generator, a
JSON bridge, and a Python comparison script. See that doc for the full
design rationale and `docs/rules/decisions.md` for the recorded results of
the last run.

`packages/` never imports anything from here, and this package never
touches scoring logic — it only calls `scoreHand` and reports what comes
back.

## One-time setup

```sh
npm install                              # from the repo root — installs tsx etc.
pip install -r validation/requirements.txt   # builds PyMahjongGB locally (needs a C/C++ toolchain)
```

## Running the harness

```sh
# 1. Generate hands (TypeScript) — writes validation/cases/<runSeed>.json
npm run generate --workspace=@mahjong-mcr/validation -- <count> <runSeed>
# e.g.
npm run generate --workspace=@mahjong-mcr/validation -- 1200 20260805

# Optional third argument: output directory relative to validation/.
# Use an isolated directory when preserving previous cases.
npm run generate --workspace=@mahjong-mcr/validation -- 1200 20260805 .task-scoring-coach/final

# 2. Compare against PyMahjongGB (Python)
python validation/compare.py
# optionally write a machine-readable report:
python validation/compare.py --json-report validation/.report.json
# For an isolated generation:
python validation/compare.py --cases-dir validation/.task-scoring-coach/final
```

`<count>` defaults to 1000, `<runSeed>` defaults to the current time. Every
individual hand also carries its own derived seed (`runSeed` mixed through
the engine's `mulberry32`/`nextSeed`), printed in `compare.py`'s output, so
any mismatch is reproducible on its own without needing the whole batch.

`compare.py` reads every `*.json` file under `validation/cases/` (not just
the most recent one), so multiple runs accumulate rather than overwrite each
other — remove old files if you want a clean single-run report.

## Reading the report

Each hand is compared at two levels (points and the exact fan multiset) and
every mismatch is classified into one of four buckets — see
`allowlist.py`'s module docstring for the full triage rules:

- **their_bug** — a PyMahjongGB-specific implementation choice or point
  value. The official rulebook gives one melded plus one concealed kong six
  points (§3.8.1 p.17; Appendix 1 p.39); PyMahjongGB names this combination
  but awards five. The comparison retains that difference explicitly.
- **ambiguity** — a `docs/rules/decisions.md` provisional ruling that
  PyMahjongGB happens to implement differently. Never "fixed" to match
  PyMahjongGB without a rulebook citation.
- **our_bug** — a confirmed engine bug. Each one already has a permanent,
  intentionally-failing-by-design test fixture committed (see the file/line
  cited in the report's breakdown) documenting the *actual* (wrong)
  behavior; CLAUDE.md's rule is fixture first, fix in a separate commit.
- **UNCLASSIFIED** — genuinely untriaged; see `docs/rules/decisions.md` for
  the current residual count and what's known about it.

The report also prints a coverage line: how many of the 81 fans were
exercised at least once, and which weren't. A coverage drop should be
treated as a regression — see `KICKOFF-validation-harness.md` 1f.

## Known, permanent gaps

Targeted generators cover fans 20, 34 and 35. Fan 81 (Flower Tiles) is out
of scope by design: every generated case has `flowerCount: 0` (see
`generate.ts`'s header comment). The registry has 81 entries; the seeded
sample exercising 80 does not prove every combination is validated.

## Phase 2 pre-tenpai comparison

From the repository root, run `npx tsx validation/src/pre-tenpai-benchmark.ts`
to print a deterministic 30-position before/after comparison and analysis
times. The corpus includes 25 seeded opening hands, Phase 1 discard fixtures
A–D, and the North-seat knitted regression. The results are bounded
five-tile, 40-scored-target candidate-quality evidence, not gameplay win
rates. See `docs/verification/pre-tenpai-phase2-2026-12-26.md` for the
interpretation and remaining limits.

## Strategy Coach self-play calibration harness (Phase 10)

A second, unrelated harness under `src/selfplay/` — same package, same TS +
`tsx` conventions, but it doesn't touch scoring or PyMahjongGB at all. It
plays full self-play hands with the engine's own production bot policy
(`bots/policy.ts`'s `chooseMove`) and measures how well
`computeRouteToPoints`'s `minimumPointsStatus` predicts whether the hand it's
evaluating actually goes on to finish (a legal win — always >=8 points by
construction of the win-legality gate). See
`KICKOFF-phase10-strategy-coach.md`'s state-of-play notes and
`docs/rules/decisions.md` for the recorded results of the runs this backs.

```sh
# 1. Play hands and record samples (chunked — a single hand costs ~1.8s of
#    real self-play, so a few thousand hands needs sub-10-minute chunks).
#    Appends to selfplay-samples/{samples,outcomes}.jsonl.
npm run selfplay:sample --workspace=@mahjong-mcr/validation -- <count> <seedStart>
# e.g., run in 250-hand chunks:
npm run selfplay:sample --workspace=@mahjong-mcr/validation -- 250 0
npm run selfplay:sample --workspace=@mahjong-mcr/validation -- 250 250
# ...

# 2. Report calibration: BEFORE (today's real minimumPointsStatus) vs AFTER
#    (a hypothetical per-family distance gate on fans 19/22/50/68/76, reusing
#    the REAL areExclusive/isRouteCompatible selection logic so it can never
#    drift from computeRouteToPoints' own rule — only the admission bar
#    changes), bucketed by shanten.
npm run selfplay:report --workspace=@mahjong-mcr/validation -- <sevenPairsShantenMax> <flushTilesNeededMax> <simplesHonorsTilesNeededMax>
# e.g., the thresholds actually shipped (see decisions.md):
npm run selfplay:report --workspace=@mahjong-mcr/validation -- 1 1 1
```

`report.ts` self-checks on every run: recomputing the ungated total via its
own re-implementation of the selection walk must reproduce today's real
`bestCaseTotal`/`minimumPointsStatus` exactly, or it refuses to trust the
gated numbers it prints. Read **honestly**, not just at face value: seat 0 is
always played by the same efficiency-only bot policy as every other seat,
not a coached human optimizing for the 8-point minimum, and the report's own
output shows `P(seat0 eventually wins)` sits nearly flat (~18-20%) across
shanten 1 through 5 — most of the variance in "did this hand finish" is
4-player race/wall-exhaustion noise, not hand quality at the sampled
decision point. This caps how much lift *any* estimate-based signal can
show against this ground truth; the report's own before/after numbers and
`docs/rules/decisions.md`'s entry say so explicitly rather than overselling
a clean win.

## Hand Coach Phase 3 offline audit

Run these from the repository root. The recommendation audit generates legal
early, middle and late positions through seeded play and supplements them
with rare structures, open hands, exhausted copies and threshold fixtures.
It reconstructs every displayed example, checks method-specific plan claims,
compares larger search budgets, and checks hidden tiles, physical copies and
input-order invariance. Targeted/regression positions also receive changed
round-wind and counterfactual exposed-group contrasts (the latter preserves
all144 physical IDs; it is not advice that a claim is currently available).

```powershell
# Fast day-to-day recommendation check
npm run coach:audit --workspace=@mahjong-mcr/validation
# Run the77-position corpus with the current engine
npm run coach:audit:release --workspace=@mahjong-mcr/validation -- --games=6 --comparison-budget=384
# Increase held-out generated play without adding new fixtures
npm run coach:audit:release --workspace=@mahjong-mcr/validation -- --games=12
# Exercise all81 positive paths and winning-method contrasts
npm run coach:scoring-audit --workspace=@mahjong-mcr/validation
# Independently cross-check the1200 original scoring hands
python validation/compare.py --cases-dir validation/coach-scoring-audit.latest.local/cases
```

The scoring audit evaluates4800 scenarios plus27 flower-settlement checks.
It fails for missing fan coverage or baseline differences when a baseline is
supplied. Fan81 belongs to settlement and never adds qualifying basic points.
The older independent harness still deliberately covers80 non-flower fans;
its17 pre-existing unclassified differences remain visible and make that
cross-check return nonzero. All81 positive paths do not establish exhaustive
exclusion or overlapping-combination correctness.

Both audit CLIs accept `--baseline=path-to-frozen-engine.mjs` for paired
before/after runs, and `--output=path` for retained evidence. Paths resolve
from the validation workspace. Freeze the starting source before changes,
for example with `npx esbuild packages/engine/src/index.ts --bundle
--platform=node --format=esm --outfile=.phase3-baseline.local/engine.mjs`
from the repository root. The recommendation report includes partial-result
rates, changed decisions, ties, missed closer routes and runtime percentiles.
Larger budgets retain production evidence and add targets; they remain
diagnostic and do not prove optimal play. Scoring output uses a separate
`cases/` folder so the Python harness never mistakes the summary for a case.

Browser checks: start Vite on port5174, then from `packages/ui` run
`$env:COACH_EVIDENCE_PREFIX='phase3'; node scripts/verify-coach-engine.mjs`.
All five structures and narrow/iPad-sized layouts exercise all four tabs
with external requests blocked. Set `COACH_BROWSER=webkit` and optionally
`COACH_CASES=ipad-mixed,narrow-mixed` to check WebKit. Evidence includes
screenshots, per-tab overflow, response time and main-thread timer gaps.
See [the Phase3 report](../docs/verification/phase3-report.md) for its frozen
results and [the Phase4 update](../docs/verification/phase4-report.md) for
current validation. Phase4 was resumed by the owner. The quick diagnostic
now defaults to256 targets; release defaults to384, above the160-target
partial production cap. Extra production refinement must also fit the
estimated2048 final-tile/method-work allowance and is used only for close
comparisons. Affordable complete families retain full evaluation.

For the95-position Phase4 release corpus, use `--games=12` (the default).
Optional `COACH_CHECK_PENDING=1` exercises Safety while the worker runs;
save that run under a separate prefix because it includes deliberate
interaction time. The local trial's `&profile=1` enables React timing
samples in `window.coachRenderSamples`, outside the production build.

The audit fails on reconstructed-evidence errors or missed **closer**
qualifying finishes in the larger comparison. Differences at the same
distance remain diagnostic and save public-position files for review.
Phase4's first release run caught two early-stopping cases; permanent
regressions now protect refinement when unscored closer structures remain,
even if the currently scored leader has a large copy-count margin.

## Beta release verification (2026-12-28)

From the repository root:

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

`--fresh` uses development seed28120001 and evaluation seed29120001,
disjoint from Phases1–4. Forty evaluation games produce120 early/middle/late
snapshots, plus9 development snapshots and21 generated special-structure or
near-threshold positions. Ready variants remove the winning copy; nearby
variants replace two actual copies with draws. This is constructive legal
position coverage alongside actual seeded play, not150 complete self-play games
or a blind win-rate trial. Existing regression positions remain in the normal
release corpus and unit suites. `--case=<key>` reproduces an individual row.
Normal versus deeper plan comparisons use the same proposed discard, even
where the deeper search changes its recommendation.

The scoring audit exports original hands under `cases/` and method variants
under `method-cases/`. All4800 scoring contexts execute; physically impossible
robbed-kong variants (the winner already holds another copy) are counted and
excluded from the independent comparison. Last-copy visibility is preserved
when changing the method; it is not an event bonus to clear. The ready audit
reconstructs ordinary and conditional completion scores from actual fresh
hands, and requires all five structures to be exercised.

The comparison now reports `equivalentTies` separately. A tie requires an
actual legal alternative decomposition or winning-tile allocation with the
same points. Known calculator differences must explain the entire point
delta and every remaining fan difference; former broad concealment and
last-discard ambiguity families have been removed. Classifier negative tests
ensure unknown residuals and false qualification differences remain failures.
Regenerate older case exports to supply the new decomposition evidence.

See [Beta readiness](../docs/verification/Beta-Readiness-Report.md) for frozen
results, cited rule corrections, device status and remaining bounded-search
limits. Do not interpret an all81 positive-path count as exhaustive overlap
validation or agreement with an independent calculator on every rule.

## Layout

```
validation/
  src/
    tile-codes.ts        this engine's tile ids <-> PyMahjongGB's tile codes
    fan-map.json          the single source of truth joining both fan tables by name (loaded by both TS and Python)
    fan-map.ts             loads + asserts fan-map.json is total against FAN_REGISTRY
    hand-helpers.ts        TileAllocator, meld constructors, small RNG-based pickers
    case-types.ts           GeneratedCase — one verified-winning hand plus its scoring context
    win-circumstance.ts      randomizes win-method/wind/rare-flag context consistently
    generators/
      standard.ts             random four-sets-plus-pair hands (melds, kongs, chows, pungs)
      seven-pairs.ts            random Seven Pairs / Seven Shifted Pairs
      thirteen-orphans.ts        random Thirteen Orphans
      targeted.ts                 hand-crafted constructors for fans random generation can't reach
    build-pmgb-input.ts   converts a GeneratedCase into MahjongFanCalculator's exact argument shape
    score-with-engine.ts  thin wrapper around this engine's own scoreHand
    generate.ts           CLI entry point (see "Running the harness" above)
    selfplay/               Phase 10 Strategy Coach calibration harness (see its own section above) — unrelated to PyMahjongGB
      sample.ts               plays self-play hands, writes selfplay-samples/{samples,outcomes}.jsonl
      report.ts                reads that JSONL, prints the before/after calibration report
  fan-map.json           (see above — read by both languages)
  compare.py              the Python half: scores every case with PyMahjongGB and reports
  allowlist.py             the triage classifier + the cited known-divergence record
  requirements.txt
  cases/                  generated output (gitignored; regenerate with the command above)
  selfplay-samples/       selfplay harness output (gitignored; regenerate with the command above)
```

# Experiment: "Nearest winning hands" search

> **For Kevin: how to use this file**
> 1. Save it in the repo as `docs/experiments/nearest-wins-experiment.md`. Don't commit it on `main`; the agent commits it on the experiment branch.
> 2. In VS Code, tell Claude Code: *"Read `docs/experiments/nearest-wins-experiment.md` and follow it. Start with Step 0."*
> 3. The agent stops twice for your OK: after Step 0, and with the final report. Nothing is merged without you.

---

## Purpose

Test one idea, cheaply and in isolation, before any more design work on hints:

> **Find the winning hands worth 8+ points that are the fewest tile swaps away from the current hand, ignore any that need tiles that are no longer available, and prefer those with more unseen copies of the tiles they need.**

Scoring patterns (fans) are **never inputs** to the search. The search only uses:
- the existing **win checker** (is this a legal finished hand?);
- the existing **scorer** (how many points is it worth?);
- the visible tiles.

Fans appear only in the output, as whatever the scorer awards.

This is an **experiment**. It answers two questions:
1. **Correct?** On hands with known answers, does it find the right routes at the right distances, with nothing missed?
2. **Fast enough?** Can it search deep enough on every turn to be usable in the game?

It does **not** change the game, the hint panel, the bots, or any existing behaviour.

---

## Isolation rules (non-negotiable)

1. **New branch:** `experiment/nearest-wins` from the current `main`. Never commit to `main`, never push or merge without Kevin's explicit approval.
2. **New folder only:** all new code, tests, benchmarks and the report live under `packages/engine/src/experimental/nearest-wins/` (or the nearest equivalent location in the engine package; say which in Step 0).
3. **Do not modify any existing file.** Import existing functions read-only. If something you need isn't exported, **stop and ask**. Don't change exports, don't copy-paste the scorer or win checker.
4. **Do not touch:** UI, `hints.ts`, `fan-targets.ts`, `fan-target-compatibility.ts`, `bots/`, `rankDiscards`, scoring code, game state, existing tests.
5. **No new dependencies.** Don't reinstall packages or change lockfiles. Use the repo's existing test runner and scripts. (Note: `npm` has hit an arborist `edgesOut` error on this repo before; `pnpm` worked. Use whatever the repo already uses.)
6. **The full existing test suite must stay green.** Report before/after counts.
7. If anything starts growing beyond this brief, **stop and report** rather than expanding scope.

---

## Step 0: Orient, then stop

Report briefly, then **wait for Kevin's OK**:

- Repo path, branch, commit, and whether the working tree is clean.
- The exact names and locations of:
  - the win checker (e.g. `isWinningHand`) and **which hand shapes it accepts** (standard four-sets-plus-pair, plus whichever special shapes such as Seven Pairs, Thirteen Orphans, knitted shapes);
  - the scorer (`scoreHand` / `scoreHandDetailed`) and how to call it for a hypothetical hand (`buildProspectiveScoreHandParams` or similar);
  - the tile/hand types and tile notation;
  - any existing unseen-tile counting (e.g. `computeUnseenCounts`, possibly in the UI) — **read it, don't move it**;
  - the self-play harness in `validation/src/selfplay/` (only to sample realistic game states).
- Your plan in under 15 lines: how you'll generate candidate winning hands (see "Approach"), and anything in this brief that doesn't match the repo.

---

## Approach

### Inputs
- Concealed tiles (13 or 14), existing exposed melds (fixed, not changed), seat wind, prevalent wind.
- Visible tiles: all discards, all exposed melds (including opponents'), and the player's own hand.
- `maxDepth` (tiles to swap), configurable. Benchmarks use 2, 3, 4, 5. Correctness tests T1–T4 use 7 so that far routes are found (see Tests).

### Generate candidate winning hands (targets)
- A **target** is a full winning hand that keeps existing exposed melds and has a concealed part that the **existing win checker accepts**.
- **Distance** = number of tiles the player still needs = `Σ max(0, target[t] − held[t])` over tile types. In the 14-tile discard phase this equals the number of swaps; in the 13-tile state it's tiles to win.
- **Generate targets by shape, not by fan.** Suggested method: depth-first build of the concealed part from the 55 possible sets (34 pungs + 21 chows) plus a pair, pruning any branch whose running distance already exceeds `maxDepth`. Add generators **only for the special shapes the win checker itself accepts** (derive the list from the win checker in Step 0). The generator must accept exactly what the win checker accepts, no more and no less.
- **Every target must pass the existing win checker.** If the generator ever produces a hand the checker rejects, that's a bug.
- For each target, list the **tiles to keep** (held tiles the target uses), the **surplus tiles** (held tiles it doesn't use, which get discarded along the way) and the **tiles to acquire**.
- **Enumerate completed tile-count patterns, never sequences of draws and discards.** The order tiles arrive in doesn't matter to the distance, so don't simulate it.
- **Out of scope for targets:** new kongs (existing kongs stay as fixed melds). List this as a limitation.

### Score each target with the existing scorer
- The winning tile must be one of the tiles still needed. Score each possible winning tile, for both **win on a discard** and **self-draw**.
- Default assumption: needed tiles are drawn and the hand stays concealed. List this assumption on every target.
- Report, per target: fans awarded, and the **minimum and maximum total** across winning-tile choices and win methods.
  - **Solid:** minimum ≥ 8.
  - **Conditional:** only the maximum ≥ 8. Report the condition, e.g. "self-draw only".
  - Below 8 in every scenario: drop.
- Flowers don't count toward 8. A shape the checker rejects must never be shown as 8 points (no Chicken Hand fallback on invalid input).

### Availability
- `unseen[t] = 4 − (copies visible anywhere, including the player's own hand)`.
- `needed[t] = target[t] − held[t]` (when positive).
- **Dead** if `needed[t] > unseen[t]` for any tile. Drop dead targets, but count them in the report.
- **Ways to complete** = product over needed tiles of `C(unseen[t], needed[t])` (combinations). Needing one copy with 2 unseen gives 2; needing two copies with 3 unseen gives 3.
- Label it "unseen", never "in the wall". Unseen tiles may be in opponents' hands. **No percentages.**

### Group into routes
- Group targets by the scorer's awarded fan set. For each route report the closest distance, the best ways-to-complete at that distance, the tiles still needed, and a few example targets.
- Also report each route's **flexibility**: the distinct tile types whose arrival brings that route one step closer, each with its unseen count. This is reported only; it doesn't affect the ordering in this experiment. It's an input for a later, separately tested recommendation policy, since a slightly farther route with many useful tiles can beat a nearer one that depends on one scarce tile.

### Discard evaluation (discard phase only)
- For each distinct tile type in hand, remove one copy and rerun the search.
- Summarise each discard as:
  1. best **solid** distance;
  2. ways-to-complete at that distance;
  3. number of distinct solid routes within best distance + 1;
  4. which routes got further away, or died, compared with not discarding.
- Order discards by 1, then 2, then 3. **This ordering is provisional.** It's for the experiment only, not a final policy. Report conditional routes separately; they don't compete with solid routes for the top spot.

### Performance
- Pure functions, no global state. Cache only within a single call.
- Optional `timeBudgetMs`. If the budget runs out, return what was found and mark the result **bounded** ("at least this far"). Never report "no route" from an incomplete search.

---

## Tests (in the experiment folder)

Use the repo's tile notation; the hands below use `C` Characters, `D` Dots, `B` Bamboo, `Red`/`Green`/`White` dragons, `E S W N` winds.

**Run T1–T4 with `maxDepth` 7**, so far routes such as All Pungs at 7 tiles are found. Speed doesn't matter for these tests; the benchmark measures speed separately.

**If your results disagree with an expected value below, stop and report the difference. Never adjust the test to fit the code.** The expected values are hand-computed. One may be wrong, and finding that out is useful.

### T1: Corpus hand C1 (East dealer, East round, discard phase, nothing visible)
`2C 3C 4C 9C · 1D 2D 3D 4D · 3B 3B 8B · Red · White White`

Expected tiles to win:

| Route | Tiles to win | Example target |
|---|---:|---|
| Mixed Triple Chow | 4 | `234C 234D 234B WhiteWhiteWhite 3B3B` |
| Mixed Shifted Chows (with White pung) | 4 | `123D 234C 345B WhiteWhiteWhite 3B3B` |
| Mixed Shifted Chows (no honour pung) | 4 | `123D 234C 345B 678B WhiteWhite` (an earlier review scored this 10 on a concealed discard win with 7B) |
| Two Dragon Pungs + Mixed Double Chow | 3 | `234C 234D RedRedRed WhiteWhiteWhite 3B3B`. Report the scorer's totals and whether it comes out solid or conditional under the concealed assumption. An earlier review found 7 on a discard win and 8 on self-draw *with the Red pung exposed*. |
| Pure Straight (Dots) | 5 | `123D 456D 789D 234C WhiteWhite` |
| Seven Pairs | 5 | `3B3B WhiteWhite` + five more pairs |
| All Pungs | 7 | `333B WhiteWhiteWhite 222C 222D RedRed` |

Discard checks:
- Discarding **9C, Red, 8B or 1D** keeps Mixed Triple Chow at 4.
- Discarding **2C, 3C, 4C, 2D, 3D or 4D** makes it further away. Verify each one.
- Report which discard the provisional ordering puts first and why. **Don't assert a particular winner.**

### T2: Corpus hand C2 (West seat, East round, discard phase)
`2C 2C 2D 3D 5D 5D 6D 7D 7D 8D 9D 9D E N`

Run with **nothing visible** (the real visible tiles were read from a screenshot and aren't confirmed). Expected, hand-computed:
- Pure Shifted Chows (step 2, e.g. `345D 567D 789D 222C` + pair): 3 to win.
- Pure Straight (Dots, e.g. `123D 456D 789D 567D 2C2C`): 3 to win.
- Pure Straight + Half Flush (e.g. `123D 456D 789D 567D EE`): 4 to win.
- Seven Pairs: 3 to win.
- 4D appears in both 16-point routes' needed tiles.
- N, or the spare 9D, shouldn't change the distance of either 16-point route.

### T3: Special-shape sanity check (any seat and round)
`1C 9C 1D 9D 1B · E S W N · Red Green Green · 5C 6D`

- Thirteen Orphans found at **2 tiles to win** (needs 9B and White), scored by the scorer (88).
- Discarding 5C or 6D keeps it at 2.
- Second run with **all four 9B visible**: the route is reported dead.

### T4: Availability
- A target needing 2 more copies of a tile with only 1 unseen is dead.
- Ways-to-complete changes correctly when one more copy of a needed tile becomes visible (for example 2 unseen → 1 unseen halves it for a one-copy need).

### T5: Completeness check against brute force (the most important test)
- Write a deliberately simple brute-force reference: try every way of swapping up to 2 tiles (remove any held tile types, add any of the 34 tile types), and keep the results that the win checker accepts and the scorer values at 8+.
- On C1, C2, T3, and at least 100 hand states sampled from the self-play harness (discard phase, varied turns), compare at depth 1 and 2:
  - the brute force must find **no qualifying target the generator missed**;
  - both must agree on the minimum distance to a solid 8+ hand.
- Also run the brute force at **depth 3 on at least 20 of the sampled hands**. It's slow, but it's a test, not game code. This checks the generator's pruning on deeper cases.
- Report the number of hands checked at each depth and every disagreement.

### T6: Integrity
- Every reported target passes the win checker, and its totals match a direct call to the scorer.
- Full existing suite: same pass count before and after.

---

## Benchmark

Script in the experiment folder, run with Node on Kevin's PC:

- Hands: C1, C2, T3, and 200 states sampled from self-play (varied turns, some with exposed melds). **Spread the sample by distance:** at least 40 hands whose nearest solid 8+ hand is 4 tiles away and at least 40 that are 5 or more away. Early-turn hands are usually the slowest and the ones where advice matters most. Report the distance mix.
- For `maxDepth` 2, 3, 4, 5, report **median, 95th percentile and maximum** time for:
  - one search;
  - a full discard evaluation (one search per distinct tile type).
- Report cold (first call) and warm separately, and how many results were marked bounded.

**Provisional speed targets** (Kevin may adjust):
- Single search at depth 4: 95th percentile ≤ 50 ms.
- Full discard evaluation at depth 4: 95th percentile ≤ 500 ms.

---

## Report: `packages/engine/src/experimental/nearest-wins/REPORT.md`

1. Baseline: branch, commit, test counts before and after.
2. How targets are generated, and which special shapes were included (taken from the win checker).
3. T1–T4 results as tables: expected vs actual, with every disagreement explained.
4. T5 completeness: hands checked, disagreements (ideally none).
5. Benchmark table, and the deepest `maxDepth` that meets the speed targets.
6. **Go / no-go**, using these criteria:
   - **Go:** T1–T5 match, or disagreements are explained as errors in the expected values; and depth ≥ 4 meets the speed targets.
   - **Go with work:** correct, but only depth 3 meets the targets. Name the most promising speed-ups, such as shared or cached results across the discard checks, and cheap lower bounds to skip candidates before scoring them. If a speed-up limits the search to certain shapes or scoring families, its results must be labelled **bounded** ("best found within the search limit") and never presented as the closest possible win.
   - **No-go:** missed targets in T5, or depth 3 is too slow.
7. Limitations (no new kongs, concealed assumption, unseen ≠ in the wall, provisional discard ordering).
8. What integration would involve, in under 10 lines. **Don't start it.**

Then **stop and wait for Kevin**.

---

## Non-goals

- No UI or hint-panel changes; no bot changes; no edits to existing files.
- No per-fan estimators or templates.
- No probabilities or percentages.
- No final ranking policy; the discard ordering is provisional.
- No claims/calls modelling beyond what's stated; no safety/defence logic.
- No refactoring, no merging, no pushing.

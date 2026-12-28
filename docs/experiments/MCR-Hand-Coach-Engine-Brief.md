# MCR Hand Coach | Engine-wide implementation brief

Use this as the single implementation request. It includes the earlier mixed-chows example as a regression test. If work on that example has already started, keep sound changes and extend them to meet the requirements below.

## Goal

Give a learner a defensible move, a short explanation of how it helps reach eight points and a useful next decision. Apply the same process to every hand. Keep hints offline and use only the player's hand and public information. Follow repository instructions, preserve unrelated changes and use existing tests and the project rulebook.

**No position-specific behaviour.** Never select, boost or suppress a discard or fan based on matching a fixture, seed, screenshot, seat label or exact tile signature. Keep examples and expected outcomes in tests. Rule-specific scoring and teaching text are appropriate where the actual rule requires them. A new hand should normally enter through the same input and test runner without a new specification.

## 1. Check scoring independently of strategy

- Audit the registry of 81 fans against the actual scoring paths. Produce a coverage table with the implementation, positive and exclusion tests where applicable, and how each fan affects planning. Distinguish buildable patterns, supporting points, conditional events and flowers. Record any gaps. A registry entry alone proves only that a name and value exist.
- For each legal completed hand, use the production scorer to evaluate valid decompositions, set usage, exclusions and winning method. Validate with rulebook examples and independent expected scores. Resolve overlapping combinations using the actual sets involved. Preserve legal combinations that use different sets. Test totals just below, at and above eight, excluding flowers from qualification.
- Keep exact win and ready-hand logic authoritative. Show results for each possible winning tile and method. Never assume a future special event, an unclaimed opponent discard or an unseen copy is guaranteed.

## 2. Find and compare plans for every legal discard

1. Reuse the five structural searches in `packages/engine/src/pre-tenpai.ts` and `strategy/generate-targets.ts`. Cover standard hands, Seven Pairs, Thirteen Orphans, Honours and Knitted Tiles, and Knitted Straight. Respect exposed melds, kongs, copy limits and public visibility. Recheck legality and points after a suggested claim.
2. Derive plans from the fan combinations actually awarded to feasible finishes. Group alternatives by the scoring idea the learner can act on. Several small fans that qualify together deserve the same consideration as a single large fan. Preserve a concrete example for each route, including the retained tiles, missing copies, winning tile, method, calls and score. Do not combine incompatible examples or reuse a tile as both a pair and part of a chow.
3. Compare distance including the winner, availability, the breadth of useful next draws, dependence on a specific win condition and which alternatives survive each discard. Explain trade-offs. Deduplicate repeated examples and count each unseen copy only once per comparison. Raw example counts and search order must not decide strategy by themselves.
4. When a full search is affordable, use it. Otherwise distribute work across discards and distinct plans within each shape, then refine close decisions. Detect coverage gaps. Treat unscored possibilities as unknown. Show a close call when warranted. If no qualifying finish is verified, give a useful structural move and state what is unverified. Never infer impossibility from a search limit. Avoid win percentages without a validated model.
5. Keep the UI worker responsive. Use deterministic ordering and tie handling. Check performance on representative hardware before changing the production budget. An increase in a constant alone is insufficient.

## 3. Explain the result once

All tabs should read the same analysis for the same game state and discard. A changed hand must invalidate old advice.

| Tab | What a player should learn |
| --- | --- |
| Advice | Which tile to discard, why it helps, the strongest one or two supported scoring routes and a useful next tile or decision. Keep this visible without scrolling where practical. |
| Hand plan | Which blocks to keep, how to form the pair when relevant, what draw would favour a different route, and which claims would help or harm it. |
| Scoring | A worked example per plan with actual fan values, exclusions and separate discard and self-draw totals. Keep minor variations and below-eight examples expandable. |
| Safety | Which public evidence affects the discard risk and how uncertain that estimate is. |

Use the fan registry and scored evidence to name plans. A hand shape by itself rarely explains why a discard is useful. Show fewer plans when the evidence supports fewer. Prioritise immediate wins and qualifying waits over speculative plans.

## 4. Prove this works beyond the example

Extend the current tests and add a documented, repeatable offline command that generates and checks new positions without requiring the owner to supply screenshots. Include a fast regression suite for day-to-day development and a larger seeded audit for releases.

- Start from `packages/engine/src/testing/pre-tenpai-corpus.ts`, `scoring-coach-fixtures.ts` and existing ready-hand, scoring and UI tests. Keep known scoring cases. Test the quality of recommendations as well as the legality of the output.
- Generate legal early, middle, late and ready states through seeded play. Supplement random deals with targeted near-complete hands for rare patterns. Include flushes, pungs, chows across one and three suits, winds, dragons, special shapes, hands built from small fans, competing plans, exhausted tiles, open hands and hands beyond the search horizon.
- Create contrasting cases by changing one relevant condition at a time. Remove the last available copy, change seat or round wind, expose a meld or change how the hand is won. A route that stops qualifying must disappear or become explicitly conditional. Shuffle hidden tiles, physical copies and input order without changing public evidence. Advice should remain equivalent.
- Compare normal search with fully evaluated candidates at the same depth on tractable hands. For expensive positions use a larger bounded comparison and label it partial. Check for missed qualifying routes, misleading scores, overlooked alternative discards and sensitivity to candidate order. A larger budget is a diagnostic comparison, never proof of optimal play. Verify the scoring rules separately.
- Use separate fixed seeds for development and evaluation. Run before and after on the same positions. Report sample sizes, evidence of missed routes, changes in recommended tile, rate of partial results, median and 95th percentile runtime, and unresolved cases. Save reproducible failures with the seed and public position. Turn confirmed bugs into regression tests that exercise the general rule. Keep generated tests and diagnostic data out of the production bundle.
- Test engine and UI together. For every verified recommendation, require at least one legal scored example supporting each claimed route after the proposed discard. Recompute points for the stated winning tile and method. Reject claims based on impossible tiles, incompatible examples, hidden information or fewer than eight qualifying points. Exercise the fallback when no example is found. Check narrow screens.

**Completion criteria.** Deliver the shared implementation, tests, runnable audit command and a short before-and-after report. Demonstrate the explanations on unrelated hands from each of the five structures. Fix any new legality or scoring regressions. Investigate material search disagreements and disclose any remaining gaps. A passing result on the example below alone is insufficient.

## Baseline for the automated check

The current `representativePreTenpaiStates()` test set contains 25 seeded opening deals and five saved positions. In a read-only experiment with the original five-tile search, the 40-target limit left candidates unscored in 26 of 30 positions. Raising the limit to 160 in memory changed 6 recommended tile types. 25 positions still had unscored candidates. Positions already fully scored at 40 reused that result. This is evidence of sensitivity to search coverage. It does not establish which discard is best or estimate the error rate in live games.

| Seed | Reachable targets | Discard at 40 | Discard at 160 |
| --- | ---: | --- | --- |
| 73001 | 1,616 | DG | B4 |
| 73149 | 170 | WW | D1 |
| 73334 | 576 | D9 | WW |
| 73371 | 2,214 | B6 | B9 |
| 73482 | 558 | WN | DG |
| 73667 | 1,528 | DG | D9 |

Here C, D and B mean Characters, Dots and Bamboo. DG is Green Dragon, WW is West Wind and WN is North Wind. Reproduce these comparisons and inspect the plans retained by each move. Report ties separately from materially different advice. Keep these cases in the development set and use new unseen seeds for evaluation.

## Appendix | One replay for regression testing

Treat the figures here as observations from the previous implementation. They document a failure mode. Keep specific scores tied to the rules. Do not freeze the old ranking, example counts or a particular discard in production logic.

East round, hand 3. Seat 0 is West, to discard. Seat 2 is the dealer. Wall 83. C means Characters, D means Dots and B means Bamboo. DR and DW are Red and White Dragon.

- West, seat 0, concealed `C2 C3 C5 C8 D1 D2 D7 D8 B4 B4 B5 B8 DR DW`. No flowers, discards or melds.
- North, seat 1, exposed pung `B1 B1 B1`, discard `D9`.
- East, seat 2, discard `DR`, three flowers.
- South, seat 3, discard West Wind, two flowers.

Use only information available to West. Permuting hidden tiles must leave the recommendation identical.

### Scoring check

Ordinary win, no prior calls, no bonus circumstances, West in East round. Hold `C2 C3 C5 C5 B4 B5 B6 D1 D2 D3 D7 D8 D9`. Win on C1.

| Win method | Game in this replay | Expected |
| --- | ---: | ---: |
| Opponent's discard | 14 | 13 |
| Self-draw | 16 | 15 |

Mixed Straight uses C123, B456 and D789. D123 can combine with C123 for Mixed Double Chow **or** with D789 for Two Terminal Chows. Both reuse the same fourth chow. The Account-Once Principle allows one of those extra points. The total on a discard is 8 + 2 All Chows + 2 Concealed Hand + 1. Self-draw replaces the concealment award with 4.

Check [MCR rules §3.9.1, item 5(5)](https://mahjong-europe.org/portal/images/docs/mcr_EN.pdf). An independent MahjongGB calculation agreed with 13 and 15. Across 1,780 ordinary scoring cases, 60 differed by one point, all belonging to six Mixed Straight hands. In this replay none crossed the eight-point threshold.

Inspect `packages/engine/src/scoring/score-hand.ts`, the fan detectors and conflict resolution. Track the actual sets used by each combination. Choose the highest legal combination for each decomposition. Avoid blanket exclusions between fan names. Add positive tests where independent chows can legitimately earn both bonuses.

Also test `C234 B345 D123 D678 DW DW` winning on C4. With no prior calls the expected scores are 8 on discard and 10 on self-draw. The dragon pair rules out All Chows. Opening B345 removes the concealment points and this ordinary discard win falls below eight. Replacing the dragon pair with C55 restores All Chows.

### Discard comparison

In `packages/engine/src/pre-tenpai.ts`, run the existing five-tile search twice, with its current scoring budget and with all reachable targets scored in a test. The old ranking produced these results.

| Discard | Qualifying examples among first 40 | Among all 186 | Qualify for every tested final tile and both methods |
| --- | ---: | ---: | ---: |
| Red Dragon | 23 | 89 | 15 |
| White Dragon | 23 | 89 | 15 |
| 8 Bamboo | 23 | 74 | 15 |

A qualifying example reaches eight before flowers in at least one ordinary scenario. Each column counts distinct completed hands after the specified discard, with no prior calls. Counts overlap across discards. All finishes here require five incoming tiles including the winner. Counts measure coverage, never win probability.

The 40-target run chose 8 Bamboo by flexibility. With all 186 checked, the same comparator chose Red by one unseen copy across the union of helpful tiles, 70 versus 69 for White. Each of these three cuts retained five Mixed Straight and ten Mixed Shifted Chows hands in the final column.

### Advice check

The old Advice screen showed the generic hand shape. Mixed Straight and Mixed Shifted Chows first appeared in rows 15 and 18 of Scoring. On this fixture the shared ranking should surface both routes on Advice and explain which kept tiles make them attractive. Check `packages/ui/src/hints/StrategicAdvice.tsx` and `strategicPresentation.ts`.

One example keeps D12 and D78. With a second C5 for the pair, D3 helps both plans. C1, B6 and D9 complete the Mixed Straight example. C4, B3 and either D6 or D9 complete the Mixed Shifted Chows plus All Chows example. Derive this advice from checked finishes. Show why the chosen discard preserves the routes and acknowledge close alternatives. If an improved analysis finds stronger options, show the evidence and review the test expectation instead of forcing these labels.

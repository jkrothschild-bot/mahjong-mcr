# Codex implementation prompt for MCR Mahjong Mentor

Please implement and test the following changes in my existing game. Take ownership of the work through verification. I want working changes in the app and a short evidence report. A design proposal alone will not meet the request.

## What success looks like

A learner is deciding which tile to discard. They need to know what to keep, how many winning copies are still unseen, whether they can win on someone else's discard or only by drawing the tile themselves, and where their eight points come from. They should be able to trust that the game will adjudicate the win the same way under the same conditions.

For the Red Dragon example below, the first view should communicate something like this in the existing style.

> **Discard Red Dragon. Keep both pairs.**
>
> You can win on North or 5 Dots. Three copies are unseen. Some may be in other players’ hands.
>
> | Winning tile | Unseen | On a discard | Self-drawn |
> |---|---:|---:|---:|
> | North | 2 | 8 ✓ | 9 ✓ |
> | 5 Dots | 1 | 9 ✓ | 10 ✓ |
>
> **Why only one 5 Dots?** You hold two and a third is in your exposed 3–4–5 chow. The last copy would complete a pung and earn two points for Tile Hog.
>
> If either tile is discarded under these conditions, you can declare Mahjong.

Generate the words and numbers from the current hand, visible evidence, actual scoring results and named rules. The example is a test. Do not hard-code the position or build a separate demo.

## Scope for this run

Complete two linked improvements in order. First verify and repair the shared MCR scorer wherever the evidence establishes a defect. Then deliver accurate, scoring-aware ready-hand advice before and after a proposed discard. Complete both parts. If one rule remains ambiguous, document it, preserve the existing ruling where necessary and finish the independent work.

This is the scoring and ready-hand milestone for this task. Keep the normal workflow offline, with no external model, inference API, network call, new backend or Python runtime in the game. Preserve the beginner learning flow, Practice and Full MCR modes, save/replay compatibility, bot behaviour outside necessary rules corrections, and existing artwork and layout. Leave multi-turn prediction, advanced opponent modelling and broad UI redesign for separate work. The same scoring results should be reusable by a later offline hand planner.

## Start with my current work

- Open the actual game repository, normally `C:/dev/mahjong-mcr`. Read `AGENTS.md`, `CLAUDE.md` as repository guidance, `docs/product-learning-strategy.md`, `SPEC.md`, `PLAN.md` §2, `OPEN-WORK.md`, `docs/rules/decisions.md` especially entries 11, 20, 32, 34 and 58–60, and `validation/README.md`. Reconcile any relevant differences with this scoped request.
- Inspect the branch, worktrees, status and existing changes first. There was local work in the bot policy, honour valuation, `BestMoveTab`, tests and other files at the time of review. Preserve it, including untracked files. Work from the current contents. Do not reset, clean, stash, overwrite, revert or stage unrelated work. Leave the separate `experiment/nearest-wins` worktree intact. No merge, push, deployment, changes to hosted data or use of another coding service. Leave your changes uncommitted for my review.
- Reproduce the existing behaviour before fixing it. Record baseline failures separately. Add permanent regression fixtures first. Confirm which tests already pass, which fail and why. Keep existing protections, especially those for Practice mode. If a named file has moved, trace its current equivalent and continue.

## Part 1 — Make scores and eligibility consistent

1. Trace a real win from `packages/engine/src/moves.ts` through `scoring/derive-context.ts`, `score-hand.ts`, the fan detectors and conflict resolution to the settlement and score display. Compare it with `waits.ts`, `tenpai-completions.ts`, `tile-efficiency.ts`, `hints.ts` and the coach UI. Reuse the shared pure TypeScript scoring code, existing fan registry, exclusions and minimum constant. Keep the best legal interpretation across decompositions and special shapes. No second scorer or manually summed fan estimates in the UI.
2. Treat `docs/rules/mcr_EN.pdf` as the rules authority. Read the main table and relevant Appendix 1 pages, rendering tile diagrams when needed. Cite section, fan, page and worked example where applicable for rule changes. Follow the citation guard in `scoring/exclusion-citations.ts`. Use PyMahjongGB as an independent diagnostic. A disagreement is an investigation lead. A match alone cannot justify a rule change. Preserve documented ambiguity when the PDF does not settle it, and record the reasoning, impact and tests in `docs/rules/decisions.md`.
3. Investigate the two specific discrepancies in F–H below. For discard-completed pungs, trace the provisional decision 11 and `scoring/set-helpers.ts`. Treat the distinction between a discard and a draw as a rule question. Separate whole-hand concealment from individual pung concealment. Check fans 12, 33, 66, concealed kongs and interactions with 56 and 62. Test self-draw, discard, robbing a kong, a win completing a pair or chow, and a tile with several possible assignments. Evaluate valid winning-tile placements consistently within each interpretation. Avoid globally marking every matching set exposed. Explain any ruling affecting whether a player may declare Hu.
4. For Knitted Straight, inspect Appendix 1 fan 35 example 2 and fan 63. Examine the four-set guard in `scoring/fans-2.ts` and the actual knitted remainder. Verify when a chow and suited pair qualify for All Chows. Test a pung remainder, an honour pair, an exposed chow, and the separate honours-and-knitted shapes as controls. Suppress No Honors when absorbed by All Chows. Avoid accidental awards from an empty set list.
5. Keep shape completion, qualifying fan points, eligibility by win method, flower bonuses and final settlement distinct. Check 7 versus 8, including a 7-point result with flowers. Keep Last Tile (three other copies publicly visible) distinct from Tile Hog (using all four without a kong), Last Tile Draw and Last Tile Claim. Ensure winner method, seat and prevalent wind, replacement events and exclusions reach the scorer correctly. Include a case where the player is both East and dealer in the East round.
6. For every testable real win, compare the coach preview under the same facts with the actual legal action and the eventual fan breakdown. Assert the fan IDs, multiplicities and totals as well as the eight-point decision. Correct outcomes in the core first and keep the UI faithful to those results.

## Part 2 — Show the consequence of a discard while the player can still choose

The current `BestMoveTab` receives the hand and winds. `HandPlanTab` already renders `hand/WaitsPanel.tsx` using `computeTenpaiCompletions` on the current state. A raw count after a suggested discard and the current hand are different questions. Extend the existing implementation so the player sees the consequences of the proposed discard before pressing it.

- Derive one read-only, player-visible analysis and reuse it across the coach and tile counter. Use the original physical IDs. Deduplicate by tile type for display and evaluate every distinct legal discard, preserving the selected instance for execution. Project the discard into the visible river, removing it from the hand exactly once. Keep the real state, wall, history, RNG and player-controlled tile order unchanged. Respect claim and win prompts. A current legal Hu must not be displaced by a discard suggestion.
- For each projected ready hand, check all 34 standard tile types using real win detection. Standard, Seven Pairs and Thirteen Orphans shanten do not cover all MCR shapes. A three-shape shanten gate must not hide a valid special completion. Use exact equivalent pruning only if verified against full enumeration. Check the already-waiting state too. Account for kongs and effective hand size.
- Compute unseen copies by physical identity from the player's own holdings, known meld tiles and public discards, including the simulated discard. Review `packages/ui/src/board/unseenCounts.ts` and the candidate picker in `tenpai-completions.ts`. Include the player's own concealed kong. Never exploit opponents’ concealed tiles, hidden kong identities or wall contents. Distinguish publicly visible tiles for Last Tile scoring from tiles known privately to the player. Count a claimed discard once. No fifth copy, recycled visible ID or exhausted tile in available waits. Check hidden-state invariance by varying unseen holdings without changing public facts.
- Score each available completion for a discard win and a self-draw, including the winning tile once. Use the shared context logic with explicit scenario assumptions. Do not carry an unrelated previous draw bonus into a hypothetical turn. Special bonuses belong only to applicable, clearly described scenarios. Keep separate results even when only one method qualifies. For an actual claim, handle the offered tile as claimable even though it is now visible.
- Keep counts for shape improvement, distinct winning tile types, unseen physical copies and copies qualifying under each method separate. Count the union once for a combined count. Availability must never change a wait-pattern fan by silently removing an exhausted structural wait. No hidden-state inference or percentages presented as win odds.
- Compare all discards that leave immediate waits before applying a structural tie-break. If one option has live qualifying wins and another has only exhausted or below-eight finishes, prefer the qualifying option in the offensive recommendation. When one route gives more self-draw chances but another allows claims, explain both and name the trade-off. Do not suppress valid discard-only or self-draw-only routes. Retain the existing fallback if no immediate qualifying finish is found. Label its limits. No claims of optimal play.
- In Full MCR, lead with the move, one specific reason, tiles to retain and the winning-tile table. Show fan details on expansion with links to the existing encyclopedia. Use text alongside any colour or check mark. Replace “100% confidence”, “% efficient” and ambiguous “outs” in the affected advice with verifiable facts. If a shape scores 7 on discard and 8 on self-draw, say exactly that. If none of the stated scenarios reaches eight, say so conditionally. When there are no unseen copies, show the reason and a useful fallback.
- Check `HintPanel.tsx`, `BestMoveTab.tsx`, `HandPlanTab.tsx`, `RouteToPointsTab.tsx` and `WaitsPanel.tsx`. Use the same selected discard across views or clearly label “Current hand” and “After discarding …”. The verified result takes priority over speculative rows. Resolve contradictory “locked” messages. A possible pattern is conditional. Count needed tiles separately from lists of helpful alternatives. Keep advice on demand, in the existing panel. Practice stays free of MCR scoring requirements. Keep engine logic pure and reusable.

## Regression fixtures to implement

The JSON below uses the game's tile types. C, D and B mean Characters, Dots and Bamboo. WE, WS, WW and WN are the four winds. DR, DG and DW are Red, Green and White Dragon. Each space-separated group in `exposed` is one exposed meld. Each token represents a different physical copy. `publicExtra` contains only additional visible discards needed for the test. These fixtures retain the facts needed for each check.

Each check is `[discard, winningTile, unseenCopies, pointsOnDiscard, pointsOnSelfDraw]`. A null discard means a pre-win hand already waiting. Null point values flag a dispute to resolve from the rulebook. In every case start with an ordinary nonempty wall, zero flowers and no exceptional win event. Derive public last-copy status normally. Use existing fixture builders and legal, distinct physical IDs. Add unrelated fillers only as required by the test harness, preserving relevant counts and conditions.

```json
[
  {"key":"A","seat":"east","round":"east","hand":"D5 D5 D7 D8 D9 WN WN DR","exposed":["WW WW WW","D3 D4 D5"],"publicExtra":"DR","checks":[["DR","WN",2,8,9],["DR","D5",1,9,10]]},
  {"key":"B","seat":"east","round":"west","hand":"C6 D4","exposed":["C7 C8 C9","D4 D4 D4","B7 B8 B9","B5 B5 B5"],"publicExtra":"C6","checks":[["D4","C6",2,8,4]]},
  {"key":"C","seat":"south","round":"west","hand":"C6 B3 B4 B5 B6","exposed":["DG DG DG","DR DR DR","C1 C2 C3"],"publicExtra":"C6 C6","checks":[["C6","B3",3,7,8],["C6","B6",3,7,8],["B3","C6",1,8,9],["B6","C6",1,8,9]]},
  {"key":"D","seat":"north","round":"north","hand":"C8 C8 C9 B3 B3 B5 B6 B7","exposed":["C7 C7 C7","D7 D7 D7"],"publicExtra":"C8 C8","checks":[["C8","C7",1,10,11],["C9","B3",2,4,5]]},
  {"key":"E","seat":"east","round":"east","hand":"D2 D3 D4 D5 D5 D5 D7 D8 DR DR","exposed":["WW WW WW"],"publicExtra":"","checks":[[null,"D6",4,7,8]]},
  {"key":"F","seat":"east","round":"east","hand":"D4 D4 D5 D5 D5 D6 D7 D8 WS WS","exposed":["WW WW WW"],"publicExtra":"","checks":[[null,"D4",2,null,null]]},
  {"key":"G","seat":"west","round":"east","hand":"D1 D7 C2 C5 C8 B3 B6 B9 C6 C7 C8 D3 D3","exposed":[],"publicExtra":"","checks":[[null,"D4",4,null,null]]},
  {"key":"H","seat":"west","round":"east","hand":"D1 D7 C2 C5 C8 B3 B6 B9 D6 D7 D8 D3 D3","exposed":[],"publicExtra":"","checks":[[null,"D4",4,null,null]]}
]
```

| Case | Required checks |
|---|---|
| A · Red Dragon | Recommend DR. It is the only discard leaving an immediate win. Show two tile types and three unseen copies. North wins with Half Flush 6 and two ordinary wind pungs worth 1 each. D5 wins with Half Flush 6, West pung 1 and Tile Hog 2. No Last Tile bonus for privately held copies. Add one public D5 to test an exhausted wait. Then also add two public Norths to exhaust both. |
| B · No fifth tile | Recommend discarding D4. The remaining C6 can pair on a discard for 8, including Melded Hand. A self-draw gives 4. Discarding C6 would require an impossible fifth D4. |
| C · Method matters | Compare the six unseen Bamboo copies that qualify only on self-draw with one C6 that qualifies either way. Show the trade-off without claiming either route is certain to win. |
| D · Public fourth copy | Prefer discarding C8. With three C7 publicly exposed, the fourth can complete 7–8–9 and earn Last Tile and Tile Hog. Discarding C9 gives a cheaper shape below eight on either method. |
| E · Threshold | On D6 show 7 from a discard and 8 from self-draw. Verify that flowers cannot turn the first result into a legal win. |
| F · Rule decision 11 | D4 completes a pung. The observed game results are 9 / 10 and PyMahjongGB gives 7 / 10. Trace Two Concealed Pungs. Resolve or identify the documented ambiguity. Acknowledge that the difference changes Hu eligibility. |
| G and H · Knitted hands | The D4 completes 1–4–7 Dots alongside 2–5–8 Characters and 3–6–9 Bamboo. G leaves a 6–7–8 Characters chow, H a 6–7–8 Dots chow. Both use a pair of D3. The observed game gives 15 / 17 and PyMahjongGB gives 16 / 18. Verify the rulebook example and the All Chows versus No Honors treatment. Ensure the real wait is found in both cases. |

Turn these into data-driven tests. Vary suit, seat, instance order and public availability as appropriate. Add a different hand which can be completed in multiple ways. Check ties without assuming a unique decomposition when several score equally. Never alter a fixture solely to make a result green.

## Verification and handover

- Follow the current repo commands. Run focused Vitest suites, `npm run typecheck`, `npm test` including its browser suite, and `npm run build`. Verify the real Hint interaction before the discard, after the discard and through a qualifying or declined claim. Check desktop and iPad-sized layouts, scrolling, touch controls and absence of clipped labels. Check Practice, Full MCR and no changes to the board until the player makes a move.
- Reproduce the comparison baseline and rerun the validation harness on the same cases after changes. Use `validation/README.md`. The documented example is `npm run generate --workspace=@mahjong-mcr/validation -- 1200 20260805` followed by `python validation/compare.py --json-report validation/.report.json`. Preserve any existing user outputs. Add targeted coverage for affected fans missing from that sample. Compare baseline and final fan sets, totals and crossings of the eight-point boundary. Investigate every new engine defect or unclassified difference. Never hide regressions by loosening the allowlist. Report actual coverage separately for the scoring registry, tested fans and coaching features. Never imply that 81 registry entries prove full validation.
- Measure the added delay on representative hands. Keep the discard screen responsive. Avoid expensive multi-turn searches on the UI thread. Reuse work where helpful and invalidate it when relevant visible information or win conditions change. Prove the main logic works offline.
- If a test cannot run, give the exact blocker, pursue available alternatives and finish independent work. Keep rule citations and decision records up to date. Record unresolved items in the repository locations required by its guidance. Review the final diff and status against the starting state.
- Finish with a concise before/after table for A–H showing the discard, tile, unseen count, both scores and qualification, plus the rule evidence for disputed scores. Include the actual player-facing text for A, B and E, commands and outcomes, remaining uncertainty, and a simple way for me to reproduce the Red Dragon example locally. State whether the scoring and ready-hand changes are ready for trial. Explicitly identify what remains outside this milestone.

The next milestone will use verified completed hands to teach multi-turn strategy. Preserve a clean interface for it. Do not bring the experimental ranking code into the live game during this run.

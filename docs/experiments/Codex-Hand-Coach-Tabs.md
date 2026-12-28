# Codex task — Give each Hand Coach tab a distinct job

Implement this focused update in my existing MCR Mahjong Mentor repo. Keep Phase 1 and Phase 2 scoring, search limits, rankings and eligibility rules intact. The issue is how the game presents the results. Use the attached preview, if available, as an illustration of the information hierarchy for one hand. All production content must come from the live analysis.

## Start with the current working tree

Read the repository instructions, product learning strategy, relevant sections of SPEC.md and the current coach tests. Inspect status first and preserve existing uncommitted and untracked work. Keep the current worker, runtime offline, tile art, stable IDs, panel movement, Close control, Fan encyclopedia links and separate Practice behaviour. Keep the changes uncommitted for review.

I traced the pre-tenpai path in `packages/ui/src/hints`. `HintPanel.tsx` already shares the analysis. `StrategicBestMove` in `StrategicAdvice.tsx` embeds `StrategicRoutes`, `HandPlanTab.tsx` returns that same list, and `RouteToPointsTab.tsx` prepends it to the older candidate estimates. The older estimates can still use the current hand because they only consult the ready-hand proposal. This can make a suggested discard appear as a tile to collect further down the same tab.

## One analysis, four focused views

Keep **Hand Coach** as the window title. Use short, readable tab labels such as **Advice**, **Hand plan**, **Scoring** and **Safety**. Keep the controls accessible and the selected tab visible. Reset the content scroll position when switching tabs. Preserve the current layout and touch target requirements. Limit scrolling to the content where practical.

1. **Advice — What should I do now?** Lead with the actual tile face, its name and a concrete reason for the recommended move. Add one short comparison with a plausible alternative if supported. For this example, discarding 6 Bamboo preserves both possible Character chows. Discarding 2 Characters breaks both while retaining the same 21 nearest knitted examples. Show the primary plan in one sentence and a link to Hand plan. Keep the default view compact. Leave the five-route list, large numbers and technical notes out of this view. Do not imply the comparison was decisive if it was only one benefit. Preserve the ready-hand table and legal Hu priority when applicable.
2. **Hand plan — What do I keep and collect?** Explain the primary plan using grouped tile faces, helpful draws and any claim restriction in everyday language. Give one useful fallback or pivot. Place all other structures, estimates, unseen-copy details and methodology behind disclosure controls here only. Distinguish interchangeable candidates, required multiplicities and one concrete example. Only say “any five different tiles” if the feasible completions establish that every five-tile subset works. Never generalise this example into a rule for all hands.
3. **Scoring — How do I get to eight?** Lead with relevant completed scoring patterns grouped by actual fan breakdown and outcome. Show points on a discard and a self-draw side by side. Allow the player to expand a representative finish to see missing tiles, the final tile where relevant, and each fan’s contribution. Preserve cases where one winning method falls short. If totals vary by winning tile, show the condition or separate rows. State “at least 8” for a threshold and use the actual total for a score. Keep remote or incompatible independent estimates out of the primary view. If useful, put them under a clearly labelled secondary disclosure. Avoid “locked” or “exact” when the facts only support potential. Show an honest estimate-only or partial-search state if needed. No repeated five-route list.
4. **Safety — How risky is this tile?** Keep the current selected-tile behaviour and visible evidence. Avoid adding general route or point details here.

## Keep the context and scoring evidence consistent

- Use one shared choice of proposed discard across the views. In this position show “After discarding 6 Bamboo” for Hand plan and Scoring. Project the discard once, immutably, for the legacy panel if retained. Keep a comparison with the original hand explicitly labelled and separate. Never count a discarded copy as unseen.
- In `packages/engine/src/pre-tenpai.ts`, the production scorer provides richer per-scenario evidence in `strategy/score-targets.ts` than reaches the UI. If needed, preserve a compact serializable summary for the selected discard, including actual fan IDs, counts, method and winning tile. Reuse existing scenario results. Do not reconstruct fan totals from a score range or assign its minimum and maximum to methods by assumption. Keep the current search cap. Do not run another search per tab, send hidden tile data into the view, or introduce AI calls.
- Distinguish the union of useful tiles from a single valid set. Ensure every displayed scoring example really qualifies by the stated method. A cap, pending result or missing proof must never produce a claim of exhaustive coverage. On state change, worker error or fallback, keep each tab on the same position and avoid stale advice.
- When already waiting, use the existing verified win-method data. Keep the actionable result in Advice and a score explanation in Scoring. Keep Practice free of Full MCR requirements.

## Regression example and completion checks

Use `northKnittedState()` in `packages/engine/src/testing/pre-tenpai-corpus.ts` for the hand. In a faithful UI test set the dealer to seat 1, seat winds North, East, South, West, flowers 1/0/1/2 and discards in seats 1/2/3 to South/West/1 Dot respectively. Wall 84, East round, seat 0 to discard, no melds. Preserve tile identities.

- Recommendation stays 6 Bamboo. Both 6 Bamboo and 2 Characters preserve the same 21 nearest qualifying finishes. The conventional alternative is one incoming tile closer after releasing 6 Bamboo.
- Keep 1 and 4 Characters, 3/6/9 Dots, South and all three dragons. Collect any five different types among 7 Characters, 2/5/8 Bamboo, East, West and North. There are 27 unseen copies in total, three West and four of each other type. Keep the hand closed.
- The current engine groups the examples as follows. These are example counts and ordinary points before flowers, never odds.

| Scored pattern | Examples | Discard win | Self-draw |
|---|---:|---:|---:|
| Lesser Honours and Knitted Tiles | 12 | 12 | 16 |
| Greater Honours and Knitted Tiles | 6 | 24 | 28 |
| Lesser Honours and Knitted Tiles plus Knitted Straight | 3 | 24 | 28 |

Update the existing `StrategicAdvice.test.tsx` assertion that currently requires the five-structure region on the first tab. Replace it with stronger tab-specific checks. Test the actual HintPanel, tab switching, current versus projected hand, partial searches, different winning methods and at least one unrelated hand with multiple copies of a required tile. Ensure the main advice fits without scrolling on a typical desktop and iPad. Check narrow screens for clipping, especially the Scoring label. Preserve access to further detail.

Run relevant tests, typecheck, the full suite and build per the repository instructions. Return before/after screenshots of the same hand on all three changed tabs, actual results, files changed and any remaining limitations. Confirm the recommendation and scoring results stayed the same. Report scoring concerns separately and leave unrelated logic alone.

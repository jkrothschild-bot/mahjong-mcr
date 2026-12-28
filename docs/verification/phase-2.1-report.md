# Hand Coach Phase 2.1 — verification

Date: 2026-12-27. Changes are deliberately uncommitted. The pre-existing Phase 1/2 working tree and untracked material have been preserved.

## Result

The Hand Coach now presents one position through four distinct views:

- **Advice:** the actual discard face, a concrete reason, one supported alternative comparison and a link to the plan. The supplied hand keeps both Character chows available by discarding 6 Bamboo. Legal Hu and verified ready-hand advice retain priority.
- **Hand plan:** grouped retained tiles, useful draws, required multiplicities, claim restrictions and a fallback. Extra structures, unseen counts and methodology are available under disclosures. “Any five different types” appears only when the actual checked completion family proves all combinations.
- **Scoring:** completed examples grouped by actual fan breakdown and winning method, with discard-win and self-draw totals side by side. Expanded finishes show the missing multiset, final-tile conditions and each fan's contribution. The presentation retains below-eight outcomes and labels incomplete searches.
- **Safety:** the existing selected-tile assessment and visible-copy evidence. Without a selected tile, the proposed discard becomes its subject.

The window remains movable and modeless, with persistent Close/encyclopedia controls. Short tabs support keyboard navigation and 44px touch targets. Only the content scrolls; changing tabs resets its position. Practice keeps its separate completion objective and omits Scoring.

All recommendations and examples are generated from live state and the existing engine. One worker analysis is shared across tabs. The legacy estimates use one immutable discard projection, and stale worker results/errors are ignored after the position changes.

## Scoring and recommendation preservation

[Engine parity evidence](phase-2.1-engine-parity.json) compares all original analysis fields before and after the additive evidence changes across 30 representative positions. All 30 match, including recommendation IDs, complete discard rankings, route distances, score ranges, example counts and search statistics. The original-fields SHA-256 is identical before and after:

`1c0504028ead21601ca427f02766c5ef35c3b22ca2dde03534f03975755270e4`

No fan detector, scoring rule, exclusion, recommendation comparator, eligibility rule, search horizon or scoring cap was changed by Phase 2.1. The added serializable metadata retains fan matches, method and final tile from the scorer results already produced. It does not run a new search per tab.

The supplied hand still recommends **6 Bamboo**. Both it and 2 Characters retain 21 nearest qualifying examples; the Standard alternative is exactly one incoming tile closer after discarding 6 Bamboo. The nine retained tiles, seven candidate types and 27 unseen copies match the supplied example, including three West Winds. The scoring groups remain:

| Pattern | Examples | Discard win | Self-draw |
|---|---:|---:|---:|
| Lesser Honors and Knitted Tiles | 12 | 12 | 16 |
| Greater Honors and Knitted Tiles | 6 | 24 | 28 |
| Lesser Honors and Knitted Tiles + Knitted Straight | 3 | 24 | 28 |

These are ordinary points before flowers. Example counts are not odds.

## Validation

| Check | Result |
|---|---|
| `npm run typecheck` | Passed across engine, UI and validation |
| `npm run build` | Passed; the dev-only fixture page is absent from the production output |
| `npm test` | Passed: 672 engine tests, 620 UI tests and all 21 end-to-end tests; one existing engine test skipped |
| Focused view tests | 9 passed |
| Shared-panel and pre-win regressions | 24 passed across 3 files |
| Engine evidence tests | 7 passed |
| Original-field comparison | 30 / 30 positions unchanged |
| Browser layout/interaction/offline checks | Passed in Chromium and WebKit at 1440×900, 1194×834, 1024×768 and 390×844 |

[Browser evidence](phase-2.1-browser-validation.json) records zero horizontal overflow, all tabs at least 44px high, one strategy worker per position and no JavaScript errors. Advice's content fits without scrolling: 291px at desktop/iPad widths, 331px at the narrow width. The checks cover all four tabs, navigation links, disclosures, scoring examples, scroll reset, keyboard focus, Move and Close. Recommendations still render with every external HTTP(S) request blocked.

The same checks also passed in WebKit at all four viewports: [WebKit evidence](phase-2.1-webkit-browser-validation.json). No Safari-engine compatibility fix was needed. Separate captures use the `phase-2.1-webkit-after-*.png` prefix, for example [WebKit iPad Hand plan](phase-2.1-webkit-after-ipad1024-hand-plan.png).

The full test command exited successfully. After all 21 end-to-end checks reported passing, Windows preview-server teardown stalled; stopping only the preview child launched by that run let Playwright finish with `21 passed` and exit code 0. This tooling follow-up is recorded in `OPEN-WORK.md §D8`. The final small ready-hand wording and fan-link touch-target adjustments also passed a 26-test targeted rerun and typecheck.

Coverage includes the faithful supplied table (dealer seat 1, North/East/South/West seats, flowers 1/0/1/2, public South/West/1 Dot, wall 84), early-game seeded hands, mid-game exposed hands and ready-to-win positions. Tests retain both self-draw-only and discard-only qualifying finishes, final-tile-dependent totals, exhausted/held copies, multiple required copies, partial searches, pending/failed/unavailable workers and available legal Hu. All 144 physical tile identities in the supplied fixture are conserved.

Two presentation defects found during review were fixed with regressions: a structural fallback's verified 7/3-point table was missing from Scoring; and nearer under-eight examples could hide already-scored, farther 13/9-point examples. These fixes select and explain existing results without changing scoring or discard ranking. No new underlying scoring or recommendation defect was identified.

## Screenshots

All before/after screenshots use the same faithful supplied position. “Before” files and the desktop board-context “After” files show the whole application. The focused screenshots show the complete coach window, including its content viewport.

| View | Before — desktop | After — desktop | After — iPad 1024×768 |
|---|---|---|---|
| Advice | [Before](phase-2.1-before-desktop-advice.png) | [After](phase-2.1-after-desktop-advice.png) · [Board context](phase-2.1-after-desktop-advice-board.png) | [iPad](phase-2.1-after-ipad1024-advice.png) |
| Hand plan | [Before](phase-2.1-before-desktop-plan.png) | [After](phase-2.1-after-desktop-hand-plan.png) · [Board context](phase-2.1-after-desktop-hand-plan-board.png) | [iPad](phase-2.1-after-ipad1024-hand-plan.png) |
| Scoring | [Before](phase-2.1-before-desktop-scoring.png) | [After](phase-2.1-after-desktop-scoring.png) · [Board context](phase-2.1-after-desktop-scoring-board.png) | [iPad](phase-2.1-after-ipad1024-scoring.png) |
| Safety | [Before](phase-2.1-before-desktop-safety.png) | [After](phase-2.1-after-desktop-safety.png) · [Board context](phase-2.1-after-desktop-safety-board.png) | [iPad](phase-2.1-after-ipad1024-safety.png) |

Additional captures: [expanded scoring](phase-2.1-after-desktop-scoring-detail.png), [narrow Scoring](phase-2.1-after-narrow-scoring.png), [larger iPad Hand plan](phase-2.1-after-ipad1194-hand-plan.png). Before captures of all four tabs at 1194×834 are also retained as `phase-2.1-before-ipad-*.png`. The supplied HTML prototype was opened in Chromium and all four tabs were interacted with before implementation, including scoring pattern/example switching.

Re-run the screenshot checks with Vite running using:

```powershell
node packages/ui/scripts/verify-coach-tabs.mjs http://localhost:5174/mahjong-mcr/coach-trial.html?case=P2
```

Set `COACH_BROWSER=webkit` to run the same harness in WebKit with separate output files.

## Files changed in this phase

This list distinguishes Phase 2.1 work from the substantial uncommitted Phase 1/2 work that was already present.

- Engine metadata and regressions: `packages/engine/src/pre-tenpai.ts`, `packages/engine/src/pre-tenpai.test.ts`, `packages/engine/src/strategy/score-targets.ts`.
- Coach shell and existing tab wiring: `packages/ui/src/hints/HintPanel.tsx`, `BestMoveTab.tsx`, `HandPlanTab.tsx`, `RouteToPointsTab.tsx`.
- Focused views: `StrategicAdvice.tsx`, new `StrategicViews.tsx` and `strategicPresentation.ts` in the same directory.
- UI regressions: `StrategicAdvice.test.tsx`, new `HintPanel.phase21.test.tsx`, `HintPanel.test.tsx`, `preWinClaims.test.tsx`; tab-label assertions in `packages/ui/src/App.test.tsx` and `packages/ui/e2e/product-shell.spec.ts`.
- Shared test/dev fixture: new `packages/engine/src/testing/phase21-coach-state.ts`; `packages/ui/src/dev/coachTrial.tsx` now uses that faithful table.
- Browser validation: new `packages/ui/scripts/verify-coach-tabs.mjs`, this report, evidence JSON and screenshots.
- Documentation: `CLAUDE.md` and `SPEC.md §6` now describe the owner's four focused purposes; `OPEN-WORK.md` links the evidence and closes its stale three-tab mapping item A13.

## Limits and follow-up

The existing five-incoming-tile horizon and forty-scored-target cap remain intentional. Partial results are examples, never proof of exhaustive coverage or impossibility. Broader search coverage and gameplay-outcome validation remain recorded in [decisions.md, Phase 2 bounded-search limitations](../rules/decisions.md#open-follow-up-work).

iPad checks use Chromium and WebKit viewport/touch emulation. Physical iPad Safari verification remains the existing [OPEN-WORK.md A4 item](../../OPEN-WORK.md#a4-touch-target-verification-on-a-real-ipad--code-verified-2026-08-07). Main Hand plan content is visible at iPad widths; its optional detail disclosures and expanded scoring breakdown may require content scrolling. No unrelated engine follow-up was introduced or pursued.

`git status` remains intentionally dirty: the owner's initial changes plus this phase's reviewable files. No commit, staging, reset, stash or cleanup of pre-existing work was performed. Generated build/test output remains ignored; temporary failed screenshot captures were removed.

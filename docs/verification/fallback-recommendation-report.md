# Hand Coach fallback review — 2026-12-28

The old Hand plan always offered the second scoring plan and the nearest
different structure. A short structural distance did not establish an
eight-point fallback, and its suggested pivot draws excluded useful extra
copies of tiles already held.

`StrategicViews.tsx` now uses one evidence filter in `strategicFallback.ts`.
It considers every supported scoring combination, including combinations
within the main structure. It shows at most one actionable alternative:

- There must be a completed scoring example reaching at least eight basic
  points under a method/final-tile scenario that actually supports that plan.
- A specific available draw must advance that alternative without advancing
  a checked finish in the main displayed collection task. Scoring variants
  already included in that task are not presented as strategy changes.
- After that draw, the alternative must need no more tiles than the main
  finish, with no weaker shared winning methods or worse missing-copy
  scarcity. At equal distance it must also retain at least as many unseen
  qualifying final-tile copies. These counts are evidence, not odds.
- Missing multiplicities and unseen-copy requirements are checked for one
  complete finish. A draw can resolve scarcity or a final-tile restriction;
  an extra held copy is eligible. An immediate completion must qualify by
  self-draw, rather than relying on a discard-only score.

The explanation names the trigger draw, the remaining collection task and
its relative distance, and preserves method and closed-hand conditions.
It distinguishes a structure that forbids calls from a scored example that
merely includes closed-hand points; the latter asks for a score recheck.
The fallback is omitted when no such evidence exists. Other structures and
checked scoring examples remain available in the existing detailed views.
This is deliberately conservative within the existing bounded analysis; an
omitted fallback is not a claim that no other strategy can ever work.

The scorer, search budgets, worker protocol, discard comparator and primary
plan order are unchanged. No new engine search or network calls are added.

## Regression coverage

`StrategicFallback.test.tsx` covers 33 UI-boundary cases covering all five
structures, same-structure combinations, later competitive plans, weak
alternatives, shared collection tasks, limited/dead copies, repeated copies,
method restrictions, unsupported/below-eight/legacy evidence and genuine
self-draw completions. `ScoredPlanAdvice.test.tsx` also checks real engine
positions across all five structures: any displayed pivot's remaining
multiset is reconstructed independently from the actual scored target and
projected held tiles, and analysis immutability is preserved.

The 2026-12-29 release review added two mixed-final-tile method regressions.
A method verified for every remaining final tile is no longer described as
the only possible winning method: another method may qualify for some final
tiles. The recommendation filter and scoring evidence are unchanged.

Focused command:

```sh
npm run test --workspace=@mahjong-mcr/ui -- --run src/hints/StrategicFallback.test.tsx src/hints/ScoredPlanAdvice.test.tsx src/hints/StrategicAdvice.test.tsx src/hints/HintPanel.phase21.test.tsx
```

Release checks use `npm test`, `npm run typecheck` and `npm run build`.

## Validation results

- Full suite: 731 engine + 662 UI + 21 browser tests passed; one existing
  opt-in self-play test skipped. Final restriction wording also passed the
  focused 62-test Coach suite. Typecheck and production build passed.
- A 13-position real-engine probe included all five main structures, other
  scoring combinations and three seeded opening hands. Three positions
  produced a supported pivot; ten omitted it. Every analysis remained
  unchanged after repeated filtering.
- Over 100 filter evaluations per existing analysis, the maximum per-hand
  p95 was under 1.4 ms on this development machine. This measures presentation
  filtering only; engine search and scoring budgets are unchanged.
- Chromium and WebKit passed 12 local browser checks across desktop, iPad
  and narrow viewports, including four expanded fallback views. Panel, tab
  content and page horizontal overflow were zero. External HTTP requests
  were blocked, so no external service supported a recommendation. These
  checks emulate devices and do not close physical iPad acceptance.
- Examples from that probe: drawing 6 Bamboo made a checked Mixed Straight
  + Mixed Double Chow finish one tile closer than the Mixed Shifted Chows
  main plan; drawing 7 Characters brought an All Types + wind-fan alternative
  level with the winds-and-dragons main plan. These outputs came from actual
  engine evidence; no hand-specific recommendation exists in application code.

The existing main-plan call-restriction wording for an already-open Knitted
Straight needs a separate copy review under OPEN-WORK A16. The fallback
uses the restriction directly, without incorrectly asserting an already-open
hand must be closed. No scoring defect was changed or deferred here.

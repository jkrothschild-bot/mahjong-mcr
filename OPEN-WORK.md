# Open work — roll-up index

**Purpose:** one place to see everything deferred, across every area. Created 2026-08-07
after open UI/layout items were found stranded in dated `KICKOFF-phase*.md` files that
nothing pointed at any more.

## How this file works — read before editing

- **This is an index, not a backlog.** Where a live tracking section already exists, this
  file *links to it* and never restates its content. Copying an item here creates a second
  copy that will drift from the first. The rules/scoring backlog in
  `docs/rules/decisions.md § Open follow-up work` remains the authority for its own domain.
- **Section A is the exception** — those items have no other home, so they live here in
  full. If a §A item ever gets a proper home, replace it with a link.
- **Closing an item:** strike it through with `~~...~~` and a one-line reason plus date,
  matching the convention already used in `decisions.md § Open follow-up work`. Do not
  delete — the record of *why* something closed is worth more than the tidiness.
- **Adding an item:** if it belongs to rules/scoring, add it to `decisions.md` and link
  it here only if it needs cross-area visibility. Otherwise add to §A.

---

## The map — where each kind of open work is tracked

| Area | Authority | Status |
|---|---|---|
| Rules & scoring | `docs/rules/decisions.md § Open follow-up work` | Live, well maintained |
| Engine-wide Hand Coach audit | [Report and commands](docs/verification/engine-wide-coach-report.md), decisions.md #64 | Shared scored plans, physical-set scoring and repeatable generated-position audit; bounded-search and independent-validation limits are explicit. |
| Hand Coach Phase 3 | [Verification and remaining limits](docs/verification/phase3-report.md), decisions.md #65 | Completed coverage/method-attribution pass; owner resumed Phase 4. |
| Hand Coach Phase 4 | [Final update and limitations](docs/verification/phase4-report.md), decisions.md #66 | Scoring work sharing, measured refinement allowance and release validation. |
| Hand Coach beta preparation | [Beta readiness and device checklist](docs/verification/Beta-Readiness-Report.md), decisions.md #67 | Resolves provisional scoring rules and old unexplained comparisons; fresh automated evaluation and release checks. |
| Beta publication | [Release preparation and verification](docs/verification/Beta-Publication-Report.md) | Owner authorized main/Pages publication; retained beta device and presentation follow-ups are explicit. |
| Hand Coach advice wording | [Comparison policy and release checks](docs/verification/hand-coach-wording-report.md) | Exact ties, close alternatives, honour potential and incomplete coverage; existing search and scoring preserved. |
| Availability-aware Coach ties | [Policy and verification](docs/verification/availability-tie-report.md) | Availability and safety preferences within strategic ties; retained scoring structures stay protected. |
| Validation harness | `KICKOFF-validation-harness.md § What's actually still open` | Live, 5 items |
| Strategy Coach (Phase 10) | `KICKOFF-phase10-strategy-coach.md § State of play / resume here` | **Superseded 2026-09-06 by Hand Coach v1 (`docs/rules/decisions.md #58`) — read #58 first; the KICKOFF file's own ranking/credibility-gate work is removed, not resumable as written** |
| Hand Coach Phase 2 | `docs/rules/decisions.md #58/#59/#63 § Open follow-up work` | Five-structure pre-tenpai advice is implemented for Full MCR. Bounded score coverage, gameplay-outcome validation, and the existing three-shape bot policy remain open under #63. Earlier scorer fuzzing/1-shanten work and the opportunity-row compatibility gap remain tracked under #58. |
| Hand Coach Phase 2.1 verification | [Verification report](docs/verification/phase-2.1-report.md) | Focused Advice / Hand plan / Scoring / Safety presentation (Safety since removed, decisions.md #68); before/after screenshots, regression coverage and unchanged-analysis evidence. |
| UI acceptance gaps | `SPEC.md §5b` | Live, but see §C — partly stale |
| Product-level deferrals | `SPEC.md §11` | Live, coarse |
| Milestones | `PLAN.md §2` | M0–M6 and M8 complete, M7 ongoing |
| **UI / layout deferrals** | **§A below** | **New — these had no home** |
| **Cleanup sequence & lanes** | **§E below** | **Active — Phases 0-1 done; Phase 2 (A lane) done 2026-08-07, C lane not started** |
| **Found mid-cleanup, not worked** | **§F below** | **1 item (2026-08-08) — Dragon Pung undercounting** |
| Windows Playwright preview teardown | §D8 below | Closed during beta preparation: Vite API setup/teardown exits normally after all21 checks. |

---

## Beta release gates versus deferred enhancements (2026-12-28)

The authoritative current evidence and severity assessment are in
[Beta-Readiness-Report.md](docs/verification/Beta-Readiness-Report.md).
Scoring release findings (#11/#13, the17 residual comparisons and23 false
qualifications) are resolved under decisions.md #67. No additional search
budget, kong forecasting or win-rate optimisation is required for the beta.

**Owner acceptance remains open:** physical iPad touch/paint/input checks
(§A4/§A15) before claiming an iPad beta sign-off. Automated WebKit results
do not close that device gate. The report supplies a short checklist.

**Deferred enhancements:** bounded-search coverage/alternative-plan gaps and
gameplay-strength trials live in decisions.md § Open follow-up work;
board rendering investigation remains §A15. Other existing UI/product
deferrals below keep their own status and were not silently absorbed into
this release task. No deployment or publication is authorized here.

## A. UI & layout open work

### A21. Security hardening: owner steps and later work, 2026-12-29

- **Turnstile is built but off** until the owner completes the steps, in order, in
  `docs/product-shell-setup.md` § Turnstile on the account forms.
- **Row size limits** are drafted, not applied: `supabase/drafts/limit_client_json_sizes.sql`.
  They limit the size of a row, not how many rows someone can send.
- **"Delete my account"** is designed and its owner decisions are made, but it is not built:
  `docs/account-deletion-design.md`.
- **The GitHub Pages copy cannot send security headers**, so it can still be framed.
- **Email confirmation is off** in the live Supabase project (public settings, checked
  2026-12-29), so an account can be made with an address its owner never confirmed.

### A20. Safety tie-break may not be justified — found 2026-12-29

Between otherwise equal discards, the coach prefers the one with the lower safety rating and
sometimes says "visible-table safety evidence favours this discard"
(`strategy/availability-tie.ts`, `ready-hand.ts`, `pre-tenpai.ts`, `ReadyHandAdvice.tsx`).
That can rest on the same-suit signal, which did not separate risky tiles from others when
tested (`docs/rules/decisions.md` #68). Decide separately whether to remove the tie-break and
its message, or replace it with something that tests better. Changing it changes advice.

### A19. Seat labels are slightly clipped by the table edge — measured 2026-12-29

Each seat label extends 2-5px past the edge of the table and is clipped there, at all three
Playwright viewports; the player's own label at the bottom shows it most. The side labels
also overlap the edge of the bots' tiles by a few pixels. Neither depends on match totals:
both happen with totals off. Found while checking the match-total labels and deliberately
not fixed there. With totals on in `?occupancy=worst`, the longer label at the bottom
touches one more of the player's tiles on desktop and iPad portrait. See also §A3.

### A18. Persistent controls tip — known limits, 2026-12-29

The discard/arrange tip and its Hide tip / Show tip button (`hand/DiscardHint.tsx`) sit in
the 150px slot beside the hand. The owner's brief accepted these limits for now:

- **Small text on iPad portrait.** The board scales to about 0.81, so the 13px tip displays
  at about 10.5px (about 8px before this change). Larger text needs a wider slot, which
  would shrink the hand tiles.
- **Touch targets below 44px.** The same scaling makes Sort and the toggle about 35px high
  on iPad portrait and 41px on landscape (measured in Playwright's iPad Pro 11 profiles). Sort already had this problem; see also §A4.
- **`?occupancy=worst`.** Sort and the tip cover some of the left player's flowers, and the
  toggle covers more. The fixture (four kongs and all eight flowers at every seat) cannot
  occur in a real game. One left-hand player with four melds and most of the flowers can,
  but very rarely. `preview` (two melds, eight flowers) has no overlap.
- **`?occupancy=threeMelds`, iPad landscape.** The toggle slightly overlaps the edge of the
  wooden rack, but no tiles.

### A17. Verify live Supabase project availability — release observation, 2026-12-28

The authorized existing public-client configuration is now supplied to Pages
through Actions secrets. The release environment resolves GitHub and the
Supabase service domain, but the configured project's hostname fails DNS
resolution; a read-only auth-settings probe cannot connect. WebKit also
reports best-effort analytics requests failing access-control checks. Guest
play, offline recommendations and local save/resume remain operational.

Verify the project's active/paused/deleted status and authoritative project
URL in the owner's Supabase dashboard, then perform a real-account login and
cloud-save round trip. No test account was supplied, and frontend form checks
must not be reported as successful authentication. This is a service/device
beta follow-up; do not change scoring or suppress actual auth errors to hide it.

### A16. More specific fallback and equally good discard explanations — beta follow-up, 2026-12-28

The shipped Hand plan includes another supported plan and an “If the tiles
don’t come” pivot. Worker-unavailable/failed fallback keeps the same proposed
discard, visible counts and conditional scores across tabs. Close calls and
checked alternatives are shown without a win-probability claim. These paths
are implemented and regression-tested.

~~Give more specific pivots when partial search has not verified a second
plan.~~ Closed 2026-12-28 by the owner-requested fallback review: structural
proximity alone no longer recommends a pivot. One scored alternative is
shown only with a concrete draw that makes it competitive, including scoring
combinations within the same structure. Otherwise the fallback is omitted.
See [the policy and regression evidence](docs/verification/fallback-recommendation-report.md).

~~Explain exactly what each equally good ready-hand discard retains (beyond
generic close-call wording).~~ Closed 2026-12-29 by the owner-requested
[advice wording review](docs/verification/hand-coach-wording-report.md): exact
ties identify matching checked measures, and ready-hand comparisons show
each choice's retained tiles and live qualifying waits. Search budgets and
scoring/discard ranking remain unchanged.

Separate copy review identified during the fallback work: the main-plan
“Keep the hand closed” wording should distinguish Knitted Straight with an
already-declared group, where `claimInvalidates` means no further calls.
The new fallback states the call restriction directly; main-plan copy is
outside this fallback-selection change. Check that context before reusing
the main-plan closed-hand sentence elsewhere.

These were deferred inside phase KICKOFF files and never rolled up anywhere. Each is
recorded with its origin so the original reasoning stays reachable.

**Every item carries how it was verified. Read the tag before trusting the item.**

| Tag | Means |
|---|---|
| `[code-verified]` | Checked against the actual source tree on the stated date. |
| `[doc-only]` | Taken from a KICKOFF/SPEC claim. **Not** checked against source — may already be done. |

Nothing here has been checked against a passing build or test run. A green suite would not
settle most of these anyway: they are design-state questions ("was this decided?"), not
correctness questions ("does it work?"). Only code inspection or an owner decision closes them.

### A1. Edge-strip topology — deferred through three phases  `[code-verified 2026-08-07]`
Deferred in `KICKOFF-phase4-discard-overlay.md` ("will be re-decided afterwards, on the
wasted-space evidence"), still deferred in `KICKOFF-phase5-melds-backs.md` ("Edge strips,
wall border lanes, central discards. All deferred"). The stated precondition — the discard
overlay and melds both landing so the board could "be judged fresh" — has since been met.
**This is the oldest open UI decision and its own trigger condition has passed.** Either
re-decide it or record that the current topology is final.

Confirmed still open: no `edgeStrip`/`EDGE_STRIP` reference exists anywhere in
`packages/ui/src`.

### A2. Latest-discard overlay footprint  `[doc-only]`
"Unresolved through Step 1b and 1c" per `KICKOFF-phase3-step1d-final-model.md` line 80.
Carried across three consecutive steps without resolution. Verify whether phase 4's
overlay work incidentally settled it; if so, close it, if not it is still open.

### A3. Side seat label vs. side seat tiles at worst-case occupancy  `[code-verified 2026-08-07]`
`SPEC.md §5b` item 6. Well characterised: the seat identity band collides with that seat's
own tiles once the 3rd column opens (19+ tiles, i.e. 4 kongs or heavy flowers). Real fix
needs the side column and discard field re-budgeted together.

**⚠ The guard test SPEC.md claims does not exist.** §5b item 6 states it is "Pinned by
`stageLayout.test.ts`'s `side rail label vs. side seat tiles` so a change that makes it
reachable at a *common* tile count fails loudly." Verified 2026-08-07: no test of that name
exists anywhere in `packages/`. `stageLayout.test.ts`'s `seat identity bands ride the table
rail` block asserts band *placement* (rails, rotation, centring) and asserts nothing about
collision with side seat tiles at occupancy.

This is worse than an untracked item — it is a **claimed safety net that isn't there**, so
the risk reads as contained when it isn't. Either write the test §5b describes, or correct
§5b to stop claiming it. Do not close A3 on the strength of that sentence.

**Partial progress, 2026-08-07 (Phase 1, §E):** `SPEC.md §5b` item 6 no longer claims the
nonexistent test — corrected in place. **A3 itself stays open**: there is still no guard
against the collision, and the underlying layout defect is unfixed. Writing the actual test
is Phase 4 (C lane).

### A4. Touch-target verification on a real iPad  `[code-verified 2026-08-07]`
`SPEC.md §5b` item 3. **Still genuinely open.** There is no `44px` constant, no test, and no
recorded on-device check anywhere in the repo — only the requirement text in `SPEC.md:17`.
This is the one §5b item that code inspection cannot close, because it needs a physical
device. Given iPad Safari is a primary target, this is the highest-value §A item.

### ~~A5. Tile movement animations~~ — moved to §C, 2026-08-07
~~`SPEC.md §11` and `KICKOFF-phase8-live-wall.md`, deliberately post-MVP.~~ **Wrong — these
are shipped.** See §C4. This entry was written from `SPEC.md §11`'s text without checking the
source, and is exactly the error this index exists to prevent. Left in place, struck through,
as the worked example.

### A6. Bot-seat meld reporting  `[doc-only]`
`KICKOFF-phase9-human-melds.md` line 87 — deliberately reported "as a follow-up rather than
half-doing it." Scope not restated here; read that file's surrounding context.

### ~~A7. Base64-PNG tile-art re-assessment~~ ✅ closed 2026-08-07
~~`KICKOFF-phase2-2-hand-fit.md` line 101 asked to "re-assess whether the deferred
base64-PNG tile-art item is still worth a" pass.~~ Confirmed obsolete: tile art has since
been resolved via the vendored FluffyStuff set plus original flower artwork
(`THIRD_PARTY_LICENSES.md`); no `base64` or `data:image` reference exists in `packages/ui/src`.

### A8. Tile legibility at 200% zoom  `[doc-only]`
`KICKOFF-tile-legibility-phase2.md §2.4` deferred a re-assessment "after 2.1/2.2 with fresh
screenshots at 200% zoom." Ties to `SPEC.md §10`'s accessibility scaling and `PLAN.md` M7.
Verify whether that re-assessment ever happened.

### A10. Human's own wall→hand draw has no travel animation  `[code-verified 2026-08-07]`
The player's own draw pops in at rest instead of animating from the wall; every other
draw/discard/meld pairing animates correctly. Investigated during M8 and left unresolved on
explicit owner direction ("not critical") — a legitimate call, correctly recorded.

**Surfaced during Phase 1, and it had no index entry.** It was written up only inside
`PLAN.md §2`'s M8 narrative, which is exactly the burial pattern that stranded the
edge-strip topology (§A1) for three phases: a real deferral, honestly described, inside prose
nobody re-reads. Indexed here 2026-08-07. Still deliberately deferred — this entry changes
its visibility, not its priority.

*Process note: this is the first test of `CLAUDE.md`'s capture rule since it was added, and
the rule half-worked. The limitation was written down, but into a milestone description
rather than into this index or §F. "Written down somewhere" is not the bar; "linked from the
index" is.*

### A9. `docs/playtest-notes.md` is empty  `[code-verified 2026-08-07]`
`PLAN.md §4.5` names owner play-testing as "the one thing that can't be automated" and
directs feedback into this file per session. The file contains only its header — it has never
been used. **This is not a task so much as a gap in the validation strategy**: every other
channel in `PLAN.md §4` (fixtures, cross-validation, property tests, simulations) is running
hard, and the only human one is idle. Worth a deliberate decision either to start using it or
to drop it from `PLAN.md §4` rather than leaving it as notional coverage.

### A11. Board-level Playwright e2e coverage is absent  `[code-verified 2026-08-08]`
`packages/ui/e2e/board.spec.ts` (one test: navigate to `/`, assert the board and all four
seat-wind letters render) was removed on `feat/landing-auth-persistence` and replaced by
`product-shell.spec.ts` (guest start/reload/resume, Play Without Help, iPad-viewport landing/
account forms) — none of which exercise the board itself. Two independent reasons the old
test could no longer pass as written, not one: (1) `/` now renders the landing page instead of
the game, so `page.goto('/')` never reaches a board; (2) `getByTestId('board')` was already
stale before this branch started — the M8 game-stage rewrite (commit `73c586b`, 2026-07-29)
renamed that testid to `game-stage`, and `board.spec.ts` was last touched 2026-08-03 without
picking up the rename, so this assertion had likely been silently failing for days already,
independent of the shell work.

**This coverage is load-bearing elsewhere and its loss is not merely cosmetic:**
- `PLAN.md`'s M8 entry states the game-stage rewrite was "independently verified via
  Playwright across desktop/iPad viewports and all three `tileScale` presets" — that
  verification has no standing automated re-check now.
- `PLAN.md §3` defines the `ux-reviewer` subagent entirely around Playwright screenshots at
  desktop/iPad viewports.
- §A4 above (iPad touch-target verification, still open) has just lost its nearest automated
  proxy.

**Not fixed in this pass** (commit-organization/investigation task, `feat/landing-auth-
persistence`) — the right fix is to PORT the old assertions (navigate through the shell into a
game, then check the board renders and seat winds are visible with the current `game-stage`
testid), not to restore the file as-is (reason 2 would still fail it) or leave it silently
gone. Whoever picks this up should also decide whether a `data-testid="board"` alias is worth
keeping for e2e stability independent of internal rewrites, given this is the second time a
testid rename has silently broken a consumer.

### A12. `SPEC.md §8` names "tile size / zoom" as a player setting — no longer true  `[code-verified 2026-08-22]`
`SPEC.md §8` (Settings) still lists: "Bot speed; hint level; claim-timer on/off and duration;
sound on/off; color-blind-safe palette; **tile size / zoom**." As of the housekeeping pass that
hard-fixed tile scale, this is stale: `SettingsPanel.tsx` no longer renders a tile-size control
(the `Tile size` radiogroup and its `TILE_SCALE_LABELS` were removed), `useSettings.ts`'s
`DEFAULT_SETTINGS.tileScale` is fixed to `'large'`, and `loadSettings` now normalizes any
legacy persisted value — including a previously-valid `'normal'` — to `'large'` rather than
honoring it. `TileScale` survives only as an internal type consumed by tile-rendering code
(`tileStyles.ts`), never as user-configurable state. §8's "tile size / zoom" clause needs
removing or correcting; not done here — same convention as §C (docs corrected in place, dated,
once actually verified), but recorded here rather than edited directly per this pass's own
instruction not to touch `SPEC.md`.

### ~~A13. Strategy Coach now has a fourth tab, so the three-depth mapping docs are stale~~ — closed 2026-12-27
The owner's explicit Phase 2.1 brief establishes the four purposes. `CLAUDE.md` and `SPEC.md §6` now describe Advice / Hand plan / Scoring / Safety together (Safety removed 2026-12-29, decisions.md #68); see the verification report in the map above.

Historical finding `[code-verified 2026-08-22]`:
The owner-reviewed Route to Eight Points implementation adds an **8-point route** tab alongside
Best move / Hand plan / Tile safety. Two governing claims now need owner reconciliation in lane A:
`CLAUDE.md` says the Strategy Coach's three tabs map to the original nudge/options/tutor depth
levels, and `SPEC.md §6` likewise defines exactly three tabs as that mapping. The new tab is a
space/clarity decision rather than a fourth depth level, so neither claim accurately describes
the shipped tab shell. This implementation is not authorised to rewrite either governing file;
update both together once the owner chooses how the depth model should describe the fourth view.

### A15. Hand Coach WebKit board paint/input delay — measured 2026-12-27

See [Phase4 profiling and limitations](docs/verification/phase4-report.md#profiling-and-limitations).
~~Profile the scoring/worker/presentation delay~~ — completed in Phase4,
2026-12-27. Worker scoring is faster; a post-result WebKit pause remains
associated with board presentation. Physical iPad paint/input validation
and a rendering fix remain open; layout checks alone do not close this.
Beta preparation repeats desktop/WebKit and pending-tab checks, with results
and a physical-device checklist in the beta report. This remains a device
acceptance item; no tile-art replacement or unverified paint workaround was
introduced.

### A14. "Route" is overloaded between Best Move's shanten table and the 8-point tab's fan combinations — logged for lane C  `[code-verified 2026-08-22]`
Found during the same 2026-08-22 playtesting pass as A13/§F's Best-Move-vs-route-tab defect.
`BestMoveTab.tsx`'s "Routes" section (`<h4>Routes</h4>`, `aria-label="Route table"`, `hint.routeTable`)
lists **shanten SHAPES** (Standard / Seven Pairs / Thirteen Orphans — `computeBestMoveHint`'s
per-shape shanten/outs). The new 8-point route tab's routes are **FAN COMBINATIONS**
(`RouteToPointsResult`'s `candidates`/`selected`/`credibleSelected`). Same word, two genuinely
different concepts, both visible in the same Strategy Coach modal — reads as the same thing when
it isn't. Rename Best Move's section to something that doesn't collide, e.g. "Hand shapes."
**Lane C (Codex), not done here** — this was found mid-lane-A engine work (the tie-break
measurement in §F) and `packages/ui/src/hints/**` is explicitly Codex's territory this phase.

---

## B. Tracked elsewhere — pointers only

Do not restate these here; follow the link.

- **Rules & scoring backlog** — `docs/rules/decisions.md § Open follow-up work`.
  Currently: exclusion-citation backfill (~91 grandfathered pairs, low priority), two open
  rules questions from item #34(d) needing a `rules-lawyer` pass, a classifier peeling gap,
  one likely harness artifact, missing Appendix 4 re-verification, and fan-encyclopedia
  example hands. **Also (item #42, 2026-08-23): no Stage 3 (`fan-targets.ts`) estimator
  exists for any CHOW-based fan that can actually clear the 8-point minimum on its own —
  Pure Straight (28, 16pts), Three-Suited Terminal Chows (29, 16pts), Pure Shifted Chows
  (30, 16pts), Mixed Straight (39, 8pts), Mixed Triple Chow (41, 8pts). Named explicitly so a
  future pass doesn't build `estimateAllChows` (fan 63, only 2 points — can never carry a
  route alone) and call the gap closed.** **Also (item #44, 2026-08-23): no Stage 3 estimator
  for Thirteen Orphans either (fan 7, 88pts) — `flexibilityFeature` can never name it as a
  priced route, lower priority than the chow fans but named so it isn't rediscovered.**
  ~~**Also (item #47, 2026-09-05): a concealed-complete (never melded) Dragon Pung is invisible
  to the coach entirely**~~ — **done, item #49 (2026-09-05):** `estimateDragonTargets` now
  emits a `'locked'` fan-59 entry for every complete dragon regardless of meld status. The
  SEPARATE "Dragon Pung undercounting" item below (a second unit dropped once one fanId is
  already locked in) is unaffected and still open.
- **Validation harness** — `KICKOFF-validation-harness.md § What's actually still open` (5
  items, overlapping the above). Plus **Stage 2 CI integration, gating every push — specified,
  not started** (`CLAUDE.md`).
- **Phase 10 Strategy Coach** — `KICKOFF-phase10-strategy-coach.md § State of play`.
  Stage 2 (depth-2 evaluation) specified, not started, deprioritised behind Stage 3.
  ~~Stage 3 in progress: 5 of 10 families done, 5 remaining~~ **Stage 3's engine layer done,
  2026-08-07/08 (§E Phase 2, `feat/phase10-stage3`, not yet merged to `main`):** all 10
  families plus the `computeRouteToPoints` orchestration layer (CHANGE 3's tri-state warning
  contract) shipped and tested. Compatibility filtering went through two passes: an honor-axis
  check found 2026-08-07, then a review pass 2026-08-08 found a second, uncovered shape axis
  (Seven Pairs vs. any pung-requiring fan) and replaced both hardcoded checks with
  `fan-target-compatibility.ts` — an exhaustive, fixture-verified table over all 45 pairs among
  the 10 families. See the KICKOFF doc's own state-of-play notes for the three bugs found (two
  overcounting, one undercounting) across both passes.
  **Open, recorded 2026-08-08, not yet fixed:** `computeRouteToPoints` undercounts Dragon
  Pung (fan 59) — a locked-in partial pung silently blocks a legitimate further unit's
  candidate. See the KICKOFF doc's own note for the confirmed repro and proposed handling.
  **Fixed 2026-08-16, `code-verified`, on `feat/phase10-stage3` (still not merged):** the
  CHANGE 3 contract's `warning`/`reachesMinimum` booleans were derived ONLY from the 10-family
  greedy approximation, never from `computeHandPlan`'s tenpai-exact `bestCaseReachesMinimum` —
  `warning: true` could assert "cannot reach 8 points" on a hand that genuinely could (e.g.
  tenpai on a fan outside the 10 families). Replaced with an explicit
  `minimumPointsStatus: 'reachable' | 'currentWaitsFallShort' | 'unknown'` tri-state.
  **Review pass, same day, caught the first version's own precedence bug before merge:** it
  checked the inflated family estimate (`bestCaseTotal`) BEFORE the grounded tenpai-exact
  answer, so `||` short-circuited past a real `bestCaseReachesMinimum === false` and reported
  `'reachable'` anyway — coupled directly to the `bestCaseTotal`-inflation defect noted below.
  Corrected to exact-beats-estimate precedence (tenpai-exact answer checked first and treated
  as final whenever it exists; the family estimate is consulted only pre-tenpai). The negative
  state was also renamed from `'unreachable'` to `'currentWaitsFallShort'` — the field is
  derived from the hand's CURRENT waits only, and a tenpai hand can always be broken and
  rebuilt toward something bigger, so `'unreachable'` overclaimed a permanence it can't
  support. Five fixtures now cover all three states, including a dedicated precedence
  regression guard. Full account: see the KICKOFF doc's own state-of-play notes, dated
  2026-08-16 (two entries: the original fix, then the same-day review correction). Full engine
  suite green (562 tests), typecheck clean, `scoring/`/`win-detection.ts`/`exclusions.ts`
  untouched throughout.
  **`bestCaseTotal`-inflation defect (referenced above) fixed 2026-08-16, `code-verified`, own
  session, fresh branch off `main` (`feat/phase10-route-credibility`), docs/rules/decisions.md
  item #37.** Measured first via a NEW, committed self-play calibration harness
  (`validation/src/selfplay/`, its own commit before any production code changed, 2,000 hands):
  `bestCaseTotal >= 8` on 93.3% of pre-tenpai decision points, driven ~93% by three families
  (Seven Pairs 19, Half/Full Flush 22/50, All Simples/No Honors 68/76). Fixed via the owner's
  (c)+(d) decision — `bestCaseTotal` itself untouched; a new `crediblePointsTotal` field
  (per-family native-distance gate, thresholds picked by measured precision movement, not by
  feel) now drives `minimumPointsStatus` pre-tenpai instead. Reachable-rate corrected 93.3% ->
  46.6%. **Two follow-ups recorded, not fixed this pass:** the other 7 families still carry
  95.2% of what stays 'reachable' post-gate (not gated this pass, per explicit scope); and a
  separate, higher-priority gap in `computeWaits`/`waits.ts` — a hand already structurally
  complete but under the 8-point minimum (shanten -1) gets no exact answer at all, since
  `computeWaits` only computes anything at exactly shanten 0, so it falls back to the same
  fuzzy pre-tenpai estimate as any earlier-game hand for precisely SPEC §6's named "1-7 point
  dead zone" trap. Full account: KICKOFF doc's own dated section, decisions.md item #37. Full
  engine suite green (567 tests), typecheck clean across `engine`/`ui`/`validation`,
  `scoring/`/`win-detection.ts`/`exclusions.ts` untouched.
  **Still open, `doc-only`, restated 2026-08-16 (unchanged by the fix above):** Stage 3 covers
  10 of 81 fans — Pure Straight/Mixed Straight dropped in CHANGE 1, knitted shapes never added.
  See the KICKOFF doc's own coverage-gap note for the reasoning; not decided whether either
  belongs in a v2 pass.
  Still open: the UI panel that renders `computeRouteToPoints`'s output — engine-only so far.
  The 2000-seed self-play re-test remains parked.
- **M7 Polish (ongoing)** — `PLAN.md §2`: tile art finalisation, iPad touch tuning,
  accessibility scaling, colour-blind palette, save/resume.
- **Product deferrals** — `SPEC.md §11`: multiplayer, accounts, other rulesets, app-store
  packaging.

---

## C. Stale records — the docs say open, the code says done

Found 2026-08-07 by checking `SPEC.md §5b` against the actual source tree. These need the
*document* corrected, not new work. Verify each, then strike through in `SPEC.md §5b`
directly with a date, the same way item 1 already was.

- **§C1 — §5b item 2, bot-seat turn indicator.** Appears **done**: `Board.tsx:267` passes
  `isCurrentTurn` for every seat, and `Seat.tsx:232` renders it. *However* it renders as a
  text-colour change (emerald vs. neutral) on a small identity band — worth confirming that
  clears `SPEC.md §5a` item 1's two-second bar before striking it through, since a colour
  shift on small text is exactly the kind of thing that passes in code review and fails on
  a real screen. Also relevant to §5a's colour-blind requirement. **Owner judgment required
  — not closed by Phase 1** (§E). Still open as of 2026-08-07.
- **~~§C2 — §5b item 4, tile art licensing.~~ ✅ struck through in SPEC.md, 2026-08-07.**
  `THIRD_PARTY_LICENSES.md` documents the vendored FluffyStuff/riichi-mahjong-tiles set (CC0)
  with a commit pin.
- **~~§C3 — §5b item 5, missing flower/season assets.~~ ✅ struck through in SPEC.md,
  2026-08-07.** Eight original flower/season faces shipped, documented in
  `THIRD_PARTY_LICENSES.md`, with `FlowerTileFace.tsx` retained only as a fallback.
- **~~§C4 — tile movement animations.~~ ✅ corrected in SPEC.md, 2026-08-07.** The claim
  actually lives in **`SPEC.md §12`** (Movements), not §11 as first written here — §11 is the
  unrelated "Future (explicitly deferred)" product-scope list. `motion@^12.43.0` is a
  dependency; `Positioned.tsx` wraps `motion/react`; `layoutId` is threaded through
  `HandTiles.tsx`, `DiscardField.tsx`, `SeatLine.tsx` and `Board.tsx`; `App.tsx` honours
  `useReducedMotion`; `SettingsPanel.tsx` exposes a tile-animation toggle. §12 now says so.
  `PLAN.md §2` gained the M8 entry `HandTiles.tsx:120`'s comment referenced but that the
  milestone list itself never had.
- **~~§C5 — claim call-out tile naming regression.~~ ✅ fixed 2026-08-08.**
  `GameEventAnnouncement` now visibly renders the shared `describeAction()` wording,
  restoring actor, action, source and claimed-tile context while retaining the prominent
  announcement and sound.

Leaving these reading as open is not harmless — it is what makes a long-lived checklist stop
being trusted, and it inflates the apparent size of the remaining work.

**And the inverse, which is worse:** `SPEC.md §5b` item 6 claims a guard test that does not
exist (see §A3). Stale-open items inflate the apparent work; a stale *claimed protection*
deflates the apparent risk. When sweeping §5b, check both directions — that every item
marked open is still open, **and** that every safety net an item leans on actually exists.

---

## D. Process & tooling

### D1. `.gitattributes` — CRLF normalisation ✅ fixed 2026-08-07
Before the fix, `git status` reported 16 modified files that were pure line-ending churn
(2440 insertions against 2440 deletions; `git diff --ignore-all-space` empty). No
`.gitattributes` existed and `core.autocrlf` was unset.

**Why this mattered beyond tidiness:** "`git status` confirms only the expected files were
touched" is a standing stop-condition check in this project's session protocol. With 16 files
permanently showing as modified, that check returned noise, and at least one session report
described `git status` as clean when it was not. A verification step that always shows the
same false positive stops being read.

After applying `.gitattributes`, run once to renormalise:
```
git add --renormalize .
git commit -m "Normalise line endings via .gitattributes"
```

### ~~D2. 23 commits on `main` are unpushed~~ ✅ fixed 2026-08-07
~~`origin/main` is at `6df4c2b`; local `main` is at `8e75552`, 23 commits ahead.~~ Pushed:
`origin/main` now at `7680161` (25 commits — the original 23, plus the `.gitattributes` and
`OPEN-WORK.md`/`CLAUDE.md` commits that landed alongside it). Also folded in while pushing:
the landing-page spec is now tracked (owner confirmed it's the sole authoritative version —
the "two specs" concern below turned out to reference a file outside the repo, in a local
agent-session output directory, not a second in-repo spec).

### D3. Mockup baseline may be stale
`docs/Mockups/` contains `mahjong-seated-table-prototype-v6.html`, `-v7.html` and `-v8.html`
(all dated 2026-07-27). `CLAUDE.md` and `SPEC.md §5b`/§4 all name **v6** as "the current UI
baseline." Either v7/v8 were explored and rejected — in which case say so where v6 is named —
or the baseline moved and three documents are now pointing at the wrong file.

### D4. Keep this index current
See the new capture rule in `CLAUDE.md`. An index that is not updated at the moment work is
deferred becomes wrong faster than no index at all.

### D5. `PLAN.md`'s M8 Playwright-verification claim was not reproducible — corrected 2026-08-08
Same stale-claim class as `SPEC.md §5b` item 6 (a claimed safety net that isn't actually
there): M8's entry stated each of its four steps was "independently verified via Playwright
across desktop/iPad viewports and all three `tileScale` presets," phrased as a standing,
re-checkable fact. It described the one-off verification runs performed during the M8 session
itself accurately at the time, but `board.spec.ts` — the only board-level Playwright coverage
that could ever re-confirm it — had already gone stale from the M8 testid rename before this
milestone entry was even written up (§A11), then was removed entirely on
`feat/landing-auth-persistence`. `PLAN.md` now says so in place, dated, not just struck
through blind — see §A11 for the full two-cause account.

### ~~D6. `npm test` excludes Playwright e2e by construction~~ ✅ fixed 2026-08-08
~~`package.json`'s root `"test"` script is `npm run test --workspaces --if-present`, which for
`packages/ui` runs only its `"test"` script (`vitest run`). `"test:e2e"` (`playwright test`) is
a separate script the root `npm test` never touches.~~ Every "full suite green" report in this
project's history up to this point had excluded e2e by construction — this is exactly how
`board.spec.ts` stayed silently broken from the M8 testid rename (2026-07-29) until it was
deleted (2026-08-08) without anyone's `npm test` ever flagging it (§A11/§D5).

**Owner chose option 1 (fold e2e into the standard check).** Root `"test"` is now
`npm run test --workspaces --if-present && npm run test:e2e --workspace=@mahjong-mcr/ui
--if-present`. Two supporting changes made this self-sufficient rather than order-dependent:
`playwright.config.ts`'s `webServer.command` now chains `npm run build && npm run preview`
(previously just `preview`, which silently served a stale/absent `dist/` if nothing had built
it first) — so `test:e2e` no longer depends on a separate build step having already run, in CI
or locally. `.github/workflows/ci.yml` gained a `playwright install --with-deps chromium` step
(CI never needed browsers installed before, since it never ran e2e). Verified locally: full
`npm test` from repo root — 466 engine + 448 ui vitest tests, then 9 e2e tests (3 tests × 3
viewport projects) — all green, ~90s total added over the vitest-only baseline. `npm run
typecheck` unaffected.

This does not restore board-level e2e coverage itself — that remains open at §A11 — it only
means the NEXT time something like `board.spec.ts`'s drift happens, `npm test` will now
actually catch it instead of silently passing.

### D7. Known flaky test: `App.test.tsx` — "lets an administrator temporarily toggle a
full-board occupancy preview" (2026-09-07)

Fails intermittently ONLY when the full `packages/ui` vitest suite runs under real machine
contention (e.g. alongside the `packages/engine` suite in parallel, or generally when the
box is under load) — confirmed by re-running the same test alone (`npx vitest run --root
packages/ui -t "lets an administrator temporarily toggle a full-board occupancy preview"`)
immediately after a contended run failed it, passing cleanly every time. Not touched by, or
related to, the Hand Coach v1 work landed the same day (`docs/rules/decisions.md #58`) — it
failed the same way in isolated full-suite runs taken before that work started, and nothing
in its own file changed. No fix attempted: this is a timing/resource-contention flake in the
test itself (or its environment), not a product defect, and re-running alone is the correct
diagnostic step before assuming a real regression the next time it fails in a full-suite
report.

### ~~D8. Windows Playwright preview teardown stalled after passing tests~~ `[closed 2026-12-28]`

During Phase 2.1 verification, `npm test` passed 672 engine and 620 UI tests,
then all 21 Playwright checks reported `ok`. The runner remained alive after
the last test until the Vite preview child that this run started was stopped.
It then printed `21 passed (4.1m)` and the full command exited 0. The preview
process's termination also printed its own npm exit message; no test failed.
See [the verification report](docs/verification/phase-2.1-report.md).

Closed during beta preparation: Playwright global setup builds and owns the
Vite preview through its API and closes the HTTP server in teardown. A
single-Node shell launcher alone still reproduced the hang; direct API
ownership removed the Windows taskkill dependency. All21 desktop/WebKit
checks passed and the runner exited0 without manual termination. Assertions,
the build requirement and the full-suite E2E gate are preserved.

---

## E. Cleanup sequence (agreed 2026-08-07)

### The one rule that makes this work

**The list is frozen as of 2026-08-07.** Anything discovered during cleanup goes into §F
below and is **not worked** in this pass — unless it *blocks* the item in hand, in which case
say so explicitly before touching it.

This project's diversion mechanism is well evidenced: a session sets out to do X, finds a
real defect, and chases it. That instinct found 11 genuine engine bugs, so the answer is not
"stop chasing." The answer is that **finding and fixing are separate decisions**. Record
always; fix only what's in scope. §F is where the recording goes.

**Cleanup is finished when every item is struck through OR has an owner and a lane** — not
when everything is built. Several items below close by *deciding*, not by coding.

### Lanes

| Lane | Owner | Scope |
|---|---|---|
| **K** | Kevin | Anything needing a physical device, a product judgment, or a push |
| **C** | Codex | `packages/ui` — landing page, then UI items |
| **A** | Claude | `packages/engine` — scoring, rules, validation |

Lanes exist to keep two agents out of the same files. **Both lanes touch `SPEC.md`,
`PLAN.md` and this file** — that is where collisions will happen, so Phase 1 below gets them
correct *before* either agent starts.

### ~~Phase 0 — unblock~~ ✅ done 2026-08-07

1. ~~**Push the 23 commits** (§D2).~~ Done — see §D2.
2. ~~**Commit `.gitattributes`**, then renormalize.~~ Done. `git add --renormalize .` found
   nothing to renormalize (a prior session's fix already covered it, per the original §D1);
   the command's only effect was to catch a real, unrelated modified `CLAUDE.md`, which was
   committed separately on its own merits (the capture-rule addition, alongside adding
   `OPEN-WORK.md` itself).
3. ~~**Reconcile the two landing-page specs.**~~ Done — see §D2. Only one spec ever existed
   in-repo; it is now tracked (commit `7680161`).
4. ~~**Decide the branch discipline.**~~ Decided: `feat/phase10-stage3` created and pushed
   for lane A's next chunk (the remaining 5 Stage 3 families). `feat/landing-page` for lane C
   is Codex's to create when that work starts.

### Phase 1 — record corrections (A, one session, documents only, no code) — 4/4 agent items done 2026-08-07

**Agent-closeable — done:**

- ~~§C2, §C3 — strike through §5b items 4 and 5.~~ Done in `SPEC.md`.
- ~~§C4 — correct `SPEC.md §11`.~~ Done — the claim actually lived in `SPEC.md §12`, not §11
  (corrected in place, see §C4 above). `PLAN.md §2` gained the M8 entry.
- ~~§A7 — strike through.~~ Done above.
- ~~§A3 — correct `SPEC.md §5b` item 6's false guard-test claim.~~ Done — doc corrected;
  **A3 itself is still open** (see A3 above), only the false claim is resolved. Writing the
  actual test remains Phase 4, C lane.

**Owner judgment required — NOT closed by this pass, still open:**

- §C1 — bot turn indicator. The code half is already verified: `Board.tsx:267` passes
  `isCurrentTurn` for every seat and `Seat.tsx:232` renders it. But it renders as **text
  colour alone** (emerald vs. neutral) on a small identity band. Whether that answers
  `SPEC.md §5a` item 1 within two seconds is a judgment on a real screen, and colour-only
  encoding is precisely what §5a's colour-blind requirement exists to catch. An agent
  checking "is the prop passed?" will rubber-stamp this. **Kevin decides, on a device.**
  Prior expectation: it probably fails both bars and needs a non-colour cue.
- §D3 — v6 vs. v7/v8 mockup baseline. Kevin authored all three; only he knows whether v7/v8
  were rejected explorations or an unrecorded supersession.

Outcome: 4 items struck through (plus one, §5b item 1, already struck before Phase 1 started),
2 reassigned to K with a reason, zero production code touched, zero merge risk. Codex can
start the moment this lands.

### Phase 2 — split the lanes

**C:** landing page, against the single reconciled spec, on its own branch. Not started by
this session — Codex's lane.
**A:** ~~Phase 10 Stage 3 — the 5 remaining families... then the orchestration layer...~~
**Done, 2026-08-07/08, on `feat/phase10-stage3` (not yet merged to `main`).** All 5 remaining
families (All Pungs, Prevalent Wind, Seat Wind, All Simples, No Honors) plus
`computeRouteToPoints` (the CHANGE 3 orchestration layer) shipped with pairwise compatibility
filtering — see `KICKOFF-phase10-strategy-coach.md`'s own state-of-play notes for three real
bugs this filtering caught across two passes (exclusions.ts's table alone doesn't catch these;
it only covers pairs that could naively co-fire on a COMPLETE hand), replacing two hardcoded
axis-checks with `fan-target-compatibility.ts`'s exhaustive 45-pair table. One further bug
(Dragon Pung per-unit undercounting) found and recorded, deliberately not fixed this pass.
Full engine suite green (559 tests), typecheck clean, zero files touched under
`scoring/`/`win-detection.ts`/`exclusions.ts`.
**Still open, not this phase:** merging `feat/phase10-stage3` to `main`, and the actual UI
panel rendering `computeRouteToPoints`'s output (engine-only so far).

### Phase 3 — verification pass (A, small)

Resolve the three `[doc-only]` items — §A2, §A6, §A8 — to a known state. Each is a code read,
not a build. A5 is the reason this matters: a `[doc-only]` item was wrong.

### Phase 4 — remaining real work, one item at a time

**A (engine):** the two open rules questions needing a `rules-lawyer` pass; the
`classify_mismatch` peeling gap; seed `4009266348`; then the long tail — exclusion-citation
backfill (~91 pairs), validation Stage 2 CI gating, fan-encyclopedia example hands.

**C (UI):** §A1 edge-strip topology — its trigger condition passed three phases ago, so
either re-decide or record the current topology as final; then §A3's fix if the test showed
it reachable.

**K (only Kevin can):** §A4 iPad touch-target verification — needs a real device, and it is
the highest-value open UI item. §A9 — decide whether `docs/playtest-notes.md` starts being
used or comes out of `PLAN.md §4`. Neither of these can be delegated to an agent, and both
will sit forever if not named as yours.

**Not actionable, leave parked:** Appendix 4 re-verification (blocked on a better PDF ever
surfacing); the 2000-seed self-play re-test (only if Stage 2 reopens the question).

---

## F. Found during cleanup — deliberately NOT worked

Append here and keep going. Nothing in this section gets fixed during the cleanup pass; it is
triaged after §E completes. An empty section means the pass stayed in scope.

- ~~**Best Move contradicts the 8-point route tab in the same modal**~~ ✅ done, 2026-08-22.
  `computeBestMoveHint` was points-blind (`rankDiscards` tie-broke purely on ukeire/honor-
  flexibility/fixed type order, never consulting `estimateFanTargets`/`computeRouteToPoints`) —
  found live via a hand whose 8-point tab named All Pungs current with 7 Dots among its helpful
  tiles, while Best Move recommended discarding 7 Dots. Fixed with a route-aware tie-break
  (`routeAwareTieBreakValues`, `hints.ts`) inside `rankDiscards`' already-efficiency-tied group —
  efficiency still decides which discards are IN the group; a `minimumPointsStatus === 'unknown'`
  guard falls back to the old efficiency-only order rather than steering toward a route the
  engine won't vouch for. The justification-text half (`flexibilityFeature`'s "Keeps X alive"
  prose citing a route the recommended discard had itself fallen behind on) was fixed separately
  in the same session. **Full account — the two measurement passes, the disproven "wrong
  criterion at tenpai" hypothesis, the worst-case-vs-live-outs correction, and the by-product
  numbers from the shipped code — is `docs/rules/decisions.md` item #39; not duplicated here.**
- **`computeRouteToPoints` undercounts Dragon Pung** (found 2026-08-08, during Phase 2's
  compatibility-table fix — two other bugs found the same pass were fixed because they blocked
  the work in hand; this one wasn't and is deliberately deferred). Full account, confirmed
  repro, and proposed handling: `KICKOFF-phase10-strategy-coach.md` § State of play. Still
  open as of this merge (2026-08-08).
- ~~The claim call-out regression found here~~ ✅ fixed and closed as §C5 above, 2026-08-08
  (`feat/landing-auth-persistence`). Struck through rather than removed, per this section's own
  closing convention — the record of what was found and fixed is worth more than the tidiness.

---

## Explicitly not tracked here

- **Landing page, accounts, variant selection.** Planned separately and not part of any
  current milestone. `PLAN.md §6` warned against opening the multiplayer/public direction
  before M6; M6 is now complete, so it is legitimately openable — but it should enter
  `PLAN.md §2` as a milestone before it enters this index, not the other way round.

  ~~Note: an untracked `Mahjong Learning Game — Landing Page, Accounts & Saved Games
  Specification.md` already sits in the repo root, unversioned.~~ **Resolved — see §D2.**
  Now tracked as the sole authoritative spec (commit `7680161`); Codex builds against it.

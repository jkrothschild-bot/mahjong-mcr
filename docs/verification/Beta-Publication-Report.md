# Tested beta publication — 2026-12-28

The owner reviewed [Beta readiness](Beta-Readiness-Report.md) and explicitly
authorized committing the intended application changes, pushing to `main`,
creating a release tag and deploying through the existing Pages workflow.
Physical iPad acceptance remains beta work, rather than blocking publication.

Release tag: **`v0.1.0-beta.1`**. Published application:
https://jkrothschild-bot.github.io/mahjong-mcr/ . The annotated release tag
records the exact application commit and completed Actions run references;
[GitHub Actions](https://github.com/jkrothschild-bot/mahjong-mcr/actions)
provides the authoritative build/deployment status. This preparation record
is authored before the commit exists, so it does not invent a self-referential
commit hash or an unobserved deployment result.

## Included application work

- Shared offline five-structure Hand Coach, supported scoring plans, exact
  ready-hand decisions, focused Advice/Hand plan/Scoring/Safety tabs, public
  copy counts, stale-worker protection and the Phase4 performance work.
- Rulebook-supported scoring corrections, physical-set combination handling,
  mixed-kong values, concealed-pung completion, replacement events and their
  permanent regressions. The81-fan audit and comparison classifier remain.
- Existing legitimate learning/progression work: persistent Learning Path,
  Practice completion and another-hand flow, revised onboarding/help copy,
  landing presentation and their tests. Practice and Full MCR stay on one
  engine. No unrelated hint redesign or database migration was introduced.
- Relevant briefs, rules decisions, reproducible audit sources, text/JSON
  verification evidence and37 explicitly reviewed report-linked screenshots.

The starting branch was `main`,24 commits ahead of `origin/main` and zero
behind. Existing history is preserved through a normal fast-forward push;
no reset, rebase, squash or force-push is required.

## Exclusions and configuration

The copied545-file baseline tree, scratch archives/retired source under
`_to_delete`, old prompt/output scratch files, input-only interactive HTML,
downloaded rulebook/page imagery, intermediate output, duplicate captures,
local environment files and diagnostic bundles remain local. Nothing was
deleted to conceal it. `.gitignore` covers those generated/local paths;
the reviewed report images are explicitly added and remain tracked.

Credential-pattern scans of the intended files and outgoing24-commit history
found no private key/token matches. `.env.local` is not committed. After a
separate explicit owner approval, the existing public-client Supabase URL
and anon key were configured in GitHub Actions secrets, with values kept out
of source and logs. No service-role credential is used in the browser build.
The Pages build reads those settings and fails clearly if they are missing,
so a configuration omission cannot silently publish accounts as disabled.

CI and Pages use Node24, matching the tested major version. CI installs
Chromium **and WebKit**, as required by the existing iPad E2E projects.
The Windows E2E setup still builds, previews and closes through Vite's API.

The first remote CI run caught a Linux-font print-sheet overflow on all
three browser projects (3–14px beyond the fixed A4 page). A spacing-only
correction reserves room for wider font fallbacks: page/card padding and
grid gaps are reduced, with all81 fans, three pages, type sizes and tile
sizes retained. The existing strict overflow/footer/legibility assertions
remain, and an additional fallback-font check strengthens the same test.
This release fix changes printing only; no hint/scoring logic was modified.

The next remote run passed page-size checks but exposed footer overlap that
Windows Arial did not reproduce. An isolated Liberation Sans font probe
reproduced the Linux overlap in both browsers. The final correction gives
8-point cards three wider columns, tightens print-only heading/grid gaps,
and prevents the grid from flex-shrinking behind its footer. In the Linux-font
probe, pages2/3 now leave about36/14px before the footer. All original
containment protections remain; failures now report the offending geometry.
No diagnostic fonts or downloaded packages are included in the release.

## Publication verification

The release reran:

| Check | Result |
|---|---|
| Full `npm test` |731 engine +631 UI +21 E2E passed; one pre-existing opt-in self-play skip; process exited0 |
| `npm run typecheck` | Passed across workspaces |
| `npm run build` | Passed, including production worker and Pages404 fallback |
| Scoring audit, seed20261228 |1200 hands /4800 contexts, all81 fan paths including27 flower settlement checks; zero failures |
| Feasible method cross-check |3842 scenarios, zero unexplained/our-bug/ambiguity results;428 cited calculator differences and45 legal equal-point ties retained |
| Python classifier regressions |6 passed |
| Quick Coach recheck |11 positions, zero evidence errors or missed closer qualifying finish |

These reruns retain the earlier150-position deeper evaluation and its
documented bounded-search limits; no recommendation/scoring implementation
changed during publication preparation. [Publication validation data](beta-publication-validation.json)
retains the rerun summaries without copying generated hand-case bundles.

`packages/ui/scripts/verify-release.mjs` exercises the built/published app
through real guest UI: login-form availability, Full MCR's four Coach tabs,
Practice's three-tab objective, a real discard, save/reload consistency, and
the actual worker recalculating a changed legal tile distribution with all
network disabled. It uses isolated guest browser storage and submits no
login or signup. Run it from `packages/ui` with the published URL as its
argument. Authenticated cloud-save round trips require an available test
account; login-form/configuration checks are not claimed as such a login.
The configured Supabase project hostname currently fails DNS resolution from
the release environment, although GitHub and the provider service domain
resolve. WebKit reports associated non-blocking analytics network errors;
the probe records those separately from game exceptions. Live authentication
and cloud-save operation are **not verified**; OPEN-WORK A17 records the
project availability check needed during beta. No backend credential, account
or schema was changed to bypass that limitation.

## Requested presentation status

Fallback plans/pivots and a consistent worker-failure/unavailable fallback
are implemented and tested. Checked alternatives and close calls are shown.
More detailed explanations of what *equally good* ready-hand discards retain,
and richer pivots without a verified alternative, remain minor presentation
enhancements under [OPEN-WORK A16](../../OPEN-WORK.md). They do not delay
publication or justify another engine redesign.

Physical iPad touch/paint checks and the known WebKit board-presentation
pause remain documented in the readiness report and OPEN-WORK A4/A15.

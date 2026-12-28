# AGENTS.md — MCR Mahjong Mentor

Instructions for any coding agent working in this repository (Codex, Claude, or
otherwise). `CLAUDE.md` holds the same rules in full; this file exists so tools
that look for `AGENTS.md` find them too.

## Read before you write

1. **`docs/product-learning-strategy.md`** — why the app is shaped the way it is,
   and the deliberate **Learn → Practice Mahjong → Full MCR** progression. Read it
   before any structural, UX, or feature change, and before "simplifying" anything
   that looks redundant to an experienced Mahjong player. Its §11 records where the
   code currently diverges from that intent.
2. **`CLAUDE.md`** — the full non-negotiable rules (rules ground truth, tile
   artwork, discard-river grid, engine purity, scoring validation, deferred-work
   recording). Everything in it applies to every agent, not just Claude.
3. **`SPEC.md`** and **`PLAN.md`** — the specification and the current milestone.
   Work only on the milestone named in PLAN.md §2.
4. **`OPEN-WORK.md`** — the index of open work. Not a copy of it: follow its links
   to the authoritative section.

## The rules most often broken

- **Rules ground truth is `docs/rules/mcr_EN.pdf` ONLY.** Never implement a scoring
  rule from memory, and never justify an engine change solely by "it now matches
  PyMahjongGB" — cite the rulebook. An uncited change that makes both engines agree
  becomes permanently invisible to the cross-check. This has already happened once
  (`docs/rules/decisions.md` #32) and shipped.
  The owner explicitly authorized the 2014 CEJ Chinese text/worked examples
  for the 2026-12-28 beta scoring review; see decision #67 and
  `docs/rules/README.md` for that limited clarification. The citation and
  independent-validation requirements still apply.
- **Practice and Full MCR are rules modes over one engine**, not two games. Do not
  duplicate the engine, the board, the bots, or the scoring engine.
- **Keep Full MCR behaviour intact** when changing Practice, and vice versa.
- **Preserve beginner-oriented explanations** even where they look redundant.
- **`packages/engine` stays pure TypeScript** — no React/DOM imports, seeded RNG,
  fully serializable state.
- **Every tile has a stable unique ID** that persists from wall to hand to
  discard/meld. Move the same object between zone collections; never destroy and
  recreate it. This is what makes animation addable later.
- **Never auto-sort a hand in game logic.** Tile order is player-controlled client
  state.
- **Overflow is additive, never rescaling.** A region past its soft occupancy limit
  keeps its tile size and extends along its long axis. Layout never reflows
  mid-hand.
- **Nothing is deferred until it is written down** outside the session. Rules and
  scoring go to `docs/rules/decisions.md` § Open follow-up work; UI and layout to
  `OPEN-WORK.md` §A. Saying it in chat does not count.

## Risk-based local testing

Choose local checks by the highest-risk area touched. Do not run the root-level
full suite by default for every change, and do not skip a relevant test to save
time. GitHub CI still runs the full regression suite for each main push and pull
request; wait for required CI checks before considering a change release-ready.

- **Low risk:** wording, labels, help text, tooltips, colours, and CSS. Run the
  relevant component tests and visual checks. Typecheck the affected workspace
  where appropriate. Presentation-only changes do not need engine tests.
- **Medium risk:** UI behaviour, navigation, responsiveness, game controls, and
  presentation of hint results. Run affected UI unit tests and relevant browser
  tests, plus the affected workspace typecheck. Expand coverage when dependencies
  or shared components make it relevant.
- **High risk:** scoring, hint ranking, tile availability, winning-hand
  validation, game rules, persistence, authentication, and shared architecture.
  Run comprehensive relevant regression tests and the full local suite where the
  affected dependencies warrant it. Scoring changes still require all validation
  specified in `CLAUDE.md`.
- If a change crosses categories, use the highest applicable category. Inspect
  concise summaries first; open detailed logs when a check fails. Avoid rerunning
  successful checks whose inputs were not affected.

Before committing, review the complete diff and ensure no relevant check is red.
- Every scoring bug found becomes a permanent test fixture *before* it is fixed.
- Record any rulebook-ambiguity ruling in `docs/rules/decisions.md`.
- Keep `git status` clean of noise — it is part of the stop-condition report.

GitHub CI owns the full automated regression run. Do not duplicate it locally
for low- or medium-risk work unless the relevant tests or dependencies warrant
that coverage. Pages deployment must follow a successful CI run for the same
commit.

## When this file and the code disagree

The repository is the source of truth for **what exists**. These documents are the
source of truth for **intent**. If the code contradicts documented intent, say so
and flag the discrepancy — do not silently change either one to match the other.

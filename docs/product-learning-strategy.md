# Product & Learning Strategy — Mahjong (MCR)

**Status:** authoritative product-direction document
**Audience:** Claude, Codex, and any future contributor
**Read this before making structural, UX, or feature changes.**

---

## 0. How to use this document

This file records *why* the application is built the way it is. Several decisions
below look redundant or over-explained to someone who already knows Mahjong. They
are deliberate.

Rules of engagement:

1. **The repository is the source of truth for what exists.** This document is the
   source of truth for *intent*.
2. Inspect the current implementation before proposing structural change.
3. Do not revert recent work because it differs from an earlier version of the app.
4. Preserve the separation between **Practice** and **Full MCR** modes.
5. Do not duplicate the game engine or the scoring engine.
6. Keep Full MCR behaviour intact when simplifying Practice.
7. Preserve beginner-oriented explanations even where they seem obvious.
8. Reuse existing components and architecture where practical.
9. Avoid unrelated refactoring while working on a targeted feature.
10. If the code appears to contradict this document, **flag the discrepancy before
    changing anything**. Something described here may simply not be built yet — that
    is not evidence it was rejected.

---

## 1. Product direction

This is not only an MCR Mahjong game for experienced players.

The differentiator is that it should **teach a complete beginner how to play Mahjong
and progress them into full MCR play.**

The learning journey is:

```
Learn Mahjong  →  Practice Mahjong  →  Learn MCR Scoring  →  Full MCR
```

The gap between reading a tutorial and immediately being asked to construct an
8-point MCR hand was too large. Most of the recent work exists to close that gap.

**Governing principle: progressive disclosure.**

| Stage | Teaches |
|---|---|
| Tutorial | Terminology and mechanics |
| Practice | How to actually play and complete a standard hand |
| MCR Scoring Basics | A few practical ways to build toward 8 points |
| Full MCR | The 8-point strategic challenge |
| Hints & Help | Deeper information, on demand |

This is why some controls and help content intentionally differ by game mode.

---

## 2. Beginner tutorial / How to Play

The tutorial explains concepts experienced players take for granted:

- the three numbered suits
- Winds and Dragons as Honour tiles
- Chow, Pung, Kong and Pair — and what each group actually consists of
- drawing a tile, then choosing a tile to discard
- who starts
- how turns move between players
- claiming discarded tiles
- the basic structure of a Mahjong hand

Visual treatments help beginners understand *groups of tiles* rather than relying on
terminology alone.

> Do not remove a beginner explanation merely because the underlying mechanic already
> exists in the engine.

---

## 3. Help system

Help stays available during a game without permanently occupying board space. The
Help menu covers:

- How to Play
- Controls & Navigation
- MCR Scoring Basics *(Full MCR only — see §8)*

Introductory guidance must be revisitable whenever a player forgets something, rather
than appearing once at the start. This was a deliberate alternative to leaving large
instruction panels permanently visible around the board.

> **Exception (owner decision, Dec 2026):** a compact discard/arrange tip stays beside
> the hand until the player hides it. It uses space already reserved next to Sort.
> Other guidance remains on demand.

---

## 4. Controls and tooltips

Tooltips and help text exist because most controls are not self-explanatory to a
beginner. For example, **Tile Counts** must explain that it shows tiles already
visible on the board.

**Hint is not a simple hint button.** Depending on mode it covers:

- recommended discard
- hand plan
- route toward a winning hand
- route toward the MCR 8-point minimum
- a warning when an opponent is one tile away
- visible tile information
- improving tiles / outs where supported

> Do not reduce Hint's description to a generic "Get a hint".

---

## 5. Practice Mahjong mode

Practice mode bridges the tutorial and full MCR. The beginner learns to construct an
ordinary Mahjong hand without simultaneously learning MCR scoring strategy.

**The core Practice rule: make four groups and a pair. There is no 8-point minimum.**

### Architecture

Practice is **not** a second Mahjong implementation. Practice and MCR are *rules
modes* over one game, reusing the same:

- board
- wall
- dealing / game state
- turns
- Chow / Pung / Kong mechanics
- claims
- flowers / replacement tiles
- bots
- scoring engine (where appropriate)
- core engine logic

### Win rules

A standard four-groups-plus-a-pair hand may win in Practice even if its MCR score is
below 8.

Special structures that bypass four-groups-and-a-pair are **deliberately excluded**
from the initial Practice stage:

- Seven Pairs
- Thirteen Orphans
- Greater / Lesser Honors and Knitted Tiles
- any other structure that does not use the normal four-groups-and-a-pair format

These must continue to work normally in Full MCR.

Rationale: we do not tell a beginner "a Mahjong hand is four groups and a pair" and
then immediately let them win with Seven Pairs before the exception is explained.

A high-value pattern such as All Honours is fine in Practice **if** the winning hand
is structured as four valid groups plus a pair.

### Scoring is informational, not disabled

A completed Practice hand still goes through the existing scoring engine.

- **Practice:** the score is educational / informational.
- **Full MCR:** the score determines whether the 8-point requirement is met.

This enables end-of-hand messages such as:

> "Mahjong! You completed four groups and a pair. This hand scores 5 points under
> MCR. In a full MCR game you would need at least 8."

or

> "This hand scores 12 points and would also qualify in a full MCR game."

This is an intentional on-ramp into scoring.

---

## 6. Hint behaviour differs by mode

Hint does **not** share one objective across modes. This distinction is deliberate.

### Practice

Optimises: *How do I get closer to a legal four-groups-and-a-pair hand?*

May explain: recommended discard, completed groups, incomplete groups, whether a pair
exists, useful improving tiles.

It should **not** primarily tell the player how to reach 8 points.

### Full MCR

Optimises: *What is my best route to a legal hand worth at least 8 points?*

Retains hand plans, fan/scoring routes, discard advice and the other existing
analysis.

---

## 7. MCR Scoring Basics

Available in Full MCR mode; **deliberately not shown in Practice**, so the player can
concentrate on making a Mahjong hand before scoring is introduced.

It is a short visual beginner guide, not an attempt to teach all 81 MCR combinations.
Focus on practical patterns a beginner will actually use to reach 8:

| Pattern | Points |
|---|---|
| Mixed Triple Chow | 8 |
| Mixed Straight | 8 |
| All Pungs | 6 |
| Half Flush | 6 |
| Mixed Shifted Chows | 6 |
| All Types | 6 |

…plus smaller scoring elements that can push a valid 6-point plan past 8.

**Any example hand shown in the UI should be validated against the application's real
MCR scoring engine rather than a hand-assumed total.**

The guide answers: *"I know how to make a Mahjong hand. How do I start getting to
8 points?"* It does not replace the complete scoring reference.

---

## 8. Progression from Practice to MCR

Every learning stage is **optional**. Experienced players can go straight to Full
MCR; beginners can follow the recommended order and revisit any earlier stage.
Tutorial, the first completed Practice hand (win or draw, whoever wins), and
viewing the final MCR Scoring Basics page are lightweight completion milestones,
not locks or course requirements. Leaving a Practice hand early does not complete
that milestone.

A Practice hand scoring 8 or more is a natural teaching moment:

> "This hand would also have qualified in full MCR."

Practice results offer **Continue Learning** (the existing three-card Learning
Path) and **Practice Another Hand**. The in-game Learning Path control also returns
to that hub while preserving the current game. After Practice is completed, its
card remains available as **Practice Again**, and Learn MCR Scoring is recommended
until that stage is complete. Full MCR remains available throughout.

The Learning Path is addressable at `/play?learning=path`; closing the standalone
scoring guide returns there. Progress uses the existing local/cloud learning
timestamps, with no separate storage or forced unlocking.

> Do not introduce XP, levels, or forced unlocking unless specifically requested.

---

## 9. Initial dealing / setup presentation

The old presentation-only dealing animation and intermediate setup state were
**deliberately removed**.

The engine completes the authoritative deal before rendering — dealer order, primary
draws, flowers and replacement draws included. The app renders the authoritative
completed game state directly instead of reconstructing a temporary visual deal
sequence. Tests exist to prevent intermediate deal-state / full-wall flashes.

> Do not reintroduce the dealing-animation state unless specifically asked.

---

## 10. Board usability

Ongoing work on board clarity and usability:

- clear distinction between the human player's meld area and concealed hand
- board elements must not visually collide
- preserve space for **worst-case** discard layouts
- responsiveness on iPad / tablet
- no text overflowing buttons
- bot tiles must not overlap the human player's tiles

> When changing board layout, evaluate the worst-case game state, not an early-game
> screenshot. A layout tuned for a near-empty discard area is not done.

> **Match totals (owner decision, Dec 2026):** running totals are not shown on the table
> by default, because they don't help a learner choose a move. Full MCR shows them at the
> end of each hand, in Stats, and on the table if the player opts in. Practice does not
> show them.

---

## 11. Implementation status — verified 2026-08-23

Checked against the repository so this document doesn't overstate what exists.
Re-verify rather than trusting this table if it is stale.

| Area | Status |
|---|---|
| Practice as a rules mode | **Implemented.** `GameRulesMode = 'mcr' \| 'practice'` on `GameState`; `rulesModeOf()` in `moves.ts`. One engine, one board, one scoring engine. |
| Practice win = four groups + a pair only | **Implemented correctly.** `hasWinningStructure()` uses `decomposeHand()` in Practice vs `isWinningHand()` in MCR — and `isWinningHand` is the one that also accepts Seven Pairs / Thirteen Orphans / Honors-and-Knitted / knitted straights. The exclusion falls out of that split. |
| Practice waives the 8-point minimum | **Implemented.** `canDeclareWin()` short-circuits `wouldMeetMinimumToWin` in Practice. |
| Informational MCR score on a Practice win | **Implemented.** `ScoreScreen.tsx` shows "You completed four groups and a pair… scores N points under MCR", with the ≥8 "would also qualify" variant. |
| Practice results → Learning Path / another hand | **Implemented.** Continue Learning returns to the existing three-card hub; Practice Another Hand stays in Practice. Practice completion uses the shared timestamp after any finished hand, never an early exit. |
| Hint differs by mode | **Implemented.** `computeBestMoveHint(hand, context, rulesMode)` branches on Practice. |
| MCR Scoring Basics hidden in Practice | **Implemented.** Full MCR Help and the standalone Learning Mode entry reuse `McrScoringGuide`; Practice Help omits it. |
| Four-stage optional learning journey | **Implemented.** The Learning Mode page presents Learn Mahjong, Practice Mahjong, Learn MCR Scoring, and Play MCR without gating. |
| Lightweight learning milestones | **Implemented.** Guests use browser persistence; signed-in users use three timestamp fields on `profiles`, with guest progress merged on sign-in. |
| ~~**Dealing-animation state removed**~~ | ~~**Partially.** `game/initialDealPresentation.ts`, `board/InitialDealHands.tsx` and Board's `initialDealFrame` prop still exist with tests and no production caller.~~ **CLOSED 2026-08-23** — the three orphaned files were removed, `Board`'s `initialDealFrame` prop and the `data-initial-deal` / `aria-busy` attributes deleted, and `Board.test.tsx`'s frame test replaced with the opposite assertion (renders the authoritative dealt hand, never a 144-tile pre-deal wall). A comment on `BoardProps` records why the prop must not come back. |

The remaining gap is recorded here so the next contributor doesn't mistake it for
deliberate design.

### Reintroduction guards for §9

Three assertions now stand against the deal-animation state coming back. Keep them:

- `packages/ui/src/App.test.tsx` — a fresh game renders as the authoritative
  completed post-deal board, with no `data-initial-deal` attribute.
- `packages/ui/src/board/Board.test.tsx` — Board renders the dealt hand, never a
  full 144-tile pre-deal wall.
- `packages/ui/e2e/product-shell.spec.ts` — the same, end-to-end, at all three
  viewports.

## 12. Summary

The recent additions are not incidental feature growth. They are a deliberate effort
to turn the application from an MCR game into a beginner-friendly path for learning
MCR Mahjong. Treat that goal as a constraint on any change.

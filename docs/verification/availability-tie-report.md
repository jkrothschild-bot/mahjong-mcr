# Availability and safety tie-breaking — 2026-12-29

The existing scoring search, budgets and primary strategic comparator remain
unchanged. Within equal strategic and winning-method groups, the Coach now
prefers releasing an unused isolated honour with no unseen copies, then
preserves feasible individual honour pung value, then uses the existing
visible-table safety level. Ready-hand comparisons use safety only after all
three qualifying-copy totals tie. Safety is a heuristic, never a guarantee.

Pung values come from the existing rule-cited utility and are zero for this
preference unless the held and unseen copies can supply a pung. An honour
with one unseen copy can still form a pair, so it is not treated as dead.
These are development opportunities, not points earned or verified win odds.

Nearest verified qualifying targets across the candidates protect retained
tiles. Paired or grouped honours and all suited tiles are excluded from the
isolated-dead-honour preference. This preserves chow use, completed groups,
Thirteen Orphans and Honours and Knitted Tiles. Public unseen counts never
inspect hidden opponent hands or the wall. The UI explains exhausted suited
copies separately and displays the reason when a secondary preference wins.

Equal groups are sorted in their existing slots, preserving method-group
order and avoiding a non-transitive conditional sort comparator. Equal
strategic measures remain labelled as such even when secondary availability
or safety evidence favours one suggestion.

Regression tests cover every wind and dragon, pair versus pung availability,
retained honours, completed groups, suited tiles, public exhausted counts,
special structures and safety ordering. Existing search coverage and physical
iPad/authentication limitations remain as previously recorded; no scoring
rules or new search architecture are introduced.

Validation: typecheck passed; full suite passed 782 engine tests, 680 UI
tests and 21 existing Chromium/WebKit browser tests, with one pre-existing
opt-in self-play skip. Production build passed. The added ready-hand safety
fixture verifies identical offensive totals choose the lower heuristic risk
and that the explanation makes no safety guarantee.

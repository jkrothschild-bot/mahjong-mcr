# Hand Coach advice wording — 2026-12-29

Advice now distinguishes a preference among checked discards, exact ties in
the checked ranking measures, close alternatives and incomplete coverage.
Every exact tie is listed. Equality requires the actual comparator's distance,
robust/qualifying finishing-copy counts, complete-finish scarcity, scoring-plan
diversity and structural flexibility to match, with matching overall method
support. Different scoring plans or conditional final-tile support remain
explicit; equivalent ranking measures do not imply identical outcomes.

The comparator was moved unchanged into a shared comparison helper. Search,
budgets, scoring, plan order and existing honour-value tie-breaking were not
redesigned. Practice and Full MCR still use one offline engine, with no new
runtime service or network dependency.

## Educational wording

The generic retained-tile count has been replaced with evidence from scored
finishes: unused tiles, surplus copies, retained groups or the no-honours
requirement of checked All Chows plans. Useful draws exclude zero unseen
copies. Per-set pung potential comes from the existing rule-cited
`pungValueOf` utility, including its wind/dragon exclusions and registry
values. Advice distinguishes prevalent and seat winds, their combined value,
dragons and ordinary winds. It labels potential points as unearned, checks
whether enough unseen copies remain and separates pung routes from special
structures that cannot contain pungs.

Ready-hand ties match all three existing comparator totals: qualifying
copies, discard-win copies and self-draw copies. A disclosure explains each
choice's actual retained pairs/tiles and live qualifying waits. Method-limited
and exhausted alternatives are distinguished. Legal Hu still takes priority,
and the existing verified completion table remains intact.

The owner also explicitly included the already-uncommitted
[Hand Plan fallback work](fallback-recommendation-report.md) in this release.
That filter and its tests are preserved and validated with these changes.
The release review also corrects its method wording: a method verified for
every remaining final tile does not exclude another method that works for
some final tiles. Both directions have permanent regressions that failed
before the wording correction.

## Supplied regression

The permanent fixture contains the supplied 14-tile hand, East prevalent,
North seat, wall 85, opponent West pung and public South discard, preserving
all 144 physical tile IDs. Actual engine evidence recommends East and ties
North, Red and Green on every checked ranking measure; the nearest verified
qualifying finishes require four incoming tiles. Its first two plans use
All Chows with additional small fans and require self-draw. The displayed
next draws are 5 Bamboo and 8 Characters.

Representative actual wording includes:

> Discard East Wind.
>
> Green Dragon, Red Dragon, North Wind are equally effective alternatives by
> all checked ranking measures, including distance and useful finishing copies.
>
> The leading checked plans use All Chows, which uses no honours. All honours
> must eventually leave the hand for those plans; this discard starts that process.

Advice also names East's prevalent-wind role and North's seat-wind role,
explains that each of the four honours has 2-point individual pung potential,
preserves the self-draw condition and warns that unchecked finishes remain.
This is derived output, not a position-specific application rule.

## Validation

| Check | Result |
|---|---|
| `npm run typecheck` | Passed for engine, UI and validation workspaces. |
| Full `npm test` | 752 engine + 679 UI + 21 existing browser tests passed; one pre-existing opt-in self-play test skipped. |
| `npm run build` | Passed, including the production worker and Pages 404 fallback. |
| `node packages/ui/scripts/verify-discard-advice.mjs` | Six real App/worker checks passed in Chromium and WebKit at desktop, iPad and narrow viewports, with external HTTP blocked. |

The supplied-hand Advice content fits within 495px without scrolling on
desktop and 1024×768 iPad viewports in both browsers. Panel/content horizontal
overflow is zero, tabs remain 44px high, and all four tabs retain East as the
proposed discard. Narrow screens use vertical scrolling without clipping.
Reviewed captures and raw measurements remain local under
`.hand-coach-wording.local/browser/`.

Regression coverage includes the supplied hand, suited ties, close metrics,
all wind-value contexts, special hand structures, different scoring plans,
conditional and asymmetric winning methods, dead copies, legacy payloads and
limited search. The full suite preserves scoring fixtures and legal
eight-point win checks. An initial concurrent run timed out waiting for an
administrator control; the separate UI rerun and final full run both passed
without changing that test or weakening its assertions.

The paired [performance/evidence sample](hand-coach-wording-performance.json)
compares six positions with 18 warm samples per version, alternating engine
order. Every analysis field other than the enhanced comparison object was
byte-identical across all 18 pairs. Median analysis time was 1118.7 ms before
and 1104.6 ms after; per-position medians differed by approximately 4% or less.
Aggregate p95 increased from 1687.5 to 1943.2 ms because of one retained knitted
sample; that tail result is not concealed or treated as proof of improvement.
The selected desktop sample found no systematic material regression and does
not establish device latency or game strength.

## Limits and release tracking

Checked ties are not a proof of optimal play, equal eventual scores, equal
defensive safety or equal win probability. Bounded generation/scoring can
change the recommendation as more evidence arrives. Potential pung points
can be excluded by the eventual whole hand. Public unseen copies may be held
by opponents. Existing search/strength limits remain under rules decisions
#63–#67; no new scoring or search work is deferred by this wording change.

The existing main-plan call-restriction copy for an already-open Knitted
Straight remains recorded under OPEN-WORK A16. Physical iPad acceptance and
the live authentication/cloud-save availability check remain A4/A15/A17;
emulated browser checks do not close them. Narrow screens retain the existing
vertical Coach scrolling behavior.

The GitHub commit and its Actions runs are the authoritative publication
record; deployment and published smoke-test results are reported only after
they are observed.

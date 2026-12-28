#!/usr/bin/env python3
"""KICKOFF-validation-harness.md Stage 1's Python half: reads every
validation/cases/<seed>.json file this run's `npm run generate` produced,
re-scores each hand with PyMahjongGB, and compares against the TypeScript
engine's own scoreHand output already recorded in the case file.

Compares at TWO levels, reported separately (1c):
  - total basicPoints
  - the exact fan multiset (by name, via fan-map.json's join table)

Known, cited divergences (docs/rules/decisions.md rulings the harness
correctly predicts every time) are read from validation/allowlist.py and
excluded from the "unexplained mismatch" tally — but always counted and
reported, never silently dropped. See run_report()'s output and README.md
for the exact command.
"""
from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from MahjongGB import MahjongFanCalculator

from allowlist import Classification, classify_mismatch

HERE = Path(__file__).parent
FAN_MAP_PATH = HERE / "fan-map.json"
CASES_DIR = HERE / "cases"


def load_fan_map() -> tuple[dict[int, str], dict[str, int], dict[int, int]]:
    data = json.loads(FAN_MAP_PATH.read_text(encoding="utf-8"))
    entries = data["entries"]
    id_to_pmgb = {e["id"]: e["pymahjonggbName"] for e in entries}
    pmgb_to_id = {e["pymahjonggbName"]: e["id"] for e in entries}
    id_to_points = {e["id"]: e["ourPoints"] for e in entries}
    if len(id_to_pmgb) != 81:
        raise SystemExit(f"fan-map.json must have 81 entries, has {len(id_to_pmgb)}")
    return id_to_pmgb, pmgb_to_id, id_to_points


ID_TO_PMGB_NAME, PMGB_NAME_TO_ID, ID_TO_POINTS = load_fan_map()

# §3.8.1 p.17 and App.1 p.39 give one melded plus one concealed kong six
# points. Our scorer records this as fan 57's mixedKongs variant while the
# official registry retains 81 IDs. Compare PyMahjongGB's named combination
# directly, without the prior normalization that hid the three-point gap.
PYMAHJONGGB_COMBO_KONG_FAN_NAME = "Concealed Kong and Melded Kong"


@dataclass
class CaseResult:
    seed: int
    label: str
    our_points: int
    pmgb_points: int
    our_fans: Counter
    pmgb_fans: Counter
    error: str | None = None

    @property
    def points_match(self) -> bool:
        return self.error is None and self.our_points == self.pmgb_points

    @property
    def fans_match(self) -> bool:
        return self.error is None and self.our_fans == self.pmgb_fans


def our_fans_as_names(fan_matches: list[dict[str, Any]]) -> Counter:
    counter: Counter = Counter()
    for m in fan_matches:
        name = PYMAHJONGGB_COMBO_KONG_FAN_NAME if m.get("variant") == "mixedKongs" else ID_TO_PMGB_NAME.get(m["fanId"])
        if name is None:
            raise SystemExit(f"our fanId {m['fanId']} is not in fan-map.json — map is not total")
        counter[name] += m["count"]
    return counter


def translate_pmgb_result(result: tuple) -> list[tuple[int, int, str]]:
    """Returns PyMahjongGB fan triples with its mixed-pair value intact."""
    out: list[tuple[int, int, str]] = []
    for fan_point, cnt, _name_zh, name_en in result:
        out.append((fan_point, cnt, name_en))
    return out


def pmgb_fans_as_names(normalized: list[tuple[int, int, str]]) -> Counter:
    counter: Counter = Counter()
    for _fan_point, cnt, name_en in normalized:
        if name_en not in PMGB_NAME_TO_ID and name_en != PYMAHJONGGB_COMBO_KONG_FAN_NAME:
            raise SystemExit(
                f"PyMahjongGB returned fan name {name_en!r} which is not in fan-map.json's 81 entries — "
                "map is not total (KICKOFF-validation-harness.md 1c)"
            )
        counter[name_en] += cnt
    return counter


def score_one(case: dict[str, Any]) -> CaseResult:
    p = case["pmgb"]
    pack = tuple(tuple(x) for x in p["pack"])
    hand = tuple(p["hand"])
    try:
        result = MahjongFanCalculator(
            pack=pack,
            hand=hand,
            winTile=p["winTile"],
            flowerCount=p["flowerCount"],
            isSelfDrawn=p["isSelfDrawn"],
            is4thTile=p["is4thTile"],
            isAboutKong=p["isAboutKong"],
            isWallLast=p["isWallLast"],
            seatWind=p["seatWind"],
            prevalentWind=p["prevalentWind"],
            verbose=True,
        )
    except Exception as e:  # noqa: BLE001 - PyMahjongGB raises bare strings/TypeError
        return CaseResult(case["seed"], case["label"], case["ours"]["basicPoints"], -1, Counter(), Counter(), error=str(e))

    normalized = translate_pmgb_result(result)
    pmgb_fans = pmgb_fans_as_names(normalized)
    pmgb_points = sum(fan_point * cnt for fan_point, cnt, _name_en in normalized)
    our_fans = our_fans_as_names(case["ours"]["fanMatches"])
    return CaseResult(case["seed"], case["label"], case["ours"]["basicPoints"], pmgb_points, our_fans, pmgb_fans)


def iter_cases(cases_dir: Path):
    files = sorted(cases_dir.glob("*.json"))
    if not files:
        raise SystemExit(f"No case files in {cases_dir} — run `npm run generate --workspace=@mahjong-mcr/validation` first")
    for path in files:
        payload = json.loads(path.read_text(encoding="utf-8"))
        for case in payload["cases"]:
            yield case


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cases-dir", default=str(CASES_DIR))
    parser.add_argument("--json-report", default=None, help="also write a machine-readable report to this path")
    args = parser.parse_args()

    cases = list(iter_cases(Path(args.cases_dir)))
    results = [score_one(c) for c in cases]

    total = len(results)
    points_mismatches = [r for r in results if not r.points_match]
    fan_mismatches = [r for r in results if not r.fans_match]
    any_mismatch = [r for r in results if not (r.points_match and r.fans_match)]

    by_category: dict[str, list[tuple[CaseResult, Classification]]] = {"their_bug": [], "ambiguity": [], "our_bug": [], "equivalent": []}
    inputs = {(c["seed"], c["label"]): c for c in cases}
    unexplained: list[CaseResult] = []
    for r in any_mismatch:
        entry = classify_mismatch(r.our_fans, r.pmgb_fans, r.our_points, r.pmgb_points, inputs[(r.seed, r.label)])
        if entry is not None:
            by_category[entry.category].append((r, entry))
        else:
            unexplained.append(r)

    fans_covered = set()
    for r in results:
        fans_covered.update(r.our_fans.keys())
    fan_ids_covered = sorted(set(57 if n == PYMAHJONGGB_COMBO_KONG_FAN_NAME else PMGB_NAME_TO_ID[n] for n in fans_covered))
    all_ids = set(range(1, 82))
    uncovered = sorted(all_ids - set(fan_ids_covered))

    print("=== KICKOFF-validation-harness.md Stage 1 comparison report ===")
    print(f"hands compared: {total}")
    print(f"points mismatches: {len(points_mismatches)} ({len(points_mismatches) / total:.1%})")
    print(f"fan-multiset mismatches: {len(fan_mismatches)} ({len(fan_mismatches) / total:.1%})")
    print(f"  - their_bug (PyMahjongGB-specific, allowlisted): {len(by_category['their_bug'])}")
    print(f"  - ambiguity (docs/rules/decisions.md provisional ruling): {len(by_category['ambiguity'])}")
    print(f"  - equivalent (verified equal-point winning-tile allocation): {len(by_category['equivalent'])}")
    print(f"  - our_bug (confirmed, fixture committed, fix pending — see citations): {len(by_category['our_bug'])}")
    print(f"  - UNCLASSIFIED (needs triage): {len(unexplained)}")
    print(f"fans exercised (>=1 hand): {len(fan_ids_covered)}/81")
    if uncovered:
        names = [ID_TO_PMGB_NAME[i] for i in uncovered]
        print(f"NOT exercised: {uncovered}")
        for i, n in zip(uncovered, names):
            print(f"    {i}: {n}")

    our_bug_citations = Counter(c.citation for _r, c in by_category["our_bug"])
    if our_bug_citations:
        print("\n--- our_bug breakdown (fixture already committed, fix is separate follow-up work) ---")
        for citation, count in our_bug_citations.most_common():
            print(f"  {count:4d}x  {citation}")

    if unexplained:
        print("\n--- UNCLASSIFIED mismatches (need triage) ---")
        for r in unexplained[:50]:
            print(f"seed={r.seed} label={r.label} ours={r.our_points} pmgb={r.pmgb_points}")
            print(f"    ours only: {dict(r.our_fans - r.pmgb_fans)}")
            print(f"    pmgb only: {dict(r.pmgb_fans - r.our_fans)}")

    if args.json_report:
        report = {
            "total": total,
            "pointsMismatches": len(points_mismatches),
            "fanMismatches": len(fan_mismatches),
            "theirBug": len(by_category["their_bug"]),
            "ambiguity": len(by_category["ambiguity"]),
            "equivalentTies": len(by_category["equivalent"]),
            "classificationDetail": [
                {"seed": r.seed, "label": r.label, "category": c.category, "citation": c.citation,
                 "ours": r.our_points, "pmgb": r.pmgb_points}
                for entries in by_category.values() for r, c in entries
            ],
            "qualificationDisagreements": [
                {"seed": r.seed, "label": r.label, "ours": r.our_points, "pmgb": r.pmgb_points}
                for r in results if r.error is None and (r.our_points >= 8) != (r.pmgb_points >= 8)
            ],
            "ourBug": len(by_category["our_bug"]),
            "ourBugBreakdown": dict(our_bug_citations),
            "unclassified": len(unexplained),
            "fansCovered": fan_ids_covered,
            "fansUncovered": uncovered,
            "unclassifiedDetail": [
                {
                    "seed": r.seed,
                    "label": r.label,
                    "ours": r.our_points,
                    "pmgb": r.pmgb_points,
                    "oursOnly": dict(r.our_fans - r.pmgb_fans),
                    "pmgbOnly": dict(r.pmgb_fans - r.our_fans),
                }
                for r in unexplained
            ],
            "ourBugDetail": [
                {
                    "seed": r.seed,
                    "label": r.label,
                    "ours": r.our_points,
                    "pmgb": r.pmgb_points,
                    "oursOnly": dict(r.our_fans - r.pmgb_fans),
                    "pmgbOnly": dict(r.pmgb_fans - r.our_fans),
                    "citation": c.citation,
                }
                for r, c in by_category["our_bug"]
            ],
        }
        Path(args.json_report).write_text(json.dumps(report, indent=2), encoding="utf-8")

    return 1 if unexplained or by_category["our_bug"] else 0


if __name__ == "__main__":
    sys.exit(main())

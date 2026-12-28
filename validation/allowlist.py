"""Cited, point-checked differences; unknown residuals always fail the audit.

The broad concealment/last-discard ambiguity families were removed after the
2014 examples resolved decisions #11/#13 (decision #67). Equal totals alone
never justify classification: wait ties require a real winning-tile allocation.
"""
from __future__ import annotations
from collections import Counter
from dataclasses import dataclass

@dataclass(frozen=True)
class Classification:
    category: str
    citation: str

OUR_BUG_FAMILIES: list[tuple[str, frozenset[str]]] = []
FULLY_CONCEALED_SHAPES = {"Nine Gates", "Seven Shifted Pairs", "Thirteen Orphans", "Four Concealed Pungs", "Seven Pairs", "Lesser Honors and Knitted Tiles", "Greater Honors and Knitted Tiles"}
WAIT_NAMES = {"Single Wait", "Closed Wait", "Edge Wait"}

def _terminal_double_pungs(case: dict) -> int:
    p = case.get("pmgb", {})
    types = Counter(p.get("hand", []) + [p.get("winTile")])
    pungs = {tile for tile, count in types.items() if count >= 3}
    pungs.update(pack[1] for pack in p.get("pack", []) if pack[0] in {"PENG", "GANG"})
    return sum(max(0, sum(f"{suit}{rank}" in pungs for suit in "WTB") - 1) for rank in (1, 9))

def _legal_wait_variant(case: dict, reference: Counter, points: int) -> bool:
    from compare import our_fans_as_names
    winner = case.get("winningTileType")
    if not winner:
        return False
    for candidate in case.get("alternatives", []):
        if candidate.get("basicPoints") != points:
            continue
        fans = our_fans_as_names(candidate["fanMatches"])
        if fans == reference:
            return True  # A different actual decomposition, not only a wait allocation.
        removed, added = fans - reference, reference - fans
        if sum(removed.values()) != 1 or sum(added.values()) != 1:
            continue
        if not (set(removed) | set(added)) <= WAIT_NAMES:
            continue
        decomposition = (candidate.get("winningShape") or {}).get("decomposition") or {}
        possible = set()
        if decomposition.get("pair") == winner:
            possible.add("Single Wait")
        for group in decomposition.get("sets", []):
            if group.get("type") != "chow":
                continue
            tiles = group.get("tiles", [])
            if len(tiles) != 3:
                continue
            if tiles[1] == winner:
                possible.add("Closed Wait")
            if (tiles[0][1:] == "1" and tiles[2] == winner) or (tiles[0][1:] == "7" and tiles[0] == winner):
                possible.add("Edge Wait")
        if set(added) <= possible:
            return True
    return False

def classify_mismatch(our_fans: Counter, pmgb_fans: Counter,
                      our_points: int | None = None, pmgb_points: int | None = None,
                      case: dict | None = None) -> Classification | None:
    if our_points is None or pmgb_points is None:
        return None
    reference = pmgb_fans.copy()
    expected = pmgb_points
    citations = []
    shared = our_fans.keys() & reference.keys()
    if shared & FULLY_CONCEALED_SHAPES and our_fans["Fully Concealed Hand"] == 1 and not reference["Fully Concealed Hand"]:
        # Last Tile Draw / Out with Replacement suppress plain Self-Drawn
        # on the reference side, but do not suppress Fully Concealed Hand.
        self_drawn = reference["Self-Drawn"]
        if self_drawn not in (0, 1) or not case or not case.get("pmgb", {}).get("isSelfDrawn"):
            return None
        reference.subtract({"Self-Drawn": self_drawn})
        reference.update({"Fully Concealed Hand": 1})
        expected += 4 - self_drawn
        citations.append("decisions #32/#67: explicit Fully Concealed Hand combination in fan table")
    if "Two Concealed Kongs" in shared:
        expected += 2 * reference["Two Concealed Kongs"]
        citations.append("decision #21: fan 48 eight points, not six; 2014 App.1 p.100")
    if "Concealed Kong and Melded Kong" in shared:
        expected += reference["Concealed Kong and Melded Kong"]
        citations.append("decision #62: mixed kongs six points; 2006 App.1 p.39")
    if "Nine Gates" in shared:
        for name, value in (("Pung of Terminals or Honors", 1), ("No Honors", 1)):
            if reference[name] and not our_fans[name]:
                expected -= reference[name] * value
                reference.pop(name)
                citations.append("decision #67: Nine Gates exclusions, 2014 App.1 p.71 and Non-Repeat")
    if "All Terminals" in shared and case:
        missing = our_fans["Double Pung"] - reference["Double Pung"]
        if missing > 0 and _terminal_double_pungs(case) == our_fans["Double Pung"]:
            reference.update({"Double Pung": missing})
            expected += 2 * missing
            citations.append("decision #67: 2014 All Terminals example adds Double Pung twice, p.74")
    reference = +reference
    if expected != our_points:
        return None
    if reference == our_fans and citations:
        return Classification("their_bug", "; ".join(citations))
    if case and _legal_wait_variant(case, reference, our_points):
        citations.append("decision #67: equal-point legal winning-tile allocation; 2014 §3.9.1.5 Freedom to Choose the Highest Points")
        return Classification("their_bug" if len(citations) > 1 else "equivalent", "; ".join(citations))
    return None

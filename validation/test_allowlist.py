"""Protect the audit against hiding unknown differences behind known ones."""
import unittest
from collections import Counter
from allowlist import classify_mismatch


class ClassifierTests(unittest.TestCase):
    def test_known_point_difference_must_explain_entire_total(self):
        fans = Counter({'Two Concealed Kongs': 1})
        self.assertEqual(classify_mismatch(fans, fans, 8, 6).category, 'their_bug')
        self.assertIsNone(classify_mismatch(fans, fans, 10, 6))

    def test_no_remaining_concealment_or_last_discard_ambiguity_allowlist(self):
        for name, points in [('Two Concealed Pungs', 2), ('Out with Replacement Tile', 8)]:
            self.assertIsNone(classify_mismatch(Counter({name: 1}), Counter(), points, 0))

    def test_equal_total_is_not_sufficient_evidence(self):
        self.assertIsNone(classify_mismatch(Counter({'Single Wait': 1}), Counter({'Closed Wait': 1}), 1, 1))

    def test_wait_allocation_requires_the_actual_winner_in_a_real_group(self):
        case = {'winningTileType': 'C2', 'alternatives': [{'basicPoints': 1,
                'fanMatches': [{'fanId': 79, 'count': 1}],
                'winningShape': {'decomposition': {'pair': 'C2', 'sets': [
                    {'type': 'chow', 'tiles': ['C1', 'C2', 'C3']}]}}}]}
        ours, theirs = Counter({'Single Wait': 1}), Counter({'Closed Wait': 1})
        self.assertEqual(classify_mismatch(ours, theirs, 1, 1, case).category, 'equivalent')
        case['winningTileType'] = 'D2'
        self.assertIsNone(classify_mismatch(ours, theirs, 1, 1, case))

    def test_known_difference_does_not_hide_unknown_fan_or_points(self):
        ours = Counter({'Seven Pairs': 1, 'Fully Concealed Hand': 1, 'No Honors': 1})
        theirs = Counter({'Seven Pairs': 1, 'Self-Drawn': 1})
        case = {'pmgb': {'isSelfDrawn': True}}
        self.assertIsNone(classify_mismatch(ours, theirs, 29, 25, case))
        self.assertIsNone(classify_mismatch(ours, theirs, 28, 25, case))

    def test_all_terminals_double_pung_needs_physical_support(self):
        ours = Counter({'All Terminals': 1, 'Double Pung': 2})
        theirs = Counter({'All Terminals': 1})
        self.assertIsNone(classify_mismatch(ours, theirs, 68, 64, {'pmgb': {}}))
        case = {'pmgb': {'hand': ['W1']*3 + ['B1']*3 + ['T1']*3, 'pack': [], 'winTile': 'W9'}}
        self.assertEqual(classify_mismatch(ours, theirs, 68, 64, case).category, 'their_bug')


if __name__ == '__main__':
    unittest.main()

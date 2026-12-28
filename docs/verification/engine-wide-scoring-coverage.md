# 81-fan scoring and planning coverage

Implementation paths were checked against the scorer detector maps. Test references below are source evidence, not a claim that every fan interaction is exhaustively verified. The independent 1200-case sample awards fans1–80; flowers are separately covered by settlement tests and never qualify an eight-point hand. Existing17 unclassified differences remain unchanged and must not be called an all-rules certification.

Physical set interactions now use set-usage.ts; rulebook mcr_EN.pdf §3.9.1(5), p.19, Appendix1 Mixed Straight p.36 and Concealed Hand p.40. Test all direct examples, exclusions, methods, and ambiguity rulings before changing rules.

| ID | Fan | Implementation | Positive/source-test references | Exclusion coverage | Planning role |
|---|---|---|---|---|---|
| 1 | Big Four Winds | fans-88.ts | exclusions.test.ts, fans-12.test.ts, fans-88.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 2 | Big Three Dragons | fans-88.ts | exclusions.test.ts, fans-88.test.ts | exclusions.test.ts + citation guard | buildable |
| 3 | All Green | fans-88.ts | exclusions.test.ts, fans-88.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 4 | Nine Gates | fans-88.ts | exclusions.test.ts, fans-88.test.ts | exclusions.test.ts + citation guard | buildable |
| 5 | Four Kongs | fans-88.ts | fans-32.test.ts, fans-88.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 6 | Seven Shifted Pairs | fans-88.ts | exclusions.test.ts, fans-88.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 7 | Thirteen Orphans | fans-88.ts | exclusions.test.ts, fans-88.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 8 | All Terminals | fans-64.ts | exclusions.test.ts, fans-32.test.ts, fans-64.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 9 | Little Four Winds | fans-64.ts | fans-64.test.ts | exclusions.test.ts + citation guard | buildable |
| 10 | Little Three Dragons | fans-64.ts | fans-64.test.ts | exclusions.test.ts + citation guard | buildable |
| 11 | All Honors | fans-64.ts | exclusions.test.ts, fans-64.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 12 | Four Concealed Pungs | fans-64.ts | exclusions.test.ts, fans-16.test.ts, fans-2.test.ts, fans-64.test.ts, ready-hand-regressions.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 13 | Pure Terminal Chows | fans-64.ts | exclusions.test.ts, fans-64.test.ts | exclusions.test.ts + citation guard | buildable |
| 14 | Quadruple Chow | fans-48.ts | fans-24.test.ts, fans-32.test.ts, fans-48.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 15 | Four Pure Shifted Pungs | fans-48.ts | exclusions.test.ts, fans-24.test.ts, fans-48.test.ts | exclusions.test.ts + citation guard | buildable |
| 16 | Four Shifted Chows | fans-32.ts | exclusions.test.ts, fans-16.test.ts, fans-32.test.ts | exclusions.test.ts + citation guard | buildable |
| 17 | Three Kongs | fans-32.ts | fans-32.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 18 | All Terminals and Honors | fans-32.ts | exclusions.test.ts, fans-32.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 19 | Seven Pairs | fans-24.ts | exclusions.test.ts, fans-24.test.ts, fans-6.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 20 | Greater Honors and Knitted Tiles | fans-24.ts | fans-12.test.ts, fans-24.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 21 | All Even Pungs | fans-24.ts | exclusions.test.ts, fans-24.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 22 | Full Flush | fans-24.ts | fans-24.test.ts, fans-6.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 23 | Pure Triple Chow | fans-24.ts | fans-24.test.ts | exclusions.test.ts + citation guard | buildable |
| 24 | Pure Shifted Pungs | fans-24.ts | exclusions.test.ts, fans-24.test.ts, fans-48.test.ts | exclusions.test.ts + citation guard | buildable |
| 25 | Upper Tiles | fans-24.ts | exclusions.test.ts, fans-24.test.ts | exclusions.test.ts + citation guard | buildable |
| 26 | Middle Tiles | fans-24.ts | fans-24.test.ts | exclusions.test.ts + citation guard | buildable |
| 27 | Lower Tiles | fans-24.ts | exclusions.test.ts, fans-1.test.ts, fans-24.test.ts | exclusions.test.ts + citation guard | buildable |
| 28 | Pure Straight | fans-16.ts | exclusions.test.ts, fans-16.test.ts | exclusions.test.ts + citation guard | buildable |
| 29 | Three-Suited Terminal Chows | fans-16.ts | exclusions.test.ts, fans-16.test.ts | exclusions.test.ts + citation guard | buildable |
| 30 | Pure Shifted Chows | fans-16.ts | exclusions.test.ts, fans-16.test.ts | exclusions.test.ts + citation guard | buildable |
| 31 | All Fives | fans-16.ts | exclusions.test.ts, fans-16.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 32 | Triple Pung | fans-16.ts | fans-16.test.ts | exclusions.test.ts + citation guard | buildable |
| 33 | Three Concealed Pungs | fans-16.ts | fans-16.test.ts, fans-2.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 34 | Lesser Honors and Knitted Tiles | fans-12.ts | fans-12.test.ts, ready-hand-regressions.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 35 | Knitted Straight | fans-12.ts | fans-12.test.ts, ready-hand-regressions.test.ts, score-hand.test.ts | No static exclusion pair; set-usage/method tests still apply | buildable |
| 36 | Upper Four | fans-12.ts | exclusions.test.ts, fans-12.test.ts | exclusions.test.ts + citation guard | buildable |
| 37 | Lower Four | fans-12.ts | exclusions.test.ts, fans-12.test.ts | exclusions.test.ts + citation guard | buildable |
| 38 | Big Three Winds | fans-12.ts | exclusions.test.ts, fans-12.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 39 | Mixed Straight | fans-8.ts | fans-8.test.ts, set-usage.test.ts | exclusions.test.ts + citation guard | buildable |
| 40 | Reversible Tiles | fans-8.ts | fans-8.test.ts | exclusions.test.ts + citation guard | buildable |
| 41 | Mixed Triple Chow | fans-8.ts | exclusions.test.ts, fans-8.test.ts, set-usage.test.ts | exclusions.test.ts + citation guard | buildable |
| 42 | Mixed Shifted Pungs | fans-8.ts | fans-8.test.ts | No static exclusion pair; set-usage/method tests still apply | buildable |
| 43 | Chicken Hand | score-hand.ts | score-hand.test.ts | No static exclusion pair; set-usage/method tests still apply | supporting |
| 44 | Last Tile Draw | fans-8.ts | exclusions.test.ts, fans-8.test.ts | exclusions.test.ts + citation guard | event |
| 45 | Last Tile Claim | fans-8.ts | fans-8.test.ts | No static exclusion pair; set-usage/method tests still apply | event |
| 46 | Out with Replacement Tile | fans-8.ts | exclusions.test.ts, fans-8.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | event |
| 47 | Robbing The Kong | fans-8.ts | fans-8.test.ts, ready-hand-regressions.test.ts, settlement.test.ts | exclusions.test.ts + citation guard | event |
| 48 | Two Concealed Kongs | fans-8.ts | fans-8.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 49 | All Pungs | fans-6.ts | fans-6.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 50 | Half Flush | fans-6.ts | exclusions.test.ts, fans-6.test.ts, ready-hand-regressions.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 51 | Mixed Shifted Chows | fans-6.ts | fans-6.test.ts, set-usage.test.ts | No static exclusion pair; set-usage/method tests still apply | buildable |
| 52 | All Types | fans-6.ts | fans-6.test.ts | exclusions.test.ts + citation guard | buildable |
| 53 | Melded Hand | fans-6.ts | fans-6.test.ts, ready-hand-regressions.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 54 | Two Dragon Pungs | fans-6.ts | fans-6.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 55 | Outside Hand | fans-4.ts | exclusions.test.ts, fans-4.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 56 | Fully Concealed Hand | fans-4.ts | exclusions.test.ts, fans-4.test.ts, ready-hand-regressions.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | supporting |
| 57 | Two Melded Kongs | fans-4.ts | fans-4.test.ts, mixed-kongs-rule.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable |
| 58 | Last Tile | fans-4.ts | exclusions.test.ts, fans-4.test.ts, fans-8.test.ts | exclusions.test.ts + citation guard | event |
| 59 | Dragon Pung | fans-2.ts | exclusions.test.ts, fans-2.test.ts, fans-6.test.ts, fans-64.test.ts, fans-88.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable/supporting |
| 60 | Prevalent Wind | fans-2.ts | exclusions.test.ts, fans-2.test.ts | exclusions.test.ts + citation guard | buildable/supporting |
| 61 | Seat Wind | fans-2.ts | exclusions.test.ts, fans-2.test.ts | exclusions.test.ts + citation guard | buildable/supporting |
| 62 | Concealed Hand | fans-2.ts | exclusions.test.ts, fans-2.test.ts, fans-4.test.ts, fans-64.test.ts, ready-hand-regressions.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | supporting |
| 63 | All Chows | fans-2.ts | fans-2.test.ts, ready-hand-regressions.test.ts, score-hand.test.ts, set-usage.test.ts | exclusions.test.ts + citation guard | buildable/supporting |
| 64 | Tile Hog | fans-2.ts | fans-2.test.ts | exclusions.test.ts + citation guard | supporting |
| 65 | Double Pung | fans-2.ts | fans-2.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | supporting |
| 66 | Two Concealed Pungs | fans-2.ts | fans-2.test.ts, ready-hand-regressions.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | supporting |
| 67 | Concealed Kong | fans-2.ts | fans-1.test.ts, fans-2.test.ts, fans-4.test.ts, fans-64.test.ts, fans-8.test.ts, mixed-kongs-rule.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | supporting |
| 68 | All Simples | fans-2.ts | exclusions.test.ts, fans-2.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | buildable/supporting |
| 69 | Pure Double Chow | fans-1.ts | fans-1.test.ts | exclusions.test.ts + citation guard | supporting |
| 70 | Mixed Double Chow | fans-1.ts | exclusions.test.ts, fans-1.test.ts, set-usage.test.ts | exclusions.test.ts + citation guard | supporting |
| 71 | Short Straight | fans-1.ts | fans-1.test.ts, set-usage.test.ts | exclusions.test.ts + citation guard | supporting |
| 72 | Two Terminal Chows | fans-1.ts | fans-1.test.ts | exclusions.test.ts + citation guard | supporting |
| 73 | Pung of Terminals or Honors | fans-1.ts | exclusions.test.ts, fans-1.test.ts, ready-hand-regressions.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | supporting |
| 74 | Melded Kong | fans-1.ts | fans-1.test.ts, fans-4.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | supporting |
| 75 | One Voided Suit | fans-1.ts | exclusions.test.ts, fans-1.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | supporting |
| 76 | No Honors | fans-1.ts | exclusions.test.ts, fans-1.test.ts, fans-6.test.ts, fans-64.test.ts, ready-hand-regressions.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | supporting |
| 77 | Edge Wait | fans-1.ts: shared detectWaitFan; individual detector retained | fans-1.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | supporting |
| 78 | Closed Wait | fans-1.ts: shared detectWaitFan; individual detector retained | fans-1.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | supporting |
| 79 | Single Wait | fans-1.ts: shared detectWaitFan; individual detector retained | fans-1.test.ts, ready-hand-regressions.test.ts, score-hand.test.ts | exclusions.test.ts + citation guard | supporting |
| 80 | Self-Drawn | fans-1.ts | exclusions.test.ts, fans-1.test.ts, fans-2.test.ts, fans-4.test.ts, fans-6.test.ts, fans-8.test.ts, score-hand.test.ts, settlement.test.ts | exclusions.test.ts + citation guard | supporting |
| 81 | Flower Tiles | settlement.ts | fans-1.test.ts | exclusions.test.ts + citation guard | flower |

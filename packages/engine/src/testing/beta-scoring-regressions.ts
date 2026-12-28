import type { ScoreHandParams } from '../scoring/score-hand.js'

// Archived before the rulebook-backed correction (decisions #67).
// Regression positions, never production selection rules.
export const BETA_THRESHOLD_CASES = [
  {
    "seed": 582182545,
    "referencePoints": 7,
    "input": {
      "concealedTiles": [
        133,
        45,
        134,
        44,
        46,
        77,
        76,
        132
      ],
      "melds": [
        {
          "id": "gen-67",
          "kind": "chow",
          "exposure": "exposed",
          "tiles": [
            20,
            24,
            28
          ],
          "ownerSeat": 0,
          "claimedFrom": {
            "seat": 3,
            "discardTile": 20
          }
        },
        {
          "id": "gen-68",
          "kind": "kong",
          "exposure": "concealed",
          "kongSource": "concealed",
          "tiles": [
            32,
            33,
            34,
            35
          ],
          "ownerSeat": 0
        }
      ],
      "winningTile": 133,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "west",
      "seatWind": "west"
    }
  },
  {
    "seed": 1558013506,
    "referencePoints": 7,
    "input": {
      "concealedTiles": [
        9,
        8,
        129,
        130,
        80,
        84,
        25,
        24,
        128,
        88,
        10
      ],
      "melds": [
        {
          "id": "gen-86",
          "kind": "pung",
          "exposure": "exposed",
          "tiles": [
            124,
            125,
            126
          ],
          "ownerSeat": 0,
          "claimedFrom": {
            "seat": 3,
            "discardTile": 124
          }
        }
      ],
      "winningTile": 8,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "north",
      "seatWind": "north"
    }
  },
  {
    "seed": 2056143683,
    "referencePoints": 6,
    "input": {
      "concealedTiles": [
        40,
        44,
        22,
        106,
        21,
        105,
        104,
        54,
        52,
        97,
        53,
        48,
        20,
        96
      ],
      "melds": [],
      "winningTile": 104,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "north",
      "seatWind": "south"
    }
  },
  {
    "seed": 773873011,
    "referencePoints": 6,
    "input": {
      "concealedTiles": [
        12,
        34,
        134,
        92,
        80,
        33,
        88,
        8,
        32,
        16,
        84,
        133,
        132,
        81
      ],
      "melds": [],
      "winningTile": 34,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "west",
      "seatWind": "west"
    }
  },
  {
    "seed": 1062956897,
    "referencePoints": 5,
    "input": {
      "concealedTiles": [
        1,
        0,
        134,
        100,
        49,
        50,
        48,
        132,
        101,
        2,
        133
      ],
      "melds": [
        {
          "id": "gen-738",
          "kind": "chow",
          "exposure": "exposed",
          "tiles": [
            84,
            88,
            92
          ],
          "ownerSeat": 0,
          "claimedFrom": {
            "seat": 3,
            "discardTile": 84
          }
        }
      ],
      "winningTile": 0,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "north",
      "seatWind": "east"
    }
  },
  {
    "seed": 3749473910,
    "referencePoints": 6,
    "input": {
      "concealedTiles": [
        8,
        41,
        132,
        0,
        40,
        4,
        110,
        108,
        109,
        133,
        134
      ],
      "melds": [
        {
          "id": "gen-848",
          "kind": "kong",
          "exposure": "exposed",
          "kongSource": "promotedFromPung",
          "tiles": [
            24,
            25,
            26,
            27
          ],
          "ownerSeat": 0
        }
      ],
      "winningTile": 133,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "east",
      "seatWind": "south"
    }
  },
  {
    "seed": 4130262501,
    "referencePoints": 7,
    "input": {
      "concealedTiles": [
        93,
        28,
        53,
        92,
        94,
        121,
        32,
        2,
        1,
        122,
        52,
        24,
        120,
        0
      ],
      "melds": [],
      "winningTile": 122,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "north",
      "seatWind": "south"
    }
  },
  {
    "seed": 3911725384,
    "referencePoints": 6,
    "input": {
      "concealedTiles": [
        30,
        121,
        28,
        84,
        80,
        122,
        120,
        88,
        20,
        21,
        16,
        17,
        22,
        29
      ],
      "melds": [],
      "winningTile": 122,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "east",
      "seatWind": "south"
    }
  },
  {
    "seed": 4106378254,
    "referencePoints": 7,
    "input": {
      "concealedTiles": [
        81,
        82,
        113,
        108,
        110,
        112,
        68,
        69,
        70,
        109,
        114
      ],
      "melds": [
        {
          "id": "gen-1012",
          "kind": "chow",
          "exposure": "exposed",
          "tiles": [
            72,
            76,
            80
          ],
          "ownerSeat": 0,
          "claimedFrom": {
            "seat": 3,
            "discardTile": 72
          }
        }
      ],
      "winningTile": 113,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "north",
      "seatWind": "east"
    }
  },
  {
    "seed": 793713786,
    "referencePoints": 6,
    "input": {
      "concealedTiles": [
        25,
        88,
        6,
        128,
        60,
        90,
        130,
        4,
        68,
        129,
        5,
        24,
        64,
        89
      ],
      "melds": [],
      "winningTile": 128,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "north",
      "seatWind": "east"
    }
  },
  {
    "seed": 3817008281,
    "referencePoints": 6,
    "input": {
      "concealedTiles": [
        4,
        21,
        116,
        5,
        117,
        20,
        118,
        76,
        77,
        6,
        78
      ],
      "melds": [
        {
          "id": "gen-1225",
          "kind": "chow",
          "exposure": "exposed",
          "tiles": [
            8,
            12,
            16
          ],
          "ownerSeat": 0,
          "claimedFrom": {
            "seat": 3,
            "discardTile": 8
          }
        }
      ],
      "winningTile": 78,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "east",
      "seatWind": "south"
    }
  },
  {
    "seed": 3330346695,
    "referencePoints": 5,
    "input": {
      "concealedTiles": [
        0,
        68,
        132,
        81,
        1,
        134,
        82,
        133,
        2,
        80,
        69
      ],
      "melds": [
        {
          "id": "gen-1280",
          "kind": "chow",
          "exposure": "exposed",
          "tiles": [
            96,
            100,
            104
          ],
          "ownerSeat": 0,
          "claimedFrom": {
            "seat": 3,
            "discardTile": 96
          }
        }
      ],
      "winningTile": 132,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "east",
      "seatWind": "west"
    }
  },
  {
    "seed": 2166017189,
    "referencePoints": 6,
    "input": {
      "concealedTiles": [
        7,
        44,
        45,
        8,
        3,
        1,
        117,
        46,
        0,
        116,
        2
      ],
      "melds": [
        {
          "id": "gen-1307",
          "kind": "pung",
          "exposure": "exposed",
          "tiles": [
            4,
            5,
            6
          ],
          "ownerSeat": 0,
          "claimedFrom": {
            "seat": 3,
            "discardTile": 4
          }
        }
      ],
      "winningTile": 44,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "west",
      "seatWind": "east"
    }
  },
  {
    "seed": 2298191214,
    "referencePoints": 6,
    "input": {
      "concealedTiles": [
        92,
        64,
        114,
        112,
        70,
        88,
        93,
        65,
        84,
        68,
        69,
        89,
        113,
        96
      ],
      "melds": [],
      "winningTile": 112,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "south",
      "seatWind": "west"
    }
  },
  {
    "seed": 2068114285,
    "referencePoints": 7,
    "input": {
      "concealedTiles": [
        132,
        134,
        1,
        2,
        0,
        133,
        57,
        56
      ],
      "melds": [
        {
          "id": "gen-1388",
          "kind": "chow",
          "exposure": "exposed",
          "tiles": [
            60,
            64,
            68
          ],
          "ownerSeat": 0,
          "claimedFrom": {
            "seat": 3,
            "discardTile": 60
          }
        },
        {
          "id": "gen-1389",
          "kind": "kong",
          "exposure": "concealed",
          "kongSource": "concealed",
          "tiles": [
            84,
            85,
            86,
            87
          ],
          "ownerSeat": 0
        }
      ],
      "winningTile": 132,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "east",
      "seatWind": "west"
    }
  },
  {
    "seed": 1596123496,
    "referencePoints": 7,
    "input": {
      "concealedTiles": [
        25,
        116,
        100,
        118,
        101,
        29,
        20,
        24,
        12,
        30,
        28,
        16,
        117,
        26
      ],
      "melds": [],
      "winningTile": 116,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "west",
      "seatWind": "north"
    }
  },
  {
    "seed": 2053913430,
    "referencePoints": 6,
    "input": {
      "concealedTiles": [
        2,
        8,
        4,
        52,
        53,
        12,
        0,
        1
      ],
      "melds": [
        {
          "id": "gen-1452",
          "kind": "chow",
          "exposure": "exposed",
          "tiles": [
            24,
            28,
            32
          ],
          "ownerSeat": 0,
          "claimedFrom": {
            "seat": 3,
            "discardTile": 24
          }
        },
        {
          "id": "gen-1453",
          "kind": "kong",
          "exposure": "concealed",
          "kongSource": "concealed",
          "tiles": [
            132,
            133,
            134,
            135
          ],
          "ownerSeat": 0
        }
      ],
      "winningTile": 1,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "east",
      "seatWind": "west"
    }
  },
  {
    "seed": 1012777130,
    "referencePoints": 6,
    "input": {
      "concealedTiles": [
        116,
        96,
        22,
        104,
        9,
        41,
        21,
        117,
        118,
        8,
        40,
        20,
        10,
        100
      ],
      "melds": [],
      "winningTile": 9,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "west",
      "seatWind": "north"
    }
  },
  {
    "seed": 611331572,
    "referencePoints": 7,
    "input": {
      "concealedTiles": [
        130,
        98,
        96,
        97,
        128,
        77,
        108,
        76,
        129,
        110,
        109
      ],
      "melds": [
        {
          "id": "gen-1715",
          "kind": "chow",
          "exposure": "exposed",
          "tiles": [
            60,
            64,
            68
          ],
          "ownerSeat": 0,
          "claimedFrom": {
            "seat": 3,
            "discardTile": 60
          }
        }
      ],
      "winningTile": 128,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "east",
      "seatWind": "north"
    }
  },
  {
    "seed": 3116459868,
    "referencePoints": 7,
    "input": {
      "concealedTiles": [
        113,
        120,
        105,
        121,
        106,
        122,
        104,
        112
      ],
      "melds": [
        {
          "id": "gen-1786",
          "kind": "pung",
          "exposure": "exposed",
          "tiles": [
            32,
            33,
            34
          ],
          "ownerSeat": 0,
          "claimedFrom": {
            "seat": 3,
            "discardTile": 32
          }
        },
        {
          "id": "gen-1787",
          "kind": "chow",
          "exposure": "exposed",
          "tiles": [
            4,
            8,
            12
          ],
          "ownerSeat": 0,
          "claimedFrom": {
            "seat": 3,
            "discardTile": 4
          }
        }
      ],
      "winningTile": 106,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "north",
      "seatWind": "east"
    }
  },
  {
    "seed": 2813822837,
    "referencePoints": 6,
    "input": {
      "concealedTiles": [
        126,
        124,
        28,
        125,
        129,
        130,
        128,
        29
      ],
      "melds": [
        {
          "id": "gen-1795",
          "kind": "chow",
          "exposure": "exposed",
          "tiles": [
            88,
            92,
            96
          ],
          "ownerSeat": 0,
          "claimedFrom": {
            "seat": 3,
            "discardTile": 88
          }
        },
        {
          "id": "gen-1796",
          "kind": "pung",
          "exposure": "exposed",
          "tiles": [
            40,
            41,
            42
          ],
          "ownerSeat": 0,
          "claimedFrom": {
            "seat": 3,
            "discardTile": 40
          }
        }
      ],
      "winningTile": 128,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "east",
      "seatWind": "south"
    }
  },
  {
    "seed": 2041877127,
    "referencePoints": 7,
    "input": {
      "concealedTiles": [
        28,
        109,
        96,
        86,
        84,
        110,
        24,
        97,
        8,
        108,
        32,
        85,
        10,
        9
      ],
      "melds": [],
      "winningTile": 108,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "north",
      "seatWind": "east"
    }
  },
  {
    "seed": 1382775004,
    "referencePoints": 6,
    "input": {
      "concealedTiles": [
        17,
        48,
        20,
        8,
        88,
        18,
        16,
        50,
        84,
        19,
        21,
        49,
        12,
        92
      ],
      "melds": [],
      "winningTile": 49,
      "winMethod": "discard",
      "isLastTileOfWall": false,
      "isLastDiscardOfGame": false,
      "wonOnKongReplacement": false,
      "isLastCopyOfItsKind": false,
      "prevailingWind": "west",
      "seatWind": "west"
    }
  }
] satisfies { seed: number; referencePoints: number; input: ScoreHandParams }[]

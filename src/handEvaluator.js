const RANK_VALUE = {
  "2": 2,
  "3": 3,
  "4": 4,
  "5": 5,
  "6": 6,
  "7": 7,
  "8": 8,
  "9": 9,
  "10": 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14,
};

function parseCard(card) {
  const suit = card.slice(-1);
  const rank = card.slice(0, -1);

  return {
    card,
    rank,
    suit,
    value: RANK_VALUE[rank],
  };
}

function getStraightHigh(values) {
  const unique = [...new Set(values)].sort((a, b) => b - a);

  if (unique.includes(14)) {
    unique.push(1);
  }

  for (let i = 0; i <= unique.length - 5; i++) {
    const window = unique.slice(i, i + 5);

    if (window[0] - window[4] === 4) {
      return window[0];
    }
  }

  return null;
}

export function evaluateFiveCards(cards) {
  if (!Array.isArray(cards) || cards.length !== 5) {
    throw new Error("evaluateFiveCards requires exactly 5 cards.");
  }

  const parsed = cards.map(parseCard);
  const values = parsed.map((card) => card.value);
  const suits = parsed.map((card) => card.suit);

  const rankCounts = new Map();

  for (const value of values) {
    rankCounts.set(value, (rankCounts.get(value) || 0) + 1);
  }

  const groups = [...rankCounts.entries()]
    .map(([value, count]) => ({
      value,
      count,
    }))
    .sort((a, b) => {
      if (b.count !== a.count) {
        return b.count - a.count;
      }

      return b.value - a.value;
    });

  const isFlush = new Set(suits).size === 1;
  const straightHigh = getStraightHigh(values);

  if (isFlush && straightHigh) {
    return {
      category: 8,
      name:
        straightHigh === 14
          ? "Royal Flush"
          : "Straight Flush",
      values: [straightHigh],
      cards,
    };
  }

  if (groups[0].count === 4) {
    return {
      category: 7,
      name: "Four of a Kind",
      values: [
        groups[0].value,
        groups[1].value,
      ],
      cards,
    };
  }

  if (
    groups[0].count === 3 &&
    groups[1].count === 2
  ) {
    return {
      category: 6,
      name: "Full House",
      values: [
        groups[0].value,
        groups[1].value,
      ],
      cards,
    };
  }

  if (isFlush) {
    return {
      category: 5,
      name: "Flush",
      values: [...values].sort((a, b) => b - a),
      cards,
    };
  }

  if (straightHigh) {
    return {
      category: 4,
      name: "Straight",
      values: [straightHigh],
      cards,
    };
  }

  if (groups[0].count === 3) {
    const kickers = groups
      .filter((group) => group.count === 1)
      .map((group) => group.value)
      .sort((a, b) => b - a);

    return {
      category: 3,
      name: "Three of a Kind",
      values: [
        groups[0].value,
        ...kickers,
      ],
      cards,
    };
  }

  if (
    groups[0].count === 2 &&
    groups[1].count === 2
  ) {
    const pairValues = [
      groups[0].value,
      groups[1].value,
    ].sort((a, b) => b - a);

    const kicker = groups.find(
      (group) => group.count === 1
    ).value;

    return {
      category: 2,
      name: "Two Pair",
      values: [
        ...pairValues,
        kicker,
      ],
      cards,
    };
  }

  if (groups[0].count === 2) {
    const kickers = groups
      .filter((group) => group.count === 1)
      .map((group) => group.value)
      .sort((a, b) => b - a);

    return {
      category: 1,
      name: "One Pair",
      values: [
        groups[0].value,
        ...kickers,
      ],
      cards,
    };
  }

  return {
    category: 0,
    name: "High Card",
    values: [...values].sort((a, b) => b - a),
    cards,
  };
}
/*
============================================================
2-7 TRIPLE DRAW
Deuce-to-Seven Lowball evaluation

・A は常に High（14）
・Straight は悪い
・Flush は悪い
・Pair / Two Pair / Trips / Full House / Quads も悪い
・最強は 7-5-4-3-2（スート違い）
============================================================
*/

export function evaluateDeuceToSeven(cards) {
  if (!Array.isArray(cards) || cards.length !== 5) {
    throw new Error("evaluateDeuceToSeven requires exactly 5 cards.");
  }

  const rankMap = {
    "2": 2,
    "3": 3,
    "4": 4,
    "5": 5,
    "6": 6,
    "7": 7,
    "8": 8,
    "9": 9,
    "10": 10,
    "T": 10,
    "J": 11,
    "Q": 12,
    "K": 13,
    "A": 14,
  };

  const getRank = (card) => {
    if (card && typeof card === "object") {
      const rawRank = card.rank ?? card.value;
      const key = String(rawRank).toUpperCase();

      if (rankMap[key] !== undefined) {
        return rankMap[key];
      }

      const numericRank = Number(rawRank);
      if (Number.isFinite(numericRank)) {
        return numericRank;
      }
    }

    const text = String(card).trim();
    const rankText = text.slice(0, -1).toUpperCase();

    if (rankMap[rankText] !== undefined) {
      return rankMap[rankText];
    }

    const numericRank = Number(rankText);
    if (Number.isFinite(numericRank)) {
      return numericRank;
    }

    throw new Error(`Unknown card rank: ${String(card)}`);
  };

  const getSuit = (card) => {
    if (card && typeof card === "object") {
      return String(card.suit ?? "").toLowerCase();
    }

    const text = String(card).trim();
    return text.slice(-1).toLowerCase();
  };

  const rankName = (rank) => {
    if (rank === 14) return "A";
    if (rank === 13) return "K";
    if (rank === 12) return "Q";
    if (rank === 11) return "J";
    if (rank === 10) return "10";
    return String(rank);
  };

  const rawRanks = cards.map(getRank);
  const suitAliases = { s: "♠", h: "♥", d: "♦", c: "♣", spades: "♠", hearts: "♥", diamonds: "♦", clubs: "♣" };
  const suits = cards.map(getSuit).map(suit => suitAliases[suit] ?? suit);
  if (rawRanks.some(rank => !Number.isInteger(rank) || rank < 2 || rank > 14) ||
      suits.some(suit => !["♠", "♥", "♦", "♣"].includes(suit)) ||
      new Set(rawRanks.map((rank, i) => `${rank}:${suits[i]}`)).size !== 5) {
    throw new Error("Invalid or duplicate cards in 2-7 hand.");
  }
  const ranks = [...rawRanks].sort((a, b) => b - a);

  const counts = new Map();

  for (const rank of ranks) {
    counts.set(rank, (counts.get(rank) || 0) + 1);
  }

  const groups = [...counts.entries()]
    .map(([rank, count]) => ({ rank, count }))
    .sort((a, b) => {
      if (a.count !== b.count) {
        return b.count - a.count;
      }
      return b.rank - a.rank;
    });

  const isFlush =
    suits.length === 5 &&
    suits[0] !== "" &&
    suits.every((suit) => suit === suits[0]);

  const uniqueRanks = [...new Set(ranks)];

  let isStraight = false;

  if (uniqueRanks.length === 5) {
    isStraight = uniqueRanks[0] - uniqueRanks[4] === 4;
  }

  let category;
  let name;
  let tieRanks;

  if (isStraight && isFlush) {
    category = 0;
    name = "ストレートフラッシュ";
    tieRanks = ranks;
  } else if (groups[0].count === 4) {
    category = 1;
    name = `${rankName(groups[0].rank)}のフォーカード`;
    tieRanks = groups.map((g) => g.rank);
  } else if (
    groups.length === 2 &&
    groups[0].count === 3 &&
    groups[1].count === 2
  ) {
    category = 2;
    name = "フルハウス";
    tieRanks = groups.map((g) => g.rank);
  } else if (isFlush) {
    category = 3;
    name = "フラッシュ";
    tieRanks = ranks;
  } else if (isStraight) {
    category = 4;
    name = "ストレート";
    tieRanks = ranks;
  } else if (groups[0].count === 3) {
    category = 5;
    name = `${rankName(groups[0].rank)}のスリーカード`;
    tieRanks = groups.map((g) => g.rank);
  } else if (
    groups.length === 3 &&
    groups[0].count === 2 &&
    groups[1].count === 2
  ) {
    category = 6;

    const pairRanks = groups
      .filter((g) => g.count === 2)
      .map((g) => g.rank)
      .sort((a, b) => b - a);

    const kicker = groups.find((g) => g.count === 1)?.rank ?? 0;

    name = `${rankName(pairRanks[0])}と${rankName(pairRanks[1])}のツーペア`;
    tieRanks = [...pairRanks, kicker];
  } else if (groups[0].count === 2) {
    category = 7;

    const pairRank = groups[0].rank;
    const kickers = groups
      .filter((g) => g.count === 1)
      .map((g) => g.rank)
      .sort((a, b) => b - a);

    name = `${rankName(pairRank)}のワンペア`;
    tieRanks = [pairRank, ...kickers];
  } else {
    category = 8;
    name = "ハイカード";
    tieRanks = ranks;
  }

  // 2-7 Lowballでは、同じ役なら低いランクほど強い。
  const lowValues = tieRanks.map((value) => -value);

  return {
    category,
    name,
    values: lowValues,
    cards: [...cards],
  };
}
export function compareEvaluations(a, b) {
  // High poker: positive means a is stronger.
  if (a.category > b.category) {
  return 1;
}

if (a.category < b.category) {
  return -1;
}

  // Compare kickers from most significant to least significant.
  const length = Math.max(
    a.values.length,
    b.values.length
  );

  for (let i = 0; i < length; i++) {
    const aValue = a.values[i] ?? 0;
    const bValue = b.values[i] ?? 0;

    if (aValue > bValue) {
      return 1;
    }

    if (aValue < bValue) {
      return -1;
    }
  }

  return 0;
}

// Low evaluations encode better categories and lower ranks as larger values.
// Keep the lowball caller convention: negative means a wins.
export function compareDeuceToSeven(a, b) {
  return compareEvaluations(b, a);
}
function createFiveCardCombinations(cards) {
  const combinations = [];

  for (let a = 0; a < cards.length - 4; a++) {
    for (let b = a + 1; b < cards.length - 3; b++) {
      for (let c = b + 1; c < cards.length - 2; c++) {
        for (let d = c + 1; d < cards.length - 1; d++) {
          for (let e = d + 1; e < cards.length; e++) {
            combinations.push([
              cards[a],
              cards[b],
              cards[c],
              cards[d],
              cards[e],
            ]);
          }
        }
      }
    }
  }

  return combinations;
}

export function evaluateBestHand(cards) {
  if (!Array.isArray(cards) || cards.length < 5) {
    throw new Error(
      "evaluateBestHand requires at least 5 cards."
    );
  }

  if (cards.length === 5) {
    return evaluateFiveCards(cards);
  }

  const combinations =
    createFiveCardCombinations(cards);

  let bestEvaluation =
    evaluateFiveCards(combinations[0]);

  for (let i = 1; i < combinations.length; i++) {
    const evaluation =
      evaluateFiveCards(combinations[i]);

    if (
      compareEvaluations(
        evaluation,
        bestEvaluation
      ) > 0
    ) {
      bestEvaluation = evaluation;
    }
  }

  return bestEvaluation;
}

import {
  createDeck,
  shuffle,
} from "./deck.js";

import {
  evaluateBestHand,
  evaluateDeuceToSeven,
  compareDeuceToSeven,
  compareEvaluations,
} from "./handEvaluator.js";
import { GAME_RULES, isNewVariant } from './gameRules.js';
import { getBettingOptions, applyRaise } from './betting.js';
import { startVariant, variantAction, variantDraw, variantBotAct, variantShowdown } from './variantGame.js';
export { getBettingOptions } from './betting.js';


/* =========================================================
   MIXTABLE - Heads Up Mixed Poker
   YOU vs BOT
   ========================================================= */


/**
 * 初期状態
 */
export function createInitialGameState() {
  return {
    deck: [],

    playerHand: [],
    botHand: [],
    board: [],

    playerStack: 1000,
    botStack: 1000,

    pot: 0,

    // 画面上、YOUが支払う必要のある額
    toCall: 0,

    // 0 = YOU dealer
    // 1 = BOT dealer
    dealer: 0,

    // "player" / "bot"
    toAct: null,

    street: "idle",

    playerEvaluation: null,
    botEvaluation: null,

    winner: null,
    showBotCards: false,

    // 現在のストリートで入れたチップ
    playerBet: 0,
    botBet: 0,

    // 各プレイヤーがそのストリートで
    // アクションしたか
    acted: {
      player: false,
      bot: false,
    },

// 無限レイズ防止
raisesThisStreet: 0,

// 2-7 Triple Draw
gameType: "holdem",
drawRound: 0,
selectedDiscardIndexes: [],

message:
  "New Game を押してください。",

  };
}


/* =========================================================
   内部ヘルパー
   ========================================================= */


/**
 * 現在の最大ベット
 */
function getHighestBet(state) {
  return Math.max(
    state.playerBet,
    state.botBet
  );
}


/**
 * YOU がコールする必要額を更新
 */
function updatePlayerToCall(state) {
  state.toCall = Math.max(
    0,
    state.botBet - state.playerBet
  );
}

// Table policy: an indivisible chip in a tied pot goes left of the button.
function playerSplitShare(state, amount) {
  return Math.floor(amount / 2) + (state.dealer === 1 ? amount % 2 : 0);
}


/**
 * チップをPotへ入れる
 */
function putChips(state, who, amount) {
  if (amount <= 0) {
    return 0;
  }

  if (who === "player") {
    const paid = Math.min(
      amount,
      state.playerStack
    );

    state.playerStack -= paid;
    state.playerBet += paid;
    state.pot += paid;

    return paid;
  }

  const paid = Math.min(
    amount,
    state.botStack
  );

  state.botStack -= paid;
  state.botBet += paid;
  state.pot += paid;

  return paid;
}


/**
 * ベッティングラウンド完了判定
 */
function canBetTripleDraw(state) {
  return state.gameType !== "2-7-triple-draw" ||
    ["preflop", "bet1", "bet2", "bet3"].includes(state.street);
}

// Fixed-limit 5/10 blinds: 10 before/after draw 1, then 20.
// Keep a finite table cap: one bet plus three raises (BB is the preflop bet).
export function getTripleDrawBettingOptions(state) {
  const unit = ["preflop", "bet1"].includes(state.street) ? 10 : 20;
  const cap = state.street === "preflop" ? 3 : 4;
  const needed = Math.max(0, state.botBet - state.playerBet);
  return { unit, cap, canRaise: state.gameType === "2-7-triple-draw" &&
    canBetTripleDraw(state) && state.toAct === "player" &&
    state.playerStack > needed && state.botStack > 0 &&
    state.raisesThisStreet < cap && state.raiseLockedFor !== "player" };
}

function raiseTripleDraw(state, who) {
  const other = who === "player" ? "bot" : "player";
  const { unit, cap } = getTripleDrawBettingOptions(state);
  const highest = getHighestBet(state);
  const needed = highest - state[`${who}Bet`];
  if (state.raisesThisStreet >= cap || state.raiseLockedFor === who ||
      state[`${who}Stack`] <= needed || state[`${other}Stack`] <= 0) return false;
  const paid = putChips(state, who, Math.min(needed + unit, state[`${who}Stack`]));
  const increase = state[`${who}Bet`] - highest;
  // A short all-in under half a limit bet does not reopen raising.
  state.raiseLockedFor = increase < unit / 2 && state.acted[other] ? other : null;
  if (increase >= unit / 2) state.raisesThisStreet += 1;
  state.acted[who] = true;
  state.acted[other] = false;
  state.toAct = other;
  updatePlayerToCall(state);
  state.message = `${who === "player" ? "YOU" : "BOT"} bet/raised ${paid}.`;
  return true;
}

function exchangeTripleDrawCards(state, who, indexes) {
  const hand = state[`${who}Hand`];
  state.discardPile ??= [];
  for (const index of indexes) {
    state.discardPile.push(hand[index]);
    hand[index] = state.deck.pop();
  }
  const entry = state.drawHistory?.at(-1);
  if (entry) {
    entry[who] = indexes.length;
    entry.order.push(who);
  }
}

function beginTripleDraw(state, round) {
  state.street = `draw${round}`;
  state.drawRound = round;
  state.selectedDiscardIndexes = [];
  state.toAct = "player";
  state.drawHistory ??= [];
  state.drawHistory.push({ round, player: null, bot: null, order: [] });
  state.botDrawDone = false;
  // Non-button acts first in both the draw and the following betting round.
  if (state.dealer === 0) {
    const indexes = chooseTripleDrawDiscards(state.botHand);
    if (state.deck.length >= indexes.length) {
      exchangeTripleDrawCards(state, "bot", indexes);
      state.botDrawDone = true;
    }
  }
  const botInfo = state.botDrawDone ? ` BOTは${state.drawHistory.at(-1).bot}枚交換。` : "";
  state.message = `Draw ${round}：交換するカードを選んでください（0枚も可）。${botInfo}`;
  return state;
}

// Keep distinct low ranks; break made straights and flushes rather than patting.
function chooseTripleDrawDiscards(hand) {
  const rank = (card) => {
    const text = card.slice(0, -1);
    return ({ A: 14, K: 13, Q: 12, J: 11 })[text] ?? Number(text);
  };
  const evaluation = evaluateDeuceToSeven(hand);
  if (evaluation.category === 8 && Math.max(...hand.map(rank)) <= 9) return [];
  const keptRanks = new Set();
  const discards = [];
  for (const index of hand.map((_, i) => i).sort((a, b) => rank(hand[a]) - rank(hand[b]))) {
    const value = rank(hand[index]);
    if (value <= 8 && !keptRanks.has(value)) keptRanks.add(value);
    else discards.push(index);
  }
  if (discards.length === 0) {
    discards.push(hand.reduce((best, card, i) => rank(card) > rank(hand[best]) ? i : best, 0));
  }
  return discards;
}

function tripleDrawBotAct(state) {
  if (!canBetTripleDraw(state)) return state;
  const needed = Math.max(0, state.playerBet - state.botBet);
  if (state.playerStack === 0 || state.botStack === 0) {
    return needed > 0 ? botCall(state, needed) : botCheck(state);
  }
  const evaluation = evaluateDeuceToSeven(state.botHand);
  const high = Math.max(...evaluation.cards.map(card => {
    const value = card.slice(0, -1);
    return ({ A: 14, K: 13, Q: 12, J: 11 })[value] ?? Number(value);
  }));
  const pat = evaluation.category === 8;
  const drawsRemaining = state.street === "preflop" ? 3 : 3 - state.drawRound;
  const kept = 5 - chooseTripleDrawDiscards(state.botHand).length;
  const strength = pat ? 100 - (high - 7) * 9 :
    (drawsRemaining > 0 ? 20 + kept * 10 : evaluation.category * 5);
  if (needed > 0) {
    if (strength >= 80 && Math.random() < 0.35 && botRaise(state, getHighestBet(state))) return state;
    if (state.street === "preflop" || strength >= 45 || needed <= state.pot * 0.15) {
      return botCall(state, needed);
    }
    return botFold(state);
  }
  if (strength >= 75 && Math.random() < 0.45 && botRaise(state, getHighestBet(state))) return state;
  return botCheck(state);
}

function bettingRoundComplete(state) {
  return (
    state.acted.player === true &&
    state.acted.bot === true &&
    (state.playerBet === state.botBet ||
      state.playerStack === 0 || state.botStack === 0)
  );
}


/**
 * 新ストリート用リセット
 */
function resetBettingRound(state) {
  state.playerBet = 0;
  state.botBet = 0;

  state.toCall = 0;

  state.acted = {
    player: false,
    bot: false,
  };

  state.raisesThisStreet = 0;
  if (state.gameType === "2-7-triple-draw") state.raiseLockedFor = null;
  else { state.lastFullRaise = 10; state.raiseLockedFor = null; }
}


/**
 * Postflop の最初の手番
 *
 * Heads-Upでは
 * Dealerではない側が先に行動
 */
function beginPostflopAction(state) {

  resetBettingRound(state);

  if (state.playerStack === 0 || state.botStack === 0) {
    state.acted = { player: true, bot: true };
    return advanceAfterBetting(state);
  }

  if (state.dealer === 0) {
    // YOU が Dealer
    // BOT が先
    state.toAct = "bot";

    botAct(state);
  } else {
    // BOT が Dealer
    // YOU が先
    state.toAct = "player";

    updatePlayerToCall(state);
  }
}


/**
 * ベッティング終了後、
 * 次のStreetへ進む
 */
function advanceAfterBetting(state) {
  if (!bettingRoundComplete(state)) {
    return state;
  }

  // ==========================================
  // 2-7 Triple Draw
  // ==========================================
  // Heads-up: return the unmatched portion of an all-in bet in every game.
    const matched = Math.min(state.playerBet, state.botBet);
    for (const who of ["player", "bot"]) {
      const refund = state[`${who}Bet`] - matched;
      state[`${who}Stack`] += refund;
      state.pot -= refund;
      state[`${who}Bet`] = matched;
    }
    state.toCall = 0;

  if (state.gameType === "2-7-triple-draw") {

    // 最初のベッティング終了 → 1回目のドロー
    if (state.street === "preflop") {
      return beginTripleDraw(state, 1);
    }

    // 1回目のドロー後のベッティング終了 → 2回目
    if (state.street === "bet1") {
      return beginTripleDraw(state, 2);
    }

    // 2回目のドロー後のベッティング終了 → 3回目
    if (state.street === "bet2") {
      return beginTripleDraw(state, 3);
    }

    // 3回目のドロー後の最終ベッティング終了
if (state.street === "bet3") {
    return showdown(state);
}

    return state;
  }

  // ==========================================
  // Texas Hold'em / Omaha
  // ==========================================
  if (state.street === "preflop") {
    return dealFlop(state);
  }

  if (state.street === "flop") {
    return dealTurn(state);
  }

  if (state.street === "turn") {
    return dealRiver(state);
  }

  if (state.street === "river") {
    return showdown(state);
  }

  return state;
}


/**
 * BOTがFoldした時
 */
function botFold(state) {
  resetBettingRound(state);

  state.winner = "player";

  state.playerStack += state.pot;

  state.pot = 0;
  state.toCall = 0;

  state.street = "folded";

  state.showBotCards = false;

  state.toAct = null;

  state.message =
    "BOT folded. あなたの勝ちです。";

  return state;
}


/* =========================================================
   New Game
   ========================================================= */


export function startNewGame(state, gameType = "holdem") {
  if (!GAME_RULES[gameType]) { state.message = '未対応のゲームです。'; return state; }
  if (isNewVariant(gameType)) return startVariant(state, gameType);
  if (!["idle", "showdown", "folded"].includes(state.street)) return state;
    if (state.playerStack <= 0 || state.botStack <= 0) {
      state.message = "対戦終了です。Restart Matchで新しい対戦を開始できます。";
      return state;
    }
  state.gameType = gameType;
  if (gameType !== '2-7-triple-draw') {
    state.lastFullRaise = 10;
    state.raiseLockedFor = null;
  }
  state.bringInPending = null;
  state.drawRound = 0;
  state.selectedDiscardIndexes = [];
  if (gameType === "2-7-triple-draw") {
    state.discardPile = [];
    state.drawHistory = [];
    state.botDrawDone = false;
    state.raiseLockedFor = null;
  }

  // Dealer交代
  state.dealer =
    state.dealer === 0 ? 1 : 0;

  state.winner = null;

  state.playerEvaluation = null;
  state.botEvaluation = null;
  if ("playerLow" in state) state.playerLow = null;
  if ("botLow" in state) state.botLow = null;

  state.showBotCards = false;

  state.board = [];

  state.pot = 0;
  state.toCall = 0;

  state.playerBet = 0;
  state.botBet = 0;

  state.acted = {
    player: false,
    bot: false,
  };

  state.raisesThisStreet = 0;

  state.deck = shuffle(
    createDeck()
  );


 // ============================================
// Hole Cards
// Texas Hold'em = 2 cards
// 5 Card Omaha = 5 cards
// ============================================

const holeCardCount =
  gameType === "5card-omaha" ||
  gameType === "5card-omaha-hi-lo" ||
  gameType === "2-7-triple-draw"
    ? 5
    : 2;

// YOU / BOT Hole Cards
  // Hole Cards
  state.playerHand = [];
  state.botHand = [];

  for (let i = 0; i < holeCardCount; i++) {
    state.playerHand.push(state.deck.pop());
  }

  for (let i = 0; i < holeCardCount; i++) {
    state.botHand.push(state.deck.pop());
  }
  /*
   * Heads-Up Blind
   *
   * Dealer = SB
   * Non Dealer = BB
   */

  if (state.dealer === 0) {

    // YOU = Dealer / SB
    putChips(state, "player", 5);

    // BOT = BB
    putChips(state, "bot", 10);

    state.toAct = "player";

  } else {

    // BOT = Dealer / SB
    putChips(state, "bot", 5);

    // YOU = BB
    putChips(state, "player", 10);

    state.toAct = "bot";
  }


  state.street = "preflop";

  updatePlayerToCall(state);

  if (state.playerStack === 0 || state.botStack === 0) {
    state.acted.player = state.playerStack === 0;
    state.acted.bot = state.botStack === 0;
    const allInHasHigherBet =
      (state.playerStack === 0 && state.playerBet > state.botBet) ||
      (state.botStack === 0 && state.botBet > state.playerBet);
    if (!allInHasHigherBet) {
      state.acted = { player: true, bot: true };
      return advanceAfterBetting(state);
    }
    state.toAct = state.playerStack === 0 ? "bot" : "player";
  }

  state.message =
    "カードを配りました。";


  /*
   * BOTがSBなら
   * BOTから自動行動
   */
  if (state.toAct === "bot") {
    botAct(state);
  } else {
    state.message =
      `カードを配りました。Call ${state.toCall} / Raise / Fold を選んでください。`;
  }

  return state;
}

export function restartTripleDrawMatch(state) {
  if (state.gameType !== "2-7-triple-draw" ||
      !["idle", "showdown", "folded"].includes(state.street)) return state;
  return restartMatch(state, "2-7-triple-draw");
}

export function restartMatch(state, gameType = state.gameType) {
  if (!GAME_RULES[gameType]) return state;
  if (!["idle", "showdown", "folded"].includes(state.street)) return state;
  Object.assign(state, createInitialGameState());
  return startNewGame(state, gameType);
}


/* =========================================================
   Flop
   ========================================================= */


export function dealFlop(state) {
  if (state.gameType === "2-7-triple-draw") return state;

  if (state.street !== "preflop") {
    return state;
  }

  // Burn
  state.deck.pop();

state.board.push(
  state.deck.pop(),
  state.deck.pop(),
  state.deck.pop()
);
  state.street = "flop";

  state.message =
    "Flopへ進みました。";

  beginPostflopAction(state);

  return state;
}


/* =========================================================
   Turn
   ========================================================= */


export function dealTurn(state) {
  if (state.gameType === "2-7-triple-draw") return state;

  if (state.street !== "flop") {
    return state;
  }

  // Burn
  state.deck.pop();

  state.board.push(
    state.deck.pop()
  );

  state.street = "turn";

  state.message =
    "Turnへ進みました。";

  beginPostflopAction(state);

  return state;
}


/* =========================================================
   River
   ========================================================= */


export function dealRiver(state) {
  if (state.gameType === "2-7-triple-draw") return state;

  if (state.street !== "turn") {
    return state;
  }

  // Burn
  state.deck.pop();

  state.board.push(
    state.deck.pop()
  );

  state.street = "river";

  state.message =
    "Riverへ進みました。";

  beginPostflopAction(state);

  return state;
}


/* =========================================================
   Showdown
   ========================================================= */

// ========================================================
// 5 Card Omaha High
// Hole Cardsから必ず2枚 + Boardから必ず3枚
// ========================================================

function getCombinations(cards, count) {
  const results = [];

  function walk(start, current) {
    if (current.length === count) {
      results.push([...current]);
      return;
    }

    for (let i = start; i < cards.length; i++) {
      current.push(cards[i]);

      walk(
        i + 1,
        current
      );

      current.pop();
    }
  }

  walk(0, []);

  return results;
}

function evaluateOmahaHigh(
  holeCards,
  boardCards
) {
  const holeCombinations =
    getCombinations(
      holeCards,
      2
    );

  const boardCombinations =
    getCombinations(
      boardCards,
      3
    );

  let bestEvaluation = null;

  for (const hole of holeCombinations) {
    for (const board of boardCombinations) {
      const fiveCards = [
        ...hole,
        ...board,
      ];

      const evaluation =
        evaluateBestHand(
          fiveCards
        );

      if (
        bestEvaluation === null ||
        compareEvaluations(
          evaluation,
          bestEvaluation
        ) > 0
      ) {
        bestEvaluation =
          evaluation;
      }
    }
  }

  return bestEvaluation;
}

function evaluateOmahaLow(holeCards, boardCards) {
  const holeCombinations = getCombinations(holeCards, 2);
  const boardCombinations = getCombinations(boardCards, 3);

  let bestLow = null;

  for (const hole of holeCombinations) {
    for (const board of boardCombinations) {
      const fiveCards = [
        ...hole,
        ...board,
      ];

      // MIXTABLEのカードは "A♠", "10♥", "3♣" のような文字列
      const ranks = fiveCards.map((card) => {
        const rank = card.slice(0, -1);

        if (rank === "A") return 1;
        if (rank === "K") return 13;
        if (rank === "Q") return 12;
        if (rank === "J") return 11;

        return Number(rank);
      });

      // LOWは5種類すべて違うランクである必要がある
      const uniqueRanks = [...new Set(ranks)];

      if (uniqueRanks.length !== 5) {
        continue;
      }

      // 8 or better
      if (uniqueRanks.some((rank) => rank > 8)) {
        continue;
      }

      // 大きい順。例 A2345 → [5,4,3,2,1]
      const sorted = [...uniqueRanks].sort((a, b) => b - a);

      if (
        bestLow === null ||
        compareLowHands(sorted, bestLow) < 0
      ) {
        bestLow = sorted;
      }
    }
  }

  return bestLow;
}

function compareLowHands(a, b) {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;

  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] < b[i]) return -1;
    if (a[i] > b[i]) return 1;
  }

  return 0;
}
/* =========================================================
   SHOWDOWN
   Texas Hold'em / 5 Card Omaha / 5 Card Omaha Hi-Lo
   ========================================================= */

export function showdown(state) {
  if (isNewVariant(state.gameType)) return variantShowdown(state);
const isTripleDraw =
  state.gameType === "2-7-triple-draw" ||
  state.gameType === "2-7 Triple Draw";

if (!isTripleDraw && state.street !== "river") {
  return state;
}

if (isTripleDraw && state.street !== "bet3") {
  return state;
}

if (isTripleDraw) {
  if (!bettingRoundComplete(state) || state.playerBet !== state.botBet) return state;
  // Validate before changing the street or paying anything.
  evaluateDeuceToSeven(state.playerHand);
  evaluateDeuceToSeven(state.botHand);
  if (new Set([...state.playerHand, ...state.botHand]).size !== 10) {
    throw new Error("Duplicate cards across showdown hands.");
  }
}

  state.showBotCards = true;
  state.street = "showdown";
  state.toAct = null;
  state.toCall = 0;
 if (isTripleDraw) {
  state.playerEvaluation = evaluateDeuceToSeven(state.playerHand);
  state.botEvaluation = evaluateDeuceToSeven(state.botHand);

  const comparison = compareDeuceToSeven(
    state.playerEvaluation,
    state.botEvaluation
  );
  if (comparison < 0) {
    state.winner = "player";
    state.playerStack += state.pot;
    state.message =
      `YOU WIN! ${state.playerEvaluation.name} で勝利しました。`;
  } else if (comparison > 0) {
    state.winner = "bot";
    state.botStack += state.pot;
    state.message =
      `BOT WINS! ${state.botEvaluation.name} でBOTの勝利です。`;
  } else {
    state.winner = "tie";

    const playerShare = playerSplitShare(state, state.pot);
    const botShare = state.pot - playerShare;

    state.playerStack += playerShare;
    state.botStack += botShare;

    state.message =
      `TIE! 両者とも ${state.playerEvaluation.name} です。`;
  }

  state.pot = 0;
  state.playerBet = 0;
  state.botBet = 0;

  return state;
}

  const isOmaha =
    state.gameType === "5card-omaha" ||
    state.gameType === "5-card-omaha" ||
    state.gameType === "5 Card Omaha";

  const isOmahaHiLo =
    state.gameType === "5card-omaha-hi-lo" ||
    state.gameType === "5-card-omaha-hi-lo" ||
    state.gameType === "5 Card Omaha Hi/Lo" ||
    state.gameType === "5 Card Omaha Hi-Lo" ||
    state.gameType === "5 Card Omaha Hi/Lo (8 or better)";

  /* =====================================================
     TEXAS HOLD'EM
     ===================================================== */

  if (!isOmaha && !isOmahaHiLo) {
    const playerCards = [
      ...state.playerHand,
      ...state.board,
    ];

    const botCards = [
      ...state.botHand,
      ...state.board,
    ];

    state.playerEvaluation =
      evaluateBestHand(playerCards);

    state.botEvaluation =
      evaluateBestHand(botCards);

    const comparison =
      compareEvaluations(
        state.playerEvaluation,
        state.botEvaluation
      );

    if (comparison > 0) {
      state.winner = "player";

      state.playerStack += state.pot;

      state.message =
        `YOU WIN! ${state.playerEvaluation.name} で勝利しました。`;

    } else if (comparison < 0) {
      state.winner = "bot";

      state.botStack += state.pot;

      state.message =
        `BOT WINS! ${state.botEvaluation.name} でBOTの勝利です。`;

    } else {
      state.winner = "tie";

      const playerShare =
        playerSplitShare(state, state.pot);

      const botShare =
        state.pot - playerShare;

      state.playerStack += playerShare;
      state.botStack += botShare;

      state.message =
        `TIE! 両者とも ${state.playerEvaluation.name} です。`;
    }

    state.pot = 0;
    state.playerBet = 0;
    state.botBet = 0;

    return state;
  }

  /* =====================================================
     5 CARD OMAHA HIGH
     必ず Hole 2枚 + Board 3枚
     ===================================================== */

  if (isOmaha && !isOmahaHiLo) {
    state.playerEvaluation =
      evaluateOmahaHigh(
        state.playerHand,
        state.board
      );

    state.botEvaluation =
      evaluateOmahaHigh(
        state.botHand,
        state.board
      );

    const comparison =
      compareEvaluations(
        state.playerEvaluation,
        state.botEvaluation
      );

    if (comparison > 0) {
      state.winner = "player";

      state.playerStack += state.pot;

      state.message =
        `YOU WIN! ${state.playerEvaluation.name} で勝利しました。`;

    } else if (comparison < 0) {
      state.winner = "bot";

      state.botStack += state.pot;

      state.message =
        `BOT WINS! ${state.botEvaluation.name} でBOTの勝利です。`;

    } else {
      state.winner = "tie";

      const playerShare =
        playerSplitShare(state, state.pot);

      const botShare =
        state.pot - playerShare;

      state.playerStack += playerShare;
      state.botStack += botShare;

      state.message =
        `TIE! 両者とも ${state.playerEvaluation.name} です。`;
    }

    state.pot = 0;
    state.playerBet = 0;
    state.botBet = 0;

    return state;
  }

  /* =====================================================
     5 CARD OMAHA HI/LO
     8 OR BETTER
     必ず Hole 2枚 + Board 3枚
     ===================================================== */


  state.playerEvaluation =
    evaluateOmahaHigh(
      state.playerHand,
      state.board
    );

  state.botEvaluation =
    evaluateOmahaHigh(
      state.botHand,
      state.board
    );

  const playerLow =
    evaluateOmahaLow(
      state.playerHand,
      state.board
    );

  const botLow =
    evaluateOmahaLow(
      state.botHand,
      state.board
    );

  state.playerLow = playerLow;
  state.botLow = botLow;

  const highComparison =
    compareEvaluations(
      state.playerEvaluation,
      state.botEvaluation
    );

  let lowComparison = 0;

  if (playerLow && !botLow) {
    lowComparison = 1;
  } else if (!playerLow && botLow) {
    lowComparison = -1;
  } else if (playerLow && botLow) {
    const lowResult =
      compareLowHands(
        playerLow,
        botLow
      );

    if (lowResult < 0) {
      lowComparison = 1;
    } else if (lowResult > 0) {
      lowComparison = -1;
    } else {
      lowComparison = 0;
    }
  }

  /* =====================================================
     LOWが成立しない場合
     HIGH勝者がポット全部
     ===================================================== */

  if (!playerLow && !botLow) {

    if (highComparison > 0) {
      state.winner = "player";

      state.playerStack += state.pot;

      state.message =
        `YOU WIN! HIGH: ${state.playerEvaluation.name} / LOWなし`;

    } else if (highComparison < 0) {
      state.winner = "bot";

      state.botStack += state.pot;

      state.message =
        `BOT WINS! HIGH: ${state.botEvaluation.name} / LOWなし`;

    } else {
      state.winner = "tie";

      const playerShare =
        playerSplitShare(state, state.pot);

      const botShare =
        state.pot - playerShare;

      state.playerStack += playerShare;
      state.botStack += botShare;

      state.message =
        `TIE! HIGH: ${state.playerEvaluation.name} / LOWなし`;
    }

    state.pot = 0;
    state.playerBet = 0;
    state.botBet = 0;

    return state;
  }

  /* =====================================================
     HIGH / LOW にポットを分割

     奇数チップはHIGH側へ
     ===================================================== */

  const lowPot =
    Math.floor(state.pot / 2);

  const highPot =
    state.pot - lowPot;

  // If both halves tie, split the whole pot once. Rounding two odd halves
  // separately would incorrectly award two extra chips to the same seat.
  if (highComparison === 0 && lowComparison === 0) {
    const share = playerSplitShare(state, state.pot);
    state.playerStack += share;
    state.botStack += state.pot - share;
  } else {

  /* -------------------------
     HIGH POT
     ------------------------- */

  if (highComparison > 0) {
    state.playerStack += highPot;

  } else if (highComparison < 0) {
    state.botStack += highPot;

  } else {
    const playerHighShare =
      playerSplitShare(state, highPot);

    const botHighShare =
      highPot - playerHighShare;

    state.playerStack += playerHighShare;
    state.botStack += botHighShare;
  }

  /* -------------------------
     LOW POT
     ------------------------- */

  if (lowComparison > 0) {
    state.playerStack += lowPot;

  } else if (lowComparison < 0) {
    state.botStack += lowPot;

  } else {
    const playerLowShare =
      playerSplitShare(state, lowPot);

    const botLowShare =
      lowPot - playerLowShare;

    state.playerStack += playerLowShare;
    state.botStack += botLowShare;
  }
  }

/* =====================================================
   RESULT MESSAGE
   ===================================================== */

const playerLowText =
  playerLow
    ? playerLow.join("-")
    : "なし";

const botLowText =
  botLow
    ? botLow.join("-")
    : "なし";

/*
  winner は「ポット全体の結果」を表す。
  実際のチップ配当は上で既に完了している。
*/

// LOWが成立しない場合
if (!playerLow && !botLow) {

  if (highComparison > 0) {
    state.winner = "player";
    state.message =
      `YOU WIN! HIGH: ${state.playerEvaluation.name} / LOWなし`;

  } else if (highComparison < 0) {
    state.winner = "bot";
    state.message =
      `BOT WINS! HIGH: ${state.botEvaluation.name} / LOWなし`;

  } else {
    state.winner = "split";
    state.message =
      `TIE! HIGH: ${state.playerEvaluation.name} / LOWなし`;
  }

} else {

  // HIGHとLOWを両方YOUが獲得
  if (
    highComparison > 0 &&
    lowComparison > 0
  ) {
    state.winner = "player";
    state.message =
      `YOU SCOOP! HIGH: ${state.playerEvaluation.name} / LOW: ${playerLowText}`;

  // HIGHとLOWを両方BOTが獲得
  } else if (
    highComparison < 0 &&
    lowComparison < 0
  ) {
    state.winner = "bot";
    state.message =
      `BOT SCOOP! HIGH: ${state.botEvaluation.name} / LOW: ${botLowText}`;

  } else if (highComparison === 0 && lowComparison === 0) {
    state.winner = "tie";
    state.message = `TIE! HIGH: ${state.playerEvaluation.name} / LOW: ${playerLowText}`;

  // それ以外はポット分割
  } else {
    state.winner = "split";
    state.message =
      `SPLIT POT! YOU LOW: ${playerLowText} / BOT LOW: ${botLowText}`;
  }
}

state.pot = 0;
state.playerBet = 0;
state.botBet = 0;

return state;
}



/* =========================================================
   YOU - Fold
   ========================================================= */


export function playerFold(state) {
  if (isNewVariant(state.gameType)) return variantAction(state, 'fold');
  if (!canBetTripleDraw(state) || state.toAct !== "player" || state.playerStack === 0) return state;

  if (
    state.street === "idle" ||
    state.street === "showdown" ||
    state.street === "folded"
  ) {
    return state;
  }

  resetBettingRound(state);


  state.winner = "bot";

  state.botStack +=
    state.pot;


  state.pot = 0;

  state.toCall = 0;

  state.street = "folded";

  state.showBotCards = false;

  state.toAct = null;


  state.message =
    "YOU folded. BOTの勝ちです。";


  return state;
}
/* =========================================================
   YOU - Draw
   2-7 Triple Draw
   ========================================================= */

export function playerDraw(state) {
  if (isNewVariant(state.gameType)) return variantDraw(state);

  if (state.gameType !== "2-7-triple-draw") {
    return state;
  }

  if (
    state.street !== "draw1" &&
    state.street !== "draw2" &&
    state.street !== "draw3"
  ) {
    return state;
  }

  if (state.toAct !== "player") {
    return state;
  }

  if (!Array.isArray(state.selectedDiscardIndexes)) {
    state.selectedDiscardIndexes = [];
  }

  const selected = [...new Set(state.selectedDiscardIndexes)]
    .filter(index => Number.isInteger(index) && index >= 0 && index < 5)
    .sort((a, b) => b - a);
  const botDiscards = state.botDrawDone ? [] : chooseTripleDrawDiscards(state.botHand);
  if (state.deck.length < selected.length + botDiscards.length) {
    // Heads-up uses at most 40 of 52 cards. Shortage means invalid state;
    // leave both hands intact instead of inserting undefined or recycling discards.
    state.message = "デッキ残数が不足しているため交換できません。";
    return state;
  }
  if (state.dealer === 0 && !state.botDrawDone) {
    exchangeTripleDrawCards(state, "bot", botDiscards);
  }
  exchangeTripleDrawCards(state, "player", selected);
  if (state.dealer === 1 && !state.botDrawDone) {
    exchangeTripleDrawCards(state, "bot", botDiscards);
  }
  state.botDrawDone = true;

  state.selectedDiscardIndexes = [];

  if (state.street === "draw1") {
    state.street = "bet1";
  } else if (state.street === "draw2") {
    state.street = "bet2";
  } else if (state.street === "draw3") {
    state.street = "bet3";
  }

  resetBettingRound(state);
  state.message = `YOU drew ${selected.length}. BOT drew ${state.drawHistory?.at(-1)?.bot ?? botDiscards.length}.`;
  if (state.playerStack === 0 || state.botStack === 0) {
    state.acted = { player: true, bot: true };
    return advanceAfterBetting(state);
  }
  state.toAct = state.dealer === 0 ? "bot" : "player";
  if (state.toAct === "bot") botAct(state);

  return state;
}

/* =========================================================
   YOU - Check
   ========================================================= */


export function playerCheck(state) {
  if (isNewVariant(state.gameType)) return variantAction(state, 'check');
  if (!canBetTripleDraw(state)) return state;

  if (
    state.street === "idle" ||
    state.street === "showdown" ||
    state.street === "folded"
  ) {
    return state;
  }


  if (state.toAct !== "player") {
    return state;
  }


  updatePlayerToCall(state);


  if (state.toCall > 0) {

    state.message =
      `チェックできません。${state.toCall}チップのCallが必要です。`;

    return state;
  }


  state.acted.player = true;

  state.message =
    "YOU checked.";


  /*
   * すでにBOTがCheck済なら
   * Betting終了
   */
  if (bettingRoundComplete(state)) {

    return advanceAfterBetting(state);
  }


  /*
   * BOTへ
   */
  state.toAct = "bot";

  botAct(state);

  return state;
}


/* =========================================================
   YOU - Call
   ========================================================= */


export function playerCall(state, wagerAmount) {
  if (isNewVariant(state.gameType)) return variantAction(state, 'call', wagerAmount);
  if (!canBetTripleDraw(state)) return state;

  if (
    state.street === "idle" ||
    state.street === "showdown" ||
    state.street === "folded"
  ) {
    return state;
  }


  if (state.toAct !== "player") {
    return state;
  }


  updatePlayerToCall(state);


  if (state.toCall <= 0) {

    state.message =
      "Callする必要はありません。Checkできます。";

    return state;
  }


  const amount =
    state.toCall;


  const paid =
    putChips(
      state,
      "player",
      amount
    );


  updatePlayerToCall(state);


  state.acted.player = true;


  state.message =
    `YOU called ${paid}.`;


  /*
   * 両者アクション完了
   */
  if (bettingRoundComplete(state)) {

    return advanceAfterBetting(state);
  }


  /*
   * BOTへ
   */
  state.toAct = "bot";

  botAct(state);

  return state;
}


/* =========================================================
   YOU - Raise
   ========================================================= */


export function playerRaise(state, raiseTo) {
  if (isNewVariant(state.gameType)) return variantAction(state, 'raise', raiseTo);
  if (!canBetTripleDraw(state)) return state;
  if (state.playerStack === 0 || state.botStack === 0) return state;
  if (state.gameType === "2-7-triple-draw") {
    if (raiseTo !== undefined && Number(raiseTo) !== getBettingOptions(state).defaultTo) {
      state.message = 'Fixed Limit: use the specified bet amount.'; return state;
    }
    if (state.toAct === "player" && raiseTripleDraw(state, "player")) botAct(state);
    return state;
  }
  if (applyRaise(state, 'player', raiseTo)) botAct(state);
  return state;
}


/* =========================================================
   BOT
   ========================================================= */


/* =========================================================
   BOT v1
   手札・Board・To Callを考えて行動
   ========================================================= */


/**
 * カードのランクを数値化
 *
 * 2 = 2
 * ...
 * T = 10
 * J = 11
 * Q = 12
 * K = 13
 * A = 14
 */
function getCardRankValue(card) {

  if (!card) {
    return 0;
  }

  const rank =
    card.slice(0, -1);

  const values = {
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

  return values[rank] || 0;
}


/**
 * Suitを取得
 */
function getCardSuit(card) {

  if (!card) {
    return "";
  }

  return card.slice(-1);
}


/* =========================================================
   Preflop Hand Strength
   0 ～ 100
   ========================================================= */

function evaluateBotPreflopStrength(state) {

  if (
    !state.botHand ||
    state.botHand.length < 2
  ) {
    return 0;
  }


  const card1 =
    state.botHand[0];

  const card2 =
    state.botHand[1];


  const rank1 =
    getCardRankValue(card1);

  const rank2 =
    getCardRankValue(card2);


  const high =
    Math.max(
      rank1,
      rank2
    );

  const low =
    Math.min(
      rank1,
      rank2
    );


  const suited =
    getCardSuit(card1) ===
    getCardSuit(card2);


  const pair =
    rank1 === rank2;


  const gap =
    Math.abs(
      rank1 - rank2
    );


  let score = 0;


  /* =====================================================
     Pair
     ===================================================== */

  if (pair) {

    /*
     * AA = 非常に強い
     * 22でもある程度強い
     */

    score =
      48 +
      high * 3;


    if (high >= 12) {
      score += 8;
    }


    return Math.min(
      100,
      score
    );
  }


  /* =====================================================
     High Cards
     ===================================================== */

  score +=
    high * 3;


  score +=
    low * 1.3;


  /*
   * Ace
   */

  if (high === 14) {
    score += 10;
  }


  /*
   * King
   */

  if (
    high === 13 &&
    low >= 10
  ) {
    score += 7;
  }


  /*
   * Broadway
   */

  if (
    high >= 10 &&
    low >= 10
  ) {
    score += 8;
  }


  /*
   * Suited
   */

  if (suited) {
    score += 7;
  }


  /*
   * Connector
   */

  if (gap === 1) {
    score += 6;
  }


  /*
   * One Gap
   */

  if (gap === 2) {
    score += 3;
  }


  /*
   * 弱いバラバラのカード
   */

  if (
    high <= 9 &&
    low <= 6 &&
    gap >= 4 &&
    !suited
  ) {
    score -= 12;
  }


  return Math.max(
    0,
    Math.min(
      100,
      Math.round(score)
    )
  );
}


/* =========================================================
   Postflop Hand Strength
   ========================================================= */

function evaluateBotPostflopStrength(state) {

  const cards = [
    ...state.botHand,
    ...state.board,
  ];


  /*
   * Flopなら
   * Hole2 + Board3 = 5枚
   */

  if (cards.length < 5) {
    return 0;
  }


  const evaluation = state.gameType === "5card-omaha" || state.gameType === "5card-omaha-hi-lo"
    ? evaluateOmahaHigh(state.botHand, state.board)
    : evaluateBestHand(cards);


  if (!evaluation) {
    return 0;
  }


  const strengthByName = {

    "High Card":
      25,

    "One Pair":
      45,

    "Two Pair":
      65,

    "Three of a Kind":
      75,

    "Straight":
      82,

    "Flush":
      86,

    "Full House":
      92,

    "Four of a Kind":
      97,

    "Straight Flush":
      99,

    "Royal Flush":
      100,
  };


  let strength =
    strengthByName[
      evaluation.name
    ] ?? 25;


  /*
   * 少しだけランダム性を入れる
   *
   * 同じ役でも
   * 毎回完全に同じ行動にしない
   */

  const variation =
    Math.floor(
      Math.random() * 11
    ) - 5;


  strength +=
    variation;


  return Math.max(
    0,
    Math.min(
      100,
      strength
    )
  );
}


/* =========================================================
   BOTの現在の総合Strength
   ========================================================= */

function getBotStrength(state) {

  if (
    state.street === "preflop"
  ) {

    return evaluateBotPreflopStrength(
      state
    );
  }


  return evaluateBotPostflopStrength(
    state
  );
}


/* =========================================================
   Call価格の重さ
   ========================================================= */

function getCallPressure(
  state,
  botToCall
) {

  if (botToCall <= 0) {
    return 0;
  }


  /*
   * Potに対して
   * Call額がどれくらい大きいか
   */

  const potBase =
    Math.max(
      1,
      state.pot
    );


  const potRatio =
    botToCall /
    potBase;


  /*
   * Stackに対する負担
   */

  const stackBase =
    Math.max(
      1,
      state.botStack
    );


  const stackRatio =
    botToCall /
    stackBase;


  return (
    potRatio * 50 +
    stackRatio * 100
  );
}


/* =========================================================
   BOT Raise
   ========================================================= */

function botRaise(state, highestBet) {
  if (state.gameType === "2-7-triple-draw") return raiseTripleDraw(state, "bot");
  return applyRaise(state, 'bot');
}


/* =========================================================
   BOT Call
   ========================================================= */

function botCall(
  state,
  botToCall
) {

  const paid =
    putChips(
      state,
      "bot",
      botToCall
    );


  state.acted.bot =
    true;


  state.message =
    `BOT called ${paid}.`;


  updatePlayerToCall(
    state
  );


  /*
   * Betting Round終了
   */

  if (
    bettingRoundComplete(
      state
    )
  ) {

    advanceAfterBetting(
      state
    );

    return state;
  }


  /*
   * YOUへ
   */

  state.toAct =
    "player";


  return state;
}


/* =========================================================
   BOT Check
   ========================================================= */

function botCheck(state) {

  state.acted.bot =
    true;


  state.message =
    "BOT checked.";


  /*
   * YOUもすでにCheck済
   */

  if (
    bettingRoundComplete(
      state
    )
  ) {

    advanceAfterBetting(
      state
    );

    return state;
  }


  state.toAct =
    "player";


  updatePlayerToCall(
    state
  );


  state.message =
    "BOT checked. YOUの番です。";


  return state;
}


/* =========================================================
   BOT Opening SB 判定
   ========================================================= */

function isBotOpeningSmallBlind(
  state,
  botToCall
) {

  return (
    state.street === "preflop" &&
    state.dealer === 1 &&
    state.toAct === "bot" &&
    state.botBet === 5 &&
    state.playerBet === 10 &&
    botToCall === 5 &&
    state.acted.bot === false
  );
}


/* =========================================================
   BOT Main Action
   ========================================================= */

/* =========================================================
   BOT v2
   Street / Hand Strength / Board / Pot / Call額を考慮
   ========================================================= */


/**
 * Boardに同じSuitが何枚あるか
 */
function getBoardMaxSuitCountV2(state) {

  const counts = {};

  for (const card of state.board) {

    const suit =
      getCardSuit(card);

    counts[suit] =
      (counts[suit] || 0) + 1;
  }


  const values =
    Object.values(counts);


  if (values.length === 0) {
    return 0;
  }


  return Math.max(
    ...values
  );
}


/**
 * Boardに同じRankが何枚あるか
 */
function getBoardMaxRankCountV2(state) {

  const counts = {};

  for (const card of state.board) {

    const rank =
      getCardRankValue(card);

    counts[rank] =
      (counts[rank] || 0) + 1;
  }


  const values =
    Object.values(counts);


  if (values.length === 0) {
    return 0;
  }


  return Math.max(
    ...values
  );
}


/**
 * Boardがストレートになりやすい形か
 *
 * 完全な厳密判定ではなく、
 * BOT判断用の簡易判定
 */
function isConnectedBoardV2(state) {

  const ranks = [
    ...new Set(
      state.board.map(
        (card) =>
          getCardRankValue(card)
      )
    ),
  ].sort(
    (a, b) => a - b
  );


  if (ranks.length < 3) {
    return false;
  }


  for (
    let i = 0;
    i <= ranks.length - 3;
    i++
  ) {

    const span =
      ranks[i + 2] -
      ranks[i];


    if (span <= 4) {
      return true;
    }
  }


  return false;
}


/**
 * Boardの危険度
 *
 * 0～30くらい
 */
function getBoardDangerV2(state) {

  if (
    state.street === "preflop"
  ) {
    return 0;
  }


  let danger = 0;


  const maxSuit =
    getBoardMaxSuitCountV2(
      state
    );


  const maxRank =
    getBoardMaxRankCountV2(
      state
    );


  /*
   * 同Suit 3枚以上
   * Flushの可能性
   */
  if (maxSuit >= 3) {
    danger += 12;
  }


  /*
   * Pair Board
   */
  if (maxRank >= 2) {
    danger += 6;
  }


  /*
   * Trips Board
   */
  if (maxRank >= 3) {
    danger += 6;
  }


  /*
   * Connected Board
   */
  if (
    isConnectedBoardV2(state)
  ) {
    danger += 8;
  }


  /*
   * Riverでは情報が揃うので
   * 少し慎重
   */
  if (
    state.street === "river"
  ) {
    danger += 4;
  }


  return danger;
}


/**
 * Streetごとの慎重さ
 */
function getStreetCautionV2(state) {

  if (
    state.street === "preflop"
  ) {
    return 0;
  }


  if (
    state.street === "flop"
  ) {
    return 2;
  }


  if (
    state.street === "turn"
  ) {
    return 5;
  }


  if (
    state.street === "river"
  ) {
    return 9;
  }


  return 0;
}


/**
 * BOT v2 総合Strength
 */
function getBotStrengthV2(state) {

  let strength =
    getBotStrength(state);


  /*
   * Boardが危険なほど
   * 中途半端な手を少し弱く評価
   */

  const danger =
    getBoardDangerV2(state);


  const caution =
    getStreetCautionV2(state);


  if (
    strength < 75
  ) {

    strength -=
      danger * 0.35;


    strength -=
      caution * 0.4;
  }


  /*
   * 強い完成役は
   * Wet Boardでも自信を持つ
   */
  if (
    strength >= 80
  ) {

    strength +=
      danger * 0.12;
  }


  return Math.max(
    0,
    Math.min(
      100,
      strength
    )
  );
}


/**
 * BOTのStackが危険か
 */
function isBotShortStackedV2(
  state,
  amount
) {

  if (
    state.botStack <= 0
  ) {
    return true;
  }


  const ratio =
    amount /
    state.botStack;


  return ratio >= 0.30;
}


/**
 * Riverでは弱いブラフを減らす
 */
function getBluffChanceV2(state) {

  if (
    state.street === "preflop"
  ) {
    return 0.08;
  }


  if (
    state.street === "flop"
  ) {
    return 0.12;
  }


  if (
    state.street === "turn"
  ) {
    return 0.09;
  }


  if (
    state.street === "river"
  ) {
    return 0.05;
  }


  return 0.05;
}


/* =========================================================
   BOT Main Action v2
   ========================================================= */

export function botAct(state) {
  if (isNewVariant(state.gameType)) return variantBotAct(state);
  if (state.gameType === "2-7-triple-draw") {
    if (state.toAct !== "bot") return state;
    return tripleDrawBotAct(state);
  }

  /*
   * ハンド終了後は何もしない
   */

  if (
    state.street === "idle" ||
    state.street === "showdown" ||
    state.street === "folded"
  ) {

    return state;
  }


  /*
   * BOTの番でなければ何もしない
   */

  if (
    state.toAct !== "bot"
  ) {

    return state;
  }


  const highestBet =
    getHighestBet(state);


  const botToCall =
    Math.max(
      0,
      highestBet -
      state.botBet
    );

  if (state.playerStack === 0 || state.botStack === 0) {
    return botToCall > 0 ? botCall(state, botToCall) : botCheck(state);
  }


  const strength =
    getBotStrengthV2(state);


  const random =
    Math.random();


  const openingSB =
    isBotOpeningSmallBlind(
      state,
      botToCall
    );


  /* =====================================================
     Preflop
     BOT = Dealer / SB
     New Game直後
     ===================================================== */

  if (openingSB) {

    /*
     * Premium
     */

    if (
      strength >= 78
    ) {

      const raised =
        botRaise(
          state,
          highestBet
        );


      if (raised) {

        state.message =
          "BOT has a strong hand and raised.";

        return state;
      }
    }


    /*
     * Strong
     */

    if (
      strength >= 62 &&
      random < 0.45
    ) {

      const raised =
        botRaise(
          state,
          highestBet
        );


      if (raised) {

        state.message =
          `BOT raised. Call ${state.toCall} / Raise / Fold を選んでください。`;

        return state;
      }
    }


    /*
     * Heads-Up SBなので
     * New Game直後はFoldせずCall
     */

    return botCall(
      state,
      botToCall
    );
  }


  /* =====================================================
     Callが必要
     ===================================================== */

  if (
    botToCall > 0
  ) {

    const pressure =
      getCallPressure(
        state,
        botToCall
      );


    const shortStackRisk =
      isBotShortStackedV2(
        state,
        botToCall
      );


    /*
     * Call額が高いほど
     * 実質Strengthを下げる
     */

    let adjustedStrength =
      strength -
      pressure * 0.32;


    /*
     * Stackの30%以上必要なら
     * さらに慎重
     */

    if (shortStackRisk) {

      adjustedStrength -=
        8;
    }


    /*
     * Riverは特に慎重
     */

    if (
      state.street === "river" &&
      adjustedStrength < 70
    ) {

      adjustedStrength -=
        5;
    }


    /* -------------------------------------------------
       Monster
       ------------------------------------------------- */

    if (
      adjustedStrength >= 82
    ) {

      /*
       * 強い手はRaise
       */

      if (
        random < 0.65
      ) {

        const raised =
          botRaise(
            state,
            highestBet
          );


        if (raised) {

          state.message =
            `BOT raised. Call ${state.toCall} / Raise / Fold を選んでください。`;

          return state;
        }
      }


      return botCall(
        state,
        botToCall
      );
    }


    /* -------------------------------------------------
       Strong
       ------------------------------------------------- */

    if (
      adjustedStrength >= 65
    ) {

      if (
        random < 0.25
      ) {

        const raised =
          botRaise(
            state,
            highestBet
          );


        if (raised) {
          return state;
        }
      }


      return botCall(
        state,
        botToCall
      );
    }


    /* -------------------------------------------------
       Medium
       ------------------------------------------------- */

    if (
      adjustedStrength >= 48
    ) {

      /*
       * 安いCallなら参加
       */

      if (
        pressure <= 35
      ) {

        return botCall(
          state,
          botToCall
        );
      }


      /*
       * 少し高いCall
       */

      if (
        pressure <= 55 &&
        random < 0.55
      ) {

        return botCall(
          state,
          botToCall
        );
      }


return botFold(
  state
);
}
    /* -------------------------------------------------
       Weak
       ------------------------------------------------- */

    /*
     * Very Cheap Callだけ少し参加
     */

    if (
      pressure <= 12 &&
      random < 0.35
    ) {

      return botCall(
        state,
        botToCall
      );
    }


    /*
     * ごく低確率のBluff Raise
     */

    const bluffChance =
      getBluffChanceV2(
        state
      );


    if (
      random < bluffChance
    ) {

      const raised =
        botRaise(
          state,
          highestBet
        );


      if (raised) {

        state.message =
          `BOT bluff-raised. Call ${state.toCall} / Raise / Fold を選んでください。`;

        return state;
      }
    }


    /*
     * 基本Fold
     */

    return botFold(
      state
    );
  }


  /* =====================================================
     Call不要
     Check / Bet
     ===================================================== */


  /*
   * Monster
   */

  if (
    strength >= 85
  ) {

    /*
     * かなり高確率でValue Bet
     */

    if (
      random < 0.78
    ) {

      const raised =
        botRaise(
          state,
          highestBet
        );


      if (raised) {

        state.message =
          `BOT value-bet to ${state.botBet}. Call ${state.toCall} / Raise / Fold を選んでください。`;

        return state;
      }
    }


    /*
     * Slow Play
     */

    return botCheck(
      state
    );
  }


  /*
   * Strong
   */

  if (
    strength >= 68
  ) {

    if (
      random < 0.52
    ) {

      const raised =
        botRaise(
          state,
          highestBet
        );


      if (raised) {

        state.message =
          `BOT bet to ${state.botBet}. Call ${state.toCall} / Raise / Fold を選んでください。`;

        return state;
      }
    }


    return botCheck(
      state
    );
  }


  /*
   * Medium
   */

  if (
    strength >= 48
  ) {

    /*
     * RiverではMedium Handの
     * 無理なBetを減らす
     */

    const betChance =
      state.street === "river"
        ? 0.15
        : 0.28;


    if (
      random < betChance
    ) {

      const raised =
        botRaise(
          state,
          highestBet
        );


      if (raised) {
        return state;
      }
    }


    return botCheck(
      state
    );
  }


  /*
   * Weak
   *
   * 基本Check
   */

  const bluffChance =
    getBluffChanceV2(
      state
    );


  if (
    random < bluffChance
  ) {

    const raised =
      botRaise(
        state,
        highestBet
      );


    if (raised) {

      state.message =
        `BOT bluff-bet to ${state.botBet}. Call ${state.toCall} / Raise / Fold を選んでください。`;

      return state;
    }
  }


  /*
   * 弱い手は基本Check
   */

  return botCheck(
    state
  );
}

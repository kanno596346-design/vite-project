import "./style.css";

import {
  createInitialGameState,
  startNewGame,
  playerCheck,
  playerCall,
  playerRaise,
  playerFold,
  playerDraw,
  getTripleDrawBettingOptions,
  restartMatch,
  getBettingOptions,
} from "./game.js";
import { GAME_RULES, isStud, isDrawStreet, rulesDescription } from './gameRules.js';


/* =========================================================
   MIXTABLE
   Main UI
   ========================================================= */


const state =
  createInitialGameState();


window.state =
  state;


/* =========================================================
   HTML
   ========================================================= */

document.querySelector(
  "#app"
).innerHTML = `

  <main class="app-shell">

    <section class="poker-panel">

      <header class="hero">

        <p class="eyebrow">
          Experimental Mixed Poker Platform
        </p>

        <h1>
          🃏 MIXTABLE Poker
        </h1>
        <div class="game-selector">
  <label for="game-select">Game</label>
 <select id="game-select">
  <option value="holdem">Texas Hold'em</option>
  <option value="5card-omaha">5 Card Omaha</option>
  <option value="5card-omaha-hi-lo">5 Card Omaha Hi/Lo (8 or better)</option>
  <option value="2-7-triple-draw">2-7 Triple Draw</option>
  <option value="razz">Razz</option>
  <option value="razzdugi">Razzdugi</option>
  <option value="badugi">Badugi</option>
  <option value="stud">7 Card Stud</option>
  <option value="stud-hi-lo">7 Card Stud Hi-Lo (8 or better)</option>
  <option value="niu-niu">Niu Niu</option>
</select>
</div>

        <p id="gameHint" class="subtitle">
          Check / Call / Raise / Fold で
          Showdownまで自動進行します。
        </p>

      </header>


      <!-- =========================
           Controls
           ========================= -->

      <section class="controls">

        <button
          id="newGame"
          class="primary-button"
        >
          New Game
        </button>

        <button id="checkButton">
          Check
        </button>

        <button id="callButton">
          Call
        </button>

        <button id="raiseButton">
          Raise
        </button>

        <button id="foldButton">
          Fold
        </button>
        <button id="drawButton">
  Draw
</button>
        <button id="restartMatch" hidden>Restart Match</button>
        <label id="betInputLabel" for="betAmount">Raise to</label>
        <input id="betAmount" type="number" step="1" min="1" inputmode="numeric" aria-label="ベット総額または賭け金" />
        <button id="maxBetButton">Max</button>

      </section>

      <p id="tableRules" class="table-rules"></p>
      <p id="practiceNotice" class="table-rules">Experimental · Free · No guarantees · Practice and entertainment only · No real-money gambling</p>


      <!-- =========================
           Status
           ========================= -->

      <section class="status-grid">

        <div class="status-card">
          <span class="status-label">
            Pot
          </span>

          <strong id="pot">
            0
          </strong>
        </div>


        <div class="status-card">
          <span class="status-label">
            Deck
          </span>

          <strong id="deckCount">
            0
          </strong>
        </div>


        <div class="status-card">
          <span class="status-label">
            Street
          </span>

          <strong id="street">
            idle
          </strong>
        </div>


        <div class="status-card">
          <span class="status-label">
            YOU Stack
          </span>

          <strong id="playerStack">
            1000
          </strong>
        </div>


        <div class="status-card">
          <span class="status-label">
            BOT Stack
          </span>

          <strong id="botStack">
            1000
          </strong>
        </div>


        <div class="status-card">
          <span class="status-label">
            Dealer
          </span>

          <strong id="dealer">
            -
          </strong>
        </div>


        <div class="status-card">
          <span class="status-label">
            SB
          </span>

          <strong id="smallBlind">
            -
          </strong>
        </div>


        <div class="status-card">
          <span class="status-label">
            BB
          </span>

          <strong id="bigBlind">
            -
          </strong>
        </div>


        <div class="status-card">
          <span class="status-label">
            To Act
          </span>

          <strong id="toAct">
            -
          </strong>
        </div>


        <div class="status-card">
          <span class="status-label">
            To Call
          </span>

          <strong id="toCall">
            0
          </strong>
        </div>

      </section>


      <!-- =========================
           Table
           ========================= -->

      <section id="tableArea" class="table-area">


        <!-- BOT -->

        <div class="hand-section">

          <h2>
            BOT
          </h2>

          <div
            id="botHand"
            class="cards"
          >
            <span class="placeholder">
              No cards
            </span>
          </div>

          <p
            id="botResult"
            class="hand-result"
          >
            BOT: -
          </p>

        </div>


        <!-- BOARD -->

        <div id="boardSection" class="board-section">

          <h2>
            Board
          </h2>

          <div
            id="board"
            class="cards"
          >
            <span class="placeholder">
              No cards
            </span>
          </div>

        </div>


        <!-- YOU -->

        <div class="hand-section">

          <h2>
            YOU
          </h2>

          <div
            id="playerHand"
            class="cards"
          >
            <span class="placeholder">
              No cards
            </span>
          </div>

          <p
            id="playerResult"
            class="hand-result"
          >
            YOU: -
          </p>

        </div>

      </section>


      <!-- =========================
           Result
           ========================= -->

      <section class="result-section">

        <h2>
          Result
        </h2>

        <p
          id="winnerResult"
          class="winner-result"
        >
        </p>

      </section>


      <!-- =========================
           Message
           ========================= -->

      <p
        id="message"
        class="message"
      ></p>


    </section>

  </main>
`;


/* =========================================================
   Card Rendering
   ========================================================= */
function isRed(card) {
  return card.endsWith("♥") || card.endsWith("♦");
}

function syncBetLabel() {
  if (state.gameType === 'niu-niu') return;
  const amount = Number(document.getElementById('betAmount').value);
  if (!Number.isSafeInteger(amount)) return;
  const verb = state.bringInPending === 'player' ? 'Complete' :
    Math.max(state.playerBet, state.botBet) === 0 ? 'Bet' : 'Raise';
  document.getElementById('raiseButton').textContent = amount === state.playerBet + state.playerStack
    ? `All-in ${state.playerStack}` : `${verb} ${amount}`;
}
function renderCard(
  card,
  hidden = false,
  index = null,
  selectable = false,
  exposed = false
) {
  if (hidden) {
    return `
      <div class="playing-card card-back">
        ?
      </div>
    `;
  }

  const isSelected =
    selectable &&
    index !== null &&
    state.selectedDiscardIndexes.includes(index);

  const selectedClass =
    isSelected ? " discard-selected" : "";

  const clickAttribute =
    selectable && index !== null
      ? `data-discard-index="${index}" type="button" aria-pressed="${isSelected}" aria-label="${card} 交換カード"`
      : "";
  const tag = selectable ? "button" : "div";

  return `
    <${tag}
      class="playing-card ${
        isRed(card) ? "red-card" : ""
      }${selectedClass}${exposed ? " exposed-card" : ""}"
      ${exposed ? 'title="公開カード"' : ''}
      ${clickAttribute}
    >
      ${card}
    </${tag}>
  `;
}


function renderCards(
  elementId,
  cards,
  hidden = false,
  selectable = false
) {
  const element =
    document.getElementById(elementId);

  if (
    !cards ||
    cards.length === 0
  ) {
    element.innerHTML = `
      <span class="placeholder">
        No cards
      </span>
    `;
    return;
  }

  element.innerHTML =
    cards
      .map(
        (card, index) =>
          renderCard(
            card,
            Array.isArray(hidden) ? hidden.includes(index) : hidden,
            index,
            selectable,
            isStud(state.gameType) && index >= 2 && index <= 5
          )
      )
      .join("");
}


/* =========================================================
   Hand Name
   ========================================================= */

function translateHandName(
  name
) {

  const names = {

    "High Card":
      "ハイカード",

    "One Pair":
      "ワンペア",

    "Two Pair":
      "ツーペア",

    "Three of a Kind":
      "スリーカード",

    "Straight":
      "ストレート",

    "Flush":
      "フラッシュ",

    "Full House":
      "フルハウス",

    "Four of a Kind":
      "フォーカード",

    "Straight Flush":
      "ストレートフラッシュ",

    "Royal Flush":
      "ロイヤルフラッシュ",
  };


  return (
    names[name] ||
    name
  );
}


/* =========================================================
   Dealer / Blind
   ========================================================= */

function handHasStarted() {

  return (
    state.street !== "idle"
  );
}


function getDealerText() {

  if (!handHasStarted()) {
    return "-";
  }


  return (
    state.dealer === 0
      ? "YOU"
      : "BOT"
  );
}


function getSmallBlindText() {
  if (isStud(state.gameType) || state.gameType === 'niu-niu') return '-';

  if (!handHasStarted()) {
    return "-";
  }


  /*
   * Heads-Up
   * Dealer = SB
   */

  return (
    state.dealer === 0
      ? "YOU"
      : "BOT"
  );
}


function getBigBlindText() {
  if (isStud(state.gameType) || state.gameType === 'niu-niu') return '-';

  if (!handHasStarted()) {
    return "-";
  }


  return (
    state.dealer === 0
      ? "BOT"
      : "YOU"
  );
}


/* =========================================================
   To Act
   ========================================================= */

function getToActText() {

  if (
    state.street === "idle" ||
    state.street === "showdown" ||
    state.street === "folded"
  ) {
    return "-";
  }


  if (
    state.toAct === "player"
  ) {
    return "YOU";
  }


  if (
    state.toAct === "bot"
  ) {
    return "BOT";
  }


  return "-";
}


/* =========================================================
   Winner
   ========================================================= */

function getWinnerText() {
  if (
    state.street !== "showdown" &&
    state.street !== "folded"
  ) {
    return "";
  }

  if (state.winner === "player") {
    return "🏆 あなたの勝ち！";
  }

  if (state.winner === "bot") {
    return "🤖 BOTの勝ち！";
  }

  if (state.winner === "tie") {
    return "🤝 引き分け！";
  }

  if (state.winner === "split") {
    return "🤝 ポット分割！";
  }

  return "";
}




/* =========================================================
   Street 日本語補助
   ========================================================= */

function getStreetText() {

  const names = {

    idle:
      "idle",

    preflop:
      "preflop",

    flop:
      "flop",

    turn:
      "turn",

    river:
      "river",

    showdown:
      "showdown",

    folded:
      "folded",
  };


  return (
    names[state.street] ||
    state.street
  );
}


/* =========================================================
   Render
   ========================================================= */

function render() {
  const sharedBoard = GAME_RULES[state.gameType]?.family === 'board';
  document.getElementById('boardSection').hidden = !sharedBoard;
  document.getElementById('tableArea').className = `table-area${sharedBoard ? '' : ' private-table'}`;

  /* -------------------------
     Basic Status
     ------------------------- */

  document.getElementById(
    "pot"
  ).textContent =
    state.pot;


  document.getElementById(
    "deckCount"
  ).textContent =
    state.deck.length;


  document.getElementById(
    "street"
  ).textContent =
    getStreetText();


  document.getElementById(
    "playerStack"
  ).textContent =
    state.playerStack;


  document.getElementById(
    "botStack"
  ).textContent =
    state.botStack;


  document.getElementById(
    "dealer"
  ).textContent =
    getDealerText();


  document.getElementById(
    "smallBlind"
  ).textContent =
    getSmallBlindText();


  document.getElementById(
    "bigBlind"
  ).textContent =
    getBigBlindText();


  document.getElementById(
    "toAct"
  ).textContent =
    getToActText();


  document.getElementById(
    "toCall"
  ).textContent =
    state.toCall;


  document.getElementById(
    "message"
  ).textContent =
    state.message;


  /* -------------------------
     Cards
     ------------------------- */

 renderCards(
  "playerHand",
  state.playerHand,
  false,
  isDrawStreet(state) && state.toAct === "player"
);


  renderCards(
    "botHand",
    state.botHand,
    state.showBotCards ? false : isStud(state.gameType) ? [0, 1, 6] : true
  );


  renderCards(
    "board",
    state.board
  );


  /* -------------------------
     Hand Result
     ------------------------- */

  document.getElementById(
    "playerResult"
  ).textContent =
    state.playerEvaluation

      ? `YOU: ${
          translateHandName(
            state.playerEvaluation.name
          )
        }`
        + (state.gameType === "5card-omaha-hi-lo" ? ` / LOW: ${state.playerLow?.join("-") ?? "なし"}` : "")
        + (['stud-hi-lo', 'razzdugi'].includes(state.gameType) ? ` / ${state.playerSecondary?.name ?? 'LOWなし'}` : '')

      : "YOU: -";


  document.getElementById(
    "botResult"
  ).textContent =
    state.botEvaluation

      ? `BOT: ${
          translateHandName(
            state.botEvaluation.name
          )
        }`
        + (state.gameType === "5card-omaha-hi-lo" ? ` / LOW: ${state.botLow?.join("-") ?? "なし"}` : "")
        + (['stud-hi-lo', 'razzdugi'].includes(state.gameType) ? ` / ${state.botSecondary?.name ?? 'LOWなし'}` : '')

      : "BOT: -";


  /* -------------------------
     Winner
     ------------------------- */

  document.getElementById(
    "winnerResult"
  ).textContent =
    getWinnerText();


  /* =====================================================
     Button Control
     ===================================================== */


  const handFinished =
    state.street === "idle" ||
    state.street === "showdown" ||
    state.street === "folded";


  const playerTurn =
    state.toAct === "player";

  const tripleDraw = state.gameType === "2-7-triple-draw";
  const drawing = isDrawStreet(state);
  const banker = state.gameType === 'niu-niu';
  document.getElementById('gameHint').textContent = banker
    ? '配牌前に賭け金を指定し、Deal & CompareでBankerと勝負します。配当1:1。'
    : isStud(state.gameType) ? 'AnteとBring-inから開始。金色の枠は公開カード。7thのベット後にShowdownします。'
    : 'Check / Call / Raise / Foldで自動進行。ドローではカードを選び、0枚交換も選べます。';
  const bringPending = state.bringInPending === 'player';
  const bettingBlocked = drawing;
  document.getElementById("drawButton").disabled = !drawing || !playerTurn;
  document.getElementById("drawButton").textContent = drawing
    ? (state.selectedDiscardIndexes.length === 0 ? "Stand Pat (0)" : `Draw (${state.selectedDiscardIndexes.length})`)
    : "Draw";
  const bettingOptions = getBettingOptions(state);
  const amountInput = document.getElementById('betAmount');
  const maxAmount = banker ? Math.min(state.playerStack, state.botStack) : bettingOptions.maxTo;
  amountInput.min = String(banker ? 1 : Math.min(bettingOptions.minTo, maxAmount));
  amountInput.max = String(maxAmount);
  amountInput.value = String(banker ? Math.min(10, maxAmount) : bettingOptions.defaultTo);
  amountInput.disabled = handFinished || drawing || !playerTurn || (!banker && !bettingOptions.canRaise);
  document.getElementById('betInputLabel').textContent = banker ? `Wager (1–${maxAmount})` : `Bet to (${amountInput.min}–${maxAmount})`;
  document.getElementById('maxBetButton').disabled = amountInput.disabled;
  document.getElementById('tableRules').textContent = rulesDescription(handFinished
    ? document.getElementById('game-select').value || state.gameType : state.gameType)
    + (state.bringIn ? ` Bring-in: ${state.bringIn === 'player' ? 'YOU' : 'BOT'}。公開カードは金色の枠。` : '');
  document.getElementById('callButton').textContent = banker ? 'Deal & Compare' : bringPending ? 'Bring-in 5' : `Call ${Math.min(state.toCall, state.playerStack)}`;
  document.getElementById("raiseButton").textContent = bringPending ? 'Complete 10' :
    bettingOptions.defaultTo === state.playerBet + state.playerStack ? `All-in ${state.playerStack}` :
      `${Math.max(state.playerBet, state.botBet) === 0 ? 'Bet' : 'Raise'} ${bettingOptions.defaultTo}`;
  const matchFinished = state.playerStack <= 0 || state.botStack <= 0;
  document.getElementById("game-select").disabled = !handFinished;
  document.getElementById("restartMatch").hidden = !matchFinished || !handFinished;
  document.getElementById("restartMatch").disabled = !handFinished;


  /*
   * New Game
   *
   * ハンド途中で誤って
   * New Gameを押せないようにする
   */

  document.getElementById(
    "newGame"
  ).disabled =
    matchFinished || !(
      state.street === "idle" ||
      state.street === "showdown" ||
      state.street === "folded"
    );


  /*
   * Check
   */

  document.getElementById(
    "checkButton"
  ).disabled =
    handFinished ||
    bettingBlocked ||
    banker || bringPending ||
    !playerTurn ||
    state.toCall > 0;


  /*
   * Call
   */

  document.getElementById(
    "callButton"
  ).disabled =
    handFinished ||
    bettingBlocked ||
    !playerTurn ||
    (!banker && !bringPending && state.toCall <= 0) ||
    state.playerStack <= 0;


  /*
   * Raise
   */

  document.getElementById(
    "raiseButton"
  ).disabled =
    handFinished ||
    bettingBlocked ||
    state.botStack <= 0 ||
    !bettingOptions.canRaise || banker ||
    !playerTurn ||
    state.playerStack <= 0 ||
    state.playerStack <= state.toCall;


  /*
   * Fold
   */

  document.getElementById(
    "foldButton"
  ).disabled =
    handFinished ||
    drawing ||
    banker ||
    !playerTurn;
}


/* =========================================================
   New Game
   ========================================================= */

document
  .getElementById(
    "newGame"
  )
  .addEventListener(
    "click",
    () => {

    const selectedGame =
  document.getElementById(
    "game-select"
  ).value;

startNewGame(
  state,
  selectedGame
);
      render();
    }
  );


/* =========================================================
   Check
   ========================================================= */

document.getElementById("restartMatch").addEventListener("click", () => {
  restartMatch(state, document.getElementById("game-select").value);
  render();
});

document
  .getElementById(
    "checkButton"
  )
  .addEventListener(
    "click",
    () => {

      playerCheck(
        state
      );

      render();
    }
  );


/* =========================================================
   Call
   ========================================================= */

document
  .getElementById(
    "callButton"
  )
  .addEventListener(
    "click",
    () => {

      playerCall(
        state,
        state.gameType === 'niu-niu' ? Number(document.getElementById('betAmount').value) : undefined
      );

      render();
    }
  );


/* =========================================================
   Raise
   ========================================================= */

document
  .getElementById(
    "raiseButton"
  )
  .addEventListener(
    "click",
    () => {

      playerRaise(
        state,
        Number(document.getElementById('betAmount').value)
      );

      render();
    }
  );


/* =========================================================
   Fold
   ========================================================= */

document
  .getElementById(
    "foldButton"
  )
  .addEventListener(
    "click",
    () => {

      playerFold(
        state
      );

      render();
    }
  );
/* =========================================================
   Draw
   ========================================================= */

document
  .getElementById(
    "drawButton"
  )
  .addEventListener(
    "click",
    () => {

      playerDraw(
        state
      );

      render();
    }
  );

/* =========================================================
   First Render
   ========================================================= */

render();
document.getElementById('maxBetButton').addEventListener('click', () => {
  const input = document.getElementById('betAmount');
  input.value = input.max;
  syncBetLabel();
  input.focus?.();
});
document.getElementById('betAmount').addEventListener('input', syncBetLabel);
// ============================================
// Game Selector
// ============================================

const gameSelect = document.getElementById("game-select");

if (gameSelect) {
  gameSelect.addEventListener("change", () => render());
}

/* =========================================================
   2-7 Triple Draw
   カード選択 / 選択解除
   ========================================================= */

document.addEventListener("click", (e) => {
  const card = e.target.closest("[data-discard-index]");

  if (!card) {
    return;
  }

  if (!['2-7-triple-draw', 'badugi'].includes(state.gameType)) {
    return;
  }

  if (!["draw1", "draw2", "draw3"].includes(state.street) || state.toAct !== "player") {
    return;
  }

  const index = Number(card.dataset.discardIndex);

  if (!Array.isArray(state.selectedDiscardIndexes)) {
    state.selectedDiscardIndexes = [];
  }

  const position =
    state.selectedDiscardIndexes.indexOf(index);

  if (position === -1) {
    state.selectedDiscardIndexes.push(index);
  } else {
    state.selectedDiscardIndexes.splice(position, 1);
  }

  render();
  document.querySelector(`[data-discard-index="${index}"]`)?.focus?.();
});

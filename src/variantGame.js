import { createDeck, shuffle } from './deck.js';
import { isStud, isDrawStreet, isTerminal } from './gameRules.js';
import { applyRaise, getBettingOptions } from './betting.js';
import { rankOf, suitOf, evaluateAceToFive, evaluateBadugi, evaluateNiuNiu,
  evaluateBestHand, evaluateExposed, compareEvaluations } from './variantEvaluator.js';

const other = who => who === 'player' ? 'bot' : 'player';
const lowStud = state => ['razz', 'razzdugi'].includes(state.gameType);
const exposed = (state, who) => state[`${who}Hand`].slice(2, Math.min(6, state[`${who}Hand`].length));
function pay(state, who, amount, bet = true) {
  const paid = Math.min(state[`${who}Stack`], Math.max(0, amount));
  state[`${who}Stack`] -= paid;
  state.pot += paid;
  if (bet) state[`${who}Bet`] += paid;
  return paid;
}
function resetRound(state) {
  Object.assign(state, { playerBet: 0, botBet: 0, toCall: 0, raisesThisStreet: 0,
    raiseLockedFor: null, lastFullRaise: 10, studFourthBig: false, acted: { player: false, bot: false } });
}
function refund(state) {
  const matched = Math.min(state.playerBet, state.botBet);
  for (const who of ['player', 'bot']) {
    const excess = state[`${who}Bet`] - matched;
    state[`${who}Stack`] += excess;
    state.pot -= excess;
    state[`${who}Bet`] = matched;
  }
  state.toCall = 0;
}
function roundComplete(state) {
  return !state.bringInPending && state.acted.player && state.acted.bot &&
    (state.playerBet === state.botBet || state.playerStack === 0 || state.botStack === 0);
}
function firstExposed(state) {
  const comparison = compareEvaluations(evaluateExposed(exposed(state, 'player'), lowStud(state)),
    evaluateExposed(exposed(state, 'bot'), lowStud(state)));
  if (comparison === 0) return state.dealer === 0 ? 'bot' : 'player';
  return comparison > 0 ? 'player' : 'bot';
}
function bringInSeat(state) {
  const suitRank = { '♣': 0, '♦': 1, '♥': 2, '♠': 3 };
  const p = state.playerHand[2], b = state.botHand[2];
  const difference = rankOf(p, lowStud(state)) - rankOf(b, lowStud(state)) || suitRank[suitOf(p)] - suitRank[suitOf(b)];
  return (lowStud(state) ? difference > 0 : difference < 0) ? 'player' : 'bot';
}
function setTurn(state, who) {
  state.toAct = who;
  state.toCall = Math.max(0, state.botBet - state.playerBet);
  if (who === 'bot') variantBotAct(state);
  return state;
}
export function startVariant(state, type) {
  if (!isTerminal(state)) return state;
  if (state.playerStack <= 0 || state.botStack <= 0) {
    state.message = '対戦終了です。Restart Matchで新しい対戦を開始できます。';
    return state;
  }
  Object.assign(state, { gameType: type, dealer: type === 'niu-niu' ? 1 : 1 - state.dealer,
    deck: shuffle(createDeck()), playerHand: [], botHand: [], board: [], discardPile: [], drawHistory: [],
    drawRound: 0, selectedDiscardIndexes: [], pot: 0, winner: null, showBotCards: false,
    playerEvaluation: null, botEvaluation: null, playerLow: null, botLow: null,
    playerSecondary: null, botSecondary: null, bringInPending: null, bringIn: null, botDrawDone: false });
  resetRound(state);
  if (type === 'niu-niu') {
    state.street = 'wager'; state.toAct = 'player';
    state.message = '賭け金を指定し、Deal & Compareで配牌します。BOTがBanker、配当1:1・特殊役なし。';
    return state;
  }
  const count = type === 'badugi' ? 4 : 3;
  // Deal round the table; position also determines tied exposed-board action.
  for (let i = 0; i < count; i++) for (const who of state.dealer === 0 ? ['bot', 'player'] : ['player', 'bot']) {
    state[`${who}Hand`].push(state.deck.pop());
  }
  if (type === 'badugi') {
    state.street = 'preflop';
    const sb = state.dealer === 0 ? 'player' : 'bot';
    pay(state, sb, 5); pay(state, other(sb), 10);
    state.message = 'Badugi：4枚配布。3回のドローで最善の異ランク・異スートを作ります。';
    if (state.playerStack === 0 || state.botStack === 0) {
      const allInHigher = (state.playerStack === 0 && state.playerBet > state.botBet) ||
        (state.botStack === 0 && state.botBet > state.playerBet);
      if (!allInHigher) { state.acted = { player: true, bot: true }; return advanceVariant(state); }
      state.acted.player = state.playerStack === 0;
      state.acted.bot = state.botStack === 0;
      return setTurn(state, state.playerStack === 0 ? 'bot' : 'player');
    }
    return setTurn(state, sb);
  }
  pay(state, 'player', 1, false); pay(state, 'bot', 1, false);
  state.street = 'third';
  state.message = 'Ante 1。2枚裏＋1枚表から7thまで進みます。';
  if (state.playerStack === 0 || state.botStack === 0) return runStudAllIn(state);
  const bring = bringInSeat(state);
  state.bringIn = bring;
  pay(state, bring, 5);
  if (state[`${bring}Stack`] === 0) {
    state.acted[bring] = true;
    return setTurn(state, other(bring));
  }
  state.bringInPending = bring;
  return setTurn(state, bring);
}

function bestBadugiDiscards(hand) {
  const best = evaluateBadugi(hand);
  return hand.map((card, index) => best.cards.includes(card) ? -1 : index).filter(index => index !== -1);
}
function exchange(state, who, indexes) {
  if (state.deck.length < indexes.length) throw new Error('Insufficient deck.');
  for (const index of indexes) {
    state.discardPile.push(state[`${who}Hand`][index]);
    state[`${who}Hand`][index] = state.deck.pop();
  }
  const entry = state.drawHistory.at(-1);
  entry[who] = indexes.length; entry.order.push(who);
}
function beginBadugiDraw(state, round) {
  Object.assign(state, { street: `draw${round}`, drawRound: round, toAct: 'player',
    selectedDiscardIndexes: [], botDrawDone: false });
  state.drawHistory.push({ round, player: null, bot: null, order: [] });
  if (state.dealer === 0) {
    exchange(state, 'bot', bestBadugiDiscards(state.botHand));
    state.botDrawDone = true;
  }
  state.message = `Badugi Draw ${round}：0～4枚を選択して交換。${state.botDrawDone ? ` BOTは${state.drawHistory.at(-1).bot}枚交換。` : ''}`;
  return state;
}
export function variantDraw(state) {
  if (state.gameType !== 'badugi' || !isDrawStreet(state) || state.toAct !== 'player') return state;
  const selected = [...new Set(Array.isArray(state.selectedDiscardIndexes) ? state.selectedDiscardIndexes : [])]
    .filter(index => Number.isInteger(index) && index >= 0 && index < 4);
  const botIndexes = state.botDrawDone ? [] : bestBadugiDiscards(state.botHand);
  if (state.deck.length < selected.length + botIndexes.length) {
    state.message = 'デッキ不足のため交換できません。'; return state;
  }
  if (state.dealer === 0 && !state.botDrawDone) exchange(state, 'bot', botIndexes);
  exchange(state, 'player', selected);
  if (state.dealer === 1 && !state.botDrawDone) exchange(state, 'bot', botIndexes);
  state.botDrawDone = true;
  state.selectedDiscardIndexes = [];
  state.street = `bet${state.drawRound}`;
  resetRound(state);
  if (state.playerStack === 0 || state.botStack === 0) {
    state.acted = { player: true, bot: true }; return advanceVariant(state);
  }
  state.message = `YOU ${selected.length}枚 / BOT ${state.drawHistory.at(-1).bot}枚交換。`;
  return setTurn(state, state.dealer === 0 ? 'bot' : 'player');
}
function dealStudNext(state) {
  const next = { third: 'fourth', fourth: 'fifth', fifth: 'sixth', sixth: 'seventh' }[state.street];
  if (!next) return false;
  if (state.deck.length < 3) throw new Error('Insufficient deck for Stud street.');
  state.discardPile.push(state.deck.pop()); // burn before each subsequent street
  for (const who of state.dealer === 0 ? ['bot', 'player'] : ['player', 'bot']) state[`${who}Hand`].push(state.deck.pop());
  state.street = next;
  resetRound(state);
  return true;
}
function runStudAllIn(state) {
  refund(state);
  while (dealStudNext(state)) { /* Each player still receives all seven cards. */ }
  state.acted = { player: true, bot: true };
  return variantShowdown(state);
}
function advanceVariant(state) {
  if (!roundComplete(state)) return state;
  refund(state);
  if (state.gameType === 'badugi') {
    if (state.street === 'bet3') return variantShowdown(state);
    return beginBadugiDraw(state, state.street === 'preflop' ? 1 : Number(state.street.at(-1)) + 1);
  }
  if (state.street === 'seventh') return variantShowdown(state);
  if (state.playerStack === 0 || state.botStack === 0) return runStudAllIn(state);
  dealStudNext(state);
  state.message = `${state.street}：公開カードで先手を決定。`;
  return setTurn(state, firstExposed(state));
}
function splitShare(state, amount) {
  return Math.floor(amount / 2) + (state.dealer === 1 ? amount % 2 : 0);
}
function distribute(state, amount, comparison) {
  if (comparison > 0) state.playerStack += amount;
  else if (comparison < 0) state.botStack += amount;
  else { const share = splitShare(state, amount); state.playerStack += share; state.botStack += amount - share; }
}
export function variantShowdown(state) {
  const final = state.gameType === 'badugi' ? 'bet3' : 'seventh';
  if (state.street !== final || !roundComplete(state) || state.playerBet !== state.botBet) return state;
  const expected = state.gameType === 'badugi' ? 4 : 7;
  const cards = [...state.playerHand, ...state.botHand];
  if (state.playerHand.length !== expected || state.botHand.length !== expected ||
      new Set(cards).size !== cards.length || cards.some(card => typeof card !== 'string' ||
        !/^(A|K|Q|J|10|[2-9])[♠♥♦♣]$/.test(card))) throw new Error('Invalid showdown hands.');
  let p, b, secondaryP = null, secondaryB = null;
  if (state.gameType === 'badugi') { p = evaluateBadugi(state.playerHand); b = evaluateBadugi(state.botHand); }
  else if (lowStud(state)) {
    p = evaluateAceToFive(state.playerHand); b = evaluateAceToFive(state.botHand);
    if (state.gameType === 'razzdugi') { secondaryP = evaluateBadugi(state.playerHand); secondaryB = evaluateBadugi(state.botHand); }
  } else {
    p = evaluateBestHand(state.playerHand); b = evaluateBestHand(state.botHand);
    if (state.gameType === 'stud-hi-lo') { secondaryP = evaluateAceToFive(state.playerHand, 8); secondaryB = evaluateAceToFive(state.botHand, 8); }
  }
  const c1 = compareEvaluations(p, b);
  const hasSecond = !!(secondaryP || secondaryB);
  const c2 = !secondaryP ? (secondaryB ? -1 : 0) : !secondaryB ? 1 : compareEvaluations(secondaryP, secondaryB);
  const before = state.playerStack;
  if (!hasSecond || c1 === 0 && c2 === 0) distribute(state, state.pot, c1);
  else {
    distribute(state, Math.ceil(state.pot / 2), c1);
    distribute(state, Math.floor(state.pot / 2), c2);
  }
  const won = state.playerStack - before;
  state.winner = c1 === 0 && (!hasSecond || c2 === 0) ? 'tie' :
    won === state.pot ? 'player' : won === 0 ? 'bot' : 'split';
  Object.assign(state, { playerEvaluation: p, botEvaluation: b, playerSecondary: secondaryP,
    botSecondary: secondaryB, showBotCards: true, street: 'showdown', toAct: null, toCall: 0,
    message: `${state.winner === 'player' ? 'YOU WIN' : state.winner === 'bot' ? 'BOT WINS' : state.winner === 'tie' ? 'TIE' : 'SPLIT POT'}! YOU: ${p.name}${secondaryP ? ` / ${secondaryP.name}` : ''} / BOT: ${b.name}${secondaryB ? ` / ${secondaryB.name}` : ''}` });
  state.pot = 0; state.playerBet = 0; state.botBet = 0;
  return state;
}

export function niuWager(state, requested) {
  if (state.gameType !== 'niu-niu' || state.street !== 'wager') return state;
  const maximum = Math.min(state.playerStack, state.botStack);
  const amount = requested === undefined ? Math.min(10, maximum) : Number(requested);
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > maximum) {
    state.message = `賭け金は1～${maximum}の整数で指定してください。`; return state;
  }
  pay(state, 'player', amount); pay(state, 'bot', amount);
  for (let i = 0; i < 5; i++) { state.playerHand.push(state.deck.pop()); state.botHand.push(state.deck.pop()); }
  state.playerEvaluation = evaluateNiuNiu(state.playerHand); state.botEvaluation = evaluateNiuNiu(state.botHand);
  const comparison = compareEvaluations(state.playerEvaluation, state.botEvaluation);
  // With distinct highest cards and suit tiebreaking, a physical tie cannot occur.
  const winner = comparison > 0 ? 'player' : 'bot';
  state[`${winner}Stack`] += state.pot;
  Object.assign(state, { street: 'showdown', winner, showBotCards: true, pot: 0, playerBet: 0,
    botBet: 0, toCall: 0, toAct: null,
    message: `${winner === 'player' ? 'YOU WIN' : 'BANKER WINS'}! ${state.playerEvaluation.name} / ${state.botEvaluation.name}・賭け金${amount}・配当1:1` });
  return state;
}

export function variantAction(state, action, amount) {
  if (state.gameType === 'niu-niu') return action === 'call' ? niuWager(state, amount) : state;
  return act(state, 'player', action, amount);
}
function act(state, who, action, amount) {
  if (!['check', 'call', 'raise', 'fold'].includes(action)) return state;
  if (isTerminal(state) || isDrawStreet(state) || state.toAct !== who) return state;
  const needed = Math.max(0, state[`${other(who)}Bet`] - state[`${who}Bet`]);
  if (action === 'fold') {
    if (state[`${who}Stack`] === 0) return state;
    const winner = other(who); state[`${winner}Stack`] += state.pot;
    Object.assign(state, { pot: 0, winner, street: 'folded', toAct: null, toCall: 0,
      playerBet: 0, botBet: 0, bringInPending: null, showBotCards: false,
      message: `${who === 'player' ? 'YOU' : 'BOT'} folded.` });
    return state;
  }
  if (action === 'raise') {
    if (!applyRaise(state, who, amount)) return state;
    state.bringInPending = null;
    if (state.toAct === 'bot') variantBotAct(state);
    return state;
  }
  if (action === 'check' && (needed > 0 || state.bringInPending)) return state;
  if (action === 'call') {
    if (needed === 0 && state.bringInPending !== who) return state;
    pay(state, who, needed);
    state.bringInPending = null;
  }
  state.acted[who] = true;
  state.message = `${who === 'player' ? 'YOU' : 'BOT'} ${action === 'call' ? `called ${needed}` : 'checked'}.`;
  if (roundComplete(state)) return advanceVariant(state);
  return setTurn(state, other(who));
}
export function variantBotAct(state) {
  if (state.toAct !== 'bot' || isTerminal(state) || isDrawStreet(state) || state.gameType === 'niu-niu') return state;
  const options = getBettingOptions(state, 'bot');
  const hand = state.botHand;
  let strength;
  if (state.gameType === 'badugi') {
    const evaluation = evaluateBadugi(hand);
    strength = evaluation.category * 20 + (14 + evaluation.values[0]);
  } else if (lowStud(state)) {
    const ranks = hand.map(card => rankOf(card, true));
    strength = 35 + new Set(ranks.filter(rank => rank <= 8)).size * 10 - ranks.filter(rank => rank > 10).length * 3;
  } else {
    const counts = new Map();
    for (const card of hand) counts.set(rankOf(card), (counts.get(rankOf(card)) ?? 0) + 1);
    strength = hand.length >= 5 ? 30 + evaluateBestHand(hand).category * 10 :
      35 + (Math.max(...counts.values()) - 1) * 20 + Math.max(...hand.map(card => rankOf(card)));
    if (state.gameType === 'stud-hi-lo') strength += new Set(hand.filter(card => rankOf(card, true) <= 8).map(card => rankOf(card, true))).size * 3;
  }
  if (state.playerStack === 0 || state.botStack === 0) return act(state, 'bot', options.call > 0 ? 'call' : 'check');
  if (strength >= 80 && Math.random() < 0.35 && options.canRaise) return act(state, 'bot', 'raise');
  if (state.bringInPending === 'bot') return act(state, 'bot', 'call');
  if (options.call > 0) {
    if (strength < 35 && options.call > state.pot * 0.5 && Math.random() < 0.5) return act(state, 'bot', 'fold');
    return act(state, 'bot', 'call');
  }
  return act(state, 'bot', 'check');
}

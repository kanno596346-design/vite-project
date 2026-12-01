import test from 'node:test';
import assert from 'node:assert/strict';
import * as game from '../src/game.js';
import { evaluateDeuceToSeven as low, compareDeuceToSeven as compareLow,
  evaluateFiveCards, evaluateBestHand, compareEvaluations } from '../src/handEvaluator.js';
import { createDeck } from '../src/deck.js';

const seven = ['7♠', '5♣', '4♦', '3♣', '2♠'];
const eight = ['8♣', '5♠', '4♥', '3♦', '2♣'];

test('high poker: every category, wheel, kicker order, and equal ranks across suits', () => {
  const fixtures = [
    ['A♠ J♣ 9♦ 7♥ 4♠', 0, 'High Card', [14, 11, 9, 7, 4]],
    ['K♠ K♥ A♣ 9♦ 5♠', 1, 'One Pair', [13, 14, 9, 5]],
    ['9♣ 9♥ Q♠ Q♦ A♣', 2, 'Two Pair', [12, 9, 14]],
    ['7♥ 7♦ 7♣ K♠ 4♠', 3, 'Three of a Kind', [7, 13, 4]],
    ['A♥ 2♠ 3♣ 4♥ 5♠', 4, 'Straight', [5]],
    ['2♦ 3♥ 4♣ 5♠ 6♦', 4, 'Straight', [6]],
    ['A♦ J♦ 9♦ 7♦ 4♦', 5, 'Flush', [14, 11, 9, 7, 4]],
    ['K♥ K♣ K♦ A♠ A♥', 6, 'Full House', [13, 14]],
    ['8♥ 8♣ 8♦ 8♠ Q♣', 7, 'Four of a Kind', [8, 12]],
    ['5♣ 6♣ 7♣ 8♣ 9♣', 8, 'Straight Flush', [9]],
    ['10♠ J♠ Q♠ K♠ A♠', 8, 'Royal Flush', [14]],
  ];
  let previous;
  for (const [cards, category, name, values] of fixtures) {
    const evaluation = evaluateFiveCards(cards.split(' '));
    assert.deepEqual([evaluation.category, evaluation.name, evaluation.values], [category, name, values]);
    if (previous) assert.ok(compareEvaluations(evaluation, previous) > 0, name);
    previous = evaluation;
  }
  const pair = evaluateFiveCards('K♠ K♥ A♣ 9♦ 5♠'.split(' '));
  assert.equal(compareEvaluations(pair, evaluateFiveCards('K♣ K♦ A♥ 9♣ 5♦'.split(' '))), 0);
  assert.ok(compareEvaluations(pair, evaluateFiveCards('K♣ K♦ A♥ 9♣ 4♦'.split(' '))) > 0);
});

function withRandom(value, run) {
  const original = Math.random;
  Math.random = () => value;
  try { return run(); } finally { Math.random = original; }
}
function fixture(extra = {}) {
  const s = game.createInitialGameState();
  Object.assign(s, { gameType: '2-7-triple-draw', street: 'bet1', drawRound: 1,
    playerHand: [...seven], botHand: [...eight], toAct: 'player', ...extra });
  s.deck = createDeck().filter(card => ![...s.playerHand, ...s.botHand].includes(card));
  s.discardPile = [];
  s.drawHistory = [];
  return s;
}
function assertCards(s) {
  const cards = [...s.deck, ...s.playerHand, ...s.botHand, ...s.discardPile];
  assert.equal(cards.length, 52);
  assert.equal(new Set(cards).size, 52);
  assert.equal(s.playerHand.length, 5);
  assert.equal(s.botHand.length, 5);
}

test('2-7 all nine categories and same-category kickers', () => {
  const ordered = [
    seven,
    ['2♠', '2♥', '7♦', '5♣', '4♥'],
    ['2♠', '2♥', '3♦', '3♣', '4♥'],
    ['2♠', '2♥', '2♦', '5♣', '4♥'],
    ['2♠', '3♥', '4♦', '5♣', '6♥'],
    ['2♠', '3♠', '4♠', '5♠', '7♠'],
    ['2♠', '2♥', '2♦', '3♣', '3♥'],
    ['2♠', '2♥', '2♦', '2♣', '4♥'],
    ['2♠', '3♠', '4♠', '5♠', '6♠'],
  ];
  ordered.forEach((hand, i) => assert.equal(low(hand).category, 8 - i));
  for (let i = 0; i < ordered.length; i++) {
    for (let j = 0; j < ordered.length; j++) {
      assert.equal(Math.sign(compareLow(low(ordered[i]), low(ordered[j]))), Math.sign(i - j));
    }
  }
  const cases = [
    [seven, ['7♣', '6♥', '4♠', '3♦', '2♥']],
    [['2♠', '2♥', '7♦', '5♣', '4♥'], ['3♠', '3♥', '6♦', '5♣', '4♥']],
    [['2♠', '2♥', '7♦', '5♣', '4♥'], ['2♠', '2♥', '8♦', '5♣', '4♥']],
    [['3♠', '3♥', '2♦', '2♣', '7♥'], ['4♠', '4♥', '2♦', '2♣', '5♥']],
    [['3♠', '3♥', '2♦', '2♣', '7♥'], ['3♠', '3♥', '2♦', '2♣', '8♥']],
    [['2♠', '2♥', '2♦', '7♣', '5♥'], ['2♠', '2♥', '2♦', '8♣', '4♥']],
    [['2♠', '2♥', '2♦', '3♣', '3♥'], ['2♠', '2♥', '2♦', '4♣', '4♥']],
    [['2♠', '2♥', '2♦', '2♣', '4♥'], ['2♠', '2♥', '2♦', '2♣', '5♥']],
    [['2♠', '3♠', '4♠', '5♠', '7♠'], ['2♥', '3♥', '4♥', '5♥', '8♥']],
    [['2♠', '3♠', '4♠', '5♠', '6♠'], ['3♥', '4♥', '5♥', '6♥', '7♥']],
  ];
  for (const [a, b] of cases) assert.ok(compareLow(low(a), low(b)) < 0);
  assert.equal(low(['A♠', '2♥', '3♦', '4♣', '5♥']).category, 8);
  assert.equal(low(['A♠', 'K♥', 'Q♦', 'J♣', '10♥']).category, 4);
  assert.equal(low(['A♠', '2♠', '3♠', '4♠', '5♠']).category, 3);
});

test('2-7 rejects invalid ranks, suits, counts and duplicate physical cards', () => {
  for (const hand of [[], null, [...seven, '8♥'],
    ['0♠', ...seven.slice(1)], ['15♠', ...seven.slice(1)],
    ['7x', ...seven.slice(1)], [undefined, ...seven.slice(1)],
    ['7♠', '7♠', ...seven.slice(2)]]) assert.throws(() => low(hand));
  assert.equal(low(seven.map(card => ({ rank: card.slice(0, -1), suit: card.slice(-1) }))).category, 8);
});

for (const dealer of [0, 1]) {
  test(`dealer ${dealer}: blinds, preflop and all draw/bet orders`, () => withRandom(0.99, () => {
    const s = game.createInitialGameState();
    s.dealer = 1 - dealer;
    game.startNewGame(s, '2-7-triple-draw');
    assert.equal(s.dealer, dealer);
    assert.equal(s.toAct, 'player');
    if (dealer === 0) {
      assert.deepEqual([s.playerBet, s.botBet, s.toCall], [5, 10, 5]);
      assert.deepEqual(s.acted, { player: false, bot: false });
      game.playerCall(s);
    } else {
      assert.deepEqual([s.playerBet, s.botBet, s.toCall], [10, 10, 0]);
      assert.deepEqual(s.acted, { player: false, bot: true });
      game.playerCheck(s);
    }
    for (let round = 1; round <= 3; round++) {
      assert.equal(s.street, `draw${round}`);
      assert.equal(s.drawHistory.at(-1).order[0], dealer === 0 ? 'bot' : undefined);
      game.playerDraw(s);
      assert.equal(s.street, `bet${round}`);
      assert.deepEqual(s.drawHistory.at(-1).order, dealer === 0 ? ['bot', 'player'] : ['player', 'bot']);
      assert.deepEqual(s.acted, { player: false, bot: dealer === 0 });
      game.playerCheck(s);
      assertCards(s);
    }
    assert.equal(s.street, 'showdown');
    const oldDealer = s.dealer;
    const total = s.playerStack + s.botStack;
    game.startNewGame(s, '2-7-triple-draw');
    assert.equal(s.dealer, 1 - oldDealer);
    assert.equal(s.street, 'preflop');
    assert.equal(s.drawHistory.length, 0);
    assert.equal(s.discardPile.length, 0);
    assert.equal(s.playerStack + s.botStack + s.pot, total);
    assertCards(s);
  }));

  for (let count = 0; count <= 5; count++) {
    test(`dealer ${dealer}: replace exactly ${count} selected cards, BOT pat, conserve 52`, () => withRandom(0.99, () => {
      const s = fixture({ dealer, acted: { player: false, bot: true } });
      game.playerCheck(s); // bet1 -> draw2
      const hand = [...s.playerHand];
      const botHand = [...s.botHand];
      s.selectedDiscardIndexes = Array.from({ length: count }, (_, i) => i);
      game.playerDraw(s);
      hand.forEach((card, i) => assert.equal(s.playerHand[i] === card, i >= count));
      assert.deepEqual(s.botHand, botHand);
      assert.equal(s.drawHistory.at(-1).bot, 0);
      assert.equal(s.discardPile.length, count);
      assertCards(s);
    }));
  }
}

test('invalid/duplicate selection indexes are ignored; exhausted deck leaves hands intact', () => withRandom(0.99, () => {
  const s = fixture({ street: 'draw1', dealer: 1 });
  const original = [...s.playerHand];
  s.selectedDiscardIndexes = [0, 0, -1, 5, 1.5, '2', NaN];
  game.playerDraw(s);
  assert.notEqual(s.playerHand[0], original[0]);
  assert.deepEqual(s.playerHand.slice(1), original.slice(1));
  assert.equal(s.discardPile.length, 1);
  const empty = fixture({ street: 'draw1', dealer: 1, selectedDiscardIndexes: [0] });
  empty.deck = [];
  const before = structuredClone(empty);
  game.playerDraw(empty);
  assert.equal(empty.street, before.street);
  assert.deepEqual(empty.playerHand, before.playerHand);
  assert.deepEqual(empty.botHand, before.botHand);
  assert.ok(empty.message.includes('不足'));
}));

test('BOT breaks pairs, straights, flushes and high cards; retains a made low', () => withRandom(0.99, () => {
  for (const [hand, count] of [
    [eight, 0],
    [['2♥', '2♦', '4♣', '5♠', '7♥'], 1],
    [['2♥', '3♦', '4♣', '5♠', '6♥'], 1],
    [['2♥', '3♥', '4♥', '5♥', '7♥'], 1],
    [['A♥', 'K♦', 'Q♣', 'J♠', '10♥'], 5],
  ]) {
    const s = fixture({ botHand: hand, dealer: 0, acted: { player: false, bot: true } });
    game.playerCheck(s);
    assert.equal(s.drawHistory.at(-1).bot, count);
    assertCards(s);
  }
}));

test('fixed-limit bet units, per-street caps, short all-ins and reopening', () => withRandom(0.99, () => {
  for (const [street, unit, cap] of [['preflop', 10, 3], ['bet1', 10, 4], ['bet2', 20, 4], ['bet3', 20, 4]]) {
    const s = fixture({ street, drawRound: street === 'preflop' ? 0 : Number(street.at(-1)) });
    assert.equal(game.getTripleDrawBettingOptions(s).unit, unit);
    game.playerRaise(s);
    if (street === 'bet3') {
      assert.equal(s.street, 'showdown');
      assert.equal(s.playerStack, 1000 + unit);
    } else {
      assert.equal(s.playerBet, unit);
      assert.equal(s.botBet, unit);
    }
    const blocked = fixture({ street, raisesThisStreet: cap });
    const before = structuredClone(blocked);
    game.playerRaise(blocked);
    assert.deepEqual(blocked, before);
  }
  // BOT has acted, then YOU raise all-in by less than half a bet.
  const s = fixture({ playerStack: 13, playerBet: 0, botBet: 10,
    pot: 10, acted: { player: false, bot: true } });
  game.playerRaise(s);
  assert.equal(s.street, 'draw2');
  assert.equal(s.playerStack, 0);
  assert.equal(s.pot, 26);
  // YOU checked; BOT makes an under-half all-in bet. YOU can call, not raise.
  const t = fixture({ dealer: 1, botStack: 3, botHand: ['7♥', '5♦', '4♣', '3♦', '2♥'] });
  withRandom(0, () => game.playerCheck(t));
  assert.equal(t.toCall, 3);
  assert.equal(t.raiseLockedFor, 'player');
  assert.equal(game.getTripleDrawBettingOptions(t).canRaise, false);
  game.playerCall(t);
  assert.equal(t.street, 'draw2');
}));

test('Fold awards entire pot once, clears bets, and rejects off-turn/draw actions', () => {
  const s = fixture({ pot: 75, playerBet: 25, botBet: 50 });
  const total = s.playerStack + s.botStack + s.pot;
  game.playerFold(s);
  assert.equal(s.botStack, 1075);
  assert.equal(s.pot, 0);
  assert.deepEqual([s.playerBet, s.botBet, s.toCall], [0, 0, 0]);
  game.playerFold(s);
  assert.equal(s.playerStack + s.botStack + s.pot, total);
  for (const extra of [{ street: 'draw1' }, { toAct: 'bot' }]) {
    const state = fixture(extra);
    const before = structuredClone(state);
    game.playerFold(state);
    assert.deepEqual(state, before);
  }
});

test('showdown waits for betting, rejects invalid hands atomically, pays odd chip left of dealer', () => {
  const waiting = fixture({ street: 'bet3', pot: 21 });
  const original = structuredClone(waiting);
  game.showdown(waiting);
  assert.deepEqual(waiting, original);
  for (const dealer of [0, 1]) {
    const s = fixture({ street: 'bet3', pot: 21, dealer,
      botHand: ['7♣', '5♠', '4♥', '3♦', '2♣'], acted: { player: true, bot: true } });
    game.showdown(s);
    assert.equal(s.winner, 'tie');
    assert.equal(s.playerStack, dealer === 1 ? 1011 : 1010);
    assert.equal(s.botStack, dealer === 0 ? 1011 : 1010);
    assert.equal(s.showBotCards, true);
    const settled = structuredClone(s);
    game.showdown(s);
    assert.deepEqual(s, settled);
  }
  const invalid = fixture({ street: 'bet3', botHand: seven, acted: { player: true, bot: true } });
  const before = structuredClone(invalid);
  assert.throws(() => game.showdown(invalid));
  assert.deepEqual(invalid, before);
});

test('New Game cannot erase an active pot; bust requires explicit match restart', () => {
  const s = fixture({ pot: 50 });
  const original = structuredClone(s);
  game.startNewGame(s, '2-7-triple-draw');
  assert.deepEqual(s, original);
  game.startNewGame(s, 'holdem');
  assert.deepEqual(s, original);
  const busted = fixture({ street: 'folded', playerStack: 0, botStack: 2000, pot: 0, toAct: null });
  game.startNewGame(busted, '2-7-triple-draw');
  assert.equal(busted.street, 'folded');
  assert.equal(busted.playerStack, 0);
  game.restartTripleDrawMatch(busted);
  assert.equal(busted.street, 'preflop');
  assert.equal(busted.playerStack + busted.botStack + busted.pot, 2000);
});

test('all short blind combinations (1..10 chips, both dealer positions) settle and finish', () => withRandom(0.99, () => {
  for (const dealer of [0, 1]) for (let player = 1; player <= 10; player++) for (let bot = 1; bot <= 10; bot++) {
    const s = game.createInitialGameState();
    Object.assign(s, { dealer, playerStack: player, botStack: bot });
    game.startNewGame(s, '2-7-triple-draw');
    let steps = 0;
    while (s.street !== 'showdown' && steps++ < 15) {
      if (s.street.startsWith('draw')) game.playerDraw(s);
      else if (s.toCall > 0) game.playerCall(s);
      else game.playerCheck(s);
      assert.equal(s.playerStack + s.botStack + s.pot, player + bot);
      assertCards(s);
    }
    assert.equal(s.street, 'showdown', `${dealer}/${player}/${bot}`);
  }
}));

test('both players exchange five on all three draws: 30 discards, 12 remaining, no recycling', () => withRandom(0.99, () => {
  const deck = createDeck();
  const high = deck.filter(card => ['10', 'J', 'Q', 'K', 'A'].includes(card.slice(0, -1)));
  const botHand = high.splice(0, 5);
  const low = deck.filter(card => ![...seven, ...botHand, ...high].includes(card));
  const s = fixture({ street: 'preflop', dealer: 1, botHand,
    acted: { player: false, bot: true } });
  const draws = [];
  for (let round = 0; round < 3; round++) draws.push(...low.splice(0, 5), ...high.splice(0, 5));
  s.deck = [...low, ...high, ...draws.reverse()];
  game.playerCheck(s);
  for (let round = 1; round <= 3; round++) {
    s.selectedDiscardIndexes = [0, 1, 2, 3, 4];
    game.playerDraw(s);
    assert.equal(s.drawHistory.at(-1).bot, 5);
    game.playerCheck(s);
    assertCards(s);
  }
  assert.equal(s.street, 'showdown');
  assert.equal(s.discardPile.length, 30);
  assert.equal(s.deck.length, 12);
}));

test('other games: 60 complete hands per game with mixed raises and alternating dealers', () => {
  const original = Math.random;
  let seed = 789;
  Math.random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  try {
    for (const type of ['holdem', '5card-omaha', '5card-omaha-hi-lo']) {
      for (let hand = 0; hand < 60; hand++) {
        const s = game.createInitialGameState();
        s.dealer = hand % 2;
        game.startNewGame(s, type);
        let steps = 0;
        while (!['showdown', 'folded'].includes(s.street) && steps++ < 40) {
          assert.equal(s.toAct, 'player');
          if (hand % 2 === 0 && s.raisesThisStreet < 2) game.playerRaise(s);
          else if (s.toCall > 0) game.playerCall(s);
          else game.playerCheck(s);
          assert.equal(s.playerStack + s.botStack + s.pot, 2000);
        }
        assert.ok(['showdown', 'folded'].includes(s.street), type);
        assert.equal(s.pot, 0);
      }
    }
  } finally { Math.random = original; }
});

test('high-poker comparisons choose strongest of 7 cards and correct kickers', () => {
  const straightFlush = ['9♠', '10♠', 'J♠', 'Q♠', 'K♠'];
  const quads = ['A♠', 'A♥', 'A♦', 'A♣', 'K♥'];
  assert.ok(compareEvaluations(evaluateFiveCards(straightFlush), evaluateFiveCards(quads)) > 0);
  assert.equal(evaluateBestHand([...straightFlush, '2♥', '3♦']).name, 'Straight Flush');
  assert.ok(compareEvaluations(evaluateFiveCards(['A♠', 'K♥', '9♦', '5♣', '3♥']),
    evaluateFiveCards(['A♥', 'Q♠', '9♣', '5♦', '3♠'])) > 0);
});

test('Holdem/Omaha/Omaha Hi-Lo independently known high/low winners and chip settlement', () => {
  const scenarios = [
    { gameType: 'holdem', playerHand: ['A♠', 'A♥'], botHand: ['K♠', 'K♥'],
      board: ['A♦', '7♣', '4♥', '2♠', '9♦'], winner: 'player' },
    { gameType: '5card-omaha', playerHand: ['A♠', 'A♥', '3♦', '5♣', '6♠'],
      botHand: ['K♠', 'K♥', '3♣', '5♦', '6♥'], board: ['A♦', 'K♦', '8♥', '9♠', '9♦'], winner: 'player' },
    // High hand must use two hole cards; a royal flush on board cannot be played alone.
    { gameType: '5card-omaha', playerHand: ['A♥', 'A♦', '3♦', '5♣', '6♠'],
      botHand: ['8♠', '9♠', '3♣', '5♦', '6♥'], board: ['A♠', 'K♠', 'Q♠', 'J♠', '10♠'], winner: 'bot' },
    // YOU scoop high and the A2345 low.
    { gameType: '5card-omaha-hi-lo', playerHand: ['A♠', '2♥', 'K♠', 'K♥', 'J♦'],
      botHand: ['6♣', '8♥', 'Q♣', 'Q♥', '10♦'], board: ['3♠', '4♦', '5♣', 'K♦', '9♥'], winner: 'player' },
    // BOT wins high with a seven-high straight; YOU win low with A2345.
    { gameType: '5card-omaha-hi-lo', playerHand: ['A♠', '2♥', 'J♣', '10♥', '8♦'],
      botHand: ['K♠', 'K♥', '6♣', '7♥', 'Q♣'], board: ['3♠', '4♦', '5♣', 'K♦', '9♥'], winner: 'split' },
    // No low: all chips go to the high winner.
    { gameType: '5card-omaha-hi-lo', playerHand: ['A♠', 'A♥', '3♦', '5♣', '6♠'],
      botHand: ['K♠', 'K♥', '3♣', '5♦', '6♥'], board: ['A♦', 'K♦', '8♥', '9♠', '9♦'], winner: 'player' },
  ];
  for (const scenario of scenarios) {
    const s = game.createInitialGameState();
    Object.assign(s, scenario, { street: 'river', pot: 100 });
    game.showdown(s);
    assert.equal(s.winner, scenario.winner, JSON.stringify(scenario));
    assert.equal(s.pot, 0);
    assert.equal(s.playerStack + s.botStack, 2100);
    assert.equal(s.toAct, null);
    assert.equal(s.playerStack, scenario.winner === 'player' ? 1100 : scenario.winner === 'split' ? 1050 : 1000);
  }
});

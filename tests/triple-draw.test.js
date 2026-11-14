import test from 'node:test';
import assert from 'node:assert/strict';
import * as game from '../src/game.js';
import * as before from '../src/game_before_2_7_fix_backup.js';

const drawing = s => ['draw1', 'draw2', 'draw3'].includes(s.street);
const ended = s => ['showdown', 'folded'].includes(s.street);
function act(s, raise = false) {
  if (drawing(s)) game.playerDraw(s);
  else if (raise && s.playerStack >= s.toCall + 20 && s.botStack > 0 && s.raisesThisStreet < 2) game.playerRaise(s);
  else if (s.toCall > 0) game.playerCall(s);
  else game.playerCheck(s);
}

test('all streets, BOT exchanges, and round resets', () => {
  const random = Math.random;
  Math.random = () => 0.99;
  try {
    const s = game.createInitialGameState();
    game.startNewGame(s, '2-7-triple-draw');
    const streets = [s.street];
    game.playerCheck(s);
    streets.push(s.street);
    for (let i = 1; i <= 3; i++) {
      s.botHand = ['A♠', 'K♥', 'Q♦', 'J♣', '10♠'];
      const oldBot = [...s.botHand];
      s.raisesThisStreet = 2;
      game.playerDraw(s);
      assert.notDeepEqual(s.botHand, oldBot);
      assert.equal(s.raisesThisStreet, 0);
      assert.equal(s.playerBet, 0);
      assert.equal(s.botBet, 0);
      assert.equal(s.toCall, 0);
      streets.push(s.street);
      game.playerCheck(s);
      streets.push(s.street);
    }
    assert.deepEqual(streets, ['preflop', 'draw1', 'bet1', 'draw2', 'bet2', 'draw3', 'bet3', 'showdown']);
  } finally { Math.random = random; }
});

test('bet actions cannot corrupt a draw street', () => {
  const s = game.createInitialGameState();
  s.gameType = '2-7-triple-draw';
  for (const street of ['draw1', 'draw2', 'draw3']) {
    s.street = street;
    s.toAct = 'player';
    const original = structuredClone(s);
    for (const action of [game.playerCheck, game.playerCall, game.playerRaise, game.botAct]) {
      action(s);
      assert.deepEqual(s, original);
    }
  }
});

test('short all-in call refunds unmatched chips and finishes remaining draws', () => {
  const s = game.createInitialGameState();
  game.startNewGame(s, '2-7-triple-draw');
  Object.assign(s, { street: 'bet1', drawRound: 1, playerStack: 5, botStack: 970,
    playerBet: 0, botBet: 20, pot: 30, toAct: 'player', acted: { player: false, bot: true } });
  game.playerCall(s);
  assert.equal(s.street, 'draw2');
  assert.equal(s.botStack, 985);
  assert.equal(s.pot, 20);
  game.playerDraw(s);
  assert.equal(s.street, 'draw3');
  game.playerDraw(s);
  assert.equal(s.street, 'showdown');
  assert.equal(s.playerStack + s.botStack + s.pot, 1005);
});

test('2-7 showdown: low cards, pairs, straights, flushes, ace high and ties', () => {
  const seven = ['7♠', '5♣', '4♦', '3♣', '2♠'];
  for (const [playerHand, botHand, winner] of [
    [seven, ['8♣', '5♠', '4♥', '3♦', '2♣'], 'player'],
    [seven, ['2♥', '2♦', '4♣', '5♠', '7♥'], 'player'],
    [seven, ['6♣', '5♠', '4♥', '3♦', '2♣'], 'player'],
    [seven, ['7♥', '5♥', '4♥', '3♥', '2♥'], 'player'],
    [seven, ['A♣', '5♠', '4♥', '3♦', '2♣'], 'player'],
    [seven, ['7♣', '5♠', '4♥', '3♦', '2♣'], 'tie'],
    [['9♣', '5♠', '4♥', '3♦', '2♣'], seven, 'bot'],
  ]) {
    const s = game.createInitialGameState();
    Object.assign(s, { gameType: '2-7-triple-draw', street: 'bet3', playerHand, botHand, pot: 20,
      acted: { player: true, bot: true } });
    game.showdown(s);
    assert.equal(s.winner, winner);
    assert.equal(s.pot, 0);
    assert.equal(s.toAct, null);
  }
});

test('1000 mixed-action hands including short blinds: terminate and conserve chips/cards', () => {
  const random = Math.random;
  let seed = 12345;
  Math.random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  try {
    for (let i = 0; i < 1000; i++) {
      const s = game.createInitialGameState();
      s.dealer = i % 2;
      s.playerStack = i % 3 === 0 ? 1 + i % 31 : 1000;
      s.botStack = i % 5 === 0 ? 1 + i % 23 : 1000;
      const total = s.playerStack + s.botStack;
      game.startNewGame(s, '2-7-triple-draw');
      let turns = 0;
      while (!ended(s) && turns++ < 50) {
        assert.equal(s.toAct, 'player');
        if (drawing(s)) s.selectedDiscardIndexes = [0, 1, 2, 3, 4].filter(() => Math.random() < 0.5);
        if (!drawing(s) && i % 17 === 0 && s.playerStack > 0) game.playerFold(s);
        else act(s, i % 2 === 0);
        assert.equal(s.playerStack + s.botStack + s.pot, total);
        assert.ok(s.playerStack >= 0 && s.botStack >= 0);
        const cards = [...s.playerHand, ...s.botHand, ...s.deck, ...s.discardPile];
        assert.equal(cards.length, 52);
        assert.equal(new Set(cards).size, cards.length);
      }
      assert.ok(ended(s), JSON.stringify(s));
    }
  } finally { Math.random = random; }
});

test('baseline initial deals are preserved after introducing formal NL/PL betting', () => {
  const random = Math.random;
  try {
    for (const type of ['holdem', '5card-omaha', '5card-omaha-hi-lo']) {
      const run = api => {
        let seed = 42;
        Math.random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
        const s = api.createInitialGameState();
        api.startNewGame(s, type);
        const trace = [structuredClone(s)];
        for (let n = 0; !ended(s) && n < 40; n++) {
          if (n % 3 === 0 && s.raisesThisStreet < 2) api.playerRaise(s);
          else if (s.toCall > 0) api.playerCall(s);
          else api.playerCheck(s);
          trace.push(structuredClone(s));
        }
        return trace;
      };
      const current = run(game);
      const baseline = run(before);
      for (const initial of [current[0], baseline[0]]) {
        delete initial.lastFullRaise; delete initial.raiseLockedFor; delete initial.bringInPending;
      }
      assert.deepEqual(current[0], baseline[0], `${type}: initial deal`);
      // Wager amounts intentionally change to NL/PL. Check ending economics
      // rather than requiring obsolete twenty-chip/two-raise house behavior.
      assert.ok(ended(current.at(-1)));
      assert.equal(current.at(-1).playerStack + current.at(-1).botStack, 2000);
    }
  } finally { Math.random = random; }
});

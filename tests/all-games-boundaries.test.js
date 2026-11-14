import test from 'node:test';
import assert from 'node:assert/strict';
import * as game from '../src/game.js';
import { createDeck } from '../src/deck.js';

const types = ['holdem', '5card-omaha', '5card-omaha-hi-lo'];
function fixture(type, street, extra) {
  const s = game.createInitialGameState();
  const deck = createDeck();
  const count = type === 'holdem' ? 2 : 5;
  Object.assign(s, { gameType: type, street, toAct: 'player',
    playerHand: Array.from({ length: count }, () => deck.pop()),
    botHand: Array.from({ length: count }, () => deck.pop()),
    board: Array.from({ length: ({ preflop: 0, flop: 3, turn: 4, river: 5 })[street] }, () => deck.pop()),
    ...extra });
  s.deck = deck;
  return s;
}
for (const type of types) {
  test(`${type}: short calls and BOT all-ins finish all remaining streets`, () => {
    for (const street of ['preflop', 'flop', 'turn', 'river']) {
      for (const who of ['player', 'bot']) {
        const s = fixture(type, street, { pot: 20, playerBet: who === 'bot' ? 20 : 0,
          botBet: who === 'player' ? 20 : 0,
          playerStack: who === 'player' ? 3 : 0, botStack: who === 'bot' ? 3 : 1000,
          toAct: who, acted: { player: who === 'bot', bot: who === 'player' } });
        const total = s.playerStack + s.botStack + s.pot;
        if (who === 'player') game.playerCall(s); else game.botAct(s);
        assert.equal(s.street, 'showdown', `${type}/${street}/${who}`);
        assert.equal(s.board.length, 5);
        assert.equal(s.pot, 0);
        assert.equal(s.playerStack + s.botStack, total);
        assert.ok(s.playerStack >= 0 && s.botStack >= 0);
      }
    }
  });
  test(`${type}: short all-in raise, off-turn fold and active New Game`, () => {
    const s = fixture(type, 'flop', { playerStack: 3, pot: 20 });
    const total = s.playerStack + s.botStack + s.pot;
    game.playerRaise(s);
    assert.equal(s.street, 'showdown');
    assert.equal(s.playerStack + s.botStack, total);
    const active = fixture(type, 'flop', { toAct: 'bot', pot: 50 });
    const original = structuredClone(active);
    game.playerFold(active);
    game.startNewGame(active, type);
    assert.deepEqual(active, original);
    Object.assign(active, { street: 'folded', toAct: null, pot: 0, playerStack: 0, botStack: 2000 });
    game.startNewGame(active, type);
    assert.equal(active.playerStack, 0);
    game.restartMatch(active);
    assert.equal(active.gameType, type);
    assert.equal(active.playerStack + active.botStack + active.pot, 2000);
  });
  test(`${type}: 288 short-blind combinations conserve chips and terminate`, () => {
    const random = Math.random;
    Math.random = () => 0.99;
    try {
      for (let player = 1; player <= 12; player++) for (let bot = 1; bot <= 12; bot++) for (const dealer of [0, 1]) {
        const s = game.createInitialGameState();
        Object.assign(s, { playerStack: player, botStack: bot, dealer });
        game.startNewGame(s, type);
        for (let turn = 0; !['showdown', 'folded'].includes(s.street) && turn < 20; turn++) {
          assert.equal(s.toAct, 'player');
          if (s.toCall > 0) game.playerCall(s); else game.playerCheck(s);
        }
        assert.ok(['showdown', 'folded'].includes(s.street));
        assert.equal(s.playerStack + s.botStack + s.pot, player + bot);
        assert.equal(s.pot, 0);
      }
    } finally { Math.random = random; }
  });
}

test('BOT recognises rank 10 preflop and does not treat it as zero', () => {
  const s = fixture('holdem', 'preflop', { botHand: ['10♠', '10♥'],
    playerBet: 10, botBet: 5, pot: 15, dealer: 1, toAct: 'bot' });
  game.botAct(s);
  assert.equal(s.botBet, 20);
  assert.equal(s.toCall, 10);
});

test('Omaha BOT cannot use a five-card flush entirely from its hole cards', () => {
  const original = Math.random;
  Math.random = () => 0.5;
  try {
    for (const type of ['5card-omaha', '5card-omaha-hi-lo']) {
      const s = fixture(type, 'flop', { toAct: 'bot',
        playerHand: ['A♥', 'A♦', '7♥', '8♥', '10♥'],
        botHand: ['2♠', '3♠', '4♠', '5♠', '6♠'], board: ['K♥', 'Q♦', '9♣'] });
      game.botAct(s);
      assert.equal(s.botBet, 0);
      assert.equal(s.toAct, 'player');
      assert.equal(s.acted.bot, true);
    }
  } finally { Math.random = original; }
});

test('Hi/Lo double ties split the whole pot equally; partial ties award odd chip left of button', () => {
  for (const dealer of [0, 1]) {
    const tied = fixture('5card-omaha-hi-lo', 'river', { dealer, pot: 10,
      playerHand: ['A♠','2♥','K♠','K♥','J♦'], botHand: ['A♥','2♣','Q♣','Q♥','10♦'],
      board: ['3♠','4♦','5♣','9♦','9♥'] });
    game.showdown(tied);
    assert.equal(tied.winner, 'tie');
    assert.equal(tied.playerStack, 1005);
    assert.equal(tied.botStack, 1005);
    const quartered = fixture('5card-omaha-hi-lo', 'river', { dealer, pot: 10,
      playerHand: ['K♠','Q♥','A♣','3♦','J♥'], botHand: ['K♥','Q♣','A♥','4♣','10♥'],
      board: ['2♠','5♦','7♣','K♦','Q♠'] });
    game.showdown(quartered);
    assert.equal(quartered.winner, 'split');
    assert.equal(quartered.playerStack, dealer === 1 ? 1008 : 1007);
    assert.equal(quartered.botStack, dealer === 1 ? 1002 : 1003);
    assert.equal(quartered.pot, 0);
  }
});

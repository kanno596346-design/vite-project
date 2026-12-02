import assert from 'node:assert/strict';
import test from 'node:test';
import { createPokerEvents } from '../src/analytics-events.js';
import { GAME_RULES } from '../src/gameRules.js';

test('analytics defaults to no consent and drops events rather than keeping a backlog', () => {
  const sent = [];
  const blocked = createPokerEvents({ mode: 'six_seat', send: (...event) => sent.push(event) });
  blocked.start('holdem');
  blocked.end('showdown');
  assert.deepEqual(sent, []);
});

test('each supported game has consistent start, end and replay events with an allowlisted payload', () => {
  for (const game of Object.keys(GAME_RULES)) {
    const sent = [];
    const tracker = createPokerEvents({ mode: 'heads_up', hasConsent: () => true, send: (...event) => sent.push(event) });
    tracker.start('unknown-query-value');
    tracker.start({ toString: () => game, extra: 'not an event dimension' });
    tracker.start(game);
    tracker.start(game);
    tracker.end('untrusted-outcome');
    tracker.end('showdown');
    tracker.end('showdown');
    tracker.start(game);
    const dimensions = { game_variant: game, table_mode: 'heads_up' };
    assert.deepEqual(sent, [
      ['poker_game_start', dimensions],
      ['poker_game_end', { ...dimensions, outcome: 'showdown' }],
      ['poker_game_start', dimensions],
      ['poker_replay', dimensions],
    ]);
  }
});

test('withdrawing consent clears in-progress tracking and later consent starts fresh', () => {
  let consent = true;
  const sent = [];
  const tracker = createPokerEvents({ mode: 'six_seat', hasConsent: () => consent, send: (...event) => sent.push(event) });
  tracker.start('holdem');
  consent = false;
  tracker.end('fold');
  consent = true;
  tracker.start('badugi');
  tracker.end('fold');
  assert.deepEqual(sent.map(([name]) => name), ['poker_game_start', 'poker_game_start', 'poker_game_end']);
  assert.deepEqual(sent.at(-1)[1], { game_variant: 'badugi', table_mode: 'six_seat', outcome: 'fold' });
});

test('lookup and transport failures stay out of gameplay', () => {
  let delivered = 0;
  const broken = createPokerEvents({
    mode: 'six_seat',
    hasConsent: () => { throw new Error('lookup unavailable'); },
    send: () => { delivered++; },
  });
  assert.doesNotThrow(() => broken.start('razz'));
  assert.equal(delivered, 0);
  const transport = createPokerEvents({
    mode: 'six_seat',
    hasConsent: () => true,
    send: () => { throw new Error('transport unavailable'); },
  });
  assert.doesNotThrow(() => {
    transport.start('razz');
    transport.end('fold');
  });
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { createAnalyticsConsent } from '../src/analytics-consent.js';
import { createPokerEvents } from '../src/analytics-events.js';

function memoryStorage() {
  const values = new Map();
  return { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
}

test('consent defaults off, persists choices, and is read on every event', () => {
  const storage = memoryStorage();
  const consent = createAnalyticsConsent(() => storage);
  const otherTab = createAnalyticsConsent(() => storage);
  const sent = [];
  const events = createPokerEvents({ mode: 'six_seat', hasConsent: consent.hasConsent, send: (name, params) => sent.push({ name, params }) });
  events.start('holdem');
  assert.equal(consent.read(), 'unset');
  assert.equal(consent.choose('denied'), true);
  events.start('holdem');
  assert.deepEqual(sent, []);
  assert.equal(consent.choose('granted'), true);
  assert.equal(otherTab.hasConsent(), true);
  events.start('holdem');
  assert.equal(otherTab.choose('denied'), true);
  events.end('showdown');
  events.start('razz');
  assert.equal(sent.length, 1);
  assert.equal(sent[0].name, 'poker_game_start');
  assert.equal(createAnalyticsConsent(() => storage).hasConsent(), false);
});

test('inaccessible or unwritable storage and invalid values fail closed', () => {
  const blocked = createAnalyticsConsent(() => { throw new Error('storage denied'); });
  assert.equal(blocked.hasConsent(), false);
  assert.equal(blocked.choose('granted'), false);
  const readOnly = createAnalyticsConsent(() => ({
    getItem: () => 'granted',
    setItem: () => { throw new Error('read only'); },
  }));
  assert.equal(readOnly.choose('denied'), false);
  assert.equal(readOnly.hasConsent(), false);
  assert.equal(createAnalyticsConsent(() => ({ getItem: () => 'invalid' })).hasConsent(), false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// A small DOM adapter exercises the real main.js event handlers without a browser
// or added dependencies. Layout, native input and CSS still need a real browser.
test('main.js controls: three draws, selection, showdown, next game, restart and other games', async () => {
  const originalDocument = globalThis.document;
  const originalWindow = globalThis.window;
  const originalRandom = Math.random;
  const nodes = new Map();
  class Element {
    disabled = false;
    hidden = false;
    textContent = '';
    value = '';
    listeners = new Map();
    content = '';
    set innerHTML(html) {
      this.content = html;
      if (this.id === 'app') {
        for (const [, id] of html.matchAll(/id="([^"]+)"/g)) {
          const node = new Element();
          node.id = id;
          nodes.set(id, node);
        }
      }
    }
    get innerHTML() { return this.content; }
    addEventListener(type, handler) { this.listeners.set(type, handler); }
    click() {
      assert.equal(this.disabled, false, `${this.id} should be enabled`);
      this.listeners.get('click')?.();
    }
  }
  const app = new Element();
  app.id = 'app';
  nodes.set('app', app);
  const documentListeners = new Map();
  globalThis.document = {
    querySelector: selector => nodes.get(selector.slice(1)) ?? null,
    getElementById: id => nodes.get(id) ?? null,
    addEventListener: (type, handler) => documentListeners.set(type, handler),
  };
  globalThis.window = {};
  Math.random = () => 0.99;
  const hooks = registerHooks({
    load(url, context, nextLoad) {
      return url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : nextLoad(url, context);
    },
  });
  const node = id => nodes.get(id);
  const select = index => documentListeners.get('click')({
    target: { closest: () => ({ dataset: { discardIndex: String(index) } }) },
  });
  try {
    await import('../src/main.js');
    node('game-select').value = '2-7-triple-draw';
    node('newGame').click();
    const s = window.state;
    node('checkButton').click();
    for (let round = 1; round <= 3; round++) {
      assert.equal(s.street, `draw${round}`);
      for (const id of ['checkButton', 'callButton', 'raiseButton', 'foldButton', 'newGame']) {
        assert.equal(node(id).disabled, true, id);
      }
      const hand = [...s.playerHand];
      select(0);
      select(0);
      assert.deepEqual(s.selectedDiscardIndexes, []);
      select(round - 1);
      assert.ok(node('playerHand').innerHTML.includes('discard-selected'));
      node('drawButton').click();
      hand.forEach((card, i) => assert.equal(s.playerHand[i] === card, i !== round - 1));
      assert.equal(s.street, `bet${round}`);
      assert.equal(node('drawButton').disabled, true);
      select(3);
      assert.deepEqual(s.selectedDiscardIndexes, []);
      node('checkButton').click();
    }
    assert.equal(s.street, 'showdown');
    assert.ok(!node('botHand').innerHTML.includes('card-back'));
    assert.ok(node('winnerResult').textContent.length > 0);
    assert.equal(node('pot').textContent, 0);
    node('newGame').click();
    assert.equal(s.street, 'preflop');
    assert.equal(s.dealer, 0);
    assert.equal(node('checkButton').disabled, true);
    assert.equal(node('callButton').disabled, false);
    node('foldButton').click();
    assert.equal(s.street, 'folded');
    s.playerStack = 0;
    s.botStack = 2000;
    node('newGame').click(); // engine rejects a busted player's ordinary new hand
    assert.equal(node('restartMatch').hidden, false);
    node('restartMatch').click();
    assert.equal(s.street, 'preflop');
    assert.equal(s.playerStack + s.botStack + s.pot, 2000);
    node('foldButton').click();
    for (const type of ['holdem', '5card-omaha', '5card-omaha-hi-lo']) {
      node('game-select').value = type;
      node('newGame').click();
      let steps = 0;
      while (!['showdown', 'folded'].includes(s.street) && steps++ < 30) {
        assert.equal(node('drawButton').disabled, true);
        node(s.toCall > 0 ? 'callButton' : 'checkButton').click();
      }
      assert.equal(s.street, 'showdown', type);
      assert.equal(s.pot, 0);
    }
  } finally {
    hooks.deregister();
    Math.random = originalRandom;
    globalThis.document = originalDocument;
    globalThis.window = originalWindow;
  }
});

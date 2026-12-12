import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { createPagesPreview } from './scripts/pages-preview.mjs';

const production = 'https://mixtable.io';
const google = 'https://www.googletagmanager.com/gtag/js?id=G-Q35S246DX1';
const collection = 'https://www.google-analytics.com/g/collect';
const paths = ['/', '/ja/', '/poker/'];
const mock = `
  const layer = window.dataLayer;
  const push = layer.push.bind(layer);
  layer.push = (...records) => {
    for (const record of records) {
      if (record[0] === 'event' && !window['ga-disable-G-Q35S246DX1']) {
        fetch('${collection}', { method: 'POST', body: JSON.stringify(Array.from(record)) });
      }
    }
    return push(...records);
  };
`;

const { httpServer } = await createPagesPreview();
const local = 'http://127.0.0.1:' + httpServer.address().port;
let browser;
let passed = 0;
try {
  browser = await chromium.launch();
  for (const width of [1280, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    const tags = [];
    const events = [];
    const unexpected = [];
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (request.url() === google) {
        tags.push(request.url());
        return route.fulfill({ contentType: 'application/javascript', body: mock });
      }
      if (request.url() === collection) {
        events.push(JSON.parse(request.postData()));
        return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': production } });
      }
      if (url.origin !== production) {
        unexpected.push(request.url());
        return route.abort();
      }
      const response = await fetch(local + url.pathname + url.search, { redirect: 'manual' });
      return route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers),
        body: Buffer.from(await response.arrayBuffer()) });
    });
    const page = await context.newPage();
    const validCampaign = '&utm_source=twoplustwo&utm_medium=referral&utm_campaign=first_hand_27_202612';
    const invalidCampaign = validCampaign + '&utm_campaign=PRIVATE%40example.invalid';
    const go = (target, path, campaign = '') =>
      target.goto(production + path + '?q=PRIVATE%40example.invalid' + campaign + '#PRIVATE');
    const choose = async (target, choice) => {
      const panel = target.locator('#analyticsPreferences');
      if (!(await panel.getAttribute('open') !== null)) await panel.locator('summary').click();
      await panel.locator('[data-analytics-choice="' + choice + '"]').click();
    };
    const idle = async (tagCount, eventCount) => {
      await page.waitForTimeout(250);
      assert.equal(tags.length, tagCount);
      assert.equal(events.length, eventCount);
      assert.deepEqual(unexpected, []);
    };
    for (const path of paths) {
      await go(page, path);
      await expect(page.locator('#analyticsPreferences summary')).toBeVisible();
      await idle(0, 0);
    }
    await choose(page, 'denied');
    await go(page, '/ja/');
    await idle(0, 0);
    passed++; console.log('PASS', width, 'all routes block Google before consent and after refusal');

    await go(page, '/poker/', validCampaign);
    await idle(0, 0);
    await choose(page, 'granted');
    await expect.poll(() => events.length).toBe(1);
    await choose(page, 'granted');
    await idle(1, 1);
    await go(page, '/', invalidCampaign);
    await expect.poll(() => events.length).toBe(2);
    const poker = await context.newPage();
    await go(poker, '/poker/');
    await expect.poll(() => events.length).toBe(3);
    for (const [i, path] of ['/poker/', '/', '/poker/'].entries()) {
      const [command, event, params] = events[i];
      assert.deepEqual([command, event], ['event', 'page_view']);
      const expectedCampaign = i === 0 ? '?' + validCampaign.slice(1) : '';
      assert.equal(params.page_location, production + path + expectedCampaign);
      assert.equal(params.page_referrer, '');
      assert.equal(params.send_to, 'G-Q35S246DX1');
      assert.doesNotMatch(JSON.stringify(params), /PRIVATE|example\.invalid/);
    }
    for (const tab of [page, poker]) {
      const config = await tab.evaluate(() => window.dataLayer.filter(record => record[0] === 'config').map(record => Array.from(record)));
      assert.equal(config.length, 1);
      assert.equal(config[0][2].send_page_view, false);
      assert.doesNotMatch(JSON.stringify(config), /PRIVATE|example\.invalid/);
    }
    await idle(3, 3);
    passed++; console.log('PASS', width, 'consent shared and exactly one sanitized page view per document');

    await poker.locator('#game-select').selectOption('niu-niu');
    await poker.locator('#newGame').click();
    await expect(poker.locator('#winnerResult')).toBeVisible();
    await poker.locator('#newGame').click();
    await expect.poll(() => events.length).toBe(7);
    assert.deepEqual(events.slice(3).map(event => event[1]), ['poker_game_start','poker_game_end','poker_game_start','poker_replay']);
    passed++; console.log('PASS', width, 'consented game start, end and replay');

    await page.evaluate(() => { document.cookie = '_ga=mock; Path=/'; });
    await choose(page, 'denied');
    await expect.poll(() => poker.evaluate(() => window['ga-disable-G-Q35S246DX1'])).toBe(true);
    await expect.poll(async () => (await context.cookies()).some(cookie => cookie.name === '_ga')).toBe(false);
    await poker.locator('#callButton').click();
    for (const path of paths) {
      await go(page, path);
      await idle(3, 7);
    }
    passed++; console.log('PASS', width, 'withdrawal blocks subsequent calls in other tab and on navigation');
    await context.close();
  }
} finally {
  await browser?.close();
  await new Promise(resolve => httpServer.close(resolve));
  console.log(passed + ' passed');
}

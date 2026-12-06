import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { createPagesPreview } from './pages-preview.mjs';
import { GAME_RULES } from '../src/gameRules.js';

const games = Object.keys(GAME_RULES);
const origin = 'https://mixtable.io';
const href = (lang, game) => (lang === 'ja' ? '/ja' : '') + '/poker/rules/' + game + '/';
const { httpServer } = await createPagesPreview();
const base = 'http://127.0.0.1:' + httpServer.address().port;
let browser;
let tested = 0;
const metadata = new Set();
try {
  browser = await chromium.launch({ executablePath: process.env.MIXTABLE_CHROME });
  for (const width of [1440, 390, 320]) {
    const context = await browser.newContext({ viewport: { width, height: 850 } });
    await context.route('**/*', route => {
      assert.equal(new URL(route.request().url()).origin, base, 'Unexpected guide or practice network request');
      return route.continue();
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    for (const lang of ['en', 'ja']) {
      const other = lang === 'en' ? 'ja' : 'en';
      await page.goto(base + (lang === 'ja' ? '/ja/' : '/'));
      const directory = page.locator('.rules-directory');
      await expect(directory.locator('a')).toHaveCount(10);
      for (const game of games) {
        const path = href(lang, game);
        if (game === games[0]) await directory.locator('a[href="' + path + '"]').click();
        else await page.goto(base + path);
        await expect(page.locator('html')).toHaveAttribute('lang', lang);
        await expect(page.locator('h1')).toHaveCount(1);
        await expect(page.locator('article h3')).toHaveCount(5);
        await expect(page.locator('article h2')).toHaveCount(2);
        await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', origin + path);
        await expect(page.locator('link[hreflang=en]')).toHaveAttribute('href', origin + href('en', game));
        await expect(page.locator('link[hreflang=ja]')).toHaveAttribute('href', origin + href('ja', game));
        await expect(page.locator('link[hreflang=x-default]')).toHaveAttribute('href', origin + href('en', game));
        await expect(page.locator('meta[name=robots]')).toHaveCount(0);
        await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', origin + path);
        const schema = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
        assert.equal(schema['@type'], 'Article');
        assert.equal(schema.inLanguage, lang);
        assert.equal(schema.mainEntityOfPage['@id'], origin + path);
        assert.equal(schema.headline, await page.locator('h1').textContent());
        const description = await page.locator('meta[name=description]').getAttribute('content');
        assert.equal(schema.description, description);
        if (width === 1440) {
          assert.ok(!metadata.has(description));
          metadata.add(description);
        }
        await expect(page.locator('nav .rules-links a')).toHaveCount(10);
        await expect(page.locator('header a[hreflang]')).toHaveAttribute('href', href(other, game));
        const cardNotation = page.locator('article .notranslate[translate=no]');
        assert.ok(await cardNotation.count());
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        if (width === 320) {
          const symbols = await cardNotation.allTextContents();
          await page.evaluate(() => {
            // Model translation expansion while respecting HTML's inherited translate=no.
            const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            while (walker.nextNode()) {
              const node = walker.currentNode;
              if (node.textContent.trim() && node.parentElement.translate) {
                node.textContent += ' ' + node.textContent;
              }
            }
          });
          assert.deepEqual(await cardNotation.allTextContents(), symbols);
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        } else {
          await page.locator('a.practice').click();
          await expect(page.locator('#game-select')).toHaveValue(game);
          await expect(page.locator('#gameName')).toHaveText(GAME_RULES[game].name);
          assert.equal(await page.evaluate(() => window.tableState.handNumber), 0);
          await page.locator('#newGame').click();
          assert.equal(await page.evaluate(() => window.tableState.gameType), game);
          assert.equal(await page.evaluate(() => window.tableState.handNumber), 1);
        }
        tested++;
      }
    }
    if (width === 1440) {
      await page.goto(base + '/poker/?game=constructor');
      await expect(page.locator('#game-select')).toHaveValue('holdem');
      await page.goto(base + '/poker/?heads-up=1&game=badugi');
      await expect(page.locator('#game-select')).toBeVisible();
      assert.equal(await page.evaluate(() => Boolean(window.tableState)), false);
    }
    assert.deepEqual(errors, []);
    console.log(width + 'px: 20 guide checks passed');
    await context.close();
  }
  const sitemap = await (await fetch(base + '/sitemap.xml')).text();
  const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  assert.equal(locations.length, new Set(locations).size);
  assert.equal(locations.length, 23);
  for (const lang of ['en', 'ja']) for (const game of games) assert.ok(locations.includes(origin + href(lang, game)));
  const robots = await (await fetch(base + '/robots.txt')).text();
  assert.match(robots, /^Allow: \/$/m);
  assert.match(robots, /^Sitemap: https:\/\/mixtable\.io\/sitemap\.xml$/m);
  console.log(tested + ' page/viewport checks plus sitemap, robots and practice fallbacks passed');
} finally {
  await browser?.close();
  await new Promise(resolve => httpServer.close(resolve));
}

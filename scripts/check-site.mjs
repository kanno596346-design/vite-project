import assert from 'node:assert/strict';
import { createPagesPreview } from './pages-preview.mjs';

const args = process.argv.slice(2);
const local = args.includes('--local');
const prepared = local || args.includes('--prepared');
assert.ok(args.every(arg => ['--local', '--prepared'].includes(arg)));
const origin = 'https://mixtable.io';
const server = local ? (await createPagesPreview()).httpServer : null;
const base = local ? `http://127.0.0.1:${server.address().port}` : origin;
const results = [];
const pages = new Map();

async function get(path) {
  return fetch(base + path, { redirect: 'manual', signal: AbortSignal.timeout(10000) });
}

async function check(name, run) {
  const started = Date.now();
  try {
    await run();
    results.push({ name, passed: true, elapsedMs: Date.now() - started });
  } catch (error) {
    results.push({ name, passed: false, elapsedMs: Date.now() - started, error: error.message });
  }
}

try {
  for (const path of ['/', '/ja/', '/poker/']) {
    await check(path, async () => {
      const response = await get(path);
      assert.equal(response.status, 200);
      assert.match(response.headers.get('content-type') ?? '', /text\/html/i);
      const html = await response.text();
      pages.set(path, html);
      assert.match(html, /<title>[^<]*MIXTABLE/i);
      if (path !== '/poker/') assert.match(html, /href="\/poker\/"/);
      if (prepared) {
        assert.ok(html.includes(`<html lang="${path === '/ja/' ? 'ja' : 'en'}"`));
        assert.ok(html.includes(`<link rel="canonical" href="${origin}${path}"`));
        assert.match(html, /name="description"/);
        assert.ok(html.includes(`property="og:url" content="${origin}${path}"`));
        assert.ok(html.includes(`property="og:image" content="${origin}/assets/poker-share.jpg"`));
        if (path !== '/poker/') {
          for (const [language, href] of [['en', '/'], ['ja', '/ja/'], ['x-default', '/']]) {
            assert.ok(html.includes(`hreflang="${language}" href="${origin}${href}"`));
          }
        }
      }
    });
  }
  for (const path of ['/poker', '/ja']) {
    await check(`${path} redirect`, async () => {
      const response = await get(path + '?heads-up=1');
      assert.equal(response.status, 308);
      assert.equal(new URL(response.headers.get('location'), base).href, base + path + '/?heads-up=1');
    });
  }
  await check('Poker entry JavaScript', async () => {
    const html = pages.get('/poker/') ?? '';
    const entry = html.match(/<script\b[^>]*src="(\/poker\/assets\/[\w.-]+\.js)"/i)?.[1];
    assert.ok(entry, 'Missing poker entry script');
    const response = await get(entry);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type') ?? '', /javascript/i);
    assert.ok((await response.arrayBuffer()).byteLength > 0);
  });
  await check('Missing poker asset', async () => {
    const response = await get('/poker/assets/missing-monitor-check.js');
    assert.equal(response.status, 404);
  });
  if (prepared) {
    await check('robots.txt and sitemap.xml', async () => {
      const robots = await get('/robots.txt');
      assert.equal(robots.status, 200);
      assert.match(robots.headers.get('content-type') ?? '', /text\/plain/i);
      const directives = await robots.text();
      assert.ok(directives.includes(`Sitemap: ${origin}/sitemap.xml`));
      assert.doesNotMatch(directives, /<html\b/i);
      const sitemap = await get('/sitemap.xml');
      assert.equal(sitemap.status, 200);
      assert.match(sitemap.headers.get('content-type') ?? '', /xml/i);
      const xml = await sitemap.text();
      assert.match(xml, /<urlset\b/);
      assert.deepEqual(Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1]),
        ['/', '/ja/', '/poker/'].map(path => origin + path));
    });
    await check('Social share image', async () => {
      const response = await get('/assets/poker-share.jpg');
      assert.equal(response.status, 200);
      assert.match(response.headers.get('content-type') ?? '', /image\/jpeg/i);
      assert.ok((await response.arrayBuffer()).byteLength > 0);
    });
  }
} finally {
  if (server) await new Promise(resolve => server.close(resolve));
}
const passed = results.filter(result => result.passed).length;
const failed = results.length - passed;
console.log(JSON.stringify({ base, checkedAt: new Date().toISOString(), passed, failed, results }, null, 2));
if (failed) process.exitCode = 1;

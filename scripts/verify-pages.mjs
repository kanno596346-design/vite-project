import assert from 'node:assert/strict';
import { readdir, readFile, stat, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createPagesPreview } from './pages-preview.mjs';
import { GAME_RULES } from '../src/gameRules.js';
import { addRulesLinks, addRulesToSitemap } from './build-rule-pages.mjs';
import { firstHandImageFiles } from './first-hand-guides.mjs';

const root=path.resolve('dist');
async function walk(dir){const files=[];for(const item of await readdir(dir,{withFileTypes:true})){const full=path.join(dir,item.name);if(item.isDirectory())files.push(...await walk(full));else files.push(path.relative(root,full).replaceAll('\\','/'));}return files;}
const files=await walk(root);
assert.ok(files.includes('poker/index.html'));
assert.ok(files.includes('_redirects'));
const preserved = ['index.html', 'ja/index.html', 'ja/404.html', 'assets/main-CQ0sSyS_.js', 'robots.txt', 'sitemap.xml', 'assets/poker-share.jpg', 'privacy/index.html', 'ja/privacy/index.html', 'terms/index.html', 'ja/terms/index.html'];
const guides = Object.keys(GAME_RULES).flatMap(game => ['', 'ja/'].map(prefix => prefix + 'poker/rules/' + game + '/index.html'));
const guideImages = firstHandImageFiles().map(file => 'assets/first-hand/' + file);
for (const file of [...guides, ...guideImages, 'assets/poker-rules.css']) assert.ok(files.includes(file), file);
const pokerHtml = await readFile(path.join(root, 'poker/index.html'), 'utf8');
const browserEntry = pokerHtml.match(/<script\s+type="module"[^>]*\bsrc="([^"]+)"/)?.[1];
assert.ok(browserEntry?.startsWith('/poker/assets/'));
assert.ok(files.includes(browserEntry.slice(1)));
for (const file of preserved) {
  assert.ok(files.includes(file), file);
  const source = await readFile(path.join('deploy/pages/landing', file));
  const expected = ['index.html', 'ja/index.html'].includes(file)
    ? Buffer.from(addRulesLinks(source.toString('utf8').replace('__MIXTABLE_BOOT__', browserEntry), file.startsWith('ja/') ? 'ja' : 'en'))
    : file === 'sitemap.xml' ? Buffer.from(addRulesToSitemap(source.toString('utf8'))) : source;
  assert.deepEqual(await readFile(path.join(root, file)), expected);
}
for(const file of files){
  assert.ok(file==='_redirects'||preserved.includes(file)||guides.includes(file)||guideImages.includes(file)||file==='assets/poker-rules.css'||file==='poker/index.html'||['404.html', 'poker/404.html'].includes(file)||/^poker\/(favicon|icons)\.svg$/.test(file)||/^poker\/assets\/[\w.-]+\.(js|css)$/.test(file),`Unexpected deployed file: ${file}`);
  assert.ok(!/(backup|tests?|node_modules|\.map$|\.env|package\.json|vite\.config)/i.test(file),`Development file leaked: ${file}`);
}
const html=await readFile(path.join(root,'poker/index.html'),'utf8');
assert.ok(html.includes('/poker/assets/'));assert.ok(html.includes('/poker/favicon.svg'));assert.ok(!html.includes('/src/'));
const redirects=await readFile(path.join(root,'_redirects'),'utf8');
assert.deepEqual(redirects.trim().split(/\r?\n/), ['/poker /poker/ 308', '/ja /ja/ 308']);
const server=await createPagesPreview();const base=`http://127.0.0.1:${server.httpServer.address().port}`;
try{
  for (const route of ['/poker', '/ja']) {
    const response = await fetch(base + route + '?heads-up=1', { redirect: 'manual' });
    assert.equal(response.status, 308);
    assert.equal(response.headers.get('location'), route + '/?heads-up=1');
  }
  for (const [route, file] of [['/', 'index.html'], ['/ja/', 'ja/index.html']]) {
    const page = await fetch(base + route);
    assert.equal(page.status, 200);
    assert.deepEqual(Buffer.from(await page.arrayBuffer()), await readFile(path.join(root, file)));
  }
  for(const endpoint of ['/poker','/poker/','/poker/?heads-up=1']){const page=await fetch(base+endpoint);assert.equal(page.status,200);assert.equal(await page.text(),html);}
  for(const file of files.filter(f=>f!=='_redirects')){const asset=await fetch(base+'/'+file);assert.equal(asset.status,200);assert.equal((await asset.arrayBuffer()).byteLength,(await stat(path.join(root,file))).size);}
  const missingRoutes = [
    ['/nonexistent-page/', '404.html', 'en', '/'],
    ['/assets/missing.css', '404.html', 'en', '/'],
    ['/poker/rules/nonexistent-game/', 'poker/404.html', 'en', '/'],
    ['/poker/assets/missing.js', 'poker/404.html', 'en', '/'],
    ['/ja/poker/rules/nonexistent-game/', 'ja/404.html', 'ja', '/ja/'],
    ['/ja/poker/rules/holdem/missing.css', 'ja/404.html', 'ja', '/ja/'],
  ];
  for (const [route, file, language, home] of missingRoutes) {
    const response = await fetch(base + route, { redirect: 'manual' });
    assert.equal(response.status, 404, route);
    assert.match(response.headers.get('content-type'), /text\/html/i);
    const body = await response.text();
    assert.equal(body, await readFile(path.join(root, file), 'utf8').then(source => source.replace(/^\uFEFF/, '')));
    assert.ok(body.includes('<html lang="' + language + '">'));
    assert.ok(body.includes('href="' + home + '"'));
    assert.ok(body.includes('href="/poker/"'));
    assert.ok(body.includes('<meta name="robots" content="noindex">'));
    assert.doesNotMatch(body, /<script/);
    const head = await fetch(base + route, { method: 'HEAD', redirect: 'manual' });
    assert.equal(head.status, 404, route);
    assert.equal(await head.text(), '');
  }
  for (const guide of guides) {
    const response = await fetch(base + '/' + guide.replace(/index\.html$/, ''), { redirect: 'manual' });
    assert.equal(response.status, 200, guide);
    await response.arrayBuffer();
  }
  for(const endpoint of ['/poker/assets/missing.js','/src/game.js','/poker/src/game.js','/backups/','/tests/','/node_modules/','/_redirects'])assert.equal((await fetch(base+endpoint)).status,404,endpoint);
  await mkdir('artifacts',{recursive:true});await writeFile('artifacts/pages-package-check.json',JSON.stringify({passed:true,base:'/poker/',files,totalBytes:(await Promise.all(files.map(async f=>(await stat(path.join(root,f))).size))).reduce((a,b)=>a+b,0),checked:['file allowlist','no source/tests/backups/maps','HTML base','redirect and query','direct/reload entry','every static file','unknown paths 404']},null,2));
  console.log(`Pages package verified: ${files.length} files; /poker, /poker/, query, assets and 404 all passed.`);
}finally{await new Promise(resolve=>server.httpServer.close(resolve));}

import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createServer } from 'vite';
import { createPagesPreview } from './pages-preview.mjs';

const out = path.resolve('artifacts/browser');
await mkdir(out, { recursive: true });
const executablePath = process.env.MIXTABLE_BROWSER;
const production = process.argv.includes('--production');
const sixSeat = process.argv.includes('--six-seat');
const mobileAll = process.argv.includes('--mobile-all');
const boardTripsOnly = process.argv.includes('--board-trips-only');
const server = production
  ? await createPagesPreview()
  : await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
if (!production) await server.listen();
const address = server.httpServer.address();
const url = `http://127.0.0.1:${address.port}/poker/${sixSeat?'':'?heads-up=1'}`;
let browser;
let client;
const errors = [];
const results = [];
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

let page;

async function click(selector) {
  await page.locator(selector).click();
}
const state = () => client.evaluate('JSON.parse(JSON.stringify(window.state))');
async function fresh(type = '2-7-triple-draw') {
  await client.send('Page.navigate', { url });
  for (let i = 0; i < 100; i++) {
    if (await client.evaluate('!!window.state && !!document.querySelector("#newGame")')) break;
    await delay(50);
  }
  await client.evaluate(`document.querySelector('#game-select').value=${JSON.stringify(type)}`);
  await click('#newGame');
}
async function screenshot(name) {
  await page.evaluate(() => window.scrollTo(0, 0));
  const { cssContentSize } = await client.send('Page.getLayoutMetrics');
  // Keep the active device metrics when capturing beyond the viewport.
  const { data } = await client.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    clip: { ...cssContentSize, scale: 1 },
  });
  await writeFile(path.join(out, name), Buffer.from(data, 'base64'));
}
async function check(name, run) {
  try { await run(); results.push({ name, passed: true }); }
  catch (error) { results.push({ name, passed: false, error: error.stack }); }
  console.log(`${results.at(-1).passed ? 'PASS' : 'FAIL'} ${name}`);
}

try {
  browser = await chromium.launch({ executablePath });
  page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  page.setDefaultTimeout(5000);
  page.setDefaultNavigationTimeout(20000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.addInitScript(() => { Math.random = () => 0.99; });
  const session = await page.context().newCDPSession(page);
  async function navigate(load) {
    try {
      return await load();
    } catch (error) {
      if (error.name !== 'TimeoutError') throw error;
      console.warn('Browser navigation timed out; retrying once.');
      return load();
    }
  }
  client = {
    evaluate: expression => page.evaluate(expression),
    send(method, params = {}) {
      if (method === 'Page.navigate') return navigate(() => page.goto(params.url, { waitUntil: 'domcontentloaded' }));
      if (method === 'Page.reload') return navigate(() => page.reload({ waitUntil: 'domcontentloaded' }));
      return session.send(method, params);
    },
  };

  if(production) await check('/poker direct entry, slash redirect, reload, favicon, nested assets and legacy link',async()=>{
    await client.send('Page.navigate',{url:`http://127.0.0.1:${address.port}/poker`});
    for(let i=0;i<100;i++){if(await client.evaluate('!!document.querySelector("#newGame")'))break;await delay(50);}
    assert.equal(await client.evaluate('location.pathname'),'/poker/');
    assert.ok(await client.evaluate('!!document.querySelector("#newGame")'));
    await client.send('Page.reload',{ignoreCache:true});await delay(300);
    for(let i=0;i<100;i++){if(await client.evaluate('!!document.querySelector("#newGame")'))break;await delay(50);}
    assert.ok(await client.evaluate('!!document.querySelector("#newGame")'));
    assert.equal(await client.evaluate(`new URL(document.querySelector('link[rel="icon"]').href).pathname`),'/poker/favicon.svg');
    assert.ok(await client.evaluate(`Array.from(document.querySelectorAll('script[src]')).every(s=>new URL(s.src).pathname.startsWith('/poker/assets/'))`));
    const notice = page.locator('#practiceNotice');
    assert.ok(await notice.isVisible());
    assert.match(await notice.innerText(), /Experimental.*Free.*No guarantees.*Practice and entertainment only.*No real-money gambling/i);
    if(sixSeat)assert.equal(await client.evaluate(`new URL(document.querySelector('#rulesDialog a').href).pathname`),'/poker/');
  });

  if(sixSeat) {
    const { runTableChecks } = await import('./table-browser-check.mjs');
    await runTableChecks({client,click,check,screenshot,url,delay});
  } else {
  await check('2-7: real mouse clicks, selections 0..5, all streets, payout, next hand', async () => {
    for (let count = 0; count <= 5; count++) {
      await fresh();
      await click('#checkButton');
      const trace = ['preflop', 'draw1'];
      for (let round = 1; round <= 3; round++) {
        const before = await state();
        assert.equal(before.street, `draw${round}`);
        const disabled = await client.evaluate(`['checkButton','callButton','raiseButton','foldButton','newGame'].every(id=>document.getElementById(id).disabled)`);
        assert.equal(disabled, true);
        await click('[data-discard-index="0"]');
        await click('[data-discard-index="0"]');
        assert.deepEqual((await state()).selectedDiscardIndexes, []);
        for (let index = 0; index < count; index++) await click(`[data-discard-index="${index}"]`);
        assert.equal(await client.evaluate('document.querySelectorAll(".discard-selected").length'), count);
        await click('#drawButton');
        const after = await state();
        before.playerHand.forEach((card, index) => assert.equal(after.playerHand[index] === card, index >= count));
        assert.equal(after.street, `bet${round}`);
        assert.equal(await client.evaluate('document.querySelector("#drawButton").disabled'), true);
        trace.push(after.street);
        await click('#checkButton');
        trace.push((await state()).street);
      }
      assert.deepEqual(trace, ['preflop','draw1','bet1','draw2','bet2','draw3','bet3','showdown']);
      const settled = await state();
      assert.equal(settled.pot, 0);
      assert.equal(settled.playerStack + settled.botStack, 2000);
      assert.equal(await client.evaluate('document.querySelectorAll("#botHand .card-back").length'), 0);
      assert.ok(await client.evaluate('document.querySelector("#winnerResult").textContent.length>0'));
      assert.equal(await client.evaluate('Number(document.querySelector("#playerStack").textContent)'), settled.playerStack);
      await click('#newGame');
      assert.equal((await state()).dealer, 0);
      await click('#callButton');
      assert.equal((await state()).street, 'draw1');
    }
    await screenshot('desktop-draw.png');
  });

  await check('Raise, Fold and Restart Match', async () => {
    await fresh();
    await click('#raiseButton');
    assert.ok(['draw1','folded'].includes((await state()).street));
    await fresh();
    await click('#foldButton');
    const folded = await state();
    assert.equal(folded.street, 'folded');
    assert.equal(folded.pot, 0);
    assert.equal(folded.winner, 'bot');
    // Controlled short-stack fixture; still use the production UI for all actions.
    await fresh();
    await client.evaluate('window.state.playerStack=1;window.state.botStack=1979;');
    await click('#raiseButton');
    for (let i = 0; i < 20 && !['showdown','folded'].includes((await state()).street); i++) {
      const s = await state();
      await click(s.street.startsWith('draw') ? '#drawButton' : s.toCall > 0 ? '#callButton' : '#checkButton');
    }
    // Force a settled bust so the render path can be checked whichever hand won.
    if (await client.evaluate('document.querySelector("#restartMatch").hidden')) {
      await client.evaluate('window.state.playerStack=0;window.state.botStack=2000;');
      await click('#newGame');
    }
    assert.equal(await client.evaluate('document.querySelector("#restartMatch").hidden'), false);
    await click('#restartMatch');
    const restarted = await state();
    assert.equal(restarted.street, 'preflop');
    assert.equal(restarted.playerStack + restarted.botStack + restarted.pot, 2000);
  });

  for (const type of ['holdem','5card-omaha','5card-omaha-hi-lo']) {
    await check(`${type}: actual UI, BOT, showdown and next hand`, async () => {
      await fresh(type);
      for (let i = 0; i < 30 && !['showdown','folded'].includes((await state()).street); i++) {
        const s = await state();
        await click(s.toCall > 0 ? '#callButton' : '#checkButton');
      }
      assert.equal((await state()).street, 'showdown');
      assert.equal((await state()).pot, 0);
      if (type === '5card-omaha-hi-lo') {
        assert.ok(await client.evaluate('document.querySelector("#playerResult").textContent.includes("LOW:")'));
      }
      await click('#newGame');
      assert.equal((await state()).street, 'preflop');
    });
  }

  for (const type of ['razz','razzdugi','badugi','stud','stud-hi-lo','niu-niu']) {
    await check(`${type}: start, exposed/private cards, full sequence, payout, next hand`, async () => {
      await fresh(type);
      let s = await state();
      if (['razz','razzdugi','stud','stud-hi-lo'].includes(type)) {
        assert.equal(s.street, 'third');
        assert.equal(await client.evaluate('document.querySelectorAll("#botHand .card-back").length'), 2);
        assert.equal(await client.evaluate('document.querySelectorAll("#botHand .exposed-card").length'), 1);
        assert.equal(await client.evaluate('document.querySelector("#drawButton").disabled'), true);
      }
      if (type === 'niu-niu') {
        assert.equal(s.street, 'wager');
        assert.equal(s.playerHand.length, 0);
        assert.equal(s.botHand.length, 0);
        for (const id of ['checkButton','raiseButton','foldButton','drawButton']) {
          assert.equal(await client.evaluate(`document.getElementById('${id}').disabled`), true);
        }
        await client.evaluate('document.querySelector("#betAmount").value="17"');
      }
      const seen = [s.street];
      for (let i = 0; i < 80 && !['showdown','folded'].includes((await state()).street); i++) {
        s = await state();
        if (s.street.startsWith('draw')) {
          assert.equal(await client.evaluate('document.querySelectorAll("#playerHand [data-discard-index]").length'), 4);
          await click('[data-discard-index="0"]');
          await click('#drawButton');
        } else await click(type === 'niu-niu' || s.toCall > 0 || s.bringInPending === 'player' ? '#callButton' : '#checkButton');
        seen.push((await state()).street);
      }
      s = await state();
      assert.equal(s.street, 'showdown');
      assert.equal(s.pot, 0);
      assert.equal(s.playerStack + s.botStack, 2000);
      assert.equal(await client.evaluate('document.querySelectorAll("#botHand .card-back").length'), 0);
      assert.ok(await client.evaluate('document.querySelector("#winnerResult").textContent.length > 0'));
      if (type === 'badugi') {
        for (const street of ['draw1','bet1','draw2','bet2','draw3','bet3']) assert.ok(seen.includes(street));
      } else if (type !== 'niu-niu') {
        for (const street of ['third','fourth','fifth','sixth','seventh']) assert.ok(seen.includes(street));
        assert.equal(s.playerHand.length, 7);
      }
      await screenshot(`${type}-showdown.png`);
      await click('#newGame');
      assert.equal((await state()).gameType, type);
      assert.ok(!['showdown','folded'].includes((await state()).street));
    });
  }

  await check('NL / PL amount input, min raise, maximum and illegal wager rejection', async () => {
    await fresh('holdem');
    await client.evaluate('document.querySelector("#betAmount").value="45";document.querySelector("#betAmount").dispatchEvent(new Event("input",{bubbles:true}));');
    assert.equal(await client.evaluate('document.querySelector("#raiseButton").textContent'), 'Raise 45');
    await click('#raiseButton');
    assert.ok((await state()).playerBet >= 45 || ['draw1','flop','folded'].includes((await state()).street));
    await fresh('5card-omaha');
    const before = await state();
    const max = await client.evaluate('Number(document.querySelector("#betAmount").max)');
    assert.equal(max, 30);
    await client.evaluate('document.querySelector("#betAmount").value="31"');
    await click('#raiseButton');
    assert.equal((await state()).pot, before.pot);
    await click('#maxBetButton');
    assert.equal(await client.evaluate('Number(document.querySelector("#betAmount").value)'), 30);
    assert.equal(await client.evaluate('document.querySelector("#raiseButton").textContent'), 'Raise 30');
    await click('#raiseButton');
    const raised = await state();
    assert.ok(raised.pot >= before.pot || ['showdown','folded'].includes(raised.street));
    assert.equal(raised.playerStack + raised.botStack + raised.pot, 2000);
  });

  for (const type of ['razz','razzdugi','badugi','stud','stud-hi-lo']) {
    await check(`${type}: Raise, Fold and short all-in through the actual UI`, async () => {
      await fresh(type);
      await click('#raiseButton');
      let s = await state();
      assert.equal(s.playerStack + s.botStack + s.pot, 2000);
      await fresh(type);
      await click('#foldButton');
      assert.equal((await state()).winner, 'bot');
      assert.equal((await state()).pot, 0);
      await fresh(type);
      // Small-stack fixture, then all subsequent actions are real UI events.
      await client.evaluate('window.state.playerStack=1;window.state.botStack=1999-window.state.pot;');
      s = await state();
      if (s.toCall > 0) await click('#callButton');
      else {
        await client.evaluate('document.querySelector("#betAmount").value=String(window.state.playerBet+1)');
        await click('#raiseButton');
      }
      for (let i=0;i<20&&!['showdown','folded'].includes((await state()).street);i++) {
        s=await state();
        await click(s.street.startsWith('draw')?'#drawButton':s.toCall>0||s.bringInPending==='player'?'#callButton':'#checkButton');
      }
      s=await state();
      assert.equal(s.street,'showdown');
      assert.equal(s.pot,0);
      assert.equal(s.playerStack+s.botStack,2000);
    });
  }

  await check('touch and keyboard card selection preserve focus and aria state', async () => {
    await client.send('Emulation.setDeviceMetricsOverride', { width: 375, height: 900, deviceScaleFactor: 1, mobile: true });
    await client.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    await fresh();
    await click('#checkButton');
    const selector = '[data-discard-index="0"]';
    await client.evaluate(`document.querySelector('${selector}').scrollIntoView({block:'center'})`);
    const point = await client.evaluate(`(() => {const r=document.querySelector('${selector}').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};})()`);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{...point, id: 0}] });
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.deepEqual((await state()).selectedDiscardIndexes, [0]);
    assert.equal(await client.evaluate(`document.querySelector('${selector}').getAttribute('aria-pressed')`), 'true');
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
    assert.deepEqual((await state()).selectedDiscardIndexes, []);
    assert.equal(await client.evaluate(`document.activeElement.dataset.discardIndex`), '0');
    await client.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  });

  for (const width of [1280, 800, 520, 375, 320]) {
    await check(`layout ${width}px: no overflow or heading/selector overlap`, async () => {
      await client.send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width < 600 });
      await fresh();
      const layout = await client.evaluate(`(() => {const h=document.querySelector('h1').getBoundingClientRect();const s=document.querySelector('.game-selector').getBoundingClientRect();
        return {width:innerWidth,scroll:document.documentElement.scrollWidth,headingBottom:h.bottom,selectorTop:s.top};})()`);
      await screenshot(`layout-${width}.png`);
      assert.ok(layout.scroll <= width, JSON.stringify(layout));
      assert.ok(layout.selectorTop >= layout.headingBottom, JSON.stringify(layout));
    });
  }
  }
  await check('no JavaScript exceptions or browser console errors', async () => assert.deepEqual(errors, []));
} catch (error) {
  results.push({ name: 'browser infrastructure', passed: false, error: error.stack });
  console.error(error);
} finally {
  await browser?.close();
  if (production) await new Promise(resolve => server.httpServer.close(resolve));
  else await server.close();
  await writeFile(path.join(out, `${sixSeat?'table-':''}${mobileAll?'mobile-':boardTripsOnly?'board-trips-':''}${production?'results-production':'results'}.json`), JSON.stringify({ browser: executablePath ?? 'Playwright Chromium', production, results, errors }, null, 2));
}
console.log(`${results.filter(r => r.passed).length}/${results.length} browser checks passed`);
if (results.some(r => !r.passed)) process.exitCode = 1;

import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { createPagesPreview } from './scripts/pages-preview.mjs';
const paths = ['/', '/ja/', '/poker/'];
const origin = 'https://mixtable.io';
const measurementId = 'G-Q35S246DX1';
const ga = /(?:^|\.)(?:googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net)$/i;
const records = [];
const hits = [];
const responses = [];
let phase = 'before';
let ok = false;
const { httpServer } = await createPagesPreview();
const local = 'http://127.0.0.1:' + httpServer.address().port;
const browser = await chromium.launch();
try {
  const context = await browser.newContext({serviceWorkers:'block'});
  await context.route('**/*', async route => {
    const req=route.request();
    const url=new URL(req.url());
    const rum=/(?:^|\.)cloudflareinsights\.com$/i.test(url.hostname)||/^\/cdn-cgi\/rum\/?$/.test(url.pathname);
    if (url.origin === origin && !rum) {
      const response = await fetch(local + url.pathname + url.search, {redirect:'manual'});
      return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
    }
    if (!rum && !ga.test(url.hostname)) return route.abort();
    records.push({phase,host:url.hostname,path:url.pathname});
    if (rum || phase!=='granted') return route.abort();
    if (url.pathname.includes('/collect')) {
      const lines=req.postData()?.split('\n') ?? [''];
      for(const line of lines){
        const params=new URLSearchParams(url.search);
        for(const [key,val] of new URLSearchParams(line)) params.set(key,val);
        hits.push({name:params.get('en'),id:params.get('tid'),page:params.get('dl'),
          hasTestMarker:[...params.values()].some(value=>/ga4_privacy_test/i.test(value))});
      }
    }
    if (url.pathname.includes('/collect')) {
      return route.fulfill({status:204,headers:{'access-control-allow-origin':origin}});
    }
    if (url.origin==='https://www.googletagmanager.com' && url.pathname==='/gtag/js'
        && url.searchParams.get('id')===measurementId) return route.continue();
    return route.abort();
  });
  context.on('response', r=>{const u=new URL(r.url());if(ga.test(u.hostname)) responses.push({phase,path:u.pathname,status:r.status()})});
  const page=await context.newPage();
  const go=async (tab,path)=>{
    const campaign=path==='/poker/'?'&utm_source=twoplustwo&utm_medium=referral&utm_campaign=first_hand_27_202612':'';
    const r=await tab.goto(origin+path+'?q=ga4_privacy_test'+campaign,{waitUntil:'load',timeout:25000});
    assert.equal(r.status(),200);
    await expect(tab.locator('#analyticsPreferences summary')).toBeVisible();
  };
  const choose=async(tab,value)=>{
    const panel=tab.locator('#analyticsPreferences');
    if((await panel.getAttribute('open'))===null) await panel.locator('summary').click();
    await panel.locator('[data-analytics-choice="'+value+'"]').click();
  };
  for(const path of paths){await go(page,path);await page.waitForTimeout(400)}
  assert.equal(records.length,0);
  phase='denied';
  await choose(page,'denied');
  for(const path of paths){await go(page,path);await page.waitForTimeout(400)}
  assert.equal(records.length,0);
  phase='granted';
  await choose(page,'granted');
  const waitView=(path)=>expect.poll(()=>hits.filter(h=>h.name==='page_view'&&new URL(h.page).pathname===path).length,{timeout:18000}).toBe(1);
  await waitView('/poker/');
  await choose(page,'granted');
  await page.locator('#game-select').selectOption('niu-niu');
  await page.locator('#newGame').click();
  await expect(page.locator('#winnerResult')).toBeVisible();
  await page.locator('#newGame').click();
  const other=await context.newPage();
  await go(other,'/');
  await waitView('/');
  await go(other,'/ja/');
  await waitView('/ja/');
  await expect.poll(()=>hits.filter(h=>h.name==='poker_replay').length,{timeout:12000}).toBe(1);
  await expect.poll(()=>responses.filter(r=>r.path.includes('/collect')&&r.status>=200&&r.status<300).length,{timeout:10000}).toBeGreaterThan(0);
  await other.waitForTimeout(7000);
  await choose(other,'denied');
  phase='withdrawn';
  await expect.poll(()=>page.evaluate(key=>window[key],'ga-disable-'+measurementId)).toBe(true);
  await page.locator('#callButton').click();
  for(const path of paths){await go(other,path);await other.waitForTimeout(500)}
  assert.equal(records.filter(r=>r.phase==='withdrawn').length,0);
  assert.equal(records.filter(r=>r.path.includes('/rum')||r.host.endsWith('cloudflareinsights.com')).length,0);
  assert.equal(hits.filter(h=>h.name==='page_view').length,3);
  const pokerView=hits.find(h=>h.name==='page_view'&&new URL(h.page).pathname==='/poker/');
  assert.equal(pokerView.page,origin+'/poker/?utm_source=twoplustwo&utm_medium=referral&utm_campaign=first_hand_27_202612');
  assert.equal(hits.filter(h=>h.name==='poker_game_start').length,2);
  assert.equal(hits.filter(h=>h.name==='poker_game_end').length,1);
  assert.equal(hits.filter(h=>h.name==='poker_replay').length,1);
  assert.ok(hits.every(h=>h.id===measurementId&&!h.hasTestMarker));
  await context.close();
  ok=true;
}finally{
  await browser.close();
  await new Promise(resolve => httpServer.close(resolve));
  const report={ok,records,hits,responses};
  await writeFile(new URL('./ga4-order-real-tag.json',import.meta.url),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
}

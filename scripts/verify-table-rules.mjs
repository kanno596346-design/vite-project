import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { createPagesPreview } from './pages-preview.mjs';
import { GAME_RULES } from '../src/gameRules.js';

const { httpServer } = await createPagesPreview();
const base = 'http://127.0.0.1:' + httpServer.address().port;
let browser;
let passed = 0;
try {
  browser = await chromium.launch();
  for (const width of [1280, 390, 320]) {
    const context = await browser.newContext({viewport:{width,height:844}});
    await context.addInitScript(expected => {
      if (location.origin !== expected) return;
      localStorage.setItem('mixtable-settings', JSON.stringify({animation:false}));
      Math.random = () => 0.99;
    }, base);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base + '/poker/');
    const dialog = page.locator('#rulesDialog');
    const top = page.locator('.topbar #rulesOpen');
    const choice = page.locator('#game-select');
    const english = dialog.getByRole('button', {name:'English'});
    const japanese = dialog.getByRole('button', {name:'日本語'});
    await expect(page.locator('.topbar nav button')).toHaveCount(3);
    await expect(top).toBeInViewport();
    for (const [game, rule] of Object.entries(GAME_RULES)) {
      await choice.selectOption(game);
      await top.click();
      await english.click();
      await expect(dialog).toHaveAttribute('lang', 'en');
      await expect(dialog.getByRole('heading', {name:rule.name,exact:true})).toBeVisible();
      await expect(dialog.locator('dd')).toHaveCount(5);
      await expect(dialog.locator('dt').last()).toHaveText('Card example');
      await expect(dialog.locator('dd').last()).toContainText(/[♠♥♦♣]/);
      await japanese.click();
      await expect(japanese).toHaveAttribute('aria-pressed','true');
      await expect(dialog).toHaveAttribute('lang','ja');
      await expect(dialog.locator('dt').last()).toHaveText('カードの例');
      await expect(dialog.locator('dd').last()).toContainText(/[♠♥♦♣]/);
      assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().width <= innerWidth));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(top).toBeFocused();
      passed++;
    }
    await page.locator('#footerRulesOpen').click();
    await expect(dialog).toHaveAttribute('lang','ja');
    await expect(dialog.locator('#rulesLegacyLink')).toHaveAttribute('href','/poker/?heads-up=1');
    await dialog.getByRole('button',{name:'ルールを閉じる'}).click();
    await expect(dialog).toBeHidden();
    passed++;
    assert.deepEqual(errors, []);
    console.log(width + 'px: all ten bilingual rules, readable dialog and both entry points passed');
    await context.close();
  }

  const context = await browser.newContext();
  await context.addInitScript(expected => {
    if(location.origin!==expected)return;
    localStorage.setItem('mixtable-settings', JSON.stringify({animation:false}));
    Math.random=()=>0.99;
  },base);
  const page=await context.newPage();
  await page.goto(base+'/poker/');
  await page.locator('#mixedToggle').check();
  await page.locator('#settingsOpen').click();
  await page.locator('#handsPerGame').fill('1');
  await page.locator('#handsPerGame').dispatchEvent('change');
  await page.locator('[data-close=settingsDialog]').click();
  await page.locator('#newGame').click();
  const dialog=page.locator('#rulesDialog');
  await page.locator('#rulesOpen').click();
  await expect(dialog.locator('h3')).toHaveText(GAME_RULES.holdem.name);
  await dialog.getByRole('button',{name:'日本語'}).click();
  await page.keyboard.press('Escape');
  for(let attempt=0;attempt<50;attempt++){
    if(await page.locator('#newGame').isEnabled())break;
    const available=page.locator('#checkButton:enabled:visible, #callButton:enabled:visible').first();
    if(await available.count()) await available.click();
    else await page.waitForTimeout(100);
  }
  await expect(page.locator('#newGame')).toBeEnabled();
  await expect(page.locator('#rotationInfo')).toContainText('5 Card Omaha');
  await page.locator('#rulesOpen').click();
  await expect(dialog.locator('h3')).toHaveText(GAME_RULES.holdem.name);
  await page.keyboard.press('Escape');
  await page.locator('#newGame').click();
  await page.locator('#rulesOpen').click();
  await expect(dialog.locator('h3')).toHaveText(GAME_RULES['5card-omaha'].name);
  await expect(dialog).toHaveAttribute('lang','ja');
  passed++;
  console.log('Mixed rotation: finished hand remains Hold’em until the actual Omaha deal');
  await context.close();
} finally {
  await browser?.close();
  await new Promise(resolve => httpServer.close(resolve));
  console.log(passed+' checks passed');
}

import { test, expect } from '@playwright/test';
import { writeFileSync, mkdirSync } from 'node:fs';

const GAMES = [
"Texas Hold'em",
"5 Card Omaha",
"5 Card Omaha Hi/Lo (8 or better)",
"2-7 Triple Draw",
"Razz",
"Razzdugi",
"Badugi",
"7 Card Stud",
"7 Card Stud Hi-Lo (8 or better)",
"Niu Niu",
];

test('MIXTABLE all games automatic play test', async ({ page }) => {
test.setTimeout(60000);

  await page.goto('http://localhost:5173/');



await page.waitForTimeout(500);
console.log('PAGE DEBUG:', page.url(), 'TITLE:', await page.title());
  await expect(page).toHaveTitle(/MIXTABLE/i);

  console.log('✅ MIXTABLE opened');
const gameResults = [];

function saveGameResults() {
  mkdirSync('reports', { recursive: true });
  writeFileSync(
    'reports/game-results.json',
    JSON.stringify(gameResults, null, 2),
    'utf8'
  );
}

saveGameResults();
  for (const game of GAMES) {
// 各ゲームを新しいページ状態から開始
await page.goto('http://localhost:5173/');
await expect(page).toHaveTitle(/MIXTABLE/i);

    console.log(`\n🎮 START: ${game}`);

    // Gameプルダウンからゲームを選択
    const gameSelect = page.locator('select').first();
    console.log(`🔎 BEFORE selectOption: ${game}`);
    console.log('🔎 OPTIONS:', await gameSelect.locator('option').allTextContents());
    console.log('GAME SELECT STATE:', await gameSelect.evaluate(el => ({
  disabled: el.disabled,
  value: el.value,
  options: [...el.options].map(o => o.textContent)
})));
if (!(await gameSelect.isEnabled())) {
  throw new Error(
    `ゲーム選択不可: ${game}。ハンドが進行中、またはMixed gameモードの可能性があります。`
  );
}
await gameSelect.selectOption({ label: game }, { timeout: 5000 });
    console.log(`🔎 AFTER selectOption: ${game}`);

    await page.waitForTimeout(500);

    // New Game / Next Hand があれば押す
    const startButton = page.getByRole('button', { name: /New Game|Next Hand/i }).first();
   console.log(`🔎 BEFORE startButton check: ${game}`);
    if (await startButton.isVisible().catch(() => false)) {
      await startButton.click();
    }

    let completed = false;

    // 1ゲーム最大100回まで自動操作
    for (let i = 0; i < 100; i++) {
      await page.waitForTimeout(350);
      // ハンド終了後に Next Hand が出たら自動で押す

const nextHandButton = page.getByRole('button', {
  name: /^Next Hand$/i
}).first();

// ハンド終了後は次のハンドを開始せず、結果判定へ進む
if (await nextHandButton.isVisible().catch(() => false)
    && await nextHandButton.isEnabled().catch(() => false)) {
  console.log(`HAND COMPLETE detected: ${game}`);
}


      if (i % 10 === 0) {
  const visibleButtons = await page.getByRole('button').allTextContents();
  console.log(`🔎 ${game} step ${i} buttons:`, visibleButtons);
}
      const bodyText = await page.locator('body').innerText();

    if (/HAND COMPLETE/i.test(bodyText) || await page.getByRole('button', { name: /^Next Hand$/i }).isVisible().catch(() => false)) {
        completed = true;
        gameResults.push({
  game: game,
  status: 'PASSED',
  completedAt: new Date().toISOString()
});
saveGameResults();

        console.log(`🏁 COMPLETE: ${game}`);

        const safeName = game
          .replace(/[^a-zA-Z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .toLowerCase();

        await page.screenshot({
          path: `test-results/${safeName}-complete.png`,
          fullPage: true,
        });

        console.log(`📸 Screenshot saved: ${game}`);
        break;
      }

      const check = page.getByRole('button', { name: /^Check$/i });

      if (await check.isVisible().catch(() => false)) {
        await check.click();
        continue;
      }

      const call = page.getByRole('button', {
        name: /^Call(?:\s+\d+)?$/i,
      });

      if (await call.isVisible().catch(() => false)) {
        await call.click();
        continue;
      }

      const bet = page.getByRole('button', {
        name: /^Bet(?:\s+\d+)?$/i,
      });

      if (await bet.isVisible().catch(() => false)) {
        await bet.click();
        continue;
      }

      // Raise が出ている場合は自動で押す
const raise = page.getByRole('button', {
  name: /^Raise(?:\s+\d+)?$/i,
});

if (await raise.isVisible().catch(() => false)) {
  await raise.click();
  continue;
}

// Fold が出ている場合は自動で押す
const fold = page.getByRole('button', {
  name: /^Fold$/i,
});

if (await fold.isVisible().catch(() => false)) {
  await fold.click();
  continue;
}

      // Draw系ゲーム用
      const draw = page.getByRole('button', {
        name: /^Draw/i,
      });

      if (await draw.isVisible().catch(() => false)) {
        await draw.click();
        continue;
      }

      const standPat = page.getByRole('button', {
        name: /Stand Pat/i,
      });

      if (await standPat.isVisible().catch(() => false)) {
        await standPat.click();
        continue;
      }
    }
if (!completed) {
  gameResults.push({
    game: game,
    status: 'FAILED',
    reason: 'HAND COMPLETE not reached',
    completedAt: new Date().toISOString()
  });
  saveGameResults();
}
    expect(
      completed,
      `${game} did not reach HAND COMPLETE`
    ).toBeTruthy();
  }

  console.log('\n🎉 ALL GAMES COMPLETED');
});
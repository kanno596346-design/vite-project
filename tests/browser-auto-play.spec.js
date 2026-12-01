import { test } from '@playwright/test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

test('MIXTABLE six-seat browser regression suite', async () => {
  test.setTimeout(300_000);
  try {
    const { stdout } = await run(process.execPath, ['scripts/browser-check.mjs', '--six-seat'], { timeout: 280_000 });
    console.log(stdout.trim());
  } catch (error) {
    throw new Error([error.message, error.stdout, error.stderr].filter(Boolean).join('\n'), { cause: error });
  }
});

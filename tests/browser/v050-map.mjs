// Run with a fresh Playwright page against a local production build.
// This intentionally exercises the final decision in a synthetic profile.
import assert from 'node:assert/strict';
import { newSession } from '../v011-fixtures.ts';
import { enterEvent } from '../../src/game/eventProgress.ts';
import { RUN_STORAGE_KEY, WORLD_STORAGE_KEY } from '../../src/game/storage.ts';

export async function checkMapDialog(page) {
  assert.equal(new URL(page.url()).hostname, '127.0.0.1');
  const { state, world } = newSession();
  const run = enterEvent({ ...state, currentNodeId: 'wilds_core', wildsCall: 100 },
    'main_wilds_core_finale', { reason: 'encounter' });
  const keys = [RUN_STORAGE_KEY, WORLD_STORAGE_KEY];
  const storage = () => page.evaluate(ks => ks.map(k => localStorage.getItem(k)), keys);
  assert.deepEqual(await storage(), [null, null], 'Use an isolated empty browser profile');
  await page.evaluate(([keys, s, w]) => {
    localStorage.setItem(keys[0], JSON.stringify(s));
    localStorage.setItem(keys[1], JSON.stringify(w));
  }, [keys, run, world]);
  await page.reload();
  await page.getByText('继续上次远征', { exact: true }).click();
  const before = await storage();
  const dialog = page.getByRole('dialog');
  // Include the reduced effective viewport at 125% and 150%, where the dialog scrolls.
  for (const [width, height] of [[360,800], [390,844], [768,1024], [312,675], [240,533]]) {
    await page.setViewportSize({ width, height });
    const triggers = page.getByRole('button', { name: '展开舆图' });
    for (let i = 0; i < 2; i++) {
      const opener = triggers.nth(i);
      await opener.click();
      await dialog.waitFor();
      const controls = dialog.locator('button:enabled');
      const focused = locator => locator.evaluate(e => document.activeElement === e);
      assert.ok(await focused(controls.first()));
      // Browser focus and pointer events must never reach the background finale.
      await page.locator('.ink-choice-row').first().evaluate(button => button.focus());
      assert.ok(await focused(controls.first()));
      await page.mouse.click(1, 1);
      assert.ok(await dialog.evaluate(e => e.contains(document.activeElement)));
      await controls.first().focus();
      await page.keyboard.press('Shift+Tab');
      assert.ok(await focused(controls.last()));
      await page.keyboard.press('Tab');
      assert.ok(await focused(controls.first()));
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      assert.ok(await dialog.evaluate(e => e.contains(document.activeElement)));
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      assert.ok(await focused(opener));
      assert.deepEqual(await storage(), before);
    }
  }
}

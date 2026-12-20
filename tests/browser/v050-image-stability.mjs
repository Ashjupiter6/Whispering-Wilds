// Supply a fresh Playwright page on a loopback production server, one context per case.
import assert from 'node:assert/strict';
import { newSession } from '../v011-fixtures.ts';
import { enterEvent } from '../../src/game/eventProgress.ts';
import { RUN_STORAGE_KEY, WORLD_STORAGE_KEY } from '../../src/game/storage.ts';
import {
  WORLD_MAP_ART, ENDING_ART, REGION_ENVIRONMENT_ART, NPC_PORTRAIT_ART, ITEM_ICON_ASSETS, UI_ART_ASSETS,
} from '../../src/assets/art/manifest.ts';

export async function decodeArt(page) {
  assert.equal(new URL(page.url()).hostname, '127.0.0.1');
  const assets = [
    WORLD_MAP_ART, ...Object.values(REGION_ENVIRONMENT_ART), ...Object.values(NPC_PORTRAIT_ART),
    ...Object.values(ITEM_ICON_ASSETS), ...Object.values(ENDING_ART),
    ...Object.values(UI_ART_ASSETS).map(url => ({ url })),
  ];
  const results = await page.evaluate(entries => Promise.all(entries.map(async ({ url }) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { url, width: img.naturalWidth, height: img.naturalHeight };
  })), assets);
  assert.equal(results.length, 40);
  results.forEach(({ width, height, url }, i) => {
    assert.ok(width && height, url);
    if (assets[i].width) assert.deepEqual([width, height], [assets[i].width, assets[i].height], url);
  });
  return results;
}

export async function checkImageStability(page, { lang, fail, capture }) {
  assert.equal(new URL(page.url()).hostname, '127.0.0.1');
  const keys = [RUN_STORAGE_KEY, WORLD_STORAGE_KEY];
  const storage = () => page.evaluate(ks => ks.map(k => localStorage.getItem(k)), keys);
  assert.deepEqual(await storage(), [null, null], 'Use an isolated empty profile');
  const { state, world } = newSession();
  const run = enterEvent({ ...state, currentNodeId: 'wilds_core', wildsCall: 100 },
    'main_wilds_core_finale', { reason: 'encounter' });
  await page.evaluate(([ks, s, w]) => {
    localStorage.setItem(ks[0], JSON.stringify(s));
    localStorage.setItem(ks[1], JSON.stringify(w));
  }, [keys, run, world]);
  await page.reload();
  if (lang === 'en') await page.getByText('中文 / EN', { exact: true }).click();

  // Hold both requests while the modal is already interactive.
  const map = WORLD_MAP_ART.url;
  const scene = REGION_ENVIRONMENT_ART.wilds_core.url;
  const pattern = url => [map, scene].includes(url.pathname);
  const requests = new Set();
  const gate = Promise.withResolvers();
  const intercept = async route => {
    requests.add(new URL(route.request().url()).pathname);
    await gate.promise;
    await (fail ? route.abort() : route.continue());
  };
  await page.route(pattern, intercept);
  try {
    await page.getByText(/^(继续上次远征|Resume Expedition)$/).click();
    const trigger = page.getByRole('button', { name: lang === 'zh' ? '展开舆图' : 'Open Atlas' }).first();
    const dialog = page.getByRole('dialog');
    await trigger.click();
    await dialog.waitFor();
    const before = await storage();
    const first = dialog.locator('button:enabled').first();
    const focused = locator => locator.evaluate(e => e === document.activeElement);
    assert.ok(await focused(first));
    await page.keyboard.press('Shift+Tab');
    assert.ok(await focused(dialog.locator('button:enabled').last()));
    await page.keyboard.press('Tab');
    await page.waitForTimeout(450);
    assert.deepEqual(requests, new Set([map, scene]));
    const boxes = () => dialog.evaluate(d => {
      const buttons = d.querySelectorAll('button:enabled');
      const label = document.querySelector('.ink-choice-label');
      return [d, buttons[0], buttons[buttons.length - 1], label].flatMap(e => {
        const { x, y, width, height } = e.getBoundingClientRect();
        return [x, y, width, height];
      });
    });
    const pending = await boxes();
    gate.resolve();
    await page.waitForFunction(failed => {
      const image = document.querySelector('[data-scene-art] img');
      const terrain = document.querySelector('dialog image');
      return failed ? !image && !terrain : image?.naturalWidth > 0 && !!terrain;
    }, fail);
    await page.waitForLoadState('networkidle');
    if (fail) assert.ok((await page.locator('[data-scene-art]').first().innerText()).trim());
    const after = await boxes();
    const drift = Math.max(...pending.map((value, i) => Math.abs(value - after[i])));
    assert.ok(drift < 1, 'Layout shift in CSS pixels: ' + drift);
    assert.ok(await focused(first));
    if (capture) await capture();
    await page.mouse.click(1, 1);
    assert.ok(await dialog.evaluate(d => d.contains(document.activeElement)));
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(await focused(trigger));
    assert.deepEqual(await storage(), before);
    return { lang, fail, drift, requests: [...requests], focusRestored: true, unchanged: true };
  } finally {
    gate.resolve();
    await page.unroute(pattern, intercept);
  }
}

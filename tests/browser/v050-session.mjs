import assert from 'node:assert/strict';
import { newSession } from '../v011-fixtures.ts';
import { RUN_STORAGE_KEY, WORLD_STORAGE_KEY } from '../../src/game/storage.ts';
import { createCombatState } from '../../src/game/combat.ts';

// A fresh context on an isolated production server. No access to a player's profile.
export async function checkSession(page, capture = async () => {}) {
  const keys = [RUN_STORAGE_KEY, WORLD_STORAGE_KEY];
  const saved = () => page.evaluate(keys => keys.map(k => localStorage.getItem(k)), keys);
  assert.equal(new URL(page.url()).hostname, '127.0.0.1');
  assert.deepEqual(await saved(), [null, null]);
  const { state, world } = newSession();
  const seed = async run => {
    await page.evaluate(([keys, run, world]) => {
      localStorage.setItem(keys[0], JSON.stringify(run));
      localStorage.setItem(keys[1], JSON.stringify(world));
    }, [keys, run, world]);
    await page.reload();
    await page.getByText('继续上次远征', { exact: true }).waitFor();
  };
  await page.setViewportSize({ width: 1366, height: 768 });
  await seed(state);
  const lang = async () => page.evaluate(() => [document.documentElement.lang, document.querySelector('img').alt]);
  const [zh, zhAlt] = await lang();
  assert.equal(zh, 'zh-CN');
  assert.match(zhAlt, /[\u4e00-\u9fff]/);
  await page.getByText('中文 / EN', { exact: true }).click();
  await page.waitForSelector('html[lang=en]');
  assert.doesNotMatch((await lang())[1], /[\u4e00-\u9fff]/);
  await capture(page, 'english-title');
  await page.reload();
  const initial = await saved();
  const restart = page.getByRole('button', { name: /换身份重开/ });
  const confirm = page.getByRole('button', { name: /再次点击确认放弃/ });
  await restart.click();
  await confirm.waitFor();
  assert.deepEqual(await saved(), initial);
  await capture(page, 'restart-confirm');
  await page.getByText('换一位旅人', { exact: true }).click();
  await restart.waitFor();
  assert.deepEqual(await saved(), initial);
  const stale = await page.context().newPage();
  try {
    // Hold an obsolete title screen even after another tab advances.
    await stale.addInitScript(() => window.addEventListener('storage', e => e.stopImmediatePropagation(), true));
    await stale.goto(page.url());
    await page.getByText('继续上次远征', { exact: true }).click();
    await stale.getByRole('button', { name: /换身份重开/ }).click();
    await page.getByRole('button', { name: /^调查/ }).click();
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).version === 1, keys[1]);
    const latest = await saved();
    await stale.getByRole('button', { name: /再次点击确认放弃/ }).click();
    await stale.getByText(/存档版本冲突/).waitFor({ timeout: 3000 });
    assert.deepEqual(await saved(), latest);
    await capture(stale, 'restart-conflict');
  } finally {
    await stale.close();
  }
  await page.reload();
  await restart.click();
  await confirm.click();
  await page.locator('nav').waitFor();
  const [run, history] = (await saved()).map(x => JSON.parse(x));
  assert.equal(history.version, 2);
  assert.equal(run.current.commitId, history.commitId);
  assert.equal(run.current.state.turn, 0);
  assert.equal(history.world.generation, world.generation);
  assert.equal(history.world.pastRuns.length, world.pastRuns.length);

  const low = structuredClone(state);
  low.stamina = 1;
  await seed(low);
  await page.getByText('继续上次远征', { exact: true }).click();
  const search = page.getByRole('button', { name: /^调查/ });
  assert.ok(await search.isDisabled());
  assert.match(await search.innerText(), /体力不足/);
  const map = search.locator('xpath=ancestor::aside[1]');
  assert.equal(await map.locator('button:enabled').filter({ hasNot: page.locator('svg.lucide-plus, svg.lucide-minus, svg.lucide-scan') }).count(), 1, 'Only Rest should be available');
  await page.locator('nav button').nth(1).click();
  const repair = page.getByRole('button', { name: '修复', exact: true }).first();
  assert.ok(await repair.isDisabled());
  assert.match(await repair.evaluate(b => document.getElementById(b.getAttribute('aria-describedby')).innerText), /磨刀石/);

  const battle = createCombatState('boss_raven', state).nextState;
  battle.combat.logs = Array.from({length: 60}, (_, i) => ({
    zh: i + ' 战报'.repeat(100), en: i + ' Attack'.repeat(100),
  }));
  await seed(battle);
  await page.getByText('继续上次远征', { exact: true }).click();
  const log = page.getByRole('log');
  const bottom = () => log.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop < 2);
  await log.waitFor();
  assert.ok(await bottom());
  await log.evaluate(el => { el.scrollTop = 0; });
  const jump = page.getByRole('button', { name: '跳转最新战报' });
  await jump.waitFor();
  await page.getByRole('button', { name: /物理攻击/ }).click();
  await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).version === 1, keys[1]);
  assert.ok(!await bottom());
  await jump.click();
  assert.ok(await bottom());
  await capture(page, 'log-follow');
}

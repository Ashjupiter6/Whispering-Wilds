// Real-browser Playwright verification & screenshot capture for V0.5.0 Art Assets Phase 1.
// Usage (after `npm.cmd run build`):
//   node tests/browser/v050-art-screenshots.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { newSession } from '../v011-fixtures.ts';
import { RUN_STORAGE_KEY, WORLD_STORAGE_KEY } from '../../src/game/storage.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');
const distDir = path.join(repoRoot, 'dist');
const outDir = path.join(repoRoot, 'docs/art/screenshots');
const LOCAL_HOST = '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
};

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const rawPath = (req.url || '/').split('?')[0];
      let filePath = path.join(rootDir, decodeURIComponent(rawPath));
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(rootDir, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, LOCAL_HOST, () => {
      const addr = server.address();
      const baseUrl = ['http:', '', `${LOCAL_HOST}:${addr.port}`].join('/');
      resolve({ server, url: baseUrl });
    });
  });
}

const REGION_CAPTURES = [
  { nodeId: 'camp_edge', slug: '01-pine-forest-and-map', label: '松林 + 世界地图' },
  { nodeId: 'whisper_rift', slug: '02-whispering-cliff', label: '低语断崖' },
  { nodeId: 'old_altar', slug: '03-ancient-altar', label: '古祭坛' },
  { nodeId: 'fungal_bog', slug: '04-mycelium-marsh', label: '菌湿地' },
  { nodeId: 'howling_ridge', slug: '05-snow-ridge', label: '雪脊' },
  { nodeId: 'elk_glade', slug: '06-stag-glade', label: '鹿林空地' },
  { nodeId: 'wilds_core', slug: '07-wilds-core', label: '荒野核心' },
];

async function main() {
  assert.ok(fs.existsSync(distDir), 'dist/ not found. Run `npm.cmd run build` first.');
  fs.mkdirSync(outDir, { recursive: true });

  const { server, url } = await startStaticServer(distDir);
  const browser = await chromium.launch();
  const failedAssets = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    page.on('requestfailed', (req) => {
      failedAssets.push(`${req.url()} (${req.failure()?.errorText || 'failed'})`);
    });

    for (const target of REGION_CAPTURES) {
      const { state, world } = newSession();
      const seededRun = {
        ...state,
        currentNodeId: target.nodeId,
        visitedNodeIds: Array.from(new Set([...state.visitedNodeIds, target.nodeId])),
      };
      const seededWorld = {
        ...world,
        chartedNodes: {
          ...world.chartedNodes,
          camp_edge: true,
          pine_trail: true,
          mist_hollow: true,
          [target.nodeId]: true,
        },
      };

      await page.goto(url, { waitUntil: 'networkidle' });
      await page.evaluate(
        ([runKey, worldKey, runData, worldData]) => {
          localStorage.setItem(runKey, JSON.stringify(runData));
          localStorage.setItem(worldKey, JSON.stringify(worldData));
        },
        [RUN_STORAGE_KEY, WORLD_STORAGE_KEY, seededRun, seededWorld]
      );
      await page.reload({ waitUntil: 'networkidle' });
      await page.getByText('继续上次远征', { exact: true }).click();
      await page.waitForSelector('[data-scene-art]', { timeout: 10000 });
      await page.waitForTimeout(350);

      const imgOk = await page.evaluate(() => {
        const imgs = Array.from(document.querySelectorAll('img'));
        return imgs.length > 0 && imgs.every((img) => img.complete && img.naturalWidth > 0);
      });
      assert.ok(imgOk, `Scene image failed to load for ${target.nodeId}`);

      const dest = path.join(outDir, `${target.slug}.png`);
      await page.screenshot({ path: dest, fullPage: false });
      console.log(`Captured ${target.label}: ${path.relative(repoRoot, dest)}`);
    }

    // Phase 2: Seed representative food, materials, potions & weapons and capture Satchel & Crafting
    const { state: bagState, world: bagWorld } = newSession();
    const seededBagRun = {
      ...bagState,
      inventory: [
        { instanceId: 'w1', itemId: 'rusty_dagger', quantity: 1, durability: 12, maxDurability: 12, uses: 0 },
        { instanceId: 'w2', itemId: 'hunter_spear', quantity: 1, durability: 14, maxDurability: 14, uses: 0 },
        { instanceId: 'w3', itemId: 'frost_axe', quantity: 1, durability: 18, maxDurability: 18, uses: 0 },
        { instanceId: 'f1', itemId: 'cooked_meat', quantity: 2 },
        { instanceId: 'f2', itemId: 'red_berry', quantity: 3 },
        { instanceId: 'f3', itemId: 'matsutake', quantity: 2 },
        { instanceId: 'p1', itemId: 'stamina_tonic', quantity: 2 },
        { instanceId: 'p2', itemId: 'antidote', quantity: 1 },
        { instanceId: 'p3', itemId: 'field_bandage', quantity: 2 },
        { instanceId: 'm1', itemId: 'pine_resin', quantity: 3 },
        { instanceId: 'm2', itemId: 'whetstone', quantity: 2 },
        { instanceId: 'm3', itemId: 'bone_material', quantity: 2 },
      ],
      equippedWeaponInstanceId: 'w1',
    };
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.evaluate(
      ([runKey, worldKey, runData, worldData]) => {
        localStorage.setItem(runKey, JSON.stringify(runData));
        localStorage.setItem(worldKey, JSON.stringify(worldData));
      },
      [RUN_STORAGE_KEY, WORLD_STORAGE_KEY, seededBagRun, bagWorld]
    );
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByText('继续上次远征', { exact: true }).click();
    await page.getByRole('button', { name: /行囊/ }).click();
    await page.waitForSelector('[data-item-icon]', { timeout: 10000 });
    await page.waitForTimeout(350);
    const bagDest = path.join(outDir, '08-inventory-item-icons.png');
    await page.screenshot({ path: bagDest, fullPage: true });
    console.log(`Captured 行囊物品图标: ${path.relative(repoRoot, bagDest)}`);

    await page.getByRole('button', { name: /制作/ }).click();
    await page.waitForTimeout(350);
    const craftDest = path.join(outDir, '09-crafting-item-icons.png');
    await page.screenshot({ path: craftDest, fullPage: false });
    console.log(`Captured 制作工坊图标: ${path.relative(repoRoot, craftDest)}`);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: /冒险/ }).click();
    await page.waitForTimeout(300);
    const mobileDest = path.join(outDir, '10-mobile-layout.png');
    await page.screenshot({ path: mobileDest, fullPage: false });
    console.log(`Captured 移动端布局: ${path.relative(repoRoot, mobileDest)}`);

    assert.equal(failedAssets.length, 0, `Asset load failures: ${failedAssets.join(', ')}`);
    console.log('ALL PHASE 1 & PHASE 2 ART ASSET SCREENSHOTS VERIFIED SUCCESSFULLY.');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

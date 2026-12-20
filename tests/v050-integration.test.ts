import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ENDING_ART, ITEM_ICON_ASSETS, NPC_PORTRAIT_ART, REGION_ENVIRONMENT_ART,
  UI_ART_ASSETS, WORLD_MAP_ART, resolveEndingArtKey, resolveItemIconKey, resolveRegionArtKeyForNode,
} from '../src/assets/art/manifest.ts';
import { APP_VERSION } from '../src/game/config.ts';
import { ITEMS_CATALOG } from '../src/game/data/items.ts';
import { MAP_NODE_LIST } from '../src/game/data/map.ts';

const read = (name: string) => readFileSync(new URL('..' + name, import.meta.url));

test('V0.6.0 display and package metadata agree', () => {
  const pkg = JSON.parse(read('/package.json').toString());
  const lock = JSON.parse(read('/package-lock.json').toString());
  assert.equal(APP_VERSION, 'V0.6.0');
  for (const version of [pkg.version, lock.version, lock.packages[''].version]) {
    assert.equal('V' + version, APP_VERSION);
  }
});

test('40 local artworks have unique paths and match the manifest', () => {
  const plates = [
    WORLD_MAP_ART, ...Object.values(REGION_ENVIRONMENT_ART), ...Object.values(NPC_PORTRAIT_ART),
    ...Object.values(ITEM_ICON_ASSETS), ...Object.values(ENDING_ART),
  ];
  const decorations = Object.values(UI_ART_ASSETS);
  assert.equal(plates.length, 35);
  assert.equal(new Set(plates.map(a => a.id)).size, 35);
  assert.equal(decorations.length, 5);
  assert.equal(new Set([...plates.map(a => a.url), ...decorations]).size, 40);
  for (const a of plates) {
    assert.match(a.url, /^\/src\/assets\/art\/[\w/]+\.webp$/);
    const data = read(a.url);
    assert.equal(data.length, a.bytes, a.id);
    assert.equal(data.toString('ascii', 0, 4), 'RIFF');
    assert.equal(data.toString('ascii', 8, 12), 'WEBP');
    assert.ok(a.width > 0 && a.height > 0 && a.alt.zh.trim() && a.alt.en.trim(), a.id);
  }
  for (const path of decorations) {
    assert.match(path, /^\/src\/assets\/art\/ui\/\w+\.svg$/);
    assert.match(read(path).toString(), /<svg\b/);
  }
});

test('14 nodes and 106 items resolve to the seven regions and nineteen icon families', () => {
  assert.equal(MAP_NODE_LIST.length, 14);
  const regions = MAP_NODE_LIST.map(n => resolveRegionArtKeyForNode(n.id));
  assert.equal(new Set(regions).size, 7);
  for (const region of regions) assert.ok(region && REGION_ENVIRONMENT_ART[region]);
  const items = Object.values(ITEMS_CATALOG);
  assert.equal(items.length, 106);
  const icons = items.map(i => resolveItemIconKey(i.id, i.category));
  assert.equal(new Set(icons).size, 19);
  for (const icon of icons) assert.ok(icon && ITEM_ICON_ASSETS[icon]);
});

test('each victory has a distinct plate and defeat uses the snow fallback', () => {
  for (const id of ['BEACON', 'COVENANT', 'DAWN_WARDEN', 'VERDANT_CYCLE', 'ABYSSAL_SOVEREIGN', 'ASHEN_LONER']) {
    const key = resolveEndingArtKey('VICTORY_' + id, true);
    assert.equal(key, 'ending_' + (id === 'BEACON' ? 'escape' : id.toLowerCase()));
    assert.ok(key !== 'blizzard' && ENDING_ART[key]);
  }
  assert.equal(resolveEndingArtKey('DEATH_NORMAL', false), 'blizzard');
  assert.equal(resolveEndingArtKey('DEVOURED_BY_WILDS', false), 'blizzard');
});

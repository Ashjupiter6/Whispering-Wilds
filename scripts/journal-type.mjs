// Build-time helper. No additional client or npm dependencies.
// Supply MaShanZheng-Regular.ttf, ZCOOLXiaoWei-Regular.ttf and the two OFL notices.
// Run from the project root with node scripts/journal-type.mjs <source directory>.
// Uses the fontTools CLI with brotli, available on the local build machine.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {GAME_EVENTS} from '../src/game/events/registry.ts';
import {MAP_NODE_LIST} from '../src/game/data/map.ts';
import {ITEMS_CATALOG} from '../src/game/data/items.ts';
import {NPCS_CATALOG} from '../src/game/data/npcs.ts';
import {CHARACTER_ORIGINS} from '../src/game/data/origins.ts';

const dir = process.argv[2];
if (!dir) throw Error('Provide the font source directory.');
const titles = [
  ...GAME_EVENTS.map(e=>e.title.zh),
  ...[...MAP_NODE_LIST,...Object.values(NPCS_CATALOG),...CHARACTER_ORIGINS].map(x=>x.name.zh),
  '旅人行囊荒野制作烹饪锻造与炼金档案编年史设置与偏好舆图',
  '永夜契约与荒野同生破晓守望秩序归位翠影循环荒野共鸣深渊王座暗影统御灰烬孤行破核归途烽火撤离生还者特殊终局被荒野吞噬陨落于低语荒野',
].join('');
const items = Object.values(ITEMS_CATALOG).map(x=>x.name.zh).join('');
for (const [name,font,letters] of [
  ['cover','MaShanZheng-Regular','低语荒野'],
  ['chapter','MaShanZheng-Regular',titles],
  ['relic','ZCOOLXiaoWei-Regular',items]
]) {
  const chars = [...new Set(letters.match(/\p{Script=Han}/gu))].sort().join('');
  const source = path.join(dir,name+'.txt');
  fs.writeFileSync(source, chars);
  const dest='public/type/'+name+'.woff2';
  execFileSync(process.env.JOURNAL_PYTHON || 'python', [
    '-m','fontTools.subset',path.join(dir,font+'.ttf'),'--text-file='+source,
    '--flavor=woff2','--no-hinting','--name-IDs=0,1,2,3,4,5,6,13,14','--output-file='+dest
  ], {stdio:'inherit'});
  console.log(name, chars.length, fs.statSync(dest).size);
}

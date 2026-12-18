import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { beforeEach, test } from 'node:test';
import { APP_VERSION_LABEL } from '../src/game/config.ts';
import { buildCrossRunRelationSummary } from '../src/game/crossRunSummary.ts';
import { GAME_EVENTS_MAP } from '../src/game/data/events.ts';
import { ITEMS_CATALOG } from '../src/game/data/items.ts';
import { MAP_NODES } from '../src/game/data/map.ts';
import { buildNpcTradeSession, resolveNpcDisplayName } from '../src/game/data/npcs.ts';
import {
  buildOutcomeDeltaBadges,
  buyFromTradeSessionWithWorld,
  closeTradeSession,
  createInventoryItem,
  evaluateChoiceAvailability,
  finalizeDeathCheck,
  investigateCurrentNode,
  persistRunAndWorld,
  resolveEventChoice,
  restAtCurrentNode,
} from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import { getVisibleEventChoices } from '../src/game/events/conditions.ts';
import { ARC_MYCELIUM_EVENTS } from '../src/game/events/packs/arcMycelium.ts';
import { ARC_RAVEN_TRADE_EVENTS } from '../src/game/events/packs/arcRavenTrade.ts';
import { resolveChoiceEffect } from '../src/game/events/resolver.ts';
import {
  applyCaravanRelationAction,
  applyOrchardRelationAction,
  applyRavenRelationAction,
} from '../src/game/events/worldRelations.ts';
import { loadStorageSnapshot, resetMemoryStorageForTests } from '../src/game/storage.ts';
import { countItem, deathCause, fixedRoll, newSession } from './v011-fixtures.ts';

beforeEach((context) => {
  assert.ok('after' in context);
  resetMemoryStorageForTests();
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const records = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => records.get(key) ?? null,
      setItem: (key: string, value: string) => records.set(key, value),
      removeItem: (key: string) => records.delete(key),
      clear: () => records.clear(),
    },
  });
  context.after(() => {
    if (prior) Object.defineProperty(globalThis, 'localStorage', prior);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
});

test('P1-01：非唯一 NPC 姓名在同一遭遇、交易开关与刷新恢复后保持一致，新遭遇重新生成且唯一 NPC 不变', () => {
  const { state, world } = newSession('exiled_hunter');
  state.currentNodeId = 'bone_cairn';
  state.gold = 100;

  // 1. 遭遇暗裔流民
  const enc1 = enterEvent(state, 'npc_darkkin_drifter', { reason: 'encounter' });
  const nameBeforeTrade = resolveNpcDisplayName('darkkin_drifter', enc1);
  assert.equal(resolveNpcDisplayName('darkkin_drifter', { ...enc1, turn: enc1.turn + 7 }).zh, nameBeforeTrade.zh);

  // 2. 打开交易、购买、关闭交易均不改变 NPC 姓名
  const opened = resolveEventChoice(enc1, world, 'trade_darkkin_drifter', fixedRoll);
  assert.ok(opened.state.trade);
  assert.equal(opened.state.trade!.npcName.zh, nameBeforeTrade.zh);
  const bought = buyFromTradeSessionWithWorld(opened.state, opened.world, 'mana_elixir', fixedRoll);
  assert.equal(bought.state.trade!.npcName.zh, nameBeforeTrade.zh);
  const closed = closeTradeSession(bought.state);
  assert.equal(closed.trade, null);
  assert.equal(resolveNpcDisplayName('darkkin_drifter', closed).zh, nameBeforeTrade.zh);

  // 3. 保存并刷新恢复后（enterEvent(..., { reason: 'restore' })）姓名仍一致
  assert.ok(persistRunAndWorld(closed, bought.world!).ok);
  const snap = loadStorageSnapshot();
  assert.equal(snap.status, 'OK');
  const restored = enterEvent(snap.activeRun!, 'npc_darkkin_drifter', { reason: 'restore' });
  assert.equal(resolveNpcDisplayName('darkkin_drifter', restored).zh, nameBeforeTrade.zh);
  assert.equal(restored.activeEventSeq, closed.activeEventSeq);

  // 4. 下一次重新遭遇允许生成新姓名，唯一 NPC 正式姓名不受影响
  const enc2 = enterEvent(restored, 'npc_darkkin_drifter', { reason: 'encounter' });
  const name2 = resolveNpcDisplayName('darkkin_drifter', enc2);
  assert.notEqual(name2.zh, nameBeforeTrade.zh);
  assert.equal(resolveNpcDisplayName('marrow', enc2).zh, '马罗');
});

test('P1-02：暗裔商人等交易 NPC 事件均可正常离开、零奖励、不重复交易、死后禁离且无重复离开项', () => {
  const { state, world } = newSession('exiled_hunter');
  state.currentNodeId = 'bone_cairn';
  state.gold = 50;

  // 1. 暗裔商人打开并关闭交易后可通过离开选项正常推进至下一事件，无额外奖励
  const encDarkkin = enterEvent(state, 'npc_darkkin_drifter', { reason: 'encounter' });
  const traded = resolveEventChoice(encDarkkin, world, 'trade_darkkin_drifter', fixedRoll);
  const closed = closeTradeSession(traded.state);
  const goldBeforeLeave = closed.gold;
  const invCountBeforeLeave = closed.inventory.length;
  const left = resolveEventChoice(closed, traded.world, 'leave_darkkin_drifter', fixedRoll);
  assert.equal(left.error, undefined);
  assert.equal(left.state.trade, null);
  assert.equal(left.state.gold, goldBeforeLeave);
  assert.equal(left.state.inventory.length, invCountBeforeLeave);
  assert.notEqual(left.state.currentEventId, 'npc_darkkin_drifter');

  // 2. 全部含 openTradeNpcId 的事件都存在且仅存在 1 个安全离开选项
  const tradeEvents = Object.values(GAME_EVENTS_MAP).filter((ev) =>
    ev.choices.some((ch) => {
      if (typeof ch.resolve === 'function') {
        return Boolean(ch.resolve(state, world)?.openTradeNpcId);
      }
      return Boolean(ch.effect?.openTradeNpcId);
    })
  );
  assert.ok(tradeEvents.length >= 8);
  for (const ev of tradeEvents) {
    const leaveChoices = ev.choices.filter(
      (ch) => ch.id.startsWith('leave_') || ch.id === 'pass_wanderer' || ch.id === 'e06_leave'
    );
    assert.equal(leaveChoices.length, 1, `${ev.id} 必须恰好只有 1 个离开选项`);
  }

  // 3. 死亡状态禁止执行离开选项
  const dead = { ...closed, hp: 0, phase: 'GAME_OVER' as const, ending: 'DEATH_NORMAL' as const };
  const deadRes = resolveEventChoice(dead, traded.world, 'leave_darkkin_drifter', fixedRoll);
  assert.equal(deadRes.state.currentEventId, 'npc_darkkin_drifter');
});

test('P1-03 & P2-07：交易折扣、通缉翻倍 UI 横幅/原价展示、消费后立即更新及无障碍标签', () => {
  const s1 = newSession('exiled_hunter');
  const discountedWorld = {
    ...applyCaravanRelationAction(s1.world, 'grant_discount', 1).world,
    generation: 2,
    pastRuns: [
      {
        generation: 1,
        originName: s1.state.origin.name,
        ending: 'DEATH_NORMAL' as const,
        turns: 4,
        deepestNodeName: MAP_NODES.mist_hollow.name,
      },
    ],
  };
  const s2 = newSession('amnesiac_scholar', discountedWorld);
  s2.state.gold = 100;
  s2.state.trade = buildNpcTradeSession('marrow', s2.state, discountedWorld);

  const htmlDiscount = execFileSync(
    process.execPath,
    [
      '--import',
      'tsx',
      '--input-type=module',
      '-e',
      `import React from 'react'; import { renderToStaticMarkup } from 'react-dom/server'; import { TradePanel } from './src/components/TradePanel.tsx'; const state = ${JSON.stringify(s2.state)}; console.log(renderToStaticMarkup(React.createElement(TradePanel, { lang: 'zh', state, onBuy: () => {}, onSell: () => {}, onClose: () => {} })));`,
    ],
    { encoding: 'utf8' }
  );
  assert.ok(htmlDiscount.includes('商路馈赠 · 首件商品 85 折'));
  assert.ok(htmlDiscount.includes('原价 10 金币'));
  assert.ok(htmlDiscount.includes('aria-label="关闭交易面板"'));
  assert.equal(htmlDiscount.includes('商队通缉 · 商品价格翻倍'), false);

  // 金币不足时购买失败不消费折扣
  const failedBuy = buyFromTradeSessionWithWorld(
    { ...s2.state, gold: 1 },
    discountedWorld,
    'pine_torch',
    fixedRoll
  );
  assert.ok(failedBuy.error);
  assert.equal(failedBuy.state.trade?.firstItemDiscountActive, true);

  // 正常购买首件商品后，折扣横幅与原价删除线立即撤销
  const bought = buyFromTradeSessionWithWorld(s2.state, discountedWorld, 'pine_torch', fixedRoll);
  assert.equal(bought.error, undefined);
  assert.equal(bought.state.trade?.firstItemDiscountActive, false);
  const htmlAfterBuy = execFileSync(
    process.execPath,
    [
      '--import',
      'tsx',
      '--input-type=module',
      '-e',
      `import React from 'react'; import { renderToStaticMarkup } from 'react-dom/server'; import { TradePanel } from './src/components/TradePanel.tsx'; const state = ${JSON.stringify(bought.state)}; console.log(renderToStaticMarkup(React.createElement(TradePanel, { lang: 'zh', state, onBuy: () => {}, onSell: () => {}, onClose: () => {} })));`,
    ],
    { encoding: 'utf8' }
  );
  assert.equal(htmlAfterBuy.includes('商路馈赠 · 首件商品 85 折'), false);
  assert.equal(htmlAfterBuy.includes('原价'), false);

  // 通缉状态：显示「商队通缉 · 商品价格翻倍」与原价对比，不显示折扣，不污染渡鸦记仇
  const wantedWorld = applyCaravanRelationAction(discountedWorld, 'trigger_wanted', 2).world;
  const sWanted = newSession('amnesiac_scholar', wantedWorld);
  sWanted.state.trade = buildNpcTradeSession('marrow', sWanted.state, wantedWorld);
  const htmlWanted = execFileSync(
    process.execPath,
    [
      '--import',
      'tsx',
      '--input-type=module',
      '-e',
      `import React from 'react'; import { renderToStaticMarkup } from 'react-dom/server'; import { TradePanel } from './src/components/TradePanel.tsx'; const state = ${JSON.stringify(sWanted.state)}; console.log(renderToStaticMarkup(React.createElement(TradePanel, { lang: 'zh', state, onBuy: () => {}, onSell: () => {}, onClose: () => {} })));`,
    ],
    { encoding: 'utf8' }
  );
  assert.ok(htmlWanted.includes('商队通缉 · 商品价格翻倍'));
  assert.equal(htmlWanted.includes('商路馈赠 · 首件商品 85 折'), false);
  assert.deepEqual(wantedWorld.worldRelations?.raven.grudgeSeq, 0);
});

test('P2-01 & P2-04 & P2-03：可见选项连续编号、隐藏 pendingFeatureTag、无内部术语且后端仍拦截', () => {
  const { state, world } = newSession('grave_scavenger');
  state.sanity = 80;
  state.wildsCall = 30;
  state.gold = 999;

  for (const ev of [...ARC_MYCELIUM_EVENTS, ...ARC_RAVEN_TRADE_EVENTS]) {
    const visibleEntries = getVisibleEventChoices(ev, enterEvent(state, ev.id, { reason: 'restore' }), world);
    assert.ok(visibleEntries.length >= 1);
    visibleEntries.forEach((entry, idx) => {
      assert.equal(entry.displayIndex, idx + 1, `${ev.id} 可见选项编号必须连续`);
      assert.equal(entry.choice.pendingFeatureTag, undefined, `${ev.id}.${entry.choice.id} 不得暴露 pending 项`);
    });

    for (const ch of ev.choices) {
      if (ch.pendingFeatureTag) {
        const st = enterEvent(state, ev.id, { reason: 'restore' });
        const av = evaluateChoiceAvailability(ch, st, world);
        assert.equal(av.visible, false, `${ev.id}.${ch.id} 必须隐藏`);
        assert.ok(av.disabledReason);
        assert.equal(resolveEventChoice(st, world, ch.id, fixedRoll).state, st);
        assert.equal(resolveChoiceEffect(ev, ch, st, world, fixedRoll).goldDelta, undefined);
      } else {
        const allText = `${ch.label.zh} ${ch.hint?.zh ?? ''}`;
        for (const forbidden of [
          '【隐藏·',
          '【高荒野呼唤】',
          '[待接入]',
          '[待平衡]',
          '[未核实]',
          '[待定稿]',
          'pendingFeatureTag',
          'balance:pending',
          '单调版本号',
          '0.85×',
        ]) {
          assert.equal(
            allText.includes(forbidden),
            false,
            `${ev.id}.${ch.id} 不得包含内部术语 "${forbidden}": ${allText}`
          );
        }
      }
    }
  }
});

test('P2-02：统一结算 DeltaBadge 覆盖全部资源且不重复，死亡不虚报奖励，地图调查/休整有原地反馈', () => {
  // 1. E03 强行采摘：基于真实前后状态（包含 wildsCall 对理智缩放）生成完整徽章
  const s = newSession('amnesiac_scholar');
  s.state.currentNodeId = 'mist_hollow';
  s.state.wildsCall = 20;
  s.state.stamina = 60;
  s.state.sanity = 80;
  const inE03 = enterEvent(s.state, 'event_b2_profane_mushroom_ring', { reason: 'encounter' });
  const e03Res = resolveEventChoice(inE03, s.world, 'e03_force_harvest', () => 0);
  const badges = e03Res.state.lastOutcome!.badges;
  const kindsZh = badges.map((b) => b.label.zh);
  // 中毒后在 applyActionTick 会额外扣 1 体力，故总差值为 -11 体力（真实前后差值）
  assert.ok(kindsZh.some((t) => t === '-11 体力'));
  assert.ok(kindsZh.some((t) => t === '-2 饱食'));
  assert.ok(kindsZh.some((t) => t === '-9 理智'));
  assert.ok(kindsZh.some((t) => t === '幽谷菌落 -3'));
  assert.ok(kindsZh.some((t) => t === '荒野呼唤 +2'));
  assert.ok(kindsZh.some((t) => t === '+奶白蘑菇×2'));
  assert.ok(kindsZh.some((t) => t === '+松茸'));
  assert.ok(kindsZh.some((t) => t === '中毒'));

  // 同类资源绝不重复生成徽章
  const staminaBadges = badges.filter((b) => b.kind === 'stamina');
  assert.equal(staminaBadges.length, 1);

  // 2. 纯单元验证覆盖 HP、Mana、Gold 增减及物品减少
  const afterMock = {
    ...s.state,
    hp: s.state.hp - 3,
    mana: s.state.mana - 5,
    gold: s.state.gold + 12,
    inventory: s.state.inventory.filter((it) => it.itemId !== 'mana_elixir'),
  };
  const mockBadges = buildOutcomeDeltaBadges(s.state, afterMock);
  assert.ok(mockBadges.some((b) => b.label.zh === '-3 生命'));
  assert.ok(mockBadges.some((b) => b.label.zh === '-5 法力'));
  assert.ok(mockBadges.some((b) => b.label.zh === '+12 金币'));
  assert.ok(mockBadges.some((b) => b.label.zh === '-灵泉药剂'));

  // 3. 死亡时不发放且不记录奖励徽章（低理智触发自伤致死，不得发放 own_flesh）
  const lowHp = enterEvent({ ...s.state, hp: 2, sanity: 20 }, 'main_camp_departure', {
    reason: 'encounter',
  });
  const deadRes = resolveEventChoice(lowHp, s.world, 'cut_own_flesh_desperate', fixedRoll);
  assert.equal(deadRes.state.phase, 'GAME_OVER');
  assert.equal(countItem(deadRes.state, 'own_flesh'), 0);

  // 4. 地图调查与休整生成完整 DeltaBadge 并能在 WildsMap 反馈卡片渲染
  const invRes = investigateCurrentNode(
    { ...s.state, currentNodeId: 'mist_hollow', sanity: 80, stamina: 50 },
    s.world,
    () => 0
  );
  assert.ok(invRes.state.lastOutcome!.badges.some((b) => b.label.zh.includes('体力')));
  assert.ok(invRes.state.lastOutcome!.badges.some((b) => b.label.zh.includes('金币')));
  assert.ok(invRes.state.lastOutcome!.badges.some((b) => b.kind === 'item'));

  const restRes = restAtCurrentNode(
    { ...s.state, hp: 10, sanity: 60, stamina: 30, satiety: 50 },
    s.world,
    fixedRoll
  );
  assert.ok(restRes.state.lastOutcome!.badges.some((b) => b.kind === 'hp'));
  assert.ok(restRes.state.lastOutcome!.badges.some((b) => b.kind === 'stamina'));
  assert.ok(restRes.state.lastOutcome!.badges.some((b) => b.kind === 'satiety'));
  assert.ok(restRes.state.lastOutcome!.badges.some((b) => b.kind === 'sanity'));

  const mapHtml = execFileSync(
    process.execPath,
    [
      '--import',
      'tsx',
      '--input-type=module',
      '-e',
      `import React from 'react'; import { renderToStaticMarkup } from 'react-dom/server'; import { WildsMap } from './src/components/WildsMap.tsx'; const state = ${JSON.stringify(restRes.state)}; const world = ${JSON.stringify(restRes.world)}; console.log(renderToStaticMarkup(React.createElement(WildsMap, { lang: 'zh', state, world, isBusy: false, mapOutcome: state.lastOutcome, onDismissOutcome: () => {}, onMoveNode: () => {}, onInvestigate: () => {}, onRest: () => {} })));`,
    ],
    { encoding: 'utf8' }
  );
  assert.ok(mapHtml.includes('aria-label="关闭操作反馈"'));
  assert.ok(mapHtml.includes('+35 体力'));
});

test('P2-05 & P2-06：标题页版本号更新、跨周目世界历史只读状态摘要与不泄露隐藏条件', () => {
  const base = newSession('exiled_hunter');
  const titleHtml = execFileSync(
    process.execPath,
    [
      '--import',
      'tsx',
      '--input-type=module',
      '-e',
      `import React from 'react'; import { renderToStaticMarkup } from 'react-dom/server'; import { TitleCard } from './src/components/TitleCard.tsx'; const world = ${JSON.stringify(base.world)}; const previewOrigin = ${JSON.stringify(base.state.origin)}; console.log(renderToStaticMarkup(React.createElement(TitleCard, { lang: 'zh', soundEnabled: true, isBusy: false, snapshot: { status: 'EMPTY', world, activeRun: null, version: 0, commitId: null }, hasSavedRun: false, savedOriginName: null, savedTurn: null, previewOrigin, world, notice: null, onToggleLang: () => {}, onToggleSound: () => {}, onRerollOrigin: () => {}, onStartNew: () => {}, onResume: () => {}, onResetWorld: () => {}, onRetryLoad: () => {}, onRecoverNewRun: () => {}, onForceRebuildWorld: () => {} })));`,
    ],
    { encoding: 'utf8' }
  );
  assert.ok(titleHtml.includes(APP_VERSION_LABEL.zh));
  assert.equal(titleHtml.includes('V0.1'), false);

  // 空白世界不泄露未解锁事件条件
  const emptyCharHtml = execFileSync(
    process.execPath,
    [
      '--import',
      'tsx',
      '--input-type=module',
      '-e',
      `import React from 'react'; import { renderToStaticMarkup } from 'react-dom/server'; import { CharacterTab } from './src/components/CharacterTab.tsx'; const state = ${JSON.stringify(base.state)}; const world = ${JSON.stringify(base.world)}; console.log(renderToStaticMarkup(React.createElement(CharacterTab, { lang: 'zh', state, world, onDismissCompanion: () => {} })));`,
    ],
    { encoding: 'utf8' }
  );
  assert.equal(emptyCharHtml.includes('商路首件 85 折'), false);
  assert.equal(emptyCharHtml.includes('温和果园'), false);

  // 第 2 代：存在 Gen1 未消费商路折扣 + Gen1 已领取温和果园
  let w = applyCaravanRelationAction(base.world, 'grant_discount', 1).world;
  w = applyCaravanRelationAction(w, 'increment_trust', 1).world;
  w = applyOrchardRelationAction(w, 'grant_gentle', 1).world;
  w = {
    ...w,
    generation: 2,
    pastRuns: [
      {
        generation: 1,
        originName: base.state.origin.name,
        ending: 'DEATH_NORMAL',
        turns: 5,
        deepestNodeName: MAP_NODES.elk_glade.name,
      },
    ],
  };
  w = applyOrchardRelationAction(w, 'consume_gentle', 2).world;
  const s2 = newSession('amnesiac_scholar', w);
  const summary = buildCrossRunRelationSummary(w, 2);
  assert.equal(summary.entries.length, 2);
  assert.equal(summary.entries[0].status, 'active_now');
  assert.equal(summary.entries[1].status, 'consumed');

  const charHtml = execFileSync(
    process.execPath,
    [
      '--import',
      'tsx',
      '--input-type=module',
      '-e',
      `import React from 'react'; import { renderToStaticMarkup } from 'react-dom/server'; import { CharacterTab } from './src/components/CharacterTab.tsx'; const state = ${JSON.stringify(s2.state)}; const world = ${JSON.stringify(w)}; console.log(renderToStaticMarkup(React.createElement(CharacterTab, { lang: 'zh', state, world, onDismissCompanion: () => {} })));`,
    ],
    { encoding: 'utf8' }
  );
  assert.ok(charHtml.includes('商路首件 85 折资格（源自第 1 代）— 本周目可用'));
  assert.ok(charHtml.includes('温和果园无伤补给资格（源自第 1 代）— 已领取'));

  // 确认组件中不包含直接修改 worldRelations 的写入按钮
  const charSrc = fs.readFileSync('src/components/CharacterTab.tsx', 'utf8');
  assert.equal(charSrc.includes('applyCaravanRelationAction'), false);
  assert.equal(charSrc.includes('applyOrchardRelationAction'), false);
});

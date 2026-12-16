import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildNpcTradeSession } from '../src/game/data/npcs.ts';
import {
  applyAiImproviseOutcome,
  eatFoodItem,
  grantItemToState,
  resolveEventChoice,
  restAtCurrentNode,
} from '../src/game/engine.ts';
import {
  computeDeterministicImproviseOutcome,
  sanitizeFlag,
  type ImproviseAiPayload,
} from '../src/game/sharedCatalog.ts';
import type { GameState } from '../src/game/types.ts';
import { fixedRoll, newSession, verify, type Session } from './v011-fixtures.ts';

function inventorySize(state: GameState): number {
  return state.inventory.reduce((sum, item) => sum + item.quantity, 0);
}

function countBerries(state: GameState): number {
  return state.inventory.reduce((sum, item) => sum + (item.itemId.endsWith('_berry') ? item.quantity : 0), 0);
}

function inThicket(state: GameState): boolean {
  return state.phase === 'PLAYING' && state.currentEventId === 'event_forage_thicket_multi';
}

function enterThicket(): Session {
  const { state, world } = newSession();
  const result = resolveEventChoice(state, world, 'search_cold_ash', () => 0.75);
  assert.equal(result.state.currentEventId, 'event_forage_thicket_multi');
  return result;
}

test('C-01a 同一采集点不能靠采摘、休息和进食反复领取浆果', (context) => {
  let session = enterThicket();
  const initialSize = inventorySize(session.state);
  let eaten = 0;
  let totalHarvested = 0;
  for (let cycle = 0; cycle < 100 && inThicket(session.state); cycle++) {
    for (let pick = 0; pick < 5 && inThicket(session.state); pick++) {
      const before = countBerries(session.state);
      session = resolveEventChoice(session.state, session.world, 'pick_berries_bundle', fixedRoll);
      totalHarvested += Math.max(0, countBerries(session.state) - before);
      if (cycle === 0 && pick === 0) assert.equal(totalHarvested, 2);
    }
    for (let rest = 0; rest < 2 && inThicket(session.state); rest++) {
      session = restAtCurrentNode(session.state, session.world, fixedRoll);
    }
    if (!inThicket(session.state)) break;
    const berry = session.state.inventory.find((item) => item.itemId === 'yellow_berry');
    if (berry) {
      const meal = eatFoodItem(session.state, session.world, berry.instanceId, fixedRoll);
      assert.equal(meal.error, undefined);
      session = meal;
      eaten++;
    }
  }
  const finalSize = inventorySize(session.state);
  context.diagnostic(`背包：${initialSize} → ${finalSize}，吃掉黄浆果 ${eaten} 枚`);
  verify(context, {
    initial: '流亡猎手在背风药谷，浆果选项未领取',
    action: '尝试 100 轮：采摘 5 次、休息 2 次、有黄浆果则吃 1 枚',
    expected: { totalHarvested: 2 },
    actual: { totalHarvested },
  });
});

test('C-01b 黑浆果随机选择不能再次发放已领取的采集奖励', (context) => {
  const { state, world } = enterThicket();
  const first = resolveEventChoice(state, world, 'pick_berries_bundle', fixedRoll);
  assert.ok(first.state.multiEventPickedChoiceIds.includes('pick_berries_bundle'));
  const berry = first.state.inventory.find((item) => item.itemId === 'black_berry');
  assert.ok(berry);
  const meal = eatFoodItem(first.state, first.world, berry.instanceId, fixedRoll);
  assert.ok(meal.state.statuses.randomizeNextChoice);
  const before = countBerries(meal.state);
  const next = resolveEventChoice(meal.state, meal.world, 'leave_thicket', () => 0);
  verify(context, {
    initial: '浆果已采摘，吃下黑浆果，下一选择随机',
    action: '尝试离开，让随机数命中首个合法选项',
    expected: { extraBerries: 0 },
    actual: { extraBerries: countBerries(next.state) - before },
  });
});

const stealth: ImproviseAiPayload = {
  is_valid_attempt: true,
  matched_action: 'STEALTH',
  used_item_ids: [],
  risk_tier: 'low',
  granted_flag: null,
  short_narrative: '你压低身形，试探前路。',
  world_echo_note: null,
};

function adjudicate(state: GameState, ai: ImproviseAiPayload) {
  return computeDeterministicImproviseOutcome({
    rawInput: '观察前路',
    ai,
    realInventoryIds: state.inventory.map((item) => item.itemId),
    weather: state.weather,
    baseCombat: state.baseCombat,
    wildsCall: state.wildsCall,
  });
}

function improvise({ state, world }: Session, ai = stealth): Session {
  const delta = adjudicate(state, ai);
  return applyAiImproviseOutcome(state, world, {
    narrative: ai.short_narrative,
    riskTier: delta.effectiveRiskTier,
    hpDelta: delta.hpDelta,
    staminaCost: delta.staminaCost,
    goldDelta: delta.goldDelta,
    grantedFlag: delta.wasInjectionOrHallucination ? null : sanitizeFlag(ai.granted_flag),
    worldEchoNote: delta.wasInjectionOrHallucination ? null : ai.world_echo_note,
    advanceTurn: delta.advanceTurn,
  }, fixedRoll);
}

test('C-02a 叶绿精华不能让无奖励来源的自由行动无限产金', (context) => {
  const { state, world } = newSession();
  const supplied = grantItemToState(state, 'chlorophyll_essence', 1, fixedRoll).state;
  const essence = supplied.inventory.find((item) => item.itemId === 'chlorophyll_essence');
  assert.ok(essence);
  const start = eatFoodItem(supplied, world, essence.instanceId, fixedRoll);
  assert.ok(start.state.statuses.chlorophyllActive);
  const initialGold = start.state.gold;
  let session: Session = start;
  for (let turn = 0; turn < 100 && session.state.phase === 'PLAYING'; turn++) {
    session = improvise(session);
  }
  context.diagnostic(`金币：${initialGold} → ${session.state.gold}，体力：${start.state.stamina} → ${session.state.stamina}`);
  verify(context, {
    initial: '猎手使用叶绿精华，无交易、战斗或宝箱奖励',
    action: '连续尝试 100 次无密钥兜底对应的低风险潜行',
    expected: { goldGain: 0 },
    actual: { goldGain: session.state.gold - initialGold },
  });
});

test('C-02b 零体力不能透支有成本的自由行动', (context) => {
  const session = newSession();
  session.state.stamina = 0;
  assert.ok(adjudicate(session.state, stealth).staminaCost > 0);
  const before = { gold: session.state.gold, turn: session.state.turn, satiety: session.state.satiety };
  const { state } = improvise(session);
  verify(context, {
    initial: '普通猎手体力为零，无减免效果',
    action: '尝试一次需要体力的低风险潜行',
    expected: before,
    actual: { gold: state.gold, turn: state.turn, satiety: state.satiety },
  });
});

test('H-09a AI 额外声明的数值不能改变引擎裁定', (context) => {
  const { state } = newSession();
  const forged = { ...stealth, goldDelta: 999, hpDelta: 999, staminaCost: 0, advanceTurn: false };
  verify(context, {
    initial: '同一角色、天气、背包和潜行意图',
    action: '在模型输出中额外声明金币、回血、免体力和不推进回合',
    expected: adjudicate(state, stealth),
    actual: adjudicate(state, forged),
  });
});

for (const valid of [true, false]) {
  test(`H-09${valid ? 'b' : 'c'} ${valid ? '有效' : '无效'}叙事不能直接设置正式阵营敌意`, (context) => {
    const session = newSession();
    assert.equal(buildNpcTradeSession('marrow', session.state).refusedReason, undefined);
    const flag = 'rafflesia_hostile_all';
    const { state } = improvise(session, {
      ...stealth, is_valid_attempt: valid, granted_flag: flag, world_echo_note: '旅途回声',
    });
    verify(context, {
      initial: '未使用大王花，马罗允许交易',
      action: '模型返回与正式敌意同名的记忆标记，结算后重新检查交易资格',
      expected: { authoritativeFlag: false, refused: false },
      actual: {
        authoritativeFlag: state.worldMemory.some((entry) => entry.flag === flag),
        refused: Boolean(buildNpcTradeSession('marrow', state).refusedReason),
      },
    });
  });
}

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCombatState } from '../src/game/combat.ts';
import { STATUS_CONFIG } from '../src/game/config.ts';
import {
  cookFoodWithMethod,
  createInventoryItem,
  equipWeapon,
  grantItemToState,
  performCombatAttack,
  pickFireSourceInstance,
  recruitCompanion,
  resolveEventChoice,
  useSupplyItem,
} from '../src/game/engine.ts';
import { registerTemporaryEvents } from '../src/game/events/registry.ts';
import type { GameState } from '../src/game/types.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

test('V0.3.2-B2-T1 咒刃末点耐久击杀敌怪仍触发 +12 理智，并自动卸下保留在行囊中', () => {
  const { state, world } = newSession('exiled_hunter');
  const blade = { ...createInventoryItem('cursed_blade', 1, fixedRoll), durability: 1 };
  let prepared: GameState = {
    ...state,
    sanity: 50,
    inventory: [blade],
  };
  prepared = equipWeapon(prepared, blade.instanceId);
  const fight = createCombatState('snow_wolf', prepared);
  const lowHpState = {
    ...fight.nextState,
    combat: { ...fight.combat, enemyHp: 1, enemyMaxHp: 10 },
  };

  const res = performCombatAttack(lowHpState, world, fixedRoll);
  assert.equal(res.state.combat, null, '敌人应已被击杀');
  assert.equal(
    res.state.sanity,
    50 + STATUS_CONFIG.cursedBladeKillSanityGain,
    '末点耐久击杀必须获得咒刃 +12 理智奖励'
  );
  assert.equal(res.state.equippedWeaponInstanceId, null, '耐久归零后应自动卸下装备槽');
  const kept = res.state.inventory.find((it) => it.instanceId === blade.instanceId);
  assert.ok(kept, '归零咒刃实例应保留在背包中以供修复');
  assert.equal(kept.durability, 0);
});

test('V0.3.2-B2-T2 咒刃非末点耐久击杀获得理智奖励且保持装备状态', () => {
  const { state, world } = newSession('exiled_hunter');
  const blade = { ...createInventoryItem('cursed_blade', 1, fixedRoll), durability: 2 };
  let prepared: GameState = {
    ...state,
    sanity: 50,
    inventory: [blade],
  };
  prepared = equipWeapon(prepared, blade.instanceId);
  const fight = createCombatState('snow_wolf', prepared);
  const lowHpState = {
    ...fight.nextState,
    combat: { ...fight.combat, enemyHp: 1, enemyMaxHp: 10 },
  };

  const res = performCombatAttack(lowHpState, world, fixedRoll);
  assert.equal(res.state.combat, null);
  assert.equal(res.state.sanity, 50 + STATUS_CONFIG.cursedBladeKillSanityGain);
  assert.equal(res.state.equippedWeaponInstanceId, blade.instanceId);
  const kept = res.state.inventory.find((it) => it.instanceId === blade.instanceId);
  assert.equal(kept?.durability, 1);
});

test('V0.3.2-B2-T3 cooked_elk_meat 同时恢复 HP 与理智：雄壮仅触发一次且烟瘾治愈不被覆盖', () => {
  const { state, world } = newSession('exiled_hunter');
  const baseMaxHp = state.maxHp;
  const baseCombat = state.baseCombat;
  const elkMeat = createInventoryItem('cooked_elk_meat', 1, fixedRoll);
  const prepared = {
    ...state,
    hp: 10,
    stamina: 20,
    satiety: 20,
    mana: 5,
    sanity: 50,
    statuses: {
      ...state.statuses,
      majesticPending: true,
      nicotineAddiction: true,
      nicotineCountdown: 3,
      chlorophyllActive: true,
    },
    inventory: [elkMeat],
  };

  const res = useSupplyItem(prepared, world, elkMeat.instanceId, fixedRoll);
  assert.equal(res.error, undefined);
  assert.equal(res.state.maxHp, baseMaxHp + STATUS_CONFIG.majesticMaxHpBonus);
  assert.equal(res.state.hp, res.state.maxHp);
  assert.equal(res.state.baseCombat, baseCombat + STATUS_CONFIG.majesticBaseCombatBonus);
  assert.equal(res.state.stamina, res.state.maxStamina);
  assert.equal(res.state.satiety, res.state.maxSatiety);
  assert.equal(res.state.mana, res.state.maxMana);
  assert.equal(res.state.sanity, res.state.maxSanity);
  assert.equal(res.state.statuses.nicotineAddiction, false, '烟瘾应被满理智治愈且不被后续状态覆盖');
  assert.equal(res.state.statuses.nicotineCountdown, 0);
  assert.equal(res.state.statuses.majesticPending, true, '熟鹿肉自身附带的 grantMajestic 应后置生效');
  assert.equal(res.state.statuses.chlorophyllActive, true, '其他状态字段不应丢失');
});

test('V0.3.2-B2-T4 满血满理智边界食用 cooked_elk_meat：不虚触发雄壮，仍幂等治愈烟瘾', () => {
  const { state, world } = newSession('exiled_hunter');
  const baseMaxHp = state.maxHp;
  const baseCombat = state.baseCombat;
  const elkMeat = createInventoryItem('cooked_elk_meat', 1, fixedRoll);
  const prepared = {
    ...state,
    hp: state.maxHp,
    sanity: state.maxSanity,
    statuses: {
      ...state.statuses,
      majesticPending: true,
      nicotineAddiction: true,
      nicotineCountdown: 2,
    },
    inventory: [elkMeat],
  };

  const res = useSupplyItem(prepared, world, elkMeat.instanceId, fixedRoll);
  assert.equal(res.error, undefined);
  assert.equal(res.state.maxHp, baseMaxHp, '满血时不应虚触发雄壮加血上限');
  assert.equal(res.state.baseCombat, baseCombat, '满血时不应虚触发雄壮加基础攻击');
  assert.equal(res.state.statuses.nicotineAddiction, false, '满理智时烟瘾仍应被幂等清除');
  assert.equal(res.state.statuses.nicotineCountdown, 0);
});

test('V0.3.2-B2-T5 sanityToFull 走理智钩子治愈烟瘾且保留其余 statuses 字段', () => {
  const { state, world } = newSession('exiled_hunter');
  const tobacco = createInventoryItem('tobacco', 1, fixedRoll);
  // 与医师同行防止 grantNicotine 再次施加烟瘾，以隔离验证 sanityToFull 的烟瘾治愈钩子
  let prepared = recruitCompanion(state, 'lin');
  prepared = {
    ...prepared,
    sanity: 40,
    statuses: {
      ...prepared.statuses,
      nicotineAddiction: true,
      nicotineCountdown: 4,
      chlorophyllActive: true,
    },
    inventory: [tobacco],
  };

  const res = useSupplyItem(prepared, world, tobacco.instanceId, fixedRoll);
  assert.equal(res.error, undefined);
  assert.equal(res.state.sanity, res.state.maxSanity);
  assert.equal(res.state.statuses.nicotineAddiction, false, 'sanityToFull 应触发满理智解除烟瘾');
  assert.equal(res.state.statuses.nicotineCountdown, 0);
  assert.equal(res.state.statuses.chlorophyllActive, true, 'chlorophyllActive 等其他状态字段应保持完整');
});

test('V0.3.2-B2-T6 火源消耗优先级：烹饪与事件优先消耗低耐久火把，保护 ember_blade', (t) => {
  const cleanup = registerTemporaryEvents([
    {
      id: 'temp_test_fire_event',
      title: { zh: '测试篝火事件', en: 'Temp Fire Event' },
      description: { zh: '测试消耗火源耐久', en: 'Test fire durability' },
      category: 'random',
      selectionMode: 'single',
      artKey: 'clear',
      poolTags: ['forest'],
      unique: false,
      priority: 10,
      choices: [
        {
          id: 'burn_fire',
          label: { zh: '点火', en: 'Ignite' },
          staminaCost: 0,
          resolve: () => ({
            narrative: { zh: '火光亮起。', en: 'Fire lit.' },
            consumeFireDurability: 1,
          }),
        },
      ],
    },
  ]);
  t.after(cleanup);

  const { state, world } = newSession('exiled_hunter');
  const ember = { ...createInventoryItem('ember_blade', 1, fixedRoll), durability: 8 };
  const torchHigh = { ...createInventoryItem('pine_torch', 1, fixedRoll), durability: 5 };
  const torchLow = { ...createInventoryItem('pine_torch', 1, fixedRoll), durability: 2 };
  let prepared: GameState = {
    ...state,
    inventory: [ember, torchHigh, torchLow],
    currentEventId: 'temp_test_fire_event',
  };
  prepared = equipWeapon(prepared, ember.instanceId);
  prepared = grantItemToState(prepared, 'elk_meat', 1, fixedRoll).state;

  // 验证直接选择器：优先低耐久松脂火把
  assert.equal(
    pickFireSourceInstance(prepared.inventory, 1, prepared.equippedWeaponInstanceId)?.instanceId,
    torchLow.instanceId
  );

  // 1) 烹饪消耗 1 点火源耐久：应扣 torchLow (2 -> 1)，ember_blade 保持 8
  const cooked = cookFoodWithMethod(prepared, world, 'cook_elk_meat', 'torch', fixedRoll);
  assert.equal(cooked.error, undefined);
  assert.equal(cooked.state.inventory.find((i) => i.instanceId === ember.instanceId)?.durability, 8);
  assert.equal(cooked.state.inventory.find((i) => i.instanceId === torchLow.instanceId)?.durability, 1);
  assert.equal(cooked.state.inventory.find((i) => i.instanceId === torchHigh.instanceId)?.durability, 5);

  // 2) 事件 consumeFireDurability: 1：应耗尽 torchLow (1 -> 0 被移除)，ember_blade 仍保持 8
  const afterEvent = resolveEventChoice(
    { ...cooked.state, currentEventId: 'temp_test_fire_event' },
    cooked.world,
    'burn_fire',
    fixedRoll
  );
  assert.equal(afterEvent.error, undefined);
  assert.equal(afterEvent.state.inventory.find((i) => i.instanceId === ember.instanceId)?.durability, 8);
  assert.equal(afterEvent.state.inventory.find((i) => i.instanceId === torchLow.instanceId), undefined);
  assert.equal(afterEvent.state.inventory.find((i) => i.instanceId === torchHigh.instanceId)?.durability, 5);
});

test('V0.3.2-B2-T7 无火把时回退消耗已装备 ember_blade，耐久归零后自动卸下并保留在行囊中', () => {
  const { state, world } = newSession('exiled_hunter');
  const ember = { ...createInventoryItem('ember_blade', 1, fixedRoll), durability: 1 };
  let prepared: GameState = {
    ...state,
    inventory: [ember],
  };
  prepared = equipWeapon(prepared, ember.instanceId);
  prepared = grantItemToState(prepared, 'elk_meat', 1, fixedRoll).state;

  const cooked = cookFoodWithMethod(prepared, world, 'cook_elk_meat', 'torch', fixedRoll);
  assert.equal(cooked.error, undefined);
  assert.equal(cooked.state.equippedWeaponInstanceId, null, '火源武器耐久归零后应自动卸下');
  const kept = cooked.state.inventory.find((i) => i.instanceId === ember.instanceId);
  assert.ok(kept, '耐久归零的余烬之刃应保留在背包中以供修复');
  assert.equal(kept.durability, 0);
});

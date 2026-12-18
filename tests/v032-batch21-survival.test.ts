import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCombatState, getEquippedWeapon } from '../src/game/combat.ts';
import { STATUS_CONFIG } from '../src/game/config.ts';
import { ITEMS_CATALOG } from '../src/game/data/items.ts';
import {
  applyHpDelta, applySanityDelta, cookFoodWithMethod, createInventoryItem, equipWeapon,
  performCombatAttack, pickFireSourceInstance, recruitCompanion, repairWeaponWithWhetstone,
  resolveEventChoice, useSupplyItem,
} from '../src/game/engine.ts';
import type { GameState, ItemId } from '../src/game/types.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

const item = (id: ItemId, quantity = 1) => createInventoryItem(id, quantity, fixedRoll);

for (const doctor of [false, true]) {
  for (const prior of [false, true]) {
    test('B2.1 烟草回满与已满，医师=' + doctor + ' 既有烟瘾=' + prior, () => {
      for (const full of [false, true]) {
        const { state, world } = newSession();
        const smoker = doctor ? recruitCompanion(state, 'lin') : state;
        const tobacco = item('tobacco');
        const input = {
          ...smoker, sanity: full ? smoker.maxSanity : 40, inventory: [tobacco],
          statuses: { ...smoker.statuses, nicotineAddiction: prior, nicotineCountdown: prior ? 4 : 0,
            chlorophyllActive: true },
        };
        const res = useSupplyItem(input, world, tobacco.instanceId, fixedRoll);
        assert.equal(res.error, undefined);
        assert.equal(res.state.inventory.length, 0);
        assert.equal(res.state.sanity, smoker.maxSanity);
        assert.deepEqual(res.state.statuses, doctor ? input.statuses : {
          ...input.statuses, nicotineAddiction: true, nicotineCountdown: STATUS_CONFIG.nicotineGraceActions,
        });
        const restored = applySanityDelta({ ...res.state, sanity: smoker.maxSanity - 1 }, 1);
        assert.equal(restored.statuses.nicotineAddiction, false);
        assert.equal(restored.statuses.nicotineCountdown, 0);
      }
    });
  }
}

test('B2.1 连续熟鹿肉不重复触发雄壮，下次实际治疗只兑现一次', () => {
  const { state, world } = newSession();
  const food = item('cooked_elk_meat', 2);
  const input = { ...state, hp: state.maxHp - 1, inventory: [food],
    statuses: { ...state.statuses, majesticPending: true, nicotineAddiction: true, nicotineCountdown: 2 } };
  const first = useSupplyItem(input, world, food.instanceId, fixedRoll);
  const second = useSupplyItem(first.state, first.world, food.instanceId, fixedRoll);
  assert.equal(second.state.inventory.length, 0);
  assert.equal(second.state.maxHp, state.maxHp + STATUS_CONFIG.majesticMaxHpBonus);
  assert.equal(second.state.baseCombat, state.baseCombat + STATUS_CONFIG.majesticBaseCombatBonus);
  assert.equal(second.state.statuses.nicotineAddiction, false);
  assert.equal(second.state.statuses.majesticPending, true);
  const healed = applyHpDelta({ ...second.state, hp: second.state.hp - 2 }, 1);
  assert.equal(healed.statuses.majesticPending, false);
  assert.equal(healed.maxHp, second.state.maxHp + STATUS_CONFIG.majesticMaxHpBonus);
  assert.equal(applyHpDelta(healed, 1).maxHp, healed.maxHp);
});

const sword = (durability: number, enhanceLevel = 0) => ({ ...item('ember_blade'), durability, enhanceLevel });
for (const [name, sources, equipped] of [
  ['火把优先于残刃', [sword(1), item('pine_torch')], 0],
  ['未装备优先于已装备', [sword(1), sword(6, 2)], 0],
  ['低强化优先于低耐久', [sword(1, 2), sword(10)], null],
  ['同强化优先低耐久', [sword(9, 1), sword(2, 1)], null],
  ['跳过零数量火把', [{ ...item('pine_torch'), quantity: 0 }, sword(4)], 1],
] as const) {
  test('B2.1 烹饪和霜封木信箱使用同一火源策略，' + name, () => {
    const { state, world } = newSession();
    const input: GameState = { ...state, inventory: [...sources, item('elk_meat')],
      currentNodeId: 'pine_trail', currentEventId: 'v3_exp_frozen_mailbox',
      equippedWeaponInstanceId: equipped === null ? null : sources[equipped].instanceId };
    const before = structuredClone(input);
    const [protectedItem, selected] = sources;
    assert.equal(pickFireSourceInstance(input.inventory, 1, input.equippedWeaponInstanceId), selected);
    const cooked = cookFoodWithMethod(input, world, 'cook_elk_meat', 'torch', fixedRoll);
    const event = resolveEventChoice(input, world, 'v3_exp_mailbox_melt', fixedRoll);
    for (const res of [cooked, event]) {
      assert.equal(res.error, undefined);
      assert.deepEqual(res.state.inventory.find(i => i.instanceId === protectedItem.instanceId), protectedItem);
      assert.equal(res.state.inventory.find(i => i.instanceId === selected.instanceId)?.durability,
        selected.durability! - 1);
      assert.equal(res.state.equippedWeaponInstanceId, input.equippedWeaponInstanceId);
    }
    for (const lang of ['zh', 'en'] as const) {
      assert.ok(cooked.state.lastOutcome?.narrative[lang].includes(ITEMS_CATALOG[selected.itemId].name[lang]));
    }
    assert.deepEqual(input, before);
  });
}

for (const method of ['攻击', '烹饪', '事件']) {
  test('B2.1 ' + method + '破损后禁止装备，磨刀石修复再装备', () => {
    const { state, world } = newSession();
    const weapon = sword(1);
    const input = { ...state, inventory: [weapon, item('whetstone'), item('elk_meat')],
      equippedWeaponInstanceId: weapon.instanceId, currentNodeId: 'pine_trail', currentEventId: 'v3_exp_frozen_mailbox' };
    const broken = method === '攻击'
      ? performCombatAttack(createCombatState('snow_wolf', input).nextState, world, fixedRoll).state
      : method === '烹饪'
        ? cookFoodWithMethod(input, world, 'cook_elk_meat', 'torch', fixedRoll).state
        : resolveEventChoice(input, world, 'v3_exp_mailbox_melt', fixedRoll).state;
    assert.equal(broken.equippedWeaponInstanceId, null);
    assert.equal(broken.inventory.find(i => i.instanceId === weapon.instanceId)?.durability, 0);
    assert.equal(equipWeapon(broken, weapon.instanceId), broken);
    assert.equal(getEquippedWeapon(broken), null);
    const repaired = repairWeaponWithWhetstone(broken, weapon.instanceId);
    assert.equal(repaired.error, undefined);
    const equipped = equipWeapon(repaired.state, weapon.instanceId);
    assert.equal(getEquippedWeapon(equipped)?.instanceId, weapon.instanceId);
    assert.ok(getEquippedWeapon(equipped)!.durability! > 0);
  });
}

test('B2.1 数量为零的武器不能替换当前装备', () => {
  const { state } = newSession();
  const missing = { ...sword(2), quantity: 0 };
  const input = { ...state, inventory: [...state.inventory, missing] };
  assert.equal(equipWeapon(input, missing.instanceId), input);
});

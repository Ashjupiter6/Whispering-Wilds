import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as combat from '../src/game/combat.ts';
import { COMBAT_CONFIG } from '../src/game/config.ts';
import { ITEMS_CATALOG } from '../src/game/data/items.ts';
import { buildNpcTradeSession, ENEMIES_CATALOG } from '../src/game/data/npcs.ts';
import { SPELLS_CATALOG } from '../src/game/data/spells.ts';
import * as engine from '../src/game/engine.ts';
import type { GameState, ItemId } from '../src/game/types.ts';
import { deathCause, fixedRoll, newSession, type Session } from './v011-fixtures.ts';

const tiers = {
  normal: [
    'snow_wolf', 'wild_boar', 'enemy_npc_wanderer', 'enemy_fungoid_forager',
    'bird_flock', 'skeleton_swordsman', 'monkey', 'darkkin_imp',
  ],
  elite: [
    'hunting_yeti', 'enemy_frost_scout', 'enemy_darkkin_drifter',
    'bloodhound', 'thorn_bush', 'darkkin_blade_fiend', 'pillbug', 'boar_king', 'snow_king',
  ],
  boss: ['boss_giant_elk'],
  unique_npc: ['enemy_npc_erin', 'enemy_npc_lin', 'enemy_npc_kael', 'enemy_npc_marrow',
    'enemy_npc_nyx', 'enemy_npc_mushroom'],
};

function fight(id: string, turn = 1) {
  const { state, world } = newSession();
  const prepared: GameState = {
    ...state, turn, inventory: [], equippedWeaponInstanceId: null, mana: 30, knownSpells: ['frost_needle'],
  };
  const { nextState, combat: encounter } = combat.createCombatState(id, prepared);
  return { state: { ...nextState, combat: { ...encounter, enemyHp: 1 } }, world };
}

function win(id: string, rolls: number[], turn = 1, spell = false, poison = false) {
  const { state, world } = fight(id, turn);
  if (poison) {
    state.combat.enemyPoisonTurns = 1;
    state.combat.enemyHp += spell ? SPELLS_CATALOG.frost_needle.baseDamage!
      : combat.computePhysicalDamagePreview(state).finalDamage;
  }
  // 战后事件也会取随机数，显式序列仅用于开头的战利品判定。
  let cursor = 0;
  const rng = () => rolls[cursor++] ?? fixedRoll();
  const result = spell
    ? engine.performCombatSpell(state, world, 'frost_needle', rng)
    : engine.performCombatAttack(state, world, rng);
  assert.equal(result.state.combat, null, id);
  assert.equal(result.state.gold - state.gold, ENEMIES_CATALOG[id].goldReward);
  assert.equal(result.state.turn, turn + 1);
  const drops = result.state.inventory.map(it => it.itemId);
  for (const it of result.state.inventory) {
    assert.equal(it.quantity, 1);
    for (const lang of ['zh', 'en'] as const) {
      assert.ok(result.state.lastOutcome?.narrative[lang].includes(ITEMS_CATALOG[it.itemId].name[lang]));
    }
  }
  return { ...result, drops };
}

test('B4-T1 火把、破损武器和强化实例采用同一卖价接口，计价最低 1 金币', () => {
  const torch = engine.createInventoryItem('pine_torch', 1, fixedRoll);
  const blade = engine.createInventoryItem('cursed_blade', 1, fixedRoll);
  assert.equal(engine.computeItemSellPrice(torch), 5);
  assert.equal(engine.computeItemSellPrice({ ...torch, durability: 1 }), 1);
  assert.equal(engine.computeItemSellPrice({ ...blade, durability: 0, enhanceLevel: 3 }), 8);
  assert.equal(engine.computeItemSellPrice({ ...blade, enhanceLevel: 3 }), 44);
  assert.equal(engine.computeItemSellPrice({ ...engine.createInventoryItem('rusty_dagger'), durability: 0 }), 1);
});

test('B4-T2 甘蔗从 8/8 到 1/8 的报价与实际进账相符', () => {
  const { state, world } = newSession();
  const cane = engine.createInventoryItem('sugarcane', 1, fixedRoll);
  assert.equal(cane.maxCharges, 8);
  for (const [charges, expected] of [[8, 14], [1, 1]]) {
    const item = { ...cane, charges };
    const trader = { ...state, inventory: [item], trade: buildNpcTradeSession('marrow', state, world) };
    assert.equal(engine.computeItemSellPrice(item), expected);
    assert.equal(engine.sellItemToTradeSession(trader, item.instanceId, world).gold - state.gold, expected);
  }
});

test('B4-T3 跨代死亡的唯一商人不能接受出售，换代后本局击杀记录为空也有效', () => {
  const first = newSession();
  const killed = engine.recordWorldKill(first.state, first.world, { npcId: 'marrow', isUniqueNpc: true });
  const dead = engine.finalizeDeathCheck({ ...killed.state, hp: 0 }, killed.world, deathCause, fixedRoll);
  const { state, world } = newSession('exiled_hunter', dead.world);
  assert.ok(world.slainUniqueNpcIds.includes('marrow'));
  assert.deepEqual(state.slainNpcIdsThisRun, []);
  state.trade = buildNpcTradeSession('marrow', state);
  assert.ok(state.trade.offers.length);
  assert.equal(engine.sellItemToTradeSession(state, state.inventory[0].instanceId, world), state);
});

test('B4-T4 精英池按注入序列均匀选物，回合不再控制结果，0.85 恰好未命中', () => {
  const id = 'enemy_frost_scout';
  // V0.4.0 扩展霜裔斥候池：['whetstone', 'frost_axe', 'frost_core', 'whetstone', 'frost_core', 'frostmarrow_elixir']
  for (const turn of [1, 2, 101]) {
    assert.deepEqual(win(id, [0.1, 0], turn).drops, ['whetstone']);
    assert.deepEqual(win(id, [0.1, 0.99], turn).drops, ['frostmarrow_elixir']);
  }
  assert.deepEqual(win(id, [0.80, 0.16]).drops, ['whetstone']);
  assert.deepEqual(win(id, [0.85 - Number.EPSILON, 0.2]).drops, ['frost_axe']);
  assert.deepEqual(win(id, [0.85]).drops, []);
  assert.deepEqual(win(id, [0.86]).drops, []);
});

test('B4-T5 普通池仅在掷点严格小于 0.70 时命中，单项池同样需要判定', () => {
  const id = 'enemy_fungoid_forager';
  // V0.4.0 扩展菌林采者池：['milk_mushroom', 'antidote', 'life_essence', 'tough_vine']
  assert.deepEqual(win(id, [0.69, 0]).drops, ['milk_mushroom']);
  assert.deepEqual(win(id, [0.70 - Number.EPSILON, 0.99]).drops, ['tough_vine']);
  assert.deepEqual(win(id, [0.70]).drops, []);
  assert.deepEqual(win(id, [0.71]).drops, []);
  // V0.4.0 扩展雪狼池：['raw_meat', 'bone_material']
  assert.deepEqual(win('snow_wolf', [0, 0]).drops, ['raw_meat']);
  assert.deepEqual(win('snow_wolf', [0, 1]).drops, ['bone_material']);
  assert.deepEqual(win('snow_wolf', [0.70]).drops, []);
});

test('B4-T6 巨鹿、马罗与林的必掉和随机池同时生效，极高掷点也只发各一件', () => {
  for (const [id, npcId, guaranteedList, first, last] of [
    ['boss_giant_elk', 'giant_elk', ['elk_meat', 'giant_elk_antler'], 'ward_charm', 'enhance_stone'],
    ['enemy_npc_marrow', 'marrow', ['enhance_stone'], 'whetstone', 'reinforced_coating'],
    ['enemy_npc_lin', 'lin', ['antidote'], 'field_bandage', 'purifying_draught'],
  ] as const) {
    for (const roll of [0, 0.999, 1]) {
      const result = win(id, [roll]);
      assert.deepEqual(result.drops, [...guaranteedList, roll === 0 ? first : last]);
      assert.deepEqual(result.world.slainUniqueNpcIds, [npcId]);
    }
  }
});

test('B4-T7 全部 24 种敌人显式分级，缺省分级仍识别首领与唯一 NPC', () => {
  const ids = Object.values(tiers).flat();
  assert.equal(ids.length, 24);
  assert.deepEqual(Object.keys(ENEMIES_CATALOG).sort(), ids.sort());
  for (const [tier, members] of Object.entries(tiers)) {
    for (const id of members) {
      const enemy = ENEMIES_CATALOG[id];
      assert.equal(enemy.tier, tier, id);
      assert.equal(combat.resolveEnemyTier(enemy), tier, id);
      if (enemy.isUniqueNpc) assert.ok(tier === 'boss' || tier === 'unique_npc', id);
    }
  }
  const original = { ...ENEMIES_CATALOG.hunting_yeti, tier: undefined };
  assert.equal(combat.resolveEnemyTier(original), 'normal');
  assert.equal(combat.resolveEnemyTier({ ...original, isUniqueNpc: true }), 'unique_npc');
  assert.equal(combat.resolveEnemyTier({ ...original, id: 'boss_test', isUniqueNpc: true }), 'boss');
  assert.equal(COMBAT_CONFIG.normalEnemyLootDropChance, 0.70);
  assert.equal(COMBAT_CONFIG.eliteEnemyLootDropChance, 0.85);
});

test('B4 精英雪人的必掉雪人肉不受额外强化石命中或落空影响', () => {
  assert.deepEqual(win('hunting_yeti', [0.84, 0]).drops, ['yeti_meat', 'enhance_stone']);
  assert.deepEqual(win('hunting_yeti', [0.84, 0.99]).drops, ['yeti_meat', 'bone_material']);
  assert.deepEqual(win('hunting_yeti', [0.85]).drops, ['yeti_meat']);
  assert.deepEqual(win('hunting_yeti', [1]).drops, ['yeti_meat']);
});

test('B4 普攻、法术直接致死以及两种行动后的毒伤致死均透传同一 RNG', () => {
  for (const spell of [false, true]) for (const poison of [false, true]) {
    const id = 'enemy_darkkin_drifter';
    assert.deepEqual(win(id, [0.84, 0], 1, spell, poison).drops, ['tome_abyssal_gaze']);
    assert.deepEqual(win(id, [0.84, 1], 1, spell, poison).drops, ['moon_dew']);
    assert.deepEqual(win(id, [0.85], 1, spell, poison).drops, []);
  }
});

test('B4 必掉本身不抽随机数，空池不抽取，未命中不选物，100% 池只抽一次', () => {
  const callbacks: combat.CombatTurnCallbacks = {
    applyStaminaSpend: (state, cost) => ({ ...state, stamina: state.stamina - cost }),
    applySanityChange: state => state,
    recordWorldKill: engine.recordWorldKill,
    grantItem: (state, id) => engine.grantItemToState(state, id, 1, fixedRoll).state,
  };
  function check(id: string, rolls: number[], expected: ItemId[]) {
    const { state, world } = fight(id);
    let index = 0;
    const result = combat.executeCombatPhysicalAttack(state, world, callbacks, () => {
      assert.ok(index < rolls.length, id + ' 多抽了随机数');
      return rolls[index++];
    });
    assert.equal(index, rolls.length, id);
    assert.deepEqual(result.state.inventory.map(it => it.itemId), expected, id);
  }
  check('wild_boar', [0.75], ['boar_meat']);
  check('wild_boar', [0.2, 0], ['boar_meat', 'boar_hide']);
  check('enemy_npc_wanderer', [], ['field_bandage']);
  check('enemy_npc_erin', [], ['cracked_compass']);
  check('enemy_npc_kael', [], ['hunter_spear']);
  check('enemy_npc_nyx', [], ['tome_abyssal_gaze']);
  check('enemy_npc_mushroom', [], ['milk_mushroom']);
  check('hunting_yeti', [0.85], ['yeti_meat']);
  check('hunting_yeti', [0.84, 0], ['yeti_meat', 'enhance_stone']);
  check('boss_giant_elk', [0.99], ['elk_meat', 'giant_elk_antler', 'enhance_stone']);
  check('enemy_npc_marrow', [0], ['enhance_stone', 'whetstone']);
  check('enemy_frost_scout', [0.85], []);
  check('enemy_frost_scout', [0.84, 0.2], ['frost_axe']);
});

test('B4 同一旅人连续落空不会触发额外奖励，下一次仍按注入掷点判断', () => {
  const initial = newSession();
  let current: Session = {
    state: { ...initial.state, inventory: [], equippedWeaponInstanceId: null },
    world: initial.world,
  };
  for (const roll of [0.99, 0.95, 0.90, 0.80, 0.71, 0.70, 0.69]) {
    const { nextState, combat: encounter } = combat.createCombatState('snow_wolf', current.state);
    const result = engine.performCombatAttack(
      { ...nextState, combat: { ...encounter, enemyHp: 1 } }, current.world, () => roll
    );
    assert.equal(result.state.combat, null);
    assert.equal(result.state.gold, current.state.gold + ENEMIES_CATALOG.snow_wolf.goldReward);
    assert.deepEqual(result.state.inventory.map(it => it.itemId), roll === 0.69 ? ['bone_material'] : []);
    current = result;
  }
});

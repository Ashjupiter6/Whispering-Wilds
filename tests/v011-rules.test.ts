import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCombatState, getEquippedWeapon } from '../src/game/combat.ts';
import { COMBAT_CONFIG } from '../src/game/config.ts';
import {
  attemptCombatRetreat,
  finalizeDeathCheck,
  grantItemToState,
  investigateCurrentNode,
  performCombatAttack,
  resolveEventChoice,
  useFlowerItem,
  useSupplyItem,
} from '../src/game/engine.ts';
import type { GameState } from '../src/game/types.ts';
import { countItem, deathCause, fixedRoll, move, newSession, verify } from './v011-fixtures.ts';

test('H-02a 中毒使生命归零时必须立即永久死亡，不能先结算愈合', (context) => {
  const { state, world } = newSession();
  state.hp = 1;
  state.statuses.poisoned = true;
  state.modifiers = [{ id: 'mending', kind: 'blessing', remainingActions: 1 }];
  const result = investigateCurrentNode(state, world, fixedRoll);
  assert.equal(result.error, undefined);
  verify(context, {
    initial: '第 1 代猎手仅剩 1 生命，同时中毒且有 1 次愈合祝福',
    action: '调查营地，触发中毒和同一行动内的治疗',
    expected: { hp: 0, phase: 'GAME_OVER', ending: 'DEATH_NORMAL', generation: 2, corpses: 1, runs: 1 },
    actual: {
      hp: result.state.hp, phase: result.state.phase, ending: result.state.ending,
      generation: result.world.generation, corpses: result.world.corpses.length, runs: result.world.pastRuns.length,
    },
  });
});

test('H-02b 事件直接扣至零血后不能发放后续奖励或恢复生命', (context) => {
  const { state, world } = newSession();
  state.currentEventId = 'event_hallucination_echo';
  state.sanity = 15;
  state.hp = 6;
  state.modifiers = [{ id: 'mending', kind: 'blessing', remainingActions: 1 }];
  const result = resolveEventChoice(state, world, 'harvest_own_flesh', fixedRoll);
  assert.equal(result.error, undefined);
  verify(context, {
    initial: '幻象事件中剩余 6 生命，愈合祝福有效，未持有自己的肉',
    action: '执行扣除 6 生命的采肉选项',
    expected: { hp: 0, ending: 'DEATH_NORMAL', reward: 0, corpses: 1 },
    actual: {
      hp: result.state.hp, ending: result.state.ending,
      reward: countItem(result.state, 'own_flesh'), corpses: result.world.corpses.length,
    },
  });
});

test('H-02c 死亡后使用绷带不能回血、消耗物品或重复结算死亡', (context) => {
  const { state, world } = newSession('field_physician');
  const dead = finalizeDeathCheck({ ...state, hp: 0 }, world, deathCause, fixedRoll);
  assert.equal(dead.state.phase, 'GAME_OVER');
  assert.equal(dead.state.hp, 0);
  assert.equal(countItem(dead.state, 'field_bandage'), 2);
  const bandage = dead.state.inventory.find((item) => item.itemId === 'field_bandage');
  assert.ok(bandage);
  const treated = useSupplyItem(dead.state, dead.world, bandage.instanceId, fixedRoll);
  const hpAfterTreatment = treated.state.hp;
  const checked = finalizeDeathCheck(treated.state, treated.world, deathCause, fixedRoll);
  verify(context, {
    initial: '行医已正常死亡，背包有 2 份绷带，世界已进入第 2 代',
    action: '尝试使用绷带，再次执行死亡检查',
    expected: { hpAfterTreatment: 0, hp: 0, phase: 'GAME_OVER', bandages: 2, generation: 2, corpses: 1, runs: 1 },
    actual: {
      hpAfterTreatment, hp: checked.state.hp, phase: checked.state.phase, bandages: countItem(checked.state, 'field_bandage'),
      generation: checked.world.generation, corpses: checked.world.corpses.length, runs: checked.world.pastRuns.length,
    },
  });
});

function combatSnapshot(state: GameState) {
  return {
    turn: state.turn, round: state.combat?.round, enemyHp: state.combat?.enemyHp,
    hp: state.hp, stamina: state.stamina, satiety: state.satiety,
    durability: getEquippedWeapon(state)?.durability,
  };
}

const attackCost = COMBAT_CONFIG.attackStaminaCost;
for (const stamina of [0, attackCost - 1]) {
  test(`H-04${stamina === 0 ? 'a' : 'b'} 普通攻击不能透支体力（${stamina}/${attackCost}）`, (context) => {
    const { state, world } = newSession();
    const combat = createCombatState('wild_boar', { ...state, stamina }).nextState;
    assert.equal(getEquippedWeapon(combat)?.itemId, 'hunter_spear');
    const before = combatSnapshot(combat);
    const result = performCombatAttack(combat, world, fixedRoll);
    verify(context, {
      initial: `猎手持普通猎矛对战野猪，体力 ${stamina}，无免费攻击效果`,
      action: '尝试一次普通攻击，检查敌我资源与战斗时间',
      expected: before,
      actual: combatSnapshot(result.state),
    });
  });
}

test('H-04c 体力恰好达到普通攻击成本时应允许攻击', (context) => {
  const { state, world } = newSession();
  const combat = createCombatState('wild_boar', { ...state, stamina: attackCost }).nextState;
  const before = combatSnapshot(combat);
  const result = performCombatAttack(combat, world, fixedRoll);
  verify(context, {
    initial: `猎手持普通猎矛对战野猪，体力恰为 ${attackCost}`,
    action: '正常攻击一次',
    expected: { stamina: 0, turn: before.turn + 1, hit: true, durability: before.durability! - 1 },
    actual: {
      stamina: result.state.stamina, turn: result.state.turn,
      hit: result.state.combat!.enemyHp < before.enemyHp!,
      durability: getEquippedWeapon(result.state)?.durability,
    },
  });
});

test('H-05 撤退进入唯一界碑事件只能解读领奖一次', (context) => {
  const bog = move(move(newSession(), 'pine_trail'), 'fungal_bog');
  const supplied = grantItemToState(bog.state, 'rose', 1, fixedRoll).state;
  const rose = useFlowerItem(supplied, bog.world, 'rose', fixedRoll);
  const encounter = move(rose, 'whisper_rift');
  assert.equal(encounter.state.currentEventId, 'npc_marrow_encounter');
  const fight = resolveEventChoice(encounter.state, encounter.world, 'extort_marrow', fixedRoll);
  assert.ok(fight.state.combat);
  const retreat = attemptCombatRetreat(fight.state, fight.world, fixedRoll);
  assert.equal(retreat.state.currentEventId, 'main_rift_monolith');
  const first = resolveEventChoice(retreat.state, retreat.world, 'decipher_high_sanity', fixedRoll);
  assert.equal(countItem(first.state, 'cracked_compass'), 1);
  assert.equal(countItem(first.state, 'enhance_stone'), 0);
  const second = resolveEventChoice(first.state, first.world, 'decipher_high_sanity', fixedRoll);
  verify(context, {
    initial: '高理智猎手使用玫瑰后抵达低语断崖，遭遇马罗',
    action: '开战后撤退，解读界碑，再尝试相同选项',
    expected: { repeatedEvent: false, compasses: 1, stones: 0, extraTurns: 0 },
    actual: {
      repeatedEvent: first.state.currentEventId === 'main_rift_monolith',
      compasses: countItem(second.state, 'cracked_compass'),
      stones: countItem(second.state, 'enhance_stone'),
      extraTurns: second.state.turn - first.state.turn,
    },
  });
});

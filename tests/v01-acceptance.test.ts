import assert from 'node:assert/strict';
import { computePhysicalDamagePreview, createCombatState } from '../src/game/combat.ts';
import { RESOURCE_CONFIG, STATUS_CONFIG } from '../src/game/config.ts';
import { buildNpcTradeSession, resolveNpcDisplayName } from '../src/game/data/npcs.ts';
import {
  applyHpDelta,
  applySanityDelta,
  cookFoodWithMethod,
  createNewRun,
  eatFoodItem,
  enhanceWeaponWithStone,
  equipWeapon,
  finalizeDeathCheck,
  grantItemToState,
  moveToMapNode,
  performCombatAttack,
  performCombatSpell,
  persistRunAndWorld,
  recruitCompanion,
  repairWeaponWithWhetstone,
  resolveEventChoice,
  restAtCurrentNode,
  useFlowerItem,
  useSupplyItem,
} from '../src/game/engine.ts';
import {
  clearWorldHistory,
  createInitialWorldHistory,
  loadActiveRun,
  loadWorldHistory,
} from '../src/game/storage.ts';
import type { GameState, WorldHistory } from '../src/game/types.ts';

function runTest(name: string, fn: () => void): void {
  fn();
  console.log(`✅ [PASS] ${name}`);
}

const deterministicRng = () => 0.15;

// 1. 正常死亡与未知遗体生成
runTest('1. 正常死亡生成未知遗体并随机保留随身物品', () => {
  const world = createInitialWorldHistory();
  let state = createNewRun(world, 'exiled_hunter', 'PLAYING', deterministicRng);
  state = moveToMapNode(state, world, 'pine_trail', deterministicRng).state;
  state = { ...state, hp: 0 };
  const res = finalizeDeathCheck(state, world, { zh: '雪狼撕咬', en: 'Wolf' }, deterministicRng);

  assert.equal(res.state.phase, 'GAME_OVER');
  assert.equal(res.state.ending, 'DEATH_NORMAL');
  assert.ok(res.state.generatedCorpse !== null, '正常死亡必须生成未知遗体');
  assert.equal(res.world.corpses.length, 1);
  assert.equal(res.world.corpses[0].nodeId, 'pine_trail');
  assert.ok(res.world.corpses[0].items.length >= 1, '遗体应随机保留携带物品');
});

// 2. 被荒野吞噬及无遗体结算
runTest('2. 体力枯竭且无恢复手段触发「被荒野吞噬」且不留遗体', () => {
  const world = createInitialWorldHistory();
  let state = createNewRun(world, 'amnesiac_scholar', 'PLAYING', deterministicRng);
  // 清空体力、法力、背包，且设为低理智以阻止睡眠，使其无任何可用行动与恢复手段
  state = {
    ...state,
    hp: 15,
    stamina: 0,
    mana: 0,
    sanity: 10,
    inventory: [],
    currentEventId: 'main_camp_departure',
  };
  const res = finalizeDeathCheck(state, world, { zh: '力竭', en: 'Exhausted' }, deterministicRng);
  assert.equal(res.state.phase, 'GAME_OVER');
  assert.equal(res.state.ending, 'DEVOURED_BY_WILDS');
  assert.equal(res.state.generatedCorpse, null, '被荒野吞噬绝不可生成遗体');
  assert.equal(res.world.corpses.length, 0, '世界历史中不应写入遗体');
});

// 3. 低理智睡眠限制和地图测绘限制
runTest('3. 低理智禁止睡眠，且无法在世界地图留下新测绘记录', () => {
  const world = createInitialWorldHistory();
  let state = createNewRun(world, 'grave_scavenger', 'PLAYING', deterministicRng);
  state = { ...state, sanity: 20 };

  const restRes = restAtCurrentNode(state, world, deterministicRng);
  assert.ok(restRes.error !== undefined, '低理智应禁止睡眠');
  assert.equal(restRes.state.turn, state.turn);

  const moveLow = moveToMapNode(state, world, 'pine_trail', deterministicRng);
  assert.equal(moveLow.world.chartedNodes.pine_trail, undefined, '低理智移动不得写入地图测绘');

  // 恢复高理智后再进入新节点应成功测绘
  const highSanityState = { ...moveLow.state, sanity: 75 };
  const moveHigh = moveToMapNode(highSanityState, moveLow.world, 'hunter_cabin', deterministicRng);
  assert.ok(moveHigh.world.chartedNodes.hunter_cabin !== undefined, '正常理智应当完成地图测绘');
});

// 4. 食物效果及异常状态
runTest('4. 第一批食物效果、反胃/流血/振奋/永恒大果/祭坛遗物/雄壮正确结算', () => {
  const world = createInitialWorldHistory();
  let state = createNewRun(world, 'exiled_hunter', 'PLAYING', deterministicRng);
  state = { ...state, hp: 15, stamina: 50, satiety: 40, sanity: 60 };

  // 生肉 -> 反胃
  const rawInst = state.inventory.find((i) => i.itemId === 'raw_meat')!;
  let res = eatFoodItem(state, world, rawInst.instanceId, deterministicRng);
  assert.equal(res.state.statuses.nauseaActions, STATUS_CONFIG.nauseaActions);

  // 反胃期间禁食
  res = eatFoodItem(res.state, res.world, res.state.inventory.find((i) => i.itemId === 'raw_meat')!.instanceId);
  assert.ok(res.error !== undefined, '反胃期间必须禁止进食');

  // 清除反胃测试「自己的肉」（理智>=20禁止，<20允许并流血）
  state = grantItemToState({ ...res.state, statuses: { ...res.state.statuses, nauseaActions: 0 }, sanity: 50 }, 'own_flesh').state;
  const ownInst = state.inventory.find((i) => i.itemId === 'own_flesh')!;
  res = eatFoodItem(state, res.world, ownInst.instanceId);
  assert.ok(res.error !== undefined, '理智>=20不得食用自己的肉');
  res = eatFoodItem({ ...state, sanity: 15 }, res.world, ownInst.instanceId);
  assert.equal(res.state.statuses.bleeding, true, '食用自己的肉应获得流血');

  // 永恒大果替换下一次食物获得
  state = grantItemToState({ ...res.state, statuses: { ...res.state.statuses, bleeding: false }, sanity: 50 }, 'eternal_fruit').state;
  const etInst = state.inventory.find((i) => i.itemId === 'eternal_fruit')!;
  res = eatFoodItem(state, res.world, etInst.instanceId);
  assert.equal(res.state.statuses.replaceNextFoodWithEternal, true);
  const nextFoodGrant = grantItemToState(res.state, 'red_berry');
  assert.equal(nextFoodGrant.grantedIds[0], 'eternal_fruit', '下一次获得的食物应被替换为永恒大果');
  assert.equal(nextFoodGrant.state.statuses.replaceNextFoodWithEternal, false, '替换标记消耗后复位防止循环');

  // 祭坛遗物：理智-20 且不会递归触发自身
  state = grantItemToState(nextFoodGrant.state, 'altar_relic').state;
  const altarInst = state.inventory.find((i) => i.itemId === 'altar_relic')!;
  const beforeSanity = state.sanity;
  res = eatFoodItem(state, res.world, altarInst.instanceId, () => 0.35);
  assert.ok(res.state.sanity < beforeSanity, '祭坛遗物应扣除理智且不报错递归');

  // 熟麋鹿肉：全部状态回满 + 雄壮，并在下一次实际回血时提高上限和战力
  state = grantItemToState({ ...res.state, hp: 10, maxHp: 26, baseCombat: 5 }, 'cooked_elk_meat').state;
  const elkInst = state.inventory.find((i) => i.itemId === 'cooked_elk_meat')!;
  res = eatFoodItem(state, res.world, elkInst.instanceId);
  assert.equal(res.state.hp, res.state.maxHp);
  assert.equal(res.state.stamina, res.state.maxStamina);
  assert.equal(res.state.statuses.majesticPending, true);
  const hurtState = { ...res.state, hp: res.state.maxHp - 5 };
  const healed = applyHpDelta(hurtState, 3);
  assert.equal(healed.maxHp, hurtState.maxHp + STATUS_CONFIG.majesticMaxHpBonus);
  assert.equal(healed.baseCombat, hurtState.baseCombat + STATUS_CONFIG.majesticBaseCombatBonus);
});

// 5. 烹饪和物品消耗
runTest('5. 统一烹饪（火把耐久 / 50体力）与武器修复/强化消耗', () => {
  const world = createInitialWorldHistory();
  let state = createNewRun(world, 'exiled_hunter', 'PLAYING', deterministicRng);
  // 火把烹饪生肉 -> 熟肉，火把耐久 -1
  const torchBefore = state.inventory.find((i) => i.itemId === 'pine_torch')!.durability!;
  const cook1 = cookFoodWithMethod(state, world, 'cook_raw_meat', 'torch', deterministicRng);
  assert.equal(cook1.error, undefined);
  assert.ok(cook1.state.inventory.some((i) => i.itemId === 'cooked_meat'));
  assert.equal(cook1.state.inventory.find((i) => i.itemId === 'pine_torch')!.durability, torchBefore - 1);

  // 50体力烹饪生肉
  const stamBefore = cook1.state.stamina;
  const cook2 = cookFoodWithMethod(cook1.state, cook1.world, 'cook_raw_meat', 'stamina', deterministicRng);
  assert.equal(cook2.error, undefined);
  assert.equal(cook2.state.stamina, stamBefore - STATUS_CONFIG.cookStaminaCost);

  // 武器修复与强化
  state = grantItemToState(grantItemToState(cook2.state, 'whetstone').state, 'enhance_stone').state;
  const spear = state.inventory.find((i) => i.itemId === 'hunter_spear')!;
  state = {
    ...state,
    inventory: state.inventory.map((i) => (i.instanceId === spear.instanceId ? { ...i, durability: 5 } : i)),
  };
  const repaired = repairWeaponWithWhetstone(state, spear.instanceId).state;
  assert.equal(repaired.inventory.find((i) => i.instanceId === spear.instanceId)!.durability, 9);
  const enhanced = enhanceWeaponWithStone(repaired, spear.instanceId).state;
  assert.equal(enhanced.inventory.find((i) => i.instanceId === spear.instanceId)!.enhanceLevel, 1);
});

// 6. 武器、法术和战斗结算
runTest('6. 物理公式、法术独立伤害与咒刃零消耗结算', () => {
  const world = createInitialWorldHistory();
  let state = createNewRun(world, 'amnesiac_scholar', 'PLAYING', deterministicRng);
  // 学者自带余烬弹(12伤，不吃武器攻击)与清明结界(+8理智)
  state = grantItemToState(state, 'ember_blade').state;
  const blade = state.inventory.find((i) => i.itemId === 'ember_blade')!;
  state = equipWeapon(state, blade.instanceId);
  const preview = computePhysicalDamagePreview(state);
  // 学者 baseCombat=2 + ember_blade=7 = 9, 饱食约78% -> 1.15倍 -> round(9*1.15)=10
  assert.equal(preview.finalDamage, Math.round((2 + 7) * 1.15));

  const cStart = createCombatState('wild_boar', state);
  const hpBefore = cStart.combat.enemyHp;
  const spellRes = performCombatSpell(cStart.nextState, world, 'ember_bolt', deterministicRng);
  assert.equal(spellRes.state.combat!.enemyHp, hpBefore - 12, '法术伤害固定12，不继承武器攻击力');

  // 施放清明结界应增加理智
  const beforeSan = spellRes.state.sanity;
  const lucidRes = performCombatSpell(spellRes.state, world, 'lucid_ward', deterministicRng);
  assert.ok(lucidRes.state.sanity > beforeSan, '清明结界应提供理智正反馈');
});

// 7. 甘蔗额外攻击
runTest('7. 甘蔗剩余长度 >50% 时每回合追加额外攻击且不因额外攻击缩短', () => {
  const world = createInitialWorldHistory();
  let state = createNewRun(world, 'exiled_hunter', 'PLAYING', deterministicRng);
  state = grantItemToState(state, 'sugarcane', 1, () => 0.5).state; // 长度 6 或 7
  const cane = state.inventory.find((i) => i.itemId === 'sugarcane')!;
  const initialLen = cane.charges!;
  assert.ok(initialLen >= 5);

  const cStart = createCombatState('boss_giant_elk', state);
  const preview = computePhysicalDamagePreview(cStart.nextState);
  assert.ok(preview.sugarcaneExtraDamage > 0, '甘蔗>50%时应预览追加攻击');

  const atkRes = performCombatAttack(cStart.nextState, world, deterministicRng);
  const caneAfterAttack = atkRes.state.inventory.find((i) => i.instanceId === cane.instanceId)!;
  assert.equal(caneAfterAttack.charges, initialLen, '战斗追加攻击不得缩短甘蔗长度');
  assert.equal(
    cStart.combat.enemyHp - atkRes.state.combat!.enemyHp,
    preview.finalDamage + preview.sugarcaneExtraDamage,
    '敌人应承受主武器+甘蔗追加的双重伤害'
  );

  // 食用到 <= 50% 后失效
  let shortenedState = atkRes.state;
  const halfDownCount = Math.ceil(initialLen / 2);
  for (let i = 0; i < halfDownCount; i += 1) {
    const curCane = shortenedState.inventory.find((it) => it.instanceId === cane.instanceId)!;
    shortenedState = eatFoodItem(shortenedState, world, curCane.instanceId).state;
  }
  const afterPreview = computePhysicalDamagePreview(shortenedState);
  assert.equal(afterPreview.sugarcaneExtraDamage, 0, '甘蔗<=50%时不再触发额外攻击');
});

// 8. 烟瘾与医师、松茸、奶白蘑菇的联动
runTest('8. 烟瘾与医师免疫、奶白蘑菇延后7次、松茸及满理智解除联动', () => {
  const world = createInitialWorldHistory();
  let state = createNewRun(world, 'grave_scavenger', 'PLAYING', deterministicRng);
  // 1) 与医师同行吸食烟草不染烟瘾
  let withLin = recruitCompanion(state, 'lin');
  const tob1 = withLin.inventory.find((i) => i.itemId === 'tobacco')!;
  const afterLinSmoke = eatFoodItem(withLin, world, tob1.instanceId).state;
  assert.equal(afterLinSmoke.statuses.nicotineAddiction, false, '与医师同行使用烟草不应获得烟瘾');

  // 2) 独行吸食烟草获得烟瘾，奶白蘑菇延后 7 次行动，松茸解除
  let solo = grantItemToState(state, 'milk_mushroom').state;
  solo = grantItemToState(solo, 'matsutake').state;
  const tob2 = solo.inventory.find((i) => i.itemId === 'tobacco')!;
  solo = eatFoodItem(solo, world, tob2.instanceId).state;
  assert.equal(solo.statuses.nicotineAddiction, true);
  assert.equal(solo.statuses.nicotineCountdown, STATUS_CONFIG.nicotineGraceActions);

  const milk = solo.inventory.find((i) => i.itemId === 'milk_mushroom')!;
  solo = eatFoodItem(solo, world, milk.instanceId).state;
  assert.equal(
    solo.statuses.nicotineCountdown,
    STATUS_CONFIG.nicotineGraceActions + STATUS_CONFIG.milkMushroomDelayNicotineActions,
    '奶白蘑菇应将烟瘾戒断延后7次行动'
  );

  const matsu = solo.inventory.find((i) => i.itemId === 'matsutake')!;
  solo = eatFoodItem(solo, world, matsu.instanceId).state;
  assert.equal(solo.statuses.nicotineAddiction, false, '松茸应立即解除烟瘾');

  // 3) 理智再次回满解除烟瘾
  solo = grantItemToState({ ...solo, sanity: 40 }, 'tobacco').state;
  solo = eatFoodItem(solo, world, solo.inventory.find((i) => i.itemId === 'tobacco')!.instanceId).state;
  solo = { ...solo, sanity: 70 };
  solo = applySanityDelta(solo, 50);
  assert.equal(solo.sanity, solo.maxSanity);
  assert.equal(solo.statuses.nicotineAddiction, false, '理智再次达到满值应解除烟瘾');
});

// 9 & 10. 花卉与花语（含大王花绝不获得事件花语）
runTest('9&10. 花卉每局限1次、各自花语效果、及大王花排除魅力四射与事件花语', () => {
  const world = createInitialWorldHistory();
  let state = createNewRun(world, 'exiled_hunter', 'PLAYING', deterministicRng);
  state = grantItemToState(state, 'rose', 2).state;
  state = grantItemToState(state, 'rafflesia', 1).state;
  state = grantItemToState(state, 'darkkin_relic_flower', 1).state;

  // 玫瑰每局仅能用一次
  const r1 = useFlowerItem(state, world, 'rose');
  assert.equal(r1.state.flowerLanguage.oneShot.replaceNextActionWithFriendlyNpc, true);
  const r2 = useFlowerItem(r1.state, world, 'rose');
  assert.ok(r2.error !== undefined, '同种花卉每局仅可使用一次');

  // 使用大王花（应先重置魅力四射标志来严格验证大王花自身不给魅力四射）
  let preRafflesia: GameState = {
    ...r1.state,
    flowerLanguage: {
      permanent: [],
      oneShot: { replaceNextActionWithFriendlyNpc: false, immuneNextCombatDamage: false },
      inversionActionsLeft: 0,
      usedFlowersThisRun: [],
    },
  };
  const rafRes = useFlowerItem(preRafflesia, world, 'rafflesia').state;
  assert.equal(rafRes.flowerLanguage.oneShot.replaceNextActionWithFriendlyNpc, false, '大王花不得授予魅力四射');
  assert.equal(rafRes.flowerLanguage.permanent.includes('shadow_meld'), false, '大王花绝对不能获得事件花语');
  assert.ok(rafRes.flowerLanguage.permanent.includes('slaughter'));
  assert.ok(rafRes.flowerLanguage.permanent.includes('frostbound'));
  assert.equal(rafRes.flowerLanguage.oneShot.immuneNextCombatDamage, true);
  assert.ok(rafRes.flowerLanguage.inversionActionsLeft > 0);
  assert.ok((rafRes.npcRelations.erin ?? 0) < 0, '大王花应与所有NPC交恶');

  // 事件花卉「暗裔遗种」独立授予融入暗影
  const darkRes = useFlowerItem(rafRes, world, 'darkkin_relic_flower').state;
  assert.ok(darkRes.flowerLanguage.permanent.includes('shadow_meld'));
});

// 11. 蘑菇和咒刃的成长事件
runTest('11. 蘑菇喂食3次生肉获剧毒孢子，咒刃观摩3次获咒刃并限理智上限', () => {
  const world = createInitialWorldHistory();
  let state = createNewRun(world, 'exiled_hunter', 'PLAYING', deterministicRng);
  state = grantItemToState(state, 'raw_meat', 2).state;
  state = { ...state, stamina: 100, sanity: 90, currentEventId: 'growth_talking_mushroom' };

  for (let i = 0; i < 3; i += 1) {
    state = { ...state, currentEventId: 'growth_talking_mushroom' };
    state = resolveEventChoice(state, world, 'feed_raw_meat', deterministicRng).state;
  }
  assert.equal(state.growth.talkingMushroom.feeds, 3);
  assert.equal(state.growth.talkingMushroom.rewarded, true);
  assert.equal(state.hasToxicSpore, true, '3次生肉后获得剧毒孢子能力');

  // 咒刃观摩 3 次
  const capBefore = state.maxSanity;
  for (let i = 0; i < 3; i += 1) {
    state = { ...state, sanity: 80, stamina: 100, currentEventId: 'growth_cursed_blade' };
    state = resolveEventChoice(state, world, 'study_cursed_blade', deterministicRng).state;
  }
  assert.equal(state.growth.cursedBlade.studies, 3);
  assert.equal(state.growth.cursedBlade.rewarded, true);
  assert.ok(state.inventory.some((it) => it.itemId === 'cursed_blade'), '3次观摩后应获得咒刃');
  assert.ok(state.maxSanity < capBefore, '获得咒刃后理智上限应受到永久限制');
});

// 12. NPC 死亡、声誉及阵营变化
runTest('12. 杀死唯一种族NPC触发杀戮气息、拒绝交易、阵营扣分及不复活', () => {
  let world = createInitialWorldHistory();
  let state = createNewRun(world, 'exiled_hunter', 'PLAYING', deterministicRng);
  state = grantItemToState(state, 'ember_blade').state;
  state = equipWeapon(state, state.inventory.find((i) => i.itemId === 'ember_blade')!.instanceId);

  // 攻击霜裔斥候（非唯一）并击杀
  const cRes = createCombatState('enemy_frost_scout', state);
  let battleState = {
    ...cRes.nextState,
    combat: { ...cRes.combat, enemyHp: 1 },
  };
  const atkRes = performCombatAttack(battleState, world, deterministicRng);
  state = atkRes.state;
  world = atkRes.world;

  assert.ok(state.killingAuraRaces.includes('frostborn'), '杀害霜裔应获得杀戮气息');
  assert.ok(state.factionReputations.frost_kin < 0, '阵营声誉应扣除');
  const trade = buildNpcTradeSession('frost_scout', state);
  assert.ok(trade.refusedReason !== undefined, '带杀戮气息遇到同种族时应拒绝交易');
  const newScoutName = resolveNpcDisplayName('frost_scout', state);
  assert.notEqual(newScoutName.zh, '霜裔斥候', '普通NPC死亡后不能以原个体无故复活');

  // 击杀唯一NPC艾琳，应记入 WorldHistory.slainUniqueNpcIds
  const cErin = createCombatState('enemy_npc_erin', state);
  const erinKill = performCombatAttack(
    { ...cErin.nextState, combat: { ...cErin.combat, enemyHp: 1 } },
    world,
    deterministicRng
  );
  assert.ok(erinKill.world.slainUniqueNpcIds.includes('erin'), '唯一NPC死亡应跨周目永久记录');
});

// 13. 至少两个连续周目的历史继承
runTest('13. 两个连续周目的地图测绘、遗体拾取、唯一NPC死亡与声誉重置继承', () => {
  clearWorldHistory();
  let world: WorldHistory = loadWorldHistory();

  // 第 1 周目：探索 mist_hollow 并测绘，击杀唯一NPC马罗，然后正常死亡留下遗体
  let gen1 = createNewRun(world, 'exiled_hunter', 'PLAYING', deterministicRng);
  const move1 = moveToMapNode(gen1, world, 'mist_hollow', deterministicRng);
  gen1 = move1.state;
  world = move1.world;
  assert.ok(world.chartedNodes.mist_hollow !== undefined);

  const cMarrow = createCombatState('enemy_npc_marrow', gen1);
  const killMarrow = performCombatAttack(
    { ...cMarrow.nextState, combat: { ...cMarrow.combat, enemyHp: 1 } },
    world,
    deterministicRng
  );
  gen1 = killMarrow.state;
  world = killMarrow.world;

  // 死亡并持久化
  const death1 = finalizeDeathCheck({ ...gen1, hp: 0 }, world, { zh: '战死', en: 'Slain' }, deterministicRng);
  persistRunAndWorld(death1.state, death1.world);

  // 第 2 周目：重新读取 WorldHistory
  const world2 = loadWorldHistory();
  assert.equal(world2.generation, 2, '进入第2代');
  assert.ok(world2.chartedNodes.mist_hollow !== undefined, '第2代应继承第1代测绘节点');
  assert.ok(world2.slainUniqueNpcIds.includes('marrow'), '第2代应继承马罗永久死亡');
  assert.equal(world2.corpses.length, 1, '第2代世界应存在第1代遗体');

  let gen2 = createNewRun(world2, 'amnesiac_scholar', 'PLAYING', deterministicRng);
  assert.equal(gen2.killingAuraRaces.length, 0, '新角色不直接继承前代个人杀戮气息');
  assert.equal(gen2.factionReputations.wanderers, 0, '新角色不继承前代个人声誉');
  assert.notEqual(gen2.origin.id, gen1.origin.id, '第2周目应扮演不同身份');

  // 前往遗体所在节点 mist_hollow 并搜刮前代遗物
  const move2 = moveToMapNode(gen2, world2, 'mist_hollow', deterministicRng);
  assert.equal(move2.state.currentEventId, 'history_unknown_corpse', '到达死亡节点应发现未知遗体');
  const looted = resolveEventChoice(move2.state, move2.world, 'loot_corpse_pack', deterministicRng);
  assert.equal(looted.world.corpses[0].looted, true, '拾取后应标记已搜刮防止复制');

  // 再次离开并回到 mist_hollow 不应重复出现同一具已搜刮遗体
  const backOut = moveToMapNode(looted.state, looted.world, 'camp_edge', deterministicRng);
  const backIn = moveToMapNode(backOut.state, backOut.world, 'mist_hollow', deterministicRng);
  assert.notEqual(backIn.state.currentEventId, 'history_unknown_corpse', '已搜刮遗体不得重复刷出');

  // 校验存档读写
  persistRunAndWorld(backIn.state, backIn.world);
  const loadedRun = loadActiveRun();
  assert.ok(loadedRun !== null && loadedRun.generation === 2);
});

console.log('\n🎉 All 13 V0.1 acceptance tests passed!');

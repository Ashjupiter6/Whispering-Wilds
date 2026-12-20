import {
  BLESSING_CURSE_CATALOG,
  BLESSING_CURSE_PARAMS,
  COMBAT_CONFIG,
  COMPANION_CONFIG,
  CORPSE_CONFIG,
  EARLY_INVESTIGATION_NODE_IDS,
  EXPLORATION_SPELL_CONFIG,
  FOREST_EDGE_INVESTIGATION_NODE_IDS,
  MID_INVESTIGATION_NODE_IDS,
  NODE_INVESTIGATION_MATERIAL_POOLS,
  POTION_RULES,
  REPUTATION_CONFIG,
  RESOURCE_CONFIG,
  STATUS_CONFIG,
  WILDS_CALL_CONFIG,
} from './config.ts';
import {
  actionStaminaError, canAct, computeEffectiveStaminaCost, isCaravanAssaultTarget, isSoloShadowMeld, takeDamage,
} from './actionRules.ts';
export { computeEffectiveStaminaCost } from './actionRules.ts';
import {
  combatSpellAvailability,
  computePhysicalDamagePreview,
  computeRetreatPreview,
  createCombatState,
  executeCombatPhysicalAttack,
  executeCombatSpell,
  getEquippedWeapon,
  hasActiveToxicSpore,
  isUsableWeapon,
  settleCombatExitModifiers,
  type CombatTurnCallbacks,
} from './combat.ts';
export { settleCombatExitModifiers } from './combat.ts';
import { GAME_EVENTS_MAP } from './data/events.ts';
import { enterEvent, recordEventResolution, recoverOpenShop } from './eventProgress.ts';
import { evaluateChoiceAvailability, evaluateEventChoice } from './events/conditions.ts';
import { normalizeUnitRoll, resolveChoiceEffect } from './events/resolver.ts';
import { selectNextEvent } from './events/selector.ts';
import {
  applyCaravanRelationAction,
  applyOrchardRelationAction,
  applyRavenRelationAction,
  getAvailableCorpseItems,
  getConsumableCaravanDiscountGen,
} from './events/worldRelations.ts';
import { FLOWERS_CATALOG, RAFFLESIA_GRANTED_LANGUAGES } from './data/flowers.ts';
import {
  BASIC_RANDOM_FOODS,
  COOKING_RECIPES,
  CRAFT_RECIPES,
  FIELD_CRAFT_RECIPES,
  FOOD_EFFECTS,
  getFieldCraftIngredients,
  getItemSellPrice as computeItemSellPrice,
  ITEMS_CATALOG,
  type FieldCraftRecipe,
  type FoodEffectDefinition,
} from './data/items.ts';
import { MAP_NODES, MAP_NODE_LIST } from './data/map.ts';
import { buildOutcomeDeltaBadges } from './outcomeBadges.ts';
export { buildOutcomeDeltaBadges } from './outcomeBadges.ts';
import {
  NPCS_CATALOG,
  buildNpcTradeSession,
  currentEncounterShop,
  snapshotShop,
  isUniqueNpcSlain,
  tradeBelongsToRun,
  resolveNpcDisplayName,
} from './data/npcs.ts';
import { pickOriginForGeneration } from './data/origins.ts';
import { SPELLS_CATALOG } from './data/spells.ts';
import {
  computeDeterministicImproviseOutcome, parseImproviseAiPayload, VALID_RISK_TIERS,
} from './sharedCatalog.ts';
import {
  commitRunAndWorld,
  commitRunAndWorldAsync,
  loadWorldHistory,
  type CommitOptions,
  type PersistResult,
} from './storage.ts';
import type {
  CraftRecipe,
  DeltaBadge,
  EndingType,
  EventResolution,
  FactionId,
  FlowerId,
  FoodId,
  GamePhase,
  GameState,
  InventoryItem,
  ItemId,
  LocalizedText,
  RaceId,
  SpellId,
  UnknownCorpse,
  WorldHistory,
} from './types.ts';

let instanceSeq = 1;
let runSeq = 1;
function makeInstanceId(itemId: ItemId): string {
  instanceSeq += 1;
  return `${itemId}_${Date.now().toString(36)}_${instanceSeq}`;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function createInventoryItem(
  itemId: ItemId,
  quantity = 1,
  rng: () => number = Math.random
): InventoryItem {
  const def = ITEMS_CATALOG[itemId];
  const base: InventoryItem = {
    instanceId: makeInstanceId(itemId),
    itemId,
    quantity: def.stackable ? quantity : 1,
  };
  if (def.maxDurability !== undefined) {
    base.durability = def.maxDurability;
    base.maxDurability = def.maxDurability;
  }
  if (def.category === 'weapon') {
    base.uses = 0;
    base.enhanceLevel = 0;
  }
  if (itemId === 'sugarcane') {
    const span = STATUS_CONFIG.sugarcaneMaxUses - STATUS_CONFIG.sugarcaneMinUses + 1;
    const len = STATUS_CONFIG.sugarcaneMinUses + Math.floor(rng() * span);
    base.charges = len;
    base.maxCharges = len;
  }
  return base;
}

/** 将一个独立实例放入背包，沿用自动装备与咒刃限制，不重建实例或触发新食物替换。 */
function receiveInstance(state: GameState, item: InventoryItem): GameState {
  const autoEquip = isUsableWeapon(item) && state.equippedWeaponInstanceId === null;
  const next: GameState = {
    ...state,
    inventory: [...state.inventory, item],
    equippedWeaponInstanceId: autoEquip ? item.instanceId : state.equippedWeaponInstanceId,
  };
  if (item.itemId === 'cursed_blade') {
    if (!state.cursedBladeCapApplied) {
      next.maxSanity = Math.max(
        RESOURCE_CONFIG.sanityMinCapFloor,
        state.maxSanity - STATUS_CONFIG.cursedBladeSanityCapPenalty
      );
      next.sanity = Math.min(state.sanity, next.maxSanity);
      next.cursedBladeCapApplied = true;
    }
    next.growth = {
      ...next.growth,
      cursedBlade: { ...next.growth.cursedBlade, rewarded: true },
    };
  }
  if (item.itemId === 'toxic_spore_gland') {
    next.hasToxicSpore = true;
    next.growth = {
      ...next.growth,
      talkingMushroom: { ...next.growth.talkingMushroom, rewarded: true },
    };
  }
  return next;
}

export function grantItemToState(
  state: GameState,
  rawItemId: ItemId,
  count = 1,
  rng: () => number = Math.random
): { state: GameState; grantedIds: ItemId[]; replacedByEternal: boolean } {
  if (!canAct(state) && state.phase !== 'TITLE') {
    return { state, grantedIds: [], replacedByEternal: false };
  }
  let nextState = state;
  const grantedIds: ItemId[] = [];
  let replacedByEternal = false;

  for (let i = 0; i < count; i += 1) {
    let targetId = rawItemId;
    if (
      ITEMS_CATALOG[targetId].category === 'food' &&
      nextState.statuses.replaceNextFoodWithEternal
    ) {
      targetId = 'eternal_fruit';
      replacedByEternal = true;
      nextState = {
        ...nextState,
        statuses: { ...nextState.statuses, replaceNextFoodWithEternal: false },
      };
    }

    const def = ITEMS_CATALOG[targetId];
    const existingIdx = def.stackable ? nextState.inventory.findIndex((it) => it.itemId === targetId) : -1;
    if (existingIdx >= 0) {
      const updated = nextState.inventory.map((it, idx) =>
        idx === existingIdx ? { ...it, quantity: it.quantity + 1 } : it
      );
      nextState = { ...nextState, inventory: updated };
    } else {
      nextState = receiveInstance(nextState, createInventoryItem(targetId, 1, rng));
    }

    grantedIds.push(targetId);
  }

  return { state: nextState, grantedIds, replacedByEternal };
}

export function consumeItemFromState(
  state: GameState,
  itemId: ItemId,
  count = 1
): GameState {
  if (!canAct(state)) return state;
  let remaining = count;
  const nextInv: InventoryItem[] = [];
  let nextEquipped = state.equippedWeaponInstanceId;

  for (const item of state.inventory) {
    if (item.itemId === itemId && remaining > 0) {
      if (item.quantity > remaining) {
        nextInv.push({ ...item, quantity: item.quantity - remaining });
        remaining = 0;
      } else {
        remaining -= item.quantity;
        if (item.instanceId === nextEquipped) {
          nextEquipped = null;
        }
      }
    } else {
      nextInv.push(item);
    }
  }

  return {
    ...state,
    inventory: nextInv,
    equippedWeaponInstanceId: nextEquipped,
    hasToxicSpore:
      itemId === 'toxic_spore_gland'
        ? nextInv.some((it) => it.itemId === 'toxic_spore_gland' && it.quantity > 0)
        : state.hasToxicSpore,
  };
}

export function applySanityDelta(
  state: GameState,
  rawDelta: number,
  options?: { bypassGuard?: boolean; fromTobacco?: boolean }
): GameState {
  if (!canAct(state) || rawDelta === 0) return state;
  let delta = rawDelta;

  // 振奋期间不降低理智
  if (delta < 0 && !options?.bypassGuard && state.statuses.invigoratedSanityGuardActions > 0) {
    return state;
  }

  // 1. 荒野呼唤同时放大利智增加与减少幅度
  const wildsScale = 1 + state.wildsCall * WILDS_CALL_CONFIG.sanitySwingScalePerPoint;
  delta *= wildsScale;

  // 2. 同行者放大理智正向变化，降低负向变化
  if (state.companion) {
    delta *=
      delta > 0
        ? COMPANION_CONFIG.positiveSanityMultiplier
        : COMPANION_CONFIG.negativeSanityMultiplier;
  }

  const rounded = delta > 0 ? Math.max(1, Math.round(delta)) : Math.min(-1, Math.round(delta));
  const nextSanity = clamp(state.sanity + rounded, 0, state.maxSanity);
  const updated: GameState = {
    ...state,
    sanity: nextSanity,
  };
  // 理智再次达到满值时解除烟瘾（烟草自身回满那一刻不立即自解）
  return options?.fromTobacco ? updated : clearNicotineIfFullSanity(updated);
}

/**
 * 幂等检查：理智已达上限时解除烟瘾（保留其余 statuses 字段）
 */
export function clearNicotineIfFullSanity(state: GameState): GameState {
  if (state.sanity >= state.maxSanity && state.statuses.nicotineAddiction) {
    return {
      ...state,
      statuses: {
        ...state.statuses,
        nicotineAddiction: false,
        nicotineCountdown: 0,
      },
    };
  }
  return state;
}

/**
 * 统一生命变化（处理实际回血时触发雄壮效果）
 */
export function applyHpDelta(state: GameState, rawDelta: number): GameState {
  if (!canAct(state) || rawDelta === 0) return state;
  if (rawDelta < 0) return takeDamage(state, -rawDelta);
  const actualHeal = rawDelta > 0 ? Math.min(state.maxHp - state.hp, rawDelta) : 0;
  let nextHp = clamp(state.hp + rawDelta, 0, state.maxHp);
  let nextMaxHp = state.maxHp;
  let nextBaseCombat = state.baseCombat;
  let nextStatuses = state.statuses;

  if (actualHeal > 0 && state.statuses.majesticPending) {
    nextMaxHp += STATUS_CONFIG.majesticMaxHpBonus;
    nextHp = Math.min(nextMaxHp, nextHp + STATUS_CONFIG.majesticMaxHpBonus);
    nextBaseCombat += STATUS_CONFIG.majesticBaseCombatBonus;
    nextStatuses = { ...nextStatuses, majesticPending: false };
  }

  return {
    ...state,
    hp: nextHp,
    maxHp: nextMaxHp,
    baseCombat: nextBaseCombat,
    statuses: nextStatuses,
  };
}

export function applyStaminaSpend(
  state: GameState,
  rawCost: number,
  isMove = false
): GameState {
  if (!canAct(state)) return state;
  const effectiveCost = computeEffectiveStaminaCost(state, rawCost, isMove);
  if (effectiveCost <= 0) return state;

  // 假花「颠倒」：接下来消耗体力的行动反而恢复体力
  if (state.flowerLanguage.inversionActionsLeft > 0) {
    return {
      ...state,
      stamina: clamp(state.stamina + effectiveCost, 0, state.maxStamina),
      flowerLanguage: {
        ...state.flowerLanguage,
        inversionActionsLeft: state.flowerLanguage.inversionActionsLeft - 1,
      },
    };
  }

  return {
    ...state,
    stamina: Math.max(0, state.stamina - effectiveCost),
  };
}

/**
 * 创角：每次重新开始扮演不同身份，跨周目世界历史保留，但个人声誉重置
 */
export function createNewRun(
  world: WorldHistory,
  originId?: string,
  phase: GamePhase = 'PLAYING',
  rng: () => number = Math.random
): GameState {
  const origin = pickOriginForGeneration(world.generation, originId);
  runSeq += 1;
  const runId = `run_g${world.generation}_${Date.now().toString(36)}_${runSeq}`;
  let state: GameState = {
    phase,
    ending: null,
    generation: world.generation,
    runId,
    storageVersion: world.storageVersion ?? 0,
    storageCommitId: world.storageCommitId,
    origin,
    hp: origin.maxHp,
    maxHp: origin.maxHp,
    stamina: origin.maxStamina,
    maxStamina: origin.maxStamina,
    satiety: Math.round(origin.maxSatiety * 0.78),
    maxSatiety: origin.maxSatiety,
    sanity: origin.initialSanity,
    maxSanity: origin.maxSanity,
    mana: origin.maxMana,
    maxMana: origin.maxMana,
    wildsCall: 0,
    baseCombat: origin.baseCombat,
    gold: origin.gold,
    turn: 0,
    weather: 'Clear',
    currentNodeId: 'camp_edge',
    visitedNodeIds: ['camp_edge'],
    investigatedNodeIds: [],
    inventory: [],
    equippedWeaponInstanceId: null,
    knownSpells: [...origin.startingSpells],
    hasToxicSpore: false,
    cursedBladeCapApplied: false,
    statuses: {
      poisoned: false,
      nauseaActions: 0,
      invigoratedSatietyDouble: false,
      invigoratedSanityGuardActions: 0,
      bleeding: false,
      poisonImmuneActions: 0,
      nicotineAddiction: false,
      nicotineCountdown: 0,
      chlorophyllActive: false,
      majesticPending: false,
      replaceNextFoodWithEternal: false,
      randomizeNextChoice: false,
    },
    modifiers: [],
    flowerLanguage: {
      permanent: [],
      oneShot: {
        replaceNextActionWithFriendlyNpc: false,
        immuneNextCombatDamage: false,
      },
      inversionActionsLeft: 0,
      usedFlowersThisRun: [],
    },
    companion: null,
    npcRelations: {},
    factionReputations: {
      wanderers: 0,
      mycelium: 0,
      darkkin_court: 0,
      frost_kin: 0,
      wild_spirits: 0,
    },
    killingAuraRaces: [],
    slainNpcIdsThisRun: [],
    ephemeralNpcNames: {},
    growth: {
      talkingMushroom: { feeds: 0, rewarded: false },
      cursedBlade: { studies: 0, rewarded: false },
    },
    delayedEvents: [],
    currentEventId: 'main_camp_departure',
    multiEventPickedChoiceIds: [],
    seenUniqueEvents: ['main_camp_departure'],
    completedUniqueEvents: [],
    eventRewardClaims: {},
    eventSeenCounts: { main_camp_departure: 1 },
    eventCompletionCounts: {},
    eventLastCompletedTurn: {},
    activeEventSeq: 1,
    combat: null,
    trade: null,
    explorationSpellEffects: {
      wildsBlessingMovesLeft: 0,
      abundanceActive: false,
      alchemyFreeCraftActive: false,
      charmTradeDiscountActive: false,
    },
    worldMemory: [],
    lastOutcome: null,
    lastHighlightedFlag: null,
    chronicle: null,
    generatedCorpse: null,
  };

  for (const starter of origin.startingItems) {
    state = grantItemToState(state, starter.itemId, starter.quantity ?? 1, rng).state;
  }

  return state;
}

export { evaluateChoiceAvailability };

function foodUseError(state: GameState, foodId: FoodId): LocalizedText | undefined {
  if (state.statuses.nauseaActions > 0) {
    return {
      zh: `处于【反胃】状态（剩余 ${state.statuses.nauseaActions} 次行动），暂时无法进食。`,
      en: `Nauseated (${state.statuses.nauseaActions} actions left): cannot eat now.`,
    };
  }
  const threshold = FOOD_EFFECTS[foodId].requiresSanityBelow;
  if (threshold !== undefined && state.sanity >= threshold) {
    const name = ITEMS_CATALOG[foodId].name;
    return {
      zh: `理智必须低于 ${threshold} 才能食用【${name.zh}】。`,
      en: `Sanity must be below ${threshold} to consume [${name.en}].`,
    };
  }
}

/**
 * 药水与法术卷轴使用前置校验（防止满状态或已习得法术时白吞道具）
 */
export function supplyUseError(state: GameState, itemId: ItemId): LocalizedText | undefined {
  const def = ITEMS_CATALOG[itemId];
  if (!def) return undefined;
  if (def.category === 'spell_tome' && def.grantsSpell) {
    if (state.knownSpells.includes(def.grantsSpell)) {
      const spell = SPELLS_CATALOG[def.grantsSpell];
      return {
        zh: `已掌握法术「${spell.name.zh}」，无需重复研读。`,
        en: `You already know [${spell.name.en}].`,
      };
    }
    return undefined;
  }
  if (def.category === 'medicine') {
    if (state.combat?.medicineUsedThisRound) {
      return {
        zh: '本战斗回合已使用过药剂，下一回合方可再次饮用。',
        en: 'Already used a potion/medicine this combat round; wait until next round.',
      };
    }
    if (def.hpCost && state.hp <= def.hpCost) {
      return {
        zh: `生命值过低（需高于 ${def.hpCost} 生命）才能饮用该药剂。`,
        en: `HP too low (need > ${def.hpCost} HP) to drink this potion.`,
      };
    }
    const nodeFloor = MAP_NODES[state.currentNodeId]?.depthWildsCall ?? 0;
    const modSpec = def.grantModifier;
    const existingMod = modSpec ? state.modifiers.find((m) => m.id === modSpec.id) : undefined;
    const hasModifierBenefit = Boolean(
      modSpec && (!existingMod || existingMod.remainingActions < modSpec.duration)
    );
    const hasBenefit =
      Boolean(def.hpRestore && state.hp < state.maxHp) ||
      Boolean(def.staminaRestore && state.stamina < state.maxStamina) ||
      Boolean(def.manaRestore && state.mana < state.maxMana) ||
      Boolean(def.sanityRestore && state.sanity < state.maxSanity) ||
      Boolean(def.curesPoison && state.statuses.poisoned) ||
      Boolean(def.curesBleeding && state.statuses.bleeding) ||
      Boolean(def.curesNausea && state.statuses.nauseaActions > 0) ||
      Boolean(def.curesRandomCurseCount && state.modifiers.some((m) => m.kind === 'curse')) ||
      Boolean(
        def.grantSanityGuardActions &&
          state.statuses.invigoratedSanityGuardActions < def.grantSanityGuardActions
      ) ||
      Boolean(def.wildsCallDelta && def.wildsCallDelta < 0 && state.wildsCall > nodeFloor) ||
      hasModifierBenefit;
    if (!hasBenefit) {
      if (def.curesPoison && !def.hpRestore && !def.staminaRestore && !def.manaRestore && !def.curesBleeding && !def.curesNausea && !def.curesRandomCurseCount) {
        return {
          zh: '当前未处于中毒状态，无需使用解毒剂。',
          en: 'You are not poisoned; no need to use an Antidote.',
        };
      }
      return {
        zh: '当前对应状态已满或增益仍为满时长且无对症异常，无需使用该药剂。',
        en: 'Target resource or buff duration is already full with no matching ailment.',
      };
    }
  }
  return undefined;
}

/** 修复、强化或合成火源后，仍须通过当前选项的完整条件检查。 */
function canPrepareFireSource(state: GameState, world?: WorldHistory): boolean {
  const event = GAME_EVENTS_MAP[state.currentEventId];
  if (!event?.choices.some(choice => choice.condition?.requireFireSourceDurability)) return false;
  for (const item of state.inventory) {
    const def = ITEMS_CATALOG[item.itemId];
    if (!def?.isFireSource || def.category !== 'weapon' || item.quantity <= 0) continue;
    const repaired = repairWeaponWithWhetstone(state, item.instanceId);
    if (!repaired.error && canPerformAnyStaminaAction(repaired.state, world)) return true;
    const enhanced = enhanceWeaponWithStone(state, item.instanceId);
    if (!enhanced.error && canPerformAnyStaminaAction(enhanced.state, world)) return true;
    const coated = applyCoatingToWeapon(state, item.instanceId);
    if (!coated.error && canPerformAnyStaminaAction(coated.state, world)) return true;
  }
  // 按配方顺序预览材料链。仅构建临时物品，不推进正式实例序号。
  let preview = state;
  for (const recipe of FIELD_CRAFT_RECIPES) {
    const plan = previewFieldCraft(preview, recipe);
    if (plan.error) continue;
    preview = plan.state;
    const def = ITEMS_CATALOG[recipe.result];
    preview = { ...preview, inventory: [...preview.inventory, {
      instanceId: recipe.id, itemId: recipe.result, quantity: 1, durability: def.maxDurability,
    }] };
    if (def.isFireSource && canPerformAnyStaminaAction(preview, world)) return true;
  }
  return false;
}

/** 仅用于进食预判。净化不推进回合，不能绕过本回合用药限制。 */
function previewNauseaCure(state: GameState): GameState {
  if (state.statuses.nauseaActions <= 0 || !state.inventory.some(it => it.quantity > 0 &&
      ITEMS_CATALOG[it.itemId]?.curesNausea && !supplyUseError(state, it.itemId))) return state;
  return { ...state, statuses: { ...state.statuses, nauseaActions: 0 } };
}

/** 非战斗只能通过行囊、地图、当前交易与已注册的事件选项脱困。预判不抽随机数、不生成物品。 */
function canRecoverInField(state: GameState, world?: WorldHistory): boolean {
  if (state.sanity >= RESOURCE_CONFIG.lowSanityThreshold) return true;
  if (state.companion && canPerformAnyStaminaAction(dismissCompanion(state), world)) return true;
  if (canPrepareFireSource(state, world)) return true;
  if (canRecoverWithSupplies(state, world)) return true;

  // 按统一预检先扣原料与体力，再验证成品是否能解锁行动或恢复。不能把原料再次当作补给。
  for (const recipe of CRAFT_RECIPES) {
    const def = ITEMS_CATALOG[recipe.result];
    if (recipe.station !== 'alchemy' && !def.isFireSource &&
        recipe.result !== 'whetstone' && recipe.result !== 'reinforced_coating') continue;
    const plan = previewCraftRecipe(state, recipe);
    if (plan.error) continue;
    const inventory = [...plan.state.inventory, {
      instanceId: recipe.id, itemId: recipe.result, quantity: 1, durability: def.maxDurability,
    }];
    const preview = { ...plan.state, inventory };
    if (canPerformAnyStaminaAction(preview, world) || canPrepareFireSource(preview, world) ||
        canRecoverWithSupplies(preview, world)) return true;
  }
  return false;
}

function canRecoverWithSupplies(state: GameState, world?: WorldHistory): boolean {
  // 先试用现有补给准备事件。药剂、法卷不推进回合，必须扣掉用于准备的物品。
  let prepared = state;
  for (const item of state.inventory) {
    if (item.quantity <= 0) continue;
    const def = ITEMS_CATALOG[item.itemId];
    if (def?.category === 'medicine') {
      if (def.hpCost && prepared.hp <= def.hpCost) continue;
      if (def.staminaRestore && def.staminaRestore > 0 && prepared.stamina < prepared.maxStamina) return true;
      if (def.sanityRestore && def.sanityRestore > 0 && prepared.sanity < prepared.maxSanity) {
        const gained = applySanityDelta(prepared, def.sanityRestore).sanity;
        if (gained >= RESOURCE_CONFIG.lowSanityThreshold) return true;
        prepared = {
          ...consumeItemFromState(prepared, item.itemId, item.quantity),
          sanity: Math.min(prepared.maxSanity, prepared.sanity + (gained - prepared.sanity) * item.quantity),
        };
        if (prepared.sanity >= RESOURCE_CONFIG.lowSanityThreshold) return true;
      }
      if (def.hpRestore && prepared.hp < prepared.maxHp) {
        prepared = applyHpDelta(consumeItemFromState(prepared, item.itemId, item.quantity), def.hpRestore * item.quantity);
      }
      if (def.manaRestore && prepared.mana < prepared.maxMana) {
        prepared = {
          ...consumeItemFromState(prepared, item.itemId, item.quantity),
          mana: Math.min(prepared.maxMana, prepared.mana + def.manaRestore * item.quantity),
        };
      }
    } else if (def?.category === 'spell_tome' && def.grantsSpell && !prepared.knownSpells.includes(def.grantsSpell)) {
      prepared = {
        ...consumeItemFromState(prepared, item.itemId),
        knownSpells: [...prepared.knownSpells, def.grantsSpell],
      };
    }
  }
  if (prepared !== state && canPerformAnyStaminaAction(prepared, world)) return true;

  // 累计能否通过进食解锁睡眠，不改变其他物品的当前食用门槛。
  prepared = previewNauseaCure(prepared);
  let potentialSanity = prepared.sanity;
  for (const item of prepared.inventory) {
    if (item.quantity <= 0) continue;
    const def = ITEMS_CATALOG[item.itemId];
    if (def?.category === 'flower') {
      const id = item.itemId as FlowerId;
      const flower = FLOWERS_CATALOG[id];
      if (!prepared.flowerLanguage.usedFlowersThisRun.includes(id) &&
          prepared.hp + (flower.hpDelta ?? 0) > 0 &&
          (applySanityDelta(prepared, flower.sanityRestore).sanity >= RESOURCE_CONFIG.lowSanityThreshold ||
            id === 'fake_flower' || id === 'darkkin_relic_flower' || id === 'rafflesia')) return true;
    } else if (def?.category === 'food') {
      const id = item.itemId as FoodId;
      const fx = FOOD_EFFECTS[id];
      if (foodUseError(prepared, id) || prepared.hp + (fx.hpDelta ?? 0) <= 0) continue;
      // 祭坛遗物是一次可执行的随机尝试。吃完仍无出路时会再次判定。
      if ((fx.staminaDelta ?? 0) > 0 || fx.staminaToFull || fx.restoreAllToFull || fx.isAltarRelic) return true;
      if (fx.sanityDelta && fx.sanityDelta > 0) {
        const gain = applySanityDelta(prepared, fx.sanityDelta).sanity - prepared.sanity;
        potentialSanity = Math.min(prepared.maxSanity, potentialSanity + gain * item.quantity);
        if (potentialSanity >= RESOURCE_CONFIG.lowSanityThreshold) return true;
      }
    }
  }
  return false;
}

function canBuyRecovery(state: GameState, world?: WorldHistory): boolean {
  if (!state.trade) {
    const shop = currentEncounterShop(state);
    if (!shop) return false;
    const entry = GAME_EVENTS_MAP[shop.eventId]?.choices.find(c => c.id === shop.choiceId);
    if (!entry) return false;
    const availability = evaluateChoiceAvailability(entry, state, world);
    if (!availability.visible || availability.disabledReason) return false;
    state = { ...state, trade: buildNpcTradeSession(shop.npcId, state, world) };
  }
  const trade = state.trade;
  if (!trade || trade.refusedReason || !tradeBelongsToRun(state, world)) return false;
  if (trade.firstItemDiscountActive && (!world || getConsumableCaravanDiscountGen(world, state.generation) === null)) {
    return false;
  }
  for (const offer of trade.offers) {
    if (offer.stock <= 0) continue;
    // 依照实际出售逻辑计算可筹金币，不可同时依赖已卖出的物品。
    let buyer = state;
    for (const item of state.inventory) {
      if (buyer.gold >= offer.price) break;
      let remaining = item.quantity;
      while (buyer.gold < offer.price && remaining-- > 0) {
        const sold = sellItemToTradeSession(buyer, item.instanceId, world);
        if (sold === buyer) break;
        buyer = sold;
      }
    }
    if (buyer.gold < offer.price) continue;
    const itemId = buyer.statuses.replaceNextFoodWithEternal && ITEMS_CATALOG[offer.itemId]?.category === 'food'
      ? 'eternal_fruit' : offer.itemId;
    const preview = { ...buyer, gold: buyer.gold - offer.price, inventory: [...buyer.inventory,
      { itemId, quantity: 1, instanceId: 'preview', durability: ITEMS_CATALOG[itemId].maxDurability }] };
    if (canPerformAnyStaminaAction(preview, world) || canRecoverInField(preview, world)) return true;
  }
  return false;
}

/** 只统计当前场景可用的体力恢复手段。 */
export function hasAnyStaminaRecoveryOption(state: GameState, world?: WorldHistory): boolean {
  if (!canAct(state)) return false;
  if (!state.combat) return canRecoverInField(state, world) || canBuyRecovery(state, world);
  const eating = previewNauseaCure(state);
  for (const item of state.inventory) {
    if (item.quantity <= 0) continue;
    const def = ITEMS_CATALOG[item.itemId];
    if (
      def?.category === 'medicine' &&
      !state.combat.medicineUsedThisRound &&
      (!def.hpCost || state.hp > def.hpCost) &&
      (def.staminaRestore ?? 0) > 0 &&
      state.stamina < state.maxStamina
    ) return true;
    if (def?.category === 'food') {
      const id = item.itemId as FoodId;
      const fx = FOOD_EFFECTS[id];
      if (!fx || foodUseError(eating, id)) continue;
      if ((fx.staminaDelta ?? 0) > 0 || fx.staminaToFull || fx.restoreAllToFull ||
          fx.isAltarRelic) return true;
    }
  }
  return state.knownSpells.some(id => (SPELLS_CATALOG[id]?.healStamina ?? 0) > 0 &&
    combatSpellAvailability(state, id).canCast);
}

/** 战斗中仍能使用行囊。只认可确实能解锁行动的准备，不把打开菜单本身算成出路。 */
function canPrepareCombatAction(state: GameState): boolean {
  const items = state.inventory.filter(item => item.quantity > 0);
  const has = (id: ItemId) => items.some(item => item.itemId === id);
  const unused = (id: FlowerId) => has(id) && !state.flowerLanguage.usedFlowersThisRun.includes(id);
  if (unused('fake_flower') || unused('rafflesia') || unused('darkkin_relic_flower')) return true;
  // 角色页允许解散同行者，解散前仍须按原价攻击。
  if (state.companion && state.flowerLanguage.permanent.includes('shadow_meld')) return true;

  let maxSingleMedicineMana = 0;
  const knownSpells = [...state.knownSpells];
  const canUseMedicineThisRound = !state.combat?.medicineUsedThisRound;
  for (const item of items) {
    if (item.itemId === 'cursed_blade' && (item.durability === undefined || item.durability > 0 ||
        has('whetstone') ||
        (has('enhance_stone') && (item.enhanceLevel ?? 0) < COMBAT_CONFIG.enhanceMaxLevel) ||
        (has('reinforced_coating') && (item.coatingCombatsLeft ?? 0) <= 0))) {
      return true;
    }
    const def = ITEMS_CATALOG[item.itemId];
    if (def?.category === 'spell_tome' && def.grantsSpell) knownSpells.push(def.grantsSpell);
    if (canUseMedicineThisRound && def?.category === 'medicine' && def.manaRestore && (!def.hpCost || state.hp > def.hpCost)) {
      maxSingleMedicineMana = Math.max(maxSingleMedicineMana, def.manaRestore);
    }
  }
  const mana = Math.min(state.maxMana, state.mana + maxSingleMedicineMana);
  const prepared = { ...state, mana, knownSpells };
  return knownSpells.some(id => combatSpellAvailability(prepared, id).canCast);
}

/** 战斗期间不能借用当前事件、地图、调查或扎营的行动资格。 */
export function canPerformAnyStaminaAction(state: GameState, world?: WorldHistory): boolean {
  if (!canAct(state)) return false;
  if (state.combat) {
    return computePhysicalDamagePreview(state).canAttack ||
      computeRetreatPreview(state).canRetreat ||
      state.knownSpells.some(id => combatSpellAvailability(state, id).canCast) ||
      canPrepareCombatAction(state);
  }
  if (state.sanity >= RESOURCE_CONFIG.lowSanityThreshold) return true; // 可睡眠/休息

  const ev = GAME_EVENTS_MAP[state.currentEventId];
  if (ev) {
    const shop = currentEncounterShop(state);
    for (const ch of ev.choices) {
      // 重新查看库存不是推进剧情的行动。能否实际购得补给由 canBuyRecovery 判断。
      if (ch.id === shop?.choiceId) continue;
      const av = evaluateChoiceAvailability(ch, state, world);
      if (av.visible && !av.disabledReason) return true;
    }
  }

  const moveCost = computeEffectiveStaminaCost(state, RESOURCE_CONFIG.moveStaminaCost, true);
  if (MAP_NODES[state.currentNodeId]?.connections.some(id => MAP_NODES[id]) &&
      (state.stamina >= moveCost || state.flowerLanguage.inversionActionsLeft > 0)) {
    return true;
  }

  const invCost = computeEffectiveStaminaCost(state, RESOURCE_CONFIG.investigateStaminaCost);
  if (
    !state.investigatedNodeIds.includes(state.currentNodeId) &&
    (state.stamina >= invCost || state.flowerLanguage.inversionActionsLeft > 0)
  ) {
    return true;
  }

  return false;
}

/**
 * 处理世界击杀记录（杀戮气息、阵营惩罚、唯一NPC永久死亡）
 */
export function recordWorldKill(
  state: GameState,
  world: WorldHistory,
  params: {
    npcId?: string;
    isUniqueNpc?: boolean;
    race?: RaceId;
    faction?: FactionId;
    initiatedByPlayerAssault?: boolean;
  }
): { state: GameState; world: WorldHistory; auraTriggered: boolean; caravanWantedTriggered?: boolean } {
  if (state.generation !== world.generation || !canAct(state)) {
    return { state, world, auraTriggered: false };
  }
  let nextState = state;
  let nextWorld = world;
  let auraTriggered = false;
  let caravanWantedTriggered = false;

  if (params.npcId) {
    const nextSlainThisRun = nextState.slainNpcIdsThisRun.includes(params.npcId)
      ? nextState.slainNpcIdsThisRun
      : [...nextState.slainNpcIdsThisRun, params.npcId];
    nextState = { ...nextState, slainNpcIdsThisRun: nextSlainThisRun };

    if (nextState.trade?.npcId === params.npcId && isUniqueNpcSlain(params.npcId, nextState, world)) {
      nextState = closeTradeSession(nextState);
    }

    // 如果杀害当前同行者，自动解散
    if (nextState.companion?.npcId === params.npcId) {
      nextState = { ...nextState, companion: null };
    }

    if (params.isUniqueNpc) {
      const nextWorldSlain = nextWorld.slainUniqueNpcIds.includes(params.npcId)
        ? nextWorld.slainUniqueNpcIds
        : [...nextWorld.slainUniqueNpcIds, params.npcId];
      nextWorld = { ...nextWorld, slainUniqueNpcIds: nextWorldSlain };
    } else {
      // 非唯一 NPC 死亡后，下一轮相遇将是全新名称的个体，绝不复活同一个人
      const nextNames = { ...nextState.ephemeralNpcNames };
      const altName = {
        zh: `${NPCS_CATALOG[params.npcId]?.name.zh ?? params.npcId}（新任旅人）`,
        en: `${NPCS_CATALOG[params.npcId]?.name.en ?? params.npcId} (Newcomer)`,
      };
      nextNames[params.npcId] = altName;
      nextState = { ...nextState, ephemeralNpcNames: nextNames };
    }
  }

  if (params.race) {
    const nextAuras = nextState.killingAuraRaces.includes(params.race)
      ? nextState.killingAuraRaces
      : [...nextState.killingAuraRaces, params.race];
    nextState = { ...nextState, killingAuraRaces: nextAuras };
    auraTriggered = true;
    nextWorld = {
      ...nextWorld,
      historicalNotoriety: nextWorld.historicalNotoriety + 1,
    };
  }

  if (params.faction) {
    nextState = {
      ...nextState,
      factionReputations: {
        ...nextState.factionReputations,
        [params.faction]:
          (nextState.factionReputations[params.faction] ?? 0) +
          REPUTATION_CONFIG.killFactionPenalty,
      },
    };
  }

  // C1：仅在玩家主动袭杀马罗或荒原行商时幂等触发跨周目【商队通缉】（排除劫匪自卫、离队或剧情消失）
  if (
    params.initiatedByPlayerAssault === true &&
    state.combat?.initiatedByPlayerAssault === true &&
    state.combat.npcId === params.npcId &&
    isCaravanAssaultTarget(state.currentEventId, state.combat.enemyId, params.npcId)
  ) {
    const wantedRes = applyCaravanRelationAction(nextWorld, 'trigger_wanted', nextState.generation);
    nextWorld = wantedRes.world;
    caravanWantedTriggered = wantedRes.changed;
  }

  return {
    state: nextState,
    world: nextWorld,
    auraTriggered,
    ...(caravanWantedTriggered ? { caravanWantedTriggered: true } : {}),
  };
}

/**
 * 执行食物效果的核心方法（不消耗物品本身，供食物食用与祭坛遗物共享调用）
 */
function applySingleFoodEffect(
  state: GameState,
  foodId: FoodId,
  rng: () => number = Math.random
): { state: GameState; notes: LocalizedText[] } {
  const fx: FoodEffectDefinition = FOOD_EFFECTS[foodId];
  let nextState = state;
  const notes: LocalizedText[] = [];

  if (fx.restoreAllToFull) {
    nextState = {
      ...nextState,
      stamina: nextState.maxStamina,
      satiety: nextState.maxSatiety,
      mana: nextState.maxMana,
    };
    const hpDiff = nextState.maxHp - nextState.hp;
    if (hpDiff > 0) {
      nextState = applyHpDelta(nextState, hpDiff);
    }
    const sanDiff = nextState.maxSanity - nextState.sanity;
    nextState =
      sanDiff > 0
        ? applySanityDelta(nextState, sanDiff)
        : clearNicotineIfFullSanity(nextState);
    notes.push({
      zh: '全部基础状态已恢复至满值！',
      en: 'All core resources restored to full!',
    });
  }

  if (!fx.restoreAllToFull && fx.hpDelta) {
    nextState = applyHpDelta(nextState, fx.hpDelta);
    if (nextState.hp <= 0) return { state: nextState, notes };
  }
  if (fx.staminaToFull) {
    nextState = { ...nextState, stamina: nextState.maxStamina };
  } else if (fx.staminaDelta) {
    nextState = {
      ...nextState,
      stamina: clamp(nextState.stamina + fx.staminaDelta, 0, nextState.maxStamina),
    };
  }

  if (fx.manaToFull) {
    nextState = { ...nextState, mana: nextState.maxMana };
  }

  if (fx.satietyDelta) {
    let satGain = fx.satietyDelta;
    if (satGain > 0 && nextState.statuses.invigoratedSatietyDouble) {
      satGain *= 2;
      nextState = {
        ...nextState,
        statuses: { ...nextState.statuses, invigoratedSatietyDouble: false },
      };
      notes.push({
        zh: '【振奋】生效：本次进食获得的饱食度翻倍！',
        en: '[Invigorated]: Satiety gained is doubled!',
      });
    }
    nextState = {
      ...nextState,
      satiety: clamp(nextState.satiety + satGain, 0, nextState.maxSatiety),
    };
  }

  if (!fx.restoreAllToFull) {
    if (fx.sanityToFull) {
      // 烟草本身不治疗既有烟瘾，即使使用前理智已满。医师只阻止下方新增或刷新烟瘾。
      const fromTobacco = foodId === 'tobacco';
      const sanDiff = nextState.maxSanity - nextState.sanity;
      if (sanDiff > 0) {
        nextState = applySanityDelta(nextState, sanDiff, { fromTobacco });
      } else if (!fromTobacco) {
        nextState = clearNicotineIfFullSanity(nextState);
      }
    } else if (fx.sanityDelta) {
      nextState = applySanityDelta(nextState, fx.sanityDelta);
    }
  }

  // 中毒判断（奶白蘑菇免疫期内不会中毒）
  if (fx.poisonChance && rng() < fx.poisonChance) {
    if (nextState.statuses.poisonImmuneActions > 0) {
      notes.push({
        zh: '奶白蘑菇的护体药力抵消了毒素！',
        en: 'Milkcap Mushroom immunity blocked the poison!',
      });
    } else {
      nextState = {
        ...nextState,
        statuses: { ...nextState.statuses, poisoned: true },
      };
      notes.push({ zh: '你陷入了【中毒】状态！', en: 'You are now [Poisoned]!' });
    }
  }

  // 解毒（如松茸、50%野猪肉）
  if (fx.curePoisonChance && rng() < fx.curePoisonChance) {
    const hadPoison = nextState.statuses.poisoned;
    nextState = {
      ...nextState,
      statuses: { ...nextState.statuses, poisoned: false },
    };
    if (hadPoison) {
      notes.push({ zh: '体内毒素已被清除！', en: 'Poison cured!' });
    }
  }

  if (fx.inflictNausea) {
    nextState = {
      ...nextState,
      statuses: { ...nextState.statuses, nauseaActions: STATUS_CONFIG.nauseaActions },
    };
    notes.push({
      zh: `获得【反胃】（${STATUS_CONFIG.nauseaActions}次行动内无法进食）。`,
      en: `Gained [Nausea] (cannot eat for ${STATUS_CONFIG.nauseaActions} actions).`,
    });
  }

  if (fx.inflictBleeding) {
    nextState = {
      ...nextState,
      statuses: { ...nextState.statuses, bleeding: true },
    };
    notes.push({ zh: '伤口渗血，获得【流血】状态。', en: 'Gained [Bleeding].' });
  }

  if (fx.grantPoisonImmunity) {
    const nextDelay = nextState.statuses.nicotineAddiction
      ? nextState.statuses.nicotineCountdown + STATUS_CONFIG.milkMushroomDelayNicotineActions
      : nextState.statuses.nicotineCountdown;
    nextState = {
      ...nextState,
      statuses: {
        ...nextState.statuses,
        poisonImmuneActions: STATUS_CONFIG.milkMushroomPoisonImmuneActions,
        nicotineCountdown: nextDelay,
      },
    };
    notes.push({
      zh: `接下来 ${STATUS_CONFIG.milkMushroomPoisonImmuneActions} 次行动免疫中毒${nextState.statuses.nicotineAddiction ? '，烟瘾戒断亦延后 7 次行动' : ''}。`,
      en: `Poison immunity for ${STATUS_CONFIG.milkMushroomPoisonImmuneActions} actions.`,
    });
  }

  if (fx.grantInvigorated) {
    // 松茸：同时解除烟瘾并给予振奋
    const curedNicotine = nextState.statuses.nicotineAddiction;
    nextState = {
      ...nextState,
      statuses: {
        ...nextState.statuses,
        invigoratedSatietyDouble: true,
        invigoratedSanityGuardActions: STATUS_CONFIG.invigoratedSanityGuardActions,
        nicotineAddiction: false,
        nicotineCountdown: 0,
      },
    };
    notes.push({
      zh: `获得【振奋】${curedNicotine ? '并成功解除【烟瘾】！' : '！'}`,
      en: `Gained [Invigorated]${curedNicotine ? ' and cured [Nicotine Addiction]!' : '!'}`,
    });
  }

  if (fx.grantChlorophyll) {
    nextState = {
      ...nextState,
      statuses: { ...nextState.statuses, chlorophyllActive: true },
    };
    notes.push({
      zh: '叶绿精华融入血脉：此后每次行动恢复 5 饱食与 5 体力。',
      en: 'Chlorophyll active: +5 Satiety & +5 Stamina every action.',
    });
  }

  if (fx.grantMajestic) {
    nextState = {
      ...nextState,
      statuses: { ...nextState.statuses, majesticPending: true },
    };
    notes.push({
      zh: '获得【雄壮】：下一次实际恢复生命时将永久提升生命上限与基础攻击力！',
      en: 'Gained [Majestic]: next actual HP recovery permanently raises Max HP & Base ATK!',
    });
  }

  if (fx.grantNicotine) {
    if (nextState.companion?.ability === 'prevent_nicotine') {
      notes.push({
        zh: `医师【${nextState.companion.name.zh}】阻止了新增烟瘾。${nextState.statuses.nicotineAddiction ? '原有烟瘾仍在，戒断倒计时不变。' : ''}`,
        en: `Physician [${nextState.companion.name.en}] prevented new Nicotine Addiction.${nextState.statuses.nicotineAddiction ? ' Your existing addiction and countdown are unchanged.' : ''}`,
      });
    } else {
      nextState = {
        ...nextState,
        statuses: {
          ...nextState.statuses,
          nicotineAddiction: true,
          nicotineCountdown: STATUS_CONFIG.nicotineGraceActions,
        },
      };
      notes.push({
        zh: `获得【烟瘾】（${STATUS_CONFIG.nicotineGraceActions}次行动后若不续吸或解除将发作戒断）。`,
        en: `Gained [Nicotine Addiction] (withdrawal in ${STATUS_CONFIG.nicotineGraceActions} actions).`,
      });
    }
  }

  if (fx.grantEternalReplace) {
    nextState = {
      ...nextState,
      statuses: { ...nextState.statuses, replaceNextFoodWithEternal: true },
    };
  }

  if (fx.grantRandomizeNextChoice) {
    nextState = {
      ...nextState,
      statuses: { ...nextState.statuses, randomizeNextChoice: true },
    };
    notes.push({
      zh: '黑浆果麻痹了感官：下一次事件选择将完全随机执行！',
      en: 'Black Berry scrambles perception: next choice will be chosen randomly!',
    });
  }

  if (fx.scheduleYetiHunt) {
    nextState = {
      ...nextState,
      delayedEvents: [
        ...nextState.delayedEvents,
        {
          id: `yeti_food_${Date.now()}_${Math.random()}`,
          eventId: 'delayed_yeti_ambush',
          remainingActions: STATUS_CONFIG.yetiHuntDelayActions,
          sourceNote: { zh: '雪人肉的血腥气引来了雪人', en: 'Scent of Yeti Meat' },
        },
      ],
    };
    notes.push({
      zh: '风雪中传来愤怒吼声，不久后恐遭雪人追猎！',
      en: 'A distant roar echoes—Yeti ambush incoming!',
    });
  }

  return { state: nextState, notes };
}

/**
 * 食用第一批食物（支持甘蔗分次、自己的肉理智<20检测、反胃锁定、祭坛遗物非递归随机3种食物效果）
 */
export function eatFoodItem(
  state: GameState,
  world: WorldHistory,
  instanceId: string,
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory; error?: LocalizedText } {
  const stopped = interruptedAction(state, world, rng);
  if (stopped) return stopped;
  const item = state.inventory.find((it) => it.instanceId === instanceId && it.quantity > 0);
  if (!item) return { state, world };
  const def = ITEMS_CATALOG[item.itemId];
  if (def.category !== 'food') return { state, world };

  const foodId = item.itemId as FoodId;
  const fx = FOOD_EFFECTS[foodId];

  const error = foodUseError(state, foodId);
  if (error) return { state, world, error };

  let nextState = state;
  // 消耗甘蔗长度或普通食物数量
  if (foodId === 'sugarcane') {
    const cur = item.charges ?? item.maxCharges ?? STATUS_CONFIG.sugarcaneMinUses;
    if (cur <= 1) {
      nextState = {
        ...nextState,
        inventory: nextState.inventory.filter((it) => it.instanceId !== instanceId),
      };
    } else {
      nextState = {
        ...nextState,
        inventory: nextState.inventory.map((it) =>
          it.instanceId === instanceId ? { ...it, charges: cur - 1 } : it
        ),
      };
    }
  } else {
    nextState = consumeItemFromState(nextState, foodId, 1);
  }

  const allNotes: LocalizedText[] = [];
  if (fx.isAltarRelic) {
    // 祭坛遗物：理智-20，随机触发 3 种其他食物完整效果，严格禁止递归触发祭坛遗物自身
    nextState = applySanityDelta(nextState, fx.sanityDelta ?? -20);
    const pool = (Object.keys(FOOD_EFFECTS) as FoodId[]).filter(
      (id) => id !== 'altar_relic' && id !== 'own_flesh'
    );
    const pickedFoods: FoodId[] = [];
    for (let i = 0; i < 3; i += 1) {
      const idx = Math.floor(rng() * pool.length);
      const chosen = pool[idx];
      pickedFoods.push(chosen);
      const res = applySingleFoodEffect(nextState, chosen, rng);
      nextState = res.state;
      if (nextState.hp <= 0) break;
      allNotes.push(...res.notes);
    }
    const pickedZh = pickedFoods.map((id) => ITEMS_CATALOG[id].name.zh).join('、');
    const pickedEn = pickedFoods.map((id) => ITEMS_CATALOG[id].name.en).join(', ');
    allNotes.unshift({
      zh: `【祭坛遗物】理智 -20，依次唤醒了：${pickedZh} 的完整效果！`,
      en: `[Altar Relic] -20 Sanity; invoked effects of: ${pickedEn}!`,
    });
  } else {
    const res = applySingleFoodEffect(nextState, foodId, rng);
    nextState = res.state;
    allNotes.push(...res.notes);
  }

  const combinedZh = allNotes.map((n) => n.zh).join(' ');
  const combinedEn = allNotes.map((n) => n.en).join(' ');
  nextState = {
    ...nextState,
    lastOutcome: {
      narrative: {
        zh: `你食用了[[${def.name.zh}]]。${combinedZh || def.badge.zh}`,
        en: `Consumed [[${def.name.en}]]. ${combinedEn || def.badge.en}`,
      },
      badges: [
        {
          kind: 'item',
          label: { zh: `食用 ${def.name.zh}`, en: `Ate ${def.name.en}` },
          tone: 'amber',
        },
      ],
      worldRemembered: false,
      wasDamage: (fx.hpDelta ?? 0) < 0,
      turnStamp: nextState.turn + 1,
    },
  };

  return finalizeDeathCheck(nextState, world, {
    zh: `食用${def.name.zh}后力竭陨落`,
    en: `Perished after consuming ${def.name.en}`,
  }, rng);
}

/**
 * 统一火源实例选择策略：
 * 1. 优先非武器类火源（如 pine_torch），仅无可用火把时才回退火源武器（如 ember_blade）；
 * 2. 同类火源优先未装备 → 强化等级更低 → 剩余耐久更低。
 */
export function pickFireSourceInstance(
  inventory: InventoryItem[],
  minDurability: number,
  equippedWeaponInstanceId?: string | null
): InventoryItem | undefined {
  const candidates = inventory.filter(
    (it) =>
      it.quantity > 0 &&
      ITEMS_CATALOG[it.itemId]?.isFireSource &&
      (it.durability ?? 0) >= minDurability
  );
  if (candidates.length === 0) return undefined;
  candidates.sort((a, b) => {
    const wepA = ITEMS_CATALOG[a.itemId]?.category === 'weapon' ? 1 : 0;
    const wepB = ITEMS_CATALOG[b.itemId]?.category === 'weapon' ? 1 : 0;
    if (wepA !== wepB) return wepA - wepB;
    const eqA = equippedWeaponInstanceId && a.instanceId === equippedWeaponInstanceId ? 1 : 0;
    const eqB = equippedWeaponInstanceId && b.instanceId === equippedWeaponInstanceId ? 1 : 0;
    if (eqA !== eqB) return eqA - eqB;
    const enhA = a.enhanceLevel ?? 0;
    const enhB = b.enhanceLevel ?? 0;
    if (enhA !== enhB) return enhA - enhB;
    return (a.durability ?? 0) - (b.durability ?? 0);
  });
  return candidates[0];
}

/** 不足时显示所需体力，足够时显示含颠倒、上限和独行减免的实际变化。 */
export function previewStaminaCooking(state: GameState) {
  const cost = STATUS_CONFIG.cookStaminaCost;
  const error = actionStaminaError(state, cost);
  const next = error ? state : applyStaminaSpend(state, cost);
  const delta = error ? -computeEffectiveStaminaCost(state, cost) : next.stamina - state.stamina;
  return { state: next, error, delta };
}

/**
 * 统一烹饪系统：消耗火把 1 点耐久 OR 消耗 50 点体力将生肉/野猪肉/麋鹿肉烤熟
 */
export function cookFoodWithMethod(
  state: GameState,
  world: WorldHistory,
  recipeId: string,
  method: 'torch' | 'stamina',
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory; error?: LocalizedText } {
  const stopped = interruptedAction(state, world, rng);
  if (stopped) return stopped;
  if (state.combat) {
    return {
      state,
      world,
      error: { zh: '战斗中无法生火烹饪', en: 'Cannot light a cooking fire during combat' },
    };
  }
  const recipe = COOKING_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { state, world };

  const hasRaw = state.inventory.some((it) => it.itemId === recipe.inputFood && it.quantity > 0);
  if (!hasRaw) {
    return { state, world, error: { zh: '缺少对应的生肉食材', en: 'Missing raw meat' } };
  }

  let nextState = state;
  let fireName: LocalizedText | undefined;
  if (method === 'torch') {
    const fireItem = pickFireSourceInstance(
      nextState.inventory,
      STATUS_CONFIG.cookTorchDurabilityCost,
      nextState.equippedWeaponInstanceId
    );
    if (!fireItem) {
      return {
        state,
        world,
        error: { zh: '没有耐久足够的松脂火把或火源', en: 'No torch/fire source with durability' },
      };
    }
    fireName = ITEMS_CATALOG[fireItem.itemId].name;
    const nextFireDur = Math.max(0, (fireItem.durability ?? 1) - STATUS_CONFIG.cookTorchDurabilityCost);
    nextState = {
      ...nextState,
      inventory: nextState.inventory
        .map((it) =>
          it.instanceId === fireItem.instanceId ? { ...it, durability: nextFireDur } : it
        )
        .filter((it) => !(it.itemId === 'pine_torch' && (it.durability ?? 0) <= 0)),
      equippedWeaponInstanceId:
        nextFireDur <= 0 && nextState.equippedWeaponInstanceId === fireItem.instanceId
          ? null
          : nextState.equippedWeaponInstanceId,
    };
  } else {
    const plan = previewStaminaCooking(nextState);
    if (plan.error) return { state, world, error: plan.error };
    nextState = plan.state;
  }

  const staminaDelta = nextState.stamina - state.stamina;
  const staminaText = staminaDelta > 0 ? '+' + staminaDelta : String(staminaDelta);
  nextState = consumeItemFromState(nextState, recipe.inputFood, 1);
  const granted = grantItemToState(nextState, recipe.outputFood, 1, rng);
  nextState = granted.state;

  const outDef = ITEMS_CATALOG[granted.grantedIds[0]];
  nextState = {
    ...nextState,
    lastOutcome: {
      narrative: {
        zh: fireName
          ? `你用[[${fireName.zh}]]生火烹制出了[[${outDef.name.zh}]]。`
          : `你钻木生火烹制出了[[${outDef.name.zh}]]（体力 ${staminaText}）。`,
        en: fireName
          ? `You cooked [[${outDef.name.en}]] using [[${fireName.en}]].`
          : `You cooked [[${outDef.name.en}]] over a friction fire (Stamina ${staminaText}).`,
      },
      badges: [
        { kind: 'item', label: { zh: `+${outDef.name.zh}`, en: `+${outDef.name.en}` }, tone: 'positive' },
      ],
      worldRemembered: false,
      wasDamage: false,
      turnStamp: nextState.turn + 1,
    },
  };

  return finalizeDeathCheck(nextState, world, { zh: '烹饪耗尽气力', en: 'Exhausted while cooking' }, rng);
}

/**
 * 使用花卉（每局每种仅可使用一次；恢复 50 理智；严格区隔普通花与事件花）
 */
export function useFlowerItem(
  state: GameState,
  world: WorldHistory,
  flowerId: FlowerId,
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory; error?: LocalizedText } {
  const stopped = interruptedAction(state, world, rng);
  if (stopped) return stopped;
  const hasFlower = state.inventory.some((it) => it.itemId === flowerId && it.quantity > 0);
  if (!hasFlower) return { state, world };

  if (state.flowerLanguage.usedFlowersThisRun.includes(flowerId)) {
    return {
      state,
      world,
      error: {
        zh: `每种花每局仅能使用一次，你本局已使用过【${ITEMS_CATALOG[flowerId].name.zh}】。`,
        en: `Each flower may only be used once per run.`,
      },
    };
  }

  const fDef = FLOWERS_CATALOG[flowerId];
  let nextState = consumeItemFromState(state, flowerId, 1);

  // 所有花卉恢复 50 点理智
  nextState = applySanityDelta(nextState, fDef.sanityRestore);

  if (fDef.hpDelta) nextState = applyHpDelta(nextState, fDef.hpDelta);
  if (nextState.hp <= 0) {
    return finalizeDeathCheck(nextState, world, { zh: '使用花卉时陨落', en: 'Perished using a flower' }, rng);
  }
  if (fDef.satietyDelta) {
    nextState = {
      ...nextState,
      satiety: clamp(nextState.satiety + fDef.satietyDelta, 0, nextState.maxSatiety),
    };
  }
  if (fDef.staminaDelta) {
    nextState = {
      ...nextState,
      stamina: clamp(nextState.stamina + fDef.staminaDelta, 0, nextState.maxStamina),
    };
  }
  if (fDef.maxHpDelta) {
    const nextMaxHp = Math.max(1, nextState.maxHp + fDef.maxHpDelta);
    nextState = {
      ...nextState,
      maxHp: nextMaxHp,
      hp: Math.min(nextState.hp, nextMaxHp),
    };
  }

  const nextFlower = {
    permanent: [...nextState.flowerLanguage.permanent],
    oneShot: { ...nextState.flowerLanguage.oneShot },
    inversionActionsLeft: nextState.flowerLanguage.inversionActionsLeft,
    usedFlowersThisRun: [...nextState.flowerLanguage.usedFlowersThisRun, flowerId],
  };

  if (flowerId === 'rose') {
    nextFlower.oneShot.replaceNextActionWithFriendlyNpc = true;
  } else if (flowerId === 'violet') {
    nextFlower.oneShot.immuneNextCombatDamage = true;
  } else if (flowerId === 'demon_flower') {
    if (!nextFlower.permanent.includes('slaughter')) nextFlower.permanent.push('slaughter');
  } else if (flowerId === 'edelweiss') {
    if (!nextFlower.permanent.includes('frostbound')) nextFlower.permanent.push('frostbound');
    nextState = {
      ...nextState,
      delayedEvents: [
        ...nextState.delayedEvents,
        {
          id: `yeti_edelweiss_${Date.now()}`,
          eventId: 'delayed_yeti_ambush',
          remainingActions: STATUS_CONFIG.edelweissYetiDelayActions,
          sourceNote: { zh: '雪绒花引来了雪人', en: 'Alpine Edelweiss attracted a Yeti' },
        },
      ],
    };
  } else if (flowerId === 'fake_flower') {
    nextFlower.inversionActionsLeft += STATUS_CONFIG.fakeFlowerReverseActions;
  } else if (flowerId === 'rafflesia') {
    // 大王花：与所有 NPC 交恶；获得除「魅力四射」以外的所有普通花卉花语（绝不含事件花语）
    for (const langId of RAFFLESIA_GRANTED_LANGUAGES) {
      if (langId === 'phantom') {
        nextFlower.oneShot.immuneNextCombatDamage = true;
      } else if (langId === 'inversion') {
        nextFlower.inversionActionsLeft += STATUS_CONFIG.fakeFlowerReverseActions;
      } else if (!nextFlower.permanent.includes(langId)) {
        nextFlower.permanent.push(langId);
      }
    }
    const nextRelations = { ...nextState.npcRelations };
    for (const npcId of Object.keys(NPCS_CATALOG)) {
      nextRelations[npcId] = -50;
    }
    const nextFactions = { ...nextState.factionReputations };
    (Object.keys(nextFactions) as FactionId[]).forEach((f) => {
      nextFactions[f] = Math.min(nextFactions[f], -35);
    });
    nextState = {
      ...nextState,
      npcRelations: nextRelations,
      factionReputations: nextFactions,
      worldMemory: nextState.worldMemory.some((m) => m.flag === 'rafflesia_hostile_all')
        ? nextState.worldMemory
        : [
            ...nextState.worldMemory,
            {
              flag: 'rafflesia_hostile_all',
              label: { zh: '大王花恶臭令全荒野交恶', en: 'Corpse Rafflesia alienated all NPCs' },
              turn: nextState.turn,
            },
          ],
    };
  } else if (flowerId === 'darkkin_relic_flower') {
    // 事件花卉「暗裔遗种」：融入暗影，与其他所有种族交恶
    if (!nextFlower.permanent.includes('shadow_meld')) {
      nextFlower.permanent.push('shadow_meld');
    }
    const nextFactions = { ...nextState.factionReputations };
    (Object.keys(nextFactions) as FactionId[]).forEach((f) => {
      if (f !== 'darkkin_court') {
        nextFactions[f] = Math.min(nextFactions[f], -35);
      } else {
        nextFactions[f] = Math.max(nextFactions[f], 25);
      }
    });
    nextState = {
      ...nextState,
      factionReputations: nextFactions,
    };
  }

  const itemDef = ITEMS_CATALOG[flowerId];
  nextState = {
    ...nextState,
    flowerLanguage: nextFlower,
    lastOutcome: {
      narrative: {
        zh: `你使用了${fDef.category === 'event' ? '事件花卉' : '普通花卉'}[[${itemDef.name.zh}]]，恢复 50 理智并唤醒花语「${fDef.languageName.zh}」。${fDef.languageDesc.zh}`,
        en: `Used [[${itemDef.name.en}]], restored +50 Sanity, gained [${fDef.languageName.en}].`,
      },
      badges: [
        { kind: 'sanity', label: { zh: '+50 理智', en: '+50 Sanity' }, tone: 'positive' },
        { kind: 'status', label: fDef.languageName, tone: 'amber' },
      ],
      worldRemembered: false,
      wasDamage: (fDef.hpDelta ?? 0) < 0 || (fDef.maxHpDelta ?? 0) < 0,
      turnStamp: nextState.turn + 1,
    },
  };

  return finalizeDeathCheck(
    nextState,
    world,
    { zh: `因使用${itemDef.name.zh}耗尽生机`, en: `Succumbed after using ${itemDef.name.en}` },
    rng
  );
}

/**
 * 使用非食物/非花卉的药品或法术书
 */
export function useSupplyItem(
  state: GameState,
  world: WorldHistory,
  instanceId: string,
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory; error?: LocalizedText } {
  const stopped = interruptedAction(state, world, rng);
  if (stopped) return stopped;
  const item = state.inventory.find((it) => it.instanceId === instanceId && it.quantity > 0);
  if (!item) return { state, world };
  const def = ITEMS_CATALOG[item.itemId];

  if (def.category === 'food') {
    return eatFoodItem(state, world, instanceId, rng);
  }
  if (def.category === 'flower') {
    return useFlowerItem(state, world, item.itemId as FlowerId, rng);
  }

  let nextState = state;
  if (def.category === 'spell_tome' && def.grantsSpell) {
    const tomeErr = supplyUseError(state, item.itemId);
    if (tomeErr) return { state, world, error: tomeErr };
    nextState = consumeItemFromState(nextState, item.itemId, 1);
    nextState = {
      ...nextState,
      knownSpells: [...nextState.knownSpells, def.grantsSpell],
      lastOutcome: {
        narrative: {
          zh: `你研读[[${def.name.zh}]]，习得了法术「${SPELLS_CATALOG[def.grantsSpell].name.zh}」。`,
          en: `Studied [[${def.name.en}]] and learned [${SPELLS_CATALOG[def.grantsSpell].name.en}].`,
        },
        badges: [{ kind: 'status', label: SPELLS_CATALOG[def.grantsSpell].name, tone: 'amber' }],
        worldRemembered: false,
        wasDamage: false,
        turnStamp: nextState.turn + 1,
      },
    };
    return checkCombatContinuation(nextState, world, rng);
  }

  if (def.category !== 'medicine') {
    return { state, world };
  }

  const medErr = supplyUseError(state, item.itemId);
  if (medErr) return { state, world, error: medErr };

  nextState = consumeItemFromState(nextState, item.itemId, 1);
  if (def.hpCost) {
    nextState = {
      ...nextState,
      hp: Math.max(1, nextState.hp - def.hpCost),
    };
  }
  if (def.hpRestore) nextState = applyHpDelta(nextState, def.hpRestore);
  if (def.staminaRestore) {
    nextState = {
      ...nextState,
      stamina: clamp(nextState.stamina + def.staminaRestore, 0, nextState.maxStamina),
    };
  }
  if (def.manaRestore) {
    nextState = {
      ...nextState,
      mana: clamp(nextState.mana + def.manaRestore, 0, nextState.maxMana),
    };
  }
  if (def.sanityRestore) {
    nextState = applySanityDelta(nextState, def.sanityRestore);
  }
  if (def.wildsCallDelta) {
    const nodeFloor = MAP_NODES[nextState.currentNodeId]?.depthWildsCall ?? 0;
    const minCall = def.wildsCallDelta < 0 ? Math.min(nextState.wildsCall, nodeFloor) : 0;
    nextState = {
      ...nextState,
      wildsCall: clamp(nextState.wildsCall + def.wildsCallDelta, minCall, WILDS_CALL_CONFIG.maxWildsCall),
    };
  }
  if (def.curesPoison) {
    nextState = { ...nextState, statuses: { ...nextState.statuses, poisoned: false } };
  }
  if (def.curesBleeding) {
    nextState = { ...nextState, statuses: { ...nextState.statuses, bleeding: false } };
  }
  if (def.curesNausea) {
    nextState = { ...nextState, statuses: { ...nextState.statuses, nauseaActions: 0 } };
  }
  if (def.curesRandomCurseCount && def.curesRandomCurseCount > 0) {
    let remainingToRemove = def.curesRandomCurseCount;
    let nextMods = [...nextState.modifiers];
    while (remainingToRemove > 0) {
      const curseIndices = nextMods
        .map((m, idx) => (m.kind === 'curse' ? idx : -1))
        .filter((idx) => idx >= 0);
      if (curseIndices.length === 0) break;
      const pick = curseIndices[Math.floor(normalizeUnitRoll(rng) * curseIndices.length)];
      nextMods = nextMods.filter((_, idx) => idx !== pick);
      remainingToRemove -= 1;
    }
    nextState = { ...nextState, modifiers: nextMods };
  }
  if (def.grantSanityGuardActions && def.grantSanityGuardActions > 0) {
    nextState = {
      ...nextState,
      statuses: {
        ...nextState.statuses,
        invigoratedSanityGuardActions: Math.max(
          nextState.statuses.invigoratedSanityGuardActions,
          def.grantSanityGuardActions
        ),
      },
    };
  }
  if (def.grantModifier) {
    const { id, duration, durationUnit } = def.grantModifier;
    const exists = nextState.modifiers.some((m) => m.id === id);
    const nextMods = exists
      ? nextState.modifiers.map((m) =>
          m.id === id ? { ...m, kind: 'potion' as const, remainingActions: duration, durationUnit } : m
        )
      : [
          ...nextState.modifiers,
          { id, kind: 'potion' as const, remainingActions: duration, durationUnit },
        ];
    nextState = { ...nextState, modifiers: nextMods };
  }
  if (nextState.combat) {
    nextState = {
      ...nextState,
      combat: {
        ...nextState.combat,
        medicineUsedThisRound: true,
      },
    };
  }

  nextState = {
    ...nextState,
    lastOutcome: {
      narrative: {
        zh: `你使用了[[${def.name.zh}]]（${def.badge.zh}）。`,
        en: `Used [[${def.name.en}]] (${def.badge.en}).`,
      },
      badges: [{ kind: 'status', label: def.name, tone: 'positive' }],
      worldRemembered: false,
      wasDamage: Boolean(def.hpCost && !def.hpRestore),
      turnStamp: nextState.turn + 1,
    },
  };

  return checkCombatContinuation(nextState, world, rng);
}

/**
 * 武器装备 / 修复 / 强化 / 丢弃
 */
export function equipWeapon(state: GameState, instanceId: string): GameState {
  if (!canAct(state)) return state;
  const found = state.inventory.find((it) => it.instanceId === instanceId);
  if (!found || !isUsableWeapon(found)) return state;
  return { ...state, equippedWeaponInstanceId: instanceId };
}

export function repairWeaponWithWhetstone(
  state: GameState,
  weaponInstanceId: string
): { state: GameState; error?: LocalizedText } {
  if (!canAct(state)) return { state };
  const hasStone = state.inventory.some((it) => it.itemId === 'whetstone' && it.quantity > 0);
  if (!hasStone) return { state, error: { zh: '需要磨刀石', en: 'Need Whetstone' } };
  const target = state.inventory.find((it) => it.instanceId === weaponInstanceId);
  if (!target || ITEMS_CATALOG[target.itemId].category !== 'weapon') return { state };
  const maxDur = target.maxDurability ?? ITEMS_CATALOG[target.itemId].maxDurability ?? 10;
  if ((target.durability ?? 0) >= maxDur) {
    return {
      state,
      error: { zh: '该武器耐久已满，无需使用磨刀石', en: 'Weapon durability is already full' },
    };
  }

  let next = consumeItemFromState(state, 'whetstone', 1);
  next = {
    ...next,
    inventory: next.inventory.map((it) => {
      if (it.instanceId !== weaponInstanceId) return it;
      const maxD = it.maxDurability ?? ITEMS_CATALOG[it.itemId].maxDurability ?? 10;
      return {
        ...it,
        durability: Math.min(maxD, (it.durability ?? 0) + COMBAT_CONFIG.whetstoneRepairAmount),
      };
    }),
    lastOutcome: {
      narrative: {
        zh: `你用磨刀石仔细打磨了[[${ITEMS_CATALOG[target.itemId].name.zh}]]，耐久恢复 +${COMBAT_CONFIG.whetstoneRepairAmount}。`,
        en: `Repaired [[${ITEMS_CATALOG[target.itemId].name.en}]] (+${COMBAT_CONFIG.whetstoneRepairAmount} Durability).`,
      },
      badges: [{ kind: 'status', label: { zh: '武器修复', en: 'Repaired' }, tone: 'positive' }],
      worldRemembered: false,
      wasDamage: false,
      turnStamp: next.turn + 1,
    },
  };
  return { state: next };
}

export function enhanceWeaponWithStone(
  state: GameState,
  weaponInstanceId: string
): { state: GameState; error?: LocalizedText } {
  if (!canAct(state)) return { state };
  const hasStone = state.inventory.some((it) => it.itemId === 'enhance_stone' && it.quantity > 0);
  if (!hasStone) return { state, error: { zh: '需要秘银锻石', en: 'Need Runed Forge Stone' } };
  const target = state.inventory.find((it) => it.instanceId === weaponInstanceId);
  if (!target || ITEMS_CATALOG[target.itemId].category !== 'weapon') return { state };
  if ((target.enhanceLevel ?? 0) >= COMBAT_CONFIG.enhanceMaxLevel) {
    return { state, error: { zh: '武器已达强化上限', en: 'Max enhancement reached' } };
  }

  let next = consumeItemFromState(state, 'enhance_stone', 1);
  next = {
    ...next,
    inventory: next.inventory.map((it) => {
      if (it.instanceId !== weaponInstanceId) return it;
      const maxD = it.maxDurability ?? ITEMS_CATALOG[it.itemId].maxDurability ?? 12;
      return {
        ...it,
        enhanceLevel: (it.enhanceLevel ?? 0) + 1,
        durability: maxD,
      };
    }),
    lastOutcome: {
      narrative: {
        zh: `符文融入刃身！[[${ITEMS_CATALOG[target.itemId].name.zh}]] 永久提升 +${COMBAT_CONFIG.enhanceAtkBonusPerLevel} 攻击并回满耐久。`,
        en: `Reinforced [[${ITEMS_CATALOG[target.itemId].name.en}]] (+${COMBAT_CONFIG.enhanceAtkBonusPerLevel} ATK)!`,
      },
      badges: [{ kind: 'status', label: { zh: '武器强化', en: 'Enhanced' }, tone: 'amber' }],
      worldRemembered: false,
      wasDamage: false,
      turnStamp: next.turn + 1,
    },
  };
  return { state: next };
}

/**
 * V0.4.0 强化涂层涂抹：
 * - 已有生效涂层（coatingCombatsLeft > 0）时禁止重复涂抹；
 * - 原位保留武器实例 ID、itemId、maxDurability、uses、enhanceLevel、装备绑定与 legacyRecreated。
 */
export function applyCoatingToWeapon(
  state: GameState,
  weaponInstanceId: string
): { state: GameState; error?: LocalizedText } {
  if (!canAct(state)) return { state };
  const hasCoating = state.inventory.some((it) => it.itemId === 'reinforced_coating' && it.quantity > 0);
  if (!hasCoating) {
    return { state, error: { zh: '需要强化涂层', en: 'Need Reinforced Coating' } };
  }
  const target = state.inventory.find((it) => it.instanceId === weaponInstanceId && it.quantity > 0);
  if (!target || ITEMS_CATALOG[target.itemId].category !== 'weapon') {
    return { state, error: { zh: '未找到可涂抹的目标武器', en: 'Target weapon not found' } };
  }
  if ((target.coatingCombatsLeft ?? 0) > 0) {
    return {
      state,
      error: {
        zh: '该武器已有生效中的强化涂层，无法重复涂抹',
        en: 'Weapon already has an active coating and cannot be re-coated',
      },
    };
  }

  const coatingSpec = ITEMS_CATALOG.reinforced_coating.weaponCoating ?? {
    repairDurability: POTION_RULES.coatingRepairDurability,
    atkBonus: POTION_RULES.coatingAtkBonus,
    combats: POTION_RULES.coatingCombats,
  };

  let next = consumeItemFromState(state, 'reinforced_coating', 1);
  next = {
    ...next,
    inventory: next.inventory.map((it) => {
      if (it.instanceId !== weaponInstanceId) return it;
      const maxD = it.maxDurability ?? ITEMS_CATALOG[it.itemId].maxDurability ?? 12;
      return {
        ...it,
        durability: Math.min(maxD, (it.durability ?? 0) + coatingSpec.repairDurability),
        coatingAtkBonus: coatingSpec.atkBonus,
        coatingCombatsLeft: coatingSpec.combats,
      };
    }),
    lastOutcome: {
      narrative: {
        zh: `你为[[${ITEMS_CATALOG[target.itemId].name.zh}]]覆上了强化涂层（耐久 +${coatingSpec.repairDurability}，接下来 ${coatingSpec.combats} 场普攻战斗 +${coatingSpec.atkBonus} 攻）。`,
        en: `Applied Reinforced Coating to [[${ITEMS_CATALOG[target.itemId].name.en}]] (+${coatingSpec.repairDurability} Dur, +${coatingSpec.atkBonus} ATK for ${coatingSpec.combats} combats).`,
      },
      badges: [{ kind: 'status', label: { zh: '强化涂层', en: 'Coated' }, tone: 'amber' }],
      worldRemembered: false,
      wasDamage: false,
      turnStamp: next.turn + 1,
    },
  };
  return { state: next };
}

export function discardInventoryItem(state: GameState, instanceId: string): GameState {
  if (!canAct(state)) return state;
  const target = state.inventory.find((it) => it.instanceId === instanceId);
  if (!target) return state;
  const nextInv = target.quantity > 1
    ? state.inventory.map(it => it === target ? { ...it, quantity: it.quantity - 1 } : it)
    : state.inventory.filter(it => it !== target);

  return {
    ...state,
    inventory: nextInv,
    equippedWeaponInstanceId:
      state.equippedWeaponInstanceId === instanceId &&
      !nextInv.some((it) => it.instanceId === instanceId)
        ? null
        : state.equippedWeaponInstanceId,
    hasToxicSpore:
      target.itemId === 'toxic_spore_gland'
        ? nextInv.some((it) => it.itemId === 'toxic_spore_gland' && it.quantity > 0)
        : state.hasToxicSpore,
  };
}

/**
 * 合成/锻造消耗材料实例择优：对不可堆叠物品优先消耗「未装备 → 强化等级最低 → 剩余耐久最低 → 剩余次数最低」的实例，
 * 防止误吞玩家主手高强化匕首或满耐久火把。
 */
function consumeBestCandidateInstance(state: GameState, itemId: ItemId, count = 1): GameState {
  if (!canAct(state) || count <= 0) return state;
  const def = ITEMS_CATALOG[itemId];
  if (def.stackable) {
    return consumeItemFromState(state, itemId, count);
  }
  const candidates = state.inventory
    .filter((it) => it.itemId === itemId && it.quantity > 0)
    .sort((a, b) => {
      const eqA = a.instanceId === state.equippedWeaponInstanceId ? 1 : 0;
      const eqB = b.instanceId === state.equippedWeaponInstanceId ? 1 : 0;
      if (eqA !== eqB) return eqA - eqB;
      const enhA = a.enhanceLevel ?? 0;
      const enhB = b.enhanceLevel ?? 0;
      if (enhA !== enhB) return enhA - enhB;
      const durA = a.durability ?? Number.MAX_SAFE_INTEGER;
      const durB = b.durability ?? Number.MAX_SAFE_INTEGER;
      if (durA !== durB) return durA - durB;
      const chgA = a.charges ?? Number.MAX_SAFE_INTEGER;
      const chgB = b.charges ?? Number.MAX_SAFE_INTEGER;
      return chgA - chgB;
    });

  const removeIds = new Set(candidates.slice(0, count).map((it) => it.instanceId));
  if (removeIds.size === 0) return state;
  const nextInv = state.inventory.filter((it) => !removeIds.has(it.instanceId));
  return {
    ...state,
    inventory: nextInv,
    equippedWeaponInstanceId:
      state.equippedWeaponInstanceId && removeIds.has(state.equippedWeaponInstanceId)
        ? null
        : state.equippedWeaponInstanceId,
    hasToxicSpore:
      itemId === 'toxic_spore_gland'
        ? nextInv.some((it) => it.itemId === 'toxic_spore_gland' && it.quantity > 0)
        : state.hasToxicSpore,
  };
}

/** 纯预检。先择优扣料，再从剩余实例选火源。预览不创建产物，不消耗随机数。 */
export function previewFieldCraft(state: GameState, recipe: FieldCraftRecipe) {
  const ingredients = getFieldCraftIngredients(recipe).map(ing => ({
    ...ing, hasEnough: countInventoryQuantity(state, ing.itemId) >= ing.quantity,
  }));
  const fail = (error: LocalizedText) => ({ state, ingredients, error });
  if (!canAct(state)) return fail({ zh: '当前无法行动', en: 'Cannot act now' });
  if (state.combat) return fail({ zh: '战斗中无法进行野外锻造', en: 'Cannot forge equipment during combat' });

  const rawStaminaCost = recipe.staminaCost ?? 0;
  const fireCost = recipe.fireDurabilityCost ?? 0;
  if (!ingredients.length || recipe.requiredIngredients?.some(i => !Number.isSafeInteger(i.quantity) || i.quantity < 1) ||
      ingredients.some(i => !Number.isSafeInteger(i.quantity)) ||
      !Number.isSafeInteger(fireCost) || fireCost < 0 || !Number.isSafeInteger(rawStaminaCost) || rawStaminaCost < 0) {
    return fail({ zh: '配方材料数量或消耗无效', en: 'Invalid ingredient quantity or crafting cost' });
  }
  const missing = ingredients.find(ing => !ing.hasEnough);
  if (missing) {
    const { name } = ITEMS_CATALOG[missing.itemId];
    return fail({
      zh: `锻造材料不足：需要 ${missing.quantity} 份 ${name.zh}`,
      en: `Missing material: need ${missing.quantity}× ${name.en}`,
    });
  }
  const staminaError = actionStaminaError(state, rawStaminaCost);
  if (staminaError) return fail(staminaError);

  let next = state;
  for (const { itemId: ingId, quantity: needed } of ingredients) {
    next = consumeBestCandidateInstance(next, ingId, needed);
  }

  if (fireCost > 0) {
    const fireItem = pickFireSourceInstance(
      next.inventory,
      fireCost,
      next.equippedWeaponInstanceId
    );
    if (!fireItem) {
      return fail({
        zh: `没有耐久足够的火源（需要 ${fireCost} 点火源耐久）`,
        en: `No fire source with enough durability (need ${fireCost})`,
      });
    }
    const nextFireDur = Math.max(0, (fireItem.durability ?? 1) - fireCost);
    next = {
      ...next,
      inventory: next.inventory
        .map((it) =>
          it.instanceId === fireItem.instanceId ? { ...it, durability: nextFireDur } : it
        )
        .filter((it) => !(it.itemId === 'pine_torch' && (it.durability ?? 0) <= 0)),
      equippedWeaponInstanceId:
        nextFireDur <= 0 && next.equippedWeaponInstanceId === fireItem.instanceId
          ? null
          : next.equippedWeaponInstanceId,
    };
  }

  if (rawStaminaCost > 0) {
    next = applyStaminaSpend(next, rawStaminaCost);
  }

  return { state: next, ingredients, error: undefined };
}

export function attemptCraftFieldRecipeDefinition(
  state: GameState,
  recipe: FieldCraftRecipe,
  rng: () => number = Math.random
): { state: GameState; error?: LocalizedText } {
  if (!canAct(state)) return { state };
  const plan = previewFieldCraft(state, recipe);
  if (plan.error) return { state, error: plan.error };
  const granted = grantItemToState(plan.state, recipe.result, 1, rng);
  const next = granted.state;
  const outDef = ITEMS_CATALOG[granted.grantedIds[0]];

  return {
    state: {
      ...next,
      lastOutcome: {
        narrative: {
          zh: `你将材料锻合，制成了[[${outDef.name.zh}]]。`,
          en: `Crafted [[${outDef.name.en}]].`,
        },
        badges: [{ kind: 'item', label: { zh: `+${outDef.name.zh}`, en: `+${outDef.name.en}` }, tone: 'positive' }],
        worldRemembered: false,
        wasDamage: false,
        turnStamp: next.turn + 1,
      },
    },
  };
}

export function attemptCraftFieldRecipe(
  state: GameState,
  recipeId: string,
  rng: () => number = Math.random
): { state: GameState; error?: LocalizedText } {
  if (!canAct(state)) return { state };
  const legacy = FIELD_CRAFT_RECIPES.find((r) => r.id === recipeId);
  if (legacy) return attemptCraftFieldRecipeDefinition(state, legacy, rng);
  const unified = CRAFT_RECIPES.find((r) => r.id === recipeId && r.station !== 'cooking');
  if (!unified) return { state };
  return attemptCraftUnifiedNonCooking(state, unified, rng);
}

export function craftFieldRecipe(
  state: GameState,
  recipeId: string,
  rng: () => number = Math.random
): GameState {
  return attemptCraftFieldRecipe(state, recipeId, rng).state;
}

/** 营地与废弃猎屋炼金免体力节点列表 */
export const FREE_ALCHEMY_NODE_IDS: ReadonlySet<string> = new Set(['camp_edge', 'hunter_cabin']);

export function getEffectiveCraftStaminaCost(
  state: GameState,
  recipe: CraftRecipe,
  cookMethod: 'torch' | 'stamina' = 'torch'
): { rawCost: number; effectiveCost: number; freeByShelter: boolean; freeByAlchemySpell?: boolean } {
  if (recipe.station === 'cooking') {
    const raw = cookMethod === 'stamina' ? STATUS_CONFIG.cookStaminaCost : 0;
    return {
      rawCost: raw,
      effectiveCost: computeEffectiveStaminaCost(state, raw),
      freeByShelter: false,
      freeByAlchemySpell: false,
    };
  }
  const freeByShelter = Boolean(recipe.freeStaminaAtCampOrCabin && FREE_ALCHEMY_NODE_IDS.has(state.currentNodeId));
  const baseRaw = freeByShelter ? 0 : (recipe.staminaCost ?? 0);
  const freeByAlchemySpell = Boolean(
    recipe.station === 'alchemy' &&
      !freeByShelter &&
      baseRaw > 0 &&
      !isSoloShadowMeld(state) &&
      state.explorationSpellEffects?.alchemyFreeCraftActive
  );
  const raw = freeByAlchemySpell ? 0 : baseRaw;
  return {
    rawCost: raw,
    effectiveCost: computeEffectiveStaminaCost(state, raw),
    freeByShelter,
    freeByAlchemySpell,
  };
}

/**
 * V0.4.0 统一制作预检（纯计算，零副作用，不抽随机数）
 */
export function previewCraftRecipe(
  state: GameState,
  recipe: CraftRecipe,
  options?: { cookMethod?: 'torch' | 'stamina' }
): {
  state: GameState;
  ingredients: Array<{ itemId: ItemId; quantity: number; hasEnough: boolean }>;
  rawStaminaCost: number;
  effectiveStaminaCost: number;
  freeByShelter: boolean;
  freeByAlchemySpell: boolean;
  fireCost: number;
  error?: LocalizedText;
} {
  const cookMethod = options?.cookMethod ?? 'torch';
  const {
    rawCost: rawStaminaCost,
    effectiveCost: effectiveStaminaCost,
    freeByShelter,
    freeByAlchemySpell = false,
  } = getEffectiveCraftStaminaCost(state, recipe, cookMethod);
  const fireCost =
    recipe.station === 'cooking' && cookMethod === 'stamina'
      ? 0
      : (recipe.fireDurabilityCost ?? 0);

  const merged = new Map<ItemId, number>();
  for (const ing of recipe.ingredients) {
    merged.set(ing.itemId, (merged.get(ing.itemId) ?? 0) + ing.quantity);
  }
  const ingredients = Array.from(merged.entries()).map(([itemId, quantity]) => ({
    itemId,
    quantity,
    hasEnough: countInventoryQuantity(state, itemId) >= quantity,
  }));

  const fail = (error: LocalizedText) => ({
    state,
    ingredients,
    rawStaminaCost,
    effectiveStaminaCost,
    freeByShelter,
    freeByAlchemySpell,
    fireCost,
    error,
  });

  if (!canAct(state)) return fail({ zh: '当前无法行动', en: 'Cannot act now' });
  if (state.combat) {
    const labelZh = recipe.station === 'cooking' ? '烹饪' : recipe.station === 'alchemy' ? '炼金' : '锻造';
    const labelEn = recipe.station === 'cooking' ? 'cook' : recipe.station === 'alchemy' ? 'brew' : 'forge';
    return fail({ zh: `战斗中无法进行${labelZh}`, en: `Cannot ${labelEn} during combat` });
  }
  if (
    !ingredients.length ||
    recipe.ingredients.some((i) => !Number.isSafeInteger(i.quantity) || i.quantity < 1) ||
    !Number.isSafeInteger(fireCost) ||
    fireCost < 0 ||
    !Number.isSafeInteger(rawStaminaCost) ||
    rawStaminaCost < 0
  ) {
    return fail({ zh: '配方材料数量或消耗无效', en: 'Invalid ingredient quantity or crafting cost' });
  }

  const missing = ingredients.find((ing) => !ing.hasEnough);
  if (missing) {
    const { name } = ITEMS_CATALOG[missing.itemId];
    return fail({
      zh: `材料不足：需要 ${missing.quantity} 份 ${name.zh}`,
      en: `Missing material: need ${missing.quantity}× ${name.en}`,
    });
  }

  const staminaError = actionStaminaError(state, rawStaminaCost);
  if (staminaError) return fail(staminaError);

  let next = state;
  for (const { itemId: ingId, quantity: needed } of ingredients) {
    next = consumeBestCandidateInstance(next, ingId, needed);
  }

  if (fireCost > 0) {
    const fireItem = pickFireSourceInstance(
      next.inventory,
      fireCost,
      next.equippedWeaponInstanceId
    );
    if (!fireItem) {
      return fail({
        zh: `没有耐久足够的火源（需要 ${fireCost} 点火源耐久）`,
        en: `No fire source with enough durability (need ${fireCost})`,
      });
    }
    const nextFireDur = Math.max(0, (fireItem.durability ?? 1) - fireCost);
    next = {
      ...next,
      inventory: next.inventory
        .map((it) =>
          it.instanceId === fireItem.instanceId ? { ...it, durability: nextFireDur } : it
        )
        .filter((it) => !(it.itemId === 'pine_torch' && (it.durability ?? 0) <= 0)),
      equippedWeaponInstanceId:
        nextFireDur <= 0 && next.equippedWeaponInstanceId === fireItem.instanceId
          ? null
          : next.equippedWeaponInstanceId,
    };
  }

  if (rawStaminaCost > 0) {
    next = applyStaminaSpend(next, rawStaminaCost);
  }

  return {
    state: next,
    ingredients,
    rawStaminaCost,
    effectiveStaminaCost,
    freeByShelter,
    freeByAlchemySpell,
    fireCost,
    error: undefined,
  };
}

function attemptCraftUnifiedNonCooking(
  state: GameState,
  recipe: CraftRecipe,
  rng: () => number
): { state: GameState; error?: LocalizedText } {
  const plan = previewCraftRecipe(state, recipe);
  if (plan.error) return { state, error: plan.error };

  const qty = recipe.resultQuantity ?? 1;
  // rng 仅用于产物实例初始化（Rev 2.1 D8），不参与成功判定、扣料与产量
  const granted = grantItemToState(plan.state, recipe.result, qty, rng);
  let next = granted.state;
  if (plan.freeByAlchemySpell && next.explorationSpellEffects?.alchemyFreeCraftActive) {
    next = {
      ...next,
      explorationSpellEffects: {
        ...next.explorationSpellEffects,
        alchemyFreeCraftActive: false,
      },
    };
  }
  const outDef = ITEMS_CATALOG[granted.grantedIds[0]];
  const verbZh = recipe.station === 'alchemy' ? '你调和材料，炼成了' : '你将材料整备锻合，制成了';
  const verbEn = recipe.station === 'alchemy' ? 'Brewed' : 'Crafted';
  const alchemyNoteZh = plan.freeByAlchemySpell ? '（【炼金术】免除本次炼金体力）' : '';
  const alchemyNoteEn = plan.freeByAlchemySpell ? ' ([Alchemy] waived stamina cost)' : '';

  return {
    state: {
      ...next,
      lastOutcome: {
        narrative: {
          zh: `${verbZh}[[${outDef.name.zh}]]${qty > 1 ? ` ×${qty}` : ''}${alchemyNoteZh}。`,
          en: `${verbEn} [[${outDef.name.en}]]${qty > 1 ? ` ×${qty}` : ''}${alchemyNoteEn}.`,
        },
        badges: [{ kind: 'item', label: { zh: `+${outDef.name.zh}`, en: `+${outDef.name.en}` }, tone: 'positive' }],
        worldRemembered: false,
        wasDamage: false,
        turnStamp: next.turn + 1,
      },
    },
  };
}

/**
 * V0.4.0 统一制作入口（支持烹饪 3 + 锻造整备 8 + 炼金 14 = 25 个配方，确定性成功，失败零副作用）
 */
export function attemptCraftRecipe(
  state: GameState,
  world: WorldHistory,
  recipeId: string,
  rng: () => number = Math.random,
  options?: { cookMethod?: 'torch' | 'stamina' }
): { state: GameState; world: WorldHistory; error?: LocalizedText } {
  const stopped = interruptedAction(state, world, rng);
  if (stopped) return stopped;

  const recipe = CRAFT_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) {
    const legacy = FIELD_CRAFT_RECIPES.find((r) => r.id === recipeId);
    if (legacy) {
      const legacyRes = attemptCraftFieldRecipeDefinition(state, legacy, rng);
      return { state: legacyRes.state, world, error: legacyRes.error };
    }
    return {
      state,
      world,
      error: { zh: `未知配方：${recipeId}`, en: `Unknown recipe: ${recipeId}` },
    };
  }

  if (recipe.station === 'cooking') {
    return cookFoodWithMethod(state, world, recipe.id, options?.cookMethod ?? 'torch', rng);
  }

  const res = attemptCraftUnifiedNonCooking(state, recipe, rng);
  return { state: res.state, world, error: res.error };
}

/**
 * 每一次实际行动后的统一管道结算（状态持续、饱食扣血、烟瘾、祝福诅咒、延迟事件、荒野呼唤触发）
 */
function applyActionTick(
  state: GameState,
  rng: () => number = Math.random
): { state: GameState; tickNotes: LocalizedText[] } {
  let next = state;
  const tickNotes: LocalizedText[] = [];
  const soloShadow = isSoloShadowMeld(next);

  // 1. 常规饱食度消耗 + 饥渴诅咒（独自融入暗影时不消耗除生命外资源）
  if (!soloShadow) {
    let satietyDrain = RESOURCE_CONFIG.actionBaseSatietyCost;
    if (next.modifiers.some((m) => m.id === 'parched')) {
      satietyDrain += BLESSING_CURSE_PARAMS.parchedExtraSatietyLoss;
    }
    next = { ...next, satiety: Math.max(0, next.satiety - satietyDrain) };
  }

  // 2. 叶绿精华：每次行动恢复 5 饱食和 5 体力
  if (next.statuses.chlorophyllActive) {
    next = {
      ...next,
      satiety: clamp(next.satiety + STATUS_CONFIG.chlorophyllSatietyGain, 0, next.maxSatiety),
      stamina: clamp(next.stamina + STATUS_CONFIG.chlorophyllStaminaGain, 0, next.maxStamina),
    };
  }

  // 3. 中毒：每次行动额外失去 1 生命和 1 体力
  if (next.statuses.poisoned) {
    next = applyHpDelta(next, -STATUS_CONFIG.poisonHpLossPerAction);
    if (next.hp <= 0) return { state: next, tickNotes };
    if (!soloShadow) {
      next = {
        ...next,
        stamina: Math.max(0, next.stamina - STATUS_CONFIG.poisonStaminaLossPerAction),
      };
    }
    tickNotes.push({ zh: '【中毒】生命-1 体力-1', en: '[Poison] -1 HP, -1 Stamina' });
  }

  // 4. 流血：每次行动额外失去 1 生命
  if (next.statuses.bleeding) {
    next = applyHpDelta(next, -STATUS_CONFIG.bleedingActionHpLoss);
    if (next.hp <= 0) return { state: next, tickNotes };
    tickNotes.push({ zh: '【流血】生命-1', en: '[Bleeding] -1 HP' });
  }

  // 5. 饱食度过低持续损失生命
  if (next.satiety === 0) {
    next = applyHpDelta(next, -RESOURCE_CONFIG.starvationZeroHpLoss);
    if (next.hp <= 0) return { state: next, tickNotes };
    tickNotes.push({
      zh: `【饥饿濒危】生命-${RESOURCE_CONFIG.starvationZeroHpLoss}`,
      en: `[Starving] -${RESOURCE_CONFIG.starvationZeroHpLoss} HP`,
    });
  } else if (next.satiety <= RESOURCE_CONFIG.starvationMildThreshold) {
    next = applyHpDelta(next, -RESOURCE_CONFIG.starvationMildHpLoss);
    if (next.hp <= 0) return { state: next, tickNotes };
    tickNotes.push({
      zh: `【饥饿】生命-${RESOURCE_CONFIG.starvationMildHpLoss}`,
      en: `[Hungry] -${RESOURCE_CONFIG.starvationMildHpLoss} HP`,
    });
  }

  // 6. 烟瘾倒计时与戒断惩罚（每次失去 30 体力和 30 理智）
  if (next.statuses.nicotineAddiction) {
    const nextCd = next.statuses.nicotineCountdown - 1;
    if (nextCd <= 0) {
      if (!soloShadow) {
        next = {
          ...next,
          stamina: Math.max(0, next.stamina - STATUS_CONFIG.nicotineWithdrawalStaminaLoss),
        };
      }
      next = applySanityDelta(next, -STATUS_CONFIG.nicotineWithdrawalSanityLoss, {
        bypassGuard: true,
      });
      next = {
        ...next,
        statuses: { ...next.statuses, nicotineCountdown: 0 },
      };
      tickNotes.push({
        zh: '【烟瘾戒断发作】体力-30 理智-30！',
        en: '[Nicotine Withdrawal] -30 Stamina, -30 Sanity!',
      });
    } else {
      next = {
        ...next,
        statuses: { ...next.statuses, nicotineCountdown: nextCd },
      };
    }
  }

  // 7. 祝福与诅咒结算（愈合/发掘/侵心）
  if (next.modifiers.some((m) => m.id === 'mending')) {
    next = applyHpDelta(next, BLESSING_CURSE_PARAMS.mendingHpPerAction);
    tickNotes.push({
      zh: `【愈合祝福】生命+${BLESSING_CURSE_PARAMS.mendingHpPerAction}`,
      en: `[Mending] +${BLESSING_CURSE_PARAMS.mendingHpPerAction} HP`,
    });
  }
  if (next.modifiers.some((m) => m.id === 'excavation')) {
    const foodId = BASIC_RANDOM_FOODS[Math.floor(rng() * BASIC_RANDOM_FOODS.length)];
    const granted = grantItemToState(next, foodId, 1, rng);
    next = granted.state;
    const gDef = ITEMS_CATALOG[granted.grantedIds[0]];
    tickNotes.push({
      zh: `【发掘祝福】+${gDef.name.zh}`,
      en: `[Foraging] +${gDef.name.en}`,
    });
  }
  if (next.modifiers.some((m) => m.id === 'mind_rot')) {
    next = applySanityDelta(next, -BLESSING_CURSE_PARAMS.mindRotSanityLoss);
  }

  // 8. 统一递减状态计数
  next = {
    ...next,
    statuses: {
      ...next.statuses,
      nauseaActions: Math.max(0, next.statuses.nauseaActions - 1),
      invigoratedSanityGuardActions: Math.max(
        0,
        next.statuses.invigoratedSanityGuardActions - 1
      ),
      poisonImmuneActions: Math.max(0, next.statuses.poisonImmuneActions - 1),
    },
    modifiers: next.modifiers
      .map((m) =>
        (m.durationUnit ?? 'exploration_action') === 'exploration_action'
          ? { ...m, remainingActions: m.remainingActions - 1 }
          : m
      )
      .filter((m) => m.remainingActions > 0),
    delayedEvents: next.delayedEvents.map((d) => ({
      ...d,
      remainingActions: Math.max(0, d.remainingActions - 1),
    })),
  };

  // 9. 荒野呼唤达到门槛时概率触发祝福或诅咒（仅计祝诅数，不含药水增益）
  if (
    next.wildsCall >= WILDS_CALL_CONFIG.blessingCurseTriggerCallThreshold &&
    next.modifiers.filter((m) => m.kind !== 'potion').length < 3
  ) {
    const above = next.wildsCall - WILDS_CALL_CONFIG.blessingCurseTriggerCallThreshold;
    const chance =
      WILDS_CALL_CONFIG.blessingBaseChance +
      above * WILDS_CALL_CONFIG.chanceScalePerPointAboveThreshold;
    const roll = rng();
    if (roll < chance * 0.5) {
      const blessingIds = ['excavation', 'nimble', 'mending', 'ward'];
      const picked = blessingIds[Math.floor(rng() * blessingIds.length)];
      if (!next.modifiers.some((m) => m.id === picked)) {
        const def = BLESSING_CURSE_CATALOG[picked];
        next = {
          ...next,
          modifiers: [...next.modifiers, { id: picked, kind: 'blessing', remainingActions: def.defaultDuration }],
        };
        tickNotes.push({ zh: `荒野赐予【${def.nameZh}】`, en: `Granted [${def.nameEn}]` });
      }
    } else if (roll < chance) {
      const curseIds = ['parched', 'lethargy', 'fragile', 'mind_rot'];
      const picked = curseIds[Math.floor(rng() * curseIds.length)];
      if (!next.modifiers.some((m) => m.id === picked)) {
        const def = BLESSING_CURSE_CATALOG[picked];
        next = {
          ...next,
          modifiers: [...next.modifiers, { id: picked, kind: 'curse', remainingActions: def.defaultDuration }],
        };
        tickNotes.push({ zh: `荒野降下【${def.nameZh}】`, en: `Afflicted with [${def.nameEn}]` });
      }
    }
  }

  return { state: next, tickNotes };
}

const actionDeath = { zh: '行动中陨落', en: 'Perished during an action' };

/** 保留旧调用名。读档和行囊操作均按实际场景判定，不推进回合或重放战斗。 */
export function checkCombatContinuation(state: GameState, world: WorldHistory, rng = Math.random) {
  return finalizeDeathCheck(state, world, actionDeath, rng);
}

function interruptedAction(state: GameState, world: WorldHistory, rng: () => number) {
  if (state.generation !== world.generation || !canAct(state)) {
    return finalizeDeathCheck(state, world, actionDeath, rng);
  }
}

/**
 * 统一终局结算：
 * 1. hp <= 0 -> DEATH_NORMAL，生成未知遗体并从携带物品中随机保留 1~3 件写入 WorldHistory
 * 2. 无任何合法体力行动且无恢复手段 -> DEVOURED_BY_WILDS（「被荒野吞噬」），不生成遗体也不留物品
 */
export function finalizeDeathCheck(
  state: GameState,
  world: WorldHistory,
  causeOfDeath: LocalizedText,
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory } {
  // 伤害入口已锁定终局，但只有这里能提交遗体。重放过期行动不能再次推进世界。
  const pendingDeath = state.hp <= 0 && state.ending === 'DEATH_NORMAL' && !state.generatedCorpse;
  if (state.phase !== 'PLAYING' && !pendingDeath) {
    return { state, world };
  }
  const previous = world.pastRuns.find(run => run.generation === state.generation);
  if (previous) {
    const died = previous.ending === 'DEATH_NORMAL';
    return {
      state: {
        ...state,
        phase: died || previous.ending === 'DEVOURED_BY_WILDS' ? 'GAME_OVER' : 'VICTORY',
        ending: previous.ending, hp: died ? 0 : state.hp, combat: null, trade: null,
        generatedCorpse: world.corpses.find(corpse => corpse.generation === state.generation) ?? null,
      },
      world,
    };
  }
  if (state.generation !== world.generation) return { state, world };

  if (
    state.hp > 0 &&
    (
      state.ending === 'VICTORY_BEACON' ||
      state.ending === 'VICTORY_COVENANT' ||
      state.ending === 'VICTORY_DAWN_WARDEN' ||
      state.ending === 'VICTORY_VERDANT_CYCLE' ||
      state.ending === 'VICTORY_ABYSSAL_SOVEREIGN' ||
      state.ending === 'VICTORY_ASHEN_LONER'
    )
  ) {
    const nextWorld: WorldHistory = {
      ...world,
      generation: world.generation + 1,
      pastRuns: [
        ...world.pastRuns,
        {
          generation: state.generation,
          originName: state.origin.name,
          ending: state.ending,
          turns: state.turn,
          deepestNodeName: MAP_NODES[state.currentNodeId]?.name ?? { zh: '荒野', en: 'Wilds' },
          notableDeed: state.worldMemory[state.worldMemory.length - 1]?.label,
        },
      ],
    };
    return {
      state: { ...state, phase: 'VICTORY', combat: null, trade: null },
      world: nextWorld,
    };
  }

  if (state.hp <= 0) {
    // 普通死亡：在死亡地点生成未知遗体，随机保留几件携带物品
    const shuffled = state.inventory.filter(item => item.quantity > 0).sort(() => rng() - 0.5);
    const keepCount =
      shuffled.length === 0
        ? 0
        : Math.min(
            shuffled.length,
            CORPSE_CONFIG.minRetainedItems +
              Math.floor(
                rng() * (CORPSE_CONFIG.maxRetainedItems - CORPSE_CONFIG.minRetainedItems + 1)
              )
          );
    // 冻结死亡时选中的实例，保留其数量及所有可序列化附加属性。
    const retained = structuredClone(shuffled.slice(0, keepCount));

    const corpse: UnknownCorpse = {
      id: `corpse_gen${state.generation}_${Date.now().toString(36)}`,
      nodeId: state.currentNodeId,
      generation: state.generation,
      originName: state.origin.name,
      causeOfDeath,
      items: retained,
      looted: false,
    };

    const nextWorld: WorldHistory = {
      ...world,
      generation: world.generation + 1,
      corpses: [...world.corpses, corpse],
      pastRuns: [
        ...world.pastRuns,
        {
          generation: state.generation,
          originName: state.origin.name,
          ending: 'DEATH_NORMAL',
          turns: state.turn,
          deepestNodeName: MAP_NODES[state.currentNodeId]?.name ?? { zh: '荒野', en: 'Wilds' },
          notableDeed: state.worldMemory[state.worldMemory.length - 1]?.label,
        },
      ],
    };

    return {
      state: {
        ...state,
        phase: 'GAME_OVER',
        ending: 'DEATH_NORMAL',
        hp: 0,
        combat: null,
        trade: null,
        generatedCorpse: corpse,
      },
      world: nextWorld,
    };
  }

  // 检查是否触发特殊死亡「被荒野吞噬」（无任何可用体力行动且无可用恢复手段）
  if (!canPerformAnyStaminaAction(state, world) && !hasAnyStaminaRecoveryOption(state, world)) {
    const nextWorld: WorldHistory = {
      ...world,
      generation: world.generation + 1,
      // 严禁生成遗体也不留随身物品
      pastRuns: [
        ...world.pastRuns,
        {
          generation: state.generation,
          originName: state.origin.name,
          ending: 'DEVOURED_BY_WILDS',
          turns: state.turn,
          deepestNodeName: MAP_NODES[state.currentNodeId]?.name ?? { zh: '荒野', en: 'Wilds' },
        },
      ],
    };

    return {
      state: {
        ...state,
        phase: 'GAME_OVER',
        ending: 'DEVOURED_BY_WILDS',
        combat: null,
        trade: null,
        generatedCorpse: null,
        lastOutcome: {
          narrative: {
            zh: '你已无力继续行动，也找不到恢复体力的办法。风雪合拢，荒野吞噬了你，连一具遗体也未曾留下。',
            en: 'Too exhausted to act and with no way to recover, you vanish into the storm, leaving neither corpse nor relic behind.',
          },
          badges: [{ kind: 'status', label: { zh: '被荒野吞噬', en: 'Devoured by Wilds' }, tone: 'negative' }],
          worldRemembered: false,
          wasDamage: true,
          turnStamp: state.turn,
        },
      },
      world: nextWorld,
    };
  }

  return { state, world };
}

/**
 * 为当前节点选取下一个事件（委托统一事件选择器，保留 100% 兼容接口）
 */
export function selectNextEventForNode(
  state: GameState,
  world: WorldHistory,
  nodeId: string,
  rng: () => number = Math.random
): { eventId: string; state: GameState } {
  return selectNextEvent(state, world, nodeId, rng);
}

function enterNextEvent(state: GameState, world: WorldHistory, rng: () => number): GameState {
  const picked = selectNextEventForNode(state, world, state.currentNodeId, rng);
  return enterEvent(picked.state, picked.eventId, { reason: 'encounter' });
}

/**
 * 地图节点移动（消耗体力；仅在理智 >= 低理智阈值时允许将新节点测绘写入跨周目 WorldHistory）
 */
export function moveToMapNode(
  state: GameState,
  world: WorldHistory,
  targetNodeId: string,
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory; error?: LocalizedText } {
  const stopped = interruptedAction(state, world, rng);
  if (stopped) return stopped;
  if (state.combat) return { state, world };
  const current = MAP_NODES[state.currentNodeId];
  const target = MAP_NODES[targetNodeId];
  if (!current || !target || !current.connections.includes(targetNodeId)) {
    return { state, world, error: { zh: '无法直接前往该节点', en: 'Node not connected' } };
  }

  const moveCost = computeEffectiveStaminaCost(state, RESOURCE_CONFIG.moveStaminaCost, true);
  if (
    !isSoloShadowMeld(state) &&
    state.flowerLanguage.inversionActionsLeft <= 0 &&
    state.stamina < moveCost
  ) {
    return {
      state,
      world,
      error: { zh: `体力不足以赶路（需要 ${moveCost}）`, en: `Need ${moveCost} Stamina to move` },
    };
  }

  let next = applyStaminaSpend(state, RESOURCE_CONFIG.moveStaminaCost, true);
  // 荒野祝福：仅在真实有效移动且非独行融入暗影免体时消耗 1 次
  if (!isSoloShadowMeld(state) && (next.explorationSpellEffects?.wildsBlessingMovesLeft ?? 0) > 0) {
    next = {
      ...next,
      explorationSpellEffects: {
        wildsBlessingMovesLeft: Math.max(0, next.explorationSpellEffects!.wildsBlessingMovesLeft - 1),
        abundanceActive: next.explorationSpellEffects?.abundanceActive ?? false,
        alchemyFreeCraftActive: next.explorationSpellEffects?.alchemyFreeCraftActive ?? false,
        charmTradeDiscountActive: next.explorationSpellEffects?.charmTradeDiscountActive ?? false,
      },
    };
  }
  const nextTurn = next.turn + 1;
  const nextWildsCall = Math.min(
    WILDS_CALL_CONFIG.maxWildsCall,
    Math.max(next.wildsCall, target.depthWildsCall)
  );
  const nextWeather =
    target.artKey === 'blizzard' ? 'Blizzard' : target.artKey === 'fog' ? 'Fog' : 'Clear';

  next = {
    ...next,
    turn: nextTurn,
    currentNodeId: targetNodeId,
    trade: null,
    encounterShop: undefined,
    tradeRevision: (state.tradeRevision ?? 0) + 1,
    wildsCall: nextWildsCall,
    weather: nextWeather,
    visitedNodeIds: next.visitedNodeIds.includes(targetNodeId)
      ? next.visitedNodeIds
      : [...next.visitedNodeIds, targetNodeId],
    multiEventPickedChoiceIds: [],
  };

  // 低理智状态限制地图测绘：理智 < 35 时不得在世界地图留下新的跨周目测绘记录
  let nextWorld = world;
  let chartMsgZh = '';
  let chartMsgEn = '';
  if (!nextWorld.chartedNodes[targetNodeId]) {
    if (next.sanity < RESOURCE_CONFIG.lowSanityThreshold) {
      chartMsgZh = `（理智过低<${RESOURCE_CONFIG.lowSanityThreshold}，未能完成地图测绘）`;
      chartMsgEn = ` (Sanity < ${RESOURCE_CONFIG.lowSanityThreshold}: failed to chart node)`;
    } else {
      nextWorld = {
        ...nextWorld,
        chartedNodes: {
          ...nextWorld.chartedNodes,
          [targetNodeId]: {
            discoveredAtGen: next.generation,
            note: target.name,
          },
        },
      };
      chartMsgZh = '（已在羊皮纸地图上永久测绘此地）';
      chartMsgEn = ' (Permanently charted on world map)';
    }
  }

  const ticked = applyActionTick(next, rng);
  next = ticked.state;
  if (next.hp <= 0) return finalizeDeathCheck(next, nextWorld, { zh: `倒在前往${target.name.zh}的雪路上`, en: `Fell on the trail to ${target.name.en}` }, rng);

  next = {
    ...enterNextEvent(next, nextWorld, rng),
    lastOutcome: {
      narrative: {
        zh: `你跋涉抵达了【${target.name.zh}】${chartMsgZh}。`,
        en: `You arrive at [${target.name.en}]${chartMsgEn}.`,
      },
      badges: buildOutcomeDeltaBadges(state, next),
      worldRemembered: false,
      wasDamage: next.hp < state.hp,
      turnStamp: nextTurn,
    },
  };

  return finalizeDeathCheck(
    next,
    nextWorld,
    { zh: `倒在前往${target.name.zh}的雪路上`, en: `Fell on the trail to ${target.name.en}` },
    rng
  );
}

/**
 * 调查当前节点（每个节点每局最多调查一次防刷资源）
 */
export function investigateCurrentNode(
  state: GameState,
  world: WorldHistory,
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory; error?: LocalizedText } {
  const stopped = interruptedAction(state, world, rng);
  if (stopped) return stopped;
  if (state.combat) return { state, world };
  if (state.investigatedNodeIds.includes(state.currentNodeId)) {
    return {
      state,
      world,
      error: { zh: '此地已仔细调查过，暂无更多线索', en: 'Already thoroughly investigated' },
    };
  }
  const cost = computeEffectiveStaminaCost(state, RESOURCE_CONFIG.investigateStaminaCost);
  if (
    !isSoloShadowMeld(state) &&
    state.flowerLanguage.inversionActionsLeft <= 0 &&
    state.stamina < cost
  ) {
    return { state, world, error: { zh: `体力不足（需要 ${cost}）`, en: `Need ${cost} Stamina` } };
  }

  let next = applyStaminaSpend(state, RESOURCE_CONFIG.investigateStaminaCost);
  const isFirstForestEdgeInvestigation =
    FOREST_EDGE_INVESTIGATION_NODE_IDS.has(state.currentNodeId) &&
    !state.investigatedNodeIds.some((id) => FOREST_EDGE_INVESTIGATION_NODE_IDS.has(id));
  const nextTurn = next.turn + 1;
  next = {
    ...next,
    turn: nextTurn,
    investigatedNodeIds: [...next.investigatedNodeIds, state.currentNodeId],
  };

  // 高理智更容易发现真实物品和测绘，低理智易有幻觉损耗但可能捡到奇特物
  const matPool: readonly ItemId[] = EARLY_INVESTIGATION_NODE_IDS.has(next.currentNodeId)
    ? NODE_INVESTIGATION_MATERIAL_POOLS.early
    : MID_INVESTIGATION_NODE_IDS.has(next.currentNodeId)
      ? NODE_INVESTIGATION_MATERIAL_POOLS.mid
      : NODE_INVESTIGATION_MATERIAL_POOLS.deep;
  let gainMsgZh = '';
  let gainMsgEn = '';
  let nextWorld = world;
  if (next.sanity >= RESOURCE_CONFIG.highSanityThreshold) {
    const findPool: ItemId[] = isFirstForestEdgeInvestigation
      ? ['red_berry', 'whetstone', 'field_bandage', 'blue_berry', 'rotten_club']
      : ['red_berry', 'whetstone', 'field_bandage', 'blue_berry'];
    const found = findPool[Math.floor(normalizeUnitRoll(rng) * findPool.length)];
    const foundMat = matPool[Math.floor(normalizeUnitRoll(rng) * matPool.length)];
    next = grantItemToState(next, found, 1, rng).state;
    next = grantItemToState(next, foundMat, 1, rng).state;
    const def = ITEMS_CATALOG[found];
    const matDef = ITEMS_CATALOG[foundMat];
    gainMsgZh = `凭借清醒洞察，你发现了隐藏的[[${def.name.zh}]]、[[${matDef.name.zh}]]与 6 枚金币。`;
    gainMsgEn = `Clear senses reveal a hidden [[${def.name.en}]], [[${matDef.name.en}]], and 6 Gold.`;
    next = { ...next, gold: next.gold + 6 };
    if (!nextWorld.chartedNodes[next.currentNodeId]) {
      nextWorld = {
        ...nextWorld,
        chartedNodes: {
          ...nextWorld.chartedNodes,
          [next.currentNodeId]: {
            discoveredAtGen: next.generation,
            note: MAP_NODES[next.currentNodeId].name,
          },
        },
      };
    }
  } else if (next.sanity < RESOURCE_CONFIG.lowSanityThreshold) {
    const hasValidNyxCompanion =
      next.companion?.npcId === 'nyx' &&
      next.companion.ability === 'darkkin_insight' &&
      !next.slainNpcIdsThisRun.includes('nyx') &&
      !nextWorld.slainUniqueNpcIds.includes('nyx');

    if (hasValidNyxCompanion) {
      const nyxBonusPool: ItemId[] = ['blue_berry', 'field_bandage', 'whetstone', 'mana_elixir'];
      const bonusItem = nyxBonusPool[Math.floor(normalizeUnitRoll(rng) * nyxBonusPool.length)];
      next = grantItemToState(next, 'unknown_tuber', 1, rng).state;
      const bonusGrant = grantItemToState(next, bonusItem, 1, rng);
      next = { ...bonusGrant.state, gold: bonusGrant.state.gold + 5 };
      const bonusDef = ITEMS_CATALOG[bonusGrant.grantedIds[0]];
      gainMsgZh = `同行者【${next.companion!.name.zh}】替你挡住雾中低语（免除理智损耗），除[[不知名块根]]外还在暗影缝隙中寻得[[${bonusDef.name.zh}]]与 5 枚金币（低理智仍无法测绘新地图）。`;
      gainMsgEn = `Companion [${next.companion!.name.en}] shields your mind from the whispers (no Sanity loss), uncovering an [[Unknown Tuber]], [[${bonusDef.name.en}]], and 5 Gold (charting still blocked at low Sanity).`;
    } else {
      next = grantItemToState(next, 'unknown_tuber', 1, rng).state;
      next = applySanityDelta(next, -4);
      gainMsgZh = '雾中的低语扰乱了判断，你只摸到一块[[不知名块根]]，且未能记录新地图。';
      gainMsgEn = 'Whispers blur your sight; you unearth an [[Unknown Tuber]] without charting.';
    }
  } else {
    const foundMat = matPool[Math.floor(normalizeUnitRoll(rng) * matPool.length)];
    next = grantItemToState(next, foundMat, 1, rng).state;
    const matDef = ITEMS_CATALOG[foundMat];
    next = { ...next, gold: next.gold + 5 };
    gainMsgZh = `你在雪砾下翻出 5 枚旧金币，并顺手采集到[[${matDef.name.zh}]]。`;
    gainMsgEn = `You uncover 5 old coins beneath the frost and gather [[${matDef.name.en}]].`;
  }

  // 丰饶探索法术：下次有效节点调查额外获得 1 份普通浆果（重复/失败调查不会到达此处）
  if (next.explorationSpellEffects?.abundanceActive) {
    const berryPool = EXPLORATION_SPELL_CONFIG.abundanceCommonBerryPool;
    const bonusBerry = berryPool[Math.floor(normalizeUnitRoll(rng) * berryPool.length)];
    const bonusGrant = grantItemToState(next, bonusBerry, 1, rng);
    next = {
      ...bonusGrant.state,
      explorationSpellEffects: {
        wildsBlessingMovesLeft: next.explorationSpellEffects.wildsBlessingMovesLeft ?? 0,
        abundanceActive: false,
        alchemyFreeCraftActive: next.explorationSpellEffects.alchemyFreeCraftActive ?? false,
        charmTradeDiscountActive: next.explorationSpellEffects.charmTradeDiscountActive ?? false,
      },
    };
    const bDef = ITEMS_CATALOG[bonusGrant.grantedIds[0]];
    gainMsgZh += ` 【丰饶】催生枝叶，额外采获[[${bDef.name.zh}]]！`;
    gainMsgEn += ` [Abundance] yields an extra [[${bDef.name.en}]]!`;
  }

  const ticked = applyActionTick(next, rng);
  next = ticked.state;
  if (next.hp <= 0) return finalizeDeathCheck(next, nextWorld, actionDeath, rng);

  next = {
    ...next,
    lastOutcome: {
      narrative: { zh: gainMsgZh, en: gainMsgEn },
      badges: buildOutcomeDeltaBadges(state, next),
      worldRemembered: false,
      wasDamage: next.hp < state.hp,
      turnStamp: nextTurn,
    },
  };

  return finalizeDeathCheck(next, nextWorld, { zh: '调查节点时力竭', en: 'Exhausted while investigating' }, rng);
}

export function staminaAfterRest(state: GameState) {
  return clamp(state.stamina + RESOURCE_CONFIG.restStaminaGain, 0, state.maxStamina);
}

/**
 * 在当前节点扎营休整（低理智 < 35 禁止睡眠）
 */
export function restAtCurrentNode(
  state: GameState,
  world: WorldHistory,
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory; error?: LocalizedText } {
  const stopped = interruptedAction(state, world, rng);
  if (stopped) return stopped;
  if (state.combat) return { state, world };
  if (state.sanity < RESOURCE_CONFIG.lowSanityThreshold) {
    return {
      state,
      world,
      error: {
        zh: `理智过低（${state.sanity} < ${RESOURCE_CONFIG.lowSanityThreshold}），噩梦与低语使你无法入眠！`,
        en: `Sanity too low (${state.sanity} < ${RESOURCE_CONFIG.lowSanityThreshold}): nightmares prevent sleep!`,
      },
    };
  }

  let next = state;
  const nextTurn = next.turn + 1;
  next = applyHpDelta(next, RESOURCE_CONFIG.restHpGain);
  next = applySanityDelta(next, RESOURCE_CONFIG.restSanityGain);
  next = {
    ...next,
    turn: nextTurn,
    stamina: staminaAfterRest(next),
    satiety: Math.max(0, next.satiety - RESOURCE_CONFIG.restSatietyCost),
  };

  const ticked = applyActionTick(next, rng);
  next = ticked.state;
  if (next.hp <= 0) return finalizeDeathCheck(next, world, actionDeath, rng);
  next = {
    ...next,
    lastOutcome: {
      narrative: {
        zh: `你在避风处短暂休整，恢复了 ${RESOURCE_CONFIG.restStaminaGain} 体力、${RESOURCE_CONFIG.restHpGain} 生命与些许理智。`,
        en: `Brief rest restores +${RESOURCE_CONFIG.restStaminaGain} Stamina, +${RESOURCE_CONFIG.restHpGain} HP, and Sanity.`,
      },
      badges: buildOutcomeDeltaBadges(state, next),
      worldRemembered: false,
      wasDamage: next.hp < state.hp,
      turnStamp: nextTurn,
    },
  };

  return finalizeDeathCheck(next, world, { zh: '在寒夜睡梦中冻僵', en: 'Froze in sleep' }, rng);
}

/**
 * 招募 / 解散同行者（按配置影响理智）
 */
export function recruitCompanion(state: GameState, npcId: string): GameState {
  if (!canAct(state)) return state;
  const npc = NPCS_CATALOG[npcId];
  if (!npc || !npc.companionAbility || !npc.abilityDesc) return state;
  let next = state;
  if (next.companion && next.companion.npcId !== npcId) {
    next = applySanityDelta(next, COMPANION_CONFIG.dismissSanityPenalty);
  }
  next = {
    ...next,
    companion: {
      npcId,
      name: npc.name,
      race: npc.race,
      ability: npc.companionAbility,
      abilityDesc: npc.abilityDesc,
    },
  };
  next = applySanityDelta(next, COMPANION_CONFIG.recruitSanityBonus);
  return next;
}

export function dismissCompanion(state: GameState): GameState {
  if (!canAct(state)) return state;
  if (!state.companion) return state;
  const compName = state.companion.name;
  let next: GameState = { ...state, companion: null };
  next = applySanityDelta(next, COMPANION_CONFIG.dismissSanityPenalty);
  return {
    ...next,
    lastOutcome: {
      narrative: {
        zh: `你与同行者【${compName.zh}】分道扬镳，独自迎向风雪（理智略微动摇）。`,
        en: `You part ways with [${compName.en}], facing the frost alone.`,
      },
      badges: [{ kind: 'sanity', label: { zh: '解散同伴', en: 'Dismissed Companion' }, tone: 'neutral' }],
      worldRemembered: false,
      wasDamage: false,
      turnStamp: next.turn + 1,
    },
  };
}

/**
 * 交易购买与出售
 */
function countInventoryQuantity(state: GameState, itemId: ItemId): number {
  let total = 0;
  for (const item of state.inventory) {
    if (item.itemId === itemId && item.quantity > 0) total += item.quantity;
  }
  return total;
}

function validateResolutionCosts(
  state: GameState,
  res: EventResolution
): LocalizedText | undefined {
  const requiredById = new Map<ItemId, number>();
  for (const id of res.removeItems ?? []) {
    requiredById.set(id, (requiredById.get(id) ?? 0) + 1);
  }
  for (const req of res.removeItemsExact ?? []) {
    if (req.quantity > 0) {
      requiredById.set(req.itemId, (requiredById.get(req.itemId) ?? 0) + req.quantity);
    }
  }
  for (const [id, needed] of requiredById.entries()) {
    if (countInventoryQuantity(state, id) < needed) {
      const def = ITEMS_CATALOG[id];
      return {
        zh: `物品不足：需要 ${needed} 份 ${def.name.zh}`,
        en: `Insufficient items: need ${needed}× ${def.name.en}`,
      };
    }
  }
  if (res.removeItemGroup && res.removeItemGroup.totalQuantity > 0) {
    const idSet = new Set(res.removeItemGroup.itemIds);
    const total = state.inventory.reduce(
      (sum, it) => (it.quantity > 0 && idSet.has(it.itemId) ? sum + it.quantity : sum),
      0
    );
    if (total < res.removeItemGroup.totalQuantity) {
      return {
        zh: `所需同类物品不足（需 ${res.removeItemGroup.totalQuantity} 份）`,
        en: `Insufficient grouped items (need ${res.removeItemGroup.totalQuantity})`,
      };
    }
  }
  if (res.consumeFireDurability && res.consumeFireDurability > 0) {
    const hasFire = state.inventory.some(
      (it) =>
        it.quantity > 0 &&
        ITEMS_CATALOG[it.itemId]?.isFireSource &&
        (it.durability ?? 0) >= res.consumeFireDurability!
    );
    if (!hasFire) {
      return {
        zh: `没有耐久足够的火源（需 ${res.consumeFireDurability} 点耐久）`,
        en: `No fire source with >= ${res.consumeFireDurability} durability`,
      };
    }
  }
  return undefined;
}

export function buyFromTradeSession(
  state: GameState,
  itemId: ItemId,
  rng: () => number = Math.random
): { state: GameState; error?: LocalizedText } {
  const res = buyFromTradeSessionWithWorld(state, undefined, itemId, rng);
  return res.error ? { state: res.state, error: res.error } : { state: res.state };
}

/**
 * 支持跨周目商路首件折扣消费的购买入口
 */
export function buyFromTradeSessionWithWorld(
  state: GameState,
  world: WorldHistory | undefined,
  itemId: ItemId,
  rng: () => number = Math.random
): { state: GameState; world?: WorldHistory; error?: LocalizedText } {
  if (!canAct(state) || !state.trade || state.trade.refusedReason || !tradeBelongsToRun(state, world)) {
    return world ? { state, world } : { state };
  }
  const offer = state.trade.offers.find((o) => o.itemId === itemId);
  if (!offer || offer.stock <= 0) return world ? { state, world } : { state };
  if (state.gold < offer.price) {
    return { state, ...(world ? { world } : {}), error: { zh: '金币不足', en: 'Not enough Gold' } };
  }
  if (state.trade.firstItemDiscountActive) {
    if (!world || getConsumableCaravanDiscountGen(world, state.generation) === null) {
      return {
        state,
        ...(world ? { world } : {}),
        error: {
          zh: '商路首件折扣已失效或已消费，请重新核验交易价格',
          en: 'Caravan first-item discount is no longer valid',
        },
      };
    }
  }

  if (state.trade.charmDiscountActive && !state.explorationSpellEffects?.charmTradeDiscountActive) {
    return {
      state,
      ...(world ? { world } : {}),
      error: {
        zh: '魅力法术折扣已消耗或失效，请重新核验交易价格',
        en: 'Charm spell discount is no longer active',
      },
    };
  }

  let next = { ...state, gold: state.gold - offer.price };
  const granted = grantItemToState(next, itemId, 1, rng);
  next = granted.state;

  const npcId = state.trade.npcId;
  const fac = state.trade.faction;
  const shop = currentEncounterShop(state);
  // 本次售出只计算一次余量，面板报价和同场库存使用同一个结果。
  const remainingStock = offer.stock - 1;
  if (shop) {
    next = { ...next, encounterShop: { ...shop, remaining: { ...shop.remaining, [itemId]: remainingStock } } };
  }
  const relBonus = 3;

  let nextWorld = world;
  let updatedTrade = {
    ...state.trade,
    offers: state.trade.offers.map((o) => (o.itemId === itemId ? { ...o, stock: remainingStock } : o)),
  };

  // 首件跨周目折扣仅生效一次：购买首件后立刻消费凭据并还原后续商品价格
  if (state.trade.firstItemDiscountActive && nextWorld) {
    const consumed = applyCaravanRelationAction(nextWorld, 'consume_discount', state.generation);
    if (!consumed.changed) {
      return {
        state,
        world,
        error: {
          zh: '商路首件折扣已失效或已消费，请重新核验交易价格',
          en: 'Caravan first-item discount is no longer valid',
        },
      };
    }
    nextWorld = consumed.world;
    const rebuilt = buildNpcTradeSession(npcId, {
      ...next,
      npcRelations: { ...next.npcRelations, [npcId]: (next.npcRelations[npcId] ?? 0) + relBonus },
      factionReputations: { ...next.factionReputations, [fac]: (next.factionReputations[fac] ?? 0) + 1 },
    }, nextWorld);
    const stockById = new Map(updatedTrade.offers.map((o) => [o.itemId, o.stock]));
    updatedTrade = {
      ...rebuilt,
      firstItemDiscountActive: false,
      offers: rebuilt.offers.map((o) => ({
        ...o,
        stock: stockById.get(o.itemId) ?? o.stock,
      })),
    };
  } else if (state.trade.charmDiscountActive) {
    // 魅力法术首件九折：购入首件后立即消费魅力效果并恢复后续商品价格
    next = {
      ...next,
      explorationSpellEffects: {
        wildsBlessingMovesLeft: next.explorationSpellEffects?.wildsBlessingMovesLeft ?? 0,
        abundanceActive: next.explorationSpellEffects?.abundanceActive ?? false,
        alchemyFreeCraftActive: next.explorationSpellEffects?.alchemyFreeCraftActive ?? false,
        charmTradeDiscountActive: false,
      },
    };
    const rebuilt = buildNpcTradeSession(npcId, {
      ...next,
      npcRelations: { ...next.npcRelations, [npcId]: (next.npcRelations[npcId] ?? 0) + relBonus },
      factionReputations: { ...next.factionReputations, [fac]: (next.factionReputations[fac] ?? 0) + 1 },
    }, nextWorld);
    const stockById = new Map(updatedTrade.offers.map((o) => [o.itemId, o.stock]));
    updatedTrade = {
      ...rebuilt,
      charmDiscountActive: false,
      offers: rebuilt.offers.map((o) => ({
        ...o,
        stock: stockById.get(o.itemId) ?? o.stock,
      })),
    };
  }

  next = {
    ...next,
    npcRelations: { ...next.npcRelations, [npcId]: (next.npcRelations[npcId] ?? 0) + relBonus },
    factionReputations: { ...next.factionReputations, [fac]: (next.factionReputations[fac] ?? 0) + 1 },
    tradeRevision: state.trade.revision + 1,
    trade: { ...updatedTrade, revision: state.trade.revision + 1 },
    lastOutcome: {
      narrative: {
        zh: `花费 ${offer.price} 金币购入了[[${ITEMS_CATALOG[granted.grantedIds[0]].name.zh}]]。`,
        en: `Bought [[${ITEMS_CATALOG[granted.grantedIds[0]].name.en}]] for ${offer.price} Gold.`,
      },
      badges: [{ kind: 'gold', label: { zh: `-${offer.price} 金币`, en: `-${offer.price} Gold` }, tone: 'neutral' }],
      worldRemembered: false,
      wasDamage: false,
      turnStamp: next.turn + 1,
    },
  };
  return nextWorld ? { state: next, world: nextWorld } : { state: next };
}

// 交易面板直接复用物品模块的同一函数。
export { computeItemSellPrice };

export function sellItemToTradeSession(state: GameState, instanceId: string, world?: WorldHistory): GameState {
  if (!canAct(state) || !state.trade || state.trade.refusedReason || !tradeBelongsToRun(state, world)) return state;
  const target = state.inventory.find(it => it.instanceId === instanceId);
  if (!target) return state;
  const sellPrice = computeItemSellPrice(target);
  if (!sellPrice) return state;
  const def = ITEMS_CATALOG[target.itemId];
  let next = discardInventoryItem(state, instanceId);
  next = {
    ...next,
    gold: next.gold + sellPrice,
    tradeRevision: state.trade.revision + 1,
    trade: { ...state.trade, revision: state.trade.revision + 1 },
    lastOutcome: {
      narrative: {
        zh: `以 ${sellPrice} 金币出售了[[${def.name.zh}]]。`,
        en: `Sold [[${def.name.en}]] for ${sellPrice} Gold.`,
      },
      badges: [{ kind: 'gold', label: { zh: `+${sellPrice} 金币`, en: `+${sellPrice} Gold` }, tone: 'amber' }],
      worldRemembered: false,
      wasDamage: false,
      turnStamp: next.turn + 1,
    },
  };
  return next;
}

export function closeTradeSession(state: GameState): GameState {
  if (!canAct(state) || !state.trade) return state;
  const encounterShop = state.encounterShop ?? recoverOpenShop(state);
  return { ...state, encounterShop, trade: null, tradeRevision: (state.tradeRevision ?? 0) + 1 };
}

/**
 * 执行事件选项（支持黑浆果随机选项、多选多事件、跨周目遗体搜刮、成长事件推进、进入战斗/交易、延迟事件）
 */
export function resolveEventChoice(
  state: GameState,
  world: WorldHistory,
  choiceId: string,
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory; error?: LocalizedText } {
  const stopped = interruptedAction(state, world, rng);
  if (stopped) return stopped;
  if (state.combat || state.trade) return { state, world };
  const event = GAME_EVENTS_MAP[state.currentEventId];
  if (!event) return { state, world };

  // 必须先验证原始请求，过期点击不能消费黑浆果或触发另一个选项。
  const choices = event.choices.map(choice => evaluateEventChoice(choice, state, world));
  const legal = choices.filter(({ availability }) => availability.visible && !availability.disabledReason);
  const requested = legal.find((entry) => entry.choice.id === choiceId);
  if (!requested) {
    return { state, world, error: choices.find((entry) => entry.choice.id === choiceId)?.availability.disabledReason };
  }
  const shop = currentEncounterShop(state);
  // 重新查看本次遭遇的商店是面板操作，不消耗黑浆果，也不再次结算交易事件。
  if (shop?.choiceId === choiceId) {
    const target = resolveChoiceEffect(event, requested.choice, state, world, rng).openTradeNpcId;
    if (target !== shop.npcId) return { state, world };
    return { state: { ...state, trade: buildNpcTradeSession(shop.npcId, state, world) }, world };
  }
  const randomize = state.statuses.randomizeNextChoice;
  const { choice } = randomize ? legal[Math.floor(rng() * legal.length)] : requested;
  let next = randomize
    ? { ...state, statuses: { ...state.statuses, randomizeNextChoice: false } }
    : state;

  // 消耗选项体力
  if ((choice.staminaCost ?? 0) > 0) {
    next = applyStaminaSpend(next, choice.staminaCost ?? 0);
  }

  const res: EventResolution = resolveChoiceEffect(event, choice, next, world, rng);
  // 动态选项也必须在扣费和写入事件凭据前复核交易对象。
  if (res.openTradeNpcId && isUniqueNpcSlain(res.openTradeNpcId, next, world)) return { state, world };
  // 请求其他选项时，黑浆果仍可能抽中已开过的商店。
  if (shop && choice.id === shop.choiceId && res.openTradeNpcId === shop.npcId) {
    return { state: { ...next, trade: buildNpcTradeSession(shop.npcId, next, world) }, world };
  }
  const costErr = validateResolutionCosts(next, res);
  if (costErr) {
    return { state, world, error: costErr };
  }
  const goldCost = Math.max(0, choice.goldCost ?? res.goldCost ?? 0);
  if (goldCost > 0) {
    if (next.gold < goldCost) {
      return { state, world, error: { zh: `需要 ${goldCost} 金币`, en: `Need ${goldCost} Gold` } };
    }
    next = { ...next, gold: next.gold - goldCost };
  }
  const manaCost = Math.max(0, choice.manaCost ?? res.manaCost ?? 0);
  if (manaCost > 0) {
    if (next.mana < manaCost) {
      return { state, world, error: { zh: `法力不足（需 ${manaCost}）`, en: `Need ${manaCost} Mana` } };
    }
    next = { ...next, mana: next.mana - manaCost };
  }

  const nextTurn = next.turn + 1;
  let nextWorld = world;
  const badges: DeltaBadge[] = [];

  if (res.maxHpDelta) {
    const nextMaxHp = Math.max(1, next.maxHp + res.maxHpDelta);
    next = { ...next, maxHp: nextMaxHp, hp: Math.min(next.hp, nextMaxHp) };
  }
  if (res.hpDelta) {
    next = applyHpDelta(next, res.hpDelta);
    if (next.hp <= 0) {
      return finalizeDeathCheck({ ...next, turn: nextTurn }, nextWorld, event.title, rng);
    }
    badges.push({
      kind: 'hp',
      label: { zh: `${res.hpDelta > 0 ? '+' : ''}${res.hpDelta} 生命`, en: `${res.hpDelta > 0 ? '+' : ''}${res.hpDelta} HP` },
      tone: res.hpDelta > 0 ? 'positive' : 'negative',
    });
  }
  const recorded = recordEventResolution(next, nextWorld, event, choice, {
    completedTurn: nextTurn,
    grantedMemoryFlag: res.addMemory?.flag,
    grantedWorldFlags: res.addWorldFlags,
  });
  next = recorded.state;
  nextWorld = recorded.world;
  if (res.staminaDelta) {
    next = { ...next, stamina: clamp(next.stamina + res.staminaDelta, 0, next.maxStamina) };
  }
  if (res.satietyDelta) {
    next = { ...next, satiety: clamp(next.satiety + res.satietyDelta, 0, next.maxSatiety) };
  }
  if (res.sanityDelta) {
    next = applySanityDelta(next, res.sanityDelta);
  }
  if (res.manaDelta) {
    next = { ...next, mana: clamp(next.mana + res.manaDelta, 0, next.maxMana) };
  }
  if (res.goldDelta) {
    next = { ...next, gold: Math.max(0, next.gold + res.goldDelta) };
    badges.push({
      kind: 'gold',
      label: { zh: `${res.goldDelta > 0 ? '+' : ''}${res.goldDelta} 金币`, en: `${res.goldDelta > 0 ? '+' : ''}${res.goldDelta} Gold` },
      tone: res.goldDelta > 0 ? 'amber' : 'neutral',
    });
  }
  if (res.wildsCallDelta) {
    next = {
      ...next,
      wildsCall: clamp(next.wildsCall + res.wildsCallDelta, 0, WILDS_CALL_CONFIG.maxWildsCall),
    };
  }
  if (res.baseCombatDelta) {
    next = { ...next, baseCombat: Math.max(1, next.baseCombat + res.baseCombatDelta) };
  }
  if (res.removeItems) {
    for (const id of res.removeItems) {
      next = consumeItemFromState(next, id, 1);
    }
  }
  if (res.removeItemsExact) {
    for (const req of res.removeItemsExact) {
      if (req.quantity > 0) {
        next = consumeItemFromState(next, req.itemId, req.quantity);
      }
    }
  }
  if (res.removeItemGroup && res.removeItemGroup.totalQuantity > 0) {
    let remainingGroup = res.removeItemGroup.totalQuantity;
    for (const id of res.removeItemGroup.itemIds) {
      if (remainingGroup <= 0) break;
      const available = countInventoryQuantity(next, id);
      if (available > 0) {
        const take = Math.min(available, remainingGroup);
        next = consumeItemFromState(next, id, take);
        remainingGroup -= take;
      }
    }
  }
  if (res.consumeFireDurability && res.consumeFireDurability > 0) {
    const cost = res.consumeFireDurability;
    const fireTarget = pickFireSourceInstance(next.inventory, cost, next.equippedWeaponInstanceId);
    if (fireTarget) {
      const nextFireDur = Math.max(0, (fireTarget.durability ?? 0) - cost);
      next = {
        ...next,
        inventory: next.inventory
          .map((it) =>
            it.instanceId === fireTarget.instanceId ? { ...it, durability: nextFireDur } : it
          )
          .filter((it) => !(it.itemId === 'pine_torch' && (it.durability ?? 0) <= 0)),
        equippedWeaponInstanceId:
          nextFireDur <= 0 && next.equippedWeaponInstanceId === fireTarget.instanceId
            ? null
            : next.equippedWeaponInstanceId,
      };
      badges.push({
        kind: 'item',
        label: { zh: `火源耐久 -${cost}`, en: `Fire Dur -${cost}` },
        tone: 'neutral',
      });
    }
  }
  if (res.inflictStatuses && res.inflictStatuses.length > 0) {
    for (const st of res.inflictStatuses) {
      if (st === 'poisoned') {
        if (next.statuses.poisonImmuneActions <= 0) {
          next = { ...next, statuses: { ...next.statuses, poisoned: true } };
          badges.push({ kind: 'status', label: { zh: '中毒', en: 'Poisoned' }, tone: 'negative' });
        } else {
          badges.push({
            kind: 'status',
            label: { zh: '免疫中毒', en: 'Poison Immune' },
            tone: 'positive',
          });
        }
      } else if (st === 'bleeding') {
        next = { ...next, statuses: { ...next.statuses, bleeding: true } };
        badges.push({ kind: 'status', label: { zh: '流血', en: 'Bleeding' }, tone: 'negative' });
      }
    }
  }
  if (res.addItems) {
    for (const id of res.addItems) {
      const granted = grantItemToState(next, id, 1, rng);
      next = granted.state;
      const gDef = ITEMS_CATALOG[granted.grantedIds[0]];
      badges.push({
        kind: 'item',
        label: { zh: `+${gDef.name.zh}`, en: `+${gDef.name.en}` },
        tone: 'positive',
      });
    }
  }
  if (res.unlockSpell && !next.knownSpells.includes(res.unlockSpell)) {
    next = { ...next, knownSpells: [...next.knownSpells, res.unlockSpell] };
  }
  if (res.removeModifierId) {
    next = {
      ...next,
      modifiers: next.modifiers.filter((m) => m.id !== res.removeModifierId),
    };
  }
  if (res.addModifierId) {
    const modDef = BLESSING_CURSE_CATALOG[res.addModifierId];
    if (modDef && !next.modifiers.some((m) => m.id === modDef.id)) {
      next = {
        ...next,
        modifiers: [
          ...next.modifiers,
          { id: modDef.id, kind: modDef.kind, remainingActions: modDef.defaultDuration },
        ],
      };
      badges.push({
        kind: 'status',
        label: { zh: modDef.nameZh, en: modDef.nameEn },
        tone: modDef.kind === 'blessing' ? 'positive' : 'negative',
      });
    }
  }
  if (res.incrementMushroomFeed) {
    const nextFeeds = next.growth.talkingMushroom.feeds + 1;
    next = {
      ...next,
      growth: {
        ...next.growth,
        talkingMushroom: {
          feeds: nextFeeds,
          rewarded: next.growth.talkingMushroom.rewarded || Boolean(res.grantPoisonSpore),
        },
      },
      hasToxicSpore: next.hasToxicSpore || Boolean(res.grantPoisonSpore),
    };
    if (res.grantPoisonSpore) {
      next = grantItemToState(next, 'toxic_spore_gland', 1, rng).state;
    }
  }
  if (res.incrementCursedBladeStudy) {
    const nextStudies = next.growth.cursedBlade.studies + 1;
    next = {
      ...next,
      growth: {
        ...next.growth,
        cursedBlade: {
          studies: nextStudies,
          rewarded: nextStudies >= STATUS_CONFIG.cursedBladeRequiredStudies,
        },
      },
    };
  }
  if (res.npcRelationDelta) {
    const { npcId, delta } = res.npcRelationDelta;
    next = {
      ...next,
      npcRelations: { ...next.npcRelations, [npcId]: (next.npcRelations[npcId] ?? 0) + delta },
    };
  }
  if (res.factionReputationDelta) {
    const { faction, delta } = res.factionReputationDelta;
    next = {
      ...next,
      factionReputations: {
        ...next.factionReputations,
        [faction]: (next.factionReputations[faction] ?? 0) + delta,
      },
    };
  }
  if (res.recruitCompanionNpcId) {
    next = recruitCompanion(next, res.recruitCompanionNpcId);
  }
  if (res.dismissCompanion) {
    next = dismissCompanion(next);
  }

  // 搜刮使用与触发相同的筛选。失败时返回原状态，体力、随机效果和物品均不结算。
  if (res.lootCorpseId) {
    const targetCorpse = nextWorld.corpses.find(
      (c) => c.nodeId === res.lootCorpseId && getAvailableCorpseItems(c).length > 0
    );
    if (!targetCorpse) {
      return { state, world, error: { zh: '没有可领取的遗物', en: 'No unclaimed relics' } };
    }
    const availableEntries = getAvailableCorpseItems(targetCorpse);
    const mergedTaken = new Set(targetCorpse.takenItemKeys ?? []);
    for (const entry of availableEntries) {
      const relic = entry.item;
      // 旧档仅存类型，按原先的一件默认物品兼容，永久标明无法还原的来源。
      const item: InventoryItem = typeof relic === 'string'
        ? { ...createInventoryItem(relic, 1, rng), legacyRecreated: true }
        : structuredClone(relic);
      if (next.inventory.some(existing => existing.instanceId === item.instanceId)) {
        return { state, world, error: { zh: '遗物实例已存在', en: 'Duplicate relic instance' } };
      }
      next = receiveInstance(next, item);
      mergedTaken.add(entry.key);
      const name = ITEMS_CATALOG[item.itemId].name;
      badges.push({
        kind: 'item',
        label: item.legacyRecreated
          ? { zh: `旧档重建 +${name.zh}（原属性未知）`, en: `Recreated +${name.en} (original stats unknown)` }
          : { zh: `遗物 +${name.zh}`, en: `Looted +${name.en}` },
        tone: 'amber',
      });
    }
    nextWorld = {
      ...nextWorld,
      corpses: nextWorld.corpses.map((c) =>
        c.id === targetCorpse.id
          ? { ...c, takenItemKeys: Array.from(mergedTaken), looted: true }
          : c
      ),
    };
  }

  // 真实前任遗体单件转移（如 E01）：保留实例全部属性并标记原物已被取走，绝不复制或凭空生成
  if (res.transferCorpseRelicFromNodes && res.transferCorpseRelicFromNodes.length > 0) {
    const nodeSet = new Set(res.transferCorpseRelicFromNodes);
    const candidates = nextWorld.corpses
      .filter((c) => {
        if (!nodeSet.has(c.nodeId) || c.looted) return false;
        const pastRun = nextWorld.pastRuns.find((r) => r.generation === c.generation);
        if (pastRun && pastRun.ending !== 'DEATH_NORMAL') return false;
        return getAvailableCorpseItems(c).length > 0;
      })
      .flatMap((c) =>
        getAvailableCorpseItems(c)
          .filter(
            (entry) =>
              typeof entry.item === 'string' ||
              !next.inventory.some((existing) => existing.instanceId === (entry.item as InventoryItem).instanceId)
          )
          .map((entry) => ({ corpse: c, entry }))
      );

    if (candidates.length > 0) {
      const picked = candidates[Math.floor(rng() * candidates.length)];
      const relic = picked.entry.item;
      const transferredItem: InventoryItem =
        typeof relic === 'string'
          ? { ...createInventoryItem(relic, 1, rng), legacyRecreated: true }
          : structuredClone(relic);
      next = receiveInstance(next, transferredItem);
      const nextTaken = Array.from(
        new Set([...(picked.corpse.takenItemKeys ?? []), picked.entry.key])
      );
      const nowLooted = nextTaken.length >= picked.corpse.items.length;
      nextWorld = {
        ...nextWorld,
        corpses: nextWorld.corpses.map((c) =>
          c.id === picked.corpse.id
            ? { ...c, takenItemKeys: nextTaken, looted: nowLooted }
            : c
        ),
      };
      const itemName = ITEMS_CATALOG[transferredItem.itemId].name;
      badges.push({
        kind: 'item',
        label: { zh: `前任遗物 +${itemName.zh}`, en: `Transferred Relic +${itemName.en}` },
        tone: 'amber',
      });
    }
  }

  if (res.ravenAction) {
    const applied = applyRavenRelationAction(nextWorld, res.ravenAction, next.generation);
    if (res.ravenAction === 'redeem_memory' && !applied.changed) {
      return {
        state,
        world,
        error: { zh: '没有可赎回的前任典当记忆', en: 'No pawned memory available to redeem' },
      };
    }
    nextWorld = applied.world;
  }
  const caravanActions = [
    ...(res.caravanAction ? [res.caravanAction] : []),
    ...(res.caravanActions ?? []),
  ];
  for (const action of caravanActions) {
    nextWorld = applyCaravanRelationAction(nextWorld, action, next.generation).world;
  }
  if (res.orchardAction) {
    const applied = applyOrchardRelationAction(nextWorld, res.orchardAction, next.generation);
    if (res.orchardAction === 'consume_gentle' && !applied.changed) {
      return {
        state,
        world,
        error: { zh: '当前未生效「温和果园」标记', en: 'No active Gentle Orchard state' },
      };
    }
    nextWorld = applied.world;
  }

  if (res.scheduleDelayedEvent) {
    next = {
      ...next,
      delayedEvents: [
        ...next.delayedEvents,
        {
          id: `delayed_${Date.now()}_${Math.random()}`,
          eventId: res.scheduleDelayedEvent.eventId,
          remainingActions: res.scheduleDelayedEvent.delayActions,
          sourceNote: res.scheduleDelayedEvent.sourceNote,
        },
      ],
    };
  }

  if (res.setWeather) {
    next = { ...next, weather: res.setWeather };
  }

  if (res.addMemory && !next.worldMemory.some((m) => m.flag === res.addMemory!.flag)) {
    next = {
      ...next,
      worldMemory: [
        ...next.worldMemory,
        { flag: res.addMemory.flag, label: res.addMemory.label, turn: nextTurn },
      ],
      lastHighlightedFlag: res.addMemory.flag,
    };
    badges.push({ kind: 'memory', label: { zh: '世界已铭记', en: 'World Remembered' }, tone: 'amber' });
  }

  next = { ...next, turn: nextTurn };

  if (res.triggerEnding) {
    next = {
      ...next,
      ending: res.triggerEnding,
      lastOutcome: {
        narrative: res.narrative,
        badges: buildOutcomeDeltaBadges(state, next, badges),
        worldRemembered: Boolean(res.addMemory),
        wasDamage: false,
        turnStamp: nextTurn,
      },
    };
    return finalizeDeathCheck(next, nextWorld, { zh: '抵达终局', en: 'Reached Finale' }, rng);
  }

  // 如果进入战斗或交易，暂停事件推进
  if (res.startCombatEnemyId) {
    const combatOpts =
      res.playerAssaultCombat === true || res.combatVictoryRewards
        ? {
            ...(res.playerAssaultCombat === true ? { initiatedByPlayerAssault: true } : {}),
            ...(res.combatVictoryRewards ? { combatVictoryRewards: res.combatVictoryRewards } : {}),
          }
        : undefined;
    const started = createCombatState(
      res.startCombatEnemyId,
      next,
      combatOpts
    );
    next = {
      ...started.nextState,
      lastOutcome: {
        narrative: res.narrative,
        badges: buildOutcomeDeltaBadges(state, started.nextState, badges),
        worldRemembered: Boolean(res.addMemory),
        wasDamage: started.nextState.hp < state.hp,
        turnStamp: nextTurn,
      },
    };
    return finalizeDeathCheck(next, nextWorld, { zh: '战败陨落', en: 'Slain in combat' }, rng);
  }

  if (res.openTradeNpcId) {
    const trade = buildNpcTradeSession(res.openTradeNpcId, next, nextWorld);
    next = {
      ...next,
      trade,
      encounterShop: snapshotShop(next, trade, choice.id),
      lastOutcome: {
        narrative: res.narrative,
        badges: buildOutcomeDeltaBadges(state, next, badges),
        worldRemembered: Boolean(res.addMemory),
        wasDamage: next.hp < state.hp,
        turnStamp: nextTurn,
      },
    };
    return { state: next, world: nextWorld };
  }

  // 普通事件选项推进 Tick
  const ticked = applyActionTick(next, rng);
  next = ticked.state;
  if (next.hp <= 0) return finalizeDeathCheck(next, nextWorld, actionDeath, rng);

  const finalBadges = buildOutcomeDeltaBadges(state, next, badges);

  // 多选多事件继续留在本事件内
  if (choice.stayInMultiEvent) {
    next = {
      ...next,
      lastOutcome: {
        narrative: res.narrative,
        badges: finalBadges,
        worldRemembered: Boolean(res.addMemory),
        wasDamage: next.hp < state.hp,
        turnStamp: nextTurn,
      },
    };
    return finalizeDeathCheck(next, nextWorld, { zh: '探索中力竭', en: 'Exhausted exploring' }, rng);
  }

  // 切换到下一事件
  next = {
    ...enterNextEvent(next, nextWorld, rng),
    lastOutcome: {
      narrative: res.narrative,
      badges: finalBadges,
      worldRemembered: Boolean(res.addMemory),
      wasDamage: next.hp < state.hp,
      turnStamp: nextTurn,
    },
  };

  return finalizeDeathCheck(next, nextWorld, { zh: '陨落于荒野途中', en: 'Lost in the wilds' }, rng);
}

/**
 * 构建供 combat.ts 使用的回调集合
 */
function createCombatCallbacks(rng: () => number): CombatTurnCallbacks {
  return {
    grantItem: (st, id) => grantItemToState(st, id, 1, rng).state,
    applySanityChange: (st, delta) => applySanityDelta(st, delta),
    applyStaminaSpend: (st, cost) => applyStaminaSpend(st, cost),
    recordWorldKill: (st, w, p) => recordWorldKill(st, w, p),
  };
}

export function performCombatAttack(
  state: GameState,
  world: WorldHistory,
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory; error?: LocalizedText } {
  const stopped = interruptedAction(state, world, rng);
  if (stopped) return stopped;
  if (!state.combat) return { state, world };
  const callbacks = createCombatCallbacks(rng);
  const res = executeCombatPhysicalAttack(state, world, callbacks, rng);
  if (res.state === state) return res;
  let next = { ...res.state, turn: res.state.turn + 1 };

  if (res.victoryNarrative) {
    const ticked = applyActionTick(next, rng);
    next = ticked.state;
    if (next.hp <= 0) return finalizeDeathCheck(next, res.world, actionDeath, rng);
    next = {
      ...enterNextEvent(next, res.world, rng),
      lastOutcome: {
        narrative: res.victoryNarrative,
        badges: [{ kind: 'status', label: { zh: '战斗胜利', en: 'Victory' }, tone: 'positive' }],
        worldRemembered: false,
        wasDamage: false,
        turnStamp: next.turn,
      },
    };
  }
  return finalizeDeathCheck(next, res.world, { zh: '死于荒野厮杀', en: 'Killed in battle' }, rng);
}

/**
 * V0.4.0 Phase 2 Batch 3：非战斗探索/经济法术可用性校验（禁止无收益重复施放刷新）
 */
export function explorationSpellAvailability(
  state: GameState,
  spellId: SpellId
): { canCast: boolean; disabledReason?: LocalizedText } {
  const spell = SPELLS_CATALOG[spellId];
  if (!spell || !spell.explorationEffect || !spell.usableOutOfCombat) {
    return {
      canCast: false,
      disabledReason: { zh: '该法术不可在非战斗探索界面施放', en: 'Cannot cast this spell out of combat' },
    };
  }
  if (!canAct(state)) {
    return { canCast: false, disabledReason: { zh: '当前无法行动', en: 'Cannot act right now' } };
  }
  if (state.combat) {
    return {
      canCast: false,
      disabledReason: { zh: '战斗中无法施放探索/经济法术', en: 'Cannot cast exploration spells in combat' },
    };
  }
  if (!state.knownSpells.includes(spellId)) {
    return { canCast: false, disabledReason: { zh: '尚未掌握该法术', en: 'Spell not learned' } };
  }
  const fx = state.explorationSpellEffects;
  if (spell.explorationEffect === 'wilds_blessing') {
    if ((fx?.wildsBlessingMovesLeft ?? 0) > 0) {
      return {
        canCast: false,
        disabledReason: {
          zh: `荒野祝福生效中（余 ${fx!.wildsBlessingMovesLeft} 次），禁止重复施放刷新`,
          en: `Wilds Blessing active (${fx!.wildsBlessingMovesLeft} moves left); cannot refresh`,
        },
      };
    }
    const curNode = MAP_NODES[state.currentNodeId];
    if (!curNode || curNode.connections.length === 0) {
      return { canCast: false, disabledReason: { zh: '当前位置无可达移动目标', en: 'No connected destination' } };
    }
  } else if (spell.explorationEffect === 'abundance') {
    if (fx?.abundanceActive) {
      return {
        canCast: false,
        disabledReason: { zh: '丰饶已生效，禁止重复施放', en: 'Abundance is already active' },
      };
    }
    if (state.investigatedNodeIds.length >= MAP_NODE_LIST.length) {
      return {
        canCast: false,
        disabledReason: { zh: '全图节点已调查完毕，丰饶无收益', en: 'All nodes already investigated' },
      };
    }
  } else if (spell.explorationEffect === 'alchemy') {
    if (fx?.alchemyFreeCraftActive) {
      return {
        canCast: false,
        disabledReason: { zh: '炼金术已生效，禁止重复施放', en: 'Alchemy is already active' },
      };
    }
  } else if (spell.explorationEffect === 'charm') {
    if (fx?.charmTradeDiscountActive) {
      return {
        canCast: false,
        disabledReason: { zh: '魅力已生效，禁止重复施放', en: 'Charm is already active' },
      };
    }
  }
  if (state.mana < spell.manaCost) {
    return {
      canCast: false,
      disabledReason: { zh: `法力不足（需要 ${spell.manaCost}）`, en: `Need ${spell.manaCost} Mana` },
    };
  }
  return { canCast: true };
}

/**
 * V0.4.0 Phase 2 Batch 3：非战斗探索/经济法术施放入口（荒野祝福/丰饶/炼金术/魅力）
 */
export function castExplorationSpell(
  state: GameState,
  world: WorldHistory,
  spellId: SpellId,
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory; error?: LocalizedText } {
  const stopped = interruptedAction(state, world, rng);
  if (stopped) return stopped;
  const avail = explorationSpellAvailability(state, spellId);
  if (!avail.canCast) {
    return { state, world, error: avail.disabledReason };
  }
  const spell = SPELLS_CATALOG[spellId];
  const prevFx = state.explorationSpellEffects ?? {
    wildsBlessingMovesLeft: 0,
    abundanceActive: false,
    alchemyFreeCraftActive: false,
    charmTradeDiscountActive: false,
  };
  let next: GameState = {
    ...state,
    mana: Math.max(0, state.mana - spell.manaCost),
    explorationSpellEffects: { ...prevFx },
  };
  next = applySanityDelta(next, spell.sanityDeltaOnCast);

  let msgZh = '';
  let msgEn = '';
  if (spell.explorationEffect === 'wilds_blessing') {
    next.explorationSpellEffects!.wildsBlessingMovesLeft = EXPLORATION_SPELL_CONFIG.wildsBlessingMoves;
    msgZh = `你施放【荒野祝福】：接下来 ${EXPLORATION_SPELL_CONFIG.wildsBlessingMoves} 次有效移动体力消耗 -${EXPLORATION_SPELL_CONFIG.wildsBlessingMoveDiscount}（最低 0）。`;
    msgEn = `Cast [Wilds Blessing]: next ${EXPLORATION_SPELL_CONFIG.wildsBlessingMoves} valid moves cost -${EXPLORATION_SPELL_CONFIG.wildsBlessingMoveDiscount} Stamina (min 0).`;
  } else if (spell.explorationEffect === 'abundance') {
    next.explorationSpellEffects!.abundanceActive = true;
    msgZh = '你施放【丰饶】：下一次有效节点调查将额外获得 1 份普通浆果。';
    msgEn = 'Cast [Abundance]: your next valid node investigation will yield +1 extra common berry.';
  } else if (spell.explorationEffect === 'alchemy') {
    next.explorationSpellEffects!.alchemyFreeCraftActive = true;
    msgZh = '你施放【炼金术】：下一次需耗体力的成功炼金将免除体力消耗（不免材料）。';
    msgEn = 'Cast [Alchemy]: your next stamina-costing successful alchemy brew will cost 0 Stamina.';
  } else if (spell.explorationEffect === 'charm') {
    next.explorationSpellEffects!.charmTradeDiscountActive = true;
    msgZh = '你施放【魅力】：下一次非敌对交易首件商品享九折（与现有折扣择优不叠加，不绕过通缉/销账）。';
    msgEn = 'Cast [Charm]: 10% off the first item in your next non-hostile trade (uses best discount without stacking).';
    // 若当前已打开非敌对交易会话，即时重算报价并保留库存
    if (next.trade && !next.trade.refusedReason && tradeBelongsToRun(next, world)) {
      const rebuilt = buildNpcTradeSession(next.trade.npcId, next, world);
      const stockById = new Map(next.trade.offers.map((o) => [o.itemId, o.stock]));
      next = {
        ...next,
        trade: {
          ...rebuilt,
          offers: rebuilt.offers.map((o) => ({
            ...o,
            stock: stockById.get(o.itemId) ?? o.stock,
          })),
        },
      };
    }
  }

  next = {
    ...next,
    lastOutcome: {
      narrative: { zh: msgZh, en: msgEn },
      badges: buildOutcomeDeltaBadges(state, next),
      worldRemembered: false,
      wasDamage: false,
      turnStamp: next.turn,
    },
  };
  return { state: next, world };
}

export function performCombatSpell(
  state: GameState,
  world: WorldHistory,
  spellId: SpellId,
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory } {
  const stopped = interruptedAction(state, world, rng);
  if (stopped) return stopped;
  if (!state.combat) return { state, world };
  const callbacks = createCombatCallbacks(rng);
  const res = executeCombatSpell(state, world, spellId, callbacks, rng);
  if (res.state === state) return res;
  let next = { ...res.state, turn: res.state.turn + 1 };

  if (res.victoryNarrative) {
    const ticked = applyActionTick(next, rng);
    next = ticked.state;
    if (next.hp <= 0) return finalizeDeathCheck(next, res.world, actionDeath, rng);
    next = {
      ...enterNextEvent(next, res.world, rng),
      lastOutcome: {
        narrative: res.victoryNarrative,
        badges: [{ kind: 'status', label: { zh: '法术制胜', en: 'Spell Victory' }, tone: 'positive' }],
        worldRemembered: false,
        wasDamage: false,
        turnStamp: next.turn,
      },
    };
  }
  return finalizeDeathCheck(next, res.world, { zh: '死于法术反噬或敌袭', en: 'Perished in arcane battle' }, rng);
}

export function attemptCombatRetreat(
  state: GameState,
  world: WorldHistory,
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory; error?: LocalizedText } {
  const stopped = interruptedAction(state, world, rng);
  if (stopped) return stopped;
  if (!state.combat) return { state, world };
  const preview = computeRetreatPreview(state);
  if (!preview.canRetreat) return { state, world, error: preview.disabledReason };
  const change = preview.staminaDelta > 0 ? `+${preview.staminaDelta}` : preview.staminaDelta;

  let next = applyStaminaSpend(state, COMBAT_CONFIG.retreatStaminaCost);
  const enemyName = state.combat.enemyName;
  const lostMonkeyGold = Math.max(0, state.combat.monkeyStolenGold ?? 0);
  next = settleCombatExitModifiers(next);
  next = { ...next, combat: null, turn: next.turn + 1 };
  const ticked = applyActionTick(next, rng);
  next = ticked.state;
  if (next.hp <= 0) return finalizeDeathCheck(next, world, actionDeath, rng);

  const lostGoldZh = lostMonkeyGold > 0 ? `（未能追回被猴子藏起的 ${lostMonkeyGold} 金币）` : '';
  const lostGoldEn = lostMonkeyGold > 0 ? ` (lost ${lostMonkeyGold} Gold stashed by the monkey)` : '';
  next = {
    ...enterNextEvent(next, world, rng),
    lastOutcome: {
      narrative: {
        zh: `你甩开【${enemyName.zh}】撤出战场，喘息着退回安全距离${lostGoldZh}。`,
        en: `You disengage from [${enemyName.en}] and catch your breath${lostGoldEn}.`,
      },
      badges: [{ kind: 'stamina', label: { zh: `撤退 ${change} 体力`, en: `Retreat ${change}` }, tone: 'neutral' }],
      worldRemembered: false,
      wasDamage: false,
      turnStamp: next.turn,
    },
  };
  return finalizeDeathCheck(next, world, { zh: '撤退时力竭身亡', en: 'Exhausted while retreating' }, rng);
}

/** 网络响应只提供叙事与意图。基于当前角色重新裁定，不信任响应中的 delta。 */
export function resolveImproviseResponse(
  state: GameState, world: WorldHistory, rawInput: string, response: unknown,
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory; error?: LocalizedText } {
  const stopped = interruptedAction(state, world, rng);
  if (stopped) return stopped;
  const ai = parseImproviseAiPayload(
    response && typeof response === 'object' && 'ai' in response ? response.ai : null
  );
  if (!ai) {
    return { state, world, error: { zh: '无法解析叙事响应', en: 'Invalid narrative response' } };
  }
  const delta = computeDeterministicImproviseOutcome({
    rawInput, ai,
    realInventoryIds: state.inventory.filter(item => item.quantity > 0).map(item => item.itemId),
    weather: state.weather, baseCombat: state.baseCombat, wildsCall: state.wildsCall,
  });
  return applyAiImproviseOutcome(state, world, {
    narrative: ai.short_narrative,
    riskTier: delta.effectiveRiskTier,
    hpDelta: delta.hpDelta,
    staminaCost: delta.staminaCost,
    goldDelta: delta.goldDelta,
    advanceTurn: delta.advanceTurn,
  }, rng);
}

/** 仅结算引擎裁定的行动成本。旧接口的金币、标记与回声字段一律忽略。 */
export function applyAiImproviseOutcome(
  state: GameState,
  world: WorldHistory,
  payload: {
    narrative: string;
    riskTier: 'low' | 'medium' | 'high' | 'absurd';
    hpDelta: number;
    staminaCost: number;
    goldDelta: number;
    grantedFlag?: string | null;
    worldEchoNote?: string | null;
    advanceTurn: boolean;
  },
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory; error?: LocalizedText } {
  const stopped = interruptedAction(state, world, rng);
  if (stopped) return stopped;
  if (state.combat || state.trade) return { state, world };
  if (!payload || typeof payload.narrative !== 'string' || !payload.narrative.trim() ||
      !VALID_RISK_TIERS.has(payload.riskTier) || typeof payload.advanceTurn !== 'boolean' ||
      !Number.isFinite(payload.hpDelta) || payload.hpDelta > 0 || payload.staminaCost <= 0) {
    return { state, world, error: { zh: '无效的行动结算', en: 'Invalid action outcome' } };
  }
  const error = actionStaminaError(state, payload.staminaCost);
  if (error) return { state, world, error };

  let next = applyStaminaSpend(state, payload.staminaCost);
  next = applyHpDelta(next, payload.hpDelta);
  next = { ...next, turn: next.turn + 1 };
  if (next.hp <= 0) {
    return finalizeDeathCheck(next, world, { zh: '行动失算死于风雪', en: 'Perished during improvised action' }, rng);
  }

  const ticked = applyActionTick(next, rng);
  next = ticked.state;
  if (next.hp <= 0) return finalizeDeathCheck(next, world, actionDeath, rng);

  if (payload.advanceTurn && !next.combat) {
    next = enterNextEvent(next, world, rng);
  }

  next = {
    ...next,
    lastOutcome: {
      narrative: { zh: payload.narrative, en: payload.narrative },
      badges: [
        ...(payload.hpDelta !== 0
          ? [{
              kind: 'hp' as const,
              label: { zh: `${payload.hpDelta > 0 ? '+' : ''}${payload.hpDelta} 生命`, en: `${payload.hpDelta > 0 ? '+' : ''}${payload.hpDelta} HP` },
              tone: (payload.hpDelta > 0 ? 'positive' : 'negative') as 'positive' | 'negative',
            }]
          : []),
      ],
      worldRemembered: false,
      wasDamage: payload.hpDelta < 0,
      turnStamp: next.turn,
    },
  };

  return finalizeDeathCheck(next, world, { zh: '行动失算死于风雪', en: 'Perished during improvised action' }, rng);
}

/**
 * 持久化助手：事务式原子提交局内快照与跨周目世界历史（同步核心，兼容既有测试）
 */
export function persistRunAndWorld(
  state: GameState,
  world: WorldHistory,
  options?: CommitOptions
): PersistResult {
  return commitRunAndWorld(state, world, options);
}

/**
 * 异步排他锁持久化入口（浏览器同源多标签页 Web Locks 串行化）
 */
export function persistRunAndWorldAsync(
  state: GameState,
  world: WorldHistory,
  options?: CommitOptions
): Promise<PersistResult> {
  return commitRunAndWorldAsync(state, world, options);
}

export { getEquippedWeapon, hasActiveToxicSpore, loadWorldHistory };

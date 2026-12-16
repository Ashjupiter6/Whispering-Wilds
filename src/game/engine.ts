import {
  BLESSING_CURSE_CATALOG,
  BLESSING_CURSE_PARAMS,
  COMBAT_CONFIG,
  COMPANION_CONFIG,
  CORPSE_CONFIG,
  REPUTATION_CONFIG,
  RESOURCE_CONFIG,
  STATUS_CONFIG,
  WILDS_CALL_CONFIG,
} from './config.ts';
import {
  createCombatState,
  executeCombatPhysicalAttack,
  executeCombatSpell,
  getEquippedWeapon,
  type CombatTurnCallbacks,
} from './combat.ts';
import { GAME_EVENTS, GAME_EVENTS_MAP } from './data/events.ts';
import { FLOWERS_CATALOG, RAFFLESIA_GRANTED_LANGUAGES } from './data/flowers.ts';
import {
  BASIC_RANDOM_FOODS,
  COOKING_RECIPES,
  FIELD_CRAFT_RECIPES,
  FOOD_EFFECTS,
  ITEMS_CATALOG,
  type FoodEffectDefinition,
} from './data/items.ts';
import { MAP_NODES } from './data/map.ts';
import {
  NPCS_CATALOG,
  RACE_LABELS,
  buildNpcTradeSession,
  resolveNpcDisplayName,
} from './data/npcs.ts';
import { pickOriginForGeneration } from './data/origins.ts';
import { SPELLS_CATALOG } from './data/spells.ts';
import {
  clearActiveRun,
  loadWorldHistory,
  saveActiveRun,
  saveWorldHistory,
} from './storage.ts';
import type {
  DeltaBadge,
  EndingType,
  EventChoice,
  EventResolution,
  FactionId,
  FlowerId,
  FoodId,
  GameEvent,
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
function makeInstanceId(itemId: ItemId): string {
  instanceSeq += 1;
  return `${itemId}_${Date.now().toString(36)}_${instanceSeq}`;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function isSoloShadowMeld(state: GameState): boolean {
  return state.flowerLanguage.permanent.includes('shadow_meld') && !state.companion;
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

export function grantItemToState(
  state: GameState,
  rawItemId: ItemId,
  count = 1,
  rng: () => number = Math.random
): { state: GameState; grantedIds: ItemId[]; replacedByEternal: boolean } {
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
    if (def.stackable) {
      const existingIdx = nextState.inventory.findIndex((it) => it.itemId === targetId);
      if (existingIdx >= 0) {
        const updated = nextState.inventory.map((it, idx) =>
          idx === existingIdx ? { ...it, quantity: it.quantity + 1 } : it
        );
        nextState = { ...nextState, inventory: updated };
      } else {
        nextState = {
          ...nextState,
          inventory: [...nextState.inventory, createInventoryItem(targetId, 1, rng)],
        };
      }
    } else {
      const newInst = createInventoryItem(targetId, 1, rng);
      const shouldAutoEquip =
        def.category === 'weapon' && nextState.equippedWeaponInstanceId === null;
      nextState = {
        ...nextState,
        inventory: [...nextState.inventory, newInst],
        equippedWeaponInstanceId: shouldAutoEquip
          ? newInst.instanceId
          : nextState.equippedWeaponInstanceId,
      };
    }

    // 获取咒刃：永久限制理智上限
    if (targetId === 'cursed_blade') {
      const nextCap = Math.max(
        RESOURCE_CONFIG.sanityMinCapFloor,
        nextState.maxSanity - STATUS_CONFIG.cursedBladeSanityCapPenalty
      );
      nextState = {
        ...nextState,
        maxSanity: nextCap,
        sanity: Math.min(nextState.sanity, nextCap),
      };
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
  };
}

export function applySanityDelta(
  state: GameState,
  rawDelta: number,
  options?: { bypassGuard?: boolean; fromTobacco?: boolean }
): GameState {
  if (rawDelta === 0) return state;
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

  // 理智再次达到满值时解除烟瘾（烟草自身回满那一刻不立即自解）
  let nextStatuses = state.statuses;
  if (!options?.fromTobacco && nextStatuses.nicotineAddiction && nextSanity >= state.maxSanity) {
    nextStatuses = {
      ...nextStatuses,
      nicotineAddiction: false,
      nicotineCountdown: 0,
    };
  }

  return {
    ...state,
    sanity: nextSanity,
    statuses: nextStatuses,
  };
}

/**
 * 统一生命变化（处理实际回血时触发雄壮效果）
 */
export function applyHpDelta(state: GameState, rawDelta: number): GameState {
  if (rawDelta === 0) return state;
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

/**
 * 统一体力消耗计算（处理轻盈、乏力、测绘师折扣、假花「颠倒」与暗裔「融入暗影」）
 */
export function computeEffectiveStaminaCost(
  state: GameState,
  baseCost: number,
  isMove = false
): number {
  if (baseCost <= 0) return 0;
  if (isSoloShadowMeld(state)) return 0;

  let cost = baseCost;
  if (isMove && state.companion?.ability === 'map_scout') {
    cost = Math.max(1, cost - COMPANION_CONFIG.cartographerMoveStaminaDiscount);
  }
  if (state.modifiers.some((m) => m.id === 'nimble')) {
    cost *= BLESSING_CURSE_PARAMS.nimbleStaminaFactor;
  }
  if (state.modifiers.some((m) => m.id === 'lethargy')) {
    cost *= BLESSING_CURSE_PARAMS.lethargyStaminaFactor;
  }
  return Math.max(1, Math.round(cost));
}

export function applyStaminaSpend(
  state: GameState,
  rawCost: number,
  isMove = false
): GameState {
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
  let state: GameState = {
    phase,
    ending: null,
    generation: world.generation,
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
    combat: null,
    trade: null,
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

/**
 * 校验某事件选项是否满足条件、是否隐藏、锁定原因（隐藏条件不泄密）
 */
export function evaluateChoiceAvailability(
  choice: EventChoice,
  state: GameState
): { visible: boolean; disabledReason?: LocalizedText } {
  const cond = choice.condition;
  const effectiveStaminaCost = computeEffectiveStaminaCost(state, choice.staminaCost ?? 0);

  if (cond) {
    const flags = new Set(state.worldMemory.map((m) => m.flag));
    if (cond.requiredFlagsAll?.some((f) => !flags.has(f))) {
      return { visible: false };
    }
    if (cond.excludedFlagsAny?.some((f) => flags.has(f))) {
      return { visible: false };
    }
    if (cond.hiddenIfUnmet) {
      if (cond.maxSanity !== undefined && state.sanity > cond.maxSanity) {
        return { visible: false };
      }
      if (cond.minSanity !== undefined && state.sanity < cond.minSanity) {
        return { visible: false };
      }
      if (
        cond.requiredItemsAny &&
        !cond.requiredItemsAny.some((id) => state.inventory.some((i) => i.itemId === id && i.quantity > 0))
      ) {
        return { visible: false };
      }
    }

    if (cond.forbidKillingAuraRace && state.killingAuraRaces.includes(cond.forbidKillingAuraRace)) {
      return {
        visible: true,
        disabledReason: {
          zh: `你身上有针对${RACE_LABELS[cond.forbidKillingAuraRace].zh}的杀戮气息`,
          en: `Blocked by killing aura (${RACE_LABELS[cond.forbidKillingAuraRace].en})`,
        },
      };
    }

    if (
      cond.minFactionReputation &&
      (state.factionReputations[cond.minFactionReputation.faction] ?? 0) <
        cond.minFactionReputation.value
    ) {
      return {
        visible: true,
        disabledReason: { zh: '阵营声誉不足', en: 'Insufficient faction reputation' },
      };
    }

    if (
      cond.minNpcRelation &&
      (state.npcRelations[cond.minNpcRelation.npcId] ?? 0) < cond.minNpcRelation.value
    ) {
      return {
        visible: true,
        disabledReason: { zh: 'NPC 关系不足', en: 'Insufficient NPC relation' },
      };
    }

    if (
      cond.requiredItemsAny &&
      !cond.requiredItemsAny.some((id) => state.inventory.some((i) => i.itemId === id && i.quantity > 0))
    ) {
      const namesZh = cond.requiredItemsAny.map((id) => ITEMS_CATALOG[id].name.zh).join(' / ');
      const namesEn = cond.requiredItemsAny.map((id) => ITEMS_CATALOG[id].name.en).join(' / ');
      return {
        visible: true,
        disabledReason: { zh: `需要: ${namesZh}`, en: `Requires: ${namesEn}` },
      };
    }

    if (cond.minGold !== undefined && state.gold < cond.minGold) {
      return {
        visible: true,
        disabledReason: { zh: `需要 ${cond.minGold} 金币`, en: `Need ${cond.minGold} Gold` },
      };
    }

    if (cond.minSanity !== undefined && state.sanity < cond.minSanity) {
      return {
        visible: true,
        disabledReason: {
          zh: `理智过低（需 >= ${cond.minSanity}）`,
          en: `Sanity too low (need >= ${cond.minSanity})`,
        },
      };
    }

    if (cond.maxSanity !== undefined && state.sanity > cond.maxSanity) {
      return {
        visible: true,
        disabledReason: {
          zh: `理智过高（需 <= ${cond.maxSanity}）`,
          en: `Sanity too high (need <= ${cond.maxSanity})`,
        },
      };
    }
  }

  if (choice.isSleepAction && state.sanity < RESOURCE_CONFIG.lowSanityThreshold) {
    return {
      visible: true,
      disabledReason: {
        zh: `低理智(${state.sanity}<${RESOURCE_CONFIG.lowSanityThreshold})无法正常入眠`,
        en: `Low Sanity (<${RESOURCE_CONFIG.lowSanityThreshold}): cannot sleep`,
      },
    };
  }

  // 若拥有假花「颠倒」或独行暗裔「融入暗影」，无需因体力门槛锁定
  const ignoresStaminaFloor =
    state.flowerLanguage.inversionActionsLeft > 0 || isSoloShadowMeld(state);
  if (!ignoresStaminaFloor && effectiveStaminaCost > 0 && state.stamina < effectiveStaminaCost) {
    return {
      visible: true,
      disabledReason: {
        zh: `体力不足（需 ${effectiveStaminaCost}，当前 ${state.stamina}）`,
        en: `Not enough Stamina (need ${effectiveStaminaCost})`,
      },
    };
  }

  return { visible: true };
}

/**
 * 判断玩家当前是否具备任何恢复体力的手段（食物、精力药剂、法术低语缝合、安全休息）
 */
export function hasAnyStaminaRecoveryOption(state: GameState): boolean {
  // 1. 背包里的食物（非反胃且满足理智）或精力药剂
  for (const item of state.inventory) {
    if (item.quantity <= 0) continue;
    const def = ITEMS_CATALOG[item.itemId];
    if (def.category === 'medicine' && (def.staminaRestore ?? 0) > 0) return true;
    if (def.category === 'food' && state.statuses.nauseaActions <= 0) {
      const fx = FOOD_EFFECTS[item.itemId as FoodId];
      if (!fx) continue;
      if (fx.requiresSanityBelow !== undefined && state.sanity >= fx.requiresSanityBelow) continue;
      if ((fx.staminaDelta ?? 0) > 0 || fx.staminaToFull || fx.restoreAllToFull) return true;
    }
  }
  // 2. 可施放的低语缝合
  if (
    state.knownSpells.includes('whisper_mend') &&
    state.mana >= SPELLS_CATALOG.whisper_mend.manaCost
  ) {
    return true;
  }
  // 3. 理智足够支持休息
  if (state.sanity >= RESOURCE_CONFIG.lowSanityThreshold) {
    return true;
  }
  return false;
}

/**
 * 判断玩家是否没有任何合法可执行的行动（既无法做当前事件选项、也无法移动/调查/休息，且无体恢手段）
 */
export function canPerformAnyStaminaAction(state: GameState): boolean {
  if (state.combat) return true;
  if (state.sanity >= RESOURCE_CONFIG.lowSanityThreshold) return true; // 可睡眠/休息

  const ev = GAME_EVENTS_MAP[state.currentEventId];
  if (ev) {
    for (const ch of ev.choices) {
      const av = evaluateChoiceAvailability(ch, state);
      if (av.visible && !av.disabledReason) return true;
    }
  }

  const moveCost = computeEffectiveStaminaCost(state, RESOURCE_CONFIG.moveStaminaCost, true);
  if (state.stamina >= moveCost || isSoloShadowMeld(state) || state.flowerLanguage.inversionActionsLeft > 0) {
    return true;
  }

  const invCost = computeEffectiveStaminaCost(state, RESOURCE_CONFIG.investigateStaminaCost);
  if (
    !state.investigatedNodeIds.includes(state.currentNodeId) &&
    state.stamina >= invCost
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
  params: { npcId?: string; isUniqueNpc?: boolean; race?: RaceId; faction?: FactionId }
): { state: GameState; world: WorldHistory; auraTriggered: boolean } {
  let nextState = state;
  let nextWorld = world;
  let auraTriggered = false;

  if (params.npcId) {
    const nextSlainThisRun = nextState.slainNpcIdsThisRun.includes(params.npcId)
      ? nextState.slainNpcIdsThisRun
      : [...nextState.slainNpcIdsThisRun, params.npcId];
    nextState = { ...nextState, slainNpcIdsThisRun: nextSlainThisRun };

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

  return { state: nextState, world: nextWorld, auraTriggered };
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
      hp: nextState.maxHp,
      stamina: nextState.maxStamina,
      satiety: nextState.maxSatiety,
      sanity: nextState.maxSanity,
      mana: nextState.maxMana,
    };
    notes.push({
      zh: '全部基础状态已恢复至满值！',
      en: 'All core resources restored to full!',
    });
  }

  if (fx.hpDelta) {
    nextState = applyHpDelta(nextState, fx.hpDelta);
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

  if (fx.sanityToFull) {
    nextState = {
      ...nextState,
      sanity: nextState.maxSanity,
    };
  } else if (fx.sanityDelta) {
    nextState = applySanityDelta(nextState, fx.sanityDelta);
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
        zh: `医师【${nextState.companion.name.zh}】及时施针调理，你使用烟草并未染上烟瘾。`,
        en: `Physician [${nextState.companion.name.en}] prevented Nicotine Addiction.`,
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
  const item = state.inventory.find((it) => it.instanceId === instanceId && it.quantity > 0);
  if (!item) return { state, world };
  const def = ITEMS_CATALOG[item.itemId];
  if (def.category !== 'food') return { state, world };

  const foodId = item.itemId as FoodId;
  const fx = FOOD_EFFECTS[foodId];

  if (state.statuses.nauseaActions > 0) {
    return {
      state,
      world,
      error: {
        zh: `处于【反胃】状态（剩余 ${state.statuses.nauseaActions} 次行动），暂时无法进食。`,
        en: `Nauseated (${state.statuses.nauseaActions} actions left): cannot eat now.`,
      },
    };
  }

  if (fx.requiresSanityBelow !== undefined && state.sanity >= fx.requiresSanityBelow) {
    return {
      state,
      world,
      error: {
        zh: `理智必须低于 ${fx.requiresSanityBelow} 才能食用【${def.name.zh}】。`,
        en: `Sanity must be below ${fx.requiresSanityBelow} to consume [${def.name.en}].`,
      },
    };
  }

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
 * 统一烹饪系统：消耗火把 1 点耐久 OR 消耗 50 点体力将生肉/野猪肉/麋鹿肉烤熟
 */
export function cookFoodWithMethod(
  state: GameState,
  world: WorldHistory,
  recipeId: string,
  method: 'torch' | 'stamina',
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory; error?: LocalizedText } {
  const recipe = COOKING_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { state, world };

  const hasRaw = state.inventory.some((it) => it.itemId === recipe.inputFood && it.quantity > 0);
  if (!hasRaw) {
    return { state, world, error: { zh: '缺少对应的生肉食材', en: 'Missing raw meat' } };
  }

  let nextState = state;
  if (method === 'torch') {
    const fireItem = nextState.inventory.find(
      (it) =>
        (it.itemId === 'pine_torch' || it.itemId === 'ember_blade') &&
        (it.durability ?? 0) >= STATUS_CONFIG.cookTorchDurabilityCost
    );
    if (!fireItem) {
      return {
        state,
        world,
        error: { zh: '没有耐久足够的松脂火把或火源', en: 'No torch/fire source with durability' },
      };
    }
    nextState = {
      ...nextState,
      inventory: nextState.inventory
        .map((it) =>
          it.instanceId === fireItem.instanceId
            ? { ...it, durability: (it.durability ?? 1) - STATUS_CONFIG.cookTorchDurabilityCost }
            : it
        )
        .filter((it) => !(it.itemId === 'pine_torch' && (it.durability ?? 0) <= 0)),
    };
  } else {
    const cost = computeEffectiveStaminaCost(nextState, STATUS_CONFIG.cookStaminaCost);
    if (
      !isSoloShadowMeld(nextState) &&
      nextState.flowerLanguage.inversionActionsLeft <= 0 &&
      nextState.stamina < cost
    ) {
      return {
        state,
        world,
        error: { zh: `体力不足（需要 ${cost}）`, en: `Need ${cost} Stamina` },
      };
    }
    nextState = applyStaminaSpend(nextState, STATUS_CONFIG.cookStaminaCost);
  }

  nextState = consumeItemFromState(nextState, recipe.inputFood, 1);
  const granted = grantItemToState(nextState, recipe.outputFood, 1, rng);
  nextState = granted.state;

  const outDef = ITEMS_CATALOG[granted.grantedIds[0]];
  nextState = {
    ...nextState,
    lastOutcome: {
      narrative: {
        zh: `你${method === 'torch' ? '点燃松脂火把' : '费力钻木生火'}烹制出了[[${outDef.name.zh}]]。`,
        en: `You cooked [[${outDef.name.en}]] using ${method === 'torch' ? 'torch durability' : '50 Stamina'}.`,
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
    nextState = consumeItemFromState(nextState, item.itemId, 1);
    const alreadyKnown = nextState.knownSpells.includes(def.grantsSpell);
    nextState = {
      ...nextState,
      knownSpells: alreadyKnown ? nextState.knownSpells : [...nextState.knownSpells, def.grantsSpell],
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
    return { state: nextState, world };
  }

  if (def.category !== 'medicine') {
    return { state, world };
  }

  nextState = consumeItemFromState(nextState, item.itemId, 1);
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
  if (def.curesPoison) {
    nextState = { ...nextState, statuses: { ...nextState.statuses, poisoned: false } };
  }
  if (def.curesBleeding) {
    nextState = { ...nextState, statuses: { ...nextState.statuses, bleeding: false } };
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
      wasDamage: false,
      turnStamp: nextState.turn + 1,
    },
  };

  return { state: nextState, world };
}

/**
 * 武器装备 / 修复 / 强化 / 丢弃
 */
export function equipWeapon(state: GameState, instanceId: string): GameState {
  const found = state.inventory.find((it) => it.instanceId === instanceId);
  if (!found || ITEMS_CATALOG[found.itemId].category !== 'weapon') return state;
  return { ...state, equippedWeaponInstanceId: instanceId };
}

export function repairWeaponWithWhetstone(
  state: GameState,
  weaponInstanceId: string
): { state: GameState; error?: LocalizedText } {
  const hasStone = state.inventory.some((it) => it.itemId === 'whetstone' && it.quantity > 0);
  if (!hasStone) return { state, error: { zh: '需要磨刀石', en: 'Need Whetstone' } };
  const target = state.inventory.find((it) => it.instanceId === weaponInstanceId);
  if (!target || ITEMS_CATALOG[target.itemId].category !== 'weapon') return { state };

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
      const maxD = it.maxDurability ?? 12;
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

export function discardInventoryItem(state: GameState, instanceId: string): GameState {
  const target = state.inventory.find((it) => it.instanceId === instanceId);
  if (!target) return state;
  const nextInv = state.inventory
    .map((it) =>
      it.instanceId === instanceId && it.quantity > 1
        ? { ...it, quantity: it.quantity - 1 }
        : it
    )
    .filter((it) => !(it.instanceId === instanceId && it.quantity <= 1));

  return {
    ...state,
    inventory: nextInv,
    equippedWeaponInstanceId:
      state.equippedWeaponInstanceId === instanceId &&
      !nextInv.some((it) => it.instanceId === instanceId)
        ? null
        : state.equippedWeaponInstanceId,
  };
}

export function craftFieldRecipe(
  state: GameState,
  recipeId: string,
  rng: () => number = Math.random
): GameState {
  const recipe = FIELD_CRAFT_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return state;
  const [ingA, ingB] = recipe.ingredients;
  const hasA = state.inventory.some((it) => it.itemId === ingA && it.quantity > 0);
  const hasB = state.inventory.some((it) => it.itemId === ingB && it.quantity > 0);
  if (!hasA || !hasB) return state;

  let next = consumeItemFromState(state, ingA, 1);
  next = consumeItemFromState(next, ingB, 1);
  const granted = grantItemToState(next, recipe.result, 1, rng);
  next = granted.state;
  const outDef = ITEMS_CATALOG[granted.grantedIds[0]];

  return {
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
  };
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
    tickNotes.push({ zh: '【流血】生命-1', en: '[Bleeding] -1 HP' });
  }

  // 5. 饱食度过低持续损失生命
  if (next.satiety === 0) {
    next = applyHpDelta(next, -RESOURCE_CONFIG.starvationZeroHpLoss);
    tickNotes.push({
      zh: `【饥饿濒危】生命-${RESOURCE_CONFIG.starvationZeroHpLoss}`,
      en: `[Starving] -${RESOURCE_CONFIG.starvationZeroHpLoss} HP`,
    });
  } else if (next.satiety <= RESOURCE_CONFIG.starvationMildThreshold) {
    next = applyHpDelta(next, -RESOURCE_CONFIG.starvationMildHpLoss);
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
      .map((m) => ({ ...m, remainingActions: m.remainingActions - 1 }))
      .filter((m) => m.remainingActions > 0),
    delayedEvents: next.delayedEvents.map((d) => ({
      ...d,
      remainingActions: Math.max(0, d.remainingActions - 1),
    })),
  };

  // 9. 荒野呼唤达到门槛时概率触发祝福或诅咒
  if (
    next.wildsCall >= WILDS_CALL_CONFIG.blessingCurseTriggerCallThreshold &&
    next.modifiers.length < 3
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
  if (state.phase === 'VICTORY' || state.phase === 'GAME_OVER') {
    return { state, world };
  }

  // 先检查是否已满足胜利结局
  if (state.ending === 'VICTORY_BEACON' || state.ending === 'VICTORY_COVENANT') {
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
    const carryPool: ItemId[] = [];
    for (const item of state.inventory) {
      if (item.quantity > 0) carryPool.push(item.itemId);
    }
    const shuffled = [...carryPool].sort(() => rng() - 0.5);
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
    const retained = shuffled.slice(0, keepCount);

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
        combat: null,
        trade: null,
        generatedCorpse: corpse,
      },
      world: nextWorld,
    };
  }

  // 检查是否触发特殊死亡「被荒野吞噬」（无任何可用体力行动且无可用恢复手段）
  if (!canPerformAnyStaminaAction(state) && !hasAnyStaminaRecoveryOption(state)) {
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
            zh: '你的体力彻底耗尽，手中既无可用食物药剂，理智与环境也不容再战或休眠。风雪合拢，你被荒野彻底吞噬，连一具遗体也未曾留下。',
            en: 'Exhausted with zero stamina actions or recovery left, the storm swallows you whole—leaving neither corpse nor relic behind.',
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
 * 为当前节点选取下一个事件（支持玫瑰魅力四射、延迟事件、前代未知遗体、高/低理智、荒野呼唤权重、低体力防卡档加权）
 */
export function selectNextEventForNode(
  state: GameState,
  world: WorldHistory,
  nodeId: string,
  rng: () => number = Math.random
): { eventId: string; state: GameState } {
  let nextState = state;
  const node = MAP_NODES[nodeId];

  // 1. 玫瑰花语「魅力四射」：下一次行动被替换为随机友好 NPC
  if (nextState.flowerLanguage.oneShot.replaceNextActionWithFriendlyNpc) {
    nextState = {
      ...nextState,
      flowerLanguage: {
        ...nextState.flowerLanguage,
        oneShot: {
          ...nextState.flowerLanguage.oneShot,
          replaceNextActionWithFriendlyNpc: false,
        },
      },
    };
    const friendlyNpcEvents = ['npc_erin_encounter', 'npc_lin_encounter', 'npc_kael_encounter', 'npc_marrow_encounter']
      .filter((evId) => {
        const npcId = GAME_EVENTS_MAP[evId]?.npcId;
        return !npcId || (!world.slainUniqueNpcIds.includes(npcId) && !nextState.slainNpcIdsThisRun.includes(npcId));
      });
    if (friendlyNpcEvents.length > 0) {
      const picked = friendlyNpcEvents[Math.floor(rng() * friendlyNpcEvents.length)];
      return { eventId: picked, state: nextState };
    }
  }

  // 2. 延迟触发事件到期（如雪人肉/雪绒花引来的雪人）
  const dueDelayed = nextState.delayedEvents.find((d) => d.remainingActions <= 0);
  if (dueDelayed) {
    nextState = {
      ...nextState,
      delayedEvents: nextState.delayedEvents.filter((d) => d.id !== dueDelayed.id),
    };
    return { eventId: dueDelayed.eventId, state: nextState };
  }

  // 3. 跨周目未知遗体事件（仅当前节点存在未搜刮遗体且玩家在当前局未忽略时）
  const unlootedCorpse = world.corpses.find(
    (c) => c.nodeId === nodeId && !c.looted && c.items.length > 0
  );
  if (unlootedCorpse && nextState.currentEventId !== 'history_unknown_corpse') {
    return { eventId: 'history_unknown_corpse', state: nextState };
  }

  // 4. 固定主线节点事件（未见过且节点指定，或核心终点节点）
  if (node?.mainStoryEventId) {
    if (
      nodeId === 'wilds_core' ||
      !nextState.seenUniqueEvents.includes(node.mainStoryEventId)
    ) {
      return { eventId: node.mainStoryEventId, state: nextState };
    }
  }

  // 5. 区域池加权抽取
  const eligible = GAME_EVENTS.filter((ev) => {
    if (ev.poolTags.includes('delayed_only') || ev.category === 'history') return false;
    if (ev.id === 'main_camp_departure' || ev.id === 'main_wilds_core_finale') return false;
    if (ev.unique && nextState.seenUniqueEvents.includes(ev.id)) return false;
    if (ev.minWildsCall !== undefined && nextState.wildsCall < ev.minWildsCall) return false;
    if (ev.maxWildsCall !== undefined && nextState.wildsCall > ev.maxWildsCall) return false;
    if (ev.minSanity !== undefined && nextState.sanity < ev.minSanity) return false;
    if (ev.maxSanity !== undefined && nextState.sanity > ev.maxSanity) return false;
    if (ev.npcId) {
      const npcDef = NPCS_CATALOG[ev.npcId];
      if (npcDef?.isUnique && (world.slainUniqueNpcIds.includes(ev.npcId) || nextState.slainNpcIdsThisRun.includes(ev.npcId))) {
        return false;
      }
    }
    if (ev.condition && !ev.condition(nextState)) return false;

    const tagMatch = node
      ? ev.poolTags.some((tag) => node.eventPoolTags.includes(tag))
      : true;
    return tagMatch || ev.id === 'growth_talking_mushroom' || ev.id === 'growth_cursed_blade';
  });

  if (eligible.length === 0) {
    return { eventId: 'event_forgotten_supply_cache', state: nextState };
  }

  const weighted = eligible.map((ev) => {
    let w = ev.priority;

    // 荒野呼唤影响高级/低级事件概率
    if (nextState.wildsCall >= WILDS_CALL_CONFIG.highTierCallThreshold) {
      const delta = nextState.wildsCall - WILDS_CALL_CONFIG.highTierCallThreshold;
      if (ev.priority >= 70) {
        w *= 1 + delta * WILDS_CALL_CONFIG.highTierWeightBonusPerPoint;
      } else {
        w *= Math.max(
          WILDS_CALL_CONFIG.minLowTierWeightFactor,
          1 - delta * WILDS_CALL_CONFIG.lowTierWeightPenaltyPerPoint
        );
      }
    }

    // 咒刃成长事件：理智越高再次遭遇的概率越高
    if (ev.id === 'growth_cursed_blade') {
      w *= 0.6 + (nextState.sanity / 100) * 1.4;
    }

    // 暗裔遗种「融入暗影」：提高遭遇暗裔 NPC 的概率
    if (
      nextState.flowerLanguage.permanent.includes('shadow_meld') &&
      (ev.npcId === 'nyx' || ev.npcId === 'darkkin_drifter')
    ) {
      w *= 2.4;
    }

    // 后台隐藏防卡档机制：体力较低时提高能恢复体力的事件出现概率
    if (
      nextState.stamina <= RESOURCE_CONFIG.antiSoftlockStaminaThreshold &&
      ev.providesStaminaRecovery
    ) {
      w *= RESOURCE_CONFIG.antiSoftlockWeightMultiplier;
    }

    // 避免连续原地重复同一非主线事件
    if (ev.id === nextState.currentEventId && eligible.length > 1) {
      w *= 0.15;
    }

    return { ev, w };
  });

  const totalW = weighted.reduce((acc, item) => acc + item.w, 0);
  let roll = rng() * totalW;
  for (const entry of weighted) {
    roll -= entry.w;
    if (roll <= 0) {
      return { eventId: entry.ev.id, state: nextState };
    }
  }
  return { eventId: weighted[0].ev.id, state: nextState };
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
  if (state.phase !== 'PLAYING' || state.combat) return { state, world };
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

  const picked = selectNextEventForNode(next, nextWorld, targetNodeId, rng);
  next = {
    ...picked.state,
    currentEventId: picked.eventId,
    seenUniqueEvents: picked.state.seenUniqueEvents.includes(picked.eventId)
      ? picked.state.seenUniqueEvents
      : [...picked.state.seenUniqueEvents, picked.eventId],
    lastOutcome: {
      narrative: {
        zh: `你跋涉抵达了【${target.name.zh}】${chartMsgZh}。`,
        en: `You arrive at [${target.name.en}]${chartMsgEn}.`,
      },
      badges: [
        { kind: 'stamina', label: { zh: `-${moveCost} 体力`, en: `-${moveCost} Stamina` }, tone: 'neutral' },
        ...(nextWildsCall > state.wildsCall
          ? [{ kind: 'wilds' as const, label: { zh: `荒野呼唤 ${nextWildsCall}`, en: `Wilds Call ${nextWildsCall}` }, tone: 'amber' as const }]
          : []),
      ],
      worldRemembered: false,
      wasDamage: false,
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
  if (state.phase !== 'PLAYING' || state.combat) return { state, world };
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
  const nextTurn = next.turn + 1;
  next = {
    ...next,
    turn: nextTurn,
    investigatedNodeIds: [...next.investigatedNodeIds, state.currentNodeId],
  };

  // 高理智更容易发现真实物品和测绘，低理智易有幻觉损耗但可能捡到奇特物
  let gainMsgZh = '';
  let gainMsgEn = '';
  let nextWorld = world;
  if (next.sanity >= RESOURCE_CONFIG.highSanityThreshold) {
    const findPool: ItemId[] = ['red_berry', 'whetstone', 'field_bandage', 'blue_berry'];
    const found = findPool[Math.floor(rng() * findPool.length)];
    next = grantItemToState(next, found, 1, rng).state;
    const def = ITEMS_CATALOG[found];
    gainMsgZh = `凭借清醒洞察，你发现了隐藏的[[${def.name.zh}]]与 6 枚金币。`;
    gainMsgEn = `Clear senses reveal a hidden [[${def.name.en}]] and 6 Gold.`;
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
    next = grantItemToState(next, 'unknown_tuber', 1, rng).state;
    next = applySanityDelta(next, -4);
    gainMsgZh = '雾中的低语扰乱了判断，你只摸到一块[[不知名块根]]，且未能记录新地图。';
    gainMsgEn = 'Whispers blur your sight; you unearth an [[Unknown Tuber]] without charting.';
  } else {
    next = { ...next, gold: next.gold + 5 };
    gainMsgZh = '你在雪砾下翻出 5 枚旧金币。';
    gainMsgEn = 'You uncover 5 old coins beneath the frost.';
  }

  const ticked = applyActionTick(next, rng);
  next = ticked.state;

  next = {
    ...next,
    lastOutcome: {
      narrative: { zh: gainMsgZh, en: gainMsgEn },
      badges: [{ kind: 'stamina', label: { zh: `-${cost} 体力`, en: `-${cost} Stamina` }, tone: 'neutral' }],
      worldRemembered: false,
      wasDamage: false,
      turnStamp: nextTurn,
    },
  };

  return finalizeDeathCheck(next, nextWorld, { zh: '调查节点时力竭', en: 'Exhausted while investigating' }, rng);
}

/**
 * 在当前节点扎营休整（低理智 < 35 禁止睡眠）
 */
export function restAtCurrentNode(
  state: GameState,
  world: WorldHistory,
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory; error?: LocalizedText } {
  if (state.phase !== 'PLAYING' || state.combat) return { state, world };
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
    stamina: clamp(next.stamina + RESOURCE_CONFIG.restStaminaGain, 0, next.maxStamina),
    satiety: Math.max(0, next.satiety - RESOURCE_CONFIG.restSatietyCost),
  };

  const ticked = applyActionTick(next, rng);
  next = ticked.state;
  next = {
    ...next,
    lastOutcome: {
      narrative: {
        zh: `你在避风处短暂休整，恢复了 ${RESOURCE_CONFIG.restStaminaGain} 体力、${RESOURCE_CONFIG.restHpGain} 生命与些许理智。`,
        en: `Brief rest restores +${RESOURCE_CONFIG.restStaminaGain} Stamina, +${RESOURCE_CONFIG.restHpGain} HP, and Sanity.`,
      },
      badges: [
        { kind: 'stamina', label: { zh: `+${RESOURCE_CONFIG.restStaminaGain} 体力`, en: `+${RESOURCE_CONFIG.restStaminaGain} Stamina` }, tone: 'positive' },
      ],
      worldRemembered: false,
      wasDamage: false,
      turnStamp: nextTurn,
    },
  };

  return finalizeDeathCheck(next, world, { zh: '在寒夜睡梦中冻僵', en: 'Froze in sleep' }, rng);
}

/**
 * 招募 / 解散同行者（按配置影响理智）
 */
export function recruitCompanion(state: GameState, npcId: string): GameState {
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
export function buyFromTradeSession(
  state: GameState,
  itemId: ItemId,
  rng: () => number = Math.random
): { state: GameState; error?: LocalizedText } {
  if (!state.trade || state.trade.refusedReason) return { state };
  const offer = state.trade.offers.find((o) => o.itemId === itemId);
  if (!offer || offer.stock <= 0) return { state };
  if (state.gold < offer.price) {
    return { state, error: { zh: '金币不足', en: 'Not enough Gold' } };
  }

  let next = { ...state, gold: state.gold - offer.price };
  const granted = grantItemToState(next, itemId, 1, rng);
  next = granted.state;

  const updatedOffers = state.trade.offers.map((o) =>
    o.itemId === itemId ? { ...o, stock: o.stock - 1 } : o
  );
  const relBonus = 3;
  const npcId = state.trade.npcId;
  const fac = state.trade.faction;

  next = {
    ...next,
    npcRelations: { ...next.npcRelations, [npcId]: (next.npcRelations[npcId] ?? 0) + relBonus },
    factionReputations: { ...next.factionReputations, [fac]: (next.factionReputations[fac] ?? 0) + 1 },
    trade: { ...state.trade, offers: updatedOffers },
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
  return { state: next };
}

export function sellItemToTradeSession(state: GameState, instanceId: string): GameState {
  if (!state.trade || state.trade.refusedReason) return state;
  const target = state.inventory.find((it) => it.instanceId === instanceId && it.quantity > 0);
  if (!target) return state;
  const def = ITEMS_CATALOG[target.itemId];
  const sellPrice = Math.max(1, Math.floor(def.basePrice * 0.55));
  let next = discardInventoryItem(state, instanceId);
  next = {
    ...next,
    gold: next.gold + sellPrice,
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
  return { ...state, trade: null };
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
  if (state.phase !== 'PLAYING' || state.combat) return { state, world };
  const event = GAME_EVENTS_MAP[state.currentEventId];
  if (!event) return { state, world };

  let next = state;
  let actualChoiceId = choiceId;

  // 黑浆果：下一次选择完全随机
  const legalChoices = event.choices.filter((c) => {
    const av = evaluateChoiceAvailability(c, next);
    return av.visible && !av.disabledReason;
  });
  if (next.statuses.randomizeNextChoice && legalChoices.length > 0) {
    const rand = legalChoices[Math.floor(rng() * legalChoices.length)];
    actualChoiceId = rand.id;
    next = {
      ...next,
      statuses: { ...next.statuses, randomizeNextChoice: false },
    };
  }

  const choice = event.choices.find((c) => c.id === actualChoiceId);
  if (!choice) return { state, world };

  const av = evaluateChoiceAvailability(choice, next);
  if (!av.visible || av.disabledReason) {
    return { state, world, error: av.disabledReason };
  }

  // 消耗选项体力
  if ((choice.staminaCost ?? 0) > 0) {
    next = applyStaminaSpend(next, choice.staminaCost ?? 0);
  }

  const res: EventResolution = choice.resolve(next);
  const nextTurn = next.turn + 1;
  let nextWorld = world;
  const badges: DeltaBadge[] = [];

  if (res.maxHpDelta) {
    const nextMaxHp = Math.max(1, next.maxHp + res.maxHpDelta);
    next = { ...next, maxHp: nextMaxHp, hp: Math.min(next.hp, nextMaxHp) };
  }
  if (res.hpDelta) {
    next = applyHpDelta(next, res.hpDelta);
    badges.push({
      kind: 'hp',
      label: { zh: `${res.hpDelta > 0 ? '+' : ''}${res.hpDelta} 生命`, en: `${res.hpDelta > 0 ? '+' : ''}${res.hpDelta} HP` },
      tone: res.hpDelta > 0 ? 'positive' : 'negative',
    });
  }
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

  // 搜刮前代未知遗体（标记已搜刮防复制物品）
  if (res.lootCorpseId) {
    const targetCorpse = nextWorld.corpses.find(
      (c) => c.nodeId === res.lootCorpseId && !c.looted
    );
    if (targetCorpse) {
      for (const itemId of targetCorpse.items) {
        const granted = grantItemToState(next, itemId, 1, rng);
        next = granted.state;
        const def = ITEMS_CATALOG[granted.grantedIds[0]];
        badges.push({
          kind: 'item',
          label: { zh: `遗物 +${def.name.zh}`, en: `Looted +${def.name.en}` },
          tone: 'amber',
        });
      }
      nextWorld = {
        ...nextWorld,
        corpses: nextWorld.corpses.map((c) =>
          c.id === targetCorpse.id ? { ...c, looted: true } : c
        ),
      };
    }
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
        badges,
        worldRemembered: Boolean(res.addMemory),
        wasDamage: false,
        turnStamp: nextTurn,
      },
    };
    return finalizeDeathCheck(next, nextWorld, { zh: '抵达终局', en: 'Reached Finale' }, rng);
  }

  // 如果进入战斗或交易，暂停事件推进
  if (res.startCombatEnemyId) {
    const started = createCombatState(res.startCombatEnemyId, next);
    next = {
      ...started.nextState,
      lastOutcome: {
        narrative: res.narrative,
        badges,
        worldRemembered: Boolean(res.addMemory),
        wasDamage: false,
        turnStamp: nextTurn,
      },
    };
    return finalizeDeathCheck(next, nextWorld, { zh: '战败陨落', en: 'Slain in combat' }, rng);
  }

  if (res.openTradeNpcId) {
    const trade = buildNpcTradeSession(res.openTradeNpcId, next);
    next = {
      ...next,
      trade,
      lastOutcome: {
        narrative: res.narrative,
        badges,
        worldRemembered: Boolean(res.addMemory),
        wasDamage: false,
        turnStamp: nextTurn,
      },
    };
    return { state: next, world: nextWorld };
  }

  // 普通事件选项推进 Tick
  const ticked = applyActionTick(next, rng);
  next = ticked.state;

  // 多选多事件继续留在本事件内
  if (choice.stayInMultiEvent) {
    const pickedList = next.multiEventPickedChoiceIds.includes(choice.id)
      ? next.multiEventPickedChoiceIds
      : [...next.multiEventPickedChoiceIds, choice.id];
    next = {
      ...next,
      multiEventPickedChoiceIds: pickedList,
      lastOutcome: {
        narrative: res.narrative,
        badges,
        worldRemembered: Boolean(res.addMemory),
        wasDamage: (res.hpDelta ?? 0) < 0,
        turnStamp: nextTurn,
      },
    };
    return finalizeDeathCheck(next, nextWorld, { zh: '探索中力竭', en: 'Exhausted exploring' }, rng);
  }

  // 切换到下一事件
  const picked = selectNextEventForNode(next, nextWorld, next.currentNodeId, rng);
  next = {
    ...picked.state,
    currentEventId: picked.eventId,
    multiEventPickedChoiceIds: [],
    seenUniqueEvents: picked.state.seenUniqueEvents.includes(picked.eventId)
      ? picked.state.seenUniqueEvents
      : [...picked.state.seenUniqueEvents, picked.eventId],
    lastOutcome: {
      narrative: res.narrative,
      badges,
      worldRemembered: Boolean(res.addMemory),
      wasDamage: (res.hpDelta ?? 0) < 0,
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
): { state: GameState; world: WorldHistory } {
  if (!state.combat) return { state, world };
  const callbacks = createCombatCallbacks(rng);
  const res = executeCombatPhysicalAttack(state, world, callbacks);
  let next = { ...res.state, turn: res.state.turn + 1 };

  if (res.victoryNarrative) {
    const ticked = applyActionTick(next, rng);
    next = ticked.state;
    const picked = selectNextEventForNode(next, res.world, next.currentNodeId, rng);
    next = {
      ...picked.state,
      currentEventId: picked.eventId,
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

export function performCombatSpell(
  state: GameState,
  world: WorldHistory,
  spellId: SpellId,
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory } {
  if (!state.combat) return { state, world };
  const callbacks = createCombatCallbacks(rng);
  const res = executeCombatSpell(state, world, spellId, callbacks);
  let next = { ...res.state, turn: res.state.turn + 1 };

  if (res.victoryNarrative) {
    const ticked = applyActionTick(next, rng);
    next = ticked.state;
    const picked = selectNextEventForNode(next, res.world, next.currentNodeId, rng);
    next = {
      ...picked.state,
      currentEventId: picked.eventId,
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
  if (!state.combat) return { state, world };
  const cost = computeEffectiveStaminaCost(state, COMBAT_CONFIG.retreatStaminaCost);
  if (
    !isSoloShadowMeld(state) &&
    state.flowerLanguage.inversionActionsLeft <= 0 &&
    state.stamina < cost
  ) {
    return { state, world, error: { zh: `体力不足以撤退（需要 ${cost}）`, en: `Need ${cost} Stamina to retreat` } };
  }

  let next = applyStaminaSpend(state, COMBAT_CONFIG.retreatStaminaCost);
  const enemyName = state.combat.enemyName;
  next = { ...next, combat: null, turn: next.turn + 1 };
  const ticked = applyActionTick(next, rng);
  next = ticked.state;

  const picked = selectNextEventForNode(next, world, next.currentNodeId, rng);
  next = {
    ...picked.state,
    currentEventId: picked.eventId,
    lastOutcome: {
      narrative: {
        zh: `你甩开【${enemyName.zh}】撤出战场，喘息着退回安全距离。`,
        en: `You disengage from [${enemyName.en}] and catch your breath.`,
      },
      badges: [{ kind: 'stamina', label: { zh: `撤退 -${cost} 体力`, en: `Retreat -${cost}` }, tone: 'neutral' }],
      worldRemembered: false,
      wasDamage: false,
      turnStamp: next.turn,
    },
  };
  return finalizeDeathCheck(next, world, { zh: '撤退时力竭身亡', en: 'Exhausted while retreating' }, rng);
}

/**
 * AI 自由行动引擎接管结算：
 * AI 只负责叙事和风险意图识别；伤害、体力、物品消耗和死亡全部由游戏引擎确定性结算。
 */
export function applyAiImproviseOutcome(
  state: GameState,
  world: WorldHistory,
  payload: {
    narrative: string;
    riskTier: 'low' | 'medium' | 'high' | 'absurd';
    hpDelta: number;
    staminaCost: number;
    goldDelta: number;
    grantedFlag: string | null;
    worldEchoNote: string | null;
    advanceTurn: boolean;
  },
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory } {
  let next = applyStaminaSpend(state, payload.staminaCost);
  next = applyHpDelta(next, payload.hpDelta);
  next = {
    ...next,
    gold: Math.max(0, next.gold + payload.goldDelta),
    turn: next.turn + 1,
  };

  if (payload.grantedFlag && payload.worldEchoNote) {
    if (!next.worldMemory.some((m) => m.flag === payload.grantedFlag)) {
      next = {
        ...next,
        worldMemory: [
          ...next.worldMemory,
          {
            flag: payload.grantedFlag,
            label: { zh: payload.worldEchoNote, en: payload.worldEchoNote },
            turn: next.turn,
          },
        ],
        lastHighlightedFlag: payload.grantedFlag,
      };
    }
  }

  const ticked = applyActionTick(next, rng);
  next = ticked.state;

  if (payload.advanceTurn && !next.combat) {
    const picked = selectNextEventForNode(next, world, next.currentNodeId, rng);
    next = {
      ...picked.state,
      currentEventId: picked.eventId,
    };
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
        ...(payload.goldDelta !== 0
          ? [{
              kind: 'gold' as const,
              label: { zh: `+${payload.goldDelta} 金币`, en: `+${payload.goldDelta} Gold` },
              tone: 'amber' as const,
            }]
          : []),
      ],
      worldRemembered: Boolean(payload.grantedFlag),
      wasDamage: payload.hpDelta < 0,
      turnStamp: next.turn,
    },
  };

  return finalizeDeathCheck(next, world, { zh: '行动失算死于风雪', en: 'Perished during improvised action' }, rng);
}

/**
 * 持久化助手：统一保存局内与跨周目世界历史
 */
export function persistRunAndWorld(state: GameState, world: WorldHistory): void {
  saveWorldHistory(world);
  if (state.phase === 'PLAYING') {
    saveActiveRun(state);
  } else if (state.phase === 'VICTORY' || state.phase === 'GAME_OVER') {
    clearActiveRun();
  }
}

export { getEquippedWeapon, loadWorldHistory };

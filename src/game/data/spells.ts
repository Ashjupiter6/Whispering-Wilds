import type { LocalizedText, SpellId } from '../types.ts';

export interface SpellDefinition {
  id: SpellId;
  name: LocalizedText;
  description: LocalizedText;
  manaCost: number;
  /** 负数为消耗理智，正数为成功后给予理智正反馈 */
  sanityDeltaOnCast: number;
  baseDamage?: number;
  healHp?: number;
  healStamina?: number;
  freezeTurns?: number;
  /** V0.4.0 Phase 2 削弱敌人后续反击（刷新不叠加，离场清除） */
  weakenEnemyCounters?: { count: number; atkReduction: number };
  /** V0.4.0 Phase 2 强化后续普攻伤害（刷新不叠加，离场清除） */
  empowerStrikes?: { count: number; bonusDamage: number };
  /** V0.4.0 Phase 2 本场累计抵挡反击伤害（刷新不叠加，离场清除，按最低 1 伤验证） */
  barrierAbsorb?: number;
  /** V0.4.0 Phase 2 是否造成火属性伤害（阻止树人当回合回血） */
  isFireDamage?: boolean;
  /** V0.4.0 Phase 2 Batch 2 是否解除流血 */
  curesBleeding?: boolean;
  /** V0.4.0 Phase 2 Batch 2 满血且无流血时拒用（如反转术式） */
  rejectIfFullHpAndNoBleed?: boolean;
  /** V0.4.0 Phase 2 Batch 2 低理智额外伤害（如暗蚀：理智 < 35 时 +4） */
  lowSanityBonusDamage?: { threshold: number; bonus: number };
  /** V0.4.0 Phase 2 Batch 2 躲开下一次反击（如影子） */
  dodgeNextCounter?: boolean;
  /** V0.4.0 Phase 2 Batch 2 使普通敌人本轮无法反击（如你是猪） */
  skipNormalEnemyCounterThisRound?: boolean;
  /** V0.4.0 Phase 2 Batch 2 冻结非首领敌人回合数（如暴风雪） */
  freezeNonBossTurns?: number;
  /** V0.4.0 Phase 2 Batch 2 多段独立法术伤害（如刀刃之舞 3×6，不触发武器击杀） */
  multiHitSpellDamage?: { hits: number; perHit: number };
  /** V0.4.0 Phase 2 Batch 2 需当前装备可用武器方可施放 */
  requiresUsableWeapon?: boolean;
  /** V0.4.0 Phase 2 Batch 2 每场战斗限施放一次 */
  oncePerCombat?: boolean;
  /** V0.4.0 Phase 2 Batch 3 非战斗探索/经济法术效果类型 */
  explorationEffect?: 'wilds_blessing' | 'abundance' | 'alchemy' | 'charm';
  usableInCombat: boolean;
  /** 是否可在非战斗探索事件或环境微操中调用（无独立野外自由施法面板） */
  usableOutOfCombat: boolean;
  maxSanityRequirement?: number;
}

/**
 * 独立法术库：伤害与效果独立计算，不直接继承武器攻击力。
 */
export const SPELLS_CATALOG: Record<SpellId, SpellDefinition> = {
  ember_bolt: {
    id: 'ember_bolt',
    name: { zh: '余烬弹', en: 'Ember Bolt' },
    description: {
      zh: '发射炽烈余烬弹，造成 12 点独立法术伤害（不继承武器攻击力），消耗 8 法力、5 理智。',
      en: 'Deals 12 independent spell damage (ignores weapon ATK). Costs 8 Mana, -5 Sanity.',
    },
    manaCost: 8,
    sanityDeltaOnCast: -5,
    baseDamage: 12,
    isFireDamage: true,
    usableInCombat: true,
    usableOutOfCombat: false,
  },
  frost_needle: {
    id: 'frost_needle',
    name: { zh: '霜针术', en: 'Frost Needle' },
    description: {
      zh: '凝聚冰晶射穿目标，造成 10 点法术伤害并冻结敌人 1 回合，消耗 10 法力、6 理智。',
      en: 'Deals 10 spell damage and freezes the enemy for 1 round. Costs 10 Mana, -6 Sanity.',
    },
    manaCost: 10,
    sanityDeltaOnCast: -6,
    baseDamage: 10,
    freezeTurns: 1,
    usableInCombat: true,
    usableOutOfCombat: false,
  },
  whisper_mend: {
    id: 'whisper_mend',
    name: { zh: '低语缝合', en: 'Whisper Mend' },
    description: {
      zh: '借低语之力缝合血肉，恢复 9 点生命与 15 点体力，消耗 10 法力、4 理智。',
      en: 'Restores +9 HP and +15 Stamina. Costs 10 Mana, -4 Sanity.',
    },
    manaCost: 10,
    sanityDeltaOnCast: -4,
    healHp: 9,
    healStamina: 15,
    usableInCombat: true,
    usableOutOfCombat: true,
  },
  lucid_ward: {
    id: 'lucid_ward',
    name: { zh: '清明结界', en: 'Lucid Ward' },
    description: {
      zh: '织就澄明屏障：造成 7 点法术伤害，并在成功后为你恢复 +8 理智，消耗 9 法力。',
      en: 'Deals 7 spell damage and grants +8 positive Sanity feedback. Costs 9 Mana.',
    },
    manaCost: 9,
    sanityDeltaOnCast: 8,
    baseDamage: 7,
    usableInCombat: true,
    usableOutOfCombat: true,
  },
  abyssal_gaze: {
    id: 'abyssal_gaze',
    name: { zh: '深渊凝视', en: 'Abyssal Gaze' },
    description: {
      zh: '【低理智专属】仅理智低于 55 时可施放，造成 22 点恐怖法术伤害，消耗 14 法力、10 理智。',
      en: '[Sanity < 55] Deals 22 massive spell damage. Costs 14 Mana, -10 Sanity.',
    },
    manaCost: 14,
    sanityDeltaOnCast: -10,
    baseDamage: 22,
    usableInCombat: true,
    usableOutOfCombat: false,
    maxSanityRequirement: 55,
  },
  weaken: {
    id: 'weaken',
    name: { zh: '乏力', en: 'Weaken' },
    description: {
      zh: '造成 6 点独立法术伤害，使敌人接下来 2 次反击各减 3 伤（最低 1 伤，刷新不叠加），消耗 6 法力。',
      en: 'Deals 6 spell damage and reduces enemy next 2 counters by 3 (min 1, refreshes without stacking). Costs 6 Mana.',
    },
    manaCost: 6,
    sanityDeltaOnCast: 0,
    baseDamage: 6,
    weakenEnemyCounters: { count: 2, atkReduction: 3 },
    usableInCombat: true,
    usableOutOfCombat: false,
  },
  empower: {
    id: 'empower',
    name: { zh: '强力', en: 'Empower' },
    description: {
      zh: '蓄积斗志：本场接下来 3 次普攻各 +5 伤害（刷新不叠加、离场清除），消耗 7 法力、1 理智。',
      en: 'Empowers your next 3 physical strikes in this combat by +5 damage each (refreshes without stacking). Costs 7 Mana, -1 Sanity.',
    },
    manaCost: 7,
    sanityDeltaOnCast: -1,
    empowerStrikes: { count: 3, bonusDamage: 5 },
    usableInCombat: true,
    usableOutOfCombat: false,
  },
  barrier: {
    id: 'barrier',
    name: { zh: '屏障', en: 'Barrier' },
    description: {
      zh: '展开寒霜护障：本场累计抵挡 12 点反击伤害（保留最低 1 伤，耗尽消失、不可叠加），消耗 8 法力。',
      en: 'Absorbs up to 12 cumulative counter damage this combat (min 1 hit damage, refreshes without stacking). Costs 8 Mana.',
    },
    manaCost: 8,
    sanityDeltaOnCast: 0,
    barrierAbsorb: 12,
    usableInCombat: true,
    usableOutOfCombat: false,
  },
  fireblast: {
    id: 'fireblast',
    name: { zh: '爆炎', en: 'Fireblast' },
    description: {
      zh: '轰出炽烈炎爆，造成 20 点独立火焰法术伤害（可阻止树人当回合回血），消耗 12 法力、3 理智。',
      en: 'Deals 20 independent fire spell damage (blocks Treant healing this round). Costs 12 Mana, -3 Sanity.',
    },
    manaCost: 12,
    sanityDeltaOnCast: -3,
    baseDamage: 20,
    isFireDamage: true,
    usableInCombat: true,
    usableOutOfCombat: false,
  },
  reverse_technique: {
    id: 'reverse_technique',
    name: { zh: '反转术式', en: 'Reverse Technique' },
    description: {
      zh: '逆转创伤：恢复 16 点生命并解除流血（满血且无流血时拒用），消耗 14 法力、5 理智。',
      en: 'Restores +16 HP and cures Bleeding (blocked at full HP without Bleeding). Costs 14 Mana, -5 Sanity.',
    },
    manaCost: 14,
    sanityDeltaOnCast: -5,
    healHp: 16,
    curesBleeding: true,
    rejectIfFullHpAndNoBleed: true,
    usableInCombat: true,
    usableOutOfCombat: false,
  },
  dark_erosion: {
    id: 'dark_erosion',
    name: { zh: '暗蚀', en: 'Dark Erosion' },
    description: {
      zh: '引动暗裔蚀流造成 18 点独立法术伤害（理智低于 35 时额外 +4 伤），消耗 10 法力、7 理智。',
      en: 'Deals 18 independent spell damage (+4 bonus if Sanity < 35). Costs 10 Mana, -7 Sanity.',
    },
    manaCost: 10,
    sanityDeltaOnCast: -7,
    baseDamage: 18,
    lowSanityBonusDamage: { threshold: 35, bonus: 4 },
    usableInCombat: true,
    usableOutOfCombat: false,
  },
  shadow: {
    id: 'shadow',
    name: { zh: '影子', en: 'Shadow' },
    description: {
      zh: '遁入暗影：造成 6 点独立法术伤害并完全躲开下一次敌人反击（每战限一次），消耗 9 法力、3 理智。',
      en: 'Deals 6 spell damage and completely dodges the next enemy counterattack (once per combat). Costs 9 Mana, -3 Sanity.',
    },
    manaCost: 9,
    sanityDeltaOnCast: -3,
    baseDamage: 6,
    dodgeNextCounter: true,
    oncePerCombat: true,
    usableInCombat: true,
    usableOutOfCombat: false,
  },
  you_are_pig: {
    id: 'you_are_pig',
    name: { zh: '你是猪', en: 'You Are Pig' },
    description: {
      zh: '荒诞变形咒：造成 9 点法术伤害并使普通敌人本轮无法反击（每战限一次），消耗 8 法力、2 理智。',
      en: 'Deals 9 spell damage and prevents normal-tier enemies from countering this round (once per combat). Costs 8 Mana, -2 Sanity.',
    },
    manaCost: 8,
    sanityDeltaOnCast: -2,
    baseDamage: 9,
    skipNormalEnemyCounterThisRound: true,
    oncePerCombat: true,
    usableInCombat: true,
    usableOutOfCombat: false,
  },
  blizzard: {
    id: 'blizzard',
    name: { zh: '暴风雪', en: 'Blizzard' },
    description: {
      zh: '卷起极寒暴雪造成 18 点法术伤害，并冻结非首领敌人 1 回合（每战限一次），消耗 16 法力、5 理智。',
      en: 'Deals 18 spell damage and freezes non-boss enemies for 1 round (once per combat). Costs 16 Mana, -5 Sanity.',
    },
    manaCost: 16,
    sanityDeltaOnCast: -5,
    baseDamage: 18,
    freezeNonBossTurns: 1,
    oncePerCombat: true,
    usableInCombat: true,
    usableOutOfCombat: false,
  },
  blade_dance: {
    id: 'blade_dance',
    name: { zh: '刀刃之舞', en: 'Blade Dance' },
    description: {
      zh: '【需持可用武器】驱使兵刃旋斩造成 3×6 点独立法术伤害（不耗耐久、不触发武器击杀），消耗 13 法力、4 理智。',
      en: '[Requires Usable Weapon] Deals 3×6 independent spell damage (no durability loss, no weapon-kill trigger). Costs 13 Mana, -4 Sanity.',
    },
    manaCost: 13,
    sanityDeltaOnCast: -4,
    multiHitSpellDamage: { hits: 3, perHit: 6 },
    requiresUsableWeapon: true,
    usableInCombat: true,
    usableOutOfCombat: false,
  },
  wilds_blessing: {
    id: 'wilds_blessing',
    name: { zh: '荒野祝福', en: 'Wilds Blessing' },
    description: {
      zh: '【探索法术】接下来 3 次有效移动体力消耗 -4（最低 0；生效中禁止重复刷新），消耗 12 法力、3 理智。',
      en: '[Exploration] Next 3 valid moves cost -4 Stamina (min 0; cannot refresh while active). Costs 12 Mana, -3 Sanity.',
    },
    manaCost: 12,
    sanityDeltaOnCast: -3,
    explorationEffect: 'wilds_blessing',
    usableInCombat: false,
    usableOutOfCombat: true,
  },
  abundance: {
    id: 'abundance',
    name: { zh: '丰饶', en: 'Abundance' },
    description: {
      zh: '【探索法术】下次有效节点调查额外获得 1 份普通浆果（失败/重复调查不消耗，生效中禁止重复施放），消耗 10 法力、2 理智。',
      en: '[Exploration] Next valid node investigation yields +1 extra common berry (not consumed on failed/repeat checks). Costs 10 Mana, -2 Sanity.',
    },
    manaCost: 10,
    sanityDeltaOnCast: -2,
    explorationEffect: 'abundance',
    usableInCombat: false,
    usableOutOfCombat: true,
  },
  alchemy: {
    id: 'alchemy',
    name: { zh: '炼金术', en: 'Alchemy' },
    description: {
      zh: '【经济法术】下一次原本需耗体力的成功炼金免体力（不免材料，免费营地/猎屋炼金不消耗），消耗 8 法力、2 理智。',
      en: '[Utility] Next stamina-costing successful alchemy brew costs 0 Stamina (materials still required; free camp/cabin brews do not consume it). Costs 8 Mana, -2 Sanity.',
    },
    manaCost: 8,
    sanityDeltaOnCast: -2,
    explorationEffect: 'alchemy',
    usableInCombat: false,
    usableOutOfCombat: true,
  },
  charm: {
    id: 'charm',
    name: { zh: '魅力', en: 'Charm' },
    description: {
      zh: '【经济法术】下一次非敌对交易首件商品九折（与现有折扣择优不叠加，不得绕过通缉或降低销账费），消耗 10 法力、3 理智。',
      en: '[Trade] 10% off the first item in your next non-hostile trade (uses best discount without stacking; blocked by Wanted and never lowers clearance fees). Costs 10 Mana, -3 Sanity.',
    },
    manaCost: 10,
    sanityDeltaOnCast: -3,
    explorationEffect: 'charm',
    usableInCombat: false,
    usableOutOfCombat: true,
  },
  dragon_roar: {
    id: 'dragon_roar',
    name: { zh: '龙吟四海', en: 'Dragon Roar' },
    description: {
      zh: '【终局法术 · 每战限一次】引动古龙炽炎哮鸣，造成 28 点独立火焰法术伤害（阻断树人与终局核心再生），并令敌人接下来 2 次反击各减 4 伤（最低 1 伤），消耗 18 法力、6 理智。',
      en: '[Endgame · Once/Combat] Unleashes an ancient flame roar dealing 28 independent fire spell damage (blocks Treant/Core regen) and reducing enemy next 2 counters by 4 (min 1). Costs 18 Mana, -6 Sanity.',
    },
    manaCost: 18,
    sanityDeltaOnCast: -6,
    baseDamage: 28,
    isFireDamage: true,
    weakenEnemyCounters: { count: 2, atkReduction: 4 },
    oncePerCombat: true,
    usableInCombat: true,
    usableOutOfCombat: false,
  },
};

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
};

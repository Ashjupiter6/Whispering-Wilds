import type { FlowerId, FlowerLanguageId, LocalizedText } from '../types.ts';

export interface FlowerDefinition {
  id: FlowerId;
  category: 'normal' | 'event';
  sanityRestore: number;
  languageId: FlowerLanguageId | 'all_normal_except_charismatic';
  languageName: LocalizedText;
  languageDesc: LocalizedText;
  hpDelta?: number;
  maxHpDelta?: number;
  satietyDelta?: number;
  staminaDelta?: number;
}

/**
 * 统一花卉数据库：严格区分普通花卉 (normal) 与事件花卉 (event)。
 * 所有花卉使用后恢复 50 理智，每种花每局仅能使用一次。
 */
export const FLOWERS_CATALOG: Record<FlowerId, FlowerDefinition> = {
  rose: {
    id: 'rose',
    category: 'normal',
    sanityRestore: 50,
    hpDelta: -5,
    languageId: 'charismatic',
    languageName: { zh: '魅力四射', en: 'Charismatic' },
    languageDesc: {
      zh: '下一次行动被替换为随机友好 NPC。',
      en: 'Next action is replaced by an encounter with a random friendly NPC.',
    },
  },
  violet: {
    id: 'violet',
    category: 'normal',
    sanityRestore: 50,
    satietyDelta: -5,
    languageId: 'phantom',
    languageName: { zh: '鬼魅', en: 'Phantom' },
    languageDesc: {
      zh: '下一场战斗免疫所有伤害。',
      en: 'Immune to all incoming damage during your next combat.',
    },
  },
  demon_flower: {
    id: 'demon_flower',
    category: 'normal',
    sanityRestore: 50,
    maxHpDelta: -10,
    languageId: 'slaughter',
    languageName: { zh: '虐杀', en: 'Slaughter' },
    languageDesc: {
      zh: '攻击倍率 ×1.5，每场战斗失去 3 点理智。',
      en: 'Attack multiplier ×1.5; lose 3 Sanity in each combat.',
    },
  },
  edelweiss: {
    id: 'edelweiss',
    category: 'normal',
    sanityRestore: 50,
    languageId: 'frostbound',
    languageName: { zh: '凝霜', en: 'Frostbound' },
    languageDesc: {
      zh: '每场战斗第二回合冻结敌人一次使其无法行动；此后会受到雪人攻击。',
      en: 'Freezes enemy on round 2 of every combat; triggers a Yeti ambush later.',
    },
  },
  rafflesia: {
    id: 'rafflesia',
    category: 'normal',
    sanityRestore: 50,
    languageId: 'all_normal_except_charismatic',
    languageName: { zh: '腐芳共鸣', en: 'Foul Bloom Resonance' },
    languageDesc: {
      zh: '与所有 NPC 交恶，并获得除「魅力四射」外的所有普通花卉花语（不含事件花语）。',
      en: 'Hostile to all NPCs; grants every normal flower language except Charismatic (no event languages).',
    },
  },
  fake_flower: {
    id: 'fake_flower',
    category: 'normal',
    sanityRestore: 50,
    staminaDelta: -50,
    languageId: 'inversion',
    languageName: { zh: '颠倒', en: 'Inversion' },
    languageDesc: {
      zh: '接下来消耗体力的行动反而恢复等量体力。',
      en: 'Upcoming stamina-draining actions restore stamina instead.',
    },
  },
  darkkin_relic_flower: {
    id: 'darkkin_relic_flower',
    category: 'event',
    sanityRestore: 50,
    languageId: 'shadow_meld',
    languageName: { zh: '融入暗影', en: 'Shadow Meld' },
    languageDesc: {
      zh: '独自行动时不消耗体力与日常饱食、每场战斗首次施法免法力（扎营休整饱食与事件法力除外）；提高暗裔 NPC 遭遇率；与其他所有种族交恶。',
      en: 'When acting solo, skip stamina and routine satiety costs and waive mana on your first combat spell each battle (camp rest satiety and event mana excluded); more Darkkin encounters; hostile to all other races.',
    },
  },
};

export interface FlowerLanguageMeta {
  id: FlowerLanguageId;
  category: 'normal' | 'event';
  name: LocalizedText;
  description: LocalizedText;
  kind: 'permanent' | 'one_shot' | 'timed';
}

export const FLOWER_LANGUAGES_META: Record<FlowerLanguageId, FlowerLanguageMeta> = {
  charismatic: {
    id: 'charismatic',
    category: 'normal',
    name: { zh: '魅力四射', en: 'Charismatic' },
    description: { zh: '下一次行动被替换为随机友好 NPC（一次性）。', en: 'Next action replaced by friendly NPC (one-shot).' },
    kind: 'one_shot',
  },
  phantom: {
    id: 'phantom',
    category: 'normal',
    name: { zh: '鬼魅', en: 'Phantom' },
    description: { zh: '下一场战斗免疫所有伤害（一次性）。', en: 'Next combat takes 0 damage (one-shot).' },
    kind: 'one_shot',
  },
  slaughter: {
    id: 'slaughter',
    category: 'normal',
    name: { zh: '虐杀', en: 'Slaughter' },
    description: { zh: '战斗攻击倍率 ×1.5，每场战斗失去 3 理智（永久）。', en: '×1.5 combat ATK multiplier, -3 Sanity per combat (permanent).' },
    kind: 'permanent',
  },
  frostbound: {
    id: 'frostbound',
    category: 'normal',
    name: { zh: '凝霜', en: 'Frostbound' },
    description: { zh: '每场战斗第 2 回合冻结敌人 1 回合（永久每场触发）。', en: 'Freeze enemy on round 2 each combat (per-combat).' },
    kind: 'permanent',
  },
  inversion: {
    id: 'inversion',
    category: 'normal',
    name: { zh: '颠倒', en: 'Inversion' },
    description: { zh: '接下来的耗体行动反而恢复体力（次数生效）。', en: 'Stamina costs restore stamina instead (timed).' },
    kind: 'timed',
  },
  shadow_meld: {
    id: 'shadow_meld',
    category: 'event',
    name: { zh: '融入暗影', en: 'Shadow Meld' },
    description: {
      zh: '【事件花语】独行行动免体力与日常饱食，每场战斗首施免法力（休整饱食与事件法力除外）；提高暗裔遭遇；与其余种族交恶。',
      en: '[Event] Solo actions waive stamina/routine satiety and first combat spell mana per fight (rest satiety & event mana excluded); higher Darkkin odds; hostile to other races.',
    },
    kind: 'permanent',
  },
};

/**
 * 大王花只能授予「普通花卉」中除「魅力四射」之外的花语，绝不能授予事件花语。
 */
export const RAFFLESIA_GRANTED_LANGUAGES: FlowerLanguageId[] = (
  Object.values(FLOWER_LANGUAGES_META)
    .filter((meta) => meta.category === 'normal' && meta.id !== 'charismatic')
    .map((meta) => meta.id)
);

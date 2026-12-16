import type { CharacterOrigin } from '../types.ts';

/**
 * 5 位不同身份的可扮演角色，每次新开局或重掷随机赋予不同能力与开局体验。
 */
export const CHARACTER_ORIGINS: CharacterOrigin[] = [
  {
    id: 'exiled_hunter',
    name: { zh: '流亡猎手', en: 'Exiled Hunter' },
    title: { zh: '雪林孤狼', en: 'Frostwood Stalker' },
    description: {
      zh: '熟悉追踪与白刃格斗，空手与持械皆有不俗威力，随身带着风干生肉与旧猎矛。',
      en: 'Trained in tracking and close combat. Starts with higher base combat power, a hunter spear, and raw meat.',
    },
    maxHp: 26,
    maxStamina: 105,
    maxSatiety: 100,
    maxSanity: 90,
    maxMana: 20,
    initialSanity: 85,
    baseCombat: 5,
    gold: 10,
    startingItems: [
      { itemId: 'hunter_spear', quantity: 1 },
      { itemId: 'raw_meat', quantity: 2 },
      { itemId: 'pine_torch', quantity: 1 },
    ],
    startingSpells: [],
  },
  {
    id: 'amnesiac_scholar',
    name: { zh: '失忆学者', en: 'Amnesiac Scholar' },
    title: { zh: '残卷抄写者', en: 'Tome Scribe' },
    description: {
      zh: '体魄羸弱却通晓荒野禁忌法术，携带着高法力上限与两枚松茸。',
      en: 'Frail in melee but versed in arcane wards. Starts with high mana, Ember Bolt, and matsutake.',
    },
    maxHp: 20,
    maxStamina: 90,
    maxSatiety: 95,
    maxSanity: 100,
    maxMana: 45,
    initialSanity: 92,
    baseCombat: 2,
    gold: 14,
    startingItems: [
      { itemId: 'matsutake', quantity: 1 },
      { itemId: 'blue_berry', quantity: 2 },
      { itemId: 'mana_elixir', quantity: 1 },
    ],
    startingSpells: ['ember_bolt', 'lucid_ward'],
  },
  {
    id: 'field_physician',
    name: { zh: '荒原行医', en: 'Wilds Physician' },
    title: { zh: '苦药行者', en: 'Salve Bearer' },
    description: {
      zh: '历经风雪救治伤者，拥有充沛生命上限与治疗、解毒储备。',
      en: 'Hardened healer carrying bandages, antidote, and restorative supplies.',
    },
    maxHp: 28,
    maxStamina: 95,
    maxSatiety: 100,
    maxSanity: 95,
    maxMana: 25,
    initialSanity: 88,
    baseCombat: 3,
    gold: 12,
    startingItems: [
      { itemId: 'rusty_dagger', quantity: 1 },
      { itemId: 'field_bandage', quantity: 2 },
      { itemId: 'antidote', quantity: 1 },
      { itemId: 'red_berry', quantity: 2 },
    ],
    startingSpells: ['whisper_mend'],
  },
  {
    id: 'deserter_scout',
    name: { zh: '叛逃斥候', en: 'Deserter Scout' },
    title: { zh: '夜风哨探', en: 'Nightwatch Runner' },
    description: {
      zh: '体能惊人且携带罗盘与火把，善于穿越复杂雪地路线并节省补给。',
      en: 'High stamina endurance and navigation gear suited for deep route exploration.',
    },
    maxHp: 23,
    maxStamina: 120,
    maxSatiety: 105,
    maxSanity: 90,
    maxMana: 20,
    initialSanity: 82,
    baseCombat: 4,
    gold: 16,
    startingItems: [
      { itemId: 'rusty_dagger', quantity: 1 },
      { itemId: 'pine_torch', quantity: 1 },
      { itemId: 'cracked_compass', quantity: 1 },
      { itemId: 'yellow_berry', quantity: 1 },
    ],
    startingSpells: [],
  },
  {
    id: 'grave_scavenger',
    name: { zh: '掘墓拾荒者', en: 'Grave Scavenger' },
    title: { zh: '低语倾听者', en: 'Whisper Listener' },
    description: {
      zh: '长期徘徊古坟之间，理智起始较低但更容易听见荒野异响与异常存在。',
      en: 'Starts with lower sanity and higher gold, attuned to strange echoes and hidden relics.',
    },
    maxHp: 22,
    maxStamina: 100,
    maxSatiety: 95,
    maxSanity: 100,
    maxMana: 35,
    initialSanity: 48,
    baseCombat: 3,
    gold: 26,
    startingItems: [
      { itemId: 'rusty_dagger', quantity: 1 },
      { itemId: 'scrap_metal', quantity: 2 },
      { itemId: 'unknown_tuber', quantity: 2 },
      { itemId: 'tobacco', quantity: 1 },
    ],
    startingSpells: ['abyssal_gaze'],
  },
];

export function pickOriginForGeneration(generation: number, preferredId?: string): CharacterOrigin {
  if (preferredId) {
    const matched = CHARACTER_ORIGINS.find((o) => o.id === preferredId);
    if (matched) return matched;
  }
  const index = Math.abs(generation - 1) % CHARACTER_ORIGINS.length;
  return CHARACTER_ORIGINS[index];
}

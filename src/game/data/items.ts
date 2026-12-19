import { POTION_RULES, STATUS_CONFIG, TRADE_CONFIG } from '../config.ts';
import type { CraftRecipe, FoodId, InventoryItem, ItemDefinition, ItemId, LocalizedText } from '../types.ts';

/**
 * 统一食物效果结构（禁止在事件代码中重复硬编码）
 */
export interface FoodEffectDefinition {
  id: FoodId;
  hpDelta?: number;
  staminaDelta?: number;
  staminaToFull?: boolean;
  satietyDelta?: number;
  sanityDelta?: number;
  sanityToFull?: boolean;
  manaToFull?: boolean;
  restoreAllToFull?: boolean;
  poisonChance?: number; // 0~1
  curePoisonChance?: number; // 0~1
  inflictNausea?: boolean;
  inflictBleeding?: boolean;
  grantInvigorated?: boolean;
  grantMajestic?: boolean;
  grantPoisonImmunity?: boolean;
  grantChlorophyll?: boolean;
  grantNicotine?: boolean;
  grantEternalReplace?: boolean;
  grantRandomizeNextChoice?: boolean;
  scheduleYetiHunt?: boolean;
  requiresSanityBelow?: number;
  multiCharge?: boolean; // 如甘蔗 5~8 次
  isAltarRelic?: boolean;
  effectSummary: LocalizedText;
}

export const FOOD_EFFECTS: Record<FoodId, FoodEffectDefinition> = {
  unknown_tuber: {
    id: 'unknown_tuber',
    sanityDelta: -3,
    satietyDelta: 10,
    staminaDelta: 5,
    poisonChance: 0.1,
    effectSummary: {
      zh: '理智-3 · 饱食+10 · 体力+5 · 10%概率中毒',
      en: 'Sanity -3 · Satiety +10 · Stamina +5 · 10% Poison',
    },
  },
  raw_meat: {
    id: 'raw_meat',
    satietyDelta: 25,
    staminaDelta: 10,
    sanityDelta: -2,
    inflictNausea: true,
    effectSummary: {
      zh: '饱食+25 · 体力+10 · 理智-2 · 获得反胃',
      en: 'Satiety +25 · Stamina +10 · Sanity -2 · Nausea',
    },
  },
  cooked_meat: {
    id: 'cooked_meat',
    satietyDelta: 40,
    staminaDelta: 40,
    sanityDelta: 5,
    effectSummary: {
      zh: '饱食+40 · 体力+40 · 理智+5',
      en: 'Satiety +40 · Stamina +40 · Sanity +5',
    },
  },
  red_berry: {
    id: 'red_berry',
    hpDelta: 5,
    satietyDelta: 3,
    staminaDelta: 3,
    effectSummary: {
      zh: '生命+5 · 饱食+3 · 体力+3',
      en: 'HP +5 · Satiety +3 · Stamina +3',
    },
  },
  blue_berry: {
    id: 'blue_berry',
    sanityDelta: 10,
    satietyDelta: -3,
    effectSummary: {
      zh: '理智+10 · 饱食-3',
      en: 'Sanity +10 · Satiety -3',
    },
  },
  purple_berry: {
    id: 'purple_berry',
    staminaToFull: true,
    manaToFull: true,
    poisonChance: 1.0,
    effectSummary: {
      zh: '体力回满 · 法力回满 · 必定中毒',
      en: 'Full Stamina · Full Mana · Poisoned',
    },
  },
  black_berry: {
    id: 'black_berry',
    satietyDelta: 5,
    staminaDelta: 5,
    hpDelta: 3,
    sanityDelta: 3,
    grantRandomizeNextChoice: true,
    effectSummary: {
      zh: '饱食+5 · 体力+5 · 生命+3 · 理智+3 · 下次选择完全随机',
      en: 'Satiety +5 · Stamina +5 · HP +3 · Sanity +3 · Next choice randomized',
    },
  },
  yellow_berry: {
    id: 'yellow_berry',
    satietyDelta: 30,
    effectSummary: {
      zh: '饱食+30',
      en: 'Satiety +30',
    },
  },
  milk_mushroom: {
    id: 'milk_mushroom',
    hpDelta: -3,
    satietyDelta: 15,
    staminaDelta: 20,
    grantPoisonImmunity: true,
    effectSummary: {
      zh: '生命-3 · 饱食+15 · 体力+20 · 7次行动免疫中毒(并延后烟瘾戒断)',
      en: 'HP -3 · Satiety +15 · Stamina +20 · 7-action Poison Immunity',
    },
  },
  matsutake: {
    id: 'matsutake',
    satietyDelta: 5,
    curePoisonChance: 1.0,
    grantInvigorated: true,
    effectSummary: {
      zh: '饱食+5 · 解毒 · 解除烟瘾 · 获得振奋',
      en: 'Satiety +5 · Cures Poison & Addiction · Invigorated',
    },
  },
  yeti_meat: {
    id: 'yeti_meat',
    sanityDelta: 5,
    staminaDelta: 5,
    scheduleYetiHunt: true,
    effectSummary: {
      zh: '理智+5 · 体力+5 · 之后会受到雪人攻击',
      en: 'Sanity +5 · Stamina +5 · Attracts Yeti ambush',
    },
  },
  eternal_fruit: {
    id: 'eternal_fruit',
    satietyDelta: 20,
    sanityDelta: 20,
    staminaDelta: 20,
    grantEternalReplace: true,
    effectSummary: {
      zh: '饱食+20 · 理智+20 · 体力+20 · 下一次获得的食物被替换为永恒大果',
      en: 'Satiety +20 · Sanity +20 · Stamina +20 · Next food becomes Eternal Fruit',
    },
  },
  own_flesh: {
    id: 'own_flesh',
    requiresSanityBelow: 20,
    satietyDelta: 15,
    staminaDelta: 15,
    hpDelta: -8,
    inflictBleeding: true,
    effectSummary: {
      zh: '仅理智<20可食 · 饱食+15 · 体力+15 · 生命-8 · 获得流血',
      en: 'Sanity < 20 only · Satiety +15 · Stamina +15 · HP -8 · Bleeding',
    },
  },
  chlorophyll_essence: {
    id: 'chlorophyll_essence',
    satietyDelta: -30,
    staminaDelta: -30,
    grantChlorophyll: true,
    effectSummary: {
      zh: '饱食-30 · 体力-30 · 此后每次行动恢复5饱食和5体力',
      en: 'Satiety -30 · Stamina -30 · Regenerate +5 Satiety & +5 Stamina per action',
    },
  },
  tobacco: {
    id: 'tobacco',
    staminaDelta: 50,
    sanityToFull: true,
    grantNicotine: true,
    effectSummary: {
      zh: '体力+50 · 理智回满 · 获得烟瘾(与医师同行可免疫)',
      en: 'Stamina +50 · Full Sanity · Nicotine Addiction (unless with Physician)',
    },
  },
  sugarcane: {
    id: 'sugarcane',
    satietyDelta: 1,
    staminaDelta: 30,
    sanityDelta: 10,
    multiCharge: true,
    effectSummary: {
      zh: '可食5~8次 · 每次饱食+1/体力+30/理智+10 · 半长以上每回合追加6伤额外打击',
      en: '5-8 bites · Satiety +1, Stamina +30, Sanity +10 · Extra combat hit >50% length',
    },
  },
  elk_meat: {
    id: 'elk_meat',
    satietyDelta: 50,
    staminaDelta: 50,
    grantMajestic: true,
    effectSummary: {
      zh: '饱食+50 · 体力+50 · 获得雄壮(BOSS巨鹿掉落)',
      en: 'Satiety +50 · Stamina +50 · Majestic (Giant Elk Boss drop)',
    },
  },
  cooked_elk_meat: {
    id: 'cooked_elk_meat',
    restoreAllToFull: true,
    grantMajestic: true,
    effectSummary: {
      zh: '所有状态恢复至满 · 再获得雄壮',
      en: 'Restore all stats to full · Grant Majestic',
    },
  },
  boar_meat: {
    id: 'boar_meat',
    satietyDelta: 25,
    staminaDelta: 30,
    inflictNausea: true,
    curePoisonChance: 0.5,
    effectSummary: {
      zh: '饱食+25 · 体力+30 · 获得反胃 · 50%概率解毒',
      en: 'Satiety +25 · Stamina +30 · Nausea · 50% Cure Poison',
    },
  },
  cooked_boar_meat: {
    id: 'cooked_boar_meat',
    satietyDelta: 40,
    staminaDelta: 45,
    effectSummary: {
      zh: '饱食+40 · 体力+45 · 无反胃',
      en: 'Satiety +40 · Stamina +45 · No Nausea',
    },
  },
  altar_relic: {
    id: 'altar_relic',
    sanityDelta: -20,
    isAltarRelic: true,
    effectSummary: {
      zh: '理智-20 · 随机触发3种其他食物完整效果(含负面)',
      en: 'Sanity -20 · Triggers 3 random non-recursive food effects',
    },
  },
};

/**
 * 统一物品主目录（食物 + 花卉 + 武器 + 药品/工具/材料/卷轴）
 */
export const ITEMS_CATALOG: Record<ItemId, ItemDefinition> = {
  // ===== 21 种食物 =====
  unknown_tuber: {
    id: 'unknown_tuber',
    category: 'food',
    name: { zh: '不知名块根', en: 'Unknown Tuber' },
    description: { zh: '从冻土刨出的灰白根茎，带有一股泥腥与微弱麻木感。', en: 'Pale root dug from frost soil with a numbing earthy tang.' },
    badge: FOOD_EFFECTS.unknown_tuber.effectSummary,
    basePrice: 6,
    stackable: true,
  },
  raw_meat: {
    id: 'raw_meat',
    category: 'food',
    name: { zh: '生肉', en: 'Raw Meat' },
    description: { zh: '带血的新鲜兽肉，直接生食会令胃部翻涌；烤熟后则是极佳补给。', en: 'Bloody fresh meat. Nauseating raw, nourishing when cooked.' },
    badge: FOOD_EFFECTS.raw_meat.effectSummary,
    basePrice: 10,
    stackable: true,
  },
  cooked_meat: {
    id: 'cooked_meat',
    category: 'food',
    name: { zh: '熟肉', en: 'Cooked Meat' },
    description: { zh: '火烤至焦香的厚切兽肉，驱散骨髓里的寒意。', en: 'Charred thick meat that warms the marrow.' },
    badge: FOOD_EFFECTS.cooked_meat.effectSummary,
    basePrice: 18,
    stackable: true,
  },
  red_berry: {
    id: 'red_berry',
    category: 'food',
    name: { zh: '红浆果', en: 'Red Berry' },
    description: { zh: '生长在向阳松枝下的微酸红果，能略微止血提神。', en: 'Tart scarlet berries that mend minor scrapes.' },
    badge: FOOD_EFFECTS.red_berry.effectSummary,
    basePrice: 7,
    stackable: true,
  },
  blue_berry: {
    id: 'blue_berry',
    category: 'food',
    name: { zh: '蓝浆果', en: 'Blue Berry' },
    description: { zh: '清冽微苦的霜蓝浆果，让混乱的思绪重新清晰，却略刮肠胃。', en: 'Crisp frost-blue berries that calm the mind at a slight hunger cost.' },
    badge: FOOD_EFFECTS.blue_berry.effectSummary,
    basePrice: 9,
    stackable: true,
  },
  purple_berry: {
    id: 'purple_berry',
    category: 'food',
    name: { zh: '紫浆果', en: 'Purple Berry' },
    description: { zh: '泛着幽光的毒性浆果，吞下后体能与灵力瞬间涌满，但剧毒随行。', en: 'Luminous toxic berry surging stamina and mana at the cost of poison.' },
    badge: FOOD_EFFECTS.purple_berry.effectSummary,
    basePrice: 14,
    stackable: true,
  },
  black_berry: {
    id: 'black_berry',
    category: 'food',
    name: { zh: '黑浆果', en: 'Black Berry' },
    description: { zh: '味道甜得反常的墨色浆果，滋养全身却会模糊下一瞬的抉择。', en: 'Uncannily sweet dark berries that nourish yet scramble your next choice.' },
    badge: FOOD_EFFECTS.black_berry.effectSummary,
    basePrice: 11,
    stackable: true,
  },
  yellow_berry: {
    id: 'yellow_berry',
    category: 'food',
    name: { zh: '黄浆果', en: 'Yellow Berry' },
    description: { zh: '厚实多粉的金色果实，最直接有效地填饱空腹。', en: 'Dense golden berries prized for quick satiety.' },
    badge: FOOD_EFFECTS.yellow_berry.effectSummary,
    basePrice: 8,
    stackable: true,
  },
  milk_mushroom: {
    id: 'milk_mushroom',
    category: 'food',
    name: { zh: '奶白蘑菇', en: 'Milkcap Mushroom' },
    description: { zh: '渗出乳白汁液的林地真菌，代价是微弱刺痛，却能护体七步不沾毒。', en: 'Milky forest cap that stings slightly yet shields from poison for 7 actions.' },
    badge: FOOD_EFFECTS.milk_mushroom.effectSummary,
    basePrice: 15,
    stackable: true,
  },
  matsutake: {
    id: 'matsutake',
    category: 'food',
    name: { zh: '松茸', en: 'Matsutake' },
    description: { zh: '清香扑鼻的珍贵山珍，可解剧毒与烟瘾，令人精神振奋。', en: 'Fragrant pine mushroom curing poison and addiction while invigorating the spirit.' },
    badge: FOOD_EFFECTS.matsutake.effectSummary,
    basePrice: 24,
    stackable: true,
  },
  yeti_meat: {
    id: 'yeti_meat',
    category: 'food',
    name: { zh: '雪人肉', en: 'Yeti Meat' },
    description: { zh: '冰凉却奇异地令人振奋的雪怪血肉，但它的同类能嗅到这份亵渎。', en: 'Cold flesh that steadies nerves yet draws the wrath of hunting Yetis.' },
    badge: FOOD_EFFECTS.yeti_meat.effectSummary,
    basePrice: 16,
    stackable: true,
  },
  eternal_fruit: {
    id: 'eternal_fruit',
    category: 'food',
    name: { zh: '永恒大果', en: 'Eternal Fruit' },
    description: { zh: '形如心脏的琥珀硕果，仿佛会将你下次触碰的食物也同化为它自己。', en: 'Amber fruit of eerie symmetry; assimilates the next food you obtain.' },
    badge: FOOD_EFFECTS.eternal_fruit.effectSummary,
    basePrice: 32,
    stackable: true,
  },
  own_flesh: {
    id: 'own_flesh',
    category: 'food',
    name: { zh: '自己的肉', en: 'Own Flesh' },
    description: { zh: '绝境狂乱时才能下口的血肉残片，带着挥之不去的血腥。', en: 'Desperate flesh only consumable below 20 Sanity; causes bleeding.' },
    badge: FOOD_EFFECTS.own_flesh.effectSummary,
    basePrice: 1,
    stackable: true,
  },
  chlorophyll_essence: {
    id: 'chlorophyll_essence',
    category: 'food',
    name: { zh: '叶绿精华', en: 'Chlorophyll Essence' },
    description: { zh: '凝练的翠绿植物精粹，初次吞咽剧烈透支，随后令你如草木般汲取生机。', en: 'Concentrated sap that drains upfront, then restores +5 Satiety & Stamina every action.' },
    badge: FOOD_EFFECTS.chlorophyll_essence.effectSummary,
    basePrice: 28,
    stackable: true,
  },
  tobacco: {
    id: 'tobacco',
    category: 'food',
    name: { zh: '烟草', en: 'Wild Tobacco' },
    description: { zh: '辛辣浓烈的荒野烟叶，抽上一口瞬间清醒并恢复体力，却极易成瘾。', en: 'Harsh leaf restoring +50 Stamina and full Sanity, risking severe addiction.' },
    badge: FOOD_EFFECTS.tobacco.effectSummary,
    basePrice: 18,
    stackable: true,
  },
  sugarcane: {
    id: 'sugarcane',
    category: 'food',
    name: { zh: '甘蔗', en: 'Iron Sugarcane' },
    description: { zh: '硬如木棒的寒地紫皮甘蔗，既可分多次啃食提神，半长以上也能挥舞重击。', en: 'Sturdy winter cane usable 5-8 times; grants an extra combat strike while >50% long.' },
    badge: FOOD_EFFECTS.sugarcane.effectSummary,
    basePrice: 26,
    stackable: false,
  },
  elk_meat: {
    id: 'elk_meat',
    category: 'food',
    name: { zh: '麋鹿肉', en: 'Giant Elk Meat' },
    description: { zh: '仅能从荒野巨鹿身上取下的厚实灵肉，蕴含强壮体魄的雄浑之力。', en: 'Sacred cut dropped solely by the Giant Elk boss; grants Majestic.' },
    badge: FOOD_EFFECTS.elk_meat.effectSummary,
    basePrice: 45,
    stackable: true,
  },
  cooked_elk_meat: {
    id: 'cooked_elk_meat',
    category: 'food',
    name: { zh: '熟麋鹿肉', en: 'Cooked Elk Meat' },
    description: { zh: '经火烹熟的巨鹿盛宴，令身心瞬间圆满并孕育雄壮蜕变。', en: 'Masterwork roast restoring every resource to full before granting Majestic.' },
    badge: FOOD_EFFECTS.cooked_elk_meat.effectSummary,
    basePrice: 70,
    stackable: true,
  },
  boar_meat: {
    id: 'boar_meat',
    category: 'food',
    name: { zh: '野猪肉', en: 'Wild Boar Meat' },
    description: { zh: '粗粝腥膻的野猪肉，生吃虽易反胃，其中辛烈油脂却有一半机会逼出毒素。', en: 'Coarse boar cut causing nausea, with a 50% chance to purge poison.' },
    badge: FOOD_EFFECTS.boar_meat.effectSummary,
    basePrice: 14,
    stackable: true,
  },
  cooked_boar_meat: {
    id: 'cooked_boar_meat',
    category: 'food',
    name: { zh: '熟野猪肉', en: 'Cooked Boar Meat' },
    description: { zh: '炙烤去腥的野猪肉，高热量且完全不会反胃。', en: 'Hearty roasted boar meat with zero nausea.' },
    badge: FOOD_EFFECTS.cooked_boar_meat.effectSummary,
    basePrice: 24,
    stackable: true,
  },
  altar_relic: {
    id: 'altar_relic',
    category: 'food',
    name: { zh: '祭坛遗物', en: 'Altar Relic' },
    description: { zh: '刻着古神吞食纹样的供奉食块，吞服时唤醒三种莫测食物的残响。', en: 'Sacrificial morsel invoking three random non-recursive food effects.' },
    badge: FOOD_EFFECTS.altar_relic.effectSummary,
    basePrice: 30,
    stackable: true,
  },

  // ===== 花卉（普通花 6 种 + 事件花 1 种）=====
  rose: {
    id: 'rose',
    category: 'flower',
    name: { zh: '玫瑰', en: 'Frost Rose' },
    description: { zh: '普通花卉 · 枝刺刺破掌心却散发迷人幽香，使你的下一遇化作友好旅人。', en: 'Normal Flower · Sanity +50, HP -5, next action becomes a friendly NPC.' },
    badge: { zh: '普通花卉 · 理智+50 · 魅力四射', en: 'Flower · Sanity +50 · Charismatic' },
    basePrice: 22,
    stackable: true,
  },
  violet: {
    id: 'violet',
    category: 'flower',
    name: { zh: '紫罗兰', en: 'Shadow Violet' },
    description: { zh: '普通花卉 · 吞食后身形仿佛化为薄雾，下一场战斗免疫一切伤害。', en: 'Normal Flower · Sanity +50, Satiety -5, immune to all damage next combat.' },
    badge: { zh: '普通花卉 · 理智+50 · 鬼魅', en: 'Flower · Sanity +50 · Phantom' },
    basePrice: 26,
    stackable: true,
  },
  demon_flower: {
    id: 'demon_flower',
    category: 'flower',
    name: { zh: '恶魔花', en: 'Demon Blossom' },
    description: { zh: '普通花卉 · 永久削去 10 点生命上限，换来狂暴的虐杀攻势。', en: 'Normal Flower · Sanity +50, Max HP -10, ×1.5 ATK & -3 Sanity per combat.' },
    badge: { zh: '普通花卉 · 理智+50 · 虐杀', en: 'Flower · Sanity +50 · Slaughter' },
    basePrice: 28,
    stackable: true,
  },
  edelweiss: {
    id: 'edelweiss',
    category: 'flower',
    name: { zh: '雪绒花', en: 'Alpine Edelweiss' },
    description: { zh: '普通花卉 · 凝结寒霜护佑，每场战斗第二回合冻结敌人，但会引来雪人追击。', en: 'Normal Flower · Sanity +50, freezes enemy turn 2 each combat, attracts Yetis.' },
    badge: { zh: '普通花卉 · 理智+50 · 凝霜', en: 'Flower · Sanity +50 · Frostbound' },
    basePrice: 25,
    stackable: true,
  },
  rafflesia: {
    id: 'rafflesia',
    category: 'flower',
    name: { zh: '大王花', en: 'Corpse Rafflesia' },
    description: { zh: '普通花卉 · 恶臭令所有 NPC 厌恶，却同时赐予除「魅力四射」外所有普通花卉花语。', en: 'Normal Flower · Sanity +50, angers all NPCs, grants all normal flower languages except Charismatic.' },
    badge: { zh: '普通花卉 · 理智+50 · 群花共鸣', en: 'Flower · Sanity +50 · All Normal Languages' },
    basePrice: 36,
    stackable: true,
  },
  fake_flower: {
    id: 'fake_flower',
    category: 'flower',
    name: { zh: '假花', en: 'Clockwork Fake Flower' },
    description: { zh: '普通花卉 · 抽空 50 体力后反转因果，接下来消耗体力的行动反而恢复体力。', en: 'Normal Flower · Sanity +50, Stamina -50, reverses stamina drain into recovery.' },
    badge: { zh: '普通花卉 · 理智+50 · 颠倒', en: 'Flower · Sanity +50 · Inversion' },
    basePrice: 24,
    stackable: true,
  },
  darkkin_relic_flower: {
    id: 'darkkin_relic_flower',
    category: 'flower',
    name: { zh: '暗裔遗种', en: 'Darkkin Relic Bloom' },
    description: {
      zh: '事件花卉 · 理智 +50。独行时免体力消耗，每场战斗首次成功施法时若独行则免法力。更易遇见暗裔，与其他种族交恶。',
      en: 'Event Flower · +50 Sanity. Solo actions cost no Stamina. The first successful spell each combat costs no Mana if cast solo. More Darkkin encounters, hostility with other races.',
    },
    badge: { zh: '事件花卉 · 理智+50 · 融入暗影', en: 'Event Flower · Sanity +50 · Shadow Meld' },
    basePrice: 45,
    stackable: true,
  },

  // ===== 武器（带耐久/使用次数/强化）=====
  rusty_dagger: {
    id: 'rusty_dagger',
    category: 'weapon',
    name: { zh: '锈蚀匕首', en: 'Rusty Dagger' },
    description: { zh: '基础近战武器，轻巧可靠，可修复也可进一步淬火强化。', en: 'Reliable iron blade that lowers unarmed counterattack risk.' },
    badge: { zh: '武器 · +3 攻 · 耐久 12', en: 'Weapon · +3 ATK · 12 Dur' },
    basePrice: 18,
    stackable: false,
    atkBonus: 3,
    maxDurability: 12,
  },
  hunter_spear: {
    id: 'hunter_spear',
    category: 'weapon',
    name: { zh: '猎骨长矛', en: 'Bone Hunter Spear' },
    description: { zh: '长柄骨矛，刺击稳健，有效阻挡野兽贴身扑咬。', en: 'Long spear keeping wild beasts at bay.' },
    badge: { zh: '武器 · +5 攻 · 耐久 14', en: 'Weapon · +5 ATK · 14 Dur' },
    basePrice: 28,
    stackable: false,
    atkBonus: 5,
    maxDurability: 14,
  },
  ember_blade: {
    id: 'ember_blade',
    category: 'weapon',
    name: { zh: '余烬之刃', en: 'Ember Blade' },
    description: { zh: '蕴含余热的钢刃，兼具高额杀伤与天然火源属性。', en: 'Heat-tempered steel acting as both strong weapon and flame source.' },
    badge: { zh: '武器 · +7 攻 · 火源 · 耐久 16', en: 'Weapon · +7 ATK · Fire · 16 Dur' },
    basePrice: 42,
    stackable: false,
    atkBonus: 7,
    maxDurability: 16,
    isFireSource: true,
  },
  frost_axe: {
    id: 'frost_axe',
    category: 'weapon',
    name: { zh: '霜铁战斧', en: 'Frostiron Axe' },
    description: { zh: '沉重的双刃霜斧，劈砍威力惊人且极耐损耗。', en: 'Heavy frost-forged axe built for prolonged battles.' },
    badge: { zh: '武器 · +8 攻 · 耐久 18', en: 'Weapon · +8 ATK · 18 Dur' },
    basePrice: 48,
    stackable: false,
    atkBonus: 8,
    maxDurability: 18,
  },
  cursed_blade: {
    id: 'cursed_blade',
    category: 'weapon',
    name: { zh: '咒刃', en: 'Cursed Blade' },
    description: { zh: '成长事件秘宝：攻击不消耗体力和饱食度，击杀恢复理智，可多次强化，但永久限制理智上限。', en: 'Growth Relic: 0 Stamina/Satiety attacks, heals Sanity on kill, permanent Sanity cap penalty.' },
    badge: { zh: '咒刃 · +10 攻 · 零消耗', en: 'Cursed · +10 ATK · Zero Cost' },
    basePrice: 80,
    stackable: false,
    atkBonus: 10,
    maxDurability: 24,
  },
  rotten_club: {
    id: 'rotten_club',
    category: 'weapon',
    name: { zh: '朽木棍', en: 'Rotten Club' },
    description: { zh: '林缘拾得的开裂旧木棍，虽轻脆廉价，但足以摆脱空手迎敌的反击劣势。', en: 'A cracked wooden club scavenged at the forest edge; fragile yet spares you unarmed counter risk.' },
    badge: { zh: '武器 · +1 攻 · 耐久 7', en: 'Weapon · +1 ATK · 7 Dur' },
    basePrice: 5,
    stackable: false,
    atkBonus: 1,
    maxDurability: 7,
  },
  bone_spike: {
    id: 'bone_spike',
    category: 'weapon',
    name: { zh: '骨刺', en: 'Bone Spike' },
    description: { zh: '以寒地兽骨磨出的细长穿刺骨刃，攻击骷髅剑士时可无视其首击减伤。', en: 'Sharpened beast-bone spike that ignores Skeleton Swordsman first-hit damage reduction.' },
    badge: { zh: '武器 · +3 攻 · 破骷髅首击减伤', en: 'Weapon · +3 ATK · Pierces Skeleton Guard' },
    basePrice: 15,
    stackable: false,
    atkBonus: 3,
    maxDurability: 9,
  },
  hunter_blade: {
    id: 'hunter_blade',
    category: 'weapon',
    name: { zh: '猎刃', en: 'Hunter Blade' },
    description: { zh: '猎屋试炼传承的重型弯刃：同一把实例每第三击发动重斩 +5 伤害并额外消耗 1 点耐久（耐久不足退回普攻）。', en: 'Heavy hunting blade: every 3rd strike per instance deals +5 heavy damage at +1 extra durability (reverts if durability < 2).' },
    badge: { zh: '武器 · +5 攻 · 第3击重斩+5', en: 'Weapon · +5 ATK · 3rd Hit +5' },
    basePrice: 36,
    stackable: false,
    atkBonus: 5,
    maxDurability: 15,
  },
  thorn_whip: {
    id: 'thorn_whip',
    category: 'weapon',
    name: { zh: '荆鞭', en: 'Thorn Whip' },
    description: { zh: '以坚韧藤蔓编织的倒刺长鞭，中距离抽击可完全免除荆棘丛的近战反伤。', en: 'Braided vine whip whose reach completely prevents Thorn Bush melee thorns.' },
    badge: { zh: '武器 · +4 攻 · 免荆棘反伤', en: 'Weapon · +4 ATK · Thorns Immune' },
    basePrice: 30,
    stackable: false,
    atkBonus: 4,
    maxDurability: 14,
  },
  grim_bone_club: {
    id: 'grim_bone_club',
    category: 'weapon',
    name: { zh: '骇人骨棒', en: 'Grim Bone Club' },
    description: { zh: '沉重渗寒的巨骨棍棒：每场首次用本实例普攻伤害 +3，但理智 -2（换装/读档不重置）。', en: 'Dreadful heavy bone club: first physical strike per instance each combat deals +3 damage at -2 Sanity.' },
    badge: { zh: '武器 · +6 攻 · 首击+3/-2理智', en: 'Weapon · +6 ATK · 1st Hit +3 / -2 San' },
    basePrice: 38,
    stackable: false,
    atkBonus: 6,
    maxDurability: 13,
  },
  snow_king_stone: {
    id: 'snow_king_stone',
    category: 'weapon',
    name: { zh: '雪王肾结石', en: 'Snow King Stone' },
    description: { zh: '自雪王巢脊寻得的寒晶奇石重器：每场首次用本实例普攻可冻结非首领敌人 1 回合。', en: 'Frigid crystal trophy from the Snow King: first physical strike per instance freezes non-boss foes for 1 round.' },
    badge: { zh: '武器 · +7 攻 · 首击冻结非首领', en: 'Weapon · +7 ATK · 1st Hit Freeze' },
    basePrice: 54,
    stackable: false,
    atkBonus: 7,
    maxDurability: 12,
  },
  ritual_dagger: {
    id: 'ritual_dagger',
    category: 'weapon',
    name: { zh: '仪式匕首', en: 'Ritual Dagger' },
    description: { zh: '刻有导魔槽的祭坛银匕：每场首次用本实例普攻消耗 2 生命回复 4 法力（生命不足 ≤2 则两者均不结算）。', en: 'Altar dagger: first strike per instance spends 2 HP to restore 4 Mana (neither occurs if HP <= 2).' },
    badge: { zh: '武器 · +3 攻 · 首击-2血/+4蓝', en: 'Weapon · +3 ATK · 1st Hit -2HP/+4MP' },
    basePrice: 28,
    stackable: false,
    atkBonus: 3,
    maxDurability: 14,
  },
  scalpel: {
    id: 'scalpel',
    category: 'weapon',
    name: { zh: '手术刀', en: 'Surgical Scalpel' },
    description: { zh: '荒原医师打磨的精钢手术刀，极其耐用，攻击满血敌人时额外造成 +3 伤害。', en: 'Precision steel scalpel with high durability; deals +3 bonus damage against full-HP foes.' },
    badge: { zh: '武器 · +3 攻 · 满血目标+3', en: 'Weapon · +3 ATK · +3 vs Full HP' },
    basePrice: 32,
    stackable: false,
    atkBonus: 3,
    maxDurability: 18,
  },
  weeping_blood: {
    id: 'weeping_blood',
    category: 'weapon',
    name: { zh: '泣血', en: 'Weeping Blood' },
    description: { zh: '浸染血犬凶性的赤纹长刃：当你生命低于上限 1/3 时，每次普攻额外 +3 伤害。', en: 'Crimson-veined blade steeped in Bloodhound fury; deals +3 bonus damage while HP < 1/3 Max HP.' },
    badge: { zh: '武器 · +7 攻 · 残血(<1/3)+3', en: 'Weapon · +7 ATK · +3 Below 1/3 HP' },
    basePrice: 56,
    stackable: false,
    atkBonus: 7,
    maxDurability: 16,
  },
  dark_ritual_bayonet: {
    id: 'dark_ritual_bayonet',
    category: 'weapon',
    name: { zh: '暗仪刺刀', en: 'Dark Ritual Bayonet' },
    description: { zh: '暗裔低语庭锻造的狭长黑钢刺刀：当理智低于 35 时，每次普攻额外 +3 伤害。', en: 'Narrow obsidian bayonet of the Darkkin Court; deals +3 bonus damage while Sanity < 35.' },
    badge: { zh: '武器 · +6 攻 · 理智<35时+3', en: 'Weapon · +6 ATK · +3 Sanity < 35' },
    basePrice: 49,
    stackable: false,
    atkBonus: 6,
    maxDurability: 16,
  },

  // ===== 药物、工具、材料、法术书与遗物 =====
  antidote: {
    id: 'antidote',
    category: 'medicine',
    name: { zh: '草药解毒剂', en: 'Herbal Antidote' },
    description: { zh: '苦涩的绿瓶药液，立即清除体内中毒状态。', en: 'Bitter tonic that immediately cures Poison.' },
    badge: { zh: '使用: 解除中毒', en: 'Use: Cure Poison' },
    basePrice: 14,
    stackable: true,
    curesPoison: true,
  },
  field_bandage: {
    id: 'field_bandage',
    category: 'medicine',
    name: { zh: '战地绷带', en: 'Field Bandage' },
    description: { zh: '涂有松脂药膏的亚麻绷带，恢复 8 点生命并立即止住流血。', en: 'Restores +8 HP and stops Bleeding.' },
    badge: { zh: '使用: +8 生命 · 止血', en: 'Use: +8 HP · Stop Bleed' },
    basePrice: 12,
    stackable: true,
    hpRestore: 8,
    curesBleeding: true,
  },
  stamina_tonic: {
    id: 'stamina_tonic',
    category: 'medicine',
    name: { zh: '精力药剂', en: 'Stamina Tonic' },
    description: { zh: '浓缩雪参饮剂，瞬间恢复 45 点体力。', en: 'Concentrated brew restoring +45 Stamina.' },
    badge: { zh: '使用: +45 体力', en: 'Use: +45 Stamina' },
    basePrice: 16,
    stackable: true,
    staminaRestore: 45,
  },
  mana_elixir: {
    id: 'mana_elixir',
    category: 'medicine',
    name: { zh: '灵泉药剂', en: 'Mana Elixir' },
    description: { zh: '闪烁蓝光的冷泉药瓶，恢复 20 点法力。', en: 'Cool blue phial restoring +20 Mana.' },
    badge: { zh: '使用: +20 法力', en: 'Use: +20 Mana' },
    basePrice: 16,
    stackable: true,
    manaRestore: 20,
  },
  pine_torch: {
    id: 'pine_torch',
    category: 'tool',
    name: { zh: '松脂火把', en: 'Pine Torch' },
    description: { zh: '可照明、驱兽并在烹饪生肉/野猪肉/麋鹿肉时消耗耐久取代体力消耗。', en: 'Provides firelight and cooks raw meats at the cost of 1 durability.' },
    badge: { zh: '工具 · 火源 · 耐久 5', en: 'Tool · Fire · 5 Dur' },
    basePrice: 10,
    stackable: false,
    maxDurability: 5,
    isFireSource: true,
  },
  whetstone: {
    id: 'whetstone',
    category: 'material',
    name: { zh: '磨刀石', en: 'Whetstone' },
    description: { zh: '武器修复材料，可为任意受损武器恢复 4 点耐久。', en: 'Repairs +4 durability on any equipped or carried weapon.' },
    badge: { zh: '修复: +4 武器耐久', en: 'Repair: +4 Durability' },
    basePrice: 12,
    stackable: true,
  },
  enhance_stone: {
    id: 'enhance_stone',
    category: 'material',
    name: { zh: '秘银锻石', en: 'Runed Forge Stone' },
    description: { zh: '强化材料，为武器永久提升 +2 攻击力并修复耐久（最多强化 3 次）。', en: 'Reinforces a weapon for +2 permanent ATK (up to 3 levels).' },
    badge: { zh: '强化: +2 武器攻击', en: 'Enhance: +2 Weapon ATK' },
    basePrice: 26,
    stackable: true,
  },
  ward_charm: {
    id: 'ward_charm',
    category: 'relic',
    name: { zh: '护林骨符', en: 'Ranger Ward Charm' },
    description: {
      zh: '刻有古纹的随身护符：携带时战斗受击伤害 -1，并可在特定寒潮与冰雾事件中抵御侵袭。',
      en: 'Carved bone talisman: reduces incoming combat hit damage by 1 while carried and unlocks shelter options in certain frost crisis events.',
    },
    badge: { zh: '遗物 · 战时减伤 -1', en: 'Relic · Combat DMG -1' },
    basePrice: 30,
    stackable: false,
  },
  cracked_compass: {
    id: 'cracked_compass',
    category: 'tool',
    name: { zh: '裂纹罗盘', en: 'Cracked Compass' },
    description: {
      zh: '指针微颤的旧铜罗盘：可在白毛风、迷雾或古日晷等特定探索事件中解锁辨位选项（无被动移速或体耗减免）。',
      en: 'Weathered brass compass: unlocks orientation choices in specific whiteout, fog, and ruin events (no passive movement discount).',
    },
    badge: { zh: '工具 · 事件辨位', en: 'Tool · Event Navigation' },
    basePrice: 18,
    stackable: false,
  },
  scrap_metal: {
    id: 'scrap_metal',
    category: 'material',
    name: { zh: '废铁零件', en: 'Scrap Metal' },
    description: { zh: '可用于野外锻造匕首或修补营地设施。', en: 'Salvaged metal used for forging blades.' },
    badge: { zh: '材料 · 锻造', en: 'Material · Forge' },
    basePrice: 8,
    stackable: true,
  },
  toxic_spore_gland: {
    id: 'toxic_spore_gland',
    category: 'relic',
    name: { zh: '剧毒孢子', en: 'Toxic Spore Sac' },
    description: { zh: '成长事件奖励：攻击时令敌人陷入中毒，每回合持续失去生命。', en: 'Growth Reward: Your attacks inflict Poison on enemies.' },
    badge: { zh: '能力遗物 · 攻击附毒', en: 'Relic · Poison Attacks' },
    basePrice: 50,
    stackable: false,
  },
  tome_ember_bolt: {
    id: 'tome_ember_bolt',
    category: 'spell_tome',
    name: { zh: '余烬弹法卷', en: 'Ember Bolt Tome' },
    description: { zh: '研读后习得法术「余烬弹」，不依赖武器攻击力。', en: 'Teaches Ember Bolt spell.' },
    badge: { zh: '法术书 · 习得余烬弹', en: 'Tome · Ember Bolt' },
    basePrice: 22,
    stackable: false,
    grantsSpell: 'ember_bolt',
  },
  tome_frost_needle: {
    id: 'tome_frost_needle',
    category: 'spell_tome',
    name: { zh: '霜针术法卷', en: 'Frost Needle Tome' },
    description: { zh: '研读后习得「霜针术」，造成寒霜法术伤害并有概率冻结敌人。', en: 'Teaches Frost Needle spell.' },
    badge: { zh: '法术书 · 习得霜针术', en: 'Tome · Frost Needle' },
    basePrice: 26,
    stackable: false,
    grantsSpell: 'frost_needle',
  },
  tome_whisper_mend: {
    id: 'tome_whisper_mend',
    category: 'spell_tome',
    name: { zh: '低语缝合法卷', en: 'Whisper Mend Tome' },
    description: { zh: '研读后习得「低语缝合」，消耗法力与少量理智恢复生命与体力。', en: 'Teaches Whisper Mend spell.' },
    badge: { zh: '法术书 · 习得低语缝合', en: 'Tome · Whisper Mend' },
    basePrice: 24,
    stackable: false,
    grantsSpell: 'whisper_mend',
  },
  tome_lucid_ward: {
    id: 'tome_lucid_ward',
    category: 'spell_tome',
    name: { zh: '清明结界法卷', en: 'Lucid Ward Tome' },
    description: { zh: '研读后习得「清明结界」，成功释放后获得正向理智反馈并震慑敌人。', en: 'Teaches Lucid Ward spell (grants positive Sanity feedback).' },
    badge: { zh: '法术书 · 习得清明结界', en: 'Tome · Lucid Ward' },
    basePrice: 28,
    stackable: false,
    grantsSpell: 'lucid_ward',
  },
  tome_abyssal_gaze: {
    id: 'tome_abyssal_gaze',
    category: 'spell_tome',
    name: { zh: '深渊凝视秘卷', en: 'Abyssal Gaze Scroll' },
    description: { zh: '仅低理智或暗裔信徒可驾驭的禁忌法术，造成撕裂精神的重创。', en: 'Forbidden scroll unlocked at low Sanity; deals heavy arcane damage.' },
    badge: { zh: '禁忌法卷 · 深渊凝视', en: 'Forbidden · Abyssal Gaze' },
    basePrice: 34,
    stackable: false,
    grantsSpell: 'abyssal_gaze',
  },
  tome_weaken: {
    id: 'tome_weaken',
    category: 'spell_tome',
    name: { zh: '乏力法卷', en: 'Weaken Tome' },
    description: { zh: '林间医师整理的神经衰弱术式手记，研读后习得「乏力」（已掌握时不消耗卷轴）。', en: 'Physician notes teaching the [Weaken] spell (not consumed if already learned).' },
    badge: { zh: '法术书 · 习得乏力', en: 'Tome · Weaken' },
    basePrice: 20,
    stackable: false,
    grantsSpell: 'weaken',
  },
  tome_empower: {
    id: 'tome_empower',
    category: 'spell_tome',
    name: { zh: '强力法卷', en: 'Empower Tome' },
    description: { zh: '猎屋老猎手刻录的蓄力战技秘本，研读后习得「强力」（已掌握时不消耗卷轴）。', en: 'Lodge combat manual teaching the [Empower] spell (not consumed if already learned).' },
    badge: { zh: '法术书 · 习得强力', en: 'Tome · Empower' },
    basePrice: 22,
    stackable: false,
    grantsSpell: 'empower',
  },
  tome_barrier: {
    id: 'tome_barrier',
    category: 'spell_tome',
    name: { zh: '屏障法卷', en: 'Barrier Tome' },
    description: { zh: '霜裔斥候传授的寒冰护障刻卷，研读后习得「屏障」（已掌握时不消耗卷轴）。', en: 'Frostborn defensive scroll teaching the [Barrier] spell (not consumed if already learned).' },
    badge: { zh: '法术书 · 习得屏障', en: 'Tome · Barrier' },
    basePrice: 24,
    stackable: false,
    grantsSpell: 'barrier',
  },
  tome_fireblast: {
    id: 'tome_fireblast',
    category: 'spell_tome',
    name: { zh: '爆炎法卷', en: 'Fireblast Tome' },
    description: { zh: '古祭坛残碑拓印的烈焰焚烧秘卷，研读后习得「爆炎」（已掌握时不消耗卷轴）。', en: 'Altar rubbing teaching the [Fireblast] spell (not consumed if already learned).' },
    badge: { zh: '法术书 · 习得爆炎', en: 'Tome · Fireblast' },
    basePrice: 30,
    stackable: false,
    grantsSpell: 'fireblast',
  },
  tome_reverse_technique: {
    id: 'tome_reverse_technique',
    category: 'spell_tome',
    name: { zh: '反转术式法卷', en: 'Reverse Technique Tome' },
    description: { zh: '荒原医师密藏的逆转止血手札，研读后习得「反转术式」（已掌握时不消耗卷轴）。', en: 'Physician treatise teaching [Reverse Technique] (not consumed if already learned).' },
    badge: { zh: '法术书 · 习得反转术式', en: 'Tome · Reverse Technique' },
    basePrice: 30,
    stackable: false,
    grantsSpell: 'reverse_technique',
  },
  tome_dark_erosion: {
    id: 'tome_dark_erosion',
    category: 'spell_tome',
    name: { zh: '暗蚀卷轴', en: 'Dark Erosion Scroll' },
    description: { zh: '暗裔低语庭流传的蚀魂秘卷，研读后习得「暗蚀」（已掌握时不消耗卷轴）。', en: 'Darkkin scroll teaching [Dark Erosion] (not consumed if already learned).' },
    badge: { zh: '法术书 · 习得暗蚀', en: 'Tome · Dark Erosion' },
    basePrice: 32,
    stackable: false,
    grantsSpell: 'dark_erosion',
  },
  tome_shadow: {
    id: 'tome_shadow',
    category: 'spell_tome',
    name: { zh: '影子法卷', en: 'Shadow Tome' },
    description: { zh: '尼克斯留下的幽影步手记，研读后习得「影子」（已掌握时不消耗卷轴）。', en: 'Nyx’s shadow-step scroll teaching [Shadow] (not consumed if already learned).' },
    badge: { zh: '法术书 · 习得影子', en: 'Tome · Shadow' },
    basePrice: 28,
    stackable: false,
    grantsSpell: 'shadow',
  },
  tome_you_are_pig: {
    id: 'tome_you_are_pig',
    category: 'spell_tome',
    name: { zh: '「你是猪」法卷', en: 'You Are Pig Tome' },
    description: { zh: '菌林奇谈中记载的荒诞变形咒卷，研读后习得「你是猪」（已掌握时不消耗卷轴）。', en: 'Whimsical fungoid scroll teaching [You Are Pig] (not consumed if already learned).' },
    badge: { zh: '法术书 · 习得你是猪', en: 'Tome · You Are Pig' },
    basePrice: 26,
    stackable: false,
    grantsSpell: 'you_are_pig',
  },
  tome_blizzard: {
    id: 'tome_blizzard',
    category: 'spell_tome',
    name: { zh: '暴风雪卷轴', en: 'Blizzard Scroll' },
    description: { zh: '嚎风雪脊冻岩中掘出的寒潮卷轴，研读后习得「暴风雪」（已掌握时不消耗卷轴）。', en: 'Ice-ridge scroll teaching [Blizzard] (not consumed if already learned).' },
    badge: { zh: '法术书 · 习得暴风雪', en: 'Tome · Blizzard' },
    basePrice: 36,
    stackable: false,
    grantsSpell: 'blizzard',
  },
  tome_blade_dance: {
    id: 'tome_blade_dance',
    category: 'spell_tome',
    name: { zh: '刀刃之舞法卷', en: 'Blade Dance Tome' },
    description: { zh: '猎屋深处传抄的御刃法术秘本，研读后习得「刀刃之舞」（已掌握时不消耗卷轴）。', en: 'Lodge arcane manual teaching [Blade Dance] (not consumed if already learned).' },
    badge: { zh: '法术书 · 习得刀刃之舞', en: 'Tome · Blade Dance' },
    basePrice: 34,
    stackable: false,
    grantsSpell: 'blade_dance',
  },
  tome_wilds_blessing: {
    id: 'tome_wilds_blessing',
    category: 'spell_tome',
    name: { zh: '荒野祝福法卷', en: 'Wilds Blessing Tome' },
    description: { zh: '圣林古松树皮刻录的林行祷文，研读后习得探索法术「荒野祝福」（已掌握时不消耗卷轴）。', en: 'Sacred grove scroll teaching exploration spell [Wilds Blessing] (not consumed if already learned).' },
    badge: { zh: '探索法卷 · 荒野祝福', en: 'Exploration Tome · Wilds Blessing' },
    basePrice: 28,
    stackable: false,
    grantsSpell: 'wilds_blessing',
  },
  tome_abundance: {
    id: 'tome_abundance',
    category: 'spell_tome',
    name: { zh: '丰饶法卷', en: 'Abundance Tome' },
    description: { zh: '果园残墙抄录的植物催生秘记，研读后习得探索法术「丰饶」（已掌握时不消耗卷轴）。', en: 'Orchard scroll teaching exploration spell [Abundance] (not consumed if already learned).' },
    badge: { zh: '探索法卷 · 丰饶', en: 'Exploration Tome · Abundance' },
    basePrice: 24,
    stackable: false,
    grantsSpell: 'abundance',
  },
  tome_alchemy: {
    id: 'tome_alchemy',
    category: 'spell_tome',
    name: { zh: '炼金术法卷', en: 'Alchemy Tome' },
    description: { zh: '荒野炼金师留下的省力配制药谱，研读后习得经济法术「炼金术」（已掌握时不消耗卷轴）。', en: 'Alchemist handbook teaching [Alchemy] (not consumed if already learned).' },
    badge: { zh: '经济法卷 · 炼金术', en: 'Utility Tome · Alchemy' },
    basePrice: 24,
    stackable: false,
    grantsSpell: 'alchemy',
  },
  tome_charm: {
    id: 'tome_charm',
    category: 'spell_tome',
    name: { zh: '魅力法卷', en: 'Charm Tome' },
    description: { zh: '商路老客密传的议价言辞秘卷，研读后习得经济法术「魅力」（已掌握时不消耗卷轴）。', en: 'Caravan rhetoric scroll teaching [Charm] (not consumed if already learned).' },
    badge: { zh: '经济法卷 · 魅力', en: 'Trade Tome · Charm' },
    basePrice: 26,
    stackable: false,
    grantsSpell: 'charm',
  },

  // ===== V0.4.0 新增 10 种材料（含强化涂层） =====
  pine_resin: {
    id: 'pine_resin',
    category: 'material',
    name: { zh: '松脂', en: 'Pine Resin' },
    description: { zh: '从雪松树干凝结出的琥珀树脂，是炼金溶剂与制作火把、绷带、涂层的常用基础材料。', en: 'Amber resin scraped from frost pines; used in alchemy, torches, bandages, and coatings.' },
    badge: { zh: '材料 · 炼金/整备', en: 'Material · Alchemy/Craft' },
    basePrice: 6,
    stackable: true,
  },
  tough_vine: {
    id: 'tough_vine',
    category: 'material',
    name: { zh: '坚韧藤蔓', en: 'Tough Vine' },
    description: { zh: '潮湿林地生长的韧性木藤，可用于绑扎战地绷带、猎骨长矛与炼制静林露。', en: 'Supple forest vine used for binding bandages, spears, and brewing Quietwood Dew.' },
    badge: { zh: '材料 · 整备/炼金', en: 'Material · Craft/Alchemy' },
    basePrice: 8,
    stackable: true,
  },
  charcoal: {
    id: 'charcoal',
    category: 'material',
    name: { zh: '木炭', en: 'Charcoal' },
    description: { zh: '炭化充分的冷木炭块，可用于制作火把与吸附毒素炼制净化药剂、血犬血清。', en: 'Dense wood charcoal used for torches, purifying tonics, and bloodhound brews.' },
    badge: { zh: '材料 · 火把/炼金', en: 'Material · Torch/Alchemy' },
    basePrice: 5,
    stackable: true,
  },
  boar_hide: {
    id: 'boar_hide',
    category: 'material',
    name: { zh: '粗韧猪皮', en: 'Boar Hide' },
    description: { zh: '霜獠野猪厚实坚硬的毛皮，研磨萃取后可用于炼制铁皮药剂。', en: 'Thick, bristled hide of a frost boar; key reagent for Ironskin Tonic.' },
    badge: { zh: '材料 · 炼金', en: 'Material · Alchemy' },
    basePrice: 10,
    stackable: true,
  },
  bone_material: {
    id: 'bone_material',
    category: 'material',
    name: { zh: '寒地兽骨', en: 'Frostland Bone' },
    description: { zh: '经风雪风化的坚硬兽骨，适合打磨磨刀石、锻造长矛战斧与炼制铁皮/霜髓药剂。', en: 'Dense frost-cured beast bone for whetstones, weapons, and defensive brews.' },
    badge: { zh: '材料 · 锻造/炼金', en: 'Material · Forge/Alchemy' },
    basePrice: 8,
    stackable: true,
  },
  shadow_shard: {
    id: 'shadow_shard',
    category: 'material',
    name: { zh: '暗影碎片', en: 'Shadow Shard' },
    description: { zh: '暗裔气息凝成的幽暗晶屑，是炼制强效法力药水与月露的稀有催化物。', en: 'Crystallized Darkkin dusk; rare catalyst for Greater Mana Elixir and Moon Dew.' },
    badge: { zh: '稀有材料 · 暗裔炼金', en: 'Rare Material · Shadow Alchemy' },
    basePrice: 18,
    stackable: true,
  },
  life_essence: {
    id: 'life_essence',
    category: 'material',
    name: { zh: '生命精华', en: 'Life Essence' },
    description: { zh: '凝聚林野活性的翠色原液，可用于炼制强效生命药水、静林露与血犬血清。', en: 'Concentrated vitality sap used for Greater Health Potion, Quietwood Dew, and Bloodhound Serum.' },
    badge: { zh: '稀有材料 · 生机炼金', en: 'Rare Material · Vital Alchemy' },
    basePrice: 24,
    stackable: true,
  },
  frost_core: {
    id: 'frost_core',
    category: 'material',
    name: { zh: '霜核', en: 'Frost Core' },
    description: { zh: '极寒生灵体内凝结的蓝白晶核，是锻造霜铁战斧与炼制霜髓药剂的稀有核心。', en: 'Crystalline cold core used to forge Frostiron Axe and brew Frostmarrow Elixir.' },
    badge: { zh: '稀有材料 · 寒霜锻造/炼金', en: 'Rare Material · Frost Core' },
    basePrice: 28,
    stackable: true,
  },
  giant_elk_antler: {
    id: 'giant_elk_antler',
    category: 'material',
    name: { zh: '巨鹿角', en: 'Giant Elk Antler' },
    description: { zh: '荒野巨鹿留下的古老圣角，通体缠绕冷白灵纹，是极稀有的高阶交易珍材。', en: 'Ancient sovereign antler of the Giant Elk; an ultra-rare relic material.' },
    badge: { zh: '极稀有材料 · 巨鹿遗珍', en: 'Very Rare · Giant Elk Relic' },
    basePrice: 42,
    stackable: false,
  },
  reinforced_coating: {
    id: 'reinforced_coating',
    category: 'material',
    name: { zh: '强化涂层', en: 'Reinforced Coating' },
    description: { zh: '一次性刃面炼金涂层：为目标武器修复 6 点耐久，并在接下来 3 场普攻战斗中提供 +2 攻击（不可叠加或重涂）。', en: 'One-time blade coating: repairs +6 durability and grants +2 ATK for 3 combats with strikes (non-stackable).' },
    badge: { zh: '涂层: 修6耐久 · 3战+2攻', en: 'Coating: +6 Dur · +2 ATK (3 combats)' },
    basePrice: 30,
    stackable: true,
    weaponCoating: {
      repairDurability: POTION_RULES.coatingRepairDurability,
      atkBonus: POTION_RULES.coatingAtkBonus,
      combats: POTION_RULES.coatingCombats,
    },
  },

  // ===== V0.4.0 新增 11 种药水 =====
  minor_health_potion: {
    id: 'minor_health_potion',
    category: 'medicine',
    name: { zh: '小型生命药水', en: 'Minor Health Potion' },
    description: { zh: '以红浆果与松脂调制的温和红药，饮用立即恢复 10 点生命（不止血）。', en: 'Mild red berry brew restoring +10 HP immediately (does not cure bleeding).' },
    badge: { zh: '使用: +10 生命', en: 'Use: +10 HP' },
    basePrice: 12,
    stackable: true,
    hpRestore: 10,
  },
  calming_potion: {
    id: 'calming_potion',
    category: 'medicine',
    name: { zh: '宁神药水', en: 'Calming Potion' },
    description: { zh: '蓝浆果浸渍的安神冷剂，饮用恢复 16 点理智。', en: 'Soothing blue-berry infusion restoring +16 Sanity.' },
    badge: { zh: '使用: +16 理智', en: 'Use: +16 Sanity' },
    basePrice: 15,
    stackable: true,
    sanityRestore: 16,
  },
  greater_health_potion: {
    id: 'greater_health_potion',
    category: 'medicine',
    name: { zh: '强效生命药水', en: 'Greater Health Potion' },
    description: { zh: '融入生命精华的浓缩愈合药剂，立即恢复 18 点生命。', en: 'Concentrated restorative brew infused with Life Essence, restoring +18 HP.' },
    badge: { zh: '使用: +18 生命', en: 'Use: +18 HP' },
    basePrice: 26,
    stackable: true,
    hpRestore: 18,
  },
  greater_calming_potion: {
    id: 'greater_calming_potion',
    category: 'medicine',
    name: { zh: '强效宁神药水', en: 'Greater Calming Potion' },
    description: { zh: '以松茸精炼的高阶镇定剂，恢复 32 点理智并令接下来 2 次探索行动免受负向理智损耗。', en: 'Refined matsutake draught: restores +32 Sanity and shields against Sanity loss for 2 exploration actions.' },
    badge: { zh: '使用: +32 理智 · 2次免降', en: 'Use: +32 Sanity · 2-act Guard' },
    basePrice: 28,
    stackable: true,
    sanityRestore: 32,
    grantSanityGuardActions: POTION_RULES.greaterCalmingSanityGuardActions,
  },
  greater_mana_elixir: {
    id: 'greater_mana_elixir',
    category: 'medicine',
    name: { zh: '强效法力药水', en: 'Greater Mana Elixir' },
    description: { zh: '以暗影碎片增幅的高浓度灵泉，立即恢复 38 点法力。', en: 'Shadow-catalyzed elixir restoring +38 Mana immediately.' },
    badge: { zh: '使用: +38 法力', en: 'Use: +38 Mana' },
    basePrice: 28,
    stackable: true,
    manaRestore: 38,
  },
  purifying_draught: {
    id: 'purifying_draught',
    category: 'medicine',
    name: { zh: '净化药剂', en: 'Purifying Draught' },
    description: { zh: '同时清除中毒、流血与反胃，并随机驱散 1 个诅咒（不解除烟瘾）。', en: 'Cures Poison, Bleeding, and Nausea, and dispels 1 random Curse (does not cure Nicotine Addiction).' },
    badge: { zh: '使用: 解毒/止血/消反胃 · 驱1诅咒', en: 'Use: Cure Ailments · -1 Curse' },
    basePrice: 26,
    stackable: true,
    curesPoison: true,
    curesBleeding: true,
    curesNausea: true,
    curesRandomCurseCount: 1,
  },
  ironskin_tonic: {
    id: 'ironskin_tonic',
    category: 'medicine',
    name: { zh: '铁皮药剂', en: 'Ironskin Tonic' },
    description: { zh: '饮后皮肤泛起青铁般韧性：4 战斗回合内受击伤害 -30%（与庇护合计减伤上限 50%，最低 1 伤）。', en: 'Hardens skin for 4 combat rounds: -30% incoming damage (50% combined cap with Ward, min 1 damage).' },
    badge: { zh: '战时4回合: 减伤30%', en: '4 Combat Rounds: -30% DMG' },
    basePrice: 24,
    stackable: true,
    grantModifier: { id: 'potion_ironskin', duration: 4, durationUnit: 'combat_round' },
  },
  moon_dew: {
    id: 'moon_dew',
    category: 'medicine',
    name: { zh: '月露', en: 'Moon Dew' },
    description: { zh: '冷白微光露液：立即恢复 14 理智与 14 法力，3 战斗回合内战斗施法负向理智消耗减半（向上取整）。', en: 'Restores +14 Sanity & +14 Mana; halves negative Sanity cost of combat spells (rounded up) for 3 combat rounds.' },
    badge: { zh: '使用: +14理智/+14法力 · 3回合减耗', en: '+14 San/Mana · 3r Half Cast Sanity' },
    basePrice: 30,
    stackable: true,
    sanityRestore: 14,
    manaRestore: 14,
    grantModifier: { id: 'potion_moon_dew', duration: 3, durationUnit: 'combat_round' },
  },
  quietwood_dew: {
    id: 'quietwood_dew',
    category: 'medicine',
    name: { zh: '静林露', en: 'Quietwood Dew' },
    description: { zh: '散发静谧松香的林野露水：恢复 25 体力、降低 8 点荒野呼唤（不低于当前区域深度），3 次探索行动内移动体耗 -3。', en: 'Restores +25 Stamina, -8 Wilds Call (to node floor), and -3 move Stamina cost for 3 exploration actions.' },
    badge: { zh: '+25体 · 呼唤-8 · 3次移动-3体', en: '+25 Sta · -8 Call · 3a Move -3' },
    basePrice: 30,
    stackable: true,
    staminaRestore: 25,
    wildsCallDelta: -8,
    grantModifier: { id: 'potion_quietwood', duration: 3, durationUnit: 'exploration_action' },
  },
  bloodhound_serum: {
    id: 'bloodhound_serum',
    category: 'medicine',
    name: { zh: '血犬血清', en: 'Bloodhound Serum' },
    description: { zh: '饮用代价 -4 生命（生命 ≤ 4 禁饮）；2 场战斗内物理伤害 ×1.25，每回合首次物理命中回复 2 生命（每回合上限 1 次）。', en: 'Costs 4 HP (blocked if HP <= 4); for 2 combats, physical damage ×1.25 and +2 HP on first physical hit each round.' },
    badge: { zh: '-4生命 · 2战: 物攻×1.25/回血', en: '-4 HP · 2 Combats: ×1.25 ATK/Heal' },
    basePrice: 32,
    stackable: true,
    hpCost: POTION_RULES.bloodhoundHpCost,
    grantModifier: { id: 'potion_bloodhound', duration: 2, durationUnit: 'combat_encounter' },
  },
  frostmarrow_elixir: {
    id: 'frostmarrow_elixir',
    category: 'medicine',
    name: { zh: '霜髓药剂', en: 'Frostmarrow Elixir' },
    description: { zh: '极寒凝髓药液：4 战斗回合内普攻 35% 概率冻结敌人 1 回合，且受霜裔或暴雪环境反击伤害额外 -2（最低 1 伤）。', en: 'For 4 combat rounds: 35% freeze chance on physical strike, and -2 damage from Frostborn/Blizzard counters (min 1).' },
    badge: { zh: '战时4回合: 35%冻结/抗寒-2伤', en: '4r: 35% Freeze / -2 Cold Counter' },
    basePrice: 34,
    stackable: true,
    grantModifier: { id: 'potion_frostmarrow', duration: 4, durationUnit: 'combat_round' },
  },
};

function remainingFraction(current: number | undefined, maximum: number): number {
  if (current === undefined || !Number.isFinite(current) || !Number.isFinite(maximum) || maximum <= 0) return 0;
  return Math.max(0, Math.min(1, current / maximum));
}

/** 单件卖价。先按实例折算，最后只向下取整一次。0 表示不可出售。 */
export function getItemSellPrice(item: InventoryItem): number {
  if (!Object.hasOwn(ITEMS_CATALOG, item.itemId) || !Number.isSafeInteger(item.quantity) || item.quantity <= 0) return 0;
  const def = ITEMS_CATALOG[item.itemId];
  let factor = 1;
  if (!def.stackable) {
    const maxDurability = item.maxDurability ?? def.maxDurability;
    if (maxDurability !== undefined) {
      const floor = TRADE_CONFIG.brokenDurabilitySellFloorFactor;
      factor = floor + (1 - floor) * remainingFraction(item.durability, maxDurability);
    }
    const maxCharges = item.maxCharges ?? (item.itemId === 'sugarcane' ? STATUS_CONFIG.sugarcaneMaxUses : undefined);
    if (maxCharges !== undefined) {
      factor = Math.min(factor, remainingFraction(item.charges, maxCharges));
    }
  }
  return Math.max(1, Math.floor(def.basePrice * TRADE_CONFIG.sellPriceFactor * factor));
}

export interface CookingRecipe {
  id: string;
  inputFood: FoodId;
  outputFood: FoodId;
  note: LocalizedText;
}

/**
 * 统一烹饪系统：支持消耗火把耐久或消耗 50 体力将生肉/野猪肉/麋鹿肉制成熟食
 */
export const COOKING_RECIPES: CookingRecipe[] = [
  {
    id: 'cook_raw_meat',
    inputFood: 'raw_meat',
    outputFood: 'cooked_meat',
    note: {
      zh: '将生肉烤熟，去除反胃并大幅提升饱食与体力恢复。',
      en: 'Roast Raw Meat to remove nausea and boost Satiety/Stamina recovery.',
    },
  },
  {
    id: 'cook_boar_meat',
    inputFood: 'boar_meat',
    outputFood: 'cooked_boar_meat',
    note: {
      zh: '将野猪肉烤熟，消除反胃并保留丰沛热量。',
      en: 'Roast Wild Boar Meat to remove nausea and gain hearty recovery.',
    },
  },
  {
    id: 'cook_elk_meat',
    inputFood: 'elk_meat',
    outputFood: 'cooked_elk_meat',
    note: {
      zh: '将巨鹿肉慢火烹熟，达成全部状态回满与雄壮觉醒。',
      en: 'Roast Giant Elk Meat to restore all resources to full and grant Majestic.',
    },
  },
];

export interface FieldCraftIngredient {
  itemId: ItemId;
  quantity: number;
}

export interface FieldCraftRecipe {
  id: string;
  /** 兼容旧版：按物品 ID 列表声明配方原料（重复项自动合并计数） */
  ingredients: readonly ItemId[];
  /** 可选扩展：带数量的原料清单；存在时优先使用，供后续多数量合成无缝接入 */
  requiredIngredients?: readonly FieldCraftIngredient[];
  /** 可选扩展：所需火源耐久消耗（未设置时为 0） */
  fireDurabilityCost?: number;
  /** 可选扩展：所需体力消耗（未设置时为 0） */
  staminaCost?: number;
  result: ItemId;
  note: LocalizedText;
}

/**
 * 归一化读取野外合成/锻造配方所需原料列表（自动合并同类物品数量，保持声明顺序）。
 */
export function getFieldCraftIngredients(recipe: FieldCraftRecipe): FieldCraftIngredient[] {
  const counts = new Map<ItemId, number>();
  if (recipe.requiredIngredients && recipe.requiredIngredients.length > 0) {
    for (const entry of recipe.requiredIngredients) {
      if (entry.quantity <= 0) continue;
      counts.set(entry.itemId, (counts.get(entry.itemId) ?? 0) + entry.quantity);
    }
  } else {
    for (const itemId of recipe.ingredients) {
      counts.set(itemId, (counts.get(itemId) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries()).map(([itemId, quantity]) => ({ itemId, quantity }));
}

export const FIELD_CRAFT_RECIPES: FieldCraftRecipe[] = [
  {
    id: 'craft_rusty_dagger',
    ingredients: ['scrap_metal', 'pine_torch'],
    result: 'rusty_dagger',
    note: {
      zh: '借火把将废铁敲打成基础近战匕首。',
      en: 'Hammer Scrap Metal over torchlight into a Rusty Dagger.',
    },
  },
  {
    id: 'craft_ember_blade',
    ingredients: ['rusty_dagger', 'enhance_stone'],
    result: 'ember_blade',
    note: {
      zh: '以秘银锻石重铸匕首，锻造为兼具火源的余烬之刃。',
      en: 'Reforge Rusty Dagger with Runed Forge Stone into an Ember Blade.',
    },
  },
];

/**
 * V0.4.0 统一制作配方注册表（25 个配方：烹饪 3 + 锻造整备 8 + 炼金 14）
 */
export const CRAFT_RECIPES: CraftRecipe[] = [
  // ===== 烹饪 (3) =====
  {
    id: 'cook_raw_meat',
    station: 'cooking',
    name: { zh: '烤制熟肉', en: 'Cook Raw Meat' },
    description: COOKING_RECIPES[0].note,
    ingredients: [{ itemId: 'raw_meat', quantity: 1 }],
    result: 'cooked_meat',
    fireDurabilityCost: STATUS_CONFIG.cookTorchDurabilityCost,
    allowStaminaFallback: true,
  },
  {
    id: 'cook_boar_meat',
    station: 'cooking',
    name: { zh: '烤制野猪肉', en: 'Cook Wild Boar Meat' },
    description: COOKING_RECIPES[1].note,
    ingredients: [{ itemId: 'boar_meat', quantity: 1 }],
    result: 'cooked_boar_meat',
    fireDurabilityCost: STATUS_CONFIG.cookTorchDurabilityCost,
    allowStaminaFallback: true,
  },
  {
    id: 'cook_elk_meat',
    station: 'cooking',
    name: { zh: '慢烤巨鹿肉', en: 'Cook Giant Elk Meat' },
    description: COOKING_RECIPES[2].note,
    ingredients: [{ itemId: 'elk_meat', quantity: 1 }],
    result: 'cooked_elk_meat',
    fireDurabilityCost: STATUS_CONFIG.cookTorchDurabilityCost,
    allowStaminaFallback: true,
  },

  // ===== 锻造整备 (8) =====
  {
    id: 'craft_rusty_dagger',
    station: 'forging',
    name: { zh: '锻造锈蚀匕首', en: 'Forge Rusty Dagger' },
    description: FIELD_CRAFT_RECIPES[0].note,
    ingredients: [
      { itemId: 'scrap_metal', quantity: 1 },
      { itemId: 'pine_torch', quantity: 1 },
    ],
    result: 'rusty_dagger',
  },
  {
    id: 'craft_ember_blade',
    station: 'forging',
    name: { zh: '重铸余烬之刃', en: 'Reforge Ember Blade' },
    description: FIELD_CRAFT_RECIPES[1].note,
    ingredients: [
      { itemId: 'rusty_dagger', quantity: 1 },
      { itemId: 'enhance_stone', quantity: 1 },
    ],
    result: 'ember_blade',
  },
  {
    id: 'craft_pine_torch',
    station: 'forging',
    name: { zh: '绑扎松脂火把', en: 'Craft Pine Torch' },
    description: { zh: '以松脂与木炭缠扎成可照明与生火的火把。', en: 'Bind Pine Resin and Charcoal into a usable Pine Torch.' },
    ingredients: [
      { itemId: 'pine_resin', quantity: 2 },
      { itemId: 'charcoal', quantity: 1 },
    ],
    result: 'pine_torch',
    staminaCost: 4,
  },
  {
    id: 'craft_field_bandage',
    station: 'forging',
    name: { zh: '编织战地绷带', en: 'Craft Field Bandage' },
    description: { zh: '将坚韧藤蔓浸渍松脂制成止血疗伤绷带。', en: 'Weave Tough Vine with Pine Resin into a Field Bandage.' },
    ingredients: [
      { itemId: 'tough_vine', quantity: 1 },
      { itemId: 'pine_resin', quantity: 1 },
    ],
    result: 'field_bandage',
    staminaCost: 4,
  },
  {
    id: 'craft_whetstone',
    station: 'forging',
    name: { zh: '打磨磨刀石', en: 'Craft Whetstone' },
    description: { zh: '用废铁与寒地兽骨磨制成武器修复磨刀石。', en: 'Shape Scrap Metal and Frostland Bone into a Whetstone.' },
    ingredients: [
      { itemId: 'scrap_metal', quantity: 1 },
      { itemId: 'bone_material', quantity: 1 },
    ],
    result: 'whetstone',
    staminaCost: 6,
  },
  {
    id: 'craft_hunter_spear',
    station: 'forging',
    name: { zh: '锻造猎骨长矛', en: 'Craft Bone Hunter Spear' },
    description: { zh: '以废铁、兽骨与藤蔓组装长柄猎骨长矛。', en: 'Assemble Scrap Metal, Frostland Bone, and Tough Vine into a Hunter Spear.' },
    ingredients: [
      { itemId: 'scrap_metal', quantity: 1 },
      { itemId: 'bone_material', quantity: 2 },
      { itemId: 'tough_vine', quantity: 1 },
    ],
    result: 'hunter_spear',
    staminaCost: 8,
  },
  {
    id: 'craft_frost_axe',
    station: 'forging',
    name: { zh: '淬锻霜铁战斧', en: 'Forge Frostiron Axe' },
    description: { zh: '借火源将双份废铁、霜核与兽骨淬锻为霜铁战斧。', en: 'Forge two Scrap Metal, Frost Core, and Bone over fire into a Frostiron Axe.' },
    ingredients: [
      { itemId: 'scrap_metal', quantity: 2 },
      { itemId: 'frost_core', quantity: 1 },
      { itemId: 'bone_material', quantity: 1 },
    ],
    result: 'frost_axe',
    staminaCost: 10,
    fireDurabilityCost: 1,
  },
  {
    id: 'craft_reinforced_coating',
    station: 'forging',
    name: { zh: '调制强化涂层', en: 'Craft Reinforced Coating' },
    description: { zh: '将松脂与秘银锻石研磨融合为一次性武器强化涂层。', en: 'Blend Pine Resin and Runed Forge Stone into a Reinforced Coating.' },
    ingredients: [
      { itemId: 'pine_resin', quantity: 1 },
      { itemId: 'enhance_stone', quantity: 1 },
    ],
    result: 'reinforced_coating',
    staminaCost: 6,
  },

  // ===== 炼金 (14，营地/废弃猎屋免体力) =====
  {
    id: 'brew_minor_health',
    station: 'alchemy',
    name: { zh: '炼制小型生命药水', en: 'Brew Minor Health Potion' },
    description: { zh: '红浆果与松脂温和萃取，恢复 10 点生命。', en: 'Extract Red Berries with Pine Resin (+10 HP).' },
    ingredients: [
      { itemId: 'red_berry', quantity: 2 },
      { itemId: 'pine_resin', quantity: 1 },
    ],
    result: 'minor_health_potion',
    staminaCost: 4,
    freeStaminaAtCampOrCabin: true,
  },
  {
    id: 'brew_calming_potion',
    station: 'alchemy',
    name: { zh: '炼制宁神药水', en: 'Brew Calming Potion' },
    description: { zh: '蓝浆果与松脂冷萃而成，恢复 16 点理智。', en: 'Cold-steep Blue Berries with Pine Resin (+16 Sanity).' },
    ingredients: [
      { itemId: 'blue_berry', quantity: 2 },
      { itemId: 'pine_resin', quantity: 1 },
    ],
    result: 'calming_potion',
    staminaCost: 4,
    freeStaminaAtCampOrCabin: true,
  },
  {
    id: 'brew_antidote',
    station: 'alchemy',
    name: { zh: '炼制草药解毒剂', en: 'Brew Herbal Antidote' },
    description: { zh: '以奶白蘑菇与松脂提纯解除中毒的药剂。', en: 'Distill Milk Mushroom and Pine Resin to cure Poison.' },
    ingredients: [
      { itemId: 'milk_mushroom', quantity: 1 },
      { itemId: 'pine_resin', quantity: 1 },
    ],
    result: 'antidote',
    staminaCost: 4,
    freeStaminaAtCampOrCabin: true,
  },
  {
    id: 'brew_stamina_tonic',
    station: 'alchemy',
    name: { zh: '炼制精力药剂', en: 'Brew Stamina Tonic' },
    description: { zh: '黄浆果与松脂浓缩精酿，回复 45 点体力。', en: 'Concentrate Yellow Berries with Pine Resin (+45 Stamina).' },
    ingredients: [
      { itemId: 'yellow_berry', quantity: 2 },
      { itemId: 'pine_resin', quantity: 1 },
    ],
    result: 'stamina_tonic',
    staminaCost: 4,
    freeStaminaAtCampOrCabin: true,
  },
  {
    id: 'brew_mana_elixir',
    station: 'alchemy',
    name: { zh: '炼制灵泉药剂', en: 'Brew Mana Elixir' },
    description: { zh: '紫浆果与蓝浆果调和灵气，回复 20 点法力。', en: 'Harmonize Purple and Blue Berries (+20 Mana).' },
    ingredients: [
      { itemId: 'purple_berry', quantity: 1 },
      { itemId: 'blue_berry', quantity: 1 },
    ],
    result: 'mana_elixir',
    staminaCost: 4,
    freeStaminaAtCampOrCabin: true,
  },
  {
    id: 'brew_greater_health',
    station: 'alchemy',
    name: { zh: '炼制强效生命药水', en: 'Brew Greater Health Potion' },
    description: { zh: '以生命精华强化小型生命药水，回复 18 点生命。', en: 'Infuse Minor Health Potion with Life Essence (+18 HP).' },
    ingredients: [
      { itemId: 'minor_health_potion', quantity: 1 },
      { itemId: 'life_essence', quantity: 1 },
    ],
    result: 'greater_health_potion',
    staminaCost: 6,
    freeStaminaAtCampOrCabin: true,
  },
  {
    id: 'brew_greater_calming',
    station: 'alchemy',
    name: { zh: '炼制强效宁神药水', en: 'Brew Greater Calming Potion' },
    description: { zh: '以松茸精炼宁神药水，回复 32 理智并获 2 次探索免降护盾。', en: 'Refine Calming Potion with Matsutake (+32 Sanity, 2-action guard).' },
    ingredients: [
      { itemId: 'calming_potion', quantity: 1 },
      { itemId: 'matsutake', quantity: 1 },
    ],
    result: 'greater_calming_potion',
    staminaCost: 6,
    freeStaminaAtCampOrCabin: true,
  },
  {
    id: 'brew_greater_mana',
    station: 'alchemy',
    name: { zh: '炼制强效法力药水', en: 'Brew Greater Mana Elixir' },
    description: { zh: '以暗影碎片增幅灵泉药剂，回复 38 点法力。', en: 'Catalyze Mana Elixir with Shadow Shard (+38 Mana).' },
    ingredients: [
      { itemId: 'mana_elixir', quantity: 1 },
      { itemId: 'shadow_shard', quantity: 1 },
    ],
    result: 'greater_mana_elixir',
    staminaCost: 6,
    freeStaminaAtCampOrCabin: true,
  },
  {
    id: 'brew_purifying_draught',
    station: 'alchemy',
    name: { zh: '炼制净化药剂', en: 'Brew Purifying Draught' },
    description: { zh: '解毒剂、奶白蘑菇与木炭合炼，清除异常并随机驱散 1 个诅咒。', en: 'Combine Antidote, Milk Mushroom, and Charcoal to purge ailments & 1 curse.' },
    ingredients: [
      { itemId: 'antidote', quantity: 1 },
      { itemId: 'milk_mushroom', quantity: 1 },
      { itemId: 'charcoal', quantity: 1 },
    ],
    result: 'purifying_draught',
    staminaCost: 6,
    freeStaminaAtCampOrCabin: true,
  },
  {
    id: 'brew_ironskin_tonic',
    station: 'alchemy',
    name: { zh: '炼制铁皮药剂', en: 'Brew Ironskin Tonic' },
    description: { zh: '粗韧猪皮、寒地兽骨与松脂熬制，4 战斗回合减伤 30%。', en: 'Boil Boar Hide, Bone, and Resin for 4 combat rounds of -30% damage.' },
    ingredients: [
      { itemId: 'boar_hide', quantity: 1 },
      { itemId: 'bone_material', quantity: 1 },
      { itemId: 'pine_resin', quantity: 1 },
    ],
    result: 'ironskin_tonic',
    staminaCost: 6,
    freeStaminaAtCampOrCabin: true,
  },
  {
    id: 'brew_moon_dew',
    station: 'alchemy',
    name: { zh: '炼制月露', en: 'Brew Moon Dew' },
    description: { zh: '蓝浆果与暗影碎片凝露，回 14 理智/法力且 3 回合施法理智耗减半。', en: 'Condense Blue Berries and Shadow Shard (+14 San/Mana, 3r half cast Sanity).' },
    ingredients: [
      { itemId: 'blue_berry', quantity: 2 },
      { itemId: 'shadow_shard', quantity: 1 },
    ],
    result: 'moon_dew',
    staminaCost: 6,
    freeStaminaAtCampOrCabin: true,
  },
  {
    id: 'brew_quietwood_dew',
    station: 'alchemy',
    name: { zh: '炼制静林露', en: 'Brew Quietwood Dew' },
    description: { zh: '松脂、藤蔓与生命精华合酿，回 25 体、呼唤 -8、3 次移动减体。', en: 'Distill Resin, Vine, and Life Essence (+25 Sta, -8 Call, 3a move -3).' },
    ingredients: [
      { itemId: 'pine_resin', quantity: 2 },
      { itemId: 'tough_vine', quantity: 1 },
      { itemId: 'life_essence', quantity: 1 },
    ],
    result: 'quietwood_dew',
    staminaCost: 6,
    freeStaminaAtCampOrCabin: true,
  },
  {
    id: 'brew_bloodhound_serum',
    station: 'alchemy',
    name: { zh: '炼制血犬血清', en: 'Brew Bloodhound Serum' },
    description: { zh: '生肉、生命精华与木炭提纯，2 战物理 ×1.25 且每回合首击吸血。', en: 'Synthesize Raw Meat, Life Essence, and Charcoal (2 combats ×1.25 ATK & heal).' },
    ingredients: [
      { itemId: 'raw_meat', quantity: 1 },
      { itemId: 'life_essence', quantity: 1 },
      { itemId: 'charcoal', quantity: 1 },
    ],
    result: 'bloodhound_serum',
    staminaCost: 6,
    freeStaminaAtCampOrCabin: true,
  },
  {
    id: 'brew_frostmarrow_elixir',
    station: 'alchemy',
    name: { zh: '炼制霜髓药剂', en: 'Brew Frostmarrow Elixir' },
    description: { zh: '霜核、兽骨与松脂凝萃，4 战斗回合 35% 冻结且抗寒反击 -2 伤。', en: 'Concentrate Frost Core, Bone, and Resin (4r 35% freeze & -2 cold counter).' },
    ingredients: [
      { itemId: 'frost_core', quantity: 1 },
      { itemId: 'bone_material', quantity: 1 },
      { itemId: 'pine_resin', quantity: 1 },
    ],
    result: 'frostmarrow_elixir',
    staminaCost: 8,
    freeStaminaAtCampOrCabin: true,
  },
];

export const BASIC_RANDOM_FOODS: FoodId[] = [
  'unknown_tuber',
  'red_berry',
  'blue_berry',
  'yellow_berry',
  'raw_meat',
  'milk_mushroom',
];

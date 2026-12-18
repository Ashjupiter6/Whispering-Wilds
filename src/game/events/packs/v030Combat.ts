import { REPUTATION_DELTA_TIERS } from '../../config.ts';
import type { GameEvent } from '../../types.ts';
import { normalizeUnitRoll } from '../resolver.ts';

/**
 * Batch 2: 战斗遭遇与特殊敌人事件包（10 个）
 * 所有事件均只引用已注册合法敌人，且全部提供至少一种“特殊方式规避战斗”选项。
 */
export const V030_COMBAT_EVENTS: GameEvent[] = [
  // 1. 雪狼残群围猎
  {
    id: 'v3_cmb_wolf_pack_encircle',
    arc: 'wilds_v3',
    v3Category: 'combat',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '饥饿雪狼的合围嘶吼', en: 'Encircling Snow Wolf Stalker' },
    description: {
      zh: '枯松后蹿出一头瘦骨嶙峋的雪原灰狼，脖颈毛发结着冰渣，压低喉咙死死盯着你的腰包，另一侧雪灌木也在沙沙作响。',
      en: 'A gaunt snow wolf pads from behind the pines with frost-caked fur, staring fixedly at your rations pack.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['forest', 'hunt', 'combat', 'blizzard'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 3, cooldownTurns: 3 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'elk_glade', 'frost_gorge', 'howling_ridge'],
    },
    choices: [
      {
        id: 'v3_cmb_wolf_fight',
        label: { zh: '稳住站姿迎战雪狼', en: 'Stand your ground and fight the wolf' },
        staminaCost: 3,
        effect: {
          narrative: {
            zh: '灰狼发出一声尖啸扑跃而出！',
            en: 'The wolf lunges with bared fangs!',
          },
          startCombatEnemyId: 'snow_wolf',
        },
      },
      {
        id: 'v3_cmb_wolf_bait_meat',
        label: { zh: '【规避】抛出一块生肉引开它的注意力', en: '[Evade] Toss a cut of Raw Meat to distract it' },
        hint: { zh: '消耗生肉×1 · 免除战斗并 +4 理智', en: 'Costs 1 Raw Meat · Avoid combat, +4 Sanity' },
        condition: { requiredItemsAny: ['raw_meat'] },
        effect: {
          narrative: {
            zh: '饥狼一口咬住飞出的[[生肉]]，叼着猎物迅速钻入松影深处，不再追击。',
            en: 'The starving wolf snaps the [[Raw Meat]] out of the snow and vanishes into the pines.',
          },
          removeItems: ['raw_meat'],
          sanityDelta: 4,
        },
      },
      {
        id: 'v3_cmb_wolf_torch_scare',
        label: { zh: '【规避】点燃炽亮火源挥舞驱逐', en: '[Evade] Brandish firelight to scare it back' },
        hint: { zh: '消耗火源 1 点耐久 · 免除战斗', en: 'Costs 1 Fire Dur · Avoid combat' },
        condition: { requireFireSourceDurability: 1 },
        effect: {
          narrative: {
            zh: '爆裂的松脂火星吓得雪狼夹紧尾巴低呜后退。',
            en: 'Crackling pine sparks drive the beast snarling back into the dark.',
          },
          consumeFireDurability: 1,
        },
      },
    ],
  },

  // 2. 暴躁野猪占道
  {
    id: 'v3_cmb_boar_rut_path',
    arc: 'wilds_v3',
    v3Category: 'combat',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '刨雪占道的狂暴霜獠野猪', en: 'Trail-Blocking Frost-Tusk Boar' },
    description: {
      zh: '狭窄林道正中被一头体格硕大的霜獠野猪挡死，它正喘着粗白气用长牙狠狠拱翻树根下的冻土，随时可能朝你发疯冲撞。',
      en: 'A hulking Frost-Tusk Boar roots furiously in the middle of the narrow trail, snorting white steam and gearing up to charge.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'hunt', 'shelter'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 3, cooldownTurns: 3 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'hunter_cabin', 'elk_glade'],
    },
    choices: [
      {
        id: 'v3_cmb_boar_fight',
        label: { zh: '正面迎击霜獠野猪（击败必得野猪肉）', en: 'Fight the Frost-Tusk Boar' },
        staminaCost: 3,
        effect: {
          narrative: {
            zh: '野猪低头沉肩迈开重蹄奔袭而来！',
            en: 'Hooves thunder through the snow as the boar charges!',
          },
          startCombatEnemyId: 'wild_boar',
        },
      },
      {
        id: 'v3_cmb_boar_spell_frost',
        label: { zh: '【规避】施放「霜针术」封冻它面前的土径趁机绕过', en: '[Evade] Cast [Frost Needle] to freeze its footing and slip past' },
        hint: { zh: '需霜针术 · 消耗 8 法力 · 安全绕行', en: 'Requires Frost Needle · -8 Mana · Bypass safely' },
        manaCost: 8,
        condition: { requiredSpellsAny: ['frost_needle'] },
        effect: {
          narrative: {
            zh: '冰霜瞬间锁住野猪前蹄四周的泥雪，趁它暴躁打滑时你轻松从高坡旁绕了过去。',
            en: 'Sudden rime turns the mud beneath its hooves to glass, letting you slip past while it skids.',
          },
        },
      },
      {
        id: 'v3_cmb_boar_berry_lure',
        label: { zh: '【规避】向坡下灌木抛去 1 枚黄浆果把它引开', en: '[Evade] Toss 1 Yellow Berry into the brush to lure it away' },
        hint: { zh: '消耗黄浆果×1 · 免除战斗', en: 'Costs 1 Yellow Berry · Avoid combat' },
        condition: { requiredItemsAny: ['yellow_berry'] },
        effect: {
          narrative: {
            zh: '野猪鼻子抽了抽，哼哼唧唧地追着滚下雪坡的甜果子拱走了。',
            en: 'Sniffing the sweet fruit rolling downhill, the boar trots off into the brush.',
          },
          removeItems: ['yellow_berry'],
        },
      },
    ],
  },

  // 3. 冰窟巡逻雪人
  {
    id: 'v3_cmb_yeti_ice_cave',
    arc: 'wilds_v3',
    v3Category: 'combat',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '冰窟口巡行的狂怒雪人', en: 'Ice-Cavern Yeti Sentry' },
    description: {
      zh: '暴雪峡谷一侧裂开幽蓝冰洞，一头肩披冰柱的巨型雪人正焦躁地来回踱步，似乎在警惕附近闯入者。洞口冰阶旁还丢着几块闪亮的金属与碎石。',
      en: 'An enraged Yeti paces restlessly before an ice cavern, snow shaking from its massive shoulders as frost-bitten gear gleams near the threshold.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['blizzard', 'combat', 'frostborn'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['frost_gorge', 'howling_ridge', 'blizzard_pass'],
      minWildsCall: 20,
    },
    choices: [
      {
        id: 'v3_cmb_yeti_fight',
        label: { zh: '迎战狂怒雪人（战利品含雪人肉）', en: 'Fight the Enraged Yeti' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '雪人捶打胸膛发出山崩般的吼声，朝你大步压来！',
            en: 'Beating its chest, the Yeti charges like a falling glacier!',
          },
          startCombatEnemyId: 'hunting_yeti',
        },
      },
      {
        id: 'v3_cmb_yeti_ember_distract',
        label: { zh: '【规避】朝反方向悬冰射出「余烬弹」制造塌雪声引开它', en: '[Evade] Blast distant ice with [Ember Bolt] as a diversion' },
        hint: { zh: '需余烬弹 · 消耗 8 法力 · 免战并顺手捡走洞口 8 金币', en: 'Requires Ember Bolt · -8 Mana · Avoid combat & +8 Gold' },
        manaCost: 8,
        condition: { requiredSpellsAny: ['ember_bolt'] },
        effect: {
          narrative: {
            zh: '火弹在对面崖壁炸开雪雾，雪人怒吼着朝假目标奔去，你趁机摸走洞口 8 枚金币安然撤离。',
            en: 'The Yeti thunders toward the blast across the gorge while you pocket 8 Gold and slip away.',
          },
          goldDelta: 8,
        },
      },
      {
        id: 'v3_cmb_yeti_sneak',
        label: { zh: '【规避】屏息贴岩壁悄然撤退', en: '[Evade] Press flat to the rock and slip back silently' },
        hint: { zh: '消耗 6 体力 · 平安脱身', en: '-6 Stamina · Safe retreat' },
        staminaCost: 6,
        effect: {
          narrative: {
            zh: '你趁暴雪卷起雪幕的间隙悄无声息地退出了雪人的视线。',
            en: 'Under cover of a blowing snow veil, you withdraw unnoticed.',
          },
        },
      },
    ],
  },

  // 4. 霜裔战士的雪原试刃
  {
    id: 'v3_cmb_frost_duel_challenge',
    arc: 'wilds_v3',
    v3Category: 'combat',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '霜裔战士的雪原试刃礼', en: 'Frostborn Trial of Steel' },
    description: {
      zh: '两名并肩而行的霜裔中走出一位持斧年轻战士，将霜铁战斧重重顿在冰面：“异乡人！风雪只认握得住兵刃的强者——拔出你的铁器！”',
      en: 'A young Frostborn warrior steps forward and plants an axe in the ice: "Outsider! The storm honors only steel that holds!"',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['frostborn', 'blizzard', 'combat'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['frost_gorge', 'howling_ridge', 'blizzard_pass'],
    },
    choices: [
      {
        id: 'v3_cmb_frost_duel_fight',
        label: { zh: '拔兵接下他的雪原战约', en: 'Accept the duel in the snow' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '霜裔战士发出畅快长啸，举斧劈开寒风迎战！',
            en: 'The Frostborn laughs fiercely and swings his frostiron axe!',
          },
          startCombatEnemyId: 'enemy_frost_scout',
        },
      },
      {
        id: 'v3_cmb_frost_show_axe',
        label: { zh: '【规避】亮出「霜铁战斧」并以霜裔古礼平举致敬', en: '[Evade] Raise a [Frostiron Axe] in clan salute' },
        hint: { zh: '需携带霜铁战斧且无霜裔杀戮气息 · 免战且 +6 霜裔声誉、+5 理智', en: 'Requires Frostiron Axe & no Frostborn aura · Frostborn +6, +5 Sanity' },
        condition: { requiredItemsAny: ['frost_axe'], forbidKillingAuraRace: 'frostborn' },
        effect: {
          narrative: {
            zh: '年轻战士看见你手里的霜铁重斧，眼神立刻转为敬意，收刃捶胸行礼并放你通行。',
            en: 'Seeing genuine frostiron steel in your grip, the warrior salutes respectfully and stands down.',
          },
          factionReputationDelta: { faction: 'frost_kin', delta: REPUTATION_DELTA_TIERS.medium },
          sanityDelta: 5,
        },
      },
      {
        id: 'v3_cmb_frost_reputation_yield',
        label: { zh: '【规避】报出霜裔盟友名号与过往功绩化解战意', en: '[Evade] Cite Frostborn trust to settle peaceably' },
        hint: { zh: '需霜裔声誉 >= 10 · 免战并 +4 体力（对方赠茶）', en: 'Frostborn Rep >= 10 · Peaceful pass & +4 Stamina' },
        condition: { minFactionReputation: { faction: 'frost_kin', value: 10 }, forbidKillingAuraRace: 'frostborn' },
        effect: {
          narrative: {
            zh: '战士一听你的声望立刻收斧道歉，递来一小囊暖喉肉汤后欣然放行。',
            en: 'Hearing your standing with the clan, the warrior sheaths his axe and shares warm broth.',
          },
          staminaDelta: 4,
        },
      },
      {
        id: 'v3_cmb_frost_decline',
        label: { zh: '【规避】摇头谢绝比武，绕行下崖', en: '[Evade] Decline the challenge and skirt the ridge' },
        hint: { zh: '消耗 6 体力 · 霜裔声誉 -3', en: '-6 Stamina · Frostborn -3' },
        staminaCost: 6,
        effect: {
          narrative: {
            zh: '战士嗤笑一声没有强追，你忍着寒风退开数步绕路离去。',
            en: 'With a mocking scoff he lets you pass along the lower ledge.',
          },
          factionReputationDelta: { faction: 'frost_kin', delta: -REPUTATION_DELTA_TIERS.small },
        },
      },
    ],
  },

  // 5. 菌毯护林者的警报
  {
    id: 'v3_cmb_fungoid_territory',
    arc: 'wilds_v3',
    v3Category: 'combat',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '警戒喷孢的菌林哨兵', en: 'Spore-Alerted Fungoid Guardian' },
    description: {
      zh: '你的靴跟不慎踩碎了一簇发光子实体，旁边苔丘立刻站起一头鼓胀着紫囊的菌裔护卫，刺鼻的麻痹孢子已在菌褶间蓄势待发。',
      en: 'Your heel crushes a glowing spore-cluster; a swollen Fungoid guardian rises from the moss, puffing warning fumes.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['mushroom', 'fog'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['mist_hollow', 'fungal_bog'],
    },
    choices: [
      {
        id: 'v3_cmb_fungoid_fight',
        label: { zh: '强行迎战狂躁菌裔', en: 'Fight the agitated Fungoid' },
        staminaCost: 3,
        effect: {
          narrative: {
            zh: '菌裔尖鸣一声喷出毒雾向你扑来！',
            en: 'The Fungoid shrieks and releases defensive spores!',
          },
          startCombatEnemyId: 'enemy_fungoid_forager',
        },
      },
      {
        id: 'v3_cmb_fungoid_mend_soothe',
        label: { zh: '【规避】施放「低语缝合」修复被踩伤的菌丝床', en: '[Evade] Cast [Whisper Mend] to heal the crushed mycelium' },
        hint: { zh: '需低语缝合 · 消耗 6 法力 · 免战 + 幽谷菌落声誉 +6 + 奶白蘑菇', en: 'Requires Whisper Mend · -6 Mana · Mycelium +6 & +Milkcap Mushroom' },
        manaCost: 6,
        condition: { requiredSpellsAny: ['whisper_mend'], forbidKillingAuraRace: 'fungoid' },
        effect: {
          narrative: {
            zh: '绿白微光流过碎裂的菌毯，受损菌丝缓缓重新接续。护卫瞬间平息下来，摘下一朵[[奶白蘑菇]]放在你脚边。',
            en: 'Healing light knits the bruised mycelium back together. Pacified, the guardian lays a [[Milkcap Mushroom]] at your feet.',
          },
          factionReputationDelta: { faction: 'mycelium', delta: REPUTATION_DELTA_TIERS.medium },
          addItems: ['milk_mushroom'],
        },
      },
      {
        id: 'v3_cmb_fungoid_berry_apology',
        label: { zh: '【规避】放下一枚浆果并慢慢后退示好', en: '[Evade] Leave 1 berry as apology and step back slowly' },
        hint: { zh: '消耗任意浆果 1 份 · 免除战斗', en: 'Costs 1 Berry · Avoid combat' },
        condition: {
          requiredItemGroup: {
            itemIds: ['red_berry', 'yellow_berry', 'blue_berry'],
            totalQuantity: 1,
            label: { zh: '红/黄/蓝浆果', en: 'Red/Yellow/Blue Berry' },
          },
        },
        effect: {
          narrative: {
            zh: '菌裔俯身吸纳甜果里的汁液，收回了张开的毒囊放你通过。',
            en: 'The guardian absorbs the berry juice and folds away its spore sacs.',
          },
          removeItemGroup: { itemIds: ['red_berry', 'yellow_berry', 'blue_berry'], totalQuantity: 1 },
        },
      },
    ],
  },

  // 6. 岩隙暗裔伏击
  {
    id: 'v3_cmb_darkkin_ambush',
    arc: 'wilds_v3',
    v3Category: 'combat',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '黑曜石柱后的暗裔影袭', en: 'Shadow-Niche Darkkin Ambush' },
    description: {
      zh: '石柱投下的黑影忽然活了过来，两道寒光从背后无声刺出——一名身手诡谲的暗裔影卫不知何时已潜伏在你的盲区。',
      en: 'Shadows peel off the obsidian pillar as twin blades hiss from your blind spot—a veiled Darkkin assassin strikes.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['darkkin', 'ruins'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['bone_cairn', 'old_altar', 'dark_cloister'],
      minWildsCall: 20,
    },
    choices: [
      {
        id: 'v3_cmb_darkkin_fight',
        label: { zh: '转身硬接暗裔刺客的突袭', en: 'Turn and meet the Darkkin blade-to-blade' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '黑雾炸裂，暗裔死士现出真身猛扑而上！',
            en: 'Obsidian mist bursts as the shadowblade closes in!',
          },
          startCombatEnemyId: 'enemy_darkkin_drifter',
        },
      },
      {
        id: 'v3_cmb_darkkin_lucid_ward',
        label: { zh: '【规避】瞬发「清明结界」震散阴影逼退伏兵', en: '[Evade] Shatter the shadows with [Lucid Ward]' },
        hint: { zh: '需清明结界 · 消耗 9 法力 · 免战并 +8 理智', en: 'Requires Lucid Ward · -9 Mana · Avoid combat & +8 Sanity' },
        manaCost: 9,
        condition: { requiredSpellsAny: ['lucid_ward'] },
        effect: {
          narrative: {
            zh: '清朗屏障骤然张开，刺骨辉光迫使暗裔刺客尖啸着重新遁入高墙阴影，只留下一地碎冰。',
            en: 'A ring of lucid light burns back the mist, forcing the stunned assassin to flee into the ruins.',
          },
          sanityDelta: 8,
        },
      },
      {
        id: 'v3_cmb_darkkin_shadow_password',
        label: { zh: '【规避·暗裔共鸣】用低语庭暗语回应它的影子', en: '[Evade] Speak the Darkkin Court passphrase into your shadow' },
        hint: { zh: '需理智 <= 40 或 暗裔声誉 >= 10 · 免战并 +暗裔声誉 +3', en: 'Sanity <= 40 or Darkkin Rep >= 10 · Peaceful pass, Darkkin +3' },
        condition: { maxSanity: 40, hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '刺尖停在离你咽喉半寸之处。刺客听出那串混乱却纯正的低语音节，沉默收刃退回石柱后方。',
            en: 'Steel freezes an inch from your throat. Recognizing the twisted syllables, the assassin sheaths its blade.',
          },
          factionReputationDelta: { faction: 'darkkin_court', delta: REPUTATION_DELTA_TIERS.small },
        },
      },
      {
        id: 'v3_cmb_darkkin_shadow_password_rep',
        label: { zh: '【规避·暗裔共鸣】用低语庭暗语回应它的影子', en: '[Evade] Speak the Darkkin Court passphrase into your shadow' },
        hint: { zh: '需理智 <= 40 或 暗裔声誉 >= 10 · 免战并 +暗裔声誉 +3', en: 'Sanity <= 40 or Darkkin Rep >= 10 · Peaceful pass, Darkkin +3' },
        condition: {
          minSanity: 41,
          minFactionReputation: { faction: 'darkkin_court', value: 10 },
          hiddenIfUnmet: true,
        },
        effect: {
          narrative: {
            zh: '刺尖停在离你咽喉半寸之处。刺客听出那串混乱却纯正的低语音节，沉默收刃退回石柱后方。',
            en: 'Steel freezes an inch from your throat. Recognizing the twisted syllables, the assassin sheaths its blade.',
          },
          factionReputationDelta: { faction: 'darkkin_court', delta: REPUTATION_DELTA_TIERS.small },
        },
      },
    ],
  },

  // 7. 饥寒交迫的劫道流民
  {
    id: 'v3_cmb_desperate_bandit',
    arc: 'wilds_v3',
    v3Category: 'combat',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '寒风中颤抖着拦路的劫道流民', en: 'Shivering Trail Desperado' },
    description: {
      zh: '一个裹着破毯、嘴唇乌青的流民从岩石后跳了出来，握着生锈铁匕首的手却抖得几乎拿不稳刀柄：“别……别动！把吃的和钱袋丢下来，我实在走不动了……”',
      en: 'A blue-lipped wanderer leaps from behind a rock, rusty dagger trembling uncontrollably in frostbitten hands: "D-drop your food and coin! I can’t walk another step..."',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'shelter', 'ruins'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'hunter_cabin', 'bone_cairn'],
    },
    choices: [
      {
        id: 'v3_cmb_bandit_feed',
        label: { zh: '【规避】收起武器，递给他一份基础食物', en: '[Evade] Lower your weapon and hand over 1 basic food' },
        hint: { zh: '消耗红/黄浆果或块根×1 · 免战 · +10 理智 · 流民声誉 +6 · +4 金币谢礼或线索', en: 'Costs 1 basic food · +10 Sanity · Wanderers +6' },
        condition: {
          requiredItemGroup: {
            itemIds: ['red_berry', 'yellow_berry', 'unknown_tuber'],
            totalQuantity: 1,
            label: { zh: '红/黄浆果或块根', en: 'Red/Yellow Berry or Tuber' },
          },
        },
        effect: {
          narrative: {
            zh: '流民愣在原地，扑通一声跪坐在雪里抓起食物大口吞咽，含糊不清地道谢：“谢、谢谢……前方雪沟里有队流民商队刚走，小心别踩进暗坑。”',
            en: 'The desperate stranger drops his blade and weeps as he eats, sharing trail warnings before trudging south.',
          },
          removeItemGroup: { itemIds: ['red_berry', 'yellow_berry', 'unknown_tuber'], totalQuantity: 1 },
          sanityDelta: 10,
          factionReputationDelta: { faction: 'wanderers', delta: REPUTATION_DELTA_TIERS.medium },
        },
      },
      {
        id: 'v3_cmb_bandit_pay',
        label: { zh: '【规避】丢给他 8 金币打发他离开', en: '[Evade] Toss 8 Gold to send him packing' },
        hint: { zh: '花费 8 金币 · 免除战斗', en: 'Costs 8 Gold · Avoid combat' },
        goldCost: 8,
        effect: {
          narrative: {
            zh: '他飞快抓起雪地里的硬币塞进怀里，连滚带爬逃进了树林。',
            en: 'He snatches the coins from the snow and scrambles away into the pines.',
          },
        },
      },
      {
        id: 'v3_cmb_bandit_fight',
        label: { zh: '毫不留情地挥兵迎战这名劫匪', en: 'Fight the desperate robber' },
        staminaCost: 3,
        effect: {
          narrative: {
            zh: '流民绝望大喊一声扑了上来！',
            en: 'Screaming in desperation, he lunges at you!',
          },
          startCombatEnemyId: 'enemy_npc_wanderer',
        },
      },
    ],
  },

  // 8. 受伤雪狼守护幼穴
  {
    id: 'v3_cmb_wounded_wolf_den',
    arc: 'wilds_v3',
    v3Category: 'combat',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '守在树洞前的负伤母狼', en: 'Wounded She-Wolf Guarding Her Den' },
    description: {
      zh: '倾倒古松根下有个避风树洞，一头前爪缠着旧铁丝、流血不止的白狼正死死挡在洞口，即便浑身颤抖仍朝你露出尖牙——洞深处传来微弱的幼崽呜咽。',
      en: 'A white she-wolf with a snared, bleeding forepaw guards a hollow pine root, baring fangs despite trembling limbs while faint pup whimpers echo behind her.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'boss_elk', 'hunt'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'elk_glade'],
    },
    choices: [
      {
        id: 'v3_cmb_wolfden_heal',
        label: { zh: '【规避】扔出一卷「战地绷带」并替它退开剪断残丝的空隙', en: '[Evade] Toss a [Field Bandage] and ease away without threatening the den' },
        hint: { zh: '消耗战地绷带×1 · 获得【庇护祝福】· 林野古灵声誉 +12 · +8 理智', en: 'Costs 1 Field Bandage · Gain [Ward] · Wild Spirits +12 · +8 Sanity' },
        declaredMemoryFlags: ['v3_m_healed_wolf_den'],
        condition: { requiredItemsAny: ['field_bandage'] },
        effect: {
          narrative: {
            zh: '母狼警惕地嗅过你抛下的药布，又看你退开十步替它解开陷阱旁的压枝，终于低呜一声叼着绷带退回洞口——一道温暖林灵之息静静缠上你的衣角。',
            en: 'The she-wolf sniffs the bandage, watches you step safely back, and nudges it into her den as a gentle forest ward settles over you.',
          },
          removeItems: ['field_bandage'],
          addModifierId: 'ward',
          factionReputationDelta: { faction: 'wild_spirits', delta: REPUTATION_DELTA_TIERS.large },
          sanityDelta: 8,
          addMemory: { flag: 'v3_m_healed_wolf_den', label: { zh: '救治了负伤的母狼', en: 'Spared and Aided the Wounded She-Wolf' } },
        },
      },
      {
        id: 'v3_cmb_wolfden_fight',
        label: { zh: '趁它重伤解决这头雪狼', en: 'Finish off the wounded wolf' },
        staminaCost: 3,
        effect: {
          narrative: {
            zh: '母狼发出一声凄厉长嚎，拼死朝你扑来！',
            en: 'Letting out a fierce howl, the wounded wolf lunges!',
          },
          startCombatEnemyId: 'snow_wolf',
        },
      },
      {
        id: 'v3_cmb_wolfden_back_off',
        label: { zh: '【规避】举高双手慢慢退开，不惊扰树洞', en: '[Evade] Back away slowly with hands clear' },
        effect: {
          narrative: {
            zh: '母狼紧盯着你直到你退出三十步外，才颓然伏回松根旁。',
            en: 'She watches silently until you are well clear of the hollow pine.',
          },
          sanityDelta: 3,
        },
      },
    ],
  },

  // 9. 雪人藏骨崖
  {
    id: 'v3_cmb_yeti_bone_pile',
    arc: 'wilds_v3',
    v3Category: 'combat',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '暴风崖下的雪人藏骨堆', en: "Yeti's Bone-Hoard Cliff" },
    description: {
      zh: '背风崖凹堆满冻僵的兽骨与半截冒险者行囊，雪地里隐约能看见两把金属闪烁的物件——但大雪盖不住那串刚刚离开不久的巨型脚印。',
      en: 'A cliff hollow holds piled bones and torn packs with glinting metal inside—yet fresh giant footprints lead away into the swirling snow.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['blizzard', 'combat', 'blade'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['howling_ridge', 'blizzard_pass'],
    },
    choices: [
      {
        id: 'v3_cmb_bonepile_raid',
        label: { zh: '冒险翻检藏骨堆里的遗落武器零件', en: 'Rummage the bone hoard quickly' },
        hint: { zh: '消耗 6 体力 · 55% 获秘银锻石+8金币，45% 惊回狂怒雪人进入战斗', en: '-6 Stamina · 55% Forge Stone + 8 Gold, 45% Yeti ambush combat' },
        staminaCost: 6,
        resolve: (_state, _world, rng = Math.random) => {
          if (normalizeUnitRoll(rng) < 0.55) {
            return {
              narrative: {
                zh: '你飞快抓起一枚[[秘银锻石]]和几枚金币转身就跑，成功赶在雪人折返前脱身！',
                en: 'You snatch a [[Runed Forge Stone]] and 8 Gold before the owner returns!',
              },
              addItems: ['enhance_stone'],
              goldDelta: 8,
            };
          }
          return {
            narrative: {
              zh: '石堆滚落的动静惊动了正巧折返的狂怒雪人！巨影轰然挡住了出口！',
              en: 'Clattering bones alert the returning Yeti—it blocks the exit with a roar!',
            },
            startCombatEnemyId: 'hunting_yeti',
          };
        },
      },
      {
        id: 'v3_cmb_bonepile_decoy',
        label: { zh: '【规避】把燃烧的火把丢向另一侧诱响，趁机安全取走金币', en: '[Evade] Throw a torch decoy to safely snag loose gold' },
        hint: { zh: '消耗火源 1 点耐久 · 免战稳得 10 金币与磨刀石', en: 'Costs 1 Fire Dur · Avoid combat, +10 Gold & +Whetstone' },
        condition: { requireFireSourceDurability: 1 },
        effect: {
          narrative: {
            zh: '火光在远处雪坡劈啪作响引走了雪人的注意，你从容捡走[[磨刀石]]与 10 枚金币。',
            en: 'Crackling flames draw the beast downrange while you safely pocket a [[Whetstone]] and 10 Gold.',
          },
          consumeFireDurability: 1,
          addItems: ['whetstone'],
          goldDelta: 10,
        },
      },
      {
        id: 'v3_cmb_bonepile_leave',
        label: { zh: '【规避】不碰雪人的巢穴，贴着外道走过', en: '[Evade] Leave the bone hoard alone and pass' },
        effect: {
          narrative: {
            zh: '你压低脚步悄然离开雪崖，没招惹不必要的恶战。',
            en: 'You slip past the bone hollow without waking trouble.',
          },
        },
      },
    ],
  },

  // 10. 迷失心智的霜裔残兵
  {
    id: 'v3_cmb_corrupted_patrol',
    arc: 'wilds_v3',
    v3Category: 'combat',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '被低语扰乱神智的霜裔残兵', en: 'Whisper-Dazed Frostborn Straggler' },
    description: {
      zh: '暴雪风道中立着一名双眼布满血丝的霜裔孤兵，他正对着虚空大喊敌名，战斧胡乱劈砍积雪，见有人影靠近便本能地挥斧拦杀。',
      en: 'A lone bloodshot Frostborn slashes wildly at empty gusts, muttering to unseen phantoms before turning his axe blindly toward your silhouette.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['blizzard', 'combat', 'frostborn'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['frost_gorge', 'howling_ridge', 'blizzard_pass'],
      minWildsCall: 35,
    },
    choices: [
      {
        id: 'v3_cmb_corrupted_lucid_ward',
        label: { zh: '【规避】施放「清明结界」震散他耳边的精神低语', en: '[Evade] Cast [Lucid Ward] to clear the whispers from his mind' },
        hint: { zh: '需清明结界 · 消耗 9 法力 · 免战 · +精力药剂 · 霜裔声誉 +6 · +6 理智', en: 'Requires Lucid Ward · -9 Mana · +Stamina Tonic, Frostborn +6, +6 Sanity' },
        manaCost: 9,
        condition: { requiredSpellsAny: ['lucid_ward'] },
        effect: {
          narrative: {
            zh: '澄明结界如清钟般敲开迷雾！霜裔战士喘息着跪倒清醒过来，颤抖着将随身备用的[[精力药剂]]塞给你道谢。',
            en: 'Lucid light rings like a clear bell! The warrior snaps out of his trance and presses a [[Stamina Tonic]] into your hands.',
          },
          addItems: ['stamina_tonic'],
          factionReputationDelta: { faction: 'frost_kin', delta: REPUTATION_DELTA_TIERS.medium },
          sanityDelta: 6,
        },
      },
      {
        id: 'v3_cmb_corrupted_fight',
        label: { zh: '被迫出手压制发狂的霜裔战士', en: 'Fight the crazed Frostborn soldier' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '对方听不进任何呼喊，挥舞战斧迎面砍来！',
            en: 'Deaf to reason, he charges swinging frostiron steel!',
          },
          startCombatEnemyId: 'enemy_frost_scout',
        },
      },
      {
        id: 'v3_cmb_corrupted_retreat',
        label: { zh: '【规避】趁风雪遮挡视线绕过他的警戒圈', en: '[Evade] Slip past under cover of blowing snow' },
        hint: { zh: '消耗 6 体力 · 平安离开', en: '-6 Stamina · Avoid combat' },
        staminaCost: 6,
        effect: {
          narrative: {
            zh: '他很快又转回去对着狂风嘶吼，你悄然溜出了石峡。',
            en: 'He turns back to roar at the empty wind while you slip safely out of sight.',
          },
        },
      },
    ],
  },
];

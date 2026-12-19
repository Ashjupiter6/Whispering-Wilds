import type { GameEvent } from '../../types.ts';

/**
 * V0.4.0 Phase 2 Batch 2 自然遭遇与获取/学习事件包（18 个）
 * - 6 个敌人自然遭遇：猴子（林缘 5）、暗裔小鬼（断崖 20）、暗裔剑魔（回廊 45）、西瓜虫（菌湿地 15）、野猪王（林缘 30）、雪王（雪脊 55）
 * - 6 把武器自然获取：骇人骨棒、雪王肾结石、仪式匕首、手术刀、泣血、暗仪刺刀
 * - 6 个法术自然学习（含法卷获取）：反转术式、暗蚀、影子、你是猪、暴风雪、刀刃之舞
 *
 * 严格约束：
 * - 不触碰 camp_edge 与 wilds_core；不解除任何既有 27 项隔离；不触碰终局冻结内容；
 * - 所有交易/交换事件均满足卖价严格低于获取成本（防刷金套利），且均有安全收束选项。
 */
export const V040_PHASE2_BATCH2_EVENTS: GameEvent[] = [
  // ===== 1. 猴子遭遇（林缘 5） =====
  {
    id: 'p2_b2_cmb_monkey_edge',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '林缘树梢的贼手野猴', en: 'Forest-Edge Pickpocket Monkey' },
    description: {
      zh: '一只浑身挂雪的灰毛野猴从低枝倒吊下来，滴溜溜的眼睛死死盯住你腰间叮当作响的钱袋。',
      en: 'A snow-dusted monkey hangs from a low bough, locking crafty eyes onto your rattling coin pouch.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'forage'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 3, cooldownTurns: 2 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'mist_hollow'],
      minWildsCall: 5,
    },
    choices: [
      {
        id: 'p2_b2_monkey_fight',
        label: { zh: '护住钱袋迎战野猴', en: 'Guard your pouch and fight the monkey' },
        hint: { zh: '消耗 3 体力 · 普通战斗（首次反击藏起至多 3 金，胜则归还、退则损失）', en: '-3 Stamina · Normal combat (first counter stashes up to 3G; returned on win)' },
        staminaCost: 3,
        effect: {
          narrative: {
            zh: '野猴尖叫一声从枝头扑下，爪子直抓你的钱袋！',
            en: 'Shreeking from the branch, the monkey leaps straight at your coin pouch!',
          },
          startCombatEnemyId: 'monkey',
        },
      },
      {
        id: 'p2_b2_monkey_lure_berry',
        label: { zh: '【规避】抛 1 份黄浆果打发野猴', en: '[Evade] Toss 1 Yellow Berry to distract it' },
        hint: { zh: '消耗黄浆果×1 · 免除战斗', en: 'Costs 1 Yellow Berry · Avoid combat' },
        condition: { requiredItemsAny: ['yellow_berry'] },
        effect: {
          narrative: {
            zh: '野猴一把接住甜香的[[黄浆果]]，得意洋洋地蹿回树冠啃食去了。',
            en: 'Catching the [[Yellow Berry]] mid-air, the monkey scrambles happily back into the canopy.',
          },
          removeItems: ['yellow_berry'],
        },
      },
      {
        id: 'p2_b2_monkey_evade',
        label: { zh: '捂紧钱袋绕开树影', en: 'Clutch your pouch and hurry past' },
        hint: { zh: '免战脱离，体力 -3', en: 'Avoid combat, -3 Stamina' },
        effect: {
          narrative: {
            zh: '你按住腰包加快步伐冲出枝荫，把野猴焦躁的叫声甩在身后。',
            en: 'Holding your pouch tight, you hustle out from beneath the boughs.',
          },
          staminaDelta: -3,
        },
      },
    ],
  },

  // ===== 2. 暗裔小鬼遭遇（断崖 20） =====
  {
    id: 'p2_b2_cmb_darkkin_imp_rift',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '低语断崖的影隙小鬼', en: 'Whispering Rift Darkkin Imp' },
    description: {
      zh: '界碑石缝中渗出一团扭曲黑雾，一只瘦小却目泛幽紫的暗裔小鬼蹲在崖边窃笑，尖锐低语刺得你太阳穴隐隐发痛。',
      en: 'Twisted mist curls out of the monolith cracks as a violet-eyed Darkkin Imp giggles at the cliff edge, needles of whispers pricking your mind.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['main', 'blade'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 3, cooldownTurns: 2 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['whisper_rift'],
      minWildsCall: 20,
    },
    choices: [
      {
        id: 'p2_b2_imp_fight',
        label: { zh: '正面迎战暗裔小鬼', en: 'Fight the Darkkin Imp' },
        hint: { zh: '消耗 3 体力 · 暗裔无视常规防御，每次反击额外 -2 理智', en: '-3 Stamina · Pierces standard defense, -2 Sanity per counter' },
        staminaCost: 3,
        effect: {
          narrative: {
            zh: '暗裔小鬼化作黑影尖啸着扑上崖道！',
            en: 'Shrieking in static whispers, the Darkkin Imp darts across the ridge!',
          },
          startCombatEnemyId: 'darkkin_imp',
        },
      },
      {
        id: 'p2_b2_imp_torch_banish',
        label: { zh: '【规避】高举火源逼退黑雾小鬼', en: '[Evade] Raise firelight to drive back the imp' },
        hint: { zh: '消耗火源 1 耐久 · 免除战斗', en: 'Costs 1 Fire Dur · Avoid combat' },
        condition: { requireFireSourceDurability: 1 },
        effect: {
          narrative: {
            zh: '跳跃的火光令暗裔小鬼发出一声刺耳嘶鸣，缩回崖缝黑雾之中。',
            en: 'Bright sparks make the imp hiss and shrink back into the cliff shadow.',
          },
          consumeFireDurability: 1,
        },
      },
      {
        id: 'p2_b2_imp_retreat',
        label: { zh: '捂耳后撤避开断崖石缝', en: 'Cover your ears and step back from the rift' },
        hint: { zh: '免战脱离，理智 -3', en: 'Avoid combat, -3 Sanity' },
        effect: {
          narrative: {
            zh: '你强忍刺耳低语退离界碑石隙，耳畔仍回荡着小鬼的怪笑。',
            en: 'You back away from the monolith while mocking whispers echo behind you.',
          },
          sanityDelta: -3,
        },
      },
    ],
  },

  // ===== 3. 暗裔剑魔遭遇（回廊 45） =====
  {
    id: 'p2_b2_cmb_darkkin_blade_fiend_cloister',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '暗裔回廊的漆黑剑魔', en: 'Darkkin Cloister Blade Fiend' },
    description: {
      zh: '黑曜石柱尽头走出一道披覆黑甲的高大身影，长剑拖过冻石竟无半点火花，唯有一缕摄人心魄的暗影锋芒直指你咽喉。',
      en: 'A towering black-armored figure glides down the obsidian colonnade, dragging a noiseless shadow blade that chills your very thoughts.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['darkkin', 'blade'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 3, cooldownTurns: 2 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['dark_cloister'],
      minWildsCall: 45,
    },
    choices: [
      {
        id: 'p2_b2_blade_fiend_fight',
        label: { zh: '迎战暗裔剑魔', en: 'Engage the Darkkin Blade Fiend' },
        hint: { zh: '消耗 4 体力 · 精英战斗（暗裔无视常规防御，每逢第 3 次反击额外 -4 理智）', en: '-4 Stamina · Elite combat (pierces standard defense, every 3rd counter -4 Sanity)' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '暗裔剑魔举起黑刃，回廊寒风瞬间凝滞！',
            en: 'The Blade Fiend raises its obsidian edge as the corridor falls dead silent!',
          },
          startCombatEnemyId: 'darkkin_blade_fiend',
        },
      },
      {
        id: 'p2_b2_blade_fiend_shard_pass',
        label: { zh: '【规避】投入 1 份暗影碎片借影借道', en: '[Evade] Offer 1 Shadow Shard to slip past' },
        hint: { zh: '消耗暗影碎片×1 · 免除战斗', en: 'Costs 1 Shadow Shard · Avoid combat' },
        condition: { requiredItemsAny: ['shadow_shard'] },
        effect: {
          narrative: {
            zh: '黑雾吞没你掷出的[[暗影碎片]]，剑魔垂下剑锋放你从回廊侧翼通过。',
            en: 'Black mist absorbs the [[Shadow Shard]]; the fiend lowers its blade and lets you pass.',
          },
          removeItems: ['shadow_shard'],
        },
      },
      {
        id: 'p2_b2_blade_fiend_evade',
        label: { zh: '借石柱盲区艰难脱身', en: 'Slip out through the ruined colonnade' },
        hint: { zh: '免战脱离，体力 -6', en: 'Avoid combat, -6 Stamina' },
        effect: {
          narrative: {
            zh: '你沿着崩塌的回廊暗角疾步退走，躲开了漆黑长剑的巡行范围。',
            en: 'You dart between shattered columns and escape the fiend’s patrol.',
          },
          staminaDelta: -6,
        },
      },
    ],
  },

  // ===== 4. 西瓜虫遭遇（菌湿地 15） =====
  {
    id: 'p2_b2_cmb_pillbug_bog',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '菌毯湿地的重甲西瓜虫', en: 'Marsh-Armored Giant Pillbug' },
    description: {
      zh: '湿润发光的菌毯突然拱起，一头车轮大小的灰甲西瓜虫滚出腐泥，厚重节甲碰撞发出沉闷咔哒声。',
      en: 'Glowing moss heaves upward as a wheel-sized armored Giant Pillbug uncurls from the muck, plates clacking loudly.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['mushroom', 'forage'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 3, cooldownTurns: 2 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['fungal_bog'],
      minWildsCall: 15,
    },
    choices: [
      {
        id: 'p2_b2_pillbug_fight',
        label: { zh: '迎战重甲西瓜虫', en: 'Fight the Giant Pillbug' },
        hint: { zh: '消耗 3 体力 · 精英战斗（偶数回合缩壳使普攻伤害减半向上取整，法术不受影响）', en: '-3 Stamina · Elite combat (even rounds halve physical DMG rounded up; spells bypass)' },
        staminaCost: 3,
        effect: {
          narrative: {
            zh: '重甲西瓜虫沉沉撞开泥水朝你碾来！',
            en: 'The armored Giant Pillbug barrels toward you across the bog!',
          },
          startCombatEnemyId: 'pillbug',
        },
      },
      {
        id: 'p2_b2_pillbug_lure_mushroom',
        label: { zh: '【规避】丢出 1 份奶白蘑菇引开巨虫', en: '[Evade] Toss 1 Milkcap Mushroom to distract it' },
        hint: { zh: '消耗奶白蘑菇×1 · 免除战斗', en: 'Costs 1 Milkcap Mushroom · Avoid combat' },
        condition: { requiredItemsAny: ['milk_mushroom'] },
        effect: {
          narrative: {
            zh: '西瓜虫低头啃向滚落的[[奶白蘑菇]]，你趁机踏着干苔绕出湿地。',
            en: 'The pillbug settles onto the [[Milkcap Mushroom]], letting you skirt safely past.',
          },
          removeItems: ['milk_mushroom'],
        },
      },
      {
        id: 'p2_b2_pillbug_detour',
        label: { zh: '涉泥绕过菌毯深处', en: 'Wade around the deep marsh' },
        hint: { zh: '免战脱离，体力 -4', en: 'Avoid combat, -4 Stamina' },
        effect: {
          narrative: {
            zh: '泥水没过脚踝耗去不少气力，你稳妥绕开了这头厚甲巨虫。',
            en: 'Mud pulls at your boots as you detour safely around the armored creature.',
          },
          staminaDelta: -4,
        },
      },
    ],
  },

  // ===== 5. 野猪王遭遇（林缘 30） =====
  {
    id: 'p2_b2_cmb_boar_king_forest',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '古松林道的巨獠野猪王', en: 'Forest-Edge Wild Boar King' },
    description: {
      zh: '粗壮雪松树干上布满齐胸高的獠牙刻痕。伴随震落积雪的低沉咆哮，一头披挂厚重霜泥与伤疤的巨型野猪王踏碎枯枝挡在林道正中！',
      en: 'Chest-high tusk gouges scar the ancient pines. With a snow-shaking roar, a scarred Wild Boar King crashes onto the trail!',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'hunt'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 3, cooldownTurns: 2 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'elk_glade'],
      minWildsCall: 30,
    },
    choices: [
      {
        id: 'p2_b2_boar_king_fight',
        label: { zh: '正面迎战野猪王（击败必得野猪肉）', en: 'Challenge the Wild Boar King' },
        hint: { zh: '消耗 4 体力 · 精英战斗（首次半血后下一次反击基础攻击 +3）', en: '-4 Stamina · Elite combat (enrages at half HP: next counter +3 base ATK)' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '野猪王刨裂冻土，携着狂风般威势朝你猛冲而来！',
            en: 'Tearing up frozen turf, the Wild Boar King charges like an avalanche!',
          },
          startCombatEnemyId: 'boar_king',
        },
      },
      {
        id: 'p2_b2_boar_king_torch_ward',
        label: { zh: '【规避】挥舞烈火逼停猪王退走', en: '[Evade] Brandish firelight to hold it off' },
        hint: { zh: '消耗火源 1 耐久、体力 4 · 免除战斗', en: 'Costs 1 Fire Dur & 4 Stamina · Avoid combat' },
        staminaCost: 4,
        condition: { requireFireSourceDurability: 1 },
        effect: {
          narrative: {
            zh: '灼热松脂火星在它鼻前炸裂，野猪王喷着粗气停步咆哮，你趁隙退入高坡。',
            en: 'Spitting flames halt the sovereign long enough for you to back up the ridge.',
          },
          consumeFireDurability: 1,
        },
      },
      {
        id: 'p2_b2_boar_king_climb_away',
        label: { zh: '疾速攀上峭坡绕开领地', en: 'Scramble up the steep slope to evade it' },
        hint: { zh: '免战脱离，体力 -7', en: 'Avoid combat, -7 Stamina' },
        effect: {
          narrative: {
            zh: '你手脚并用爬上积雪岩坡，险险避开了野猪王的冲撞路径。',
            en: 'You scramble up a snow-choked ledge, staying clear of its tusks.',
          },
          staminaDelta: -7,
        },
      },
    ],
  },

  // ===== 6. 雪王遭遇（雪脊 55） =====
  {
    id: 'p2_b2_cmb_snow_king_ridge',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '嚎风雪脊的古霜雪王', en: 'Howling Ridge Snow King' },
    description: {
      zh: '暴雪陡然在山脊凝成冰柱王座般的轮廓。一尊身披千年寒甲、双目如蓝冰燃烧的巨型雪王缓步踏出风幕，周身寒潮令你呼吸几乎冻结。',
      en: 'Blizzard winds part around a colossal crowned silhouette of ancient ice. The Snow King strides across the ridge, draining warmth from every breath.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['blizzard', 'combat'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 3, cooldownTurns: 2 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['howling_ridge', 'blizzard_pass'],
      minWildsCall: 55,
    },
    choices: [
      {
        id: 'p2_b2_snow_king_fight',
        label: { zh: '顶着寒潮迎战雪王', en: 'Brave the gale and fight the Snow King' },
        hint: { zh: '消耗 5 体力 · 高危精英战斗（每第 3 次反击额外扣 6 体力）', en: '-5 Stamina · High-tier Elite combat (every 3rd counter drains -6 Stamina)' },
        staminaCost: 5,
        effect: {
          narrative: {
            zh: '雪王挥动冰晶重拳砸裂雪脊，凛冬激战就此展开！',
            en: 'The Snow King slams a glacial fist into the ridge as battle erupts!',
          },
          startCombatEnemyId: 'snow_king',
        },
      },
      {
        id: 'p2_b2_snow_king_shelter',
        label: { zh: '缩入背风冰缝等待雪王远行', en: 'Hide inside a leeward ice fissure' },
        hint: { zh: '免战脱离，体力 -8', en: 'Avoid combat, -8 Stamina' },
        effect: {
          narrative: {
            zh: '你在刺骨寒隙中咬牙捱过雪王的脚步声，体力大损但保住了性命。',
            en: 'Shivering inside the fissure until the heavy footsteps pass, you survive at a steep stamina toll.',
          },
          staminaDelta: -8,
        },
      },
    ],
  },

  // ===== 7. 骇人骨棒获取（骷髅事件） =====
  {
    id: 'p2_b2_wpn_grim_bone_club',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '白骨堆中的骇人巨骨', en: 'Grim Bone Pile of the Ruins' },
    description: {
      zh: '残破石冢中央立着一根缠满寒霜铁箍的惨白巨骨棒，周围散落着骷髅剑士折断的残甲。只需以兽骨嵌稳箍口并承受寒意反噬，便能将其握为重器。',
      en: 'An iron-banded bone club stands upright amid shattered skeletal armor. Wedging three sturdy bones into its collar binds it into a fearsome weapon.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['bone_cairn', 'old_altar'],
      minWildsCall: 15,
    },
    choices: [
      {
        id: 'p2_b2_claim_grim_bone_club',
        label: { zh: '以 3 份「寒地兽骨」加固取出【骇人骨棒】', en: 'Bind 3 Frostland Bones to claim [Grim Bone Club]' },
        hint: { zh: '消耗寒地兽骨×3、体力 6、理智 -4 · 获得骇人骨棒（+6 攻 / 13 耐久 / 首击 +3 理智 -2）', en: 'Costs 3 Frostland Bone, 6 Stamina, -4 Sanity · Gain Grim Bone Club (+6 ATK, 13 Dur, 1st hit +3/-2 San)' },
        staminaCost: 6,
        condition: {
          requiredItemsAll: [{ itemId: 'bone_material', quantity: 3 }],
        },
        effect: {
          narrative: {
            zh: '你用三块[[寒地兽骨]]楔紧冰冷铁箍，沉重森寒的[[骇人骨棒]]落入掌心，低语顺着骨柄直刺脑海。',
            en: 'Wedging three [[Frostland Bone]] pieces tight, you lift the heavy [[Grim Bone Club]] as cold whispers chill your fingers.',
          },
          removeItemsExact: [{ itemId: 'bone_material', quantity: 3 }],
          sanityDelta: -4,
          addItems: ['grim_bone_club'],
        },
      },
      {
        id: 'p2_b2_grim_bone_club_leave',
        label: { zh: '不触碰森白骨棒，转身离开', en: 'Leave the grim bone club untouched' },
        effect: {
          narrative: {
            zh: '你克制住握住骨棒的冲动，快步离开了这片阴冷残碑。',
            en: 'You leave the dread weapon standing in the rubble and move on.',
          },
        },
      },
    ],
  },

  // ===== 8. 雪王肾结石获取（雪王专属候选） =====
  {
    id: 'p2_b2_wpn_snow_king_stone',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '雪王冰巢的寒晶奇石', en: 'Frozen Trophy of the Snow King’s Lair' },
    description: {
      zh: '雪王栖息过的冰脊凹坑中央嵌着一块拳大如铁、冷雾缭绕的奇异寒晶重石——北境猎手戏称之为「雪王肾结石」，凡被它首击砸中的非首领生物都将瞬间冻僵。',
      en: 'Embedded inside a hollow once occupied by the Snow King lies a dense, frost-smoking crystalline stone—nicknamed the Snow King Stone—capable of freezing non-boss foes on first strike.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['blizzard', 'combat'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['howling_ridge', 'blizzard_pass'],
      minWildsCall: 55,
    },
    choices: [
      {
        id: 'p2_b2_extract_snow_king_stone',
        label: { zh: '以 2 份「霜核」引寒共鸣，取出【雪王肾结石】', en: 'Use 2 Frost Cores to extract [Snow King Stone]' },
        hint: { zh: '消耗霜核×2、体力 10 · 获得雪王肾结石（+7 攻 / 12 耐久 / 首击冻结非首领 1 回合）', en: 'Costs 2 Frost Core & 10 Stamina · Gain Snow King Stone (+7 ATK, 12 Dur, 1st hit freezes non-boss)' },
        staminaCost: 10,
        condition: {
          requiredItemsAll: [{ itemId: 'frost_core', quantity: 2 }],
        },
        effect: {
          narrative: {
            zh: '两枚[[霜核]]与冰坑寒脉共鸣碎裂，厚冰应声剥落，你终于撬出了这件沉甸甸的[[雪王肾结石]]！',
            en: 'Two [[Frost Core]] shards resonate and crack the glacial crust, freeing the heavy [[Snow King Stone]]!',
          },
          removeItemsExact: [{ itemId: 'frost_core', quantity: 2 }],
          addItems: ['snow_king_stone'],
        },
      },
      {
        id: 'p2_b2_snow_king_stone_ambush',
        label: { zh: '惊动附近巡游的雪王正面决战', en: 'Draw out the nearby Snow King for battle' },
        hint: { zh: '消耗 5 体力 · 与雪王开战', en: '-5 Stamina · Fight the Snow King' },
        staminaCost: 5,
        effect: {
          narrative: {
            zh: '冰层碎裂声引回了愤怒的雪王，寒雾轰然压向雪脊！',
            en: 'Cracking ice summons the furious Snow King straight into combat!',
          },
          startCombatEnemyId: 'snow_king',
        },
      },
      {
        id: 'p2_b2_snow_king_stone_leave',
        label: { zh: '趁风雪暂歇悄然离开冰坑', en: 'Leave the frozen hollow quietly' },
        effect: {
          narrative: {
            zh: '你没有贸然凿动寒冰，顺着背风岩脊继续前行。',
            en: 'You leave the frozen crater undisturbed and press along the ridge.',
          },
        },
      },
    ],
  },

  // ===== 9. 仪式匕首获取（祭坛交换） =====
  {
    id: 'p2_b2_wpn_ritual_dagger',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '古祭坛的导魔祭刃台', en: 'Sunken Altar Blood-Channeling Pedestal' },
    description: {
      zh: '祭坛石槽中横放着一柄细长银匕，刃身刻满导魔血槽。石座铭文写着：「献上硬通货与少许温血，此刃便以你首击之血化为魔力。」',
      en: 'A slender silver dagger etched with mana channels rests atop an altar basin. The inscription demands coin and a drop of blood in exchange.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'darkkin'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['old_altar'],
    },
    choices: [
      {
        id: 'p2_b2_exchange_ritual_dagger',
        label: { zh: '奉上 18 金币与少许鲜血换取【仪式匕首】', en: 'Offer 18 Gold and blood for [Ritual Dagger]' },
        hint: { zh: '需生命 ≥ 6 · 消耗 18 金币、生命 -4 · 获得仪式匕首（+3 攻 / 14 耐久 / 首击 -2 血 +4 法力）', en: 'Requires HP >= 6 · Costs 18 Gold & -4 HP · Gain Ritual Dagger (+3 ATK, 14 Dur, 1st hit -2HP/+4MP)' },
        goldCost: 18,
        condition: { minHp: 6 },
        effect: {
          narrative: {
            zh: '金币沉入石槽，你划破指腹滴血认主，冰冷锐利的[[仪式匕首]]顺手落入掌中。',
            en: 'Coins sink into the stone slot as a drop of blood binds the [[Ritual Dagger]] to your grasp.',
          },
          hpDelta: -4,
          addItems: ['ritual_dagger'],
        },
      },
      {
        id: 'p2_b2_ritual_dagger_leave',
        label: { zh: '拒绝血祭交换，退下石阶', en: 'Decline the blood barter and leave' },
        effect: {
          narrative: {
            zh: '你没有触碰祭台石槽，沿着积雪石阶转身离去。',
            en: 'Unwilling to spill blood at the altar, you descend back into the fog.',
          },
        },
      },
    ],
  },

  // ===== 10. 手术刀获取（医师支线） =====
  {
    id: 'p2_b2_wpn_scalpel',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '荒原医师林的备诊器械盒', en: 'Physician Lin’s Spare Surgical Kit' },
    description: {
      zh: '林正在油灯下擦拭一整排寒光闪闪的精钢解剖刃。她抬眼看你：「寻常钝刀劈不开厚皮，但若你愿意出资补齐耗材，这柄最趁手的手术刀可以转让给你——对毫发无伤的猎物落刀最准。」',
      en: 'Lin polishes a row of fine steel blades by lantern light. "Help cover my supply costs and I can part with a spare Surgical Scalpel—nothing cuts cleaner on an uninjured target."',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['fog', 'shelter', 'mushroom'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['mist_hollow', 'hunter_cabin', 'fungal_bog'],
      forbidSlainUniqueNpcIds: ['lin'],
    },
    choices: [
      {
        id: 'p2_b2_acquire_scalpel',
        label: { zh: '支付 20 金币并协助整备换取【手术刀】', en: 'Pay 20 Gold & assist Lin for [Surgical Scalpel]' },
        hint: { zh: '消耗 20 金币、体力 6 · 获得手术刀（+3 攻 / 18 耐久 / 攻击满血敌人 +3）', en: 'Costs 20 Gold & 6 Stamina · Gain Surgical Scalpel (+3 ATK, 18 Dur, +3 vs full HP)' },
        goldCost: 20,
        staminaCost: 6,
        effect: {
          narrative: {
            zh: '你替林分拣完纱布与药瓶，她郑重将裹着油布的精钢[[手术刀]]交给你。',
            en: 'After helping sort her vials and bandages, Lin hands you a cloth-wrapped [[Surgical Scalpel]].',
          },
          addItems: ['scalpel'],
        },
      },
      {
        id: 'p2_b2_scalpel_leave',
        label: { zh: '谢过林的好意，暂不购置', en: 'Thank Lin and decline for now' },
        effect: {
          narrative: {
            zh: '林将器械盒重新合上，叮嘱你在风雪中保重伤口。',
            en: 'Lin snaps her kit shut and bids you stay safe in the cold.',
          },
        },
      },
    ],
  },

  // ===== 11. 泣血获取（血犬支线） =====
  {
    id: 'p2_b2_wpn_weeping_blood',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '霜蚀裂谷的血犬残碑', en: 'Bloodhound Shrine of Frostbite Gorge' },
    description: {
      zh: '裂谷深处一具巨型血犬遗骸旁插着一柄暗红纹路的长刃，刃身仿佛仍在微微搏动。唯有以生命精华浸润刃口，才敢拔出这把越濒死越凶戾的「泣血」。',
      en: 'A crimson-veined blade stands planted beside the remains of a colossal Bloodhound in the gorge. Anointing it with Life Essence calms its thirst long enough to claim Weeping Blood.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['combat', 'blizzard'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['frost_gorge'],
      minWildsCall: 25,
    },
    choices: [
      {
        id: 'p2_b2_claim_weeping_blood',
        label: { zh: '以「生命精华×1 + 14 金币」拔出【泣血】', en: 'Offer 1 Life Essence + 14 Gold to claim [Weeping Blood]' },
        hint: { zh: '消耗生命精华×1、14 金币、体力 8 · 获得泣血（+7 攻 / 16 耐久 / 生命 < 1/3 时 +3）', en: 'Costs 1 Life Essence, 14 Gold & 8 Stamina · Gain Weeping Blood (+7 ATK, 16 Dur, +3 below 1/3 HP)' },
        goldCost: 14,
        staminaCost: 8,
        condition: {
          requiredItemsAll: [{ itemId: 'life_essence', quantity: 1 }],
        },
        effect: {
          narrative: {
            zh: '[[生命精华]]渗入血槽，暗红刃纹发出一声低沉嗡鸣，你奋力从冻石中拔出了传奇战刃[[泣血]]！',
            en: '[[Life Essence]] seeps along the fuller as the crimson steel hums free—you claim [[Weeping Blood]]!',
          },
          removeItemsExact: [{ itemId: 'life_essence', quantity: 1 }],
          addItems: ['weeping_blood'],
        },
      },
      {
        id: 'p2_b2_weeping_blood_leave',
        label: { zh: '远离血腥残碑，继续沿裂谷前行', en: 'Leave the blood-stained shrine behind' },
        effect: {
          narrative: {
            zh: '狂风卷起冰屑盖住残碑，你没有去触碰那柄散发血气的长刃。',
            en: 'Drifting snow veils the shrine as you press down the canyon.',
          },
        },
      },
    ],
  },

  // ===== 12. 暗仪刺刀获取（暗裔支线） =====
  {
    id: 'p2_b2_wpn_dark_ritual_bayonet',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '暗裔低语庭的影铁锻台', en: 'Darkkin Shadow-Iron Forge' },
    description: {
      zh: '黑曜石壁龛里悬着一柄狭长幽暗的暗裔刺刀，刀身刻满只对迷狂心智回应的细密蚀纹。供上两枚暗影碎片，便可承接这件暗裔利器。',
      en: 'A narrow obsidian bayonet hangs inside a Darkkin alcove, etched with glyphs that sharpen when the wielder’s sanity frays. Two Shadow Shards complete the rite.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['darkkin', 'ruins'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['dark_cloister', 'old_altar'],
      minWildsCall: 35,
    },
    choices: [
      {
        id: 'p2_b2_forge_dark_ritual_bayonet',
        label: { zh: '献上 2 份「暗影碎片」承接【暗仪刺刀】', en: 'Offer 2 Shadow Shards to claim [Dark Ritual Bayonet]' },
        hint: { zh: '消耗暗影碎片×2、体力 6、理智 -5 · 获得暗仪刺刀（+6 攻 / 16 耐久 / 理智 < 35 时 +3）', en: 'Costs 2 Shadow Shard, 6 Stamina, -5 Sanity · Gain Dark Ritual Bayonet (+6 ATK, 16 Dur, +3 Sanity < 35)' },
        staminaCost: 6,
        condition: {
          requiredItemsAll: [{ itemId: 'shadow_shard', quantity: 2 }],
        },
        effect: {
          narrative: {
            zh: '两片[[暗影碎片]]化作黑霜缠上刀柄，幽寒低语涌入耳膜，你握紧了这柄[[暗仪刺刀]]。',
            en: 'Two [[Shadow Shard]] pieces dissolve into the hilt as whispers coil around your wrist—[[Dark Ritual Bayonet]] claimed.',
          },
          removeItemsExact: [{ itemId: 'shadow_shard', quantity: 2 }],
          sanityDelta: -5,
          addItems: ['dark_ritual_bayonet'],
        },
      },
      {
        id: 'p2_b2_dark_ritual_bayonet_leave',
        label: { zh: '不接受暗裔赐刃，退离壁龛', en: 'Step away from the obsidian alcove' },
        effect: {
          narrative: {
            zh: '你压下耳畔渐响的咏唱，悄然退出幽暗壁龛。',
            en: 'You tune out the echoing chant and leave the alcove behind.',
          },
        },
      },
    ],
  },

  // ===== 13. 反转术式学习（医师支线） =====
  {
    id: 'p2_b2_spell_reverse_technique',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '医师林的逆脉止血秘录', en: 'Physician Lin’s Reverse Technique Notes' },
    description: {
      zh: '林借着微弱炭火摊开一册密密麻麻的逆脉手札：「遇上血犬或重创流血时，寻常药膏往往来不及——我总结出一门以法力逆转创口的『反转术式』，但须付不小神智代价。」',
      en: 'Lin opens a dense medical ledger beside the embers. "When bleeding turns fatal, bandages may be too slow—I can teach you Reverse Technique to mend wounds and stop bleeding in one surge."',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['fog', 'shelter', 'mushroom'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['mist_hollow', 'hunter_cabin', 'fungal_bog'],
      forbidSlainUniqueNpcIds: ['lin'],
    },
    choices: [
      {
        id: 'p2_b2_learn_reverse_direct',
        label: { zh: '请林当场授艺，习得【反转术式】', en: 'Train with Lin to learn [Reverse Technique]' },
        hint: { zh: '消耗 16 金币、体力 8 · 习得「反转术式」（14 法力 / -5 理智 / 回 16 血并止血）', en: 'Costs 16 Gold & 8 Stamina · Learn [Reverse Technique] (14 MP, -5 Sanity, +16 HP & cure Bleeding)' },
        goldCost: 16,
        staminaCost: 8,
        effect: {
          narrative: {
            zh: '林指点你以法力倒引经脉闭合裂口，你正式习得了救命法术【反转术式】！',
            en: 'Following Lin’s crisp instructions, you master the restorative incantation [Reverse Technique]!',
          },
          unlockSpell: 'reverse_technique',
        },
      },
      {
        id: 'p2_b2_buy_tome_reverse',
        label: { zh: '以 20 金币购下【反转术式法卷】', en: 'Purchase [Reverse Technique Tome] for 20 Gold' },
        hint: { zh: '消耗 20 金币 · 获得反转术式法卷', en: 'Costs 20 Gold · Gain Reverse Technique Tome' },
        goldCost: 20,
        effect: {
          narrative: {
            zh: '林抄录完最后一页交给你，你将[[反转术式法卷]]妥善收进防水皮囊。',
            en: 'Lin finishes copying the final page and hands you the [[Reverse Technique Tome]].',
          },
          addItems: ['tome_reverse_technique'],
        },
      },
      {
        id: 'p2_b2_reverse_leave',
        label: { zh: '谢过林后起身离开', en: 'Thank Lin and continue on' },
        effect: {
          narrative: {
            zh: '林轻轻合上手札，与你在冷雾中挥手道别。',
            en: 'Lin closes her ledger and wishes you steady footing in the mist.',
          },
        },
      },
    ],
  },

  // ===== 14. 暗蚀学习（暗裔卷轴） =====
  {
    id: 'p2_b2_spell_dark_erosion',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '回廊石匣中的暗蚀古卷', en: 'Dark Erosion Scroll in the Cloister' },
    description: {
      zh: '半埋积雪的黑石匣里封存着一卷墨紫羊皮纸，字迹仿佛在缓慢吞噬周围光线——那是暗裔一脉以理智换取蚀魂重击的「暗蚀」秘法。',
      en: 'A half-buried obsidian coffer holds a violet parchment that drinks the lantern light—the Darkkin incantation of Dark Erosion.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['darkkin', 'ruins'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['dark_cloister', 'old_altar'],
      minWildsCall: 30,
    },
    choices: [
      {
        id: 'p2_b2_learn_dark_erosion_direct',
        label: { zh: '支付祭礼并当场通读，习得【暗蚀】', en: 'Study the scroll immediately to learn [Dark Erosion]' },
        hint: { zh: '消耗 16 金币、理智 -6 · 习得「暗蚀」（10 法力 / -7 理智 / 18 伤，理智 < 35 时 +4）', en: 'Costs 16 Gold, -6 Sanity · Learn [Dark Erosion] (10 MP, -7 Sanity, 18 DMG, +4 if Sanity < 35)' },
        goldCost: 16,
        effect: {
          narrative: {
            zh: '蚀纹像墨流般涌入双眼，一阵冰冷晕眩后，你彻底记下了法术【暗蚀】！',
            en: 'Violet glyphs flood your vision in a cold rush—[Dark Erosion] is burned into memory!',
          },
          sanityDelta: -6,
          unlockSpell: 'dark_erosion',
        },
      },
      {
        id: 'p2_b2_take_tome_dark_erosion',
        label: { zh: '以 22 金币封缄带走【暗蚀卷轴】', en: 'Pay 22 Gold to seal and take [Dark Erosion Scroll]' },
        hint: { zh: '消耗 22 金币、理智 -4 · 获得暗蚀卷轴', en: 'Costs 22 Gold, -4 Sanity · Gain Dark Erosion Scroll' },
        goldCost: 22,
        effect: {
          narrative: {
            zh: '你用黑布裹紧散发寒意的[[暗蚀卷轴]]，迅速收入行囊。',
            en: 'Wrapping the chilling [[Dark Erosion Scroll]] in dark cloth, you stow it safely.',
          },
          sanityDelta: -4,
          addItems: ['tome_dark_erosion'],
        },
      },
      {
        id: 'p2_b2_dark_erosion_leave',
        label: { zh: '盖回石匣，不沾禁忌卷轴', en: 'Close the coffer and walk away' },
        effect: {
          narrative: {
            zh: '你将石匣重新推入雪堆，守住清明离开回廊。',
            en: 'You bury the coffer under snow and walk away with a clear head.',
          },
        },
      },
    ],
  },

  // ===== 15. 影子学习（尼克斯） =====
  {
    id: 'p2_b2_spell_shadow',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '尼克斯的幽影错身术', en: 'Nyx’s Shadow-Step Teaching' },
    description: {
      zh: '暗裔低语者尼克斯无声浮现在石阶阴影旁，墨玉般的瞳孔映着你的轮廓：「荒野里的重击不必硬扛——若你愿付些代价，我可以教你一次遁入影子的错身之法。」',
      en: 'Nyx materializes beside the shadowed steps. "Why endure a fatal counter? Pay my price and I will teach you Shadow—a single slip aside with a counter-cut."',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['darkkin', 'ruins'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['old_altar', 'dark_cloister'],
      forbidSlainUniqueNpcIds: ['nyx'],
    },
    choices: [
      {
        id: 'p2_b2_learn_shadow_direct',
        label: { zh: '向尼克斯讨教，当场习得【影子】', en: 'Learn [Shadow] directly from Nyx' },
        hint: { zh: '消耗 14 金币、理智 -4 · 习得「影子」（9 法力 / -3 理智 / 6 伤并躲开下次反击，每战限一次）', en: 'Costs 14 Gold, -4 Sanity · Learn [Shadow] (9 MP, -3 Sanity, 6 DMG + dodge next counter once/combat)' },
        goldCost: 14,
        effect: {
          narrative: {
            zh: '尼克斯抬手拨动你脚下的影子，一瞬寒意袭过肩背——你已领悟法术【影子】！',
            en: 'Nyx tugs the shadow beneath your boots; in a blink of chill air, [Shadow] is yours!',
          },
          sanityDelta: -4,
          unlockSpell: 'shadow',
        },
      },
      {
        id: 'p2_b2_buy_tome_shadow',
        label: { zh: '以 18 金币换取尼克斯的【影子法卷】', en: 'Trade 18 Gold with Nyx for [Shadow Tome]' },
        hint: { zh: '消耗 18 金币 · 获得影子法卷', en: 'Costs 18 Gold · Gain Shadow Tome' },
        goldCost: 18,
        effect: {
          narrative: {
            zh: '尼克斯自黑袖抽出一卷无声飘落的[[影子法卷]]，淡淡一笑隐入雾影。',
            en: 'Nyx slips a weightless [[Shadow Tome]] from its sleeve before fading into the mist.',
          },
          addItems: ['tome_shadow'],
        },
      },
      {
        id: 'p2_b2_shadow_leave',
        label: { zh: '向尼克斯颔首告辞', en: 'Nod to Nyx and move on' },
        effect: {
          narrative: {
            zh: '尼克斯没有挽留，身影随雾气一同散去。',
            en: 'Nyx makes no move to stop you, dissolving quietly into the mist.',
          },
        },
      },
    ],
  },

  // ===== 16. 你是猪学习（蘑菇支线） =====
  {
    id: 'p2_b2_spell_you_are_pig',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '菌林怪菇的荒诞变形咒', en: 'Fungal Marsh’s Absurd Hex' },
    description: {
      zh: '湿润腐木上几朵圆滚滚的荧光怪菇正用沙哑嗓音互相咒骂「你是猪！」，竟把路过的林雀咒得晕头转向扑棱乱撞。一旁的老菌客笑着招手：「拿朵奶白蘑菇来，我把这句怪咒教给你。」',
      en: 'Plump glowing caps on a mossy log croak "You are a pig!" at passing critters, leaving them thoroughly dazed. A chuckling fungoid offers to teach the hex.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['mushroom', 'fog'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['fungal_bog', 'mist_hollow'],
    },
    choices: [
      {
        id: 'p2_b2_learn_you_are_pig_direct',
        label: { zh: '以 1 份「奶白蘑菇」+ 10 金币习得【你是猪】', en: 'Trade 1 Milkcap + 10 Gold to learn [You Are Pig]' },
        hint: { zh: '消耗奶白蘑菇×1、10 金币 · 习得「你是猪」（8 法力 / -2 理智 / 9 伤且普通敌人本轮禁反击，每战限一次）', en: 'Costs 1 Milkcap & 10 Gold · Learn [You Are Pig] (8 MP, -2 Sanity, 9 DMG + normal foe skips counter)' },
        goldCost: 10,
        condition: {
          requiredItemsAll: [{ itemId: 'milk_mushroom', quantity: 1 }],
        },
        effect: {
          narrative: {
            zh: '你照着老菌客怪腔怪调念出三声短咒，菌伞齐刷刷点头——你学会了【你是猪】！',
            en: 'Repeating the absurd cadence three times to approving mushroom nods, you learn [You Are Pig]!',
          },
          removeItemsExact: [{ itemId: 'milk_mushroom', quantity: 1 }],
          unlockSpell: 'you_are_pig',
        },
      },
      {
        id: 'p2_b2_buy_tome_you_are_pig',
        label: { zh: '以 18 金币买下【「你是猪」法卷】', en: 'Buy [You Are Pig Tome] for 18 Gold' },
        hint: { zh: '消耗 18 金币 · 获得「你是猪」法卷', en: 'Costs 18 Gold · Gain You Are Pig Tome' },
        goldCost: 18,
        effect: {
          narrative: {
            zh: '老菌客笑嘻嘻塞给你一卷带着菌香的[[「你是猪」法卷]]。',
            en: 'Chuckling softly, the fungoid hands over a spore-scented [[You Are Pig Tome]].',
          },
          addItems: ['tome_you_are_pig'],
        },
      },
      {
        id: 'p2_b2_you_are_pig_leave',
        label: { zh: '摇头失笑，转身离开菌林', en: 'Shake your head and leave the grove' },
        effect: {
          narrative: {
            zh: '你没理会那群互相咒骂的怪菇，沿着湿滑菌径走远。',
            en: 'Leaving the bickering caps behind, you head back along the marsh trail.',
          },
        },
      },
    ],
  },

  // ===== 17. 暴风雪学习（雪脊卷轴） =====
  {
    id: 'p2_b2_spell_blizzard',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '嚎风雪脊的冻岩寒潮卷', en: 'Howling Ridge Frozen Blizzard Scroll' },
    description: {
      zh: '冰崖背风石龛内封着一轴霜蓝色的远古雪脊卷轴，寒气在纸面凝出细密雪花纹样——它记载着足以卷冻强敌的「暴风雪」高阶法术。',
      en: 'An ancient frost-blue scroll rests inside a wind-scoured ice niche, humming with the high-tier Blizzard incantation.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['blizzard', 'combat'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['howling_ridge', 'blizzard_pass'],
      minWildsCall: 45,
    },
    choices: [
      {
        id: 'p2_b2_learn_blizzard_direct',
        label: { zh: '以 1 份「霜核」激活冰龛，当场习得【暴风雪】', en: 'Channel 1 Frost Core to learn [Blizzard]' },
        hint: { zh: '消耗霜核×1、体力 10 · 习得「暴风雪」（16 法力 / -5 理智 / 18 伤并冻结非首领 1 回合，每战限一次）', en: 'Costs 1 Frost Core & 10 Stamina · Learn [Blizzard] (16 MP, -5 Sanity, 18 DMG + freeze non-boss 1r)' },
        staminaCost: 10,
        condition: {
          requiredItemsAll: [{ itemId: 'frost_core', quantity: 1 }],
        },
        effect: {
          narrative: {
            zh: '[[霜核]]在冰龛中化作漫天雪晶旋舞，凛冽咒文印入识海——习得高阶法术【暴风雪】！',
            en: 'The [[Frost Core]] dissolves into whirling ice crystals, imprinting [Blizzard] into your mind!',
          },
          removeItemsExact: [{ itemId: 'frost_core', quantity: 1 }],
          unlockSpell: 'blizzard',
        },
      },
      {
        id: 'p2_b2_buy_tome_blizzard',
        label: { zh: '留下 24 金币祭资，取走【暴风雪卷轴】', en: 'Leave 24 Gold in offering and take [Blizzard Scroll]' },
        hint: { zh: '消耗 24 金币 · 获得暴风雪卷轴', en: 'Costs 24 Gold · Gain Blizzard Scroll' },
        goldCost: 24,
        effect: {
          narrative: {
            zh: '你按北境旧俗在石龛前摆下金币，稳稳取出了冰凉刺骨的[[暴风雪卷轴]]。',
            en: 'Leaving coin in the Frostborn manner, you claim the frigid [[Blizzard Scroll]].',
          },
          addItems: ['tome_blizzard'],
        },
      },
      {
        id: 'p2_b2_blizzard_leave',
        label: { zh: '风雪渐急，径直离开石龛', en: 'Leave the ice niche before the gale worsens' },
        effect: {
          narrative: {
            zh: '你拉紧风帽，赶在白毛风合拢前踏上雪脊小路。',
            en: 'Pulling your hood tight, you hurry along the ridge before visibility drops.',
          },
        },
      },
    ],
  },

  // ===== 18. 刀刃之舞学习（猎刃支线） =====
  {
    id: 'p2_b2_spell_blade_dance',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '猎刃传承的御刃剑舞谱', en: 'Hunter’s Blade Dance Manual' },
    description: {
      zh: '猎屋旧箱夹层里藏着一卷绘满三连旋斩轨迹的残谱：借法力牵引手中兵刃连斩三段而不损刃口，唯有身负可用武器时方能施展「刀刃之舞」。',
      en: 'Hidden beneath a false floorboard in the lodge lies a three-stroke manual: channeling mana through any usable weapon to unleash three arcane slashes without dulling the edge.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['shelter', 'hunt', 'forest'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['hunter_cabin', 'elk_glade'],
    },
    choices: [
      {
        id: 'p2_b2_learn_blade_dance_direct',
        label: { zh: '按图演练三段御刃，当场习得【刀刃之舞】', en: 'Drill the manual to learn [Blade Dance]' },
        hint: { zh: '消耗 18 金币、体力 10 · 习得「刀刃之舞」（13 法力 / -4 理智 / 需持可用武器造成 3×6 法伤）', en: 'Costs 18 Gold & 10 Stamina · Learn [Blade Dance] (13 MP, -4 Sanity, 3×6 spell DMG w/ usable weapon)' },
        goldCost: 18,
        staminaCost: 10,
        effect: {
          narrative: {
            zh: '你随图谱牵动魔力勾勒三道清冽弧光，成功习得御刃法术【刀刃之舞】！',
            en: 'Tracing three crisp arcane arcs through the cold air, you master [Blade Dance]!',
          },
          unlockSpell: 'blade_dance',
        },
      },
      {
        id: 'p2_b2_copy_tome_blade_dance',
        label: { zh: '以 22 金币抄录带走【刀刃之舞法卷】', en: 'Spend 22 Gold to copy [Blade Dance Tome]' },
        hint: { zh: '消耗 22 金币 · 获得刀刃之舞法卷', en: 'Costs 22 Gold · Gain Blade Dance Tome' },
        goldCost: 22,
        effect: {
          narrative: {
            zh: '你将三段旋斩秘谱完整抄成[[刀刃之舞法卷]]收入行囊。',
            en: 'You copy the full sequence into a [[Blade Dance Tome]] and pack it away.',
          },
          addItems: ['tome_blade_dance'],
        },
      },
      {
        id: 'p2_b2_blade_dance_leave',
        label: { zh: '合上旧木箱离开', en: 'Close the old chest and leave' },
        effect: {
          narrative: {
            zh: '你将夹层复原，转身继续荒野行程。',
            en: 'You restore the floorboard and step back onto the snow trail.',
          },
        },
      },
    ],
  },
];

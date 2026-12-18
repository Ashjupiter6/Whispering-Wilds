import type { GameEvent } from '../../types.ts';
import { normalizeUnitRoll, pickFromPool } from '../resolver.ts';

/**
 * Batch 2: 祝福、诅咒与异常仪式事件包（8 个）
 */
export const V030_RITUAL_EVENTS: GameEvent[] = [
  // 1. 灰烬祈晴圈
  {
    id: 'v3_rit_ash_circle',
    arc: 'wilds_v3',
    v3Category: 'ritual',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '古石坪上的灰烬祈晴圈', en: 'Ash-Ring Weather Altar' },
    description: {
      zh: '三圈用白灰与松针摆出的圆阵静卧在空地中央，风雪到了圆阵外缘竟奇异地绕道而行。灰圈中心插着半支尚可接火的铜烛台。',
      en: 'Three concentric rings of white ash and pine needles lie undisturbed in the snow; even the wind bends around them around a central brass candle holder.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['ruins', 'flower', 'blizzard'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['old_altar', 'elk_glade', 'howling_ridge'],
    },
    choices: [
      {
        id: 'v3_rit_ash_light',
        label: { zh: '用火源点燃灰圈铜台，默念归晴祈愿', en: 'Light the ash-ring brazier for clear skies' },
        hint: { zh: '消耗火源 1 点耐久 · 天气转晴（Clear）· 获得【愈合祝福】· +6 理智', en: 'Costs 1 Fire Dur · Weather -> Clear · Gain [Mending] · +6 Sanity' },
        declaredMemoryFlags: ['v3_m_ash_circle_lit'],
        condition: { requireFireSourceDurability: 1 },
        effect: {
          narrative: {
            zh: '白灰升起一道笔直青烟刺破阴云，暖光柔和地包裹你的伤痕，连风暴也随着阳光透出而收声退散。',
            en: 'A straight pillar of white smoke pierces the clouds; storm winds recede as gentle mending warmth settles over you.',
          },
          consumeFireDurability: 1,
          setWeather: 'Clear',
          addModifierId: 'mending',
          sanityDelta: 6,
          addMemory: { flag: 'v3_m_ash_circle_lit', label: { zh: '点燃灰烬祈晴圈', en: 'Lit the Ash-Ring Weather Altar' } },
        },
      },
      {
        id: 'v3_rit_ash_kick',
        label: { zh: '一脚踏散灰圈试探荒野反应', en: 'Scatter the ash rings to test the wilds' },
        hint: { zh: '+8 金币（灰下掩藏）· 荒野呼唤 +3 · 染上【饥渴诅咒】', en: '+8 Gold · Wilds Call +3 · Afflicted with [Hunger]' },
        effect: {
          narrative: {
            zh: '白灰散开时你踢到几枚祭祀金币，胃部却同时传来一阵反常的空虚燥热！',
            en: 'You kick loose 8 ritual coins, yet an unnatural gnawing hunger immediately grips your stomach!',
          },
          goldDelta: 8,
          wildsCallDelta: 3,
          addModifierId: 'parched',
        },
      },
      {
        id: 'v3_rit_ash_pass',
        label: { zh: '绕过白灰法阵，不打扰古礼', en: 'Step around the ash circle respectfully' },
        effect: {
          narrative: {
            zh: '你沿着法阵边缘轻轻走过，没有留下任何多余脚印。',
            en: 'You skirt the clean perimeter without disturbing a single grain of ash.',
          },
        },
      },
    ],
  },

  // 2. 沸腾石釜
  {
    id: 'v3_rit_whispering_cauldron',
    arc: 'wilds_v3',
    v3Category: 'ritual',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '无火自沸的石釜药锅', en: 'Self-Boiling Stone Cauldron' },
    description: {
      zh: '废墟石台上架着一口生铁石釜，底下既无炭火也无余灰，锅里的清亮汤水却正咕嘟冒泡，还散发着像极了炖梨与松茸的奇妙香气。',
      en: 'An iron-rimmed stone cauldron bubbles merrily atop a cold plinth with no fire beneath, steaming with a strange aroma of stewed pine and herbs.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['mushroom', 'ruins', 'flower'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['fungal_bog', 'old_altar', 'whisper_rift'],
    },
    choices: [
      {
        id: 'v3_rit_cauldron_matsutake',
        label: { zh: '投入 1 朵珍贵「松茸」净化并饮用汤水', en: 'Steep 1 [Matsutake] to purify the brew and drink' },
        hint: { zh: '消耗松茸×1 · 清除【侵心诅咒】· 获得【庇护祝福】· +15 体力、+10 饱食、+10 理智', en: 'Costs 1 Matsutake · Clears [Mind Rot] · Gain [Ward] · +15 Stam, +10 Sat, +10 San' },
        condition: { requiredItemsAny: ['matsutake'] },
        effect: {
          narrative: {
            zh: '松茸入锅瞬间化作金亮清汤。喝下一口后，盘踞心头的阴霾彻底消散，整个人轻盈安稳。',
            en: 'The Matsutake turns the broth clear amber. One sip sweeps away mental rot and wraps you in calm protection.',
          },
          removeItems: ['matsutake'],
          removeModifierId: 'mind_rot',
          addModifierId: 'ward',
          staminaDelta: 15,
          satietyDelta: 10,
          sanityDelta: 10,
        },
      },
      {
        id: 'v3_rit_cauldron_taste',
        label: { zh: '直接舀起一勺无名沸汤尝一尝', en: 'Ladle out a taste of the bubbling broth' },
        hint: { zh: '随机结果：65% 获随机祝福并回体，35% 染上随机诅咒', en: '65% random Blessing + Stamina, 35% random Curse' },
        resolve: (_state, _world, rng = Math.random) => {
          if (normalizeUnitRoll(rng) < 0.65) {
            const blessings = ['excavation', 'nimble', 'mending', 'ward'] as const;
            const picked = pickFromPool(blessings, rng);
            return {
              narrative: {
                zh: '热汤顺喉而下温润甘甜，一股奇异的荒野赐福悄然落在身上！',
                en: 'Warm and unexpectedly sweet, the broth fills you with a wild blessing!',
              },
              staminaDelta: 12,
              satietyDelta: 8,
              addModifierId: picked,
            };
          }
          const curses = ['parched', 'lethargy', 'fragile', 'mind_rot'] as const;
          const cursed = pickFromPool(curses, rng);
          return {
            narrative: {
              zh: '咽下后才尝出底料里竟泡着半块发黑枯骨！胃部与心神同时抽紧！',
              en: 'Only after swallowing do you spot blackened bone fragments at the bottom—a curse settles in!',
            },
            sanityDelta: -6,
            addModifierId: cursed,
          };
        },
      },
      {
        id: 'v3_rit_cauldron_leave',
        label: { zh: '来历不明的东西绝不入口，转身离开', en: 'Never drink from an unlit cauldron' },
        effect: {
          narrative: {
            zh: '理智告诉你还是吃自己背包里的食物更稳妥。',
            en: 'Common sense prevails; you stick to rations from your own pack.',
          },
        },
      },
    ],
  },

  // 3. 骸骨天平祭坛
  {
    id: 'v3_rit_bone_scale',
    arc: 'wilds_v3',
    v3Category: 'ritual',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '黑石上的不等臂骸骨天平', en: 'Uneven Bone-Scale Altar' },
    description: {
      zh: '祭坛台面上立着一架白骨雕成的天平，左盘空悬，右盘压着一枚刻有金币纹样的铁砝码与一根发光晶针。天平底座刻着：“取舍即代价。”',
      en: 'A carved bone balance stands upon stone, one pan empty and the other holding a coin-stamped iron weight and glowing crystal needle: "Every exchange has weight."',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'darkkin', 'blade'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['bone_cairn', 'old_altar', 'dark_cloister'],
    },
    choices: [
      {
        id: 'v3_rit_scale_blood_mana',
        label: { zh: '割破指尖滴血称重，以生命换取灵力与「轻盈祝福」', en: 'Weigh your own blood (-5 HP for +18 Mana & [Nimble])' },
        hint: { zh: '需生命 > 5 · -5 生命 · +18 法力 · 获得【轻盈祝福】', en: 'HP > 5 · -5 HP · +18 Mana · Gain [Nimble]' },
        condition: { minHp: 5 },
        effect: {
          narrative: {
            zh: '数滴鲜血落入左盘，天平微颤后缓缓平衡。清冷魔力瞬间涌满灵脉，步履也仿佛轻了半截。',
            en: 'Crimson drops steady the beam; arcane current floods your veins as your steps grow effortless.',
          },
          hpDelta: -5,
          manaDelta: 18,
          addModifierId: 'nimble',
        },
      },
      {
        id: 'v3_rit_scale_gold_forage',
        label: { zh: '放入 12 金币求取「发掘祝福」', en: 'Offer 12 Gold for [Blessing of Foraging]' },
        hint: { zh: '花费 12 金币 · 获得【发掘祝福】（每次行动额外得食物）', en: 'Costs 12 Gold · Gain [Blessing of Foraging]' },
        goldCost: 12,
        effect: {
          narrative: {
            zh: '金币沉底的同时，一股林野丰饶微光落在你的指尖，仿佛草木果实都会自己凑近你身边。',
            en: 'Gold settles the pan; a subtle foraging charm lingers on your fingertips.',
          },
          addModifierId: 'excavation',
        },
      },
      {
        id: 'v3_rit_scale_smash',
        label: { zh: '砸碎白骨天平强取底座里的「秘银锻石」', en: 'Smash the bone scale to seize the [Runed Forge Stone]' },
        hint: { zh: '消耗 6 体力 · +秘银锻石 · 染上【脆弱诅咒】· 荒野呼唤 +4', en: '-6 Stamina · +Runed Forge Stone · Gain [Frailty] · Wilds Call +4' },
        staminaCost: 6,
        effect: {
          narrative: {
            zh: '白骨碎裂飞溅，你抠出嵌在底座里的[[秘银锻石]]，但诅咒的冰刺也同时钻入护甲缝隙。',
            en: 'Bone shatters as you pry out a [[Runed Forge Stone]], though a chilling curse of [Frailty] settles over your ribs.',
          },
          addItems: ['enhance_stone'],
          addModifierId: 'fragile',
          wildsCallDelta: 4,
        },
      },
      {
        id: 'v3_rit_scale_leave',
        label: { zh: '不和古怪的天平做交易，转身离开', en: 'Leave the bone balance untouched' },
        effect: {
          narrative: {
            zh: '白骨天平在风中微微摇摆两下，再次归于静止。',
            en: 'The bone beam sways once in the draft and falls still.',
          },
        },
      },
    ],
  },

  // 4. 冰泉洗礼池
  {
    id: 'v3_rit_frost_baptism',
    arc: 'wilds_v3',
    v3Category: 'ritual',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '霜裔古泉洗礼石池', en: 'Frostborn Cleansing Basin' },
    description: {
      zh: '幽蓝冰壁下方凿出一方六角形石池，澄澈得发黑的雪水正冒着寒烟。池沿刻着霜裔旧祷文，似乎能涤净缠身的诅咒或唤醒沉眠灵能。',
      en: 'A hexagonal stone basin carved beneath blue ice steams with cold mist. Ancient Frostborn prayers along the rim speak of cleansing mind and spirit.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['frostborn', 'blizzard', 'flower'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['frost_gorge', 'howling_ridge'],
    },
    choices: [
      {
        id: 'v3_rit_baptism_cleanse',
        label: { zh: '以冰泉净面洗心，涤除诅咒并恢复清醒', en: 'Wash your face in the icy basin to cleanse curses' },
        hint: { zh: '-3 生命 · +14 理智 · 清除【侵心诅咒】与【饥渴诅咒】', en: '-3 HP · +14 Sanity · Clears [Mind Rot] & [Hunger]' },
        condition: { minHp: 3 },
        effect: {
          narrative: {
            zh: '刺骨寒水扑面而来令你浑身一激灵，盘踞神识与脏腑的阴冷诅咒随之瓦解消散！',
            en: 'Freezing water shocks your senses clean, washing away lingering mental and bodily curses.',
          },
          hpDelta: -3,
          sanityDelta: 14,
          removeModifierId: 'mind_rot',
          factionReputationDelta: { faction: 'frost_kin', delta: 3 },
        },
      },
      {
        id: 'v3_rit_baptism_mana',
        label: { zh: '掬饮一口泉水凝练灵力', en: 'Drink a sip of the freezing spring for mana' },
        hint: { zh: '-4 体力 · +15 法力 · 有概率习得或补满霜意', en: '-4 Stamina · +15 Mana' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '冰流顺着咽喉坠入丹田，化作充沛的蓝白法力潮汐。',
            en: 'Liquid frost plunges through your chest, swelling into fresh arcane mana.',
          },
          manaDelta: 15,
        },
      },
      {
        id: 'v3_rit_baptism_leave',
        label: { zh: '太冷了，绕过石池继续前行', en: 'Too cold—leave the icy basin behind' },
        effect: {
          narrative: {
            zh: '寒气扑面而来，你拉紧领口加快了脚步。',
            en: 'Pulling your collar high against the chill, you hurry onward.',
          },
        },
      },
    ],
  },

  // 5. 荆棘血誓碑
  {
    id: 'v3_rit_thorn_oath',
    arc: 'wilds_v3',
    v3Category: 'ritual',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '缠绕干枯红刺的血誓石碑', en: 'Thorn-Wreathed Oath Stele' },
    description: {
      zh: '暗红枯藤像血管一样紧缠在一块无名石碑上，藤刺尖端凝着陈年暗褐血珠。碑面残留着旧誓言：“以痛换锋，以渴换甲。”',
      en: 'Dry crimson thorns wrap a nameless stele like veins, bearing old vows: "Trade pain for edge, trade thirst for armor."',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'flower', 'blade'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['old_altar', 'elk_glade', 'whisper_rift'],
    },
    choices: [
      {
        id: 'v3_rit_oath_blade',
        label: { zh: '握住荆棘立下锋锐血誓', en: 'Grasp the thorns for a martial blood-oath' },
        hint: { zh: '需生命 > 6 · -6 生命、流血 · 永久基础战斗力 +1 · 获得【庇护祝福】', en: 'HP > 6 · -6 HP, Bleeding · +1 Base Combat & [Ward]' },
        declaredMemoryFlags: ['v3_m_thorn_oath'],
        condition: { minHp: 6 },
        effect: {
          narrative: {
            zh: '尖刺咬破掌心吸饮鲜血，随后将一股凶悍战意与硬甲般的护佑灌入你臂膀。',
            en: 'Thorns bite your palm, drinking deep before surging martial resolve and [Ward] into your limbs.',
          },
          hpDelta: -6,
          inflictStatuses: ['bleeding'],
          baseCombatDelta: 1,
          addModifierId: 'ward',
          addMemory: { flag: 'v3_m_thorn_oath', label: { zh: '立下荆棘血誓以痛换锋', en: 'Swore the Thorn Blood Oath' } },
        },
      },
      {
        id: 'v3_rit_oath_rose',
        label: { zh: '用一朵「玫瑰」或「恶魔花」代替鲜血献祭', en: 'Offer a [Frost Rose] or [Demon Blossom] instead of blood' },
        hint: { zh: '消耗玫瑰或恶魔花×1 · 无伤获【愈合祝福】与【庇护祝福】之一，+8 法力', en: 'Costs 1 Rose/Demon Blossom · Safe [Mending] & +8 Mana' },
        condition: { requiredItemsAny: ['rose', 'demon_flower'] },
        effect: {
          narrative: {
            zh: '红藤瞬间卷走你献上的花瓣，像满意的猎犬般垂下尖刺，回馈给你温暖愈合的生机。',
            en: 'The dry thorns devour the petals gently and lower their spikes, blessing you with [Mending] and mana.',
          },
          removeItemGroup: { itemIds: ['rose', 'demon_flower'], totalQuantity: 1 },
          addModifierId: 'mending',
          manaDelta: 8,
        },
      },
      {
        id: 'v3_rit_oath_leave',
        label: { zh: '拒绝以血立誓，退离石碑', en: 'Refuse the blood oath and walk away' },
        effect: {
          narrative: {
            zh: '你在风中听见藤刺轻微摩擦声，稳妥退出了阴影圈。',
            en: 'Dry vines rustle faintly as you step safely back onto the snow.',
          },
        },
      },
    ],
  },

  // 6. 守夜灯阵
  {
    id: 'v3_rit_lantern_vigil',
    arc: 'wilds_v3',
    v3Category: 'ritual',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    providesStaminaRecovery: true,
    title: { zh: '林间石头摆成的守夜灯阵', en: 'Silent Stone Vigil Circle' },
    description: {
      zh: '七块大小相近的卵石摆成弯月形围着一堆白蜡残烛，石面上刻着“停下来喘口气吧，风雪不会数到七”。这是难得完全没有任何敌意的温和遗留。',
      en: 'Seven smooth stones form a crescent around stubby white candles with an inscription: "Catch your breath; the storm cannot count to seven."',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'shelter', 'fog'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'hunter_cabin', 'mist_hollow'],
    },
    choices: [
      {
        id: 'v3_rit_vigil_rest',
        label: { zh: '在七石圈内静坐守夜片刻', en: 'Sit peacefully inside the seven-stone crescent' },
        hint: { zh: '不耗体力 · +16 体力、+10 理智、清除【乏力诅咒】', en: '0 Stamina · +16 Stamina, +10 Sanity, clears [Lethargy]' },
        effect: {
          narrative: {
            zh: '细小的烛火跳了跳，将疲惫与焦虑缓缓烧尽。你站起身时，脚底的沉重感减轻了不少。',
            en: 'Tiny candle flames flicker peacefully, lifting fatigue and clearing away [Lethargy].',
          },
          staminaDelta: 16,
          sanityDelta: 10,
          removeModifierId: 'lethargy',
        },
      },
      {
        id: 'v3_rit_vigil_leave_berry',
        label: { zh: '放下一枚红浆果致谢并领受宁静赐福', en: 'Leave 1 Red Berry in thanks' },
        hint: { zh: '消耗红浆果×1 · 获得【愈合祝福】· +8 理智', en: 'Costs 1 Red Berry · Gain [Mending] · +8 Sanity' },
        condition: { requiredItemsAny: ['red_berry'] },
        effect: {
          narrative: {
            zh: '你在石头间留下鲜红浆果，烛火蓦然明亮了一瞬，温暖的愈合之力拂过全身。',
            en: 'You leave a bright Red Berry among the stones; the flames flare warmly, wrapping you in [Mending].',
          },
          removeItems: ['red_berry'],
          addModifierId: 'mending',
          sanityDelta: 8,
        },
      },
    ],
  },

  // 7. 倒流沙漏阵
  {
    id: 'v3_rit_inverted_hourglass',
    arc: 'wilds_v3',
    v3Category: 'ritual',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '反重力向上流动的沙漏阵', en: 'Upward-Flowing Sandglass Circle' },
    description: {
      zh: '石坛中央嵌着一只半人高的玻璃沙漏，里面的银白细沙并非下坠，而是违背常理地一粒粒向上飘升。沙流在顶点发出钟表般的微弱咔哒声。',
      en: 'A waist-high glass hourglass stands on a stone plinth, its pale silver grains drifting upward against gravity with faint clockwork ticks.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'darkkin', 'flower'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['old_altar', 'dark_cloister', 'whisper_rift'],
    },
    choices: [
      {
        id: 'v3_rit_hourglass_freeze',
        label: { zh: '消耗 10 法力短暂定住银沙流动', en: 'Spend 10 Mana to briefly halt the rising sand' },
        hint: { zh: '消耗 10 法力 · +15 体力 · 获得【轻盈祝福】· 2 行动后触发仪式回响', en: '-10 Mana · +15 Stamina · Gain [Nimble] · Schedules delayed echo' },
        manaCost: 10,
        declaredMemoryFlags: ['v3_m_hourglass_echo'],
        effect: {
          narrative: {
            zh: '银沙悬停在玻璃腰线处，你趁机抽回失落的体力与敏捷感；玻璃震颤着记下了这笔时间借款……',
            en: 'Silver grains freeze mid-air, returning lost stamina and nimbleness—though the glass hums as if expecting repayment soon.',
          },
          staminaDelta: 15,
          addModifierId: 'nimble',
          scheduleDelayedEvent: {
            eventId: 'v3_rit_delayed_echo',
            delayActions: 2,
            sourceNote: { zh: '倒流沙漏阵记下的时间借款回响', en: 'Delayed echo from the upward-flowing sandglass' },
          },
          addMemory: { flag: 'v3_m_hourglass_echo', label: { zh: '定住倒流沙漏的银沙', en: 'Halted the Upward-Flowing Sandglass' } },
        },
      },
      {
        id: 'v3_rit_hourglass_flip',
        label: { zh: '强行把整个石框沙漏翻倒过来', en: 'Flip the heavy stone sandglass upside down' },
        hint: { zh: '消耗 6 体力 · 随机轮换获随机祝福或随机诅咒，并 +6 金币', en: '-6 Stamina · Random Blessing or Curse + 6 Gold' },
        staminaCost: 6,
        resolve: (_state, _world, rng = Math.random) => {
          if (normalizeUnitRoll(rng) < 0.6) {
            return {
              narrative: {
                zh: '沙漏倒转后底座滚出几枚古银币，银沙化作护身光尘落在肩头！',
                en: 'Ancient coins tumble out of the plinth as silver dust settles into a blessing!',
              },
              goldDelta: 6,
              addModifierId: 'ward',
            };
          }
          return {
            narrative: {
              zh: '逆转的沙粒刺入眼角引发眩晕，你在基座捡起几枚金币后跌撞退开。',
              en: 'Reversed sand stings your eyes with vertigo, leaving a [Mind Rot] curse despite the 6 Gold.',
            },
            goldDelta: 6,
            addModifierId: 'mind_rot',
          };
        },
      },
      {
        id: 'v3_rit_hourglass_leave',
        label: { zh: '不碰违背常理的时间造物', en: 'Leave the inverted sandglass undisturbed' },
        effect: {
          narrative: {
            zh: '白沙依然静静向上飘升，你绕过石坛离去。',
            en: 'Silver grains drift silently skyward as you walk on.',
          },
        },
      },
    ],
  },

  // 8. 【延迟事件】仪式的迟来回响
  {
    id: 'v3_rit_delayed_echo',
    arc: 'wilds_v3',
    v3Category: 'ritual',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '石阵仪式的迟来回响', en: 'Delayed Ritual Resonance' },
    description: {
      zh: '耳畔忽然响起一声清越玻璃碎鸣——先前在倒流沙漏阵借走的时间息票在此刻追上了你的脚步，空气里飘落一缕银色沙尘。',
      en: 'A faint chime rings behind your ear—the time-debt from the inverted sandglass catches up in a swirl of silver dust.',
    },
    category: 'delayed',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['delayed_only'],
    repeatPolicy: { scope: 'repeatable' },
    priority: 1,
    choices: [
      {
        id: 'v3_rit_echo_pay_mana',
        label: { zh: '引导 5 点法力顺应沙尘消散', en: 'Channel 5 Mana to disperse the silver dust cleanly' },
        hint: { zh: '消耗 5 法力 · +8 理智、+4 体力', en: '-5 Mana · +8 Sanity, +4 Stamina' },
        manaCost: 5,
        effect: {
          narrative: {
            zh: '法力温柔包住飞旋的银沙，将其化作一缕清风消融，还令你神智愈发清明。',
            en: 'Your mana cushions the swirling dust into harmless mist, leaving your mind sharper.',
          },
          sanityDelta: 8,
          staminaDelta: 4,
        },
      },
      {
        id: 'v3_rit_echo_absorb',
        label: { zh: '硬吃这记时间反噬以保住剩余法力', en: 'Absorb the recoil directly' },
        hint: { zh: '不耗法力 · -4 体力、-4 理智、+6 法力', en: '0 Mana cost · -4 Stamina, -4 Sanity, +6 Mana' },
        effect: {
          narrative: {
            zh: '一阵短暂的失重抽痛掠过太阳穴，银沙没入衣领后反而化作几点零星灵能。',
            en: 'Brief vertigo spikes behind your eyes, though the collapsing echo restores 6 Mana.',
          },
          staminaDelta: -4,
          sanityDelta: -4,
          manaDelta: 6,
        },
      },
    ],
  },
];

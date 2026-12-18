import type { GameEvent } from '../../types.ts';

/**
 * Batch 4: 极稀有隐藏事件包（8 个，全部使用 rarity: 'very_rare'）
 */
export const V030_VERY_RARE_EVENTS: GameEvent[] = [
  // 1. 极夜暖穹
  {
    id: 'v3_vr_aurora_sanctuary',
    arc: 'wilds_v3',
    v3Category: 'very_rare',
    weightModel: 'rarity',
    rarity: 'very_rare',
    baseWeight: 1,
    providesStaminaRecovery: true,
    title: { zh: '风雪绝迹的极夜玻璃暖穹', en: 'Auroral Sanctuary Dome' },
    description: {
      zh: '暴风雪中竟然悄无声息地矗立着一间半透明水晶冰屋，里面没有火炉却温暖如春，苔藓铺成柔软床垫，桌上一壶清甜花茶正冒着细小热气。这里没有任何代价，也没有任何陷阱。',
      en: 'Inside the howling storm stands a quiet dome of translucent crystal ice, impossibly warm as spring inside with soft moss beds and steaming flower tea—free of any price or trap.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['blizzard', 'fog', 'shelter', 'flower'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['howling_ridge', 'blizzard_pass', 'mist_hollow', 'hunter_cabin'],
    },
    choices: [
      {
        id: 'v3_vr_aurora_rest',
        label: { zh: '在暖穹里安心饮茶小憩，洗去一身霜尘', en: 'Drink the warm flower tea and rest safely inside' },
        hint: { zh: '不耗体力 · +12 生命、+40 体力、+25 饱食、+25 理智、+【愈合祝福】', en: '0 Stamina · +12 HP, +40 Stam, +25 Sat, +25 San, +[Mending]' },
        declaredMemoryFlags: ['v3_m_vr_aurora_sanctuary'],
        effect: {
          narrative: {
            zh: '温茶下肚瞬间驱散了骨髓里的严寒与疲惫。走出水晶门扉时，你只觉整片世界温和得像一场值得醒来的梦。',
            en: 'Warm tea melts weeks of bone-chill away. Stepping back outside, the wilds feel survivable once more.',
          },
          hpDelta: 12,
          staminaDelta: 40,
          satietyDelta: 25,
          sanityDelta: 25,
          addModifierId: 'mending',
          addMemory: { flag: 'v3_m_vr_aurora_sanctuary', label: { zh: '在极夜暖穹获得了无条件的安眠', en: 'Found Unconditional Peace in the Auroral Dome' } },
        },
      },
      {
        id: 'v3_vr_aurora_pack_tea',
        label: { zh: '向空屋轻鞠一躬，仅取走桌上备好的一份干粮包', en: 'Bow in thanks and take only the packed travel rations' },
        hint: { zh: '+熟肉、+松茸、+12 理智', en: '+Cooked Meat, +Matsutake, +12 Sanity' },
        declaredMemoryFlags: ['v3_m_vr_aurora_sanctuary'],
        effect: {
          narrative: {
            zh: '桌上早为你留着[[熟肉]]与[[松茸]]，你怀着感激将暖意收进行囊。',
            en: 'Wrapped neatly on the table await [[Cooked Meat]] and [[Matsutake]]; you carry their warmth onward.',
          },
          addItems: ['cooked_meat', 'matsutake'],
          sanityDelta: 12,
          addMemory: { flag: 'v3_m_vr_aurora_sanctuary', label: { zh: '于极夜暖穹领受了赠礼', en: 'Received Gifts from the Auroral Dome' } },
        },
      },
    ],
  },

  // 2. 发条雪鸮
  {
    id: 'v3_vr_clockwork_owl',
    arc: 'wilds_v3',
    v3Category: 'very_rare',
    weightModel: 'rarity',
    rarity: 'very_rare',
    baseWeight: 1,
    title: { zh: '拧紧发条的黄铜雪鸮', en: 'Clockwork Brass Snow-Owl' },
    description: {
      zh: '枯枝上蹲着一只巴掌大的精巧黄铜雪鸮，它的蓝宝石眼睛每十秒发出一声清脆“叮咚”，爪下抓着一枚小小的秘银小钥匙与一张纸条：“替我换枚亮片，我告诉你一个秘密。”',
      en: 'A palm-sized brass owl perches overhead, sapphire eyes chiming every ten seconds over a tiny silver key and tag: "Trade me something shiny for an ancient truth."',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['forest', 'ruins', 'fog'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'old_altar', 'mist_hollow'],
    },
    choices: [
      {
        id: 'v3_vr_owl_scrap',
        label: { zh: '递上 1 份「废铁零件」或 8 金币给发条雪鸮', en: 'Offer 1 [Scrap Metal] or 8 Gold to the clockwork owl' },
        hint: { zh: '消耗废铁零件×1 · +秘银锻石、+清明结界法卷、+8 理智', en: 'Costs 1 Scrap Metal · +Forge Stone, +Lucid Ward Tome, +8 Sanity' },
        declaredMemoryFlags: ['v3_m_vr_clockwork_owl'],
        condition: { requiredItemsAny: ['scrap_metal'] },
        effect: {
          narrative: {
            zh: '黄铜雪鸮叼走废铁片“喀哒喀哒”咽进肚子，歪头吐出一枚[[秘银锻石]]和一卷[[清明结界法卷]]，随即振翅飞进白雾！',
            en: 'The brass owl swallows your scrap with a cheerful click, drops a [[Runed Forge Stone]] and [[Lucid Ward Tome]], and whirs off into the mist!',
          },
          removeItems: ['scrap_metal'],
          addItems: ['enhance_stone', 'tome_lucid_ward'],
          sanityDelta: 8,
          addMemory: { flag: 'v3_m_vr_clockwork_owl', label: { zh: '与黄铜发条雪鸮完成奇物交换', en: 'Traded with the Clockwork Snow-Owl' } },
        },
      },
      {
        id: 'v3_vr_owl_windup',
        label: { zh: '只替它背后生锈的发条拧紧两圈', en: 'Gently wind the rusted key on its brass back' },
        hint: { zh: '不耗费 · +12 理智 · +10 体力 · +6 法力', en: 'Free · +12 Sanity, +10 Stamina, +6 Mana' },
        effect: {
          narrative: {
            zh: '齿轮重新顺畅转起，雪鸮快乐地鸣叫一声后朝你眨眨眼，化作暖金微光散入胸口。',
            en: 'Gears spin freely; the little owl chimes happily and blinks before gifting a warm spark.',
          },
          sanityDelta: 12,
          staminaDelta: 10,
          manaDelta: 6,
        },
      },
    ],
  },

  // 3. 初代测绘师的炭笔影
  {
    id: 'v3_vr_first_cartographer_ghost',
    arc: 'wilds_v3',
    v3Category: 'very_rare',
    weightModel: 'rarity',
    rarity: 'very_rare',
    baseWeight: 1,
    title: { zh: '初代测绘师未散的炭笔虚影', en: 'Echo of the First Cartographer' },
    description: {
      zh: '薄雾像幕布般垂落，一名背着巨大铜筒的老测绘师虚影正对着虚空描摹群山。他画出的山峰竟然随着笔尖微微移动：“荒野的地形每百年都会自己挪步……只有真正的测绘者才拉得住它。”',
      en: 'Through parting mist, a spectral cartographer sketches peaks that drift gently beneath his charcoal: "The wilds shift their own borders every age... only charted ink holds them still."',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'erin',
    poolTags: ['main', 'forest', 'fog'],
    repeatPolicy: { scope: 'once_per_world' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['whisper_rift', 'elk_glade', 'mist_hollow'],
    },
    choices: [
      {
        id: 'v3_vr_ghost_witness',
        label: { zh: '静候虚影落笔并接过他留下的传承罗盘与手卷', en: 'Watch him finish the line and claim his heirloom' },
        hint: { zh: '全荒野限领一次 · +裂纹罗盘、+余烬弹法卷、+14 理智 · 写入世界记忆', en: 'Once per world · +Cracked Compass, +Ember Bolt Tome, +14 Sanity · World Flag' },
        declaredMemoryFlags: ['v3_m_vr_first_cartographer'],
        declaredWorldFlags: ['v3_vr_first_cartographer_met'],
        effect: {
          narrative: {
            zh: '老测绘师虚影笑着放下炭笔，风一吹便散作满天星屑，石头上留下一枚[[裂纹罗盘]]与一卷[[余烬弹法卷]]。',
            en: 'Smiling, the phantom sets down his charcoal and dissolves into frostlight, leaving a [[Cracked Compass]] and [[Ember Bolt Tome]].',
          },
          addItems: ['cracked_compass', 'tome_ember_bolt'],
          sanityDelta: 14,
          addMemory: { flag: 'v3_m_vr_first_cartographer', label: { zh: '见证了初代测绘师关于地形漂移的真相', en: 'Met the Echo of the First Cartographer' } },
          addWorldFlags: ['v3_vr_first_cartographer_met'],
        },
      },
      {
        id: 'v3_vr_ghost_erin_dialogue',
        label: { zh: '若艾琳在侧，请艾琳上前与初代前辈对礼', en: 'Have Erin step forward to greet the First Cartographer' },
        hint: { zh: '需艾琳同行 · 全荒野限领一次 · +裂纹罗盘、+秘银锻石、+20 理智 · 流民声誉 +12', en: 'Requires Erin · +Compass, Forge Stone, +20 Sanity · Wanderers +12' },
        declaredMemoryFlags: ['v3_m_vr_first_cartographer'],
        declaredWorldFlags: ['v3_vr_first_cartographer_met'],
        condition: { requiredCompanionNpcId: 'erin', hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '艾琳眼眶微红地按住胸前罗盘深深一躬。虚影欣慰点头，留下一枚[[裂纹罗盘]]与[[秘银锻石]]，随风消散。',
            en: 'Erin bows deeply clutching her brass compass. The phantom nods with quiet pride before leaving his [[Cracked Compass]] and [[Runed Forge Stone]].',
          },
          addItems: ['cracked_compass', 'enhance_stone'],
          sanityDelta: 20,
          factionReputationDelta: { faction: 'wanderers', delta: 12 },
          addMemory: { flag: 'v3_m_vr_first_cartographer', label: { zh: '与艾琳一同见证了初代测绘师的嘱托', en: 'Witnessed the First Cartographer with Erin' } },
          addWorldFlags: ['v3_vr_first_cartographer_met'],
        },
      },
    ],
  },

  // 4. 白鹿过林
  {
    id: 'v3_vr_white_stag_omen',
    arc: 'wilds_v3',
    v3Category: 'very_rare',
    weightModel: 'rarity',
    rarity: 'very_rare',
    baseWeight: 1,
    title: { zh: '踏雪无痕的纯白古鹿剪影', en: 'Passing of the White Stag' },
    description: {
      zh: '林雾深处无声走出一头通体如凝脂白玉的仙鹿，它既非敌怪也无杀意，蹄落雪面连半点印记都不留。白鹿回头凝视了你一息，角尖颤落两瓣寒花。',
      en: 'A stag pure as carved ivory glides silently through the pines without leaving a single track. It pauses to meet your gaze, shaking two rare petals from its antlers.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'boss_elk', 'flower'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'elk_glade', 'fungal_bog'],
    },
    choices: [
      {
        id: 'v3_vr_stag_bow',
        label: { zh: '屏息躬身，拾起它角尖落下的祥瑞花果', en: 'Bow silently and gather the gifts shaken from its antlers' },
        hint: { zh: '+雪绒花、+松茸 · 获得【轻盈祝福】· 林野古灵声誉 +12 · +12 理智', en: '+Edelweiss, +Matsutake · [Nimble] · Wild Spirits +12 · +12 Sanity' },
        declaredMemoryFlags: ['v3_m_vr_white_stag'],
        effect: {
          narrative: {
            zh: '白鹿轻轻颔首，融化在斑驳树影之间。雪地上留下一株洁净[[雪绒花]]与一朵[[松茸]]，你的步伐亦轻盈如风。',
            en: 'The white stag inclines its head and fades into sunbeams, leaving [[Alpine Edelweiss]], [[Matsutake]], and [Nimble] blessing.',
          },
          addItems: ['edelweiss', 'matsutake'],
          addModifierId: 'nimble',
          factionReputationDelta: { faction: 'wild_spirits', delta: 12 },
          sanityDelta: 12,
          addMemory: { flag: 'v3_m_vr_white_stag', label: { zh: '偶遇林间祥瑞白鹿无战受福', en: 'Blessed by the Passing White Stag' } },
        },
      },
      {
        id: 'v3_vr_stag_watch',
        label: { zh: '一动不动欣赏这难得一见的雪林奇景', en: 'Simply watch the wonder until it vanishes' },
        hint: { zh: '+18 理智 · +12 法力', en: '+18 Sanity · +12 Mana' },
        effect: {
          narrative: {
            zh: '你没去惊动它，只是目送白影消失在青松尽头。心境从未如此澄明。',
            en: 'You stand still until the ivory shape dissolves among the pines, your mind utterly clear.',
          },
          sanityDelta: 18,
          manaDelta: 12,
        },
      },
    ],
  },

  // 5. 黑冰沉书室
  {
    id: 'v3_vr_black_ice_library',
    arc: 'wilds_v3',
    v3Category: 'very_rare',
    weightModel: 'rarity',
    rarity: 'very_rare',
    baseWeight: 1,
    title: { zh: '封冻在岩腹里的黑冰沉书室', en: 'Sunken Black-Ice Athenaeum' },
    description: {
      zh: '断裂冰壁下方豁然露出一座被完美冰封的古书库一角。三座黑石书台分别供着寒霜、清明与深渊流派的珍贵法术手卷，且历经数代无人问津。',
      en: 'A fissure opens into a pristine frozen library corner where three stone lecterns hold rare Frost, Lucid, and Abyssal spell tomes untouched for ages.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'darkkin', 'frostborn'],
    repeatPolicy: { scope: 'once_per_world' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['old_altar', 'dark_cloister', 'frost_gorge'],
    },
    choices: [
      {
        id: 'v3_vr_lib_frost',
        label: { zh: '取走左手书台上的「霜针术法卷」', en: 'Claim the [Frost Needle Tome] from the left lectern' },
        hint: { zh: '全荒野限取一卷 · +霜针术法卷 · +8 法力', en: 'Once per world · +Frost Needle Tome · +8 Mana' },
        declaredMemoryFlags: ['v3_m_vr_library_claimed'],
        declaredWorldFlags: ['v3_vr_black_ice_library_claimed'],
        effect: {
          narrative: {
            zh: '你刚取下[[霜针术法卷]]，冰库便发出一声悠长叹息缓缓塌雪封死——这一座秘藏就此属于你的时代。',
            en: 'As you lift the [[Frost Needle Tome]], frost softly seals the vault behind you.',
          },
          addItems: ['tome_frost_needle'],
          manaDelta: 8,
          addMemory: { flag: 'v3_m_vr_library_claimed', label: { zh: '从黑冰沉书室带出霜针法卷', en: 'Claimed Frost Needle Tome from Sunken Athenaeum' } },
          addWorldFlags: ['v3_vr_black_ice_library_claimed'],
        },
      },
      {
        id: 'v3_vr_lib_mend',
        label: { zh: '取走中央书台上的「低语缝合法卷」', en: 'Claim the [Whisper Mend Tome] from the center lectern' },
        hint: { zh: '全荒野限取一卷 · +低语缝合法卷 · +8 法力', en: 'Once per world · +Whisper Mend Tome · +8 Mana' },
        declaredMemoryFlags: ['v3_m_vr_library_claimed'],
        declaredWorldFlags: ['v3_vr_black_ice_library_claimed'],
        effect: {
          narrative: {
            zh: '你捧起温润的[[低语缝合法卷]]，古冰壁随风闭合，将书库余藏归还深山。',
            en: 'Taking up the [[Whisper Mend Tome]], you watch ancient ice gently close the hall.',
          },
          addItems: ['tome_whisper_mend'],
          manaDelta: 8,
          addMemory: { flag: 'v3_m_vr_library_claimed', label: { zh: '从黑冰沉书室带出缝合法卷', en: 'Claimed Whisper Mend Tome from Sunken Athenaeum' } },
          addWorldFlags: ['v3_vr_black_ice_library_claimed'],
        },
      },
      {
        id: 'v3_vr_lib_abyss',
        label: { zh: '取走暗角书台上的「深渊凝视秘卷」', en: 'Claim the [Abyssal Gaze Scroll] from the dark corner' },
        hint: { zh: '全荒野限取一卷 · +深渊凝视秘卷 · 理智 -6', en: 'Once per world · +Abyssal Gaze Scroll · -6 Sanity' },
        declaredMemoryFlags: ['v3_m_vr_library_claimed'],
        declaredWorldFlags: ['v3_vr_black_ice_library_claimed'],
        effect: {
          narrative: {
            zh: '墨色卷轴寒彻骨髓，你收起[[深渊凝视秘卷]]转身离开，身后的黑冰无声合拢。',
            en: 'Cold inks bite your fingers as you pocket the [[Abyssal Gaze Scroll]] and step out before the ice seals.',
          },
          addItems: ['tome_abyssal_gaze'],
          sanityDelta: -6,
          addMemory: { flag: 'v3_m_vr_library_claimed', label: { zh: '从黑冰沉书室带出深渊秘卷', en: 'Claimed Abyssal Gaze Scroll from Sunken Athenaeum' } },
          addWorldFlags: ['v3_vr_black_ice_library_claimed'],
        },
      },
    ],
  },

  // 6. 雾中无名茶寮
  {
    id: 'v3_vr_silent_tea_house',
    arc: 'wilds_v3',
    v3Category: 'very_rare',
    weightModel: 'rarity',
    rarity: 'very_rare',
    baseWeight: 1,
    providesStaminaRecovery: true,
    title: { zh: '白雾里无人看守的铜炉茶寮', en: 'Unattended Fog-Side Tea Hut' },
    description: {
      zh: '三根歪竹撑起一张破油布棚，棚下居然支着只呼呼冒白气的铜茶炉，粗陶碗整整齐齐排在长凳上，木牌用粉笔写着：“茶水自取，投不投币全看手头松紧。”',
      en: 'A crooked bamboo-and-oilcloth tea stand steams merrily in the mist with clean clay cups and a chalk sign: "Help yourself—leave coin only if your pockets are heavy."',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['fog', 'shelter', 'mushroom'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['mist_hollow', 'hunter_cabin', 'fungal_bog'],
    },
    choices: [
      {
        id: 'v3_vr_tea_pay_coin',
        label: { zh: '饮尽两大碗热药茶，并在木碗里放下 5 金币', en: 'Drink two hot bowls and drop 5 Gold in the jar' },
        hint: { zh: '花费 5 金币 · 解除中毒 · +24 体力、+14 理智、+6 生命 · 流民声誉 +8', en: 'Costs 5 Gold · Cure Poison · +24 Stam, +14 San, +6 HP · Wanderers +8' },
        goldCost: 5,
        effect: {
          narrative: {
            zh: '滚烫辛香的陈皮草药茶顺喉而下，整个人舒坦得差点不想站起身。离开时木牌旁似乎多出了一枚温暖的护身祝福。',
            en: 'Spiced herbal tea melts all tension from your chest; you drop 5 Gold in the jar with genuine gratitude.',
          },
          staminaDelta: 24,
          sanityDelta: 14,
          hpDelta: 6,
          addModifierId: 'ward',
          factionReputationDelta: { faction: 'wanderers', delta: 8 },
        },
      },
      {
        id: 'v3_vr_tea_free',
        label: { zh: '实在手头紧，鞠个躬免费喝两碗热茶暖身', en: 'Bow respectfully and drink a free bowl of hot tea' },
        hint: { zh: '不耗费 · +18 体力、+10 理智、+4 生命', en: 'Free · +18 Stamina, +10 Sanity, +4 HP' },
        effect: {
          narrative: {
            zh: '热茶下肚满身发汗，你小心擦干粗陶碗摆回长凳，默默记下这份荒野善意。',
            en: 'Warm tea revives your limbs; you rinse and return the clay cup neatly to the bench.',
          },
          staminaDelta: 18,
          sanityDelta: 10,
          hpDelta: 4,
        },
      },
    ],
  },

  // 7. 冰冠残影
  {
    id: 'v3_vr_crown_of_frost_echo',
    arc: 'wilds_v3',
    v3Category: 'very_rare',
    weightModel: 'rarity',
    rarity: 'very_rare',
    baseWeight: 1,
    title: { zh: '霜裔与暗裔停战碑的冰冠残影', en: 'Crown-of-Frost Truce Monument' },
    description: {
      zh: '极深雪谷里并立着两尊被劈碎的古王石像——一尊戴冰晶长冠，一尊披黑曜羽衣，中间的断剑上却刻着霜裔与暗裔共同签署的古老停战铭文。',
      en: 'Two shattered royal statues—one crowned in frost, one draped in obsidian plumes—stand facing a broken sword inscribed with an ancient truce between Frostborn and Darkkin.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['frostborn', 'darkkin', 'blizzard', 'blade'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['frost_gorge', 'dark_cloister', 'blizzard_pass'],
      minWildsCall: 55,
    },
    choices: [
      {
        id: 'v3_vr_crown_honor',
        label: { zh: '向残破停战剑碑献礼致意，解读双族旧史', en: 'Honor the broken truce sword and read the twin histories' },
        hint: { zh: '消耗 4 体力 · +霜裔声誉 +8、+暗裔声誉 +8 · +12 理智 · 铭记古史', en: '-4 Stamina · Frostborn +8, Darkkin +8 · +12 Sanity' },
        staminaCost: 4,
        declaredMemoryFlags: ['v3_m_vr_truce_monument'],
        effect: {
          narrative: {
            zh: '原来早在永冬降临前，霜裔与暗裔曾联手试图阻止“守望塔”背后那个真正的贪欲裂隙……历史被刻意埋进了暴雪里。',
            en: 'Long before eternal winter, Frostborn and Darkkin once stood side by side to seal the rift beneath the Watchtower.',
          },
          factionReputationDelta: { faction: 'frost_kin', delta: 8 },
          sanityDelta: 12,
          addMemory: { flag: 'v3_m_vr_truce_monument', label: { zh: '读懂了霜裔与暗裔早年停战的碑文', en: 'Read the Ancient Frostborn-Darkkin Truce' } },
        },
      },
      {
        id: 'v3_vr_crown_claim_axe',
        label: { zh: '拔下供奉在断剑旁的仪式「霜铁战斧」与「暗裔遗种」花种', en: 'Claim the ceremonial [Frostiron Axe] beside the plinth' },
        hint: { zh: '消耗 7 体力 · +霜铁战斧 · +秘银锻石 · 荒野呼唤 +6', en: '-7 Stamina · +Frostiron Axe & Runed Forge Stone · Wilds Call +6' },
        staminaCost: 7,
        declaredMemoryFlags: ['v3_m_vr_truce_monument'],
        effect: {
          narrative: {
            zh: '冰霜裂开，古碑旁封存完好的[[霜铁战斧]]与[[秘银锻石]]落入你手，寒风随之怒号了一瞬。',
            en: 'Frost yields a pristine [[Frostiron Axe]] and [[Runed Forge Stone]] as the ancient wind snarls briefly in protest.',
          },
          addItems: ['frost_axe', 'enhance_stone'],
          wildsCallDelta: 6,
          addMemory: { flag: 'v3_m_vr_truce_monument', label: { zh: '取走了停战古碑旁的霜铁战斧', en: 'Claimed Frostiron Axe at the Truce Monument' } },
        },
      },
    ],
  },

  // 8. 荒野心脉的短暂裂隙
  {
    id: 'v3_vr_heart_pulse_window',
    arc: 'wilds_v3',
    v3Category: 'very_rare',
    weightModel: 'rarity',
    rarity: 'very_rare',
    baseWeight: 1,
    title: { zh: '映出荒野心脉搏动的空间裂隙', en: 'Window into the Beating Heart' },
    description: {
      zh: '面前的暴雪忽然像撕开的破布般定格在半空，露出一瞬令人失语的景象——远方守望塔根基之下，正有一颗山岳般庞大的幽光心脏缓缓舒张收缩。',
      en: 'The storm freezes mid-tear like ripped canvas, exposing a breathtaking vision: beneath the Watchtower far ahead, a mountain-sized luminescent heart pulses slowly.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'beacon',
    poolTags: ['main', 'blizzard', 'darkkin', 'flower'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['whisper_rift', 'howling_ridge', 'dark_cloister', 'blizzard_pass'],
    },
    choices: [
      {
        id: 'v3_vr_heart_lucid_gaze',
        label: { zh: '【高理智】记住塔火位置与心脉节拍，不为幻象动摇', en: '[High Sanity] Memorize the beacon’s true bearings amidst the pulse' },
        hint: { zh: '需理智 >= 55 · +15 理智 · +12 体力 · +护林骨符', en: 'Sanity >= 55 · +15 Sanity, +12 Stamina, +Ranger Ward Charm' },
        declaredMemoryFlags: ['v3_m_vr_heart_window'],
        condition: { minSanity: 55 },
        effect: {
          narrative: {
            zh: '你牢牢看清了守望塔石梯位于心脉正上方的位置。裂隙闭合时，一块温热[[护林骨符]]静静留在你的袖口。',
            en: 'Locking the Watchtower’s exact path into memory, you find a warm [[Ranger Ward Charm]] resting at your sleeve as reality snaps shut.',
          },
          sanityDelta: 15,
          staminaDelta: 12,
          addItems: ['ward_charm'],
          addMemory: { flag: 'v3_m_vr_heart_window', label: { zh: '透过空间裂隙看清了守望塔位置', en: 'Sight-Checked the Watchtower Through the Heart Rift' } },
        },
      },
      {
        id: 'v3_vr_heart_low_sanity_echo',
        label: { zh: '【低理智】跟着那颗巨心的节拍呼吸，汲取深渊灵潮', en: '[Low Sanity] Match your breath to the Heart’s pulse' },
        hint: { zh: '需理智 <= 45 · +20 法力 · +永恒大果 · 荒野呼唤 +8', en: 'Sanity <= 45 · +20 Mana, +Eternal Fruit, Wilds Call +8' },
        declaredMemoryFlags: ['v3_m_vr_heart_window'],
        condition: { maxSanity: 45, hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '你的心跳在那一瞬与荒野彻底重合，手中悄然多了一枚温热跳动的[[永恒大果]]与奔涌不息的深渊法力。',
            en: 'Your heartbeat locks into the wilds’ own rhythm; a warm pulsing [[Eternal Fruit]] and surging mana materialize in your grip.',
          },
          manaDelta: 20,
          addItems: ['eternal_fruit'],
          wildsCallDelta: 8,
          addMemory: { flag: 'v3_m_vr_heart_window', label: { zh: '在裂隙中与荒野心脉短暂同频', en: 'Synchronized with the Heart Through the Rift' } },
        },
      },
      {
        id: 'v3_vr_heart_close_eyes',
        label: { zh: '移开视线等空间裂隙自行愈合', en: 'Look away and let the tear heal shut' },
        hint: { zh: '+6 理智', en: '+6 Sanity' },
        effect: {
          narrative: {
            zh: '眨眼之间风雪重新落回眼前，方才那一幕宏伟而又可怖的景象仿佛从未存在。',
            en: 'In a blink the gale resumes, hiding the impossible vision behind honest snow.',
          },
          sanityDelta: 6,
        },
      },
    ],
  },
];

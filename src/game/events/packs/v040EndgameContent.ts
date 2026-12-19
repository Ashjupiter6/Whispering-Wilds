import { RIFT_MAP_UNLOCKED_WORLD_FLAG } from '../../config.ts';
import type { GameEvent } from '../../types.ts';
import { getClaimableEarlyCheckoutGen } from '../worldRelations.ts';

/**
 * V0.4.0 终局玩法内容事件包（7 个）
 * - 覆盖全部终局 BOSS / 稀有怪遭遇（古树精、镰刀螳螂神、全知头骨、暗影领主）
 * - 覆盖终局法术「龙吟四海」与裂隙地图世界旗标
 * - 覆盖终局装备天然获取/锻造补给与渡鸦「提前结账」跨周目兑现
 *
 * 严格约束：
 * - 不侵入 camp_edge 与 wilds_core；
 * - 所有付费换物选项均满足购价 > 售卖价（零经济套利）；
 * - 每个事件均提供零成本安全离开分支，绝不造成软锁死路。
 */
export const V040_ENDGAME_EVENTS: GameEvent[] = [
  // 1. 古树精 BOSS 遭遇（树心核心产出）
  {
    id: 'v040_endgame_boss_treant',
    arc: 'endgame_v040',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1.5,
    title: { zh: '古木根网 · 腐朽树精苏醒', en: 'Ancient Rootweb · Awakening of the Treant' },
    description: {
      zh: '扭曲的千年古树缓缓抬起覆满冻苔的树冠，树干裂缝中搏动着温润而诡异的碧绿【树心】。若无火焰压制其树皮再生，寻常刀剑极难斩断这具庞然古木。',
      en: 'A colossal frost-mossed treant rises from the thaw, a luminous [Tree Heart] pulsing inside its split trunk. Without fire to halt its bark regeneration, steel alone struggles to fell it.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['forest', 'mushroom', 'flower'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 2, cooldownTurns: 5 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['fungal_bog', 'elk_glade'],
      minWildsCall: 35,
    },
    choices: [
      {
        id: 'v040_treant_burn_fight',
        label: { zh: '迎战【腐朽古树精】（以火破木，夺取树心）', en: 'Confront the [Ancient Treant] (Use fire to claim its Tree Heart)' },
        hint: { zh: '消耗 6 体力 · 触发古树精 BOSS 战（击败必得树心；火焰攻击可压制其树皮再生）', en: 'Costs 6 Stamina · Boss Fight vs Ancient Treant (Drops Tree Heart; fire suppresses regeneration)' },
        staminaCost: 6,
        effect: {
          narrative: {
            zh: '古树精轰然挥落巨枝，大地随之震颤！你握紧武器，准备在根须合围前斩开它的树皮。',
            en: 'The Ancient Treant slams a timbered limb into the earth! You ready your gear to breach its regenerating bark.',
          },
          startCombatEnemyId: 'boss_treant',
        },
      },
      {
        id: 'v040_treant_soothe_wilds',
        label: { zh: '【荒野祝福 / 丰饶】以林间古咒安抚树灵', en: '[Wilds Blessing / Abundance] Soothe the Treant with forest chant' },
        hint: { zh: '需已学「荒野祝福」或「丰饶」、体力 4 · 避战并获荒野灵族/菌人声誉及硬木', en: 'Requires [Wilds Blessing] or [Abundance], 4 Stamina · Peaceful favor & hardwood' },
        staminaCost: 4,
        condition: {
          requiredSpellsAny: ['wilds_blessing', 'abundance'],
        },
        effect: {
          narrative: {
            zh: '你低声吟诵林间古咒，古树精狂躁的根须逐渐平息，落下一份饱含灵气的松脂与坚韧藤蔓作为回礼。',
            en: 'Your forest chant calms the treant’s thrashing roots; it drops fragrant pine resin and tough vine in quiet gratitude.',
          },
          addItems: ['pine_resin', 'tough_vine'],
          factionReputationDelta: { faction: 'wild_spirits', delta: 4 },
          sanityDelta: 4,
        },
      },
      {
        id: 'v040_treant_retreat',
        label: { zh: '趁根网尚未合拢，悄然退回林外', en: 'Slip back before the rootweb closes' },
        effect: {
          narrative: {
            zh: '你踩着湿冷苔藓迅速后撤，将沉重的枝干摩擦声甩在身后。',
            en: 'You retreat across the damp moss before the ancient roots seal the clearing.',
          },
        },
      },
    ],
  },

  // 2. 镰刀螳螂神祭坛（双臂组件智能互补产出）
  {
    id: 'v040_endgame_mantis_god_altar',
    arc: 'endgame_v040',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1.5,
    title: { zh: '斩风石台 · 镰刀螳螂神', en: 'Wind-Cleaver Pedestal · Scythe Mantis God' },
    description: {
      zh: '断崖风口处一尊碧玉甲壳般的巨型螳螂静伏石台，双镰在寒风中泛着剃刀般的幽光。传闻集齐它的左右镰臂，便可锻出连击如风的【螳螂双刃】。',
      en: 'A jade-armored giant mantis perches motionless on the windswept pedestal, twin scythes humming in the gale. Gathering both its left and right arms allows forging the [Mantis Twin Blades].',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['blade', 'combat', 'flower'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 3, cooldownTurns: 4 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['whisper_rift', 'howling_ridge'],
      minWildsCall: 45,
    },
    choices: [
      {
        id: 'v040_mantis_challenge',
        label: { zh: '拔刃挑战【镰刀螳螂神】（夺取双臂组件）', en: 'Challenge the [Scythe Mantis God] (Claim arm components)' },
        hint: { zh: '消耗 6 体力 · 触发精英战（优先掉落你尚未持有的左/右螳螂臂）', en: 'Costs 6 Stamina · Elite Fight (Prioritizes whichever Mantis Arm you lack)' },
        staminaCost: 6,
        effect: {
          narrative: {
            zh: '螳螂神复眼骤缩，双镰划出两道交叉寒弧向你疾掠而来！',
            en: 'The Mantis God snaps into motion, twin scythes slicing twin arcs across the snow!',
          },
          startCombatEnemyId: 'mantis_god',
        },
      },
      {
        id: 'v040_mantis_observe_stance',
        label: { zh: '远观其挥镰轨迹，借风雪凝神调息', en: 'Observe its blade arc from afar and steady your mind' },
        hint: { zh: '消耗 4 体力 · 恢复 8 法力并拾取磨刀石', en: 'Costs 4 Stamina · Restore 8 Mana and gather a Whetstone' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '你屏息记下它的双连斩节拍，并在石台边缘捡起一枚被镰风削得极利的[[磨刀石]]。',
            en: 'You memorize its twin-strike cadence and pocket a [[Whetstone]] honed by its gale.',
          },
          manaDelta: 8,
          addItems: ['whetstone'],
        },
      },
      {
        id: 'v040_mantis_withdraw',
        label: { zh: '压低身形绕开风口', en: 'Keep low and skirt past the pedestal' },
        effect: {
          narrative: {
            zh: '你顺着岩石阴影悄然绕行，没有惊动石台上的猎手。',
            en: 'You slip past in the rock shadows without rousing the hunter on the stone.',
          },
        },
      },
    ],
  },

  // 3. 全知头骨神龛（灵魂碎片 / 噩梦物质产出）
  {
    id: 'v040_endgame_omniscience_skull',
    arc: 'endgame_v040',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1.5,
    title: { zh: '苍白颅龛 · 全知头骨', en: 'Pale Ossuary · Omniscience Skull' },
    description: {
      zh: '一只悬浮在黑霜之上的苍白头骨正用空洞眼眶注视着你，低语着你过往周目与未曾踏足的死局。直视它极易侵蚀理智，但击碎或与之交易都可能换来稀世的【灵魂碎片】。',
      en: 'A levitating pale skull hovers over black frost, whispering memories of past runs and unseen deaths. Its gaze erodes sanity, yet shattering or bargaining with it yields a precious [Soul Fragment].',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'darkkin', 'blade'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 2, cooldownTurns: 5 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['bone_cairn', 'old_altar', 'dark_cloister'],
      minWildsCall: 40,
    },
    choices: [
      {
        id: 'v040_skull_shatter',
        label: { zh: '击碎【全知头骨】（夺取灵魂碎片与噩梦物质）', en: 'Shatter the [Omniscience Skull] (Claim Soul Fragment & Nightmare Matter)' },
        hint: { zh: '消耗 5 体力 · 触发稀有怪战斗（携带「死亡通知单」可显著减轻其理智侵蚀）', en: 'Costs 5 Stamina · Rare Fight ([Obituary Slip] reduces its sanity drain)' },
        staminaCost: 5,
        effect: {
          narrative: {
            zh: '头骨发出尖锐的共振低吟，无数错乱幻象朝你脑海涌来！',
            en: 'The skull emits a piercing harmonic chant as fractured visions flood your mind!',
          },
          startCombatEnemyId: 'omniscience_skull',
        },
      },
      {
        id: 'v040_skull_trade_sanity',
        label: { zh: '献出一段清醒记忆与魔力，换取【灵魂碎片】', en: 'Offer lucidity and mana in exchange for a [Soul Fragment]' },
        hint: { zh: '需理智 >= 30、法力 >= 8 · 消耗 12 理智与 8 法力，免战获得灵魂碎片', en: 'Requires Sanity >= 30, Mana >= 8 · Lose 12 Sanity & 8 Mana for a Soul Fragment' },
        manaCost: 8,
        condition: {
          minSanity: 30,
          minMana: 8,
        },
        effect: {
          narrative: {
            zh: '头骨贪婪地吞下一缕清醒念头，随即从额骨裂缝吐出一枚冷冽的[[灵魂碎片]]。',
            en: 'The skull drinks a sliver of your lucid memory and drops a cold [[Soul Fragment]] into your palm.',
          },
          sanityDelta: -12,
          addItems: ['soul_fragment'],
          wildsCallDelta: 4,
        },
      },
      {
        id: 'v040_skull_avert_gaze',
        label: { zh: '闭目封耳，快步离去', en: 'Avert your gaze and walk away' },
        effect: {
          narrative: {
            zh: '你强迫自己不听那段诱人的预言，快步退出了颅龛范围。',
            en: 'You shut out the tempting prophecies and hurry past the ossuary.',
          },
        },
      },
    ],
  },

  // 4. 暗影领主裂隙门（噩梦物质 + 灵魂碎片核心产出）
  {
    id: 'v040_endgame_boss_shadow_lord',
    arc: 'endgame_v040',
    weightModel: 'rarity',
    rarity: 'very_rare',
    baseWeight: 2,
    title: { zh: '黑曜裂隙门 · 暗影领主', en: 'Obsidian Rift Gate · Shadow Lord' },
    description: {
      zh: '黑曜石拱门在暴雪中裂开一道漆黑缝隙，身披无光斗篷的【暗影领主】缓步踏出。作为高阶暗裔，它的斩击无视寻常护甲，唯有铁壁屏障、暗影斗篷、死亡通知单或强力爆发方能周旋。',
      en: 'An obsidian archway splits open in the blizzard as the [Shadow Lord] steps forth. As a high Darkkin, its strikes pierce ordinary armor—requiring Iron Barrier, Shadow Cloak, Obituary Slip, or decisive burst damage.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['darkkin', 'blizzard', 'combat'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 2, cooldownTurns: 5 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['dark_cloister', 'blizzard_pass'],
      minWildsCall: 60,
    },
    choices: [
      {
        id: 'v040_shadow_lord_duel',
        label: { zh: '迎战【暗影领主】（夺取噩梦物质与灵魂碎片）', en: 'Duel the [Shadow Lord] (Claim Nightmare Matter & Soul Fragment)' },
        hint: { zh: '消耗 8 体力 · 触发暗影领主 BOSS 战（暗裔无视护甲穿透；击败掉落噩梦物质与灵魂碎片）', en: 'Costs 8 Stamina · Boss Fight vs Shadow Lord (Darkkin armor-pierce; drops Nightmare Matter & Soul Fragment)' },
        staminaCost: 8,
        effect: {
          narrative: {
            zh: '暗影领主抬起长剑，周遭风雪瞬间被漆黑潮汐吞没！',
            en: 'The Shadow Lord raises its dark blade as a tide of shadow swallows the snow!',
          },
          startCombatEnemyId: 'boss_shadow_lord',
        },
      },
      {
        id: 'v040_shadow_lord_kneel_darkkin',
        label: { zh: '【暗裔声誉 >= 4】以暗裔礼节献金换取【噩梦物质】', en: '[Darkkin Rep >= 4] Offer tribute for [Nightmare Matter]' },
        hint: { zh: '需暗裔声誉 >= 4 · 消耗 34 金币与 6 理智，免战换取噩梦物质', en: 'Requires Darkkin Rep >= 4 · Costs 34 Gold & 6 Sanity for Nightmare Matter' },
        goldCost: 34,
        condition: {
          minFactionReputation: { faction: 'darkkin_court', value: 4 },
        },
        effect: {
          narrative: {
            zh: '暗影领主认出了你身上的暗裔印记，收下贡金后随手抛来一团凝实冰冷的[[噩梦物质]]。',
            en: 'Recognizing your standing with the Darkkin Court, the Shadow Lord accepts your coin and tosses you a condensed shard of [[Nightmare Matter]].',
          },
          sanityDelta: -6,
          addItems: ['nightmare_matter'],
          factionReputationDelta: { faction: 'darkkin_court', delta: 2 },
        },
      },
      {
        id: 'v040_shadow_lord_slip_away',
        label: { zh: '借暴雪掩护悄然避让', en: 'Slip away under cover of the blizzard' },
        effect: {
          narrative: {
            zh: '你压低呼吸退入雪幕，暗影领主并未追击。',
            en: 'You fade back into the whiteout; the Shadow Lord lets you pass.',
          },
        },
      },
    ],
  },

  // 5. 龙吟四海古碑与裂隙残图（终局法术 + 世界旗标）
  {
    id: 'v040_endgame_dragon_roar_stele',
    arc: 'endgame_v040',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 2,
    title: { zh: '风脊龙吼碑 · 裂隙残图', en: 'Dragon-Roar Stele · Rift Chart' },
    description: {
      zh: '雪脊断壁间矗立着一座被雷火劈裂的古老石碑，碑文刻有失传终局法术【龙吟四海】的共振音节，底座旁还压着半张标注荒野核心脉络的裂隙羊皮图。',
      en: 'A lightning-split stele rises from the frost ridge, inscribed with the lost endgame spell [Dragon Roar] and pinned beside a half-frozen chart of the Wilds Core.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['blizzard', 'blade', 'combat'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['howling_ridge', 'blizzard_pass'],
      minWildsCall: 50,
    },
    choices: [
      {
        id: 'v040_learn_dragon_roar_direct',
        label: { zh: '当场共鸣碑文，习得终局法术【龙吟四海】', en: 'Resonate with the stele to learn [Dragon Roar]' },
        hint: { zh: '消耗 22 金币供奉、10 体力、6 理智 · 习得「龙吟四海」并记录裂隙航图', en: 'Costs 22 Gold, 10 Stamina, 6 Sanity · Learn [Dragon Roar] & unlock Rift Chart' },
        goldCost: 22,
        staminaCost: 10,
        declaredWorldFlags: [RIFT_MAP_UNLOCKED_WORLD_FLAG],
        effect: {
          narrative: {
            zh: '苍茫龙吟自胸腔震荡而出，积雪轰然崩落！你领悟了终局法术【龙吟四海】，并将裂隙航图刻进世界记忆。',
            en: 'A thunderous roar shakes the drifts loose—you master [Dragon Roar] and etch the Rift Chart into world memory!',
          },
          sanityDelta: -6,
          unlockSpell: 'dragon_roar',
          addWorldFlags: [RIFT_MAP_UNLOCKED_WORLD_FLAG],
        },
      },
      {
        id: 'v040_copy_tome_dragon_roar',
        label: { zh: '以 36 金币备料拓印【龙吟四海法卷】', en: 'Spend 36 Gold to transcribe [Dragon Roar Tome]' },
        hint: { zh: '消耗 36 金币 · 获得龙吟四海法卷并记录裂隙航图', en: 'Costs 36 Gold · Gain Dragon Roar Tome & unlock Rift Chart' },
        goldCost: 36,
        declaredWorldFlags: [RIFT_MAP_UNLOCKED_WORLD_FLAG],
        effect: {
          narrative: {
            zh: '你将完整龙吟音节与裂隙脉络拓印成[[龙吟四海法卷]]，妥帖收好以备终局之战。',
            en: 'You transcribe the full syllables into a [[Dragon Roar Tome]] and secure the Rift Chart.',
          },
          addItems: ['tome_dragon_roar'],
          addWorldFlags: [RIFT_MAP_UNLOCKED_WORLD_FLAG],
        },
      },
      {
        id: 'v040_dragon_stele_leave',
        label: { zh: '记下石碑位置，继续前行', en: 'Mark the stele location and move on' },
        effect: {
          narrative: {
            zh: '你拍去肩头积雪，暂且没有惊动石碑中沉睡的余响。',
            en: 'You brush the snow from your shoulders and leave the stele undisturbed.',
          },
        },
      },
    ],
  },

  // 6. 陨落铁匠窖藏（乌木大棒天然入口 & 终局锻造补给）
  {
    id: 'v040_endgame_fallen_forge_cache',
    arc: 'endgame_v040',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1.5,
    title: { zh: '雪埋铁砧 · 陨落匠师窖藏', en: 'Snowbound Anvil · Fallen Smith’s Cache' },
    description: {
      zh: '半截黑铁砧旁插着一根缠满寒铁箍的【乌木大棒】，地窖木箱里还留着几块尚未开炉的高阶锻料。',
      en: 'An iron-banded [Ebony Club] stands planted beside a frost-covered anvil, with untouched high-tier forging stock resting in a crate nearby.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'blade', 'flower'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['old_altar', 'whisper_rift', 'howling_ridge'],
      minWildsCall: 35,
    },
    choices: [
      {
        id: 'v040_claim_ebony_club',
        label: { zh: '留下 44 金币祭奠匠师，取走【乌木大棒】', en: 'Leave 44 Gold in tribute and claim the [Ebony Club]' },
        hint: { zh: '消耗 44 金币与 8 体力 · 获得终局钝器「乌木大棒」（+11 攻击，高耐久且首击重震）', en: 'Costs 44 Gold & 8 Stamina · Gain [Ebony Club] (+11 ATK, high durability, heavy first strike)' },
        goldCost: 44,
        staminaCost: 8,
        effect: {
          narrative: {
            zh: '你在铁砧前摆好金币，双手拔出沉重趁手的[[乌木大棒]]。',
            en: 'You set coin upon the anvil and wrench free the heavy [[Ebony Club]].',
          },
          addItems: ['ebony_club'],
        },
      },
      {
        id: 'v040_salvage_endgame_parts',
        label: { zh: '清理木箱，搜集残留的高阶锻料', en: 'Salvage forging materials from the crate' },
        hint: { zh: '消耗 8 体力 · 获得废金属、暗影碎片与霜核', en: 'Costs 8 Stamina · Gain Scrap Metal, Shadow Shard & Frost Core' },
        staminaCost: 8,
        effect: {
          narrative: {
            zh: '你从霜冻木箱里翻出[[废金属]]、[[暗影碎片]]与[[霜核]]，足够在营地锻造终局兵器。',
            en: 'You salvage [[Scrap Metal]], [[Shadow Shard]], and [[Frost Core]] for endgame forging.',
          },
          addItems: ['scrap_metal', 'shadow_shard', 'frost_core'],
        },
      },
      {
        id: 'v040_fallen_forge_leave',
        label: { zh: '不动匠师遗物，转身离开', en: 'Leave the smith’s cache untouched' },
        effect: {
          narrative: {
            zh: '你向冰冷的铁砧微微致意，继续向荒野深处迈进。',
            en: 'You nod to the cold anvil and press deeper into the wilds.',
          },
        },
      },
    ],
  },

  // 7. 渡鸦「提前结账」跨周目遗赠兑现事件
  {
    id: 'v040_endgame_raven_early_checkout_claim',
    arc: 'endgame_v040',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 5,
    title: { zh: '漆黑信鸦 · 提前结账遗赠', en: 'Ink-Black Courier Raven · Early Checkout Parcel' },
    description: {
      zh: '一只绑着红蜡封条的渡鸦落在前方枯枝上，脚爪下压着前代旅人在酒馆签下「提前结账」契约后留给后继者的补给包。',
      en: 'A raven bearing a red wax seal perches ahead, gripping the supply parcel left by a fallen predecessor who signed the tavern’s Early Checkout contract.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['forest', 'fog', 'ruins'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'mist_hollow', 'bone_cairn'],
      customPredicate: (state, world) => getClaimableEarlyCheckoutGen(world, state.generation) !== null,
    },
    choices: [
      {
        id: 'v040_claim_early_checkout_parcel',
        label: { zh: '剪开红蜡封条，领取前代「提前结账」遗赠', en: 'Break the wax seal and claim the Early Checkout parcel' },
        hint: { zh: '一次性兑现前代契约 · 获得 16 金币、松木火把与烤肉', en: 'One-time cross-run payout · Gain 16 Gold, Pine Torch & Cooked Meat' },
        effect: {
          narrative: {
            zh: '渡鸦呱鸣一声振翅离去，你在包中点出 16 金币、一支[[松木火把]]与一份[[烤肉]]——这是前人以终局为押换来的开荒余温。',
            en: 'The raven caws and takes flight, leaving 16 Gold, a [[Pine Torch]], and [[Cooked Meat]]—a grim inheritance from a fallen predecessor.',
          },
          ravenAction: 'claim_early_checkout',
          goldDelta: 16,
          addItems: ['pine_torch', 'cooked_meat'],
        },
      },
      {
        id: 'v040_decline_raven_parcel',
        label: { zh: '暂不拆封，留待日后', en: 'Leave the parcel sealed for now' },
        effect: {
          narrative: {
            zh: '你没有碰那枚红蜡封条，渡鸦歪了歪头，衔着包裹没入雾中。',
            en: 'You leave the seal unbroken; the raven tilts its head and vanishes into the mist.',
          },
        },
      },
    ],
  },
];

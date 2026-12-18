import { REPUTATION_DELTA_TIERS } from '../../config.ts';
import type { GameEvent } from '../../types.ts';
import { getWorldRelations, isCaravanWanted, isRavenGrudgeActive } from '../worldRelations.ts';

/**
 * Batch 2: NPC遭遇与特殊交易事件包（12 个）
 * 严格遵循：
 * - 唯一 NPC 绑定 npcId 确保永久死亡后不再出现；
 * - 所有含 openTradeNpcId 的事件均恰好只有 1 个 id 以 leave_ 开头且无副作用的离开选项。
 */
export const V030_NPC_TRADE_EVENTS: GameEvent[] = [
  // 1. 艾琳的避风草图桌
  {
    id: 'v3_npc_erin_draft_table',
    arc: 'wilds_v3',
    v3Category: 'npc_trade',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    npcId: 'erin',
    title: { zh: '艾琳的岩石测绘桌', en: "Erin's Stone Drafting Table" },
    description: {
      zh: '迷途测绘师艾琳正把一张半干的羊皮纸压在平整黑岩上，铜镇纸旁摆着炭笔与冷掉的松针茶。她抬头认出你的脚步，冲你招了招手。',
      en: 'Erin weights a damp parchment sheet down across a flat boulder beside charcoal sticks and cold pine tea. Hearing your step, she waves you over.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'erin',
    poolTags: ['forest', 'fog', 'main'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'mist_hollow', 'elk_glade', 'whisper_rift'],
      customPredicate: (state) => state.companion?.npcId !== 'erin',
    },
    choices: [
      {
        id: 'v3_npc_erin_swap_map',
        label: { zh: '与艾琳比对测绘路线并分喝一杯冷松茶', en: 'Compare trail bearings with Erin over pine tea' },
        hint: { zh: '消耗 4 体力 · +10 理智 · 艾琳关系 +10 · 流民声誉 +3', en: '-4 Stamina · +10 Sanity · Erin +10 · Wanderers +3' },
        staminaCost: 4,
        condition: { forbidKillingAuraRace: 'human' },
        effect: {
          narrative: {
            zh: '你们用炭笔连起几处险要垭口的标高，艾琳顺手递来一杯微苦却清脑的松针茶，嘱咐你暴雪时切莫走错背风坡。',
            en: 'Tracing ridge lines together clears your head, and Erin’s bitter pine tea steadies your nerves.',
          },
          sanityDelta: 10,
          npcRelationDelta: { npcId: 'erin', delta: 10 },
          factionReputationDelta: { faction: 'wanderers', delta: REPUTATION_DELTA_TIERS.small },
        },
      },
      {
        id: 'v3_npc_erin_buy_compass',
        label: { zh: '向她购入备用「裂纹罗盘」与蓝浆果', en: 'Buy her spare [Cracked Compass] and Blue Berry' },
        hint: { zh: '花费 12 金币 · +裂纹罗盘、+蓝浆果', en: 'Costs 12 Gold · +Cracked Compass & Blue Berry' },
        goldCost: 12,
        condition: { forbidKillingAuraRace: 'human' },
        effect: {
          narrative: {
            zh: '艾琳挑出一枚指针虽微裂但依旧精准的旧罗盘，又塞给你几颗提神浆果：“愿它帮你找回北方的路。”',
            en: 'Erin hands over a hairline-cracked yet true compass along with berries. "May it keep you pointed north."',
          },
          addItems: ['cracked_compass', 'blue_berry'],
          npcRelationDelta: { npcId: 'erin', delta: 6 },
        },
      },
      {
        id: 'leave_v3_erin_table',
        label: { zh: '向艾琳点头告别，各自赶路', en: 'Wish Erin safe charting and move on' },
        effect: {
          narrative: {
            zh: '艾琳收好炭笔向你挥挥手，继续在风中标注等高线。',
            en: 'Erin tucks her charcoal behind her ear and nods farewell.',
          },
        },
      },
    ],
  },

  // 2. 林的临时煎药棚
  {
    id: 'v3_npc_lin_triage_tent',
    arc: 'wilds_v3',
    v3Category: 'npc_trade',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    npcId: 'lin',
    title: { zh: '林的雪松煎药棚', en: "Lin's Field Triage Tent" },
    description: {
      zh: '油布搭起的小帐篷里吊着一盏药罐，散发着苦艾与松脂的暖香。医师林正在清点绷带，见你走近，下意识扫了一眼你的脸色与伤口。',
      en: 'A small oiled-canvas tent smells of wormwood and pine salve. Physician Lin pauses while sorting bandages to examine your gait and color.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['fog', 'shelter', 'blizzard'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['mist_hollow', 'hunter_cabin', 'howling_ridge'],
      customPredicate: (state) => state.companion?.npcId !== 'lin',
    },
    choices: [
      {
        id: 'v3_npc_lin_patch_up',
        label: { zh: '请林帮忙包扎伤处并调理外伤（付 10 金币诊金）', en: 'Pay 10 Gold for Lin’s field treatment' },
        hint: { zh: '花费 10 金币 · +10 生命、+6 理智 · 林关系 +8', en: 'Costs 10 Gold · +10 HP, +6 Sanity · Lin +8' },
        goldCost: 10,
        condition: { forbidKillingAuraRace: 'human' },
        effect: {
          narrative: {
            zh: '林动作利落地清理创面、敷上温热草药膏，连紧绷的肩背都随针灸松了下来。',
            en: 'Lin cleans and dresses your wounds with warm herbal salve, easing the ache from your shoulders.',
          },
          hpDelta: 10,
          sanityDelta: 6,
          npcRelationDelta: { npcId: 'lin', delta: 8 },
        },
      },
      {
        id: 'v3_npc_lin_open_trade',
        label: { zh: '向林采购应急药剂与蘑菇', en: 'Browse Lin’s medical supplies' },
        effect: {
          narrative: {
            zh: '林掀开帆布药箱，把今晨刚封口的药瓶排在木板上。',
            en: 'Lin flips open her medical chest and lines up freshly corked phials.',
          },
          openTradeNpcId: 'lin',
        },
      },
      {
        id: 'leave_v3_lin_triage',
        label: { zh: '向医师林道谢后继续启程', en: 'Thank Lin and depart the tent' },
        effect: {
          narrative: {
            zh: '林叮嘱你别在雪地里生吞不明菌类，目送你走入薄雾。',
            en: 'Lin reminds you never to eat strange mushrooms raw as you step back into the mist.',
          },
        },
      },
    ],
  },

  // 3. 凯德的炙肉营火
  {
    id: 'v3_npc_kael_bone_fire',
    arc: 'wilds_v3',
    v3Category: 'npc_trade',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    npcId: 'kael',
    title: { zh: '凯德的炙肉石灶', en: "Kael's Trailside Roast" },
    description: {
      zh: '碎石围起的无烟小火堆旁，断矢猎手凯德正用短矛挑着铁丝烤肉。听见动静，他没有拔刀，只是用下巴指了指火边另一块空石头。',
      en: 'Beside a smokeless stone fire, Kael turns roasting meat on a spit. Hearing your boots, he merely nods toward a warm stone seat.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'shelter', 'blizzard'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'hunter_cabin', 'frost_gorge'],
      customPredicate: (state) => state.companion?.npcId !== 'kael',
    },
    choices: [
      {
        id: 'v3_npc_kael_swap_meat',
        label: { zh: '拿 1 块「生肉」向凯德换取烤好的「熟肉」', en: 'Trade 1 [Raw Meat] for Kael’s [Cooked Meat]' },
        hint: { zh: '消耗生肉×1 · +熟肉、+4 体力 · 凯德关系 +6', en: 'Costs 1 Raw Meat · +Cooked Meat, +4 Stamina · Kael +6' },
        condition: { requiredItemsAny: ['raw_meat'], forbidKillingAuraRace: 'human' },
        effect: {
          narrative: {
            zh: '凯德接过生肉丢进雪里冰镇，把铁丝上滋滋冒油的[[熟肉]]连签子递给了你：“趁热。”',
            en: 'Kael packs your raw cut into snow and hands over sizzling [[Cooked Meat]] straight off the spit.',
          },
          removeItems: ['raw_meat'],
          addItems: ['cooked_meat'],
          staminaDelta: 4,
          npcRelationDelta: { npcId: 'kael', delta: 6 },
        },
      },
      {
        id: 'v3_npc_kael_spar',
        label: { zh: '请教雪地近身格斗发力技巧', en: 'Ask Kael for snow-footing combat pointers' },
        hint: { zh: '消耗 10 体力 · 永久基础战斗力 +1（本局限一次）', en: '-10 Stamina · +1 Base Combat permanently' },
        staminaCost: 10,
        declaredMemoryFlags: ['v3_m_kael_combat_drill'],
        condition: { forbidKillingAuraRace: 'human' },
        effect: {
          narrative: {
            zh: '凯德持钝矛与你拆招半刻，点破你在积雪上出刺太沉的毛病。你收招时觉出臂腕稳了整整一分。',
            en: 'Kael drills you on footing and guard pivots in deep snow, sharpening your close-quarters edge (+1 Base Combat).',
          },
          baseCombatDelta: 1,
          npcRelationDelta: { npcId: 'kael', delta: 8 },
          addMemory: { flag: 'v3_m_kael_combat_drill', label: { zh: '受凯德指点雪战步法', en: 'Drilled Snow Combat with Kael' } },
        },
      },
      {
        id: 'v3_npc_kael_trade',
        label: { zh: '看看凯德随身出售的猎具', en: 'Trade for Kael’s hunting gear' },
        effect: {
          narrative: {
            zh: '凯德把备用的长矛和磨刀石摆到油布上。',
            en: 'Kael spreads spare hunting gear across his oilcloth.',
          },
          openTradeNpcId: 'kael',
        },
      },
      {
        id: 'leave_v3_kael_fire',
        label: { zh: '烤暖手脚后向凯德告辞', en: 'Warm your hands briefly and leave' },
        effect: {
          narrative: {
            zh: '凯德抬手示意慢走，重新低头拨弄炭火。',
            en: 'Kael gives a brief nod and turns back to his embers.',
          },
        },
      },
    ],
  },

  // 4. 马罗的夜灯账本
  {
    id: 'v3_npc_marrow_midnight_ledger',
    arc: 'wilds_v3',
    v3Category: 'npc_trade',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    npcId: 'marrow',
    title: { zh: '马罗的夜灯旧账本', en: "Marrow's Lantern Ledger" },
    description: {
      zh: '提灯行商马罗蹲在风口石壁下翻检一本包着黑羊皮的厚账本，算盘珠子在寒夜里咔哒作响。见到你，他合上账本，眼神里带着生意人的精明与审视。',
      en: 'Peddler Marrow flips through a black-bound ledger beneath an overhang, beads clicking on his pocket abacus. He eyes you with shrewd calculation.',
    },
    renderDescription: (_state, world) => {
      const wanted = isCaravanWanted(world);
      const trust = getWorldRelations(world).caravan.trustCount;
      if (wanted) {
        return {
          zh: '马罗翻开夜灯账本最后一页，上面用红墨水画着一个醒目的【商队通缉】印记。他冷哼一声：“要么把旧账清了，要么翻倍价钱买货——你自己挑。”',
          en: 'Marrow taps a crimson [Caravan Wanted] stamp in his ledger. "Clear the old debt, or pay double like every other outlaw."',
        };
      }
      if (trust > 0) {
        return {
          zh: `马罗微笑着合上记有商队 ${trust} 次守信记录的账本：“老主顾一脉相承啊。货箱已经备好，还是老规矩，童叟无欺。”`,
          en: `Marrow smiles over ${trust} recorded caravan trusts in his ledger. "A reliable lineage deserves fair steel and honest coin."`,
        };
      }
      return {
        zh: '提灯行商马罗蹲在风口石壁下翻检一本包着黑羊皮的厚账本，见到你便敲敲货箱锁扣示意开张。',
        en: 'Peddler Marrow taps his iron-bound chest by lanternlight, ready for business.',
      };
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'marrow',
    poolTags: ['ruins', 'main', 'blizzard'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['bone_cairn', 'old_altar', 'whisper_rift', 'blizzard_pass'],
    },
    choices: [
      {
        id: 'v3_npc_marrow_clear_wanted',
        label: { zh: '支付 28 金币结清旧怨，撤销【商队通缉】', en: 'Pay 28 Gold to clear [Caravan Wanted]' },
        hint: { zh: '花费 28 金币 · 永久消除当前商队通缉状态 · 流民声誉 +6', en: 'Costs 28 Gold · Clears Caravan Wanted · Wanderers +6' },
        goldCost: 28,
        declaredMemoryFlags: ['v3_m_cleared_caravan_wanted'],
        condition: { forbidSlainUniqueNpcIds: ['marrow'], requireCaravanWanted: true, hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '马罗清点完金币，蘸着热蜡把红印彻底涂销：“行了，从这一刻起商队账本两清，日后按正常市价走。”',
            en: 'Marrow counts the gold and blots out the crimson stamp in hot wax. "Debt settled. Normal prices apply from now on."',
          },
          caravanAction: 'clear_wanted',
          factionReputationDelta: { faction: 'wanderers', delta: REPUTATION_DELTA_TIERS.medium },
          addMemory: { flag: 'v3_m_cleared_caravan_wanted', label: { zh: '替商队账本清偿通缉旧账', en: 'Settled Caravan Wanted Debt with Marrow' } },
        },
      },
      {
        id: 'v3_npc_marrow_open_shop',
        label: { zh: '翻看马罗的货箱（买卖补给）', en: 'Trade with Marrow' },
        effect: {
          narrative: {
            zh: '马罗拨亮提灯，掀开了沉重的货箱盖板。',
            en: 'Marrow raises his lantern and lifts the chest lid.',
          },
          openTradeNpcId: 'marrow',
        },
      },
      {
        id: 'leave_v3_marrow_ledger',
        label: { zh: '合拢衣领，向马罗告别', en: 'Leave Marrow to his ledger' },
        effect: {
          narrative: {
            zh: '马罗吹熄半盏副灯，提箱朝另一条雪径晃悠而去。',
            en: 'Marrow hoods his lantern and trudges off down the ridge.',
          },
        },
      },
    ],
  },

  // 5. 尼克斯的暗镜讨价
  {
    id: 'v3_npc_nyx_mirror_bargain',
    arc: 'wilds_v3',
    v3Category: 'npc_trade',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    npcId: 'nyx',
    title: { zh: '尼克斯的碎镜讨价', en: "Nyx's Obsidian Mirror Bargain" },
    description: {
      zh: '暗裔低语者尼克斯浮坐在倒塌的黑曜石拱门上，掌心托着一面照不出人影的碎黑镜。镜面里泛着细碎紫光，正低声催促你以清醒换取深渊秘术。',
      en: 'Nyx perches atop a fallen obsidian arch holding a black mirror that reflects no face. Violet static whispers of power traded for lucidity.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['darkkin', 'ruins'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['old_altar', 'dark_cloister'],
      customPredicate: (state) => state.sanity <= 55 || state.flowerLanguage.permanent.includes('shadow_meld'),
    },
    choices: [
      {
        id: 'v3_npc_nyx_swap_sanity',
        label: { zh: '直视黑镜以 10 理智换取充沛法力与灵泉', en: 'Gaze into the dark mirror (-10 Sanity for +16 Mana & Mana Elixir)' },
        hint: { zh: '理智 -10 · +16 法力 · +灵泉药剂 · 暗裔声誉 +6', en: '-10 Sanity · +16 Mana · +Mana Elixir · Darkkin +6' },
        condition: { forbidKillingAuraRace: 'darkkin' },
        effect: {
          narrative: {
            zh: '镜中黑雾吻过你的眉心，一段杂念被撕碎吞噬，冰冷魔力与一瓶[[灵泉药剂]]随之落在掌心。',
            en: 'Dark mist kisses your brow, devouring a shred of sanity while pouring cold mana and a [[Mana Elixir]] into your hands.',
          },
          sanityDelta: -10,
          manaDelta: 16,
          addItems: ['mana_elixir'],
          factionReputationDelta: { faction: 'darkkin_court', delta: REPUTATION_DELTA_TIERS.medium },
        },
      },
      {
        id: 'v3_npc_nyx_trade',
        label: { zh: '与尼克斯交换暗裔秘卷与奇花', en: 'Browse Nyx’s forbidden wares' },
        effect: {
          narrative: {
            zh: '尼克斯摊开漆黑长袖，露出几件泛着寒光的秘宝。',
            en: 'Nyx spreads dark sleeves lined with forbidden goods.',
          },
          openTradeNpcId: 'nyx',
        },
      },
      {
        id: 'leave_v3_nyx_mirror',
        label: { zh: '移开目光，退离黑曜石拱门', en: 'Avert your eyes and leave the arch' },
        effect: {
          narrative: {
            zh: '尼克斯轻轻合拢碎镜，身形随黑雾融进柱影之中。',
            en: 'Nyx folds the black mirror away, melting back into the shadows.',
          },
        },
      },
    ],
  },

  // 6. 霜裔冰桥税吏
  {
    id: 'v3_npc_frost_toll_bridge',
    arc: 'wilds_v3',
    v3Category: 'npc_trade',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    npcId: 'frost_scout',
    title: { zh: '风口冰桥的霜裔守卫', en: 'Frostborn Ice-Bridge Watcher' },
    description: {
      zh: '冰脊裂谷的天然冰拱桥口站着一名披挂厚甲的霜裔战士，战斧顿在雪面。他指了指桥头堆砌的石垒，示意过往旅人交出过桥礼或亮出信物。',
      en: 'An armored Frostborn bars a natural ice-arch span, gesturing with a heavy axe toward the toll cairn.',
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
        id: 'v3_npc_frost_honor_pass',
        label: { zh: '出示霜裔敬重信物，以战友礼节免税通行', en: 'Claim honored passage by Frostborn standing' },
        hint: { zh: '需霜裔声誉 >= 10 · 不耗金币 · +磨刀石 · 霜裔声誉 +3', en: 'Frostborn Rep >= 10 · Free passage & +Whetstone' },
        condition: {
          minFactionReputation: { faction: 'frost_kin', value: 10 },
          forbidKillingAuraRace: 'frostborn',
        },
        effect: {
          narrative: {
            zh: '守卫看清你行止间的敬意与霜裔之谊，收回长斧捶胸致意，还赠你一块随身[[磨刀石]]：“愿刃口在风雪里不钝。”',
            en: 'Recognizing a trusted friend of the clan, the guard salutes and gifts a [[Whetstone]] for the storm ahead.',
          },
          addItems: ['whetstone'],
          factionReputationDelta: { faction: 'frost_kin', delta: REPUTATION_DELTA_TIERS.small },
        },
      },
      {
        id: 'v3_npc_frost_pay_toll',
        label: { zh: '按规矩在石垒放下 8 金币买路钱', en: 'Pay the 8 Gold bridge toll' },
        hint: { zh: '花费 8 金币 · 霜裔声誉 +3 · 平安过桥', en: 'Costs 8 Gold · Frostborn +3' },
        goldCost: 8,
        condition: { forbidKillingAuraRace: 'frostborn' },
        effect: {
          narrative: {
            zh: '霜裔战士点了点金币，侧身让开狭窄的冰桥通道。',
            en: 'The warrior pockets the coin and steps aside to let you cross.',
          },
          factionReputationDelta: { faction: 'frost_kin', delta: REPUTATION_DELTA_TIERS.small },
        },
      },
      {
        id: 'v3_npc_frost_trade',
        label: { zh: '询问他是否愿交换霜铁物资', en: 'Ask to trade supplies with the Frostborn' },
        effect: {
          narrative: {
            zh: '战士打量你片刻，解下腰侧补给袋准备议价。',
            en: 'The scout sizes you up and unbuckles his trade pack.',
          },
          openTradeNpcId: 'frost_scout',
        },
      },
      {
        id: 'leave_v3_frost_toll',
        label: { zh: '不过冰桥，沿着下坡雪道绕走', en: 'Skip the bridge and take the lower trail' },
        effect: {
          narrative: {
            zh: '你沿着风口下方缓坡折走，省下争端与买路钱。',
            en: 'You detour down the lower slope, avoiding both toll and trouble.',
          },
        },
      },
    ],
  },

  // 7. 菌林采者的以物易物
  {
    id: 'v3_npc_fungoid_spore_barter',
    arc: 'wilds_v3',
    v3Category: 'npc_trade',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    npcId: 'fungoid_forager',
    title: { zh: '菌林采者的静默集市', en: "Fungoid Gatherer's Quiet Barter" },
    description: {
      zh: '湿润的苔石上铺着一块灰绿麻布，几名戴着发光小伞冠的菌林采者围在旁侧，其中一位正轻敲铜铃，示意愿意拿新鲜菌草换些山林甜果。',
      en: 'Moss-cloaked fungoids spread damp linen over a flat boulder, chiming a tiny brass bell to barter cultivated fungi for sweet surface fruit.',
    },
    category: 'conditional',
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
        id: 'v3_npc_fungoid_barter_berries',
        label: { zh: '用 2 份蓝/红浆果交换 1 份「叶绿精华」', en: 'Trade 2 Red/Blue Berries for [Chlorophyll Essence]' },
        hint: { zh: '消耗 2 份红或蓝浆果 · +叶绿精华 · 幽谷菌落声誉 +6', en: 'Costs 2 Red/Blue Berries · +Chlorophyll Essence · Mycelium +6' },
        condition: {
          forbidKillingAuraRace: 'fungoid',
          requiredItemGroup: {
            itemIds: ['red_berry', 'blue_berry'],
            totalQuantity: 2,
            label: { zh: '红或蓝浆果', en: 'Red or Blue Berries' },
          },
        },
        effect: {
          narrative: {
            zh: '采者欢喜地收起浆果，双手捧出一支翠光盈盈的[[叶绿精华]]，菌伞随之微微亮起。',
            en: 'Delighted, the gatherer trades over a glowing phial of [[Chlorophyll Essence]].',
          },
          removeItemGroup: { itemIds: ['red_berry', 'blue_berry'], totalQuantity: 2 },
          addItems: ['chlorophyll_essence'],
          factionReputationDelta: { faction: 'mycelium', delta: REPUTATION_DELTA_TIERS.medium },
        },
      },
      {
        id: 'v3_npc_fungoid_open_trade',
        label: { zh: '看看菌林采者的其余货物', en: 'Browse the Fungoid’s wares' },
        effect: {
          narrative: {
            zh: '采者把蘑菇与草药整整齐齐摆上了苔布。',
            en: 'The gatherer neatly arranges mushrooms and tonics on the moss cloth.',
          },
          openTradeNpcId: 'fungoid_forager',
        },
      },
      {
        id: 'leave_v3_fungoid_barter',
        label: { zh: '微笑点头，穿过发光菌丛离去', en: 'Nod politely and pass through the spores' },
        effect: {
          narrative: {
            zh: '菌伞在雾中轻轻摇曳送别，你迈步走出湿地。',
            en: 'Glowing caps sway in gentle farewell as you leave the marsh.',
          },
        },
      },
    ],
  },

  // 8. 暗裔流民的无声黑市
  {
    id: 'v3_npc_darkkin_whisper_auction',
    arc: 'wilds_v3',
    v3Category: 'npc_trade',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    npcId: 'darkkin_drifter',
    title: { zh: '暗裔流民的无声盲箱摊', en: "Darkkin Drifter's Silent Blind-Box" },
    description: {
      zh: '石龛阴影里蹲着个披黑纱的暗裔，面前放着三只一模一样的黑铁匣子。它一言不发，只伸出枯瘦手指比了个“十五”的数字。',
      en: 'A veiled Darkkin squats inside a stone niche before three identical iron boxes, silently raising fifteen fingers.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['darkkin', 'ruins'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['bone_cairn', 'old_altar', 'dark_cloister'],
    },
    choices: [
      {
        id: 'v3_npc_darkkin_blind_box',
        label: { zh: '支付 15 金币随机开启一只黑铁匣子', en: 'Pay 15 Gold to open one blind iron box' },
        hint: { zh: '花费 15 金币 · 随机获秘银锻石/祭坛遗物/灵泉药剂或紫罗兰', en: 'Costs 15 Gold · Random Forge Stone / Altar Relic / Mana Elixir / Violet' },
        goldCost: 15,
        condition: { forbidKillingAuraRace: 'darkkin' },
        effect: {
          narrative: {
            zh: '黑铁锁扣弹开，你在绒布衬垫里摸出了一件来历不明却颇具分量的暗裔旧物。',
            en: 'The latch clicks open, revealing an uncanny relic nestled in dark velvet.',
          },
          rewardPool: {
            rolls: 1,
            entries: [
              { weight: 28, itemId: 'enhance_stone' },
              { weight: 27, itemId: 'altar_relic' },
              { weight: 25, itemId: 'mana_elixir', goldDelta: 6 },
              { weight: 20, itemId: 'violet' },
            ],
          },
          factionReputationDelta: { faction: 'darkkin_court', delta: REPUTATION_DELTA_TIERS.small },
        },
      },
      {
        id: 'v3_npc_darkkin_open_trade',
        label: { zh: '改看明码标价的常规货物', en: 'Trade priced goods instead' },
        effect: {
          narrative: {
            zh: '暗裔合上铁匣，另外掀开了随身的黑布包裹。',
            en: 'The drifter pushes the boxes aside and unwraps priced wares.',
          },
          openTradeNpcId: 'darkkin_drifter',
        },
      },
      {
        id: 'leave_v3_darkkin_auction',
        label: { zh: '不对暗箱下注，转身离开石龛', en: 'Pass on the blind boxes and walk away' },
        effect: {
          narrative: {
            zh: '黑纱缓缓垂落遮住那三只黑铁匣，石龛恢复一片沉寂。',
            en: 'Dark linen drops back over the boxes as silence reclaims the niche.',
          },
        },
      },
    ],
  },

  // 9. 迷路的北境邮差
  {
    id: 'v3_npc_lost_courier',
    arc: 'wilds_v3',
    v3Category: 'npc_trade',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '冻得直搓手的迷路邮差', en: 'Lost Northern Courier' },
    description: {
      zh: '背着褪色邮包的年轻旅人缩在岩壁下翻看揉皱的路单，嘴唇发白却还死死护着防水牛皮邮袋：“见鬼，这片雪林的界碑昨晚好像自己换过位置……”',
      en: 'A shivering courier hugs a waterproof mail pouch while glaring at a crumpled route sheet. "I swear these mileposts moved overnight..."',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'fog', 'shelter'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'mist_hollow', 'hunter_cabin'],
    },
    choices: [
      {
        id: 'v3_npc_courier_aid',
        label: { zh: '分他 1 份基础浆果并帮他指出下山方向', en: 'Share 1 berry and point out the southern trail' },
        hint: { zh: '消耗任意浆果 1 份 · 流民声誉 +6 · +6 理智 · 3 行动后收到邮差回礼', en: 'Costs 1 Berry · Wanderers +6 · +6 Sanity · Delayed parcel in 3 actions' },
        declaredMemoryFlags: ['v3_m_helped_courier'],
        condition: {
          requiredItemGroup: {
            itemIds: ['red_berry', 'yellow_berry', 'blue_berry'],
            totalQuantity: 1,
            label: { zh: '红/黄/蓝浆果', en: 'Red/Yellow/Blue Berry' },
          },
        },
        effect: {
          narrative: {
            zh: '邮差狼吞虎咽咽下浆果，朝你重重敬了个不成样子的礼：“前头驿站留着我备用的急救包和烤肉，我托同路人顺手放到你沿途必经的雪桩下！”',
            en: 'The courier wolfs down the berry and gives a clumsy salute. "I’ll leave my spare rations at a waypost ahead for you!"',
          },
          removeItemGroup: { itemIds: ['red_berry', 'yellow_berry', 'blue_berry'], totalQuantity: 1 },
          factionReputationDelta: { faction: 'wanderers', delta: REPUTATION_DELTA_TIERS.medium },
          sanityDelta: 6,
          scheduleDelayedEvent: {
            eventId: 'v3_npc_delayed_courier_parcel',
            delayActions: 3,
            sourceNote: { zh: '受助北境邮差承诺的回礼包裹', en: 'Thank-you parcel promised by the lost courier' },
          },
          addMemory: { flag: 'v3_m_helped_courier', label: { zh: '指点并接济了迷路邮差', en: 'Guided and Fed the Lost Courier' } },
        },
      },
      {
        id: 'v3_npc_courier_guide_only',
        label: { zh: '只替他辨明方位，不耗口粮', en: 'Point out the trail without sparing food' },
        hint: { zh: '消耗 3 体力 · +5 金币小费 · 流民声誉 +3', en: '-3 Stamina · +5 Gold tip · Wanderers +3' },
        staminaCost: 3,
        effect: {
          narrative: {
            zh: '邮差记下你指出的松坡山口，硬塞给你五枚邮资铜币作为谢礼后快步奔下山去。',
            en: 'Grateful for the bearings, the courier presses 5 Gold into your palm and hurries off.',
          },
          goldDelta: 5,
          factionReputationDelta: { faction: 'wanderers', delta: REPUTATION_DELTA_TIERS.small },
        },
      },
      {
        id: 'v3_npc_courier_leave',
        label: { zh: '自己也泥菩萨过江，匆匆别过', en: 'Wish him luck and keep moving' },
        effect: {
          narrative: {
            zh: '邮差叹了口气，继续缩在石缝里对照旧地图发愁。',
            en: 'The courier sighs back down at his crumpled chart as you depart.',
          },
        },
      },
    ],
  },

  // 10. 盲眼修刃匠
  {
    id: 'v3_npc_blind_tinker',
    arc: 'wilds_v3',
    v3Category: 'npc_trade',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '听音淬铁的盲眼修刃匠', en: 'Blind Blade-Smith by Ear' },
    description: {
      zh: '废墟石棚下支着一座便携炭炉，双目缠着灰麻布的老铁匠正全神贯注倾听钢刃在砥石上摩擦的声响。“铁不会骗人——倒是眼睛常会骗人。”',
      en: 'Beneath a ruined arch, a blindfolded smith listens intently to steel kissing stone. "Iron never lies; only eyes do."',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['shelter', 'ruins', 'blade'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['hunter_cabin', 'bone_cairn', 'old_altar'],
    },
    choices: [
      {
        id: 'v3_npc_tinker_forge_enhance',
        label: { zh: '拿出 2 份「废铁零件」与 10 金币请他熔炼秘银锻石', en: 'Forge 2 [Scrap Metal] + 10 Gold into a [Runed Forge Stone]' },
        hint: { zh: '消耗废铁零件×2、10 金币 · +秘银锻石', en: 'Costs 2 Scrap Metal & 10 Gold · +Runed Forge Stone' },
        goldCost: 10,
        condition: { requiredItemsAll: [{ itemId: 'scrap_metal', quantity: 2 }] },
        effect: {
          narrative: {
            zh: '老铁匠手指一掂废铁成色，连敲数锤将其融进秘银铁模，一枚散发微光的[[秘银锻石]]落入冷水桶中！',
            en: 'Weighing the scrap by touch alone, the smith hammers out a glowing [[Runed Forge Stone]]!',
          },
          removeItemsExact: [{ itemId: 'scrap_metal', quantity: 2 }],
          addItems: ['enhance_stone'],
        },
      },
      {
        id: 'v3_npc_tinker_buy_whetstone',
        label: { zh: '花 9 金币买一块打磨趁手的磨刀石', en: 'Buy a balanced Whetstone for 9 Gold' },
        hint: { zh: '花费 9 金币 · +磨刀石', en: 'Costs 9 Gold · +Whetstone' },
        goldCost: 9,
        effect: {
          narrative: {
            zh: '铁匠顺手挑出最细密的一块灰石丢给你：“拿稳咯。”',
            en: 'He tosses over his finest grit block without missing a beat.',
          },
          addItems: ['whetstone'],
        },
      },
      {
        id: 'v3_npc_tinker_listen',
        label: { zh: '坐在炭炉边听他讲旧铁器时代的故事', en: 'Sit by the coals and hear old forge tales' },
        hint: { zh: '不耗费 · +6 理智 · +4 体力', en: 'Free · +6 Sanity, +4 Stamina' },
        effect: {
          narrative: {
            zh: '炉火温暖驱散寒意，老人的慢语声让人暂时忘了雪原外的嘶吼。',
            en: 'Coal warmth and unhurried tales push back the howling frost outside.',
          },
          sanityDelta: 6,
          staminaDelta: 4,
        },
      },
    ],
  },

  // 11. 游荡菌株的荒诞谜语
  {
    id: 'v3_npc_mushroom_riddle',
    arc: 'wilds_v3',
    v3Category: 'npc_trade',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    npcId: 'talking_mushroom',
    title: { zh: '阻路问谜的滑稽蘑菇', en: 'Riddle-Posing Talking Mushroom' },
    description: {
      zh: '你熟悉的那个湿漉漉伞菌不知怎么戴了半个破铁锅当帽子，挡在苔木桥头扯着嗓子喊：“过路费！要么猜对‘什么东西越洗越脏’，要么留下一点甜味儿！”',
      en: 'That familiar damp mushroom now wears half a dented saucepan like a helmet, squeaking across the path: "Toll! Answer what gets dirtier the more it washes, or pay in sweets!"',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['mushroom', 'fog'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['mist_hollow', 'fungal_bog', 'whisper_rift'],
    },
    choices: [
      {
        id: 'v3_npc_mushroom_answer',
        label: { zh: '笑着答道：“当然是水啦——你帽子也该擦擦了。”', en: 'Laugh and answer: "Water—and your pot-hat needs a rinse too."' },
        hint: { zh: '+5 理智 · +奶白蘑菇 · 幽谷菌落声誉 +3', en: '+5 Sanity · +Milkcap Mushroom · Mycelium +3' },
        effect: {
          narrative: {
            zh: '巨菇气鼓鼓地拍了下铁锅帽：“无趣！人类猜谜从来都不肯故意答错逗我开心！”话虽如此，它还是滚给你一朵小[[奶白蘑菇]]当过路糖。',
            en: 'The mushroom thumps its saucepan helmet in mock outrage, then rolls a fresh [[Milkcap Mushroom]] to your boots anyway.',
          },
          sanityDelta: 5,
          addItems: ['milk_mushroom'],
          factionReputationDelta: { faction: 'mycelium', delta: REPUTATION_DELTA_TIERS.small },
        },
      },
      {
        id: 'v3_npc_mushroom_berry_toll',
        label: { zh: '随手塞给它 1 枚黄浆果或蓝浆果哄它开心', en: 'Toss it 1 Yellow or Blue Berry as sweet toll' },
        hint: { zh: '消耗黄/蓝浆果×1 · +松茸 · 幽谷菌落声誉 +6', en: 'Costs 1 Yellow/Blue Berry · +Matsutake · Mycelium +6' },
        condition: {
          requiredItemGroup: {
            itemIds: ['yellow_berry', 'blue_berry'],
            totalQuantity: 1,
            label: { zh: '黄或蓝浆果', en: 'Yellow or Blue Berry' },
          },
        },
        effect: {
          narrative: {
            zh: '铁锅帽开心地叮当乱晃！蘑菇把甜果吞进菌褶，作为回礼吐出一朵珍贵[[松茸]]给你。',
            en: 'Its saucepan hat clangs cheerfully! After gobbling the berry, it coughs up a prized [[Matsutake]] in return.',
          },
          removeItemGroup: { itemIds: ['yellow_berry', 'blue_berry'], totalQuantity: 1 },
          addItems: ['matsutake'],
          factionReputationDelta: { faction: 'mycelium', delta: REPUTATION_DELTA_TIERS.medium },
        },
      },
      {
        id: 'v3_npc_mushroom_ignore',
        label: { zh: '绕过这位滑稽的收税员继续走', en: 'Step neatly around the tiny toll-collector' },
        effect: {
          narrative: {
            zh: '身后传来锅盖撞地的哐当声与不甘心的碎碎念，倒让寒路显得滑稽又轻松了些。',
            en: 'A distant clang of tin follows you down the trail, weirdly lightening the gloom.',
          },
        },
      },
    ],
  },

  // 12. 【延迟事件】邮差留下的回礼包裹
  {
    id: 'v3_npc_delayed_courier_parcel',
    arc: 'wilds_v3',
    v3Category: 'npc_trade',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '雪桩下的邮差回礼包裹', en: 'The Courier’s Thank-You Parcel' },
    description: {
      zh: '路标木桩底下压着一只用防水蜡纸仔细捆扎的小布包，封口插着一片邮局常用的绿色松枝条，纸签上歪歪扭扭写着：“致指路恩人——愿你平安走出这片白地方。”',
      en: 'Tucked beneath a milepost sits a neat wax-paper bundle marked with a green pine sprig: "To the kind guide—hope this helps you walk clear of the white."',
    },
    category: 'delayed',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['delayed_only'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    choices: [
      {
        id: 'v3_npc_parcel_open',
        label: { zh: '拆开蜡纸包裹收下补给', en: 'Unwrap the wax-paper parcel' },
        hint: { zh: '+熟肉、+战地绷带、+8 理智', en: '+Cooked Meat, +Field Bandage, +8 Sanity' },
        effect: {
          narrative: {
            zh: '包裹里躺着一块香喷喷的[[熟肉]]与一卷干净[[战地绷带]]。荒野依然严酷，但这份善意实实在在暖了掌心。',
            en: 'Inside lie [[Cooked Meat]] and a clean [[Field Bandage]]—proof that kindness still travels these trails.',
          },
          addItems: ['cooked_meat', 'field_bandage'],
          sanityDelta: 8,
        },
      },
      {
        id: 'v3_npc_parcel_leave_coin',
        label: { zh: '收下食物并在木桩缝里压一枚金币给下位旅人', en: 'Take the parcel and leave 1 Gold in the post for the next wanderer' },
        hint: { zh: '消耗 1 金币 · +熟肉、+战地绷带、+12 理智 · 流民声誉 +3', en: 'Costs 1 Gold · +Cooked Meat & Bandage, +12 Sanity · Wanderers +3' },
        goldCost: 1,
        effect: {
          narrative: {
            zh: '你接过善意，又将这份微小的温暖继续传递下去。',
            en: 'You accept the gift and pass a small spark of warmth onward.',
          },
          addItems: ['cooked_meat', 'field_bandage'],
          sanityDelta: 12,
          factionReputationDelta: { faction: 'wanderers', delta: REPUTATION_DELTA_TIERS.small },
        },
      },
    ],
  },
];

export { isRavenGrudgeActive };

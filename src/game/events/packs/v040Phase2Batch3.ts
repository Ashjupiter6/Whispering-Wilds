import type { GameEvent } from '../../types.ts';

/**
 * V0.4.0 Phase 2 Batch 3 探索及经济法术自然学习入口事件包（4 个）
 * - 荒野祝福（圣林 elk_glade）
 * - 丰饶（果园同域 elk_glade / old_altar）
 * - 炼金术（炼金支线 hunter_cabin / fungal_bog / mist_hollow）
 * - 魅力（行商支线 pine_trail / bone_cairn / hunter_cabin）
 *
 * 严格约束：
 * - 不触碰 camp_edge 与 wilds_core；不解除任何既有 27 项隔离；
 * - 所有法卷购价严格高于其售卖价，杜绝刷金套利；均提供零成本离开选项。
 */
export const V040_PHASE2_BATCH3_EVENTS: GameEvent[] = [
  // 1. 荒野祝福学习（圣林）
  {
    id: 'p2_b3_spell_wilds_blessing',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '圣林古松下的林行祷碑', en: 'Sacred Grove Trail-Blessing Stone' },
    description: {
      zh: '巨鹿圣林深处一株千年古松根部立着半截青苔石碑，碑面刻满旧林守留下的省力赶路祷文——轻诵之后，接下来三次雪地跋涉仿佛有风托步。',
      en: 'Beneath an ancient pine in Great Elk Glade stands a mossy ranger stone bearing a chant that lightens the next three marches across the drifts.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'flower'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['elk_glade'],
    },
    choices: [
      {
        id: 'p2_b3_learn_wilds_blessing_direct',
        label: { zh: '静心临摹古松祷文，当场习得【荒野祝福】', en: 'Meditate on the pine chant to learn [Wilds Blessing]' },
        hint: { zh: '消耗 14 金币（供奉）、体力 8 · 习得「荒野祝福」（12 法力 / -3 理智 / 下 3 次有效移动 -4 体力）', en: 'Costs 14 Gold & 8 Stamina · Learn [Wilds Blessing] (12 MP, -3 Sanity, next 3 moves -4 Stamina)' },
        goldCost: 14,
        staminaCost: 8,
        effect: {
          narrative: {
            zh: '松风拂过肩头，你记下了轻身借风的呼吸法门——习得探索法术【荒野祝福】！',
            en: 'Pine winds rustle around your cloak as you master the exploration spell [Wilds Blessing]!',
          },
          unlockSpell: 'wilds_blessing',
        },
      },
      {
        id: 'p2_b3_copy_tome_wilds_blessing',
        label: { zh: '以 18 金币祭资拓印【荒野祝福法卷】', en: 'Leave 18 Gold and take a [Wilds Blessing Tome] rubbing' },
        hint: { zh: '消耗 18 金币 · 获得荒野祝福法卷', en: 'Costs 18 Gold · Gain Wilds Blessing Tome' },
        goldCost: 18,
        effect: {
          narrative: {
            zh: '你在苔碑前摆好硬通货，将整段林行祷文妥帖拓成[[荒野祝福法卷]]。',
            en: 'Leaving coin by the mossy base, you carefully rub the chant onto a [[Wilds Blessing Tome]].',
          },
          addItems: ['tome_wilds_blessing'],
        },
      },
      {
        id: 'p2_b3_wilds_blessing_leave',
        label: { zh: '向古松微一颔首，转身离开', en: 'Bow to the ancient pine and move on' },
        effect: {
          narrative: {
            zh: '你没有打扰圣林的静谧，顺着雪径继续前行。',
            en: 'You leave the quiet grove undisturbed and return to the trail.',
          },
        },
      },
    ],
  },

  // 2. 丰饶学习（果园同域）
  {
    id: 'p2_b3_spell_abundance',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '旧果园石墙的丰饶花押', en: 'Old Orchard Abundance Engraving' },
    description: {
      zh: '半塌果园墙角残存着一幅绘满浆果藤蔓的石刻花押，几行小字记载着以魔力催生林间野果的「丰饶」诀窍，能在下次探查节点时额外觅得普通浆果。',
      en: 'A weathered berry-vine sigil on a crumbling orchard wall details the Abundance incantation—coaxing an extra common berry on your next node investigation.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['forest', 'flower', 'ruins'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['elk_glade', 'old_altar'],
    },
    choices: [
      {
        id: 'p2_b3_learn_abundance_direct',
        label: { zh: '细辨果园石刻花押，当场习得【丰饶】', en: 'Study the orchard sigil to learn [Abundance]' },
        hint: { zh: '消耗 12 金币、体力 6 · 习得「丰饶」（10 法力 / -2 理智 / 下次有效调查额外 +1 普通浆果）', en: 'Costs 12 Gold & 6 Stamina · Learn [Abundance] (10 MP, -2 Sanity, next valid investigation +1 berry)' },
        goldCost: 12,
        staminaCost: 6,
        effect: {
          narrative: {
            zh: '顺着藤蔓纹路默念咒词，墙缝竟悄然冒出嫩芽——你已习得探索法术【丰饶】！',
            en: 'Fresh shoots stir in the mortar as you speak the chant—[Abundance] learned!',
          },
          unlockSpell: 'abundance',
        },
      },
      {
        id: 'p2_b3_copy_tome_abundance',
        label: { zh: '以 16 金币备料抄录【丰饶法卷】', en: 'Spend 16 Gold to transcribe [Abundance Tome]' },
        hint: { zh: '消耗 16 金币 · 获得丰饶法卷', en: 'Costs 16 Gold · Gain Abundance Tome' },
        goldCost: 16,
        effect: {
          narrative: {
            zh: '你用炭粉和羊皮纸将整枚花押临摹成[[丰饶法卷]]，妥善收进干爽口袋。',
            en: 'You copy the sigil cleanly onto parchment as an [[Abundance Tome]].',
          },
          addItems: ['tome_abundance'],
        },
      },
      {
        id: 'p2_b3_abundance_leave',
        label: { zh: '离开残墙继续赶路', en: 'Leave the ruined orchard wall' },
        effect: {
          narrative: {
            zh: '你收住脚步，穿过零落浆果枝离开这处旧果园。',
            en: 'You step past the frosted vines and head back onto the path.',
          },
        },
      },
    ],
  },

  // 3. 炼金术学习（炼金支线）
  {
    id: 'p2_b3_spell_alchemy',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '游方炼金师的省力调药炉', en: 'Wandering Alchemist’s Field Alembic' },
    description: {
      zh: '背风岩洼下坐着一名袖口满是药渍的老炼金师，正以指尖微弱魔力隔空摇匀玻璃瓶里的松脂液。他抬头笑道：「在野外手熬药剂太费力气了，学会这招『炼金术』就能替你省下一整次炼金体力。」',
      en: 'A stain-sleeved alchemist swirls pine resin inside a flask using a faint arcane pulse. "Field brewing wears a traveler down—learn Alchemy to waive the stamina cost of your next brew."',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['shelter', 'mushroom', 'fog'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['hunter_cabin', 'fungal_bog', 'mist_hollow'],
    },
    choices: [
      {
        id: 'p2_b3_learn_alchemy_direct',
        label: { zh: '以「松脂×1 + 10 金币」拜师习得【炼金术】', en: 'Offer 1 Pine Resin + 10 Gold to learn [Alchemy]' },
        hint: { zh: '消耗松脂×1、10 金币 · 习得「炼金术」（8 法力 / -2 理智 / 下次野外成功炼金免体力）', en: 'Costs 1 Pine Resin & 10 Gold · Learn [Alchemy] (8 MP, -2 Sanity, next field brew 0 Stamina)' },
        goldCost: 10,
        condition: {
          requiredItemsAll: [{ itemId: 'pine_resin', quantity: 1 }],
        },
        effect: {
          narrative: {
            zh: '老炼金师演示了以魔力替代手摇研磨的窍门，你很快掌握了省力法术【炼金术】！',
            en: 'Demonstrating how a pulse of mana replaces tedious grinding, the alchemist teaches you [Alchemy]!',
          },
          removeItemsExact: [{ itemId: 'pine_resin', quantity: 1 }],
          unlockSpell: 'alchemy',
        },
      },
      {
        id: 'p2_b3_buy_tome_alchemy',
        label: { zh: '以 16 金币买下【炼金术法卷】', en: 'Purchase [Alchemy Tome] for 16 Gold' },
        hint: { zh: '消耗 16 金币 · 获得炼金术法卷', en: 'Costs 16 Gold · Gain Alchemy Tome' },
        goldCost: 16,
        effect: {
          narrative: {
            zh: '炼金师掂了掂金币，将一本写满注解的[[炼金术法卷]]递给你。',
            en: 'Weighing the coins, the alchemist hands over an annotated [[Alchemy Tome]].',
          },
          addItems: ['tome_alchemy'],
        },
      },
      {
        id: 'p2_b3_alchemy_leave',
        label: { zh: '谢过指点，继续上路', en: 'Thank the alchemist and continue on' },
        effect: {
          narrative: {
            zh: '药瓶轻轻叮当，你挥别老炼金师走入林雾。',
            en: 'Glass flasks clink softly as you leave the alchemist’s nook.',
          },
        },
      },
    ],
  },

  // 4. 魅力学习（行商支线）
  {
    id: 'p2_b3_spell_charm',
    arc: 'phase2_proto',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '老行商的雪原议价秘谈', en: 'Veteran Peddler’s Bargaining Craft' },
    description: {
      zh: '篝火旁一名走南闯北的老行商轻叩铜算盘笑道：「在荒野做买卖，懂点摄人心神的『魅力』言辞，能让下次非敌对交易的首件货便宜一成——当然，犯了商队通缉可没人吃这套。」',
      en: 'Tapping a brass abacus beside the fire, an old peddler grins: "A touch of Charm shaves 10% off your first item in a non-hostile trade—though Wanted marks still double prices."',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'marrow',
    poolTags: ['forest', 'ruins', 'shelter'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'bone_cairn', 'hunter_cabin'],
    },
    choices: [
      {
        id: 'p2_b3_learn_charm_direct',
        label: { zh: '付酬 14 金币请教话术，当场习得【魅力】', en: 'Pay 14 Gold to learn [Charm] directly' },
        hint: { zh: '消耗 14 金币、体力 6 · 习得「魅力」（10 法力 / -3 理智 / 下次非敌对交易首件九折，择优不叠加）', en: 'Costs 14 Gold & 6 Stamina · Learn [Charm] (10 MP, -3 Sanity, 10% off first non-hostile item)' },
        goldCost: 14,
        staminaCost: 6,
        effect: {
          narrative: {
            zh: '老行商传授了察言观色与魔力共鸣的诀窍，你正式习得经济法术【魅力】！',
            en: 'Blending sharp timing with a whisper of persuasion, you master [Charm]!',
          },
          unlockSpell: 'charm',
        },
      },
      {
        id: 'p2_b3_buy_tome_charm',
        label: { zh: '以 18 金币购下【魅力法卷】', en: 'Buy [Charm Tome] for 18 Gold' },
        hint: { zh: '消耗 18 金币 · 获得魅力法卷', en: 'Costs 18 Gold · Gain Charm Tome' },
        goldCost: 18,
        effect: {
          narrative: {
            zh: '老行商哈哈一笑，把压箱底的[[魅力法卷]]递到你手中。',
            en: 'Laughing warmly, the peddler hands over a tucked-away [[Charm Tome]].',
          },
          addItems: ['tome_charm'],
        },
      },
      {
        id: 'p2_b3_charm_leave',
        label: { zh: '婉拒课程，起身告辞', en: 'Decline the lesson and depart' },
        effect: {
          narrative: {
            zh: '你谢过老行商的忠告，背起行囊迈入雪道。',
            en: 'Thanking the peddler for the advice, you set back out onto the trail.',
          },
        },
      },
    ],
  },
];

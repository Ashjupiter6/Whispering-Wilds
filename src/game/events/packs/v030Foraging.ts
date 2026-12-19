import type { GameEvent } from '../../types.ts';
import { normalizeUnitRoll, pickFromPool } from '../resolver.ts';

/**
 * Batch 1 & 4: 食物采集与资源获取事件包（共 12 个：Batch 1 交付 8 个，Batch 4 补齐 4 个）
 */
export const V030_FORAGING_EVENTS: GameEvent[] = [
  // 1. 渗脂老松与糖霜浆
  {
    id: 'v3_for_pine_resin_sap',
    arc: 'wilds_v3',
    v3Category: 'foraging',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '渗出厚脂的雷击老松', en: 'Resin-Weeping Storm Pine' },
    description: {
      zh: '一株被雷劈开半边的百年老松正从裂口渗出琥珀色松脂，树下背风灌木还挂着几串晚秋未落的浆果。',
      en: 'A lightning-split pine bleeds thick amber resin down its trunk while frost-sweetened berries cling to the sheltered brush below.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'forage', 'boss_elk'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 2, cooldownTurns: 4 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'elk_glade'],
    },
    choices: [
      {
        id: 'v3_for_pine_torch_craft',
        label: { zh: '裹上树皮采集厚脂，绑扎成一支松脂火把', en: 'Collect pitch and bind a fresh Pine Torch' },
        hint: { zh: '消耗 8 体力 · +松脂火把', en: '-8 Stamina · +Pine Torch' },
        staminaCost: 8,
        effect: {
          narrative: {
            zh: '浓稠松脂很快凝固在枯木棒上，你制出了一支耐烧的[[松脂火把]]。',
            en: 'Thick pitch sets firmly around dry heartwood, giving you a fresh [[Pine Torch]].',
          },
          addItems: ['pine_torch'],
        },
      },
      {
        id: 'v3_for_pine_berries',
        label: { zh: '采摘树根下的霜甜红/黄浆果', en: 'Pick frost-sweetened berries at the roots' },
        hint: { zh: '消耗 5 体力 · +红浆果、+黄浆果', en: '-5 Stamina · +Red Berry & Yellow Berry' },
        staminaCost: 5,
        effect: {
          narrative: {
            zh: '你挑拣出饱满未烂的浆果收入行囊，微甜果汁令唇齿生津。',
            en: 'You harvest plump berries beneath the roots, bright against the snow.',
          },
          addItems: ['red_berry', 'yellow_berry'],
        },
      },
      {
        id: 'v3_for_pine_leave',
        label: { zh: '不沾一手粘稠松脂，直接离开', en: 'Keep your gloves clean and move on' },
        effect: {
          narrative: {
            zh: '你拍拍袖口绕过松树，继续踏上小径。',
            en: 'You skirt the sticky trunk and continue down the trail.',
          },
        },
      },
    ],
  },

  // 2. 冻河畔的啮齿囤粮洞
  {
    id: 'v3_for_beaver_cache',
    arc: 'wilds_v3',
    v3Category: 'foraging',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '冻河畔的冬鼠囤粮洞', en: 'Frozen Burrow Grain Cache' },
    description: {
      zh: '枯柳根下有个用干草塞得严严实实的小洞，几颗冻干的块根和浆果顺着洞沿滚了出来，洞口旁还能看见一双焦急抖动的小胡须。',
      en: 'A grass-plugged burrow beneath a willow spills dry tubers and berries while tiny whiskers twitch anxiously just inside.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'forage', 'fog', 'shelter'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'mist_hollow', 'hunter_cabin'],
    },
    choices: [
      {
        id: 'v3_for_beaver_half',
        label: { zh: '只取滚出洞外的两份食物，替它把洞口重新掩好', en: 'Take only the spilled food and re-plug the burrow' },
        hint: { zh: '消耗 4 体力 · +不知名块根、+黄浆果 · 林野古灵声誉 +3', en: '-4 Stamina · +Unknown Tuber, +Yellow Berry · Wild Spirits +3' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '你捡走外面的口粮，把干草小心塞回洞沿。雪林微风拂过，仿佛在赞许你的克制。',
            en: 'You take only what spilled and tuck dry grass back over the entrance. The woods seem to approve.',
          },
          addItems: ['unknown_tuber', 'yellow_berry'],
          factionReputationDelta: { faction: 'wild_spirits', delta: 3 },
        },
      },
      {
        id: 'v3_for_beaver_raid',
        label: { zh: '扒开干草掏空整座冬粮窝', en: 'Dig out the entire winter cache' },
        hint: { zh: '消耗 7 体力 · 随机获得 3 份基础食物 · 林野古灵声誉 -3', en: '-7 Stamina · 3 random basic foods · Wild Spirits -3' },
        staminaCost: 7,
        resolve: (_state, _world, rng = Math.random) => {
          const pool = ['unknown_tuber', 'yellow_berry', 'red_berry', 'blue_berry'] as const;
          return {
            narrative: {
              zh: '你把囤粮洞翻了个底朝天，搜刮出三份冬储食物；洞里的小家伙气得吱吱直叫后钻进深处。',
              en: 'You empty the larder for three rations while its tiny owner squeaks furiously from the dark.',
            },
            addItems: [pickFromPool(pool, rng), pickFromPool(pool, rng), pickFromPool(pool, rng)],
            factionReputationDelta: { faction: 'wild_spirits', delta: -3 },
          };
        },
      },
      {
        id: 'v3_for_beaver_leave',
        label: { zh: '留下动物过冬的口粮，转身离开', en: 'Leave the winter burrow undisturbed' },
        effect: {
          narrative: {
            zh: '你把滚落的一枚果子轻轻拨回洞口，微笑着离开。',
            en: 'You nudge the spilled berry back toward the doorway and walk on.',
          },
          sanityDelta: 3,
        },
      },
    ],
  },

  // 3. 地热腐木菌床
  {
    id: 'v3_for_warm_mycelium_log',
    arc: 'wilds_v3',
    v3Category: 'foraging',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '地热潮湿的巨木菌床', en: 'Geothermal Mossy Mushroom Log' },
    description: {
      zh: '一根半沉在温热湿地里的巨大倒木表面长满乳白伞菌与淡褐松茸，细腻的菌丝像蕾丝一样在木纹间呼吸舒张。',
      en: 'A sunken log steaming over warm bog water blooms with Milky Caps and fragrant Matsutake woven into breathing lace-like mycelium.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['mushroom', 'fog', 'forage'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 2, cooldownTurns: 4 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['mist_hollow', 'fungal_bog'],
    },
    choices: [
      {
        id: 'v3_for_log_spell_nurture',
        label: { zh: '施放「低语缝合」催熟主菌盖，只采最肥美的松茸', en: 'Cast [Whisper Mend] to coax a prime Matsutake' },
        hint: { zh: '需低语缝合 · 消耗 6 法力 · +松茸×2、幽谷菌落声誉 +6', en: 'Requires Whisper Mend · -6 Mana · +Matsutake×2, Mycelium +6' },
        manaCost: 6,
        condition: { requiredSpellsAny: ['whisper_mend'] },
        effect: {
          narrative: {
            zh: '温润的微光掠过木纹，两朵香气浓郁的[[松茸]]饱满绽开并主动落入你手中，菌丝网络顺手向你送来亲近的微颤。',
            en: 'Gentle light swells the log, yielding two plump [[Matsutake]] as the mycelium hums warmly in gratitude.',
          },
          addItems: ['matsutake', 'matsutake'],
          factionReputationDelta: { faction: 'mycelium', delta: 6 },
        },
      },
      {
        id: 'v3_for_log_careful_pick',
        label: { zh: '用小刀从菌柄处斜切采摘奶白蘑菇', en: 'Slice Milkcap Mushrooms cleanly at the stem' },
        hint: { zh: '消耗 6 体力 · +奶白蘑菇、+20% 概率兼得松茸', en: '-6 Stamina · +Milkcap Mushroom, 20% bonus Matsutake' },
        staminaCost: 6,
        resolve: (_state, _world, rng = Math.random) => {
          const bonus = normalizeUnitRoll(rng) < 0.25;
          return {
            narrative: bonus
              ? {
                  zh: '你小心保留菌根不伤及菌床，收获了[[奶白蘑菇]]和一朵藏在苔藓下的[[松茸]]！',
                  en: 'Leaving the roots intact, you harvest a [[Milkcap Mushroom]] plus a hidden [[Matsutake]]!',
                }
              : {
                  zh: '你利落割下两朵饱满的[[奶白蘑菇]]，连菌丝都没有惊动半分。',
                  en: 'You slice a fresh [[Milkcap Mushroom]] cleanly without bruising the log.',
                },
            addItems: bonus ? ['milk_mushroom', 'matsutake'] : ['milk_mushroom'],
          };
        },
      },
      {
        id: 'v3_for_log_leave',
        label: { zh: '不触碰湿地菌床，绕道前行', en: 'Leave the steaming fungus log alone' },
        effect: {
          narrative: {
            zh: '雾气漫过倒木，你收敛呼吸踩着高处泥丘走开。',
            en: 'You step along higher hummocks and leave the damp log behind.',
          },
        },
      },
    ],
  },

  // 4. 猎人遗留的冻铁套索
  {
    id: 'v3_for_abandoned_snares',
    arc: 'wilds_v3',
    v3Category: 'foraging',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '雪林灌木间的旧猎人套索', en: 'Forgotten Iron Snare Line' },
    description: {
      zh: '灌木丛里挂着一排生锈的钢丝捕兽套索，其中一只套住了一块已经冻硬的野兔残躯，旁边另一只套索里正扑腾着一只惊慌的灰松鸡。',
      en: 'Rusted wire snares hang through the brush: one holds frozen game, while another traps a fluttering gray grouse.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'hunt', 'shelter'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'hunter_cabin', 'elk_glade'],
    },
    choices: [
      {
        id: 'v3_for_snares_dismantle',
        label: { zh: '取走冻硬的生肉并拆下钢丝零件', en: 'Claim the frozen meat and dismantle the wire' },
        hint: { zh: '消耗 6 体力 · +生肉、+废铁零件', en: '-6 Stamina · +Raw Meat & Scrap Metal' },
        staminaCost: 6,
        effect: {
          narrative: {
            zh: '你用石块敲断锈钉，收起冻结尚鲜的[[生肉]]与一卷[[废铁零件]]。',
            en: 'You wrench free the rusted wires, packing [[Raw Meat]] and [[Scrap Metal]].',
          },
          addItems: ['raw_meat', 'scrap_metal'],
        },
      },
      {
        id: 'v3_for_snares_free_bird',
        label: { zh: '剪开套索放走活着的灰松鸡', en: 'Cut the wire and free the trapped grouse' },
        hint: { zh: '消耗 4 体力 · +7 理智 · 林野古灵声誉 +6', en: '-4 Stamina · +7 Sanity · Wild Spirits +6' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '灰松鸡抖掉雪屑振翅冲入松梢，枝头抖落一阵碎雪，像是一场小小的谢礼。',
            en: 'The grouse bursts upward in a shower of snow, leaving a quiet lift in your spirit.',
          },
          sanityDelta: 7,
          factionReputationDelta: { faction: 'wild_spirits', delta: 6 },
        },
      },
      {
        id: 'v3_for_snares_leave',
        label: { zh: '留心脚下别踩进暗扣，绕路走开', en: 'Watch for hidden wires and step around' },
        effect: {
          narrative: {
            zh: '你仔细避开草丛里的钢丝圈，安稳离开了这片陷阱带。',
            en: 'Stepping carefully clear of the loops, you leave the snare line behind.',
          },
        },
      },
    ],
  },

  // 5. 寒溪紫蔗丛
  {
    id: 'v3_for_wild_sugarcane_bank',
    arc: 'wilds_v3',
    v3Category: 'foraging',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    providesStaminaRecovery: true,
    title: { zh: '温泉溪畔的寒地紫蔗丛', en: 'Warm-Creek Iron Sugarcane Stand' },
    description: {
      zh: '不冻的暖溪岸边竟成片生长着坚硬如铁木的寒地紫皮甘蔗，节骨间挂着半融的晶莹冰珠，在荒野中堪称不可思议的奇景。',
      en: 'An unfrozen geothermal creek nourishes a rare stand of Iron Sugarcane, its purple stalks armored in frost yet pulsing with sweet sap.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['forage', 'mushroom', 'forest'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['fungal_bog', 'elk_glade'],
    },
    choices: [
      {
        id: 'v3_for_cane_cut',
        label: { zh: '挥刃或用力折下一根整株甘蔗', en: 'Harvest a whole Iron Sugarcane stalk' },
        hint: { zh: '消耗 9 体力 · +甘蔗（可食多次并辅助战斗）', en: '-9 Stamina · +Iron Sugarcane' },
        staminaCost: 9,
        effect: {
          narrative: {
            zh: '蔗节沉重如铁棒，你费了好一番力气才折断一株完好的[[甘蔗]]收入行囊！',
            en: 'Heavy as an ironwood club, the [[Iron Sugarcane]] snaps free with a crisp crack.',
          },
          addItems: ['sugarcane'],
        },
      },
      {
        id: 'v3_for_cane_sip',
        label: { zh: '敲破一截枯蔗吸吮甜汁解乏', en: 'Crack a fallen stalk and drink its sweet sap' },
        hint: { zh: '消耗 3 体力 · +18 体力、+8 饱食、+4 理智', en: '-3 Stamina · +18 Stamina, +8 Satiety, +4 Sanity' },
        staminaCost: 3,
        effect: {
          narrative: {
            zh: '清甜甘冽的汁水驱散了四肢沉重感，你没再贪求整根，继续轻装赶路。',
            en: 'Sweet cold sap revives your limbs quickly without weighing down your pack.',
          },
          staminaDelta: 18,
          satietyDelta: 8,
          sanityDelta: 4,
        },
      },
    ],
  },

  // 6. 岩缝解毒苔与苦叶
  {
    id: 'v3_for_lichen_herbs',
    arc: 'wilds_v3',
    v3Category: 'foraging',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '背阴岩缝里的药苔与苦叶', en: 'Cliffside Bitterleaf & Lichen' },
    description: {
      zh: '湿冷石壁的裂缝间长满青灰色苦叶草与绒毛状地衣，气味辛凉刺鼻——经验老到的采药人知道其中一味能解百毒，另一味却极易割破指腹。',
      en: 'Bitter gray-green herbs and downy lichen sprout in damp rock seams—potent medicine if picked right, sharp enough to cut careless fingers if rushed.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['fog', 'blizzard', 'ruins'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 2, cooldownTurns: 4 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['mist_hollow', 'frost_gorge', 'bone_cairn'],
    },
    choices: [
      {
        id: 'v3_for_lichen_lin',
        label: { zh: '请医师林现场研配成解毒剂与绷带药膏', en: 'Have Physician Lin compound the herbs on-site' },
        hint: { zh: '需林同行 · 消耗 4 体力 · +草药解毒剂、+战地绷带', en: 'Requires Lin · -4 Stamina · +Herbal Antidote & Field Bandage' },
        staminaCost: 4,
        condition: { requiredCompanionNpcId: 'lin' },
        effect: {
          narrative: {
            zh: '林动作熟练地挑出解毒苦叶捣汁装瓶，又将余草碾涂在亚麻布上，转眼备好两份救命良药。',
            en: 'Lin sorts the bitter leaves cleanly, bottling an [[Herbal Antidote]] and dressing a fresh [[Field Bandage]].',
          },
          addItems: ['antidote', 'field_bandage'],
        },
      },
      {
        id: 'v3_for_lichen_pick',
        label: { zh: '仔细辨认叶脉后摘取草药', en: 'Inspect the leaf veins and harvest carefully' },
        hint: { zh: '消耗 6 体力 · 高理智必得草药解毒剂，否则随机得药或中毒/流血', en: '-6 Stamina · Guaranteed Antidote at Sanity>=55; risky otherwise' },
        staminaCost: 6,
        resolve: (state, _world, rng = Math.random) => {
          if (state.sanity >= 55 || normalizeUnitRoll(rng) < 0.6) {
            return {
              narrative: {
                zh: '你认准了带白霜绒毛的苦叶，成功碾出了一小瓶[[草药解毒剂]]。',
                en: 'Picking only the frost-veined leaves, you salvage a vial of [[Herbal Antidote]].',
              },
              addItems: ['antidote'],
            };
          }
          return {
            narrative: {
              zh: '恍惚间采错了带刺的毒苔，掌心瞬间被锯齿叶缘割开并渗入麻痹汁液！',
              en: 'In a haze you grab saw-edged toxic moss instead, slicing your palm!',
            },
            hpDelta: -2,
            inflictStatuses: ['poisoned'],
          };
        },
      },
      {
        id: 'v3_for_lichen_leave',
        label: { zh: '不冒险辨识野草，转身离去', en: 'Leave the cliffside herbs untouched' },
        effect: {
          narrative: {
            zh: '你收起手掌继续沿碎石小道走去。',
            en: 'You leave the sharp-edged herbs in the rock seam.',
          },
        },
      },
    ],
  },

  // 7. 猎屋下的半塌地窖
  {
    id: 'v3_for_smoked_cellar',
    arc: 'wilds_v3',
    v3Category: 'foraging',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    providesStaminaRecovery: true,
    title: { zh: '木屋地板下的熏肉地窖', en: 'Collapsed Smokehouse Cellar' },
    description: {
      zh: '积雪吹开了腐朽松木地板的一角，露出下面黑洞洞的石砌窖门。隐约能闻到一股极淡的松烟熏肉与辛辣干烟叶味从门缝钻出来。',
      en: 'Rotting floorboards lift to reveal a sunken stone cellar door, breathing faint aromas of pine-smoked meat and harsh wild tobacco.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['shelter', 'ruins'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['hunter_cabin', 'old_altar'],
    },
    choices: [
      {
        id: 'v3_for_cellar_torch',
        label: { zh: '举着火源探入漆黑地窖搜寻架子', en: 'Explore the dark cellar with a fire source' },
        hint: { zh: '消耗火源 1 点耐久、3 体力 · 随机获得熟肉/精力药剂/烟草之一并+5 金币', en: 'Costs 1 Fire Dur & 3 Stam · Random Cooked Meat/Tonic/Tobacco + 5 Gold' },
        staminaCost: 3,
        condition: { requireFireSourceDurability: 1 },
        effect: {
          narrative: {
            zh: '火光照亮了木架上的防鼠铁罐，你稳稳取走其中保存最完好的补给。',
            en: 'Firelight reveals sealed iron tins on the cellar rack, keeping the provisions intact.',
          },
          consumeFireDurability: 1,
          rewardPool: {
            rolls: 1,
            entries: [
              { weight: 45, itemId: 'cooked_meat', goldDelta: 5 },
              { weight: 30, itemId: 'stamina_tonic', goldDelta: 4 },
              { weight: 25, itemId: 'tobacco', goldDelta: 5 },
            ],
          },
        },
      },
      {
        id: 'v3_for_cellar_blind',
        label: { zh: '摸黑踩着木梯下去碰碰运气', en: 'Climb down into the dark cellar blind' },
        hint: { zh: '消耗 10 体力 · 60% 摸到熟肉或药剂，40% 踩空扭伤', en: '-10 Stamina · 60% supply find, 40% sprain HP -4' },
        staminaCost: 10,
        resolve: (_state, _world, rng = Math.random) => {
          if (normalizeUnitRoll(rng) < 0.6) {
            return {
              narrative: {
                zh: '你在冰冷木架上摸到一包油纸裹紧的[[熟肉]]，连忙攀回地面。',
                en: 'Your fingers close on oilskin-wrapped [[Cooked Meat]] before you scramble back up.',
              },
              addItems: ['cooked_meat'],
            };
          }
          return {
            narrative: {
              zh: '腐烂梯级在半空断裂！你摔在碎瓦罐堆里蹭伤了腿骨，灰头土脸地爬了出来。',
              en: 'A rotten rung snaps! You tumble onto broken crocks and limp back out empty-handed.',
            },
            hpDelta: -4,
            sanityDelta: -3,
          };
        },
      },
      {
        id: 'v3_for_cellar_leave',
        label: { zh: '地窖结构已塌，不冒险下去', en: 'Avoid the unstable cellar' },
        effect: {
          narrative: {
            zh: '你合拢松木地板继续启程。',
            en: 'You let the cellar hatch rest and continue on your way.',
          },
        },
      },
    ],
  },

  // 8. 峭壁冰花台
  {
    id: 'v3_for_frost_flower_ledge',
    arc: 'wilds_v3',
    v3Category: 'foraging',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '崖畔背风处的奇花石台', en: 'Wind-Sheltered Blossom Ledge' },
    description: {
      zh: '冰崖半腰突出一块平坦石台，上面居然同时开着两丛罕见的雪地花卉：一株是散发冷香的雪绒花，另一株是深紫如雾的紫罗兰。',
      en: 'A flat stone ledge halfway up the cliff nurtures two rare alpine blooms: frost-rimmed Edelweiss and shadow-hued Violet.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['flower', 'blizzard'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['elk_glade', 'howling_ridge', 'old_altar'],
    },
    choices: [
      {
        id: 'v3_for_ledge_edelweiss',
        label: { zh: '攀上石台摘下「雪绒花」', en: 'Climb up to pluck the [Alpine Edelweiss]' },
        hint: { zh: '消耗 8 体力 · +雪绒花 · 注意：寒霜花香可能在数步后引来雪人追击', en: '-8 Stamina · +Edelweiss (scent may attract a Yeti ambush later)' },
        staminaCost: 8,
        effect: {
          narrative: {
            zh: '你刚将清冷无瑕的[[雪绒花]]收入油布袋，远方雪脊上便传来一声低沉回应般的兽吼……',
            en: 'As you wrap the [[Alpine Edelweiss]], a distant roar rolls across the snowy ridge...',
          },
          addItems: ['edelweiss'],
          scheduleDelayedEvent: {
            eventId: 'delayed_yeti_ambush',
            delayActions: 3,
            sourceNote: { zh: '峭壁采摘雪绒花引来雪人寻踪', en: 'Edelweiss scent drew a prowling Yeti' },
          },
        },
      },
      {
        id: 'v3_for_ledge_violet',
        label: { zh: '改摘边缘那株低矮的「紫罗兰」', en: 'Pick the lower [Shadow Violet] instead' },
        hint: { zh: '消耗 6 体力 · +紫罗兰', en: '-6 Stamina · +Shadow Violet' },
        staminaCost: 6,
        effect: {
          narrative: {
            zh: '你伸手采下冰凉轻盈的[[紫罗兰]]，山风平静如常，并未惊动雪脊深处的怪物。',
            en: 'You gather the cool [[Shadow Violet]] quietly without stirring the peaks above.',
          },
          addItems: ['violet'],
        },
      },
      {
        id: 'v3_for_ledge_leave',
        label: { zh: '崖壁太滑，不强求采花', en: 'Skip the slick cliff ledge' },
        effect: {
          narrative: {
            zh: '你抬头望了一眼冰花，顺着平稳雪道离开。',
            en: 'Glancing up at the blooms, you keep safely to the main path.',
          },
        },
      },
    ],
  },

  // 9. 琥珀冻根坑 (Batch 4)
  {
    id: 'v3_for_amber_marrow_root',
    arc: 'wilds_v3',
    v3Category: 'foraging',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '黑土裂隙里的琥珀块根窝', en: 'Amber-Soiled Tuber Hollow' },
    description: {
      zh: '废墟墙根塌出一个温热黑土坑，底下盘结着成串饱满的块根，甚至夹杂着几枚微苦却极为提神的黑浆果。',
      en: 'A collapsed wall exposes dark thawed earth knotted with plump tubers and a few uncannily sweet dark berries.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'darkkin', 'mushroom', 'forage'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['old_altar', 'dark_cloister', 'fungal_bog'],
    },
    choices: [
      {
        id: 'v3_for_amber_dig',
        label: { zh: '刨开黑土多挖几颗块根带走', en: 'Dig up a bundle of tubers from the thawed soil' },
        hint: { zh: '消耗 6 体力 · +不知名块根×2、+黄浆果', en: '-6 Stamina · +Unknown Tuber×2 & Yellow Berry' },
        staminaCost: 6,
        effect: {
          narrative: {
            zh: '冻土之外的温泥松软好挖，你很快装满两袋[[不知名块根]]与一枚[[黄浆果]]。',
            en: 'Warm earth yields effortlessly, filling your pouch with [[Unknown Tubers]] and a [[Yellow Berry]].',
          },
          addItems: ['unknown_tuber', 'unknown_tuber', 'yellow_berry'],
        },
      },
      {
        id: 'v3_for_amber_black_berry',
        label: { zh: '专挑角落那丛诡甜的「黑浆果」摘下', en: 'Pluck only the uncanny [Black Berries] in the corner' },
        hint: { zh: '消耗 4 体力 · +黑浆果、+4 法力', en: '-4 Stamina · +Black Berry & +4 Mana' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '黑浆果表皮凉滑如墨玉，你在指尖感到些许奇异灵波后迅速收进药袋。',
            en: 'The ink-dark berries feel cool as jade; you wrap them carefully in your pack.',
          },
          addItems: ['black_berry'],
          manaDelta: 4,
        },
      },
    ],
  },

  // 10. 冰隙灵泉眼 (Batch 4)
  {
    id: 'v3_for_glacial_mana_spring',
    arc: 'wilds_v3',
    v3Category: 'foraging',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '冰壁裂隙滴落的蓝光灵泉', en: 'Glacial Mana Spring Seep' },
    description: {
      zh: '幽蓝冰壁中段渗出一股如丝线般的冷泉，水珠落在石洼里泛着微弱法术磷光。虽然冷得刺齿，喝下却能瞬间补足法力。',
      en: 'A thread of luminous cold spring water drips down a blue ice wall into a stone basin, glimmering softly with raw arcane resonance.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['blizzard', 'frostborn', 'combat'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['frost_gorge', 'howling_ridge'],
    },
    choices: [
      {
        id: 'v3_for_spring_drink_bottle',
        label: { zh: '畅饮一口并把余泉灌入空瓶带走', en: 'Drink deeply and bottle the rest' },
        hint: { zh: '消耗 4 体力 · +16 法力 · +灵泉药剂', en: '-4 Stamina · +16 Mana & +Mana Elixir' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '冰凉灵泉顺喉涌入精神之海，你又顺手灌满了一整瓶[[灵泉药剂]]备用。',
            en: 'Icy spring water surges straight into your arcane reserves, and you seal a full [[Mana Elixir]] to go.',
          },
          manaDelta: 16,
          addItems: ['mana_elixir'],
        },
      },
      {
        id: 'v3_for_spring_wash_blade',
        label: { zh: '用灵泉水擦净脸上霜尘（平稳恢复）', en: 'Rinse your face and rest briefly by the seep' },
        hint: { zh: '+8 理智 · +8 体力 · +6 法力', en: '+8 Sanity, +8 Stamina, +6 Mana' },
        effect: {
          narrative: {
            zh: '微凉的泉水醒脑提神，让你在暴雪峡谷里重新站稳脚跟。',
            en: 'Crisp mineral water clears your eyes and steadies your footing.',
          },
          sanityDelta: 8,
          staminaDelta: 8,
          manaDelta: 6,
        },
      },
    ],
  },

  // 11. 旧斥候熏肉暗格 (Batch 4)
  {
    id: 'v3_for_smoked_elk_jerky_stash',
    arc: 'wilds_v3',
    v3Category: 'foraging',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    providesStaminaRecovery: true,
    title: { zh: '旧斥候留下的封油烟熏肉罐', en: 'Scout’s Sealed Smoked-Meat Tin' },
    description: {
      zh: '岩缝干燥处卡着一只刷满牛油封口的镀锡大铁罐，罐身标着“北境越冬硬口粮”，摇一摇里面还有沉甸甸的块状肉干。',
      en: 'Wedged dry in a rock seam sits a tallow-sealed tin stamped "Northern Winter Iron Rations," rattling with heavy cured cuts.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['shelter', 'blizzard', 'forest'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['hunter_cabin', 'blizzard_pass', 'elk_glade'],
    },
    choices: [
      {
        id: 'v3_for_jerky_open',
        label: { zh: '撬开铁罐收起熏熟肉干', en: 'Pry open the tin for the cured rations' },
        hint: { zh: '消耗 5 体力 · +熟肉、+熟野猪肉', en: '-5 Stamina · +Cooked Meat & Cooked Boar Meat' },
        staminaCost: 5,
        effect: {
          narrative: {
            zh: '牛油密封完好如初！罐里排着厚切[[熟肉]]与香浓[[熟野猪肉]]，足以支撑最艰难的一段雪路。',
            en: 'The tallow seal held! Inside sit thick [[Cooked Meat]] and hearty [[Cooked Boar Meat]].',
          },
          addItems: ['cooked_meat', 'cooked_boar_meat'],
        },
      },
      {
        id: 'v3_for_jerky_eat_now',
        label: { zh: '就地撕开一小包当场吃掉补力', en: 'Eat a small pack right here to regain strength' },
        hint: { zh: '不耗体力 · +25 饱食、+25 体力、+5 理智', en: '0 Stamina · +25 Satiety, +25 Stamina, +5 Sanity' },
        effect: {
          narrative: {
            zh: '咸香肉脂迅速化作滚烫热量，走空的双腿重新充满了力气。',
            en: 'Savory cured meat warms your stomach at once, pouring strength back into tired legs.',
          },
          satietyDelta: 25,
          staminaDelta: 25,
          sanityDelta: 5,
        },
      },
    ],
  },

  // 12. 幽雾菌兰谷 (Batch 4)
  {
    id: 'v3_for_spore_orchid_hollow',
    arc: 'wilds_v3',
    v3Category: 'foraging',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '湿雾弥漫的菌兰幽谷', en: 'Misty Spore-Orchid Hollow' },
    description: {
      zh: '暖雾聚拢的山洼里共生着银白松茸与散发清幽香气的绿叶汁囊，空气湿润却毫无腐臭，反而带着森林苏醒般的生机。',
      en: 'A warm misty pocket nurtures silver Matsutake beside dewy emerald sap-pods, smelling clean as waking forest loam.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['mushroom', 'flower', 'fog'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['fungal_bog', 'elk_glade', 'mist_hollow'],
    },
    choices: [
      {
        id: 'v3_for_orchid_chlorophyll',
        label: { zh: '小心刺破青囊收集「叶绿精华」', en: 'Collect pure [Chlorophyll Essence] from the emerald pods' },
        hint: { zh: '消耗 8 体力 · +叶绿精华', en: '-8 Stamina · +Chlorophyll Essence' },
        staminaCost: 8,
        effect: {
          narrative: {
            zh: '你用小瓶稳稳接住一管浓郁翠汁，获得了珍稀的[[叶绿精华]]。',
            en: 'You draw a clean phial of potent [[Chlorophyll Essence]] without spilling a drop.',
          },
          addItems: ['chlorophyll_essence'],
        },
      },
      {
        id: 'v3_for_orchid_matsutake',
        label: { zh: '专采山洼边缘洁净饱满的「松茸」与「紫浆果」', en: 'Harvest clean [Matsutake] and [Purple Berry] along the rim' },
        hint: { zh: '消耗 6 体力 · +松茸、+紫浆果', en: '-6 Stamina · +Matsutake & Purple Berry' },
        staminaCost: 6,
        effect: {
          narrative: {
            zh: '你迅速采下两味效力极强的山林珍物，顺手留下一缕菌丝完整生长。',
            en: 'You gather a fragrant [[Matsutake]] and potent [[Purple Berry]], leaving the spore-bed intact.',
          },
          addItems: ['matsutake', 'purple_berry'],
        },
      },
      {
        id: 'v3_for_orchid_leave',
        label: { zh: '深吸一口湿润花香后继续前行', en: 'Breathe the sweet mist and move onward' },
        effect: {
          narrative: {
            zh: '清冽草木气息留在胸腔，令人步履轻安。',
            en: 'Crisp botanical air stays in your lungs as you walk on.',
          },
          sanityDelta: 4,
        },
      },
    ],
  },
];

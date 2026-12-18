import { RESOURCE_CONFIG } from '../../config.ts';
import type { GameEvent, GameState, WorldHistory } from '../../types.ts';
import { normalizeUnitRoll } from '../resolver.ts';

/**
 * Batch 1 & 4: 荒野日常与环境探索事件包（共 20 个：Batch 1 交付 14 个，Batch 4 补齐 6 个）
 */
export const V030_EXPLORATION_EVENTS: GameEvent[] = [
  // 1. 霜封木信箱
  {
    id: 'v3_exp_frozen_mailbox',
    arc: 'wilds_v3',
    v3Category: 'exploration',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '雪松下的霜封木信箱', en: 'Frost-Sealed Postbox Under the Cedar' },
    description: {
      zh: '一截朽木桩上钉着铁皮小信箱，红漆早已剥落，门缝被冰凌冻得死紧。门楣上歪歪扭扭刻着一行字：“给还没放弃下山的人——别把盐和火柴放进同一个口袋。”',
      en: 'A rusted tin postbox clings to a cedar stump, its latch frozen shut. Scratched above the slot: "For whoever is still walking out—never pack salt with your matches."',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'forage', 'shelter'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'mist_hollow', 'hunter_cabin'],
    },
    choices: [
      {
        id: 'v3_exp_mailbox_melt',
        label: { zh: '用火源烤化锁孔，取出信件与夹层物品', en: 'Thaw the latch with fire and inspect the mail' },
        hint: { zh: '消耗火源 1 点耐久 · 获得红浆果与 6 金币，恢复 5 理智', en: 'Costs 1 Fire Durability · +Red Berry, +6 Gold, +5 Sanity' },
        declaredMemoryFlags: ['v3_m_mailbox_read'],
        condition: { requireFireSourceDurability: 1 },
        effect: {
          narrative: {
            zh: '火舌舔化冰凌，铁门吱呀弹开。里面压着几枚压扁的铜币、一包防潮红浆果和半张写给家人的平安信——虽然收信人早已搬离北境。',
            en: 'Frost melts from the hinges. Inside rest flattened coins, dried Red Berries, and a half-written letter wishing someone safe passage.',
          },
          consumeFireDurability: 1,
          addItems: ['red_berry'],
          goldDelta: 6,
          sanityDelta: 5,
          addMemory: { flag: 'v3_m_mailbox_read', label: { zh: '读过霜封木信箱里的旧信', en: 'Read the Letter in the Cedar Postbox' } },
        },
      },
      {
        id: 'v3_exp_mailbox_note',
        label: { zh: '向投信口塞入一枚金币，替陌生的前人祈愿', en: 'Slip 1 Gold through the slot as a quiet token' },
        hint: { zh: '消耗 1 金币 · +8 理智 · 雪原流民声誉 +3', en: 'Costs 1 Gold · +8 Sanity · Wanderers Rep +3' },
        goldCost: 1,
        effect: {
          narrative: {
            zh: '硬币落入空箱底发出一声清脆轻响。荒野冷酷无情，但知道曾经有人在这里惦记着后来者，心头似乎暖了一瞬。',
            en: 'The coin clinks against cold tin. In a merciless frost, remembering someone once cared warms the chest.',
          },
          sanityDelta: 8,
          factionReputationDelta: { faction: 'wanderers', delta: 3 },
        },
      },
      {
        id: 'v3_exp_mailbox_leave',
        label: { zh: '记住那句忠告，沿雪径离开', en: 'Heed the carved advice and move on' },
        effect: {
          narrative: {
            zh: '你拍去信箱顶的积雪，把这句荒野常识记在心里继续前行。',
            en: 'Brushing fresh snow from the tin roof, you tuck the advice away and continue.',
          },
        },
      },
    ],
  },

  // 2. 雾中微温泉眼
  {
    id: 'v3_exp_thawing_spring',
    arc: 'wilds_v3',
    v3Category: 'exploration',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    providesStaminaRecovery: true,
    title: { zh: '地热石缝与微温泉眼', en: 'Steaming Geothermal Spring' },
    description: {
      zh: '灰白浓雾在前方突然变得湿润温暖。一汪不足丈宽的地热泉眼正咕嘟冒着细泡，泉边石苔竟还保持着罕见的翠绿，连风雪声到了此处都仿佛放轻了几分。',
      en: 'Warm mist curls above a narrow geothermal pool bubbling through stone cracks. Rare green moss clings to the rim, muffling the biting wind.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['fog', 'mushroom', 'forest'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 2, cooldownTurns: 4 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['mist_hollow', 'fungal_bog', 'elk_glade'],
    },
    choices: [
      {
        id: 'v3_exp_spring_soak',
        label: { zh: '掬温水洗脸并舒展冻僵的四肢', en: 'Wash your face and warm stiff limbs' },
        hint: { zh: '不耗体力 · +18 体力、+3 生命、+4 理智、-3 饱食', en: '0 Stamina · +18 Stamina, +3 HP, +4 Sanity, -3 Satiety' },
        effect: {
          narrative: {
            zh: '温热的泉水顺着指缝漫开，冻结的血脉仿佛重新流动起来。你长出一口气，久违地感到疲惫散去。',
            en: 'Warm water loosens frostbitten joints. For a brief, quiet moment, the wilds loosen their grip on you.',
          },
          staminaDelta: 18,
          hpDelta: 3,
          sanityDelta: 4,
          satietyDelta: -3,
        },
      },
      {
        id: 'v3_exp_spring_lucid_gather',
        label: { zh: '借清醒目光搜寻泉边苔缝的稀罕浆果', en: 'Scan the warm moss with a clear head' },
        hint: { zh: '需理智 >= 65 · 消耗 5 体力 · +蓝浆果', en: 'Sanity >= 65 · -5 Stamina · +Blue Berry' },
        staminaCost: 5,
        condition: { minSanity: RESOURCE_CONFIG.highSanityThreshold },
        effect: {
          narrative: {
            zh: '你没有被蒸汽迷花眼，拨开湿苔很快找到了几枚吸饱地热甘露的[[蓝浆果]]。',
            en: 'Clear-eyed amidst the vapor, you part the moss and pick crisp [[Blue Berries]].',
          },
          addItems: ['blue_berry'],
        },
      },
      {
        id: 'v3_exp_spring_low_sanity_gaze',
        label: { zh: '凝视水底似乎在眨眼的气泡', en: 'Stare at bubbles blinking like eyes' },
        hint: { zh: '消耗 4 体力 · +8 法力 · 理智 -4 · 荒野呼唤 +2', en: '-4 Stamina · +8 Mana · -4 Sanity · Wilds Call +2' },
        staminaCost: 4,
        condition: { maxSanity: 40, hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '水面气泡排列成一张倒映着你的笑脸，冰凉的灵力顺着指尖钻进胸腔。',
            en: 'The rising bubbles briefly form a smiling face, pouring cold arcane energy into your fingertips.',
          },
          manaDelta: 8,
          sanityDelta: -4,
          wildsCallDelta: 2,
        },
      },
    ],
  },

  // 3. 披斗篷的歪斜稻草人
  {
    id: 'v3_exp_crow_scarecrow',
    arc: 'wilds_v3',
    v3Category: 'exploration',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '披破斗篷的雪原稻草人', en: 'Cloaked Scarecrow in the Drift' },
    description: {
      zh: '雪地中央插着一个木十字架稻草人，身上套着件千疮百孔的旧旅人斗篷，南瓜头位置被一只风干的铁水壶代替，壶嘴正随着北风发出走调的口哨声。',
      en: 'A wooden scarecrow stands in the snow wearing a tattered traveler’s cloak, an empty iron kettle wired where its head should be, whistling off-key in the wind.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'ruins', 'darkkin'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'bone_cairn', 'old_altar'],
    },
    choices: [
      {
        id: 'v3_exp_scarecrow_search',
        label: { zh: '掀开稻草人斗篷口袋翻找', en: 'Search the scarecrow’s cloak pockets' },
        hint: { zh: '消耗 5 体力 · 随机翻出旧物或惊起黑鸦群受惊', en: '-5 Stamina · Random find or startled crow flock' },
        staminaCost: 5,
        resolve: (_state, _world, rng = Math.random) => {
          const r = normalizeUnitRoll(rng);
          if (r < 0.55) {
            return {
              narrative: {
                zh: '旧口袋里塞着一块[[废铁零件]]和几枚滑溜溜的铜币，铁水壶在风里发出一声不满的呜咽。',
                en: 'The moth-eaten pocket yields [[Scrap Metal]] and 5 Gold while the kettle whistles indignantly.',
              },
              addItems: ['scrap_metal'],
              goldDelta: 5,
            };
          }
          return {
            narrative: {
              zh: '你刚扯动斗篷，几只躲在稻草袖筒里的寒鸦猛地扑脸飞出，抓乱了你的衣领才呼啦啦散开。',
              en: 'Disturbed crows burst straight from the straw sleeves, flapping wildly in your face before scattering.',
            },
            hpDelta: -2,
            sanityDelta: -4,
            addItems: ['yellow_berry'],
          };
        },
      },
      {
        id: 'v3_exp_scarecrow_chat_low_sanity',
        label: { zh: '对着铁水壶打招呼并倾听它的答复', en: 'Greet the kettle-head and wait for an answer' },
        hint: { zh: '消耗 3 体力 · +6 理智 · +1 废铁零件（黑色幽默慰藉）', en: '-3 Stamina · +6 Sanity · +Scrap Metal' },
        staminaCost: 3,
        condition: { maxSanity: 45, hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '“今天风大，别吹歪了帽子。”你诚恳地替它扶正铁壶。壶底掉出一颗生锈的扣子和一枚铜币，竟让你觉得这鬼地方也不算太孤单。',
            en: '"Wind’s fierce today," you say, straightening its kettle. A button and coin rattle out, leaving you oddly comforted.',
          },
          sanityDelta: 6,
          goldDelta: 4,
          addItems: ['scrap_metal'],
        },
      },
      {
        id: 'v3_exp_scarecrow_leave',
        label: { zh: '绕过这尊古怪的稻草人', en: 'Walk around the odd scarecrow' },
        effect: {
          narrative: {
            zh: '背后的口哨声渐渐融进风雪里，你没有回头确认它有没有换过站姿。',
            en: 'The off-key whistle fades into the snow behind you; you resist looking back.',
          },
        },
      },
    ],
  },

  // 4. 刻满划痕的旧界桩
  {
    id: 'v3_exp_mossy_milepost',
    arc: 'wilds_v3',
    v3Category: 'exploration',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '刻满正字划痕的旧界桩', en: 'Notched Trail Milepost' },
    description: {
      zh: '半截灰岩界桩歪斜在岔路旁，木牌早朽，石柱侧面却被人用匕首刻了一排又一排“正”字与箭头，有些刻痕已被青苔填满，有些还泛着新石粉的白。',
      en: 'A tilted stone milepost bears tally marks and directional arrows carved by knives—some choked with moss, others still pale with fresh stone dust.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'fog', 'ruins', 'shelter'],
    repeatPolicy: { scope: 'once_per_node' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'mist_hollow', 'bone_cairn', 'hunter_cabin'],
    },
    choices: [
      {
        id: 'v3_exp_milepost_erin_decode',
        label: { zh: '请艾琳对照羊皮纸核对界桩方位', en: 'Ask Erin to verify the milepost bearings' },
        hint: { zh: '需艾琳同行 · 不耗体力 · +12 理智 · +8 体力（省去绕路）', en: 'Requires Erin · 0 Stamina · +12 Sanity, +8 Stamina' },
        condition: { requiredCompanionNpcId: 'erin' },
        effect: {
          narrative: {
            zh: '艾琳用炭笔迅速拓下箭头角度：“偏西三指是避风沟——这些旧划痕帮我们省下至少半里冤枉路。”',
            en: 'Erin sketches the carved arrows onto parchment. "These old notches save us half a league of blind trekking."',
          },
          sanityDelta: 12,
          staminaDelta: 8,
        },
      },
      {
        id: 'v3_exp_milepost_study',
        label: { zh: '擦去冰霜，逐道辨认历代旅人的方位刻度', en: 'Brush off frost to read the carved bearings' },
        hint: { zh: '消耗 5 体力 · 依据世界已测绘节点数恢复理智并略微提升雪原流民好感', en: '-5 Stamina · Sanity recovery scales with charted nodes' },
        staminaCost: 5,
        resolve: (_state, world) => {
          const chartedCount = world ? Object.keys(world.chartedNodes).length : 1;
          const sanGain = chartedCount >= 5 ? 10 : 6;
          return {
            narrative: {
              zh: `你对照已知的 ${chartedCount} 处测绘地标理清了周边风向，还在石桩根部摸到一块前人磨刃留下的[[磨刀石]]碎块。`,
              en: `Cross-checking ${chartedCount} charted landmarks clears your sense of direction, and you unearth a stray [[Whetstone]] at the plinth.`,
            },
            sanityDelta: sanGain,
            addItems: chartedCount >= 4 ? ['whetstone'] : undefined,
            factionReputationDelta: { faction: 'wanderers', delta: 3 },
          };
        },
      },
      {
        id: 'v3_exp_milepost_pass',
        label: { zh: '顺着最新的刻痕方向继续前行', en: 'Follow the freshest arrow onward' },
        effect: {
          narrative: {
            zh: '你没有过多耽搁，踩着前人留下的淡淡雪印朝北走去。',
            en: 'Without lingering, you follow the faint bootprints north.',
          },
        },
      },
    ],
  },

  // 5. 翻倒的邮政雪橇
  {
    id: 'v3_exp_abandoned_sled',
    arc: 'wilds_v3',
    v3Category: 'exploration',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '斜插雪堆的翻倒雪橇', en: 'Overturned Supply Sled' },
    description: {
      zh: '一架断了单侧滑撬的木雪橇斜插在雪坡下，帆布绑带冻得如铁条般僵硬，缝隙里露出一角铜扣与几支被雪压弯的旧箭杆。',
      en: 'A single-runner wooden sled juts from a snowbank, its canvas straps frozen iron-hard over brass clasps and snapped arrows.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['forest', 'blizzard', 'combat'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'howling_ridge', 'blizzard_pass'],
    },
    choices: [
      {
        id: 'v3_exp_sled_pry',
        label: { zh: '用工具或蛮力撬开冻住的货箱扣', en: 'Force open the frozen cargo straps' },
        hint: { zh: '消耗 8 体力 · 随机获得工具/补给或金币', en: '-8 Stamina · Random salvage from sled' },
        staminaCost: 8,
        effect: {
          narrative: {
            zh: '随着帆布撕裂声，你在雪橇暗格里摸出几件尚能派上用场的旧物。',
            en: 'Canvas tears in the frost, revealing intact salvage wedged inside the frame.',
          },
          rewardPool: {
            rolls: 1,
            entries: [
              { weight: 35, itemId: 'field_bandage', goldDelta: 4 },
              { weight: 30, itemId: 'whetstone', goldDelta: 3 },
              { weight: 20, itemId: 'pine_torch' },
              { weight: 15, itemId: 'stamina_tonic' },
            ],
          },
        },
      },
      {
        id: 'v3_exp_sled_ember_melt',
        label: { zh: '用火源烘软冻带，完整取下暗袋物品', en: 'Warm the straps with fire for clean salvage' },
        hint: { zh: '消耗火源 1 点耐久 · +战地绷带、废铁零件、6 金币', en: 'Costs 1 Fire Durability · +Field Bandage, +Scrap Metal, +6 Gold' },
        condition: { requireFireSourceDurability: 1 },
        effect: {
          narrative: {
            zh: '火光烘干了冰壳，你毫发无损地拆开内衬暗袋，把完好的医疗包与零钱收妥。',
            en: 'Heat softens the frozen canvas; you recover intact medical wraps and coin without tearing a stitch.',
          },
          consumeFireDurability: 1,
          addItems: ['field_bandage', 'scrap_metal'],
          goldDelta: 6,
        },
      },
      {
        id: 'v3_exp_sled_leave',
        label: { zh: '雪坡积雪不稳，绕开翻车点', en: 'Avoid the unstable drift and move on' },
        effect: {
          narrative: {
            zh: '你警惕地避开上方悬雪，贴着岩壁绕过了那架破雪橇。',
            en: 'Eyeing the overhanging snow, you skirt wide around the wrecked sled.',
          },
        },
      },
    ],
  },

  // 6. 迎风鸣唱的冰柱廊
  {
    id: 'v3_exp_singing_icicles',
    arc: 'wilds_v3',
    v3Category: 'exploration',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '迎风鸣唱的悬垂冰柱廊', en: 'Wind-Chanting Icicle Gallery' },
    description: {
      zh: '岩壁凹槽悬满数丈长的透明冰凌，穿堂风吹过管状冰隙时竟发出近乎圣咏的清越长音。空气清冷得近乎透明，令人一时分不清这是自然的巧合还是某座古老风琴的残骸。',
      en: 'Translucent icicles hang like organ pipes beneath an overhang, humming clear harmonic chords as wind threads the hollow ice.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['blizzard', 'frostborn', 'flower', 'forest'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 2, cooldownTurns: 4 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['frost_gorge', 'howling_ridge', 'elk_glade'],
    },
    choices: [
      {
        id: 'v3_exp_icicles_frost_needle',
        label: { zh: '以「霜针术」拨动冰柱共鸣', en: 'Pluck the ice chords with [Frost Needle]' },
        hint: { zh: '需掌握霜针术 · 消耗 4 法力 · +12 法力、+10 理智、霜裔声誉 +3', en: 'Requires Frost Needle · -4 Mana · +12 Mana, +10 Sanity, Frostborn +3' },
        manaCost: 4,
        condition: { requiredSpellsAny: ['frost_needle'] },
        effect: {
          narrative: {
            zh: '细微寒晶震落一串清澈音阶，共鸣的冰灵力反过来涌入你的经脉，连周遭的风暴都仿佛顺服了一瞬。',
            en: 'Crystalline notes ring through the canyon, returning a surge of pure arcane frost to your veins.',
          },
          manaDelta: 12,
          sanityDelta: 10,
          factionReputationDelta: { faction: 'frost_kin', delta: 3 },
        },
      },
      {
        id: 'v3_exp_icicles_listen',
        label: { zh: '闭目静听片刻风琴般的冰鸣', en: 'Close your eyes and listen to the ice chords' },
        hint: { zh: '消耗 3 体力 · +8 理智、+5 法力', en: '-3 Stamina · +8 Sanity, +5 Mana' },
        staminaCost: 3,
        effect: {
          narrative: {
            zh: '空灵的嗡鸣涤净了耳边杂音，你静静站了一会儿，心神重新安定下来。',
            en: 'The pure resonance washes away lingering dread, steadying breath and spirit.',
          },
          sanityDelta: 8,
          manaDelta: 5,
        },
      },
      {
        id: 'v3_exp_icicles_shatter',
        label: { zh: '敲断细冰柱看看里面是否冻着东西', en: 'Snap a hollow icicle to inspect its core' },
        hint: { zh: '消耗 6 体力 · 随机发现蓝浆果或被冰屑划伤', en: '-6 Stamina · Random find or minor frost cut' },
        staminaCost: 6,
        resolve: (_state, _world, rng = Math.random) => {
          if (normalizeUnitRoll(rng) < 0.65) {
            return {
              narrative: {
                zh: '清脆碎裂声里，一枚被冻住的[[蓝浆果]]连同碎冰滚进你的掌心。',
                en: 'Frost shatters cleanly, dropping a preserved [[Blue Berry]] into your palm.',
              },
              addItems: ['blue_berry'],
            };
          }
          return {
            narrative: {
              zh: '整排冰凌连锁崩落，飞溅的冰茬划破脸颊，风声立刻恢复成刺耳呼啸。',
              en: 'A chain of icicles snaps overhead, nicking your cheek as the music dies.',
            },
            hpDelta: -3,
            sanityDelta: -3,
          };
        },
      },
    ],
  },

  // 7. 烧焦的瞭望哨亭
  {
    id: 'v3_exp_charred_watchbox',
    arc: 'wilds_v3',
    v3Category: 'exploration',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '雷劈烧焦的木制哨亭', en: 'Charred Signal Watchbox' },
    description: {
      zh: '半截焦黑木柱撑着歪斜屋顶，像是多年前遭过雷火。壁炉灰堆里插着半把锈铁钩，墙板背面用木炭记着几行值守班次与天气符号。',
      en: 'Blackened timber beams hold a sagging watchbox roof. Charcoal weather symbols and shift logs cover the inner planks.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'shelter', 'main', 'blade'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['bone_cairn', 'hunter_cabin', 'whisper_rift'],
    },
    choices: [
      {
        id: 'v3_exp_watchbox_charcoal',
        label: { zh: '细读墙板上的旧气象符号并辨识风口', en: 'Study the charcoal weather log on the wall' },
        hint: { zh: '消耗 4 体力 · 天气转晴（Clear） · +6 理智', en: '-4 Stamina · Weather becomes Clear · +6 Sanity' },
        staminaCost: 4,
        declaredMemoryFlags: ['v3_m_watchbox_weather'],
        effect: {
          narrative: {
            zh: '你按老哨兵留下的云纹对照天色，沿着下风口绕过乱流，眼前风雾果然散开一片清朗天光。',
            en: 'Reading the old wind-charts, you slip into a sheltered lee where the skies open to crisp clear air.',
          },
          setWeather: 'Clear',
          sanityDelta: 6,
          addMemory: { flag: 'v3_m_watchbox_weather', label: { zh: '借哨亭风志寻得晴路', en: 'Found Clear Passage via Watchbox Log' } },
        },
      },
      {
        id: 'v3_exp_watchbox_hearth',
        label: { zh: '翻找焦灰堆里的金属件', en: 'Sift through the cold hearth ashes' },
        hint: { zh: '消耗 6 体力 · +废铁零件、+磨刀石（概率）', en: '-6 Stamina · +Scrap Metal, chance for Whetstone' },
        staminaCost: 6,
        effect: {
          narrative: {
            zh: '你在冷透的炭灰下拨出仍完整的五金残件。',
            en: 'Beneath the cold soot you salvage usable ironware.',
          },
          rewardPool: {
            rolls: 1,
            entries: [
              { weight: 55, itemId: 'scrap_metal', goldDelta: 4 },
              { weight: 45, itemId: 'whetstone' },
            ],
          },
        },
      },
      {
        id: 'v3_exp_watchbox_leave',
        label: { zh: '只避风歇息半刻便离开', en: 'Pause briefly out of the wind and depart' },
        effect: {
          narrative: {
            zh: '焦木的气味令人鼻酸，你抖落肩上积雪走出了哨亭。',
            en: 'The smell of wet charcoal lingers as you step back into the snow.',
          },
        },
      },
    ],
  },

  // 8. 绕圈的雪狐足迹
  {
    id: 'v3_exp_fox_tracks',
    arc: 'wilds_v3',
    v3Category: 'exploration',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '绕着树根打转的雪狐足迹', en: 'Circling Snow-Fox Tracks' },
    description: {
      zh: '雪地上印着一串梅花般的轻巧爪印，在枯松下绕了个圈后笔直通向一处石隙。一只耳朵缺了个小口的白狐正探头打量你，尾巴尖蓬松得像一团刚落下的新雪。',
      en: 'Delicate fox prints loop around a pine before vanishing under a boulder. A notch-eared white fox peeks out, tail puffed like fresh snow.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'shelter', 'boss_elk'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'elk_glade', 'hunter_cabin'],
    },
    choices: [
      {
        id: 'v3_exp_fox_feed',
        label: { zh: '留下一枚红浆果或黄浆果给小狐狸', en: 'Leave a Red or Yellow Berry for the fox' },
        hint: { zh: '消耗 1 份红/黄浆果 · 获得【轻盈祝福】· 林野古灵声誉 +6 · +6 理智', en: 'Costs 1 Red/Yellow Berry · Gain [Nimble] · Wild Spirits +6 · +6 Sanity' },
        condition: {
          requiredItemGroup: {
            itemIds: ['red_berry', 'yellow_berry'],
            totalQuantity: 1,
            label: { zh: '红或黄浆果', en: 'Red or Yellow Berry' },
          },
        },
        effect: {
          narrative: {
            zh: '白狐谨慎嗅了嗅浆果，叼起来冲你轻摇尾巴，随即一溜烟钻进林间——你踏出下一步时，身形竟也跟着轻快了许多。',
            en: 'The white fox sniffs the berry, wags its brush once, and vanishes—leaving a buoyant lightness in your stride.',
          },
          removeItemGroup: { itemIds: ['red_berry', 'yellow_berry'], totalQuantity: 1 },
          addModifierId: 'nimble',
          factionReputationDelta: { faction: 'wild_spirits', delta: 6 },
          sanityDelta: 6,
        },
      },
      {
        id: 'v3_exp_fox_follow',
        label: { zh: '放轻脚步顺着狐迹去石隙看看', en: 'Follow the tracks quietly to the stone crevice' },
        hint: { zh: '消耗 5 体力 · 随机发现狐狸囤货或扑空', en: '-5 Stamina · Chance for stashed food' },
        staminaCost: 5,
        resolve: (_state, _world, rng = Math.random) => {
          if (normalizeUnitRoll(rng) < 0.7) {
            return {
              narrative: {
                zh: '白狐早已跑远，石隙深处留着半块风干野肉和两枚[[黄浆果]]。',
                en: 'The fox has slipped away, leaving a dried cut of [[Raw Meat]] and berries in its hollow.',
              },
              addItems: ['raw_meat'],
            };
          }
          return {
            narrative: {
              zh: '石隙另一头通向陡坡外，白狐在十丈外回望了你一眼，似乎在笑你慢了一拍。',
              en: 'The crevice exits onto an empty ridge; the fox glances back from afar as if amused.',
            },
            sanityDelta: 2,
          };
        },
      },
      {
        id: 'v3_exp_fox_wave',
        label: { zh: '站在原地不打扰它，继续赶路', en: 'Keep your distance and walk on' },
        effect: {
          narrative: {
            zh: '白狐目送你沿着雪径远去，冰冷的森林也显得温和了些许。',
            en: 'The small creature watches you depart, lending a brief warmth to the silent woods.',
          },
          sanityDelta: 3,
        },
      },
    ],
  },

  // 9. 半塌腐木独木桥
  {
    id: 'v3_exp_sunken_footbridge',
    arc: 'wilds_v3',
    v3Category: 'exploration',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '冰涧上的半塌独木桥', en: 'Half-Collapsed Ravine Footbridge' },
    description: {
      zh: '一根覆满白霜的巨木横跨在黑水冰涧上方，对岸挂着半截猎人遗落的皮包，木梁中段已经发黑开裂，踩上去随时会嘎吱作响。',
      en: 'A frost-slick log spans a black-water ravine. Half a hunter’s satchel dangles from the far post, though the timber groans ominously.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['fog', 'mushroom', 'forest'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 2, cooldownTurns: 4 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['mist_hollow', 'fungal_bog', 'elk_glade'],
    },
    choices: [
      {
        id: 'v3_exp_bridge_compass',
        label: { zh: '借「裂纹罗盘」寻得下游浅滩绕行取包', en: 'Use [Cracked Compass] to find a safe ford' },
        hint: { zh: '需裂纹罗盘 · 消耗 4 体力 · 稳妥获战地绷带与 7 金币', en: 'Requires Cracked Compass · -4 Stamina · +Field Bandage & +7 Gold' },
        staminaCost: 4,
        condition: { requiredItemsAny: ['cracked_compass'] },
        effect: {
          narrative: {
            zh: '你沿着罗盘偏转指向的岩石走过浅滩，稳稳取下对岸皮包里的伤药与硬币。',
            en: 'Following your compass bearings downstream, you ford safely and claim the satchel’s supplies.',
          },
          addItems: ['field_bandage'],
          goldDelta: 7,
        },
      },
      {
        id: 'v3_exp_bridge_risk',
        label: { zh: '贴低重心试探走过独木桥', en: 'Creep low across the slick timber' },
        hint: { zh: '消耗 7 体力 · 70% 成功获补给，30% 滑落受伤', en: '-7 Stamina · 70% stash reward, 30% fall damage' },
        staminaCost: 7,
        resolve: (_state, _world, rng = Math.random) => {
          if (normalizeUnitRoll(rng) < 0.7) {
            return {
              narrative: {
                zh: '木梁危险地沉了半寸却没有折断，你一把抓过对岸皮包，里面装着[[精力药剂]]与几枚铜币！',
                en: 'The timber groans but holds! You snag a [[Stamina Tonic]] and 5 Gold from the dangling bag.',
              },
              addItems: ['stamina_tonic'],
              goldDelta: 5,
            };
          }
          return {
            narrative: {
              zh: '脚底冰壳打滑，你一脚踩进刺骨浅涧，好不容易抓着树根爬回岸边，小腿已擦破渗血。',
              en: 'Frost shears beneath your boot; you plunge knee-deep into freezing water before hauling yourself out.',
            },
            hpDelta: -4,
            inflictStatuses: ['bleeding'],
          };
        },
      },
      {
        id: 'v3_exp_bridge_detour',
        label: { zh: '不冒险踩桥，沿着涧边稳妥绕行', en: 'Skip the rotten log and keep along the bank' },
        effect: {
          narrative: {
            zh: '在荒野里，保住双腿比半只皮包更值钱。你稳稳绕过了冰涧。',
            en: 'Two dry boots beat an unknown pouch out here. You keep safely to the bank.',
          },
        },
      },
    ],
  },

  // 10. 挂满空灯笼的松树
  {
    id: 'v3_exp_lantern_grave',
    arc: 'wilds_v3',
    v3Category: 'exploration',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '挂满熄灭灯笼的墓松', en: 'Pine Hung with Dead Lanterns' },
    description: {
      zh: '一棵苍老冷杉的低枝上密密麻麻悬着十几盏铜壳风灯，灯芯早已燃尽，灯壁上却细细刻着不同的姓名与出发年份——那是失踪者同行留下的归途路标。',
      en: 'A gnarled fir bears a dozen brass lanterns with burnt-out wicks, each etched with a traveler’s name and departure year—waymarkers left for those who never returned.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'main', 'darkkin'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['bone_cairn', 'old_altar', 'whisper_rift'],
    },
    choices: [
      {
        id: 'v3_exp_lantern_light',
        label: { zh: '借随身火源重新点亮其中一盏铜灯', en: 'Relight one of the dead brass lanterns' },
        hint: { zh: '消耗火源 1 点耐久 · +16 理智 · 获得【庇护祝福】· 流民声誉 +6', en: 'Costs 1 Fire Durability · +16 Sanity · Gain [Ward] · Wanderers +6' },
        declaredMemoryFlags: ['v3_m_lantern_lit'],
        condition: { requireFireSourceDurability: 1 },
        effect: {
          narrative: {
            zh: '暖黄火苗在铜框里重新亮起，风雪瞬间被隔在微光之外。你仿佛看见无数素未谋面的同行者在暗处微微颔首，一份护佑落上肩头。',
            en: 'A warm flame catches inside the brass cage. Quiet gratitude ripples through the dark, wrapping you in calm resolve.',
          },
          consumeFireDurability: 1,
          sanityDelta: 16,
          addModifierId: 'ward',
          factionReputationDelta: { faction: 'wanderers', delta: 6 },
          addMemory: { flag: 'v3_m_lantern_lit', label: { zh: '为墓松重燃一盏归途灯', en: 'Relit a Wayfarer Lantern on the Memorial Pine' } },
        },
      },
      {
        id: 'v3_exp_lantern_loot',
        label: { zh: '取下几盏无主铜灯的零件与油余', en: 'Salvage brass scraps from the dead lanterns' },
        hint: { zh: '消耗 4 体力 · 理智 -5 · +废铁零件、+7 金币', en: '-4 Stamina · -5 Sanity · +Scrap Metal, +7 Gold' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '死者已不需要照明。你卸下两盏破损灯座与残余铜币，风声穿过空枝时响得像一声轻叹。',
            en: 'The dead need no lamplight. You pocket brass fittings and tarnished coins as the branches sigh overhead.',
          },
          sanityDelta: -5,
          addItems: ['scrap_metal'],
          goldDelta: 7,
        },
      },
      {
        id: 'v3_exp_lantern_bow',
        label: { zh: '默念几行名字，静静鞠躬离开', en: 'Read a few names quietly and move on' },
        effect: {
          narrative: {
            zh: '你轻轻拂去铜壳上的霜花，继续朝着前方走去。',
            en: 'You brush rime from the nearest lantern and continue up the trail.',
          },
          sanityDelta: 3,
        },
      },
    ],
  },

  // 11. 回声排水暗渠
  {
    id: 'v3_exp_echoing_culvert',
    arc: 'wilds_v3',
    v3Category: 'exploration',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '积冰堵塞的石砌暗渠', en: 'Echoing Frost Culvert' },
    description: {
      zh: '荒废古道下方露出一道齐腰高的黑石暗渠，冻水在最深处嘀嗒作响。奇怪的是，你在渠口咳嗽一声，两秒后传回来的回音却像是一句轻声的「……谁？」。',
      en: 'An old stone culvert opens beneath the trail. Water drips inside, yet when you clear your throat, the echo returns two seconds later sounding suspiciously like "...who?"',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'mushroom', 'darkkin'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['bone_cairn', 'old_altar', 'fungal_bog'],
    },
    choices: [
      {
        id: 'v3_exp_culvert_reach',
        label: { zh: '伸手摸索暗渠内侧的石台', en: 'Reach into the culvert ledge' },
        hint: { zh: '消耗 6 体力 · 随机获得蘑菇/金币或沾染寒湿延迟发作', en: '-6 Stamina · Random find or delayed frost fever' },
        staminaCost: 6,
        resolve: (_state, _world, rng = Math.random) => {
          const r = normalizeUnitRoll(rng);
          if (r < 0.65) {
            return {
              narrative: {
                zh: '湿冷的石台上竟长着几朵[[奶白蘑菇]]，旁边压着几枚生锈银币。',
                en: 'Along the damp stone ledge grow [[Milkcap Mushrooms]] beside tarnished coins.',
              },
              addItems: ['milk_mushroom'],
              goldDelta: 4,
            };
          }
          return {
            narrative: {
              zh: '冰水瞬间淹没了袖口，渠底空无一物，刺骨湿寒却顺着腕脉缠了上来（寒意将在数步后发作）。',
              en: 'Freezing water soaks your sleeve with nothing inside—a deep chill settles into your bones.',
            },
            hpDelta: -2,
            scheduleDelayedEvent: {
              eventId: 'v3_cri_delayed_frost_fever',
              delayActions: 2,
              sourceNote: { zh: '探入冰冷暗渠染上的湿寒', en: 'Chill caught in the frost culvert' },
            },
          };
        },
      },
      {
        id: 'v3_exp_culvert_answer_low_sanity',
        label: { zh: '对着暗渠回问一句：「是我，借过。」', en: 'Call back into the culvert: "Just passing through."' },
        hint: { zh: '消耗 3 体力 · +6 法力 · +暗裔低语庭声誉 +3 · 荒野呼唤 +3', en: '-3 Stamina · +6 Mana · Darkkin +3 · Wilds Call +3' },
        staminaCost: 3,
        condition: { maxSanity: 40, hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '暗渠深处传来一声满足的低笑，一股微凉的魔力顺着黑石缝吹拂而出，随即归于死寂。',
            en: 'A faint chuckle answers from the dark, puffing cool arcane vapor across your boots before falling silent.',
          },
          manaDelta: 6,
          factionReputationDelta: { faction: 'darkkin_court', delta: 3 },
          wildsCallDelta: 3,
        },
      },
      {
        id: 'v3_exp_culvert_leave',
        label: { zh: '不理会回声，迈步越过暗渠口', en: 'Ignore the echo and step past' },
        effect: {
          narrative: {
            zh: '回声终究只是风与石洞玩的把戏。你头也不回地离开。',
            en: 'Tricks of wind and stone. You leave the culvert behind.',
          },
        },
      },
    ],
  },

  // 12. 兽群盐渍空地
  {
    id: 'v3_exp_salt_lick_clearing',
    arc: 'wilds_v3',
    v3Category: 'exploration',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '冻岩下的林间盐渍空地', en: 'Forest Salt-Lick Clearing' },
    description: {
      zh: '一片背风岩壁渗出灰白盐霜，四周雪面踏满麋鹿、野猪与山兔交错的蹄印。此刻空地暂时寂静，唯有几根挂着霜花的松枝在微风中轻晃。',
      en: 'Mineral salt frosts a sheltered rock face ringed by overlapping deer, boar, and hare tracks. For now, the clearing lies quiet.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'hunt', 'boss_elk'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 2, cooldownTurns: 4 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'elk_glade'],
    },
    choices: [
      {
        id: 'v3_exp_salt_kael_track',
        label: { zh: '与凯德一同辨认新蹄印并设下简易套环', en: 'Have Kael read the fresh tracks and harvest game' },
        hint: { zh: '需凯德同行 · 消耗 6 体力 · +生肉×1、+3 金币', en: 'Requires Kael · -6 Stamina · +Raw Meat, +3 Gold' },
        staminaCost: 6,
        condition: { requiredCompanionNpcId: 'kael' },
        effect: {
          narrative: {
            zh: '凯德一眼挑出最晚留下的兽踪，没费多少周折便在不远处拾回一只冻僵的野兔肉块。',
            en: 'Kael traces the freshest tracks and swiftly returns with a clean cut of game.',
          },
          addItems: ['raw_meat'],
          goldDelta: 3,
        },
      },
      {
        id: 'v3_exp_salt_scrape',
        label: { zh: '收集岩壁盐霜与周边干草备作口粮辅料', en: 'Gather rock salt and dry herbs along the rim' },
        hint: { zh: '消耗 5 体力 · +黄浆果、+4 饱食', en: '-5 Stamina · +Yellow Berry, +4 Satiety' },
        staminaCost: 5,
        effect: {
          narrative: {
            zh: '咸苦的矿盐提神醒脑，你又在岩石背阴面摘了几枚甜润的[[黄浆果]]。',
            en: 'A pinch of mineral salt restores focus while you pocket [[Yellow Berries]] from the lee.',
          },
          addItems: ['yellow_berry'],
          satietyDelta: 4,
        },
      },
      {
        id: 'v3_exp_salt_observe',
        label: { zh: '静立片刻感受林野呼吸，不做打扰', en: 'Stand quietly and respect the clearing' },
        hint: { zh: '+5 理智 · 林野古灵声誉 +3', en: '+5 Sanity · Wild Spirits +3' },
        effect: {
          narrative: {
            zh: '阳光透过高松洒在白盐岩上，林间难得的宁静抚平了急躁。',
            en: 'Pale sunlight warms the salt rock; the peaceful clearing quiets your pulse.',
          },
          sanityDelta: 5,
          factionReputationDelta: { faction: 'wild_spirits', delta: 3 },
        },
      },
    ],
  },

  // 13. 歪斜的石日晷
  {
    id: 'v3_exp_tilted_sundial',
    arc: 'wilds_v3',
    v3Category: 'exploration',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '刻着双圈星图的石日晷', en: 'Tilted Twin-Ring Sundial' },
    description: {
      zh: '废墟广场中央立着一架半倾的青石日晷，晷盘却刻着两套彼此错位的日影刻度。即使没有太阳穿透浓雾，铜指针依然投下了一道淡淡的影子。',
      en: 'A crooked stone sundial bears two mismatched hour rings. Even beneath fog with no sun overhead, its bronze gnomon casts a faint shadow.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'main', 'darkkin'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['old_altar', 'whisper_rift', 'bone_cairn'],
    },
    choices: [
      {
        id: 'v3_exp_sundial_align',
        label: { zh: '以清醒神智校准双环晷盘刻度', en: 'Align the twin rings with lucid precision' },
        hint: { zh: '需理智 >= 60 · 消耗 6 体力 · +10 法力、+10 理智、铭记星刻', en: 'Sanity >= 60 · -6 Stamina · +10 Mana, +10 Sanity' },
        staminaCost: 6,
        declaredMemoryFlags: ['v3_m_sundial_aligned'],
        condition: { minSanity: 60 },
        effect: {
          narrative: {
            zh: '铜环咔哒一声咬合到位，晷底石匣弹开，一股清冽魔力流过指尖——这片荒野的四季似乎曾被人强行锁死在冬季。',
            en: 'The bronze ring locks into alignment, releasing crisp arcane energy—as though these wilds were once frozen into eternal winter.',
          },
          manaDelta: 10,
          sanityDelta: 10,
          addMemory: { flag: 'v3_m_sundial_aligned', label: { zh: '校准双环石日晷', en: 'Aligned the Twin-Ring Sundial' } },
        },
      },
      {
        id: 'v3_exp_sundial_shadow_low',
        label: { zh: '伸手触碰那道没有光源的影子', en: 'Touch the shadow cast without a sun' },
        hint: { zh: '消耗 4 体力 · +15 法力 · 理智 -7 · 荒野呼唤 +4', en: '-4 Stamina · +15 Mana · -7 Sanity · Wilds Call +4' },
        staminaCost: 4,
        condition: { maxSanity: 40, hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '影子冰凉如水银，顺着掌纹缠绕而上，在你的法力池里注入森然寒辉。',
            en: 'The sunless shadow feels like cold mercury, flooding your mind with chill arcane current.',
          },
          manaDelta: 15,
          sanityDelta: -7,
          wildsCallDelta: 4,
        },
      },
      {
        id: 'v3_exp_sundial_leave',
        label: { zh: '记录时间在此停滞的怪象后离开', en: 'Note the frozen shadow and step away' },
        effect: {
          narrative: {
            zh: '你没有去拨动古老石盘，沿着碎石台阶继续前进。',
            en: 'Leaving the twin rings untouched, you descend the frostbitten steps.',
          },
        },
      },
    ],
  },

  // 14. 挂着骨风铃的破棚屋
  {
    id: 'v3_exp_wind_chime_shack',
    arc: 'wilds_v3',
    v3Category: 'exploration',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    providesStaminaRecovery: true,
    title: { zh: '檐下悬着骨风铃的木棚', en: 'Bone-Chime Timber Shack' },
    description: {
      zh: '三面木板拼起的避风棚屋斜靠在岩壁下，屋檐吊着一串洁白兽骨磨成的风铃。每当有兽群靠近风铃便会轻响预警，屋里留着干爽的松针铺位。',
      en: 'A lean-to timber shack hugs the cliffside, bone wind-chimes dangling from the eaves to warn of prowling beasts. Dry pine needles carpet the floor.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['shelter', 'fog', 'blizzard'],
    repeatPolicy: { scope: 'limited_per_run', maxPerRun: 2, cooldownTurns: 4 },
    priority: 1,
    trigger: {
      allowedNodeIds: ['hunter_cabin', 'mist_hollow', 'howling_ridge'],
    },
    choices: [
      {
        id: 'v3_exp_shack_rest',
        label: { zh: '在干松针铺位上小憩恢复体力', en: 'Rest briefly on the dry pine needles' },
        hint: { zh: '不耗体力 · +22 体力、+4 理智、-3 饱食（低理智无法入睡改以静坐）', en: '0 Stamina · +22 Stamina, +4 Sanity, -3 Satiety' },
        isSleepAction: true,
        condition: { minSanity: RESOURCE_CONFIG.lowSanityThreshold },
        effect: {
          narrative: {
            zh: '骨风铃清脆地轻晃着替你望风，你在难得的安宁里小睡了一会儿。',
            en: 'Bone chimes keep gentle watch overhead while you steal a restorative nap.',
          },
          staminaDelta: 22,
          sanityDelta: 4,
          satietyDelta: -3,
        },
      },
      {
        id: 'v3_exp_shack_meditate',
        label: { zh: '靠着木柱闭目养神（清醒小憩）', en: 'Sit awake against the timber wall to catch your breath' },
        hint: { zh: '不耗体力 · +12 体力、-2 饱食（任何理智可用）', en: '0 Stamina · +12 Stamina, -2 Satiety' },
        effect: {
          narrative: {
            zh: '即便不敢深睡，背风棚屋依然替你挡住了大半风刀，酸胀的小腿松缓下来。',
            en: 'Even without sleep, the dry shelter takes the edge off the gale and eases your legs.',
          },
          staminaDelta: 12,
          satietyDelta: -2,
        },
      },
      {
        id: 'v3_exp_shack_check',
        label: { zh: '搜查木棚角落的干草堆', en: 'Check the corner straw pile' },
        hint: { zh: '消耗 4 体力 · 随机翻出绷带、块根或几枚金币', en: '-4 Stamina · Random bandage, tuber, or coins' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '你在干草深处摸到了先前住客落下的零碎物件。',
            en: 'Hidden beneath the dry straw are scraps left by an earlier traveler.',
          },
          rewardPool: {
            rolls: 1,
            entries: [
              { weight: 40, itemId: 'unknown_tuber', goldDelta: 3 },
              { weight: 35, itemId: 'field_bandage' },
              { weight: 25, goldDelta: 7 },
            ],
          },
        },
      },
    ],
  },

  // 15. 黑曜石残卷龛 (Batch 4)
  {
    id: 'v3_exp_obsidian_archive',
    arc: 'wilds_v3',
    v3Category: 'exploration',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '黑曜石拱柱下的残卷石龛', en: 'Obsidian Wall Archive Niche' },
    description: {
      zh: '半埋冰层的黑曜石回廊壁面上凿出一排防水石龛，里面塞满封蜡铜管。多数铜管里只有化作黑灰的旧纸，少数几根还封存着荒野早年的手抄笔记。',
      en: 'A row of waterproof niches in the obsidian colonnade holds wax-sealed brass tubes—most reduced to black ash, a few preserving early wilds chronicles.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'darkkin', 'flower'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['old_altar', 'dark_cloister'],
    },
    choices: [
      {
        id: 'v3_exp_archive_decipher',
        label: { zh: '细心拆开未腐铜管阅读早年记录', en: 'Carefully unseal an intact brass tube and read' },
        hint: { zh: '需理智 >= 50 · 消耗 5 体力 · +10 法力 · 铭记古史碎片', en: 'Sanity >= 50 · -5 Stamina · +10 Mana · History memory' },
        staminaCost: 5,
        declaredMemoryFlags: ['v3_m_obsidian_archive'],
        condition: { minSanity: 50 },
        effect: {
          narrative: {
            zh: '泛黄羊皮纸画着一张早已不存在的春季谷地草图——原来这片冰原并非自古就如此酷寒。你借残卷领悟了些许法力共鸣。',
            en: 'Yellowed parchment sketches a vanished spring valley—these wilds were not always bound in eternal ice.',
          },
          manaDelta: 10,
          sanityDelta: 4,
          addMemory: { flag: 'v3_m_obsidian_archive', label: { zh: '读过黑曜石石龛里的早年手卷', en: 'Read Early Chronicles in the Obsidian Niche' } },
        },
      },
      {
        id: 'v3_exp_archive_loot',
        label: { zh: '搜捡石龛角落散落的铜管零件与灵泉残瓶', en: 'Check the lower niches for salvage' },
        hint: { zh: '消耗 4 体力 · +灵泉药剂或秘银锻石（随机）', en: '-4 Stamina · Random Mana Elixir or Forge Stone' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '你在底层石龛摸到了先前学者遗落的小瓶与铁石。',
            en: 'In a dry lower niche you recover intact scholar salvage.',
          },
          rewardPool: {
            rolls: 1,
            entries: [
              { weight: 65, itemId: 'mana_elixir' },
              { weight: 35, itemId: 'enhance_stone' },
            ],
          },
        },
      },
      {
        id: 'v3_exp_archive_leave',
        label: { zh: '合拢石龛继续沿黑曜石柱前行', en: 'Leave the stone archive and walk on' },
        effect: {
          narrative: {
            zh: '回廊寒风吹拂石壁，你静静走过那排沉默铜管。',
            en: 'Cold air hums down the colonnade as you leave the niches behind.',
          },
        },
      },
    ],
  },

  // 16. 冻结的罗盘阵 (Batch 4)
  {
    id: 'v3_exp_frozen_compass_circle',
    arc: 'wilds_v3',
    v3Category: 'exploration',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '雪脊上围成圆环的十几个旧罗盘', en: 'Frozen Circle of Brass Compasses' },
    description: {
      zh: '平整冰岩上整整齐齐摆着十几枚碎裂铜罗盘，排成一个直径五步的圆。所有指针居然不再指北，而是齐刷刷指向同一个方向——荒野核心所在。',
      en: 'A dozen cracked brass compasses form a neat ring on smooth ice. None point north anymore—every needle locks dead toward the Heart of the Wilds.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['main', 'blizzard', 'combat', 'blade'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['whisper_rift', 'howling_ridge'],
    },
    choices: [
      {
        id: 'v3_exp_compass_align',
        label: { zh: '把自己的「裂纹罗盘」放进圆环中心校准', en: 'Set your [Cracked Compass] in the center to calibrate' },
        hint: { zh: '需裂纹罗盘 · +10 理智 · +8 体力（不再走冤枉路）', en: 'Requires Cracked Compass · +10 Sanity, +8 Stamina' },
        condition: { requiredItemsAny: ['cracked_compass'] },
        effect: {
          narrative: {
            zh: '指针轻轻震颤两下重新归正，你也彻底看清了前方风脊的真实朝向。',
            en: 'Your needle steadies in harmony with the ring, clearing your bearings across the storm ridge.',
          },
          sanityDelta: 10,
          staminaDelta: 8,
        },
      },
      {
        id: 'v3_exp_compass_take',
        label: { zh: '拾起外圈一枚完好度尚可的旧罗盘', en: 'Pick up a workable compass from the outer edge' },
        hint: { zh: '消耗 4 体力 · +裂纹罗盘 · 理智 -3', en: '-4 Stamina · +Cracked Compass · -3 Sanity' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '圆环缺了一角，但手中这枚[[裂纹罗盘]]的指针依旧执拗地指向北方深处。',
            en: 'The circle loses one piece, yet your new [[Cracked Compass]] still holds a stubborn bearing.',
          },
          addItems: ['cracked_compass'],
          sanityDelta: -3,
        },
      },
      {
        id: 'v3_exp_compass_leave',
        label: { zh: '不破坏这奇异罗盘阵，记下指针方向离开', en: 'Note the bearing and leave the circle whole' },
        effect: {
          narrative: {
            zh: '你顺着十余枚铜针共同指明的方向迈步向前。',
            en: 'You follow the shared bearing pointed out by a dozen silent needles.',
          },
          sanityDelta: 3,
        },
      },
    ],
  },

  // 17. 极光下的静默雪脊 (Batch 4 — 温暖与希望时刻)
  {
    id: 'v3_exp_auroral_ridge',
    arc: 'wilds_v3',
    v3Category: 'exploration',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    providesStaminaRecovery: true,
    title: { zh: '云隙破开时的极光雪脊', en: 'Silent Auroral Ridge' },
    description: {
      zh: '压顶铅云毫无征兆地撕开一道天窗，淡绿与微紫的极光无声垂落在群峰之间。暴风暂时收敛爪牙，整片冰雪大地泛出温柔的珍珠微光。',
      en: 'Heavy storm clouds tear open above, spilling ribbons of emerald and violet aurora across the peaks. Even the gale pauses in awe.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['blizzard', 'forest', 'combat', 'flower'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['howling_ridge', 'blizzard_pass', 'elk_glade'],
    },
    choices: [
      {
        id: 'v3_exp_aurora_breathe',
        label: { zh: '驻足仰望极光，趁风暴停歇调匀呼吸', en: 'Pause beneath the aurora to catch your breath' },
        hint: { zh: '不耗体力 · +14 理智、+12 体力、+8 法力 · 天气转晴', en: '0 Stamina · +14 Sanity, +12 Stamina, +8 Mana · Weather -> Clear' },
        effect: {
          narrative: {
            zh: '极光静静流淌过你冰凉的眉眼。这一刻荒野既不低语也不索命，只是提醒你活着看见这光幕本身就值得继续走下去。',
            en: 'Cool light washes over your brow. For one breathless moment the wilds neither whisper nor hunt—only shine.',
          },
          sanityDelta: 14,
          staminaDelta: 12,
          manaDelta: 8,
          setWeather: 'Clear',
        },
      },
      {
        id: 'v3_exp_aurora_snow_berries',
        label: { zh: '借难得清朗天色采走坡边挂霜红果', en: 'Gather frost-bright berries along the calm crest' },
        hint: { zh: '消耗 4 体力 · +红浆果、+蓝浆果', en: '-4 Stamina · +Red Berry & Blue Berry' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '极光照亮了背风石丛里藏着的熟果，你欣喜摘下几枚继续赶路。',
            en: 'Auroral light picks out hidden berries among the stones.',
          },
          addItems: ['red_berry', 'blue_berry'],
        },
      },
    ],
  },

  // 18. 巨角枯骨拱门 (Batch 4)
  {
    id: 'v3_exp_hollow_antler_arch',
    arc: 'wilds_v3',
    v3Category: 'exploration',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '古兽巨角搭成的雪林拱门', en: 'Ancient Antler Archway' },
    description: {
      zh: '两根不知属于何等远古巨兽的惨白骨角倒插雪地，在半空交错成一座天然拱门，角叉上绑着风化的干草绳结与干枯药束。',
      en: 'Two colossal pale antlers arch across the trail overhead, bound with weathered grass knots and dried herb bundles.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest', 'boss_elk', 'main', 'flower'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['elk_glade', 'whisper_rift'],
    },
    choices: [
      {
        id: 'v3_exp_antler_salute',
        label: { zh: '按林野古俗低头穿过骨门', en: 'Bow your head respectfully while passing beneath' },
        hint: { zh: '林野古灵声誉 +6 · +5 理智', en: 'Wild Spirits +6 · +5 Sanity' },
        effect: {
          narrative: {
            zh: '干枯草束发出轻轻的沙沙响声，古林的空气对你宽厚了几分。',
            en: 'Dried herb knots whisper softly overhead as the ancient forest warms to your step.',
          },
          factionReputationDelta: { faction: 'wild_spirits', delta: 6 },
          sanityDelta: 5,
        },
      },
      {
        id: 'v3_exp_antler_take_herbs',
        label: { zh: '取下角叉高处悬挂的干燥药束', en: 'Pull down a dried herb bundle from the antlers' },
        hint: { zh: '消耗 5 体力 · +战地绷带、+草药解毒剂 · 林野古灵声誉 -3', en: '-5 Stamina · +Field Bandage & Antidote · Wild Spirits -3' },
        staminaCost: 5,
        effect: {
          narrative: {
            zh: '风干的草束依然完好无霉，你解下里面的[[战地绷带]]与[[草药解毒剂]]。',
            en: 'Dry frost preserved the hanging herbs cleanly; you claim a [[Field Bandage]] and [[Herbal Antidote]].',
          },
          addItems: ['field_bandage', 'antidote'],
          factionReputationDelta: { faction: 'wild_spirits', delta: -3 },
        },
      },
    ],
  },

  // 19. 守望塔旧测候石堆 (Batch 4)
  {
    id: 'v3_exp_watcher_cairn',
    arc: 'wilds_v3',
    v3Category: 'exploration',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '守望塔早期斥候留下的测候石堆', en: 'Watchtower Scout Survey Cairn' },
    description: {
      zh: '距离核心越近，高处冷风越发刺骨。路边石堆顶部插着一面褪色红布三角旗，石堆下层垒得严丝合缝，显然是当年筑塔先遣队留下的补给暗点。',
      en: 'High on the approach, a faded crimson pennant tops a neatly stacked cairn built by the watchtower’s earliest survey crew.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['blizzard', 'combat', 'frostborn', 'blade'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['blizzard_pass', 'frost_gorge'],
    },
    choices: [
      {
        id: 'v3_exp_cairn_open',
        label: { zh: '搬开压石检查暗格里的制式存货', en: 'Lift the capstone to inspect the survey cache' },
        hint: { zh: '消耗 6 体力 · 随机获磨刀石/精力药剂/松脂火把或 10 金币', en: '-6 Stamina · Random Whetstone/Tonic/Torch or 10 Gold' },
        staminaCost: 6,
        effect: {
          narrative: {
            zh: '防潮油纸包得十分严实，你在石堆里寻到先遣队留存的一件实用器物。',
            en: 'Carefully wrapped oilskin kept the survey crew’s spare gear intact.',
          },
          rewardPool: {
            rolls: 1,
            entries: [
              { weight: 30, itemId: 'whetstone', goldDelta: 5 },
              { weight: 30, itemId: 'stamina_tonic' },
              { weight: 25, itemId: 'pine_torch' },
              { weight: 15, goldDelta: 10 },
            ],
          },
        },
      },
      {
        id: 'v3_exp_cairn_beacon_check',
        label: { zh: '借红布旗方向校准前方的守望塔方位', en: 'Sight along the crimson pennant toward the Watchtower' },
        hint: { zh: '+8 理智 · +6 体力', en: '+8 Sanity · +6 Stamina' },
        effect: {
          narrative: {
            zh: '红旗虽旧却坚定指着风暴彼端的轮廓——终点就在前头不远处。',
            en: 'Faded red cloth still points true through the gale toward the watchtower.',
          },
          sanityDelta: 8,
          staminaDelta: 6,
        },
      },
    ],
  },

  // 20. 冰层下的不灭灯火 (Batch 4)
  {
    id: 'v3_exp_subglacial_lantern',
    arc: 'wilds_v3',
    v3Category: 'exploration',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '万载厚冰底下微弱闪烁的幽火', en: 'Lantern Glow Beneath Deep Ice' },
    description: {
      zh: '半透明的蓝黑冰层下方十余尺深处，竟然有一团橘红光点在安静跳动——不知是当年沉没的矿道灯盏，还是冰层本身记住了某团永不熄灭的火。',
      en: 'Ten feet beneath translucent blue-black ice, a small orange flame pulses steadily—whether an ancient mine lamp or a fire frozen in memory.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['blizzard', 'frostborn', 'darkkin', 'flower'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['frost_gorge', 'dark_cloister', 'howling_ridge'],
    },
    choices: [
      {
        id: 'v3_exp_subglacial_gaze',
        label: { zh: '伏在冰面贴近幽火取暖并平复思绪', en: 'Kneel beside the glowing ice to calm your thoughts' },
        hint: { zh: '+10 理智 · +8 体力 · +6 法力', en: '+10 Sanity · +8 Stamina · +6 Mana' },
        effect: {
          narrative: {
            zh: '冰面摸起来依旧刺冷，看着那团沉在深冰里不肯熄灭的橘红微光，胸腔里却涌起一股踏实的韧劲。',
            en: 'The ice remains freezing to the touch, yet that stubborn orange spark beneath feeds quiet resilience into your lungs.',
          },
          sanityDelta: 10,
          staminaDelta: 8,
          manaDelta: 6,
        },
      },
      {
        id: 'v3_exp_subglacial_ember_bolt',
        label: { zh: '以「余烬弹」击穿薄冰边缘试探共鸣', en: 'Strike the rim with [Ember Bolt] to draw its spark' },
        hint: { zh: '需余烬弹 · 消耗 8 法力 · +余烬之刃或秘银锻石（随机）', en: 'Requires Ember Bolt · -8 Mana · Random Ember Blade or Forge Stone' },
        manaCost: 8,
        condition: { requiredSpellsAny: ['ember_bolt'] },
        effect: {
          narrative: {
            zh: '炽热冲击震裂外缘冰壳，冰底余烬仿佛得到呼应般弹出半枚火热晶核落入掌心！',
            en: 'Arcane flame cracks the outer rim, coaxing a sun-warmed relic up through the fractured ice!',
          },
          rewardPool: {
            rolls: 1,
            entries: [
              { weight: 70, itemId: 'enhance_stone' },
              { weight: 30, itemId: 'ember_blade' },
            ],
          },
        },
      },
    ],
  },
];

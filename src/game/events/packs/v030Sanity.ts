import type { GameEvent } from '../../types.ts';
import { normalizeUnitRoll } from '../resolver.ts';

/**
 * Batch 3: 理智异常与精神幻觉事件包（10 个）
 */
export const V030_SANITY_EVENTS: GameEvent[] = [
  // 1. 多出的一行脚印
  {
    id: 'v3_san_extra_footprints',
    arc: 'wilds_v3',
    v3Category: 'sanity',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '紧贴着靴印多出的第三行脚印', en: 'The Third Set of Footprints' },
    description: {
      zh: '你低头核对雪地上的行迹，却发现身后明明只有自己一个人，雪面却整整齐齐印着三只脚轮流踩出的脚印——并且步幅与你完全一致。',
      en: 'Glancing back across virgin snow, you count three neatly alternating footprints marching in your exact stride—though you walk alone.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['fog', 'blizzard', 'ruins', 'darkkin'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['mist_hollow', 'bone_cairn', 'frost_gorge', 'dark_cloister'],
      maxSanity: 45,
    },
    choices: [
      {
        id: 'v3_san_footprints_count',
        label: { zh: '蹲下来数清雪坑的深度，拆穿视错觉', en: 'Crouch and measure the snow depth to break the illusion' },
        hint: { zh: '消耗 4 体力 · +10 理智', en: '-4 Stamina · +10 Sanity' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '你用手套按进第三个雪坑，里面只有风吹落的松塔压痕。荒唐的幻觉像裂开的冰面般粉碎。',
            en: 'Pressing a glove into the third print, you feel only wind-tossed pine cones. The illusion cracks like thin ice.',
          },
          sanityDelta: 10,
        },
      },
      {
        id: 'v3_san_footprints_follow',
        label: { zh: '顺着多出的脚印往前摸索十步', en: 'Follow the extra footprints ten paces ahead' },
        hint: { zh: '消耗 5 体力 · 理智 -5 · +灵泉药剂或触发延迟耳语', en: '-5 Stamina · -5 Sanity · Gain Mana Elixir & delayed whisper' },
        staminaCost: 5,
        effect: {
          narrative: {
            zh: '第三行脚印尽头埋着一支尚冷的[[灵泉药剂]]，雪风里却多了一道贴在后颈的呼吸声……',
            en: 'Where the phantom trail ends lies a cold [[Mana Elixir]]—and a soft whisper follows close behind your collar.',
          },
          addItems: ['mana_elixir'],
          sanityDelta: -5,
          scheduleDelayedEvent: {
            eventId: 'v3_san_delayed_whisper',
            delayActions: 2,
            sourceNote: { zh: '跟随多余脚印引来的贴耳低语', en: 'Whisper lingering from the third footprints' },
          },
        },
      },
      {
        id: 'v3_san_footprints_greet',
        label: { zh: '【低理智】朝空气礼貌让路：“您先请。”', en: '[Low Sanity] Step aside politely: "After you."' },
        hint: { zh: '需理智 <= 35 · +8 法力 · +6 理智（荒诞自洽）', en: 'Sanity <= 35 · +8 Mana · +6 Sanity' },
        condition: { maxSanity: 35, hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '你认真侧身站在路边鞠了一躬。第三行脚印居然真的客气地绕开你往前走了，留下几点清凉灵光。',
            en: 'You bow politely to empty air. Incredibly, the extra prints detour courteously past you, leaving a cool shimmer of mana.',
          },
          manaDelta: 8,
          sanityDelta: 6,
        },
      },
    ],
  },

  // 2. 开口劝返的提灯
  {
    id: 'v3_san_talking_lantern',
    arc: 'wilds_v3',
    v3Category: 'sanity',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '摇晃着劝你回头的铜提灯', en: 'The Dissuading Brass Lantern' },
    description: {
      zh: '矮松枝上挂着一盏自己亮着的旧铜灯，火焰没随北风晃动，灯芯反而吐出一串疲惫的人声叹息：“回去吧……前面没人了，只剩名字和雪……”',
      en: 'A brass lantern hangs alight from a dwarf pine. Its flame stands motionless while the wick sighs in a tired voice: "Turn back... only names and snow wait ahead..."',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['fog', 'ruins', 'darkkin', 'main'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['mist_hollow', 'old_altar', 'whisper_rift', 'dark_cloister'],
      maxSanity: 40,
    },
    choices: [
      {
        id: 'v3_san_lantern_lucid_ward',
        label: { zh: '施放「清明结界」震散灯芯里的幻音', en: 'Cast [Lucid Ward] to silence the phantom wick' },
        hint: { zh: '需清明结界 · 消耗 9 法力 · +14 理智 · +松脂火把', en: 'Requires Lucid Ward · -9 Mana · +14 Sanity · +Pine Torch' },
        manaCost: 9,
        condition: { requiredSpellsAny: ['lucid_ward'] },
        effect: {
          narrative: {
            zh: '清明微光罩住铜灯，呢喃瞬间消音，灯座里竟掉出一根干燥完好的[[松脂火把]]备用芯。',
            en: 'Lucid light stills the whispering wick; a dry spare [[Pine Torch]] drops from the brass housing.',
          },
          sanityDelta: 14,
          addItems: ['pine_torch'],
        },
      },
      {
        id: 'v3_san_lantern_listen',
        label: { zh: '低声追问灯芯荒野核心的真相', en: 'Question the wick about the Heart of the Wilds' },
        hint: { zh: '理智 -6 · +10 法力 · 铭记提灯残言', en: '-6 Sanity · +10 Mana · Gains hidden memory' },
        declaredMemoryFlags: ['v3_m_lantern_truth'],
        effect: {
          narrative: {
            zh: '铜灯叹着气答道：“守望塔不是用来求救的……它只是让雾记住还有人在点火……”话音落下，灯火骤灭。',
            en: '"The watchtower wasn’t built to rescue anyone... only to remind the mist that someone still strikes fire," the flame sighs before dying.',
          },
          sanityDelta: -6,
          manaDelta: 10,
          addMemory: { flag: 'v3_m_lantern_truth', label: { zh: '听见劝返提灯诉说守望塔旧事', en: 'Heard the Lantern’s Secret of the Watchtower' } },
        },
      },
      {
        id: 'v3_san_lantern_snuff',
        label: { zh: '捏熄灯芯，让林间回归真正的安静', en: 'Pinch out the wick and restore silence' },
        hint: { zh: '+6 理智', en: '+6 Sanity' },
        effect: {
          narrative: {
            zh: '指腹传来的真实微烫让你松了口气。灯一灭，周围只是普通的枯松与寒风。',
            en: 'The real pinch of hot soot grounds you instantly; only ordinary pine and wind remain.',
          },
          sanityDelta: 6,
        },
      },
    ],
  },

  // 3. 向上飘落的雪片
  {
    id: 'v3_san_upside_snow',
    arc: 'wilds_v3',
    v3Category: 'sanity',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '逆着重力朝天空飘落的雪', en: 'Upward-Falling Snowfall' },
    description: {
      zh: '你眼前的每一片雪花忽然齐刷刷调转方向，从脚边积雪缓缓升起，像白色倒流雨般飘向灰暗天穹。连落下的阴影也反了过来。',
      en: 'Every snowflake around you reverses course, lifting silently off the drifts toward the bruised gray sky like inverted rain.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['blizzard', 'fog', 'darkkin'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['howling_ridge', 'blizzard_pass', 'frost_gorge', 'dark_cloister'],
      maxSanity: 42,
    },
    choices: [
      {
        id: 'v3_san_snow_catch',
        label: { zh: '【低理智】张开掌心接住逆飞的雪晶', en: '[Low Sanity] Cup your palms under the rising flakes' },
        hint: { zh: '需理智 <= 38 · +蓝浆果、+8 法力、理智 +5', en: 'Sanity <= 38 · +Blue Berry, +8 Mana, +5 Sanity' },
        condition: { maxSanity: 38, hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '升起的雪片在掌心凝成一枚清凉[[蓝浆果]]与一缕灵流——既然幻觉肯给补给，倒也不必和它较真。',
            en: 'Rising flakes condense in your palm into a crisp [[Blue Berry]] and cool mana—if the hallucination offers rations, you won’t argue.',
          },
          addItems: ['blue_berry'],
          manaDelta: 8,
          sanityDelta: 5,
        },
      },
      {
        id: 'v3_san_snow_breathe',
        label: { zh: '闭上眼深呼吸十息，等待重力恢复正常', en: 'Close your eyes for ten slow breaths until gravity returns' },
        hint: { zh: '+9 理智', en: '+9 Sanity' },
        effect: {
          narrative: {
            zh: '再睁眼时，大雪老老实实地砸在帽檐上，世界回到了熟悉的秩序。',
            en: 'When you open your eyes, snow falls downward onto your hood as it ought.',
          },
          sanityDelta: 9,
        },
      },
      {
        id: 'v3_san_snow_embrace',
        label: { zh: '任由倒雪穿过衣襟，倾听风雪深处节拍', en: 'Let the rising snow pass through your coat' },
        hint: { zh: '荒野呼唤 +4 · +10 法力 · 理智 -4', en: 'Wilds Call +4 · +10 Mana · -4 Sanity' },
        effect: {
          narrative: {
            zh: '冰冷的韵律钻进胸腔，你更清晰地感受到了核心深处搏动的呼唤。',
            en: 'A cold rhythm threads through your chest, sharpening the pulse from the Wilds Core.',
          },
          wildsCallDelta: 4,
          manaDelta: 10,
          sanityDelta: -4,
        },
      },
    ],
  },

  // 4. 树干里的合唱团
  {
    id: 'v3_san_hollow_chorus',
    arc: 'wilds_v3',
    v3Category: 'sanity',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '枯松空腔里的无词合唱', en: 'Hollow-Trunk Choir' },
    description: {
      zh: '一排并立的枯死白松树皮上布满虫孔，穿过孔洞的风竟编织出宛如数十人齐声哼唱的哀婉和声——而在低迷神智的耳里，那旋律还夹着模糊歌词。',
      en: 'Wind blowing through worm-bored dead pines weaves an eerie polyphonic hum—and to a fraying mind, faint words surface inside the harmony.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['forest', 'mushroom', 'flower'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['pine_trail', 'fungal_bog', 'elk_glade'],
    },
    choices: [
      {
        id: 'v3_san_chorus_low_sanity',
        label: { zh: '【低理智】跟着树腔哼唱那段听不懂的古调', en: '[Low Sanity] Hum along with the ancient hollow melody' },
        hint: { zh: '需理智 <= 40 · +12 法力 · +林野古灵声誉 +4 · 铭记林间古调', en: 'Sanity <= 40 · +12 Mana · Wild Spirits +4' },
        declaredMemoryFlags: ['v3_m_hollow_chorus'],
        condition: { maxSanity: 40, hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '树干内的共鸣忽然变得温柔安详，古灵仿佛欣慰于终于有人记住这段无字歌谣，赐予你充盈灵力。',
            en: 'The trunk’s resonance warms into soothing harmony, gifting +12 Mana as if relieved someone still recalls the wordless song.',
          },
          manaDelta: 12,
          factionReputationDelta: { faction: 'wild_spirits', delta: 4 },
          addMemory: { flag: 'v3_m_hollow_chorus', label: { zh: '与枯松空腔的古调共鸣', en: 'Harmonized with the Hollow-Trunk Choir' } },
        },
      },
      {
        id: 'v3_san_chorus_plug',
        label: { zh: '拾起松枝堵住风孔再采走树根旁的红浆果', en: 'Plug the loudest wind-hole and gather Red Berries' },
        hint: { zh: '消耗 4 体力 · +红浆果 · +5 理智', en: '-4 Stamina · +Red Berry · +5 Sanity' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '你用两团苔藓塞住最尖啸的树洞，合唱瞬间走音散掉，你顺便摘走了树下的[[红浆果]]。',
            en: 'Stuffing moss into the loudest hole turns the choir into an absurd squeak; you pocket [[Red Berries]] and smile.',
          },
          addItems: ['red_berry'],
          sanityDelta: 5,
        },
      },
      {
        id: 'v3_san_chorus_pass',
        label: { zh: '当作普通的山风声走过', en: 'Dismiss it as wind through dead wood' },
        effect: {
          narrative: {
            zh: '嗡鸣逐渐退去，雪林恢复原本的静谧。',
            en: 'The hum fades behind you into ordinary forest silence.',
          },
        },
      },
    ],
  },

  // 5. 冰洼中的陌生倒影
  {
    id: 'v3_san_mirror_puddle',
    arc: 'wilds_v3',
    v3Category: 'sanity',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '黑冰水洼里先眨眼的倒影', en: 'The Reflection That Blinked First' },
    description: {
      zh: '一汪未冻透的黑冰浅洼像镜子般映出你的脸——只是在你还没眨眼的时候，冰面下的“你”却先冲你慢悠悠眨了眨右眼，还微微歪了头。',
      en: 'A dark meltwater mirror reflects your face—except before you move a muscle, your reflection slowly winks its right eye and tilts its head.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'darkkin', 'fog'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['old_altar', 'dark_cloister', 'mist_hollow'],
      maxSanity: 48,
    },
    choices: [
      {
        id: 'v3_san_mirror_abyssal',
        label: { zh: '以「深渊凝视」直接瞪回冰下倒影', en: 'Stare back using [Abyssal Gaze]' },
        hint: {
          zh: '需深渊凝视（理智 < 55） · 消耗 6 法力 · 震碎幻象得秘银锻石 · +8 理智',
          en: 'Requires Abyssal Gaze (Sanity < 55) · -6 Mana · +Runed Forge Stone & +8 Sanity',
        },
        manaCost: 6,
        condition: { requiredSpellsAny: ['abyssal_gaze'] },
        effect: {
          narrative: {
            zh: '冰底倒影在深渊瞳光压迫下惊恐缩散，黑冰裂开一角，露出一枚沉在洼底的[[秘银锻石]]！',
            en: 'Your reflection recoils in terror beneath the abyssal glare, cracking the ice to reveal a sunken [[Runed Forge Stone]]!',
          },
          addItems: ['enhance_stone'],
          sanityDelta: 8,
        },
      },
      {
        id: 'v3_san_mirror_smash',
        label: { zh: '一脚踩碎黑冰水面，拒绝理会它', en: 'Stomp through the ice mirror and shatter it' },
        hint: { zh: '消耗 4 体力 · +10 理智', en: '-4 Stamina · +10 Sanity' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '冰花四溅，倒影碎成普通浑水。靴底的真实触感让你清醒了不少。',
            en: 'Ice fractures into muddy slush; the crisp crunch under your boot clears your head.',
          },
          sanityDelta: 10,
        },
      },
      {
        id: 'v3_san_mirror_coin',
        label: { zh: '往冰面丢一枚金币跟倒影碰碰运气', en: 'Toss 3 Gold onto the dark ice for a bargain' },
        hint: { zh: '花费 3 金币 · 理智 -4 · 60% 获祭坛遗物，40% 获 10 法力', en: 'Costs 3 Gold · -4 Sanity · 60% Altar Relic, 40% +10 Mana' },
        goldCost: 3,
        resolve: (_state, _world, rng = Math.random) => {
          if (normalizeUnitRoll(rng) < 0.6) {
            return {
              narrative: {
                zh: '冰面下的“你”伸出指尖接住铜币，反手从水底浮出一块诡异的[[祭坛遗物]]！',
                en: 'Your reflection catches the coins beneath the glass and floats up an [[Altar Relic]] in exchange!',
              },
              addItems: ['altar_relic'],
              sanityDelta: -4,
            };
          }
          return {
            narrative: {
              zh: '金币沉入黑水化作一圈冷冽紫漪，补充了你的法力。',
              en: 'The coins sink in violet ripples that replenish your mana.',
            },
            manaDelta: 10,
            sanityDelta: -4,
          };
        },
      },
    ],
  },

  // 6. 呼喊你本名的雾墙
  {
    id: 'v3_san_borrowed_name',
    arc: 'wilds_v3',
    v3Category: 'sanity',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '一遍遍念出你名字的灰雾', en: 'Fog Calling Your True Name' },
    description: {
      zh: '乳白色浓雾如墙般横亘前方，里面传来母亲、旧友乃至你自己嗓音的反复呼唤。每一声都精准无比，仿佛只要迈步进去就能回到温暖的炉火旁。',
      en: 'A dense wall of mist repeats your name in the voices of family, lost friends, and your own throat—promising a warm hearth just one step inside.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['fog', 'darkkin', 'ruins'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['mist_hollow', 'dark_cloister', 'whisper_rift'],
      maxSanity: 40,
    },
    choices: [
      {
        id: 'v3_san_name_anchor',
        label: { zh: '咬牙只默念自己现在的头衔与脚下路名', en: 'Repeat only your traveler title and current trail aloud' },
        hint: { zh: '消耗 4 体力 · +12 理智', en: '-4 Stamina · +12 Sanity' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '你大声报出自己的行路身份，强行把思绪钉在风雪当下。雾墙很快失去耐心，无声散开。',
            en: 'Speaking your trail-name into the cold anchors you to the present; the mist thins and yields.',
          },
          sanityDelta: 12,
        },
      },
      {
        id: 'v3_san_name_answer',
        label: { zh: '轻声应答呼唤，借取雾中暗裔灵流', en: 'Answer the voice softly to tap the dark current' },
        hint: { zh: '+14 法力 · 暗裔声誉 +6 · 染上【侵心诅咒】风险', en: '+14 Mana · Darkkin +6 · 50% [Mind Rot]' },
        resolve: (_state, _world, rng = Math.random) => {
          const cursed = normalizeUnitRoll(rng) < 0.5;
          return {
            narrative: cursed
              ? {
                  zh: '你应了一声，魔力顺着声带回涌而来，但雾里的东西也记住了你嗓音的回声……',
                  en: 'Power answers your call, yet something in the fog keeps a sliver of your voice ([Mind Rot]).',
                }
              : {
                  zh: '雾墙轻轻抖动，如满意般让开道路并留下充沛魔力。',
                  en: 'The mist parts smoothly, leaving a surge of mana in your wake.',
                },
            manaDelta: 14,
            factionReputationDelta: { faction: 'darkkin_court', delta: 6 },
            ...(cursed ? { addModifierId: 'mind_rot' } : {}),
          };
        },
      },
    ],
  },

  // 7. 不会结冰的怀表
  {
    id: 'v3_san_melting_clock',
    arc: 'wilds_v3',
    v3Category: 'sanity',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '表针逆转的雪地怀表', en: 'Backward-Ticking Pocket Watch' },
    description: {
      zh: '雪窝里躺着一只黄铜怀表，周围的积雪全融化成一圈完美圆环。它的三根指针正以飞快速度逆时针狂转，每次经过十二点就发出“唔……”的一声滑稽鼻音。',
      en: 'A brass pocket watch melts a neat circle in the snow, its hands spinning wildly counterclockwise and letting out a tiny comical sneeze at every midnight.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['ruins', 'fog', 'shelter'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['bone_cairn', 'mist_hollow', 'hunter_cabin'],
    },
    choices: [
      {
        id: 'v3_san_clock_rewind',
        label: { zh: '【低理智】跟着指针逆转方向深吸一口气“倒回精力”', en: '[Low Sanity] Inhale along with the backward ticks to "rewind" fatigue' },
        hint: { zh: '需理智 <= 42 · +16 体力、+6 理智', en: 'Sanity <= 42 · +16 Stamina, +6 Sanity' },
        condition: { maxSanity: 42, hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '表针倒拨了十来圈后突然卡壳，而你肩背刚才那股酸痛居然真的随着滑稽滴答声消失了大半。',
            en: 'After ten frantic reverse spins the gears jam—and half the ache in your calves vanishes along with it.',
          },
          staminaDelta: 16,
          sanityDelta: 6,
        },
      },
      {
        id: 'v3_san_clock_scrap',
        label: { zh: '撬开表壳拆出黄铜齿轮当材料', en: 'Pry open the case for brass scrap' },
        hint: { zh: '消耗 4 体力 · +废铁零件、+4 金币', en: '-4 Stamina · +Scrap Metal & +4 Gold' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '齿轮啪地停转。管它是什么时间异常，黄铜零件总能派上正经用场。',
            en: 'The gears snap still. Anomaly or not, solid brass salvage spends anywhere.',
          },
          addItems: ['scrap_metal'],
          goldDelta: 4,
        },
      },
      {
        id: 'v3_san_clock_leave',
        label: { zh: '把怀表盖子扣好放回原处', en: 'Snap the lid shut and leave it' },
        effect: {
          narrative: {
            zh: '盖上表盖后，那股可笑的鼻音瞬间消失了。你忍俊不禁地继续前行。',
            en: 'Closing the lid silences the odd ticking; you walk away chuckling quietly.',
          },
          sanityDelta: 4,
        },
      },
    ],
  },

  // 8. 纸折渡鸦群
  {
    id: 'v3_san_paper_birds',
    arc: 'wilds_v3',
    v3Category: 'sanity',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '在枯枝间拍翅的纸折渡鸦群', en: 'Flock of Origami Ravens' },
    description: {
      zh: '七只用泛黄日记纸折成的黑墨纸乌鸦蹲在树梢，居然真能拍动纸翼发出沙沙响声。纸背上隐约透出前人手写的零散诗句与涂鸦。',
      en: 'Seven black-inked paper ravens flutter their creased wings along a dead bough, faint handwritten verses bleeding through the yellowed parchment.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'darkkin', 'flower'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['bone_cairn', 'old_altar', 'dark_cloister'],
      maxSanity: 38,
    },
    choices: [
      {
        id: 'v3_san_birds_unfold',
        label: { zh: '接住飞下来的一只纸鸦拆开细读', en: 'Catch one paper raven and unfold its message' },
        hint: { zh: '理智 -4 · +8 法力 · 清除【侵心诅咒】并 +蓝浆果', en: '-4 Sanity · +8 Mana · Clears [Mind Rot] & +Blue Berry' },
        effect: {
          narrative: {
            zh: '纸面写着一句温柔提醒：“别数天上的黑点，记得看脚下的莓果。”你折好纸张，心中阴翳散去一角。',
            en: 'Unfolded, the note reads gently: "Stop counting dark wings—look for berries at your feet."',
          },
          sanityDelta: -4,
          manaDelta: 8,
          removeModifierId: 'mind_rot',
          addItems: ['blue_berry'],
        },
      },
      {
        id: 'v3_san_birds_burn',
        label: { zh: '借火源点烧纸鸦，破除精神滞重', en: 'Burn the paper flock with your fire source' },
        hint: { zh: '消耗火源 1 点耐久 · +12 理智 · 清除【侵心诅咒】', en: 'Costs 1 Fire Dur · +12 Sanity · Clears [Mind Rot]' },
        condition: { requireFireSourceDurability: 1 },
        effect: {
          narrative: {
            zh: '纸鸦在火光里无声化作灰蝶，纠缠脑海的嗡嗡杂音立刻清净下来。',
            en: 'Paper wings crumble to clean ash, taking the buzzing static in your skull with them.',
          },
          consumeFireDurability: 1,
          sanityDelta: 12,
          removeModifierId: 'mind_rot',
        },
      },
      {
        id: 'v3_san_birds_leave',
        label: { zh: '任由纸鸦群继续留在枝头，低头走开', en: 'Leave the paper birds to rustle on the branch' },
        effect: {
          narrative: {
            zh: '纸翅摩擦声渐渐消散在风雪尽头。',
            en: 'Dry paper rustles fade into the storm behind you.',
          },
        },
      },
    ],
  },

  // 9. 雪地上的无形长桌
  {
    id: 'v3_san_invisible_banquet',
    arc: 'wilds_v3',
    v3Category: 'sanity',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 1,
    title: { zh: '风雪中央的无形长桌盛宴', en: 'Phantom Banquet in the Snow' },
    description: {
      zh: '雪坪正中分明空无一物，你的眼角却真切看见一张铺着白桌布的十人长餐桌，银烛台摇曳，空盘子里似乎冒着虚幻的热气，主座还留了一张空椅。',
      en: 'Though the clearing holds nothing but snow, your eyes insist on a candlelit banquet table laid with steaming empty plates and one vacant chair.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['fog', 'blizzard', 'darkkin'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['mist_hollow', 'howling_ridge', 'dark_cloister'],
      maxSanity: 35,
    },
    choices: [
      {
        id: 'v3_san_banquet_sit',
        label: { zh: '【低理智】落座举杯，假装享用这场幽灵夜宴', en: '[Low Sanity] Take the empty seat and toast the phantom feast' },
        hint: { zh: '需理智 <= 35 · +14 理智、+12 法力 · 染上【饥渴诅咒】（吃空盘更觉饥肠）', en: 'Sanity <= 35 · +14 Sanity, +12 Mana · Gain [Hunger]' },
        condition: { maxSanity: 35, hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '你端起空气碰杯，礼貌地假装咀嚼着温暖虚无。心神竟奇迹般安稳下来，只是肚子反而叫得更响了。',
            en: 'You raise an invisible goblet to empty chairs. Calm settles over your mind, though your stomach growls twice as loud.',
          },
          sanityDelta: 14,
          manaDelta: 12,
          addModifierId: 'parched',
        },
      },
      {
        id: 'v3_san_banquet_overturn',
        label: { zh: '挥臂横扫“长桌”，强迫自己看清雪地实景', en: 'Sweep your arm through the phantom table to break it' },
        hint: { zh: '消耗 4 体力 · +8 理智', en: '-4 Stamina · +8 Sanity' },
        staminaCost: 4,
        effect: {
          narrative: {
            zh: '手臂穿过冰冷空气抓了个空，银烛与白布同时破灭，只有风雪实打实拍在掌心。',
            en: 'Your hand cuts through freezing air; silverware and linen dissolve into honest snow.',
          },
          sanityDelta: 8,
        },
      },
    ],
  },

  // 10. 【延迟事件】追上来的耳语尾声
  {
    id: 'v3_san_delayed_whisper',
    arc: 'wilds_v3',
    v3Category: 'sanity',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '贴在后颈追上来的耳语尾声', en: 'Catching-Up Neck Whisper' },
    description: {
      zh: '先前留在身后的那道轻浅呼吸忽然追到了耳畔，像熟人凑近肩头问候般吐出一个含糊的词，令你脊背瞬间僵直。',
      en: 'The faint breath you left behind catches up right beside your collar, murmuring an indistinct syllable that stiffens your spine.',
    },
    category: 'delayed',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['delayed_only'],
    repeatPolicy: { scope: 'repeatable' },
    priority: 1,
    choices: [
      {
        id: 'v3_san_whisper_blueberry',
        label: { zh: '嚼碎 1 枚「蓝浆果」以清苦醒神镇压耳语', en: 'Chew 1 [Blue Berry] to clear your head' },
        hint: { zh: '消耗蓝浆果×1 · +12 理智', en: 'Costs 1 Blue Berry · +12 Sanity' },
        condition: { requiredItemsAny: ['blue_berry'] },
        effect: {
          narrative: {
            zh: '霜蓝浆果的清冽微苦瞬间刺醒感官，耳边低语仿佛被寒风吹散了。',
            en: 'Crisp frost-berry bitterness snaps your senses sharp, scattering the voice.',
          },
          removeItems: ['blue_berry'],
          sanityDelta: 12,
        },
      },
      {
        id: 'v3_san_whisper_companion',
        label: { zh: '喊一声同行同伴的名字，借活人的回应锚定神智', en: 'Call your companion’s name to anchor yourself' },
        hint: { zh: '需有任意同行者 · +8 理智', en: 'Requires any companion · +8 Sanity' },
        condition: {
          hiddenIfUnmet: true,
        },
        resolve: (state) => {
          if (state.companion) {
            return {
              narrative: {
                zh: `「怎么了？」【${state.companion.name.zh}】立刻回头应声。真实的人声立刻击碎了后颈的幻听。`,
                en: `"What is it?" [${state.companion.name.en}] turns right away, shattering the phantom whisper with a real voice.`,
              },
              sanityDelta: 8,
            };
          }
          return {
            narrative: {
              zh: '四周无人回应你的呼唤，你只能深吸冷气稳住心神。',
              en: 'No one answers your call; you steady your breath alone in the cold.',
            },
            sanityDelta: -3,
          };
        },
      },
      {
        id: 'v3_san_whisper_endure',
        label: { zh: '攥紧拳头不回头，硬生生咽下惊惧', en: 'Keep walking without looking back' },
        hint: { zh: '-5 理智 · +5 法力', en: '-5 Sanity · +5 Mana' },
        effect: {
          narrative: {
            zh: '你强迫自己一步不乱地往前踏去，耳语低笑两声后终究散落风中，留下一丝微弱灵波。',
            en: 'Refusing to turn, you let the whisper chuckle once and fade, leaving a tiny ripple of mana.',
          },
          sanityDelta: -5,
          manaDelta: 5,
        },
      },
    ],
  },
];

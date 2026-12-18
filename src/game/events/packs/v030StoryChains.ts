import type { GameEvent } from '../../types.ts';

/**
 * Batch 3 & 4: 连续剧情事件链（共 4 条独立剧情线 × 4 节点 = 16 个事件）
 * - Chain A: 没有影子的人 (shadowless_traveler)
 * - Chain B: 荒野中的第二座营地 (second_camp)
 * - Chain C: 被埋葬的钟声 (buried_bell)
 * - Chain D: 饥饿的神明 (hungry_god) [Batch 4 补齐]
 */
export const V030_STORY_CHAIN_EVENTS: GameEvent[] = [
  // ============================================================================
  // Chain A: 没有影子的人 (shadowless_traveler)
  // ============================================================================
  {
    id: 'v3_arc_shadowless_01',
    arc: 'shadowless_traveler',
    v3Category: 'story_chain',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 4,
    title: { zh: '【没有影子的人 I】雪坡上失去影子的旅人', en: '[Shadowless I] Traveler Without a Shadow' },
    description: {
      zh: '苍白冬阳斜照雪坡，你的影子拉得老长——迎面走来的灰斗篷旅人脚下却干干净净，半点影子也没有。他察觉到你的视线，苦笑一声：“风吹丢了，你要帮我找找，还是当没看见？”',
      en: 'Pale winter sunlight stretches your shadow across the snow—yet the gray-cloaked traveler approaching has none at all. Catching your stare, he smiles wryly: "Lost it in the gale. Will you walk a stretch with me?"',
    },
    category: 'conditional',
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
        id: 'v3_arc_sh01_share_light',
        label: { zh: '分他一点火光或暖意，询问他何时丢失的影子', en: 'Share warmth and ask when he lost his shadow' },
        hint: { zh: '消耗 4 体力 · +6 理智 · 灰斗篷旅人将记住你的善意', en: '-4 Stamina · +6 Sanity · Traveler remembers your kindness' },
        staminaCost: 4,
        declaredMemoryFlags: ['v3_arc_sh_kind'],
        effect: {
          narrative: {
            zh: '他搓了搓几乎冻僵的掌心：“从我走过第一块界碑开始……影子就不肯跟我走了。”他记住你的脸，约定前方再会。',
            en: 'He warms his stiff hands. "Ever since I crossed the first milepost, it refused to follow." He vows to see you further north.',
          },
          sanityDelta: 6,
          addMemory: { flag: 'v3_arc_sh_kind', label: { zh: '友善接纳了没有影子的旅人', en: 'Befriended the Shadowless Traveler' } },
        },
      },
      {
        id: 'v3_arc_sh01_demand_toll',
        label: { zh: '冷冷警告这怪物离远点，或者交出值钱物什', en: 'Warn the uncanny stranger back and demand coin' },
        hint: { zh: '+6 金币 · 理智 -4 · 旅人对你的敌意暗藏心底', en: '+6 Gold · -4 Sanity · Traveler turns wary' },
        declaredMemoryFlags: ['v3_arc_sh_hostile'],
        effect: {
          narrative: {
            zh: '无影人沉默掏出 6 枚冷得像冰的铜币扔进雪地，转身退入雾中——他的目光冷得毫无温度。',
            en: 'Without a word he tosses 6 ice-cold coins into the snow and retreats into the mist with cold eyes.',
          },
          goldDelta: 6,
          sanityDelta: -4,
          addMemory: { flag: 'v3_arc_sh_hostile', label: { zh: '驱逐并勒索了没有影子的旅人', en: 'Drove Away the Shadowless Traveler' } },
        },
      },
    ],
  },
  {
    id: 'v3_arc_shadowless_02',
    arc: 'shadowless_traveler',
    v3Category: 'story_chain',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 5,
    weightModifiers: { boostWhenHasFlag: { flag: 'v3_arc_sh_kind', multiplier: 3 } },
    title: { zh: '【没有影子的人 II】借影的夜火堆', en: '[Shadowless II] The Borrowed Shadow Fire' },
    description: {
      zh: '废屋墙根燃着一小堆枯枝。那名没有影子的灰斗篷旅人又坐在火边等你，只是这次火光把你的影子拉得扭曲，仿佛正伸长脖颈往他脚下靠过去。',
      en: 'A small brushfire flickers against ruined stone where the shadowless traveler waits again. This time, the firelight stretches your shadow toward his empty boots.',
    },
    renderDescription: (state) => {
      const isHostile = state.worldMemory.some((m) => m.flag === 'v3_arc_sh_hostile');
      if (isHostile) {
        return {
          zh: '灰斗篷旅人冷漠地坐在暗处火堆旁，你一走近，你的影子却违背本意地剧烈颤抖，像是想抛下你去投奔他。',
          en: 'The traveler watches coldly across the flames; as you approach, your own shadow trembles toward his feet.',
        };
      }
      return {
        zh: '无影的灰斗篷旅人朝你微笑招手：“好久不见。这团火照不出我的轮廓——介意借你影子的半截暖暖脚吗？”',
        en: 'The shadowless traveler smiles warmly: "Good to see you again. Mind lending a corner of your shadow to warm my boots?"',
      };
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['fog', 'shelter', 'mushroom', 'ruins'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['mist_hollow', 'hunter_cabin', 'fungal_bog', 'old_altar'],
      requiredCompletedEventsAll: ['v3_arc_shadowless_01'],
    },
    choices: [
      {
        id: 'v3_arc_sh02_lend_shadow',
        label: { zh: '坐近火堆让两人的影子短暂叠在一起', en: 'Sit close and let your shadows overlap by the fire' },
        hint: { zh: '理智 -4 · +10 体力 · +10 法力 · 旅人变得更加通透有人味', en: '-4 Sanity · +10 Stamina · +10 Mana' },
        declaredMemoryFlags: ['v3_arc_sh_bonded'],
        effect: {
          narrative: {
            zh: '当你的影子覆上他的靴尖时，他浑身一颤，原本模糊的五官清晰了许多：“谢谢……我差点忘了当活人是什么温度。”',
            en: 'As your shadow touches his boots, his pale features sharpen. "Thank you... I almost forgot the warmth of being alive."',
          },
          sanityDelta: -4,
          staminaDelta: 10,
          manaDelta: 10,
          addMemory: { flag: 'v3_arc_sh_bonded', label: { zh: '向无影旅人短暂借出了影子', en: 'Shared Your Shadow by the Fire' } },
        },
      },
      {
        id: 'v3_arc_sh02_scatter_fire',
        label: { zh: '一脚踢散火堆，夺回自己影子的控制权', en: 'Kick the fire apart and pull your shadow back' },
        hint: { zh: '消耗 4 体力 · +6 理智 · 旅人眼底泛起黑雾退走', en: '-4 Stamina · +6 Sanity · Traveler turns colder' },
        staminaCost: 4,
        declaredMemoryFlags: ['v3_arc_sh_severed'],
        effect: {
          narrative: {
            zh: '火星四溅熄灭，扭曲的影子猛地弹回你脚边。无影人起身拍去斗篷炭灰，眼神愈发空洞暗沉。',
            en: 'Sparks scatter and your shadow snaps back to your heels. The stranger rises, his gaze hollowing into dark mist.',
          },
          sanityDelta: 6,
          addMemory: { flag: 'v3_arc_sh_severed', label: { zh: '踢散火堆拒绝借影', en: 'Severed Shadow Contact at the Campfire' } },
        },
      },
    ],
  },
  {
    id: 'v3_arc_shadowless_03',
    arc: 'shadowless_traveler',
    v3Category: 'story_chain',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 5,
    title: { zh: '【没有影子的人 III】冰崖上的双影渡口', en: '[Shadowless III] Twin-Shadow Crossing' },
    description: {
      zh: '断裂冰道旁立着那名旅人——此刻他脚下不再空白，而是拉着一道比常人长出两倍的漆黑浓影，正不断朝外渗出幽暗紫雾。',
      en: 'At the broken cliff pass stands the traveler—no longer shadowless, but trailing a pitch-black shadow twice human length that leaks dark mist.',
    },
    renderDescription: (state) => {
      const bonded = state.worldMemory.some((m) => m.flag === 'v3_arc_sh_bonded');
      if (bonded) {
        return {
          zh: '借过你影子温度的旅人正死死摁住脚下沸腾的黑影：“这片荒野把死去旅人的执念都塞进了无主影子里！再往前走，它就会彻底吞掉我！”',
          en: 'The traveler presses down on his writhing shadow: "The wilds are stuffing forgotten wanderers’ obsessions into it! Help me anchor it before it swallows me whole!"',
        };
      }
      return {
        zh: '曾被你冷眼逼退的无影人如今已被浓重黑影半裹住身躯，只露出半张冷笑的脸：“没有影子的家伙最容易变成任何人的影子——现在轮到谁欠谁了？”',
        en: 'Half-wrapped in writhing darkness, the stranger smiles coldly: "Anyone without a shadow becomes everyone’s echo. Who owes whom now?"',
      };
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['forest', 'ruins', 'main', 'blizzard'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['elk_glade', 'old_altar', 'whisper_rift', 'frost_gorge'],
      requiredCompletedEventsAll: ['v3_arc_shadowless_02'],
    },
    choices: [
      {
        id: 'v3_arc_sh03_anchor_light',
        label: { zh: '消耗 8 点法力或火源替他镇住暴走的浓影', en: 'Use 8 Mana to steady his surging shadow' },
        hint: { zh: '消耗 8 法力 · +8 理智 · +秘银锻石 · 引导走向救赎收束', en: '-8 Mana · +8 Sanity · +Runed Forge Stone' },
        manaCost: 8,
        declaredMemoryFlags: ['v3_arc_sh_anchored'],
        effect: {
          narrative: {
            zh: '清朗法力刺破沸腾黑影，沸腾执念退散成一地冰晶，他喘息着从怀中取出一枚[[秘银锻石]]交给你。',
            en: 'Clear mana tames the surging dark into brittle frost, and he hands you a [[Runed Forge Stone]] in deep gratitude.',
          },
          sanityDelta: 8,
          addItems: ['enhance_stone'],
          addMemory: { flag: 'v3_arc_sh_anchored', label: { zh: '替无影旅人镇住了暴走暗影', en: 'Anchored the Shadowless Traveler’s Shade' } },
        },
      },
      {
        id: 'v3_arc_sh03_embrace_dark',
        label: { zh: '索性将冰隙寒影一并纳入掌心（接受暗裔同化）', en: 'Draw the wild shadow-mist into yourself' },
        hint: { zh: '+14 法力 · 理智 -8 · 暗裔声誉 +12 · 荒野呼唤 +5', en: '+14 Mana · -8 Sanity · Darkkin +12 · Wilds Call +5' },
        declaredMemoryFlags: ['v3_arc_sh_consumed'],
        effect: {
          narrative: {
            zh: '黑影骤然倒灌进你的袖袍，灰斗篷旅人轻叹着化作一道薄薄灰烟消散，留给你沉甸甸的幽影之力。',
            en: 'Dark mist pours into your sleeves as the gray figure dissolves into ash, leaving potent arcane weight behind.',
          },
          manaDelta: 14,
          sanityDelta: -8,
          factionReputationDelta: { faction: 'darkkin_court', delta: 12 },
          wildsCallDelta: 5,
          addMemory: { flag: 'v3_arc_sh_consumed', label: { zh: '吞纳了无影者的沸腾暗影', en: 'Absorbed the Shadowless One’s Shade' } },
        },
      },
      {
        id: 'v3_arc_sh03_walk_past',
        label: { zh: '压低帽檐绕过渡口，不卷入他的执念', en: 'Keep your hood down and slip past the crossing' },
        hint: { zh: '消耗 5 体力 · 安全通过', en: '-5 Stamina · Safe passage' },
        staminaCost: 5,
        effect: {
          narrative: {
            zh: '你快步跨过冰道裂缝，把翻涌的黑影和那道孤寂身影一并甩在暴雪后方。',
            en: 'You hurry over the ice ridge, leaving both traveler and writhing shadow behind.',
          },
        },
      },
    ],
  },
  {
    id: 'v3_arc_shadowless_04',
    arc: 'shadowless_traveler',
    v3Category: 'story_chain',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 6,
    title: { zh: '【没有影子的人 IV】归还影子的黎明垭口', en: '[Shadowless IV] Dawn of the Returned Shadow' },
    description: {
      zh: '深层雪原边缘透下一道罕见的铅灰晨光。那道熟悉的灰斗篷身影最后一次站在路旁，只是这一次，一切终于迎来了它应有的终章。',
      en: 'Rare leaden dawn breaks over the deep pass. The familiar gray cloak stands beside the trail one final time to close what began at the edge.',
    },
    renderDescription: (state) => {
      if (state.worldMemory.some((m) => m.flag === 'v3_arc_sh_anchored')) {
        return {
          zh: '他脚下终于落着一道正常、安静、尺寸刚好的淡灰影子。他微笑摘下风帽致意：“多谢你没有把我推回暗处——前方就是守望塔与心脉了，收下这份老旅人的谢礼吧。”',
          en: 'A normal, quiet shadow finally rests beneath his boots. He lowers his hood with a warm smile: "Thank you for keeping me human. Take this old traveler’s gift for the final stretch."',
        };
      }
      if (state.worldMemory.some((m) => m.flag === 'v3_arc_sh_consumed')) {
        return {
          zh: '雪地上无人站立，唯有你自己的影子正分成两半随风轻轻摇晃，半张灰斗篷安静叠在石桩上，口袋里压着一卷深渊秘物。',
          en: 'No traveler stands here—only your own shadow splitting gently in two beside a folded gray cloak weighted with dark relics.',
        };
      }
      return {
        zh: '灰斗篷旅人最后望了你一眼，缓缓步入无边风雪深处。留在原地的只有一块包着补给的旧布包与半行雪地足印。',
        en: 'With one last glance, the traveler steps into the white horizon, leaving only a small bundle of supplies by the trail.',
      };
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'beacon',
    poolTags: ['main', 'darkkin', 'blizzard'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['whisper_rift', 'dark_cloister', 'howling_ridge', 'blizzard_pass'],
      requiredCompletedEventsAll: ['v3_arc_shadowless_03'],
    },
    choices: [
      {
        id: 'v3_arc_sh04_dawn_finale',
        label: { zh: '接过最后的留赠，目送这段奇遇合上终章', en: 'Accept the parting keepsake and close the journey' },
        hint: { zh: '依据前序抉择获得对应终局回馈并写入跨周目世界记忆', en: 'Rewards reflect your earlier choices + World Flag' },
        declaredMemoryFlags: ['v3_arc_sh_finale'],
        declaredWorldFlags: ['v3_arc_shadowless_resolved'],
        resolve: (state) => {
          if (state.worldMemory.some((m) => m.flag === 'v3_arc_sh_anchored')) {
            return {
              narrative: {
                zh: '他将一枚温热的[[护林骨符]]与一瓶[[精力药剂]]交到你手心：“愿你在尽头依然认得清自己的影子。”说罢，他大步走向南方的微光。',
                en: 'He places a warm [[Ranger Ward Charm]] and [[Stamina Tonic]] in your hand: "Keep hold of your own shadow to the end."',
              },
              addItems: ['ward_charm', 'stamina_tonic'],
              sanityDelta: 12,
              addModifierId: 'ward',
              addMemory: { flag: 'v3_arc_sh_finale', label: { zh: '助无影人找回影子并迎向黎明', en: 'Helped the Shadowless Traveler Reclaim His Shadow' } },
              addWorldFlags: ['v3_arc_shadowless_resolved'],
            };
          }
          if (state.worldMemory.some((m) => m.flag === 'v3_arc_sh_consumed')) {
            return {
              narrative: {
                zh: '你从叠好的灰斗篷下取出[[紫罗兰]]与[[灵泉药剂]]，双生影子替你遮蔽了半边风雪。',
                en: 'Beneath the folded cloak lie a [[Shadow Violet]] and [[Mana Elixir]]; your twin shadow shields you from the gale.',
              },
              addItems: ['violet', 'mana_elixir'],
              manaDelta: 12,
              addMemory: { flag: 'v3_arc_sh_finale', label: { zh: '接纳了无影者的双生暗影', en: 'Carried the Shadowless One’s Twin Shade' } },
              addWorldFlags: ['v3_arc_shadowless_resolved'],
            };
          }
          return {
            narrative: {
              zh: '布包里留着一块[[熟肉]]与 8 枚金币。彼此错过的两道背影终究各自消失在风雪中。',
              en: 'Inside the bundle wait [[Cooked Meat]] and 8 Gold as two solitary paths diverge into the storm.',
            },
            addItems: ['cooked_meat'],
            goldDelta: 8,
            sanityDelta: 4,
            addMemory: { flag: 'v3_arc_sh_finale', label: { zh: '与无影旅人平静道别', en: 'Parted Quietly with the Shadowless Traveler' } },
            addWorldFlags: ['v3_arc_shadowless_resolved'],
          };
        },
      },
    ],
  },

  // ============================================================================
  // Chain B: 荒野中的第二座营地 (second_camp)
  // ============================================================================
  {
    id: 'v3_arc_secondcamp_01',
    arc: 'second_camp',
    v3Category: 'story_chain',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 4,
    title: { zh: '【第二座营地 I】熟悉得令人心惊的石头营地', en: '[Second Camp I] An Uncannily Familiar Campsite' },
    description: {
      zh: '林间背风岩下竟然整整齐齐扎着一座微型营地：火石摆法、挂水囊的松枝高度、乃至劈柴时留下的斜刀口——全都和你自己习惯的手法分毫不差。',
      en: 'Beneath a windbreak rock sits a neat little camp whose hearth stones, branch hooks, and angled kindling cuts match your exact personal habits down to the notch.',
    },
    renderDescription: (_state, world) => {
      if (world.pastRuns.length > 0) {
        const last = world.pastRuns[world.pastRuns.length - 1];
        return {
          zh: `林间背风岩下整整齐齐扎着一座微型营地，火石摆法与挂囊高度分毫不差地呼应着你的直觉——甚至角落木桩上还歪斜画着第 ${last.generation} 代「${last.originName.zh}」曾走过的记号。`,
          en: `A neat camp matches your instincts down to the notch, bearing trail marks reminiscent of Generation ${last.generation} (${last.originName.en}).`,
        };
      }
      return {
        zh: '林间背风岩下整整齐齐扎着一座微型营地：火石摆法、挂水囊的松枝高度、乃至劈柴时留下的斜刀口——全都和你自己习惯的手法分毫不差。',
        en: 'Beneath a windbreak rock sits a neat little camp whose hearth stones, branch hooks, and angled kindling cuts match your exact personal habits.',
      };
    },
    category: 'conditional',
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
        id: 'v3_arc_sc01_inspect',
        label: { zh: '蹲下来细查灰烬与生活痕迹的留存时间', en: 'Inspect the hearth ash and living traces closely' },
        hint: { zh: '消耗 4 体力 · +红浆果 · 记下这座“第二营地”的位置', en: '-4 Stamina · +Red Berry · Marks the Second Camp' },
        staminaCost: 4,
        declaredMemoryFlags: ['v3_arc_sc_found'],
        effect: {
          narrative: {
            zh: '石头底压着一包跟你系法一模一样的干果结。你心头一凛，记下了这座幽灵营地的格局继续北上。',
            en: 'Tucked beneath the stone sits dried fruit tied with your own signature knot. Shaken, you memorize the camp’s layout.',
          },
          addItems: ['red_berry'],
          sanityDelta: -3,
          addMemory: { flag: 'v3_arc_sc_found', label: { zh: '发现了与自己习惯完全一致的营地', en: 'Found a Camp Matching Your Own Habits' } },
        },
      },
      {
        id: 'v3_arc_sc01_rest',
        label: { zh: '既来之则安之，先借用合手的石灶喝口热雪水', en: 'Use the familiar hearth to boil snow water and rest' },
        hint: { zh: '+12 体力 · +4 理智', en: '+12 Stamina · +4 Sanity' },
        declaredMemoryFlags: ['v3_arc_sc_found'],
        effect: {
          narrative: {
            zh: '一切都顺手得过分，反而让人踏实地喘了口气。只是起身时总觉得前面还有下一座等着你。',
            en: 'Everything fits your reach effortlessly, restoring your breath—yet you suspect another camp waits further on.',
          },
          staminaDelta: 12,
          sanityDelta: 4,
          addMemory: { flag: 'v3_arc_sc_found', label: { zh: '在熟悉的第二营地稍作喘息', en: 'Rested at the Familiar Second Camp' } },
        },
      },
    ],
  },
  {
    id: 'v3_arc_secondcamp_02',
    arc: 'second_camp',
    v3Category: 'story_chain',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 5,
    weightModifiers: { boostWhenHasFlag: { flag: 'v3_arc_sc_found', multiplier: 3 } },
    title: { zh: '【第二座营地 II】夹在木缝里的倒写营地日志', en: '[Second Camp II] Backwards-Written Camp Journal' },
    description: {
      zh: '你又在一处废弃宿营地发现了完全相同的石头围灶，只是这次松木箱缝里夹着半本湿透的日记。翻开一看，笔迹竟从最后一页往第一页倒着写，字迹活脱脱出自你自己之手。',
      en: 'Another identical campsite appears ahead—this time with a damp journal wedged in the timber. Its entries run from the final page backward, written in your unmistakable handwriting.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['shelter', 'mushroom', 'ruins'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['hunter_cabin', 'fungal_bog', 'old_altar'],
      requiredCompletedEventsAll: ['v3_arc_secondcamp_01'],
    },
    choices: [
      {
        id: 'v3_arc_sc02_read_deep',
        label: { zh: '强忍背脊发凉，一页页顺着倒序读完残页', en: 'Read through the backwards pages despite the chill' },
        hint: { zh: '理智 -6 · +10 法力 · 获得【发掘祝福】', en: '-6 Sanity · +10 Mana · Gain [Blessing of Foraging]' },
        declaredMemoryFlags: ['v3_arc_sc_journal_read'],
        effect: {
          narrative: {
            zh: '上面记载着你还没走过的山谷哪里长着块根、哪段风口易滑——仿佛“另一个周目的你”把生存经验倒着塞进了时间褶皱。',
            en: 'The pages map edible roots and wind-traps you haven’t even reached yet—as though another life folded its survival notes backward.',
          },
          sanityDelta: -6,
          manaDelta: 10,
          addModifierId: 'excavation',
          addMemory: { flag: 'v3_arc_sc_journal_read', label: { zh: '读懂了倒写的荒野营地日志', en: 'Deciphered the Backwards Camp Journal' } },
        },
      },
      {
        id: 'v3_arc_sc02_burn_pages',
        label: { zh: '不信邪，把这本冒充自己的怪书撕碎烧掉', en: 'Tear up and burn the uncanny counterfeit journal' },
        hint: { zh: '消耗 3 体力 · +10 理智 · +磨刀石（书底夹藏）', en: '-3 Stamina · +10 Sanity · +Whetstone' },
        staminaCost: 3,
        declaredMemoryFlags: ['v3_arc_sc_journal_burned'],
        effect: {
          narrative: {
            zh: '纸灰飞散，书脊里滑出一块[[磨刀石]]。你冷冷拍手：“我走的路不需要另一张纸替我写好。”',
            en: 'Ash scatters while a [[Whetstone]] drops from the spine. You refuse to let any script dictate your steps.',
          },
          sanityDelta: 10,
          addItems: ['whetstone'],
          addMemory: { flag: 'v3_arc_sc_journal_burned', label: { zh: '烧毁了倒写的诡异日志', en: 'Burned the Backwards Camp Journal' } },
        },
      },
    ],
  },
  {
    id: 'v3_arc_secondcamp_03',
    arc: 'second_camp',
    v3Category: 'story_chain',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 5,
    title: { zh: '【第二座营地 III】尚有余温的第二个睡袋', en: '[Second Camp III] The Still-Warm Second Bedroll' },
    description: {
      zh: '越往深处走，荒野越像一面巨大的折光镜。这处松岩营地摊着两卷睡袋——左边那卷空着，右边那卷甚至还留着人刚坐起时的凹痕与微弱体温。',
      en: 'Deeper in, the wilds bend like a mirror. Two bedrolls lie unrolled beneath the pines—one empty, the other still holding the faint warmth and hollow of a sleeper who just stood up.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['forest', 'main', 'frostborn', 'blizzard'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['elk_glade', 'whisper_rift', 'frost_gorge'],
      requiredCompletedEventsAll: ['v3_arc_secondcamp_02'],
    },
    choices: [
      {
        id: 'v3_arc_sc03_leave_rations',
        label: { zh: '在空睡袋旁放下一份熟肉或浆果，愿那位同路人平安', en: 'Leave 1 food item beside the warm bedroll as goodwill' },
        hint: { zh: '消耗任意红/黄浆果或熟肉×1 · +12 理智 · 获【愈合祝福】', en: 'Costs 1 Berry/Cooked Meat · +12 Sanity · Gain [Mending]' },
        declaredMemoryFlags: ['v3_arc_sc_shared_camp'],
        condition: {
          requiredItemGroup: {
            itemIds: ['red_berry', 'yellow_berry', 'cooked_meat'],
            totalQuantity: 1,
            label: { zh: '红/黄浆果或熟肉', en: 'Red/Yellow Berry or Cooked Meat' },
          },
        },
        effect: {
          narrative: {
            zh: '无论那是过去的影子还是平行走散的自己，在这片吃人的白雪里多留一份粮食总不会错。',
            en: 'Whether past echo or parallel self, leaving warmth in this white expanse feels wholly right.',
          },
          removeItemGroup: { itemIds: ['red_berry', 'yellow_berry', 'cooked_meat'], totalQuantity: 1 },
          sanityDelta: 12,
          addModifierId: 'mending',
          addMemory: { flag: 'v3_arc_sc_shared_camp', label: { zh: '在第二营地替另一个自己留粮', en: 'Left Rations at the Second Bedroll' } },
        },
      },
      {
        id: 'v3_arc_sc03_search_bedroll',
        label: { zh: '翻开温热的睡袋夹层拿走防身物', en: 'Search the warm bedroll lining for supplies' },
        hint: { zh: '消耗 4 体力 · 理智 -5 · +战地绷带、+精力药剂', en: '-4 Stamina · -5 Sanity · +Field Bandage & Stamina Tonic' },
        staminaCost: 4,
        declaredMemoryFlags: ['v3_arc_sc_looted_camp'],
        effect: {
          narrative: {
            zh: '睡袋枕垫下藏着[[战地绷带]]和[[精力药剂]]——总觉得像是从未来或过去的自己包里顺手拿走的。',
            en: 'Inside the pillow fold rest a [[Field Bandage]] and [[Stamina Tonic]]—as if borrowed straight from your own pack across time.',
          },
          sanityDelta: -5,
          addItems: ['field_bandage', 'stamina_tonic'],
          addMemory: { flag: 'v3_arc_sc_looted_camp', label: { zh: '搜取了温热第二睡袋中的储备', en: 'Claimed Supplies from the Warm Bedroll' } },
        },
      },
    ],
  },
  {
    id: 'v3_arc_secondcamp_04',
    arc: 'second_camp',
    v3Category: 'story_chain',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 6,
    title: { zh: '【第二座营地 IV】营火彼端寄给下一轮的信', en: '[Second Camp IV] Letter Across the Hearth' },
    description: {
      zh: '深雪隘口边立着最后一座几乎一模一样的石砌小营地，风雪里压着一只封好火漆的厚信封，收信人写着：“致仍在风雪里赶路的我自己。”',
      en: 'At the high pass stands the final twin campsite. A wax-sealed letter sits weighted beneath a smooth stone: "To myself, still walking out there."',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'beacon',
    poolTags: ['blizzard', 'darkkin', 'combat'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['howling_ridge', 'blizzard_pass', 'dark_cloister'],
      requiredCompletedEventsAll: ['v3_arc_secondcamp_03'],
    },
    choices: [
      {
        id: 'v3_arc_sc04_seal_letter',
        label: { zh: '拆读后也添上一笔鼓励，让它跨周目留给后来者', en: 'Read it and add a hopeful line for future generations' },
        hint: { zh: '+15 理智 · +熟肉、+10 金币 · 写入跨周目世界标记', en: '+15 Sanity · +Cooked Meat, +10 Gold · Persistent World Flag' },
        declaredMemoryFlags: ['v3_arc_sc_finale'],
        declaredWorldFlags: ['v3_arc_secondcamp_beacon'],
        effect: {
          narrative: {
            zh: '信里只写着一句：“别怕走回头路，也别嫌火小。”你把随附的[[熟肉]]与金币收好，在信尾添上了今天的时间与晴朗祝愿。',
            en: 'Inside reads one line: "Never fear turning back, and never despise a small flame." You pack the enclosed [[Cooked Meat]] and 10 Gold and sign your blessing below.',
          },
          sanityDelta: 15,
          addItems: ['cooked_meat'],
          goldDelta: 10,
          addMemory: { flag: 'v3_arc_sc_finale', label: { zh: '接续了第二座营地的跨周目来信', en: 'Continued the Second Camp Letter' } },
          addWorldFlags: ['v3_arc_secondcamp_beacon'],
        },
      },
      {
        id: 'v3_arc_sc04_take_seal',
        label: { zh: '取走信封里的工具便启程前往终点', en: 'Pocket the enclosed supplies and push for the Core' },
        hint: { zh: '+松脂火把、+10 体力 · +6 理智', en: '+Pine Torch, +10 Stamina, +6 Sanity' },
        declaredMemoryFlags: ['v3_arc_sc_finale'],
        effect: {
          narrative: {
            zh: '信袋底压着一支干透的[[松脂火把]]。无论那座营地究竟属于谁，它确确实实为你点亮了最后一段陡坡。',
            en: 'A dry [[Pine Torch]] rests in the pouch—proof that someone, somewhere, wanted you to reach the summit.',
          },
          addItems: ['pine_torch'],
          staminaDelta: 10,
          sanityDelta: 6,
          addMemory: { flag: 'v3_arc_sc_finale', label: { zh: '收下第二营地尽头的火把遗赠', en: 'Claimed the Torch from the Final Second Camp' } },
        },
      },
    ],
  },

  // ============================================================================
  // Chain C: 被埋葬的钟声 (buried_bell) — 支持调查 / 破坏 / 利用 / 放弃追寻
  // ============================================================================
  {
    id: 'v3_arc_bell_01',
    arc: 'buried_bell',
    v3Category: 'story_chain',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 4,
    title: { zh: '【被埋葬的钟声 I】冻土下方传来的闷重钟鸣', en: '[Buried Bell I] Muffled Toll Beneath the Frost' },
    description: {
      zh: '寂静雪原底下突然震出一声极其低沉的“咚——”，仿佛冰层下面埋着一口十丈高的大铜钟。鞋底的碎雪随着余震轻跳两下，露出一口半埋的旧铜拉环。',
      en: 'A deep bronze toll vibrates straight up through frozen earth—"DOOM"—as if a cathedral bell lies buried beneath the tundra beside a half-exposed brass pull-ring.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'fog', 'darkkin'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['bone_cairn', 'mist_hollow', 'old_altar'],
    },
    choices: [
      {
        id: 'v3_arc_bell01_investigate',
        label: { zh: '清理冰面顺着铜环摸索钟声来源（追寻调查）', en: 'Clear the ice around the brass ring to investigate' },
        hint: { zh: '消耗 5 体力 · 理智 -3 · 开启地下古钟追寻', en: '-5 Stamina · -3 Sanity · Begin investigating the buried bell' },
        staminaCost: 5,
        declaredMemoryFlags: ['v3_arc_bell_investigating'],
        effect: {
          narrative: {
            zh: '铜环连着一道垂直没入黑土的细铜缆，指尖能清晰摸到还在微弱震颤的余波——这口钟被谁故意埋在了荒野地下。',
            en: 'The brass ring anchors a taut cable vanishing into black frost, still humming softly. Someone buried this bell on purpose.',
          },
          sanityDelta: -3,
          addMemory: { flag: 'v3_arc_bell_investigating', label: { zh: '决定追查冻土下埋藏的钟声', en: 'Investigated the Buried Bell' } },
        },
      },
      {
        id: 'v3_arc_bell01_tap_exploit',
        label: { zh: '用铁器敲击铜环，试着借地下震波震松周边藏物（利用）', en: 'Strike the ring to exploit the subterranean tremor' },
        hint: { zh: '消耗 5 体力 · +6 金币、+5 法力 · 引起深层更剧烈钟鸣', en: '-5 Stamina · +6 Gold, +5 Mana · Stirs deeper echoes' },
        staminaCost: 5,
        declaredMemoryFlags: ['v3_arc_bell_exploiting'],
        effect: {
          narrative: {
            zh: '清脆回响顺着冻土传进深处，反震震裂了旁边石缝，震出 6 枚旧币与一缕游离灵气。',
            en: 'Resonance rings down the cable, shaking loose 6 old coins and a pulse of arcane energy from nearby stone.',
          },
          goldDelta: 6,
          manaDelta: 5,
          addMemory: { flag: 'v3_arc_bell_exploiting', label: { zh: '试图利用地下古钟的共鸣震波', en: 'Exploited the Buried Bell’s Tremors' } },
        },
      },
      {
        id: 'v3_arc_bell01_abandon',
        label: { zh: '用石块砸平铜环后掩雪埋死，彻底放弃追寻', en: 'Flatten the brass ring under snow and abandon the search' },
        hint: { zh: '+8 理智 · 彻底终止钟声剧情追寻（不再触发后续）', en: '+8 Sanity · Permanently abandons the Buried Bell chain' },
        declaredMemoryFlags: ['v3_arc_bell_abandoned'],
        effect: {
          narrative: {
            zh: '地下埋着什么都不关活人的事。你用重石盖死铜环并覆上厚雪，稳妥保住了清净与心神。',
            en: 'Whatever sleeps underground is no business of the living. You bury the ring under heavy stone and walk on in peace.',
          },
          sanityDelta: 8,
          addMemory: { flag: 'v3_arc_bell_abandoned', label: { zh: '封死铜环并放弃追寻地下钟声', en: 'Abandoned Search for the Buried Bell' } },
        },
      },
    ],
  },
  {
    id: 'v3_arc_bell_02',
    arc: 'buried_bell',
    v3Category: 'story_chain',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 5,
    title: { zh: '【被埋葬的钟声 II】沉井中的铜绳与旧钟铭', en: '[Buried Bell II] Bronze Rope in the Sunken Shaft' },
    description: {
      zh: '废墟地缝裂开一口深不见底的方形砖井，一根手臂粗的青铜绳索正绷直垂向黑暗深处。每隔十息，井底便传上一记震得胸腔发麻的低鸣。',
      en: 'A square stone shaft yawns open beneath the ruins, a bronze cable stretching taut into black depths while muffled tolls rattle your ribs every ten heartbeats.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'mushroom', 'blizzard'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['old_altar', 'fungal_bog', 'frost_gorge'],
      requiredCompletedEventsAll: ['v3_arc_bell_01'],
      excludedRunFlagsAny: ['v3_arc_bell_abandoned'],
    },
    choices: [
      {
        id: 'v3_arc_bell02_read_inscriptions',
        label: { zh: '借微光拓下井壁铭文并仔细调查（调查线）', en: 'Examine the shaft inscriptions closely (Investigate)' },
        hint: { zh: '消耗 5 体力 · +6 法力 · 揭示古钟原本用以“唤醒”而非警示的历史', en: '-5 Stamina · +6 Mana · Uncovers bell history' },
        staminaCost: 5,
        declaredMemoryFlags: ['v3_arc_bell_investigating'],
        effect: {
          narrative: {
            zh: '井壁铭文记录着古人修建此钟的初衷：荒野核心沉睡时，曾有守钟人敲响大地以安抚冻土下的心脉……直到后来不知谁把它活埋。',
            en: 'Carvings reveal the bell once kept the Wilds Core slumbering peacefully—until someone violently buried the whole belfry underground.',
          },
          manaDelta: 6,
          addMemory: { flag: 'v3_arc_bell_investigating', label: { zh: '破译了沉井壁上的古钟铭文', en: 'Deciphered the Belfry Shaft Inscriptions' } },
        },
      },
      {
        id: 'v3_arc_bell02_cut_rope',
        label: { zh: '用兵器斩断井口青铜拉索（破坏线）', en: 'Sever the taut bronze cable at the rim (Sabotage)' },
        hint: { zh: '消耗 7 体力 · +废铁零件、+磨刀石 · 井底传来沉重坠响', en: '-7 Stamina · +Scrap Metal & Whetstone · Cable snaps' },
        staminaCost: 7,
        declaredMemoryFlags: ['v3_arc_bell_sabotaging'],
        effect: {
          narrative: {
            zh: '青铜索发出刺耳绷断声坠入深渊，下方传出一声惊天动地的闷撞，随后暂时归于死寂。',
            en: 'The bronze cable snaps violently, plunging into the abyss with a thunderous crash below.',
          },
          addItems: ['scrap_metal', 'whetstone'],
          addMemory: { flag: 'v3_arc_bell_sabotaging', label: { zh: '斩断了沉井里的古钟铜索', en: 'Severed the Buried Bell’s Bronze Rope' } },
        },
      },
      {
        id: 'v3_arc_bell02_tune_mana',
        label: { zh: '向井底钟鸣灌注法力汲取共鸣频率（利用线）', en: 'Channel mana down the shaft to siphon its resonance (Exploit)' },
        hint: { zh: '消耗 5 法力 · 恢复 16 法力（净 +11）、+灵泉药剂 · 荒野呼唤 +3', en: '-5 Mana · +16 Mana (Net +11) & +Mana Elixir · Wilds Call +3' },
        manaCost: 5,
        declaredMemoryFlags: ['v3_arc_bell_exploiting'],
        effect: {
          narrative: {
            zh: '你的灵力与地下大钟产生共振，成倍的幽蓝能量顺着井口倒冲上来，凝结成一瓶[[灵泉药剂]]！',
            en: 'Your spell locks into the bell’s cadence, surging back up the shaft to fill you and condense a [[Mana Elixir]]!',
          },
          manaDelta: 16,
          addItems: ['mana_elixir'],
          wildsCallDelta: 3,
          addMemory: { flag: 'v3_arc_bell_exploiting', label: { zh: '借沉井钟鸣汲取了地脉法力', en: 'Siphoned Ley-Mana from the Sunken Bell' } },
        },
      },
    ],
  },
  {
    id: 'v3_arc_bell_03',
    arc: 'buried_bell',
    v3Category: 'story_chain',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 5,
    title: { zh: '【被埋葬的钟声 III】冻裂地表的倾斜钟楼顶', en: '[Buried Bell III] Shattered Belfry Spire' },
    description: {
      zh: '越靠近深处裂隙，地下的大钟越躁动。前方冰崖竟然拱出半截倒栽葱般的青铜钟楼尖顶，半颗巨大的铜钟舌正悬在裂口正中缓缓摆动。',
      en: 'Near the deep rifts, half an ancient bronze belfry spire juts upside-down from cracked ice, its massive clapper swinging sluggishly inside the breach.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['main', 'ruins', 'blizzard', 'darkkin'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['whisper_rift', 'old_altar', 'frost_gorge', 'dark_cloister'],
      requiredCompletedEventsAll: ['v3_arc_bell_02'],
      excludedRunFlagsAny: ['v3_arc_bell_abandoned'],
    },
    choices: [
      {
        id: 'v3_arc_bell03_study_clapper',
        label: { zh: '细察钟舌上刻的守钟人名单与最后封印日期（调查）', en: 'Inspect the names etched along the clapper (Investigate)' },
        hint: { zh: '消耗 4 体力 · +8 理智 · 获悉古钟是镇压异变的“调音器”', en: '-4 Stamina · +8 Sanity · Learns the bell’s true purpose' },
        staminaCost: 4,
        declaredMemoryFlags: ['v3_arc_bell_truth_known'],
        effect: {
          narrative: {
            zh: '铜钟舌面刻着守钟一族的遗愿：“心脉过噪时敲三声，切勿令哑钟沉入永冻。”原来荒野之所以疯狂低语，正是因为无人再准时敲钟。',
            en: 'Etched along the clapper: "Strike thrice when the Heart grows shrill; never let the bell go mute." The wilds grew maddened only when the bell was silenced.',
          },
          sanityDelta: 8,
          addMemory: { flag: 'v3_arc_bell_truth_known', label: { zh: '知晓了守钟人与调音古钟的真相', en: 'Learned the Bellkeepers’ Secret' } },
        },
      },
      {
        id: 'v3_arc_bell03_wedge_clapper',
        label: { zh: '用石楔与废铁卡死钟舌，准备彻底毁掉它（破坏）', en: 'Wedge the clapper tight with stone to wreck it (Sabotage)' },
        hint: { zh: '消耗 7 体力 · +10 金币、+秘银锻石 · 钟鸣陷入尖锐卡顿', en: '-7 Stamina · +10 Gold & Forge Stone' },
        staminaCost: 7,
        declaredMemoryFlags: ['v3_arc_bell_wedged'],
        effect: {
          narrative: {
            zh: '你用碎石硬生生卡住巨大钟舌，顺手掰下一块嵌在铜饰里的[[秘银锻石]]。整座地下钟楼发出一声痛苦的金属呻吟。',
            en: 'You jam heavy stones against the clapper and pry loose a [[Runed Forge Stone]] as the spire groans in pain.',
          },
          goldDelta: 10,
          addItems: ['enhance_stone'],
          addMemory: { flag: 'v3_arc_bell_wedged', label: { zh: '用石楔卡死了地下钟舌', en: 'Wedged the Sunken Bell’s Clapper' } },
        },
      },
      {
        id: 'v3_arc_bell03_ring_power',
        label: { zh: '狠狠撞响钟舌一次，以音波震裂附近冻岩搜刮资源（利用）', en: 'Strike the clapper hard to shatter nearby frost seams (Exploit)' },
        hint: { zh: '消耗 6 体力 · 理智 -6 · +霜铁战斧或秘银锻石概率 · 荒野呼唤 +5', en: '-6 Stamina · -6 Sanity · Salvage & Wilds Call +5' },
        staminaCost: 6,
        declaredMemoryFlags: ['v3_arc_bell_rung_loud'],
        effect: {
          narrative: {
            zh: '“嗡————！！”震耳欲聋的青铜声波掀翻积雪，崖壁崩落出前人封冻的[[秘银锻石]]与 8 金币，整个峡谷都在回响中战栗。',
            en: '"BOOOOM—!!" Shockwaves peel ice from the cliffs, dropping a [[Runed Forge Stone]] and 8 Gold at your feet.',
          },
          sanityDelta: -6,
          addItems: ['enhance_stone'],
          goldDelta: 8,
          wildsCallDelta: 5,
          addMemory: { flag: 'v3_arc_bell_rung_loud', label: { zh: '重敲地下铜钟震出战利品', en: 'Struck the Sunken Bell for Salvage' } },
        },
      },
      {
        id: 'v3_arc_bell03_walk_away',
        label: { zh: '到此为止，放弃继续追查这口不祥古钟（放弃）', en: 'Stop here and walk away from the spire (Abandon)' },
        hint: { zh: '+6 理智 · 终止后续钟声推进', en: '+6 Sanity · Ends the Bell chain' },
        declaredMemoryFlags: ['v3_arc_bell_abandoned'],
        effect: {
          narrative: {
            zh: '你退离发出嗡鸣的青铜尖顶，决定把全部精力留给活着走出荒野。',
            en: 'Stepping back from the humming spire, you decide survival matters more than buried brass.',
          },
          sanityDelta: 6,
          addMemory: { flag: 'v3_arc_bell_abandoned', label: { zh: '在钟楼尖顶前决定放弃追寻', en: 'Walked Away at the Shattered Spire' } },
        },
      },
    ],
  },
  {
    id: 'v3_arc_bell_04',
    arc: 'buried_bell',
    v3Category: 'story_chain',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 6,
    title: { zh: '【被埋葬的钟声 IV】永冻之钟的最终抉择', en: '[Buried Bell IV] Final Toll of the Frozen Bell' },
    description: {
      zh: '冰层最深处敞开一方圆形冻室，传闻中被埋葬百年的巨大青铜古钟终于完整展露在眼前——钟壁布满霜纹与裂痕，此刻只等最后一次敲击决定它的归宿。',
      en: 'A circular ice vault opens in the deep ridge, revealing the colossal buried bronze bell in full—frost-veined and scarred, awaiting one final act.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'beacon',
    poolTags: ['blizzard', 'darkkin', 'combat', 'main'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['whisper_rift', 'howling_ridge', 'blizzard_pass', 'dark_cloister'],
      requiredCompletedEventsAll: ['v3_arc_bell_03'],
      excludedRunFlagsAny: ['v3_arc_bell_abandoned'],
    },
    choices: [
      {
        id: 'v3_arc_bell04_sound_harmony',
        label: { zh: '【调查结局】依照守钟古法轻敲三声，重新调顺荒野低语', en: '[Investigate] Strike thrice by the Bellkeepers’ rite' },
        hint: { zh: '需了解真相或和平探索 · +18 理智 · 清除【侵心诅咒】· 写入世界标记（钟声重鸣）', en: '+18 Sanity · Clears [Mind Rot] · Permanent World Flag' },
        declaredMemoryFlags: ['v3_arc_bell_finale_harmony'],
        declaredWorldFlags: ['v3_arc_bell_harmonized'],
        condition: {
          excludedRunFlagsAny: ['v3_arc_bell_wedged'],
          hiddenIfUnmet: true,
        },
        effect: {
          narrative: {
            zh: '三声清越绵长的铜鸣穿透暴雪。焦躁的低语竟随之平缓成深沉呼吸，天地瞬间清明，一道久违的宁静护佑落入你胸膛。',
            en: 'Three measured tolls roll cleanly across the storm. Frantic whispers settle into steady breath, leaving clear sanity and [Ward].',
          },
          sanityDelta: 18,
          removeModifierId: 'mind_rot',
          addModifierId: 'ward',
          wildsCallDelta: -6,
          addMemory: { flag: 'v3_arc_bell_finale_harmony', label: { zh: '三敲古钟暂歇荒野狂躁', en: 'Harmonized the Buried Bell' } },
          addWorldFlags: ['v3_arc_bell_harmonized'],
        },
      },
      {
        id: 'v3_arc_bell04_shatter_bell',
        label: { zh: '【破坏结局】用「余烬弹」或重击彻底震碎钟壁', en: '[Sabotage] Shatter the ancient bronze bell forever' },
        hint: { zh: '消耗 8 体力 · +基础战斗力 +1 · +护林骨符 · 永久写入钟毁标记', en: '-8 Stamina · +1 Base Combat, +Ward Charm · World Flag' },
        staminaCost: 8,
        declaredMemoryFlags: ['v3_arc_bell_finale_shattered'],
        declaredWorldFlags: ['v3_arc_bell_destroyed'],
        condition: {
          excludedRunFlagsAny: ['v3_arc_bell_truth_known'],
          hiddenIfUnmet: true,
        },
        effect: {
          narrative: {
            zh: '百年铜钟沿旧裂纹轰然崩解！飞散铜片中落出一枚镇钟[[护林骨符]]，你的战意也随之更悍三分——自此后荒野再无钟声。',
            en: 'The century-old bell splits along its cracks, freeing a [[Ranger Ward Charm]] and steeling your strike (+1 Base Combat). Silence claims the vault.',
          },
          baseCombatDelta: 1,
          addItems: ['ward_charm'],
          addMemory: { flag: 'v3_arc_bell_finale_shattered', label: { zh: '彻底击碎了被埋葬的古钟', en: 'Shattered the Buried Bell Forever' } },
          addWorldFlags: ['v3_arc_bell_destroyed'],
        },
      },
      {
        id: 'v3_arc_bell04_siphon_finale',
        label: { zh: '【利用结局】趁钟鸣沸腾抽干全部灵脉后离去', en: '[Exploit] Drain the bell’s remaining ley-energy dry' },
        hint: { zh: '+20 法力 · +灵泉药剂、+8 金币 · 理智 -6 · 写入世界标记', en: '+20 Mana, +Mana Elixir, +8 Gold, -6 Sanity · World Flag' },
        declaredMemoryFlags: ['v3_arc_bell_finale_drained'],
        declaredWorldFlags: ['v3_arc_bell_drained'],
        effect: {
          narrative: {
            zh: '你将古钟残存的灵能榨取殆尽，换回满溢法力与[[灵泉药剂]]，留下哑口死沉的青铜空壳在冰窟里渐渐暗淡。',
            en: 'You siphon every drop of ley-resonance into mana and a [[Mana Elixir]], leaving a mute bronze husk cooling in the dark.',
          },
          manaDelta: 20,
          addItems: ['mana_elixir'],
          goldDelta: 8,
          sanityDelta: -6,
          addMemory: { flag: 'v3_arc_bell_finale_drained', label: { zh: '抽干了永冻古钟的残余灵能', en: 'Drained the Buried Bell Dry' } },
          addWorldFlags: ['v3_arc_bell_drained'],
        },
      },
    ],
  },

  // ============================================================================
  // Chain D: 饥饿的神明 (hungry_god) [Batch 4]
  // ============================================================================
  {
    id: 'v3_arc_hunger_01',
    arc: 'hungry_god',
    v3Category: 'story_chain',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 4,
    title: { zh: '【饥饿的神明 I】雪岩凹槽里的空石碗', en: '[Hungry God I] Empty Stone Bowl in the Niche' },
    description: {
      zh: '碎石碑凹龛里放着一只粗糙的灰石碗，碗底干净得像被舔过一样，碗边用暗红色染料画着一张大张的嘴。你路过时，自己的肚子也配合地轻轻咕噜了一声。',
      en: 'A rough stone bowl sits spotless in a niche, rimmed with a red-ochre painted open mouth. As you pass, a strange hollow rumble echoes in your own stomach.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'fog', 'darkkin'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['bone_cairn', 'old_altar', 'mist_hollow'],
    },
    choices: [
      {
        id: 'v3_arc_hu01_offer_food',
        label: { zh: '往石碗里放 1 份生肉或浆果供奉这尊贪食的存在', en: 'Place 1 Raw Meat or Berry into the stone bowl' },
        hint: { zh: '消耗红/黄浆果或生肉×1 · +6 法力 · 开启长期供奉路线', en: 'Costs 1 food · +6 Mana · Begins Devout Offering path' },
        declaredMemoryFlags: ['v3_arc_hu_fed_1'],
        condition: {
          requiredItemGroup: {
            itemIds: ['red_berry', 'yellow_berry', 'raw_meat'],
            totalQuantity: 1,
            label: { zh: '红/黄浆果或生肉', en: 'Red/Yellow Berry or Raw Meat' },
          },
        },
        effect: {
          narrative: {
            zh: '食物刚落进石碗便像渗入雪水般无声消失。石龛里传来一声满足的叹息，一缕灵力绕上你的手腕。',
            en: 'The offering sinks noiselessly into porous stone. A satisfied sigh rises from the niche, winding faint mana around your wrist.',
          },
          removeItemGroup: { itemIds: ['red_berry', 'yellow_berry', 'raw_meat'], totalQuantity: 1 },
          manaDelta: 6,
          addMemory: { flag: 'v3_arc_hu_fed_1', label: { zh: '第一次向凹石空碗投食供奉', en: 'Fed the Empty Stone Bowl' } },
        },
      },
      {
        id: 'v3_arc_hu01_refuse',
        label: { zh: '翻扣空石碗，冷笑：“自己都吃不饱还养神？”', en: 'Turn the bowl upside down: "Feed yourself—I’m starving too."' },
        hint: { zh: '+5 理智 · +4 金币（碗底压着一枚旧币）· 开启拒绝供奉路线', en: '+5 Sanity · +4 Gold · Begins Defiant Refusal path' },
        declaredMemoryFlags: ['v3_arc_hu_refused_1'],
        effect: {
          narrative: {
            zh: '你扣翻石碗，意外露出一枚压在碗底的 4 金币。背后岩壁轻轻震了一下，像被冒犯的贪婪喉咙咽了口冷气。',
            en: 'Flipping the bowl exposes 4 Gold underneath. Stone behind you shudders with muffled indignation.',
          },
          goldDelta: 4,
          sanityDelta: 5,
          addMemory: { flag: 'v3_arc_hu_refused_1', label: { zh: '翻扣空碗拒绝供奉饥饿存在', en: 'Refused the Empty Stone Bowl' } },
        },
      },
    ],
  },
  {
    id: 'v3_arc_hunger_02',
    arc: 'hungry_god',
    v3Category: 'story_chain',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 5,
    title: { zh: '【饥饿的神明 II】吞食热气的石龛獠牙', en: '[Hungry God II] Heat-Devouring Stone Shrine' },
    description: {
      zh: '沼泽边缘的半塌神龛口正像风箱一样往里吸气，连你呼出的白雾和周围空气里的微弱暖意都被那双石雕饕餮之口源源不断吞咽下去。',
      en: 'A half-sunken shrine draws air inward like bellows, swallowing your warm breath and the surrounding heat into carved stone jaws.',
    },
    renderDescription: (state) => {
      if (state.worldMemory.some((m) => m.flag === 'v3_arc_hu_fed_1')) {
        return {
          zh: '先前尝过甜头的石口认出了你的气味，亲昵却又贪得无厌地轻张上下颌，等着你再次投下更大的供品。',
          en: 'Recognizing your scent from the first offering, the carved jaws part eagerly, begging for a richer morsel.',
        };
      }
      return {
        zh: '被你扣翻过石碗的饥饿存在显然记了仇——石龛里的风箱吸力带着明显恶意，正试图抽空你腹中的热量！',
        en: 'Offended by your earlier refusal, the hungry stone jaws suck viciously at the warmth inside your coat!',
      };
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'mushroom', 'main'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['old_altar', 'fungal_bog', 'whisper_rift'],
      requiredCompletedEventsAll: ['v3_arc_hunger_01'],
    },
    choices: [
      {
        id: 'v3_arc_hu02_feed_more',
        label: { zh: '继续供奉 1 份食物换取【发掘祝福】', en: 'Offer another food item for [Blessing of Foraging]' },
        hint: { zh: '消耗熟肉/野猪肉/奶白蘑菇/红或黄浆果×1 · 获得【发掘祝福】· 荒野呼唤 +3', en: 'Costs 1 food · Gain [Blessing of Foraging] · Wilds Call +3' },
        declaredMemoryFlags: ['v3_arc_hu_fed_2'],
        condition: {
          requiredItemGroup: {
            itemIds: ['cooked_meat', 'boar_meat', 'milk_mushroom', 'red_berry', 'yellow_berry'],
            totalQuantity: 1,
            label: { zh: '肉类、蘑菇或浆果', en: 'Meat, Mushroom, or Berry' },
          },
        },
        effect: {
          narrative: {
            zh: '石口咔嚓吞掉供奉后吐出一阵暖风，一股【发掘祝福】缠上你的指尖，仿佛在替它的长久信徒攒粮。',
            en: 'Stone jaws crunch down your gift and exhale [Blessing of Foraging]—fattening its future provider.',
          },
          removeItemGroup: { itemIds: ['cooked_meat', 'boar_meat', 'milk_mushroom', 'red_berry', 'yellow_berry'], totalQuantity: 1 },
          addModifierId: 'excavation',
          wildsCallDelta: 3,
          addMemory: { flag: 'v3_arc_hu_fed_2', label: { zh: '再度向饥饿神龛献上食物', en: 'Offered a Second Feast to the Hungry Shrine' } },
        },
      },
      {
        id: 'v3_arc_hu02_stuff_stone',
        label: { zh: '抄起一块硬石头死死塞住石口（坚决拒绝）', en: 'Jam a boulder straight into the stone jaws (Refuse)' },
        hint: { zh: '消耗 6 体力 · -5 饱食 · +8 理智 · 坚持拒食路线', en: '-6 Stamina · -5 Satiety · +8 Sanity' },
        staminaCost: 6,
        declaredMemoryFlags: ['v3_arc_hu_refused_2'],
        effect: {
          narrative: {
            zh: '灰石卡住饕餮嘴角的刹那，四周刺骨吸力嘎然而止！虽被抽走一点饥饿感，你的脊椎却挺得笔直。',
            en: 'Wedged tight with granite, the unnatural suction chokes off at once!',
          },
          satietyDelta: -5,
          sanityDelta: 8,
          addMemory: { flag: 'v3_arc_hu_refused_2', label: { zh: '用石块塞住了饥饿神龛的嘴', en: 'Choked the Hungry Shrine with Stone' } },
        },
      },
    ],
  },
  {
    id: 'v3_arc_hunger_03',
    arc: 'hungry_god',
    v3Category: 'story_chain',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 5,
    title: { zh: '【饥饿的神明 III】饥馑使徒的空盘邀宴', en: '[Hungry God III] Banquet of the Famished Apostle' },
    description: {
      zh: '冰风谷深处坐着一位身形干瘦如枯枝的石衣使徒，面前摆着一只裂纹大铜盘。它盯着你的胃袋与背包，发出饥肠辘辘的金属摩擦声。',
      en: 'A twig-thin stone-robed apostle sits behind a cracked bronze platter in the gorge, staring straight at your pack while its ribs grate like starving metal.',
    },
    renderDescription: (state) => {
      const fedCount =
        (state.worldMemory.some((m) => m.flag === 'v3_arc_hu_fed_1') ? 1 : 0) +
        (state.worldMemory.some((m) => m.flag === 'v3_arc_hu_fed_2') ? 1 : 0);
      if (fedCount >= 2) {
        return {
          zh: '石衣使徒向忠诚供奉了两次的你微微躬身：“吾主甚喜你的慷慨……再献上一枚祭品或一口鲜血，便赐你永不枯竭的盛宴之印。”',
          en: 'The apostle bows to its faithful feeder: "Our Lord savors your generosity... one more offering seals the Banquet Covenant."',
        };
      }
      return {
        zh: '石衣使徒冷冷举起空铜盘指着你的咽喉：“两次驳逆吾主之口，如今要么交出代价，要么尝尝被剥夺饱食的滋味。”',
        en: 'The famished apostle levels the empty platter at your throat: "Twice you defied the Hunger. Pay tribute now, or taste true famine!"',
      };
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['darkkin', 'blizzard', 'frostborn', 'combat'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['dark_cloister', 'frost_gorge', 'howling_ridge'],
      requiredCompletedEventsAll: ['v3_arc_hunger_02'],
    },
    choices: [
      {
        id: 'v3_arc_hu03_feast_offering',
        label: { zh: '献上「祭坛遗物」或 10 金币与 4 点生命以完成大供奉', en: 'Offer 10 Gold & 4 HP to complete the grand tribute' },
        hint: { zh: '花费 10 金币、-4 生命 · +15 法力 · +秘银锻石 · 步入饱足盟约', en: 'Costs 10 Gold & -4 HP · +15 Mana & Forge Stone' },
        goldCost: 10,
        declaredMemoryFlags: ['v3_arc_hu_covenant'],
        condition: { minHp: 4 },
        effect: {
          narrative: {
            zh: '铜盘轰然燃起暗金火焰吞没供品，使徒欣喜捧出一枚[[秘银锻石]]，并为你开启最后一殿的大门。',
            en: 'Dark gold fire consumes the tribute; the apostle presents a [[Runed Forge Stone]] and bows you toward the final sanctum.',
          },
          hpDelta: -4,
          manaDelta: 15,
          addItems: ['enhance_stone'],
          addMemory: { flag: 'v3_arc_hu_covenant', label: { zh: '向饥馑使徒献上了大供奉', en: 'Paid Grand Tribute to the Famished Apostle' } },
        },
      },
      {
        id: 'v3_arc_hu03_defy_starve',
        label: { zh: '一脚踢翻铜盘，绝不向贪得无厌的荒野神明屈服', en: 'Kick the bronze platter away in outright defiance' },
        hint: { zh: '消耗 6 体力 · 染上【饥渴诅咒】· +12 理智 · 步入不屈终章', en: '-6 Stamina · Gain [Hunger] · +12 Sanity' },
        staminaCost: 6,
        declaredMemoryFlags: ['v3_arc_hu_defied'],
        effect: {
          narrative: {
            zh: '铜盘翻滚跌入冰缝！石衣使徒发出尖啸化作碎石崩散，临消散前朝你降下一道【饥渴诅咒】，但你的意志彻底挣脱了它。',
            en: 'The platter tumbles into the gorge! The apostle shatters into scree, cursing you with [Hunger] while leaving your will unbroken.',
          },
          addModifierId: 'parched',
          sanityDelta: 12,
          addMemory: { flag: 'v3_arc_hu_defied', label: { zh: '踢翻铜盘彻底反抗饥饿使徒', en: 'Shattered the Famished Apostle’s Platter' } },
        },
      },
    ],
  },
  {
    id: 'v3_arc_hunger_04',
    arc: 'hungry_god',
    v3Category: 'story_chain',
    weightModel: 'rarity',
    rarity: 'rare',
    baseWeight: 6,
    title: { zh: '【饥饿的神明 IV】饱足圣约或枯槁终局', en: '[Hungry God IV] Feast Covenant or Withered Silence' },
    description: {
      zh: '深渊边缘的古餐桌遗迹终于映入眼帘。巨石王座上空无一物，唯有餐桌两端的石碗在此刻一锤定音，结算你一路以来对“饥饿”的态度。',
      en: 'At the edge of the deep stands a colossal stone banquet throne. Empty yet watching, it weighs every crumb you offered or withheld along the way.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'beacon',
    poolTags: ['darkkin', 'blizzard', 'combat'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['dark_cloister', 'blizzard_pass', 'howling_ridge'],
      requiredCompletedEventsAll: ['v3_arc_hunger_03'],
    },
    choices: [
      {
        id: 'v3_arc_hu04_feast_blessing',
        label: { zh: '【供奉收束】坐上王座侧席，领受“永饱与强体”的盛宴馈赠', en: '[Offering Ending] Claim the Banquet Blessing at the Throne' },
        hint: { zh: '需前期走供奉路线 · +35 饱食、+20 体力、+熟麋鹿级营养外的+2生命上限 · 写入世界标记', en: 'Requires offering path · +35 Satiety, +20 Stamina, +2 Max HP · World Flag' },
        declaredMemoryFlags: ['v3_arc_hu_finale_fed'],
        declaredWorldFlags: ['v3_arc_hungergod_sated'],
        condition: {
          requiredRunFlagsAll: ['v3_arc_hu_covenant'],
          hiddenIfUnmet: true,
        },
        effect: {
          narrative: {
            zh: '石碗自己盛满热腾腾的灵芝珍汤。饮尽之后，多年挥之不去的虚弱感彻底消散（生命上限 +2，饱食体力大增），荒野在后世也将记住这尊被喂饱的古神。',
            en: 'The stone bowl brims with steaming marrow broth. Drinking it leaves you permanently hardier (+2 Max HP, +35 Satiety, +20 Stamina).',
          },
          maxHpDelta: 2,
          hpDelta: 4,
          satietyDelta: 35,
          staminaDelta: 20,
          wildsCallDelta: 4,
          addMemory: { flag: 'v3_arc_hu_finale_fed', label: { zh: '喂饱了荒野中的饥饿神明', en: 'Sated the Hungry God of the Wilds' } },
          addWorldFlags: ['v3_arc_hungergod_sated'],
        },
      },
      {
        id: 'v3_arc_hu04_starve_rebellion',
        label: { zh: '【反抗收束】击碎空碗清除饥渴诅咒，将神龛化作普通山石', en: '[Defiance Ending] Shatter the empty bowl and purge [Hunger]' },
        hint: { zh: '清除【饥渴诅咒】· +18 理智 · +祭坛遗物 · 写入世界标记', en: 'Clears [Hunger] · +18 Sanity · +Altar Relic · World Flag' },
        declaredMemoryFlags: ['v3_arc_hu_finale_starved'],
        declaredWorldFlags: ['v3_arc_hungergod_denied'],
        effect: {
          narrative: {
            zh: '最后一记重击敲碎巨碗，纠缠脏腑的饥渴诅咒随之彻底消散！一块凝固残渣里的[[祭坛遗物]]滚落脚下——饿死的神明，才不会再向旅人讨食。',
            en: 'One final blow shatters the giant bowl, snapping [Hunger] clean away and freeing an [[Altar Relic]]. A starved idol begs no more.',
          },
          removeModifierId: 'parched',
          sanityDelta: 18,
          addItems: ['altar_relic'],
          addMemory: { flag: 'v3_arc_hu_finale_starved', label: { zh: '击碎餐桌彻底断绝饥饿神明的香火', en: 'Defied and Starved the Hungry God' } },
          addWorldFlags: ['v3_arc_hungergod_denied'],
        },
      },
    ],
  },
];

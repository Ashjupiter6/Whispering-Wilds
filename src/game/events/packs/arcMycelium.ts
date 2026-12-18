import {
  ALL_BERRY_ITEM_IDS,
  REPUTATION_DELTA_TIERS,
  RESOURCE_CONFIG,
  WILDS_CALL_TIERS,
} from '../../config.ts';
import type { GameEvent, GameState, WorldHistory } from '../../types.ts';
import { normalizeUnitRoll, pickFromPool } from '../resolver.ts';
import { getAvailableCorpseItems, getConsumableGentleOrchardGen } from '../worldRelations.ts';

export const E12_OUTER_BERRY_POOL = ['red_berry', 'yellow_berry', 'blue_berry'] as const;

export function getE03ForceHarvestPoisonChance(wildsCall: number): number {
  if (wildsCall <= WILDS_CALL_TIERS.alert.max) return 0.1;
  if (wildsCall <= WILDS_CALL_TIERS.danger.max) return 0.2;
  if (wildsCall <= WILDS_CALL_TIERS.warped.max) return 0.25;
  return 0.3;
}

export function getE12OuterBerriesBleedChance(wildsCall: number): number {
  if (wildsCall <= WILDS_CALL_TIERS.danger.max) return 0.1;
  return 0.2;
}

function getLastDeathRun(world: WorldHistory) {
  for (let i = world.pastRuns.length - 1; i >= 0; i -= 1) {
    const run = world.pastRuns[i];
    if (run.ending === 'DEATH_NORMAL' || run.ending === 'DEVOURED_BY_WILDS') {
      return run;
    }
  }
  return undefined;
}

function hasForestCorpseRelic(world: WorldHistory): boolean {
  return world.corpses.some((c) => {
    if (
      (c.nodeId !== 'pine_trail' && c.nodeId !== 'elk_glade' && c.nodeId !== 'fungal_bog') ||
      c.looted
    ) {
      return false;
    }
    const past = world.pastRuns.find((r) => r.generation === c.generation);
    if (past && past.ending !== 'DEATH_NORMAL') return false;
    return getAvailableCorpseItems(c).length > 0;
  });
}

/**
 * 植物与菌丝暗线（Batch 2：E01 / E03 / E07 / E12）
 * 严格遵循“仅实现 CONFIRMED 内容、PROPOSAL 待 ChatGPT 定稿、BLOCKED 强制 Fail-Closed”。
 */
export const ARC_MYCELIUM_EVENTS: GameEvent[] = [
  // E01 倒悬的树脂林
  {
    id: 'event_b2_inverted_resin_grove',
    code: 'E01',
    arc: 'mycelium',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '倒悬的树脂林', en: 'Inverted Resin Grove' },
    description: {
      zh: '几棵枯死的巨木像被倒插进泥土般枝干朝下，琥珀色的浓稠松脂顺着藤蔓缓缓滴落。半凝固的树脂团里封存着几枚虫壳——若你凑得够近，似乎还能看见里面蜷缩着一截褪色的布条。',
      en: 'Dead giant trunks stand upside down like roots in the sky, dripping thick amber resin down tangled vines. Faint cloth scraps and husks sleep within the half-hardened sap.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['forest', 'mushroom'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['elk_glade', 'fungal_bog'],
    },
    choices: [
      {
        id: 'e01_scrape_resin',
        label: { zh: '用工具缓慢刮取树脂 [待接入]', en: 'Scrape Resin Slowly [Pending]' },
        hint: { zh: '需松脂/坚韧藤蔓物品与荆棘丛敌怪实装', en: 'Awaiting resin/vine items & thorn enemy' },
        pendingFeatureTag: 'item:unregistered',
      },
      {
        id: 'e01_melt_with_torch',
        label: { zh: '【持有火源】用火焰融化琥珀团 [待接入]', en: '[Fire Source] Melt Amber [Pending]' },
        hint: { zh: '树心来源与强化涂层尚未定稿', en: 'Tree Heart source & Coating pending' },
        pendingFeatureTag: 'item:unregistered',
      },
      {
        id: 'e01_melt_with_fireblast',
        label: { zh: '【隐藏·掌握爆炎】焚融树脂 [未核实]', en: '[Hidden · Fireblast] Melt Resin [Pending]' },
        pendingFeatureTag: 'spell:fireblast',
        condition: { hiddenIfUnmet: true },
      },
      {
        id: 'e01_extract_life_essence',
        label: { zh: '【隐藏·仪式匕首】剖开树脂汲取生命精华 [待接入]', en: '[Hidden] Extract Life Essence [Pending]' },
        pendingFeatureTag: 'item:unregistered',
        condition: { hiddenIfUnmet: true },
      },
      {
        id: 'e01_listen_forest_echo',
        label: {
          zh: '将耳贴在树脂团上倾听',
          en: 'Press Your Ear to the Resin Cluster',
        },
        hint: {
          zh: '消耗 10 理智；探听林间心跳，若密林曾有前任未搜刮遗体，或许能寻回一件遗物',
          en: 'Costs 10 Sanity; listen for the forest pulse and recover a forgotten relic from fallen predecessors if one remains',
        },
        declaredMemoryFlags: ['b2_e01_forest_echo_heard'],
        declaredWorldFlags: ['b2_forest_echo'],
        condition: {
          maxSanity: RESOURCE_CONFIG.lowSanityThreshold,
          hiddenIfUnmet: true,
        },
        resolve: (state: GameState, world?: WorldHistory) => {
          const canTransfer = world ? hasForestCorpseRelic(world) : false;
          if (state.generation >= 2 && canTransfer) {
            return {
              narrative: {
                zh: '树脂深处传来微弱而急促的心跳。裂缝张开，你从凝固的琥珀与前代旅人残存的行囊中取出了尚未被他人触碰的真实遗物——连同昔日的刻痕一并留在了手心。',
                en: 'A faint heartbeat echoes inside the resin. You extract an intact relic from your fallen predecessor’s unlooted remains in the woods, carrying every scar and notch intact.',
              },
              sanityDelta: -10,
              transferCorpseRelicFromNodes: ['pine_trail', 'elk_glade', 'fungal_bog'],
              addMemory: {
                flag: 'b2_e01_forest_echo_heard',
                label: { zh: '倾听了树脂林的回声', en: 'Heard the Forest Echo in Resin' },
              },
              addWorldFlags: ['b2_forest_echo'],
            };
          }
          return {
            narrative: {
              zh: '你将耳朵贴紧微温的琥珀壁，只听见林海深处传来模糊如心跳的脉动。树心之下空无一物，没有凭空掉出任何实物，但菌丝与松脂记住你此刻的倾听。',
              en: 'You press your ear against the warm amber. Only a muffled heartbeat stirs within—no unanchored relic materializes, yet the grove remembers you listened.',
            },
            sanityDelta: -10,
            addMemory: {
              flag: 'b2_e01_forest_echo_heard',
              label: { zh: '倾听了树脂林的回声', en: 'Heard the Forest Echo in Resin' },
            },
            addWorldFlags: ['b2_forest_echo'],
          };
        },
      },
      {
        id: 'e01_leave',
        label: { zh: '记下这片倒悬林的位置，转身离开', en: 'Mark the grove and move on' },
        effect: {
          narrative: {
            zh: '你没有惊动滴落暗红汁液的倒悬巨木，沿着雪辙离开了这片诡异林地。',
            en: 'Leaving the dripping amber trunks undisturbed, you slip back onto the snow trail.',
          },
        },
      },
    ],
  },

  // E03 满口秽语的菌圈
  {
    id: 'event_b2_profane_mushroom_ring',
    code: 'E03',
    arc: 'mycelium',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '满口秽语的菌圈', en: 'Profane Mushroom Ring' },
    description: {
      zh: '一圈肥硕的奶白蘑菇与松茸围在腐木旁，正中央几朵紫斑菌盖一鼓一鼓地喷着孢子，用尖细沙哑的嗓音把你从头到脚骂了个遍。',
      en: 'Plump milkcaps and matsutake encircle a rotting log while purple-spotted caps puff spores and hurl raspy insults at you.',
    },
    renderDescription: (_state, world) => {
      const lastDeath = getLastDeathRun(world);
      const hasEcho = world.worldFlags.includes('b2_forest_echo');
      const partsZh = [
        '一圈肥硕的奶白蘑菇与松茸围在腐木旁，正中央几朵紫斑菌盖一鼓一鼓地喷着孢子，用尖细沙哑的嗓音把你从头到脚骂了个遍。',
      ];
      const partsEn = [
        'Plump milkcaps and matsutake encircle a rotting log while purple-spotted caps puff spores and hurl raspy insults at you.',
      ];
      if (lastDeath) {
        partsZh.push(
          `它们甚至尖笑着复述起第 ${lastDeath.generation} 代「${lastDeath.originName.zh}」倒在「${lastDeath.deepestNodeName.zh}」前的狼狈模样。`
        );
        partsEn.push(
          `They even cackle over the final stumble of Generation ${lastDeath.generation} (${lastDeath.originName.en}) at ${lastDeath.deepestNodeName.en}.`
        );
      }
      if (hasEcho) {
        partsZh.push(
          '【林间回声】主菌盖忽然压低嗓音，吐出一句从倒悬树脂林传来的潮湿耳语：「……连树脂里都听见你喘气了，别以为风雪会忘了你的名字。」'
        );
        partsEn.push(
          '[Forest Echo] The central cap lowers its hiss, relaying a wet whisper from the Inverted Resin Grove: "...even the amber heard your breath."'
        );
      }
      return { zh: partsZh.join(' '), en: partsEn.join(' ') };
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['mushroom'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['mist_hollow', 'fungal_bog'],
    },
    choices: [
      {
        id: 'e03_force_harvest',
        label: { zh: '捂住耳朵强行采摘外围菌类', en: 'Forcibly Harvest Outer Fungi' },
        hint: {
          zh: '消耗 10 体力、理智 -8；获得奶白蘑菇×2、松茸×1，幽谷菌落声誉 -3，荒野呼唤 +2，并有概率因孢子中毒',
          en: 'Costs 10 Stamina, Sanity -8; gain Milkcap Mushroom×2 & Matsutake×1, Mycelium Rep -3, Wilds Call +2, risk of Poison',
        },
        staminaCost: 10,
        resolve: (state: GameState, _world?: WorldHistory, rng: () => number = Math.random) => {
          const poisoned = normalizeUnitRoll(rng) < getE03ForceHarvestPoisonChance(state.wildsCall);
          return {
            narrative: poisoned
              ? {
                  zh: '你强忍刺耳咒骂摘下菌圈边缘的奶白蘑菇与松茸，愤怒的紫斑主菌盖却朝你脸上喷出呛人毒孢！',
                  en: 'You wrench away Milkcap Mushrooms and Matsutake through the insults, only for the furious cap to blast toxic spores into your face!',
                }
              : {
                  zh: '你捂住耳朵顶着毒骂抢采下肥硕的奶白蘑菇与松茸，在孢子弥漫前抽身撤离。',
                  en: 'Blocking out the shrill curses, you snatch the Milkcap Mushrooms and Matsutake and pull back before the spores settle.',
                },
            sanityDelta: -8,
            addItems: ['milk_mushroom', 'milk_mushroom', 'matsutake'],
            factionReputationDelta: { faction: 'mycelium', delta: -REPUTATION_DELTA_TIERS.small },
            wildsCallDelta: 2,
            ...(poisoned ? { inflictStatuses: ['poisoned' as const] } : {}),
          };
        },
      },
      {
        id: 'e03_cast_you_are_pig',
        label: { zh: '【隐藏·掌握你是猪】对其施法 [未核实]', en: '[Hidden · You Are Pig] Cast Spell [Pending]' },
        pendingFeatureTag: 'spell:you_are_pig',
        condition: { hiddenIfUnmet: true },
      },
      {
        id: 'e03_scold_back_low_sanity',
        label: { zh: '【隐藏·低理智】对着主菌盖反骂回去 [待接入]', en: '[Hidden · Low Sanity] Shout Back [Pending]' },
        pendingFeatureTag: 'status:unregistered',
        condition: { maxSanity: 40, hiddenIfUnmet: true },
      },
      {
        id: 'e03_feed_berries',
        label: {
          zh: '向菌圈中央倾倒 2 份浆果作养分',
          en: 'Pour 2 Berries as Nutrients into the Ring',
        },
        hint: {
          zh: '消耗任意浆果 2 份；平息菌圈敌意，幽谷菌落声誉 +3 并铭记「菌丝耳语」',
          en: 'Costs any 2 berries; Mycelium Rep +3 and grants Mycelium Whisper across generations',
        },
        declaredMemoryFlags: ['b2_e03_mycelium_fed'],
        declaredWorldFlags: ['b2_mycelium_whisper'],
        condition: {
          requiredItemGroup: {
            itemIds: ALL_BERRY_ITEM_IDS,
            totalQuantity: 2,
            label: { zh: '任意浆果', en: 'any berries' },
          },
        },
        effect: {
          narrative: {
            zh: '浆果碎汁渗入腐土，聒噪的紫斑菌盖瞬间安静下来，齐齐向你微躬菌伞。菌丝网络暗中记住了你的善意，埋下「菌丝耳语」的跨周目呼应。',
            en: 'Berry juice seeps into the loam. The shouting caps fall quiet and bow in unison, weaving "Mycelium Whisper" into the underground network.',
          },
          removeItemGroup: {
            itemIds: ALL_BERRY_ITEM_IDS,
            totalQuantity: 2,
          },
          factionReputationDelta: { faction: 'mycelium', delta: REPUTATION_DELTA_TIERS.small },
          addMemory: {
            flag: 'b2_e03_mycelium_fed',
            label: { zh: '向菌圈奉上浆果养分', en: 'Nourished the Profane Mushroom Ring' },
          },
          addWorldFlags: ['b2_mycelium_whisper'],
        },
      },
      {
        id: 'e03_feed_life_essence',
        label: { zh: '【隐藏·生命精华】向菌圈倾倒生命精华 [待接入]', en: '[Hidden] Pour Life Essence [Pending]' },
        pendingFeatureTag: 'item:unregistered',
        condition: { hiddenIfUnmet: true },
      },
      {
        id: 'e03_leave',
        label: { zh: '无视菌丝的聒噪，绕道而行', en: 'Ignore the chattering caps and detour' },
        effect: {
          narrative: {
            zh: '你捂住耳朵穿过湿雾，把那一圈仍在嘀咕的菌伞甩在身后。',
            en: 'You step past the damp ring, leaving the muttering spores behind in the fog.',
          },
        },
      },
    ],
  },

  // E07 被藤蔓绞紧的猎人
  {
    id: 'event_b2_vine_bound_hunter',
    code: 'E07',
    arc: 'mycelium',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '被藤蔓绞紧的猎人', en: 'Vine-Bound Hunter' },
    description: {
      zh: '一名身穿破损皮甲的陌生猎人被暗绿色的活体藤蔓吊在半空，他的脚踝不断渗血，怀里死死护着鼓囊的补给袋与猎具。他的瞳孔边缘爬满灰紫色的纹路，藤蔓正随风雪一寸寸收紧。',
      en: 'An unfamiliar hunter hangs trapped in dark-green living vines, bleeding from his ankles while clutching a supply pack. Gray-violet veins creep along his eyes as the creepers tighten.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['forest', 'mushroom'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['fungal_bog', 'elk_glade'],
      minWildsCall: WILDS_CALL_TIERS.alert.min,
    },
    choices: [
      {
        id: 'e07_cut_vines',
        label: { zh: '强行斩断藤蔓拉他下来 [待接入]', en: 'Slash the Living Vines Free [Pending]' },
        hint: { zh: '需敌怪荆棘丛、猪皮与体力/流血定稿', en: 'Awaiting Thorn Thicket enemy & balance' },
        pendingFeatureTag: 'enemy:unregistered',
      },
      {
        id: 'e07_betray_loot',
        label: { zh: '趁他无法反抗直接补刀搜刮 [待接入]', en: 'Finish Him and Loot [Pending]' },
        hint: { zh: '需猎刃/灵魂/恶咒机制定稿', en: 'Awaiting Hunter Blade, Soul & Hex' },
        pendingFeatureTag: 'item:unregistered',
      },
      {
        id: 'e07_purify_reverse_technique',
        label: { zh: '【隐藏·反转术式】尝试净化其体内恶咒 [未核实]', en: '[Hidden · Reverse Technique] Purify [Pending]' },
        hint: { zh: '已移除丰饶主动净化；反转术式待核实真实效果', en: 'Abundance removed; Reverse Technique pending' },
        pendingFeatureTag: 'spell:reverse_technique',
        condition: { hiddenIfUnmet: true },
      },
      {
        id: 'e07_purify_life_essence',
        label: { zh: '【隐藏·生命精华】净化藤蔓与恶咒 [待接入]', en: '[Hidden] Purify with Life Essence [Pending]' },
        pendingFeatureTag: 'item:unregistered',
        condition: { hiddenIfUnmet: true },
      },
      {
        id: 'e07_kael_companion_assist',
        label: { zh: '【隐藏·凯德同行】请凯德协助辨识活藤与施救 [待定稿]', en: '[Hidden · Companion Kael] Kael Assist [Pending]' },
        hint: { zh: '已复用凯德同行前置；具体文案与数值待定稿', en: 'Reuses Kael companion check; copy & balance pending' },
        pendingFeatureTag: 'companion:kael_e07',
        condition: {
          requiredCompanionNpcId: 'kael',
          hiddenIfUnmet: true,
        },
      },
      {
        id: 'e07_leave',
        label: { zh: '不轻易触碰诡异活藤，悄然退离', en: 'Keep distance from the living vines and withdraw' },
        effect: {
          narrative: {
            zh: '你压低脚步从暗影枝桠间退开，任由浓雾吞没悬吊的身影。',
            en: 'Unwilling to gamble with the cursed creepers, you slip quietly back into the mist.',
          },
        },
      },
    ],
  },

  // E12 渗红的荆棘果园
  {
    id: 'event_b2_crimson_thorn_orchard',
    code: 'E12',
    arc: 'mycelium',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '渗红的荆棘果园', en: 'Crimson Thorn Orchard' },
    description: {
      zh: '荒废石墙围着一片排列诡异的果林，沉甸甸的深紫浆果挂满带刺藤蔓。走近才看清，支撑藤架的不是木桩，而是一排半埋在腐土里的惨白臂骨，根部盛开着几株妖艳的恶魔花。',
      en: 'Ruined stone walls enclose a crooked orchard heavy with dark berries. Pale arm bones prop up the thorny trellises while Demon Blossoms bloom around the roots.',
    },
    renderDescription: (state, world) => {
      const gentleGen = getConsumableGentleOrchardGen(world, state.generation);
      if (gentleGen !== null) {
        return {
          zh: '荒废石墙围着一片排列诡异的果林，惨白臂骨与恶魔花依然立在腐土间；但当年安抚根脉的余韵仍在——缠绕石墙的带刺藤蔓察觉到你的气息后温顺退开，留出一隅无刺空隙。',
          en: 'Pale bones and Demon Blossoms remain beneath the ruined orchard, yet the thorns part gently at your approach—echoing the "Gentle Orchard" pact sealed in a past life.',
        };
      }
      return {
        zh: '荒废石墙围着一片排列诡异的果林，沉甸甸的深紫浆果挂满带刺藤蔓。走近才看清，支撑藤架的不是木桩，而是一排半埋在腐土里的惨白臂骨，根部盛开着几株妖艳的恶魔花。',
        en: 'Ruined stone walls enclose a crooked orchard heavy with dark berries. Pale arm bones prop up the thorny trellises while Demon Blossoms bloom around the roots.',
      };
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['forest', 'ruins', 'flower'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['elk_glade', 'old_altar'],
    },
    choices: [
      {
        id: 'e12_pick_outer_berries',
        label: { zh: '只采摘外围伸出石墙的成熟浆果', en: 'Pick Outer Wall Berries' },
        hint: {
          zh: '消耗 7 体力；随机收获 3 份红/黄/蓝浆果，有概率被带刺藤蔓划伤流血',
          en: 'Costs 7 Stamina; gain 3 random Red/Yellow/Blue Berries with a risk of Bleeding',
        },
        staminaCost: 7,
        resolve: (state: GameState, _world?: WorldHistory, rng: () => number = Math.random) => {
          const bleeding = normalizeUnitRoll(rng) < getE12OuterBerriesBleedChance(state.wildsCall);
          const berries = [
            pickFromPool(E12_OUTER_BERRY_POOL, rng),
            pickFromPool(E12_OUTER_BERRY_POOL, rng),
            pickFromPool(E12_OUTER_BERRY_POOL, rng),
          ];
          return {
            narrative: bleeding
              ? {
                  zh: '你从石墙缝隙间摘下三把成熟浆果，收手时却被暗藏的倒刺狠狠刮开腕口，鲜血顿时渗了出来。',
                  en: 'You gather three handfuls of ripe berries along the outer wall, but hidden thorns slash your wrist on the way out.',
                }
              : {
                  zh: '你小心避开墙沿倒刺，将伸出石墙外的三捧红、黄、蓝浆果利落收入行囊。',
                  en: 'Carefully dodging the thorns along the masonry, you pocket three handfuls of ripe berries without a scratch.',
                },
            addItems: berries,
            ...(bleeding ? { inflictStatuses: ['bleeding' as const] } : {}),
          };
        },
      },
      {
        id: 'e12_gentle_orchard_harvest',
        label: {
          zh: '趁藤蔓退让采集熟果',
          en: 'Harvest Ripe Fruit While the Vines Part',
        },
        hint: {
          zh: '不耗体力、无流血风险；饱食 +15 并获得 1 份基础浆果（本局限领一次）',
          en: 'Costs no Stamina, no Bleeding; Satiety +15 and 1 basic Berry (once per run)',
        },
        declaredMemoryFlags: ['b2_e12_gentle_orchard_claimed'],
        condition: {
          requireUnconsumedGentleOrchard: true,
          hiddenIfUnmet: true,
        },
        resolve: (_state: GameState, _world?: WorldHistory, rng: () => number = Math.random) => {
          const berry = pickFromPool(E12_OUTER_BERRY_POOL, rng);
          return {
            narrative: {
              zh: '退让开的柔顺藤蔓将最饱满的果实送到你掌心。你当场吞下果肉填腹，又收起一枚完好浆果——这片温和果园的馈赠就此兑现。',
              en: 'The parted vines offer their ripest fruit directly to your hands. You eat your fill and pocket one fresh berry, fulfilling the Gentle Orchard pact.',
            },
            satietyDelta: 15,
            addItems: [berry],
            orchardAction: 'consume_gentle',
            addMemory: {
              flag: 'b2_e12_gentle_orchard_claimed',
              label: { zh: '接受了温和果园的无伤补给', en: 'Claimed Safe Harvest from Gentle Orchard' },
            },
          };
        },
      },
      {
        id: 'e12_dig_demon_flower',
        label: { zh: '踏入骨阵深挖根部的恶魔花 [待接入]', en: 'Enter Bone Array to Dig Demon Blossom [Pending]' },
        hint: { zh: '需荆棘丛敌怪与坚韧藤蔓/荆鞭实装', en: 'Awaiting Thorn enemy, Vines & Thorn Whip' },
        pendingFeatureTag: 'enemy:unregistered',
      },
      {
        id: 'e12_soothe_thorn_whip',
        label: { zh: '【隐藏·荆鞭共鸣】以荆鞭安抚果园根脉 [待接入]', en: '[Hidden · Thorn Whip] Soothe Roots [Pending]' },
        hint: { zh: '已移除丰饶/荒野祝福植物安抚；待荆鞭实装', en: 'Abundance/Wilds Blessing removed; awaits Thorn Whip' },
        pendingFeatureTag: 'item:unregistered',
        condition: { hiddenIfUnmet: true },
      },
      {
        id: 'e12_leave',
        label: { zh: '绕过惨白骨架，离开果园', en: 'Step away from the bone-propped orchard' },
        effect: {
          narrative: {
            zh: '你收住伸向紫果的手，在藤蔓缓缓合拢前退出了石墙阴影。',
            en: 'Pulling your hand back from the dark berries, you exit the stone wall’s shadow.',
          },
        },
      },
    ],
  },
];

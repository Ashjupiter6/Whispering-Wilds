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
        label: { zh: '用工具缓慢刮取松脂与韧藤', en: 'Scrape Pine Resin & Tough Vine Slowly' },
        hint: { zh: '消耗 6 体力；获得松脂×2、坚韧藤蔓×1（35% 概率惊动荆棘丛）', en: 'Costs 6 Stamina; gain Pine Resin×2 & Tough Vine×1 (35% chance to stir Thorn Bush)' },
        staminaCost: 6,
        resolve: (_state: GameState, _world?: WorldHistory, rng: () => number = Math.random) => {
          const ambush = normalizeUnitRoll(rng) < 0.35;
          if (ambush) {
            return {
              narrative: {
                zh: '你刮下琥珀松脂时扯动了埋在腐土下的主根，带刺的荆棘丛猛然暴起缠向双腕！',
                en: 'Scraping the amber resin tugs a buried root—a living Thorn Bush lunges out!',
              },
              startCombatEnemyId: 'thorn_bush',
              combatVictoryRewards: {
                addItems: ['pine_resin', 'pine_resin', 'tough_vine'],
              },
            };
          }
          return {
            narrative: {
              zh: '你放轻手脚刮下两块澄澈松脂，顺势割下一段柔韧的倒悬藤蔓收入行囊。',
              en: 'You carefully scrape two chunks of Pine Resin and slice a coil of Tough Vine without waking the grove.',
            },
            addItems: ['pine_resin', 'pine_resin', 'tough_vine'],
          };
        },
      },
      {
        id: 'e01_melt_with_torch',
        label: { zh: '【火把】用火光缓慢烤融琥珀团', en: '[Torch] Melt the Amber Cluster' },
        hint: { zh: '消耗 1 支火把与 5 体力；无战斗风险，获得松脂×2 与强化石×1', en: 'Costs 1 Torch & 5 Stamina; safely gain Pine Resin×2 & Enhance Stone×1' },
        staminaCost: 5,
        condition: {
          requiredItemsAny: ['pine_torch'],
        },
        effect: {
          narrative: {
            zh: '跳动的火舌将凝固的琥珀烤成流动金液，内里封存的矿核随之滑落掌心——既收齐了松脂，又得了一枚强化石。',
            en: 'Torchlight melts the amber into flowing gold, releasing Pine Resin×2 and a preserved Enhance Stone without waking the vines.',
          },
          removeItemsExact: [{ itemId: 'pine_torch', quantity: 1 }],
          addItems: ['pine_resin', 'pine_resin', 'enhance_stone'],
        },
      },
      {
        id: 'e01_melt_with_fireblast',
        label: { zh: '【掌握爆炎】以爆炎精准焚融树脂', en: '[Fireblast] Melt Resin Precisely' },
        hint: { zh: '消耗 12 法力、理智 -2；安全获取松脂×2、坚韧藤蔓×2 与生命精华×1', en: '-12 Mana, Sanity -2; safely gain Pine Resin×2, Tough Vine×2 & Life Essence×1' },
        manaCost: 12,
        condition: {
          requiredSpellsAny: ['fireblast'],
          hiddenIfUnmet: true,
        },
        effect: {
          narrative: {
            zh: '你压低火势凝出一缕受控爆炎，瞬间蒸干外层腐壳并逼出琥珀深处凝结的生命精华。',
            en: 'A controlled burst of Fireblast vaporizes the outer crust, distilling Pine Resin, Tough Vines, and pure Life Essence.',
          },
          sanityDelta: -2,
          addItems: ['pine_resin', 'pine_resin', 'tough_vine', 'tough_vine', 'life_essence'],
        },
      },
      {
        id: 'e01_extract_life_essence',
        label: { zh: '【仪式匕首】剖开树脂脉管汲取生命精华', en: '[Ritual Dagger] Extract Life Essence' },
        hint: { zh: '消耗 4 体力与 4 生命；汲取生命精华×2 与松脂×1', en: 'Costs 4 Stamina & 4 HP; extract Life Essence×2 & Pine Resin×1' },
        staminaCost: 4,
        condition: {
          requiredItemsAny: ['ritual_dagger'],
          hiddenIfUnmet: true,
        },
        effect: {
          narrative: {
            zh: '你以仪式匕首划破掌心引血入脉，倒悬木芯随即渗出两滴莹绿的生命精华与澄净松脂。',
            en: 'Drawing blood across the Ritual Dagger coaxes two luminous drops of Life Essence and fresh Pine Resin from the trunk.',
          },
          hpDelta: -4,
          addItems: ['life_essence', 'life_essence', 'pine_resin'],
        },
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
        label: { zh: '【掌握你是猪】把聒噪主菌盖变成哑巴猪猡', en: '[You Are Pig] Polymorph the Shouting Cap' },
        hint: { zh: '消耗 10 法力、理智 -2；无中毒、不掉声誉地采得奶白蘑菇×2 与松茸×1', en: '-10 Mana, Sanity -2; safely harvest Milkcap×2 & Matsutake×1 with no poison or rep loss' },
        manaCost: 10,
        condition: {
          requiredSpellsAny: ['you_are_pig'],
          hiddenIfUnmet: true,
        },
        effect: {
          narrative: {
            zh: '咒光落下，满口秽语的紫斑主菌盖发出一声滑稽的哼唧便蔫了下去。你从容采下奶白蘑菇与松茸，未沾半点毒孢。',
            en: 'The hex turns the cursing purple cap into a bewildered squealing lump, letting you harvest Milkcap Mushrooms and Matsutake safely.',
          },
          sanityDelta: -2,
          addItems: ['milk_mushroom', 'milk_mushroom', 'matsutake'],
        },
      },
      {
        id: 'e03_scold_back_low_sanity',
        label: { zh: '【低理智】发疯似的对主菌盖破口大骂回去', en: '[Low Sanity] Out-Curse the Central Cap' },
        hint: { zh: '理智 +8、荒野呼唤 +3、幽谷菌落声誉 +2，并拾获奶白蘑菇×1', en: 'Sanity +8, Wilds Call +3, Mycelium Rep +2, gain Milkcap Mushroom×1' },
        condition: { maxSanity: 40, hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '你索性放开嗓子用更荒诞的呓语骂了回去。整圈菌盖先是一愣，随即发出敬畏般的噗噗轻响，往你脚边滚出一朵奶白蘑菇。',
            en: 'You unleash a torrent of delirious invective. Stunned into admiration, the caps puff respectfully and roll a Milkcap Mushroom to your boots.',
          },
          sanityDelta: 8,
          wildsCallDelta: 3,
          factionReputationDelta: { faction: 'mycelium', delta: 2 },
          addItems: ['milk_mushroom'],
        },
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
        label: { zh: '【生命精华】向菌圈中央滴入生命精华', en: '[Life Essence] Nourish Ring with Life Essence' },
        hint: { zh: '消耗 1 份生命精华；幽谷菌落声誉 +6，获松茸×2、奶白蘑菇×1 并铭记「菌丝耳语」', en: 'Costs 1 Life Essence; Mycelium Rep +6, gain Matsutake×2, Milkcap×1 & Mycelium Whisper' },
        declaredMemoryFlags: ['b2_e03_mycelium_fed'],
        declaredWorldFlags: ['b2_mycelium_whisper'],
        condition: {
          requiredItemsAny: ['life_essence'],
          hiddenIfUnmet: true,
        },
        effect: {
          narrative: {
            zh: '莹绿的生命精华滴落腐土，整圈菌伞霎时绽放微光并齐声低伏。松茸破土奉上，菌丝深处刻下了你的恩情。',
            en: 'A drop of Life Essence illuminates the mycelium. The caps bow deeply, offering fresh Matsutake and sealing Mycelium Whisper.',
          },
          removeItemsExact: [{ itemId: 'life_essence', quantity: 1 }],
          factionReputationDelta: { faction: 'mycelium', delta: REPUTATION_DELTA_TIERS.medium },
          addItems: ['matsutake', 'matsutake', 'milk_mushroom'],
          addMemory: {
            flag: 'b2_e03_mycelium_fed',
            label: { zh: '以生命精华滋养菌圈', en: 'Nourished the Mushroom Ring with Life Essence' },
          },
          addWorldFlags: ['b2_mycelium_whisper'],
        },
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
        label: { zh: '强行斩断活体藤蔓救下猎人', en: 'Slash the Living Vines to Free Him' },
        hint: { zh: '消耗 6 体力；需击败护根的【荆棘丛】，胜后获 12 金币、野猪皮×1、坚韧藤蔓×1 与流民声誉 +3', en: 'Costs 6 Stamina; defeat Thorn Bush to earn 12 Gold, Boar Hide, Tough Vine & Wanderers Rep +3' },
        staminaCost: 6,
        declaredMemoryFlags: ['b2_e07_hunter_saved'],
        effect: {
          narrative: {
            zh: '你挥刃劈向绞紧脚踝的暗绿藤蔓，整片树冠下的荆棘丛瞬间反扑而来！先斩断它才能把猎人拉下来！',
            en: 'As you hack at the living creepers, the surrounding Thorn Bush lashes out—defeat it to pull the hunter free!',
          },
          startCombatEnemyId: 'thorn_bush',
          combatVictoryRewards: {
            goldDelta: 12,
            addItems: ['boar_hide', 'tough_vine'],
            factionReputationDelta: { faction: 'wanderers', delta: REPUTATION_DELTA_TIERS.small },
            addMemory: {
              flag: 'b2_e07_hunter_saved',
              label: { zh: '斩断活藤救下受困猎人', en: 'Freed the Vine-Bound Hunter' },
            },
          },
        },
      },
      {
        id: 'e07_betray_loot',
        label: { zh: '趁其无力反抗直接补刀搜刮', en: 'Finish Him Off and Loot His Pack' },
        hint: { zh: '消耗 5 体力、理智 -8、呼唤 +4、流民声誉 -6；夺取猎刃（已有则改得磨刀石）与灵魂碎片×1', en: 'Costs 5 Stamina, Sanity -8, Wilds Call +4, Wanderers Rep -6; loot Hunter Blade (or Whetstone) & Soul Fragment' },
        staminaCost: 5,
        declaredMemoryFlags: ['b2_e07_hunter_betrayed'],
        resolve: (state: GameState) => {
          const hasHunterBlade = state.inventory.some((i) => i.itemId === 'hunter_blade' && i.quantity > 0);
          return {
            narrative: {
              zh: '你冷眼割断了他最后的生机，从染血的行囊中扯出猎具与一缕尚未散尽的灵魂碎片。藤蔓发出一声饱足的沙沙轻响。',
              en: 'You end his struggle coldly, stripping his gear and capturing a fading Soul Fragment as the vines rustle in dark satisfaction.',
            },
            sanityDelta: -8,
            wildsCallDelta: 4,
            factionReputationDelta: { faction: 'wanderers', delta: -REPUTATION_DELTA_TIERS.medium },
            addItems: [hasHunterBlade ? 'whetstone' : 'hunter_blade', 'soul_fragment'],
            addMemory: {
              flag: 'b2_e07_hunter_betrayed',
              label: { zh: '在藤蔓林中补刀掠夺受困猎人', en: 'Betrayed and Looted the Vine-Bound Hunter' },
            },
          };
        },
      },
      {
        id: 'e07_purify_reverse_technique',
        label: { zh: '【反转术式】逆转活藤恶咒救下猎人', en: '[Reverse Technique] Purify the Hex' },
        hint: { zh: '消耗 12 法力、理智 -2；免战解救，获 14 金币、野猪皮×1、流民声誉 +6 与古灵声誉 +3', en: '-12 Mana, Sanity -2; bloodless rescue for 14 Gold, Boar Hide, Wanderers +6 & Wild Spirits +3' },
        manaCost: 12,
        declaredMemoryFlags: ['b2_e07_hunter_saved'],
        condition: {
          requiredSpellsAny: ['reverse_technique'],
          hiddenIfUnmet: true,
        },
        effect: {
          narrative: {
            zh: '反转术式的微光顺着藤脉倒流，灰紫咒纹在猎人眼底迅速退散。活藤悄然松开，脱险的猎人倾囊致谢。',
            en: 'Reverse Technique unravels the gray-violet hex. The living vines release their grip, and the grateful hunter rewards you generously.',
          },
          sanityDelta: -2,
          goldDelta: 14,
          addItems: ['boar_hide'],
          factionReputationDelta: { faction: 'wanderers', delta: REPUTATION_DELTA_TIERS.medium },
          addMemory: {
            flag: 'b2_e07_hunter_saved',
            label: { zh: '以反转术式净化活藤救下猎人', en: 'Purified the Vine-Bound Hunter with Reverse Technique' },
          },
        },
      },
      {
        id: 'e07_purify_life_essence',
        label: { zh: '【生命精华】滴入生命精华安抚藤蔓与伤势', en: '[Life Essence] Soothe Vines & Heal Hunter' },
        hint: { zh: '消耗 1 份生命精华；免战解救，获 12 金币、坚韧藤蔓×2 与流民声誉 +6', en: 'Costs 1 Life Essence; bloodless rescue for 12 Gold, Tough Vine×2 & Wanderers Rep +6' },
        declaredMemoryFlags: ['b2_e07_hunter_saved'],
        condition: {
          requiredItemsAny: ['life_essence'],
          hiddenIfUnmet: true,
        },
        effect: {
          narrative: {
            zh: '生命精华渗入藤根，狂躁的活藤如饮甘霖般缓缓舒展并褪下两束坚韧藤蔓。获救猎人留下酬金后匆匆北返。',
            en: 'Life Essence calms the ravenous vines, which uncoil gently and shed Tough Vines as the rescued hunter presses coin into your hand.',
          },
          removeItemsExact: [{ itemId: 'life_essence', quantity: 1 }],
          goldDelta: 12,
          addItems: ['tough_vine', 'tough_vine'],
          factionReputationDelta: { faction: 'wanderers', delta: REPUTATION_DELTA_TIERS.medium },
          addMemory: {
            flag: 'b2_e07_hunter_saved',
            label: { zh: '以生命精华安抚活藤救下猎人', en: 'Saved the Vine-Bound Hunter with Life Essence' },
          },
        },
      },
      {
        id: 'e07_kael_companion_assist',
        label: { zh: '【凯德同行】请凯德辨识藤节要害联手施救', en: '[Companion Kael] Cut Vine Nodes Together' },
        hint: { zh: '消耗 4 体力；凯德精准切断藤节免除战斗，获 10 金币、野猪皮×1、坚韧藤蔓×1、理智 +4 与流民声誉 +6', en: 'Costs 4 Stamina; Kael severs the nerve nodes safely for 10 Gold, Boar Hide, Tough Vine, Sanity +4 & Wanderers Rep +6' },
        staminaCost: 4,
        declaredMemoryFlags: ['b2_e07_hunter_saved'],
        condition: {
          requiredCompanionNpcId: 'kael',
          hiddenIfUnmet: true,
        },
        effect: {
          narrative: {
            zh: '凯德一眼看穿活藤的麻痹节位，两箭钉死主须后与你稳稳接住坠落的猎人。对方认出凯德的猎徽，留下补给与谢礼。',
            en: 'Kael spots the vine’s nerve nodes instantly, pinning the tendrils with two shots so you catch the hunter unharmed.',
          },
          sanityDelta: 4,
          goldDelta: 10,
          addItems: ['boar_hide', 'tough_vine'],
          factionReputationDelta: { faction: 'wanderers', delta: REPUTATION_DELTA_TIERS.medium },
          addMemory: {
            flag: 'b2_e07_hunter_saved',
            label: { zh: '与凯德联手救下受困猎人', en: 'Rescued the Vine-Bound Hunter with Kael' },
          },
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
        label: { zh: '踏入骨阵强挖根部的恶魔花', en: 'Enter Bone Array to Dig Demon Blossom' },
        hint: { zh: '消耗 6 体力；需击败守根的【荆棘丛】，胜后必得恶魔花×1、坚韧藤蔓×1（35% 概率额外拾获荆鞭）', en: 'Costs 6 Stamina; defeat Thorn Bush to win Demon Blossom, Tough Vine & 35% chance for Thorn Whip' },
        staminaCost: 6,
        declaredMemoryFlags: ['b2_e12_demon_flower_dug'],
        effect: {
          narrative: {
            zh: '你刚踏进惨白臂骨围成的阵圈，护在恶魔花根部的巨型荆棘丛便呼啸抽来！',
            en: 'The moment you step inside the bone trellis, a massive Thorn Bush guarding the Demon Blossom lashes out!',
          },
          startCombatEnemyId: 'thorn_bush',
          combatVictoryRewards: {
            addItems: ['demon_flower', 'tough_vine'],
            extraWeaponChance: { weaponId: 'thorn_whip', chance: 0.35, fallbackItemId: 'reinforced_coating' },
            addMemory: {
              flag: 'b2_e12_demon_flower_dug',
              label: { zh: '斩破骨阵荆棘挖得恶魔花', en: 'Dug a Demon Blossom from the Bone Orchard' },
            },
          },
        },
      },
      {
        id: 'e12_soothe_thorn_whip',
        label: { zh: '【荆鞭共鸣】以荆鞭轻叩骨阵安抚果园根脉', en: '[Thorn Whip] Soothe the Orchard Roots' },
        hint: { zh: '消耗 4 体力；无战斗获恶魔花×1、古灵声誉 +6，并在跨周目留下【温和果园】祝福', en: 'Costs 4 Stamina; peacefully gain Demon Blossom, Wild Spirits Rep +6 & Gentle Orchard across generations' },
        staminaCost: 4,
        declaredMemoryFlags: ['b2_e12_orchard_soothed'],
        condition: {
          requiredItemsAny: ['thorn_whip'],
          hiddenIfUnmet: true,
        },
        effect: {
          narrative: {
            zh: '你以荆鞭轻叩腐土中的臂骨，整座果园的带刺藤蔓竟发出低沉共鸣并缓缓退让，奉上一株完好的恶魔花——【温和果园】的善意将延续至后代。',
            en: 'Tapping the trellises with your Thorn Whip calms the roots. The briars part to offer a Demon Blossom and seal the Gentle Orchard blessing.',
          },
          addItems: ['demon_flower'],
          factionReputationDelta: { faction: 'wild_spirits', delta: REPUTATION_DELTA_TIERS.medium },
          orchardAction: 'grant_gentle',
          addMemory: {
            flag: 'b2_e12_orchard_soothed',
            label: { zh: '以荆鞭共鸣安抚荆棘果园', en: 'Soothed the Crimson Thorn Orchard with Thorn Whip' },
          },
        },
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

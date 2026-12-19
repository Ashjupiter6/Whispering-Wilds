import { RESOURCE_CONFIG, STATUS_CONFIG } from '../../config.ts';
import { getAvailableCorpseItems } from '../worldRelations.ts';
import type { GameEvent, GameState, ItemId, WorldHistory } from '../../types.ts';

function hasItemInState(state: GameState, itemId: string): boolean {
  return state.inventory.some((entry) => entry.itemId === itemId && entry.quantity > 0);
}

function worldHasUnlootedCorpseItem(world: WorldHistory | undefined, itemId: ItemId): boolean {
  if (!world) return false;
  return world.corpses.some((corpse) =>
    getAvailableCorpseItems(corpse).some((entry) => {
      const entryId = typeof entry.item === 'string' ? entry.item : entry.item.itemId;
      return entryId === itemId;
    })
  );
}

/**
 * 原有 24 个事件库（通过 weightModel: 'legacy' 保持既有抽取与结算 100% 等价）
 * 包含主线事件、成长型重复事件、延迟事件、跨周目历史事件、NPC 事件与区域随机遭遇。
 * 重要主线不依赖任何 NPC 存活，确保永不卡死。
 */
const RAW_LEGACY_GAME_EVENTS: GameEvent[] = [
  // ======================== 1. 主线事件 ========================
  {
    id: 'main_camp_departure',
    title: { zh: '余烬营地 · 踏入荒野', en: 'Ember Trailhead · Departure' },
    description: {
      zh: '北风卷着碎雪扑面而来，远处的山脉在灰白暮色下起伏如兽脊。你检查行囊，决定如何迈出这片低语荒野的第一步。',
      en: 'Biting wind scatters ash from the dying fire. Northern ridges loom ahead—choose how to begin your trek.',
    },
    renderDescription: (state, world) => {
      const baseZh =
        '北风卷着碎雪扑面而来，远处的山脉在灰白暮色下起伏如兽脊。你检查行囊，决定如何迈出这片低语荒野的第一步。';
      const baseEn =
        'Biting wind scatters ash from the dying fire. Northern ridges loom ahead—choose how to begin your trek.';
      if (state.generation < 2 || world.worldFlags.length === 0) {
        return { zh: baseZh, en: baseEn };
      }
      const echoesZh: string[] = [];
      const echoesEn: string[] = [];
      if (world.worldFlags.includes('v3_arc_secondcamp_beacon')) {
        echoesZh.push('营火灰烬下压着前代封存的漆蜡信角，指向荒野深处另一座熟悉的营地。');
        echoesEn.push('A wax-sealed corner of a predecessor’s letter rests beneath the cold ash, pointing toward another familiar camp.');
      }
      if (world.worldFlags.includes('v3_arc_shadowless_resolved')) {
        echoesZh.push('黎明雪坡上曾被归还的影子仍在风中留下淡薄暖意。');
        echoesEn.push('A faint warmth lingers on the snow slope where a lost shadow was once returned at dawn.');
      }
      if (world.worldFlags.includes('v3_arc_bell_harmonized')) {
        echoesZh.push('冻土深处偶尔传来平稳悠长的地脉钟鸣，仿佛旧日的警钟已被安抚。');
        echoesEn.push('A calm, steady chime hums beneath the permafrost, as if the buried bell now rests in harmony.');
      } else if (world.worldFlags.includes('v3_arc_bell_destroyed')) {
        echoesZh.push('北风掠过冰岩时显得格外死寂——那口埋在地底的旧钟早已被前代敲碎。');
        echoesEn.push('The frost lies strangely silent—the ancient buried bell was shattered in a past life.');
      } else if (world.worldFlags.includes('v3_arc_bell_drained')) {
        echoesZh.push('地下深处只剩空洞的金属回声，昔日钟鸣蕴含的地脉灵力已被榨取殆尽。');
        echoesEn.push('Only a hollow metallic resonance lingers underground where the buried bell’s power was siphoned dry.');
      }
      if (world.worldFlags.includes('v3_arc_hungergod_sated')) {
        echoesZh.push('山脊风雪里隐约飘着石碗圣约残留的温热焦香。');
        echoesEn.push('A faint scent of hearth-broth drifts down the ridge, echoing an ancient pact with the sated stone.');
      } else if (world.worldFlags.includes('v3_arc_hungergod_denied')) {
        echoesZh.push('寒风比往常更锋利——某位被前代拒绝献祭的饥饿存在仍在暗处低鸣。');
        echoesEn.push('The wind bites harder—a denied hunger still murmurs from the deep stone.');
      }
      if (echoesZh.length === 0 && world.worldFlags.includes('b2_mycelium_whisper')) {
        echoesZh.push('林缘湿土下的菌丝似乎轻颤了一下，记住了前人留下的善意。');
        echoesEn.push('Damp mycelium beneath the pines stirs softly, remembering a past traveler’s kindness.');
      }
      if (echoesZh.length === 0) return { zh: baseZh, en: baseEn };
      return {
        zh: `${baseZh} ${echoesZh.slice(0, 2).join('')}`,
        en: `${baseEn} ${echoesEn.slice(0, 2).join(' ')}`,
      };
    },
    category: 'main',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['main'],
    unique: true,
    priority: 100,
    choices: [
      {
        id: 'search_cold_ash',
        label: { zh: '翻找熄灭的营火与废弃背篓', en: 'Rummage through the cold hearth and packs' },
        hint: { zh: '消耗 6 体力 · +红浆果、废铁零件', en: '-6 Stamina · +Red Berry, Scrap Metal' },
        staminaCost: 6,
        resolve: () => ({
          narrative: {
            zh: '你在余灰旁找到一捧冻硬的[[红浆果]]与几块[[废铁零件]]，指尖还残留着炭灰。',
            en: 'You uncover [[Red Berries]] and [[Scrap Metal]] beside the cold ashes.',
          },
          addItems: ['red_berry', 'scrap_metal'],
          wildsCallDelta: 2,
        }),
      },
      {
        id: 'pray_at_marker',
        label: { zh: '向北境石桩致意并整顿心神', en: 'Steady your breath beside the trail marker' },
        hint: { zh: '消耗 4 体力 · +6 理智', en: '-4 Stamina · +6 Sanity' },
        staminaCost: 4,
        resolve: () => ({
          narrative: {
            zh: '风声在石桩缝隙间低鸣，你收拢杂念，目光定在地图北方的幽深松林。',
            en: 'Wind hums through the stone marker as you steady your thoughts for the northern trails.',
          },
          sanityDelta: 6,
          wildsCallDelta: 2,
        }),
      },
      {
        id: 'cut_own_flesh_desperate',
        label: { zh: '【低理智】割下自己的皮肉献祭风雪', en: '[Low Sanity] Carve your own flesh for the wind' },
        hint: { zh: '消耗 5 体力 · -6 生命 · +自己的肉 · 荒野呼唤+6', en: '-5 Stamina · -6 HP · +Own Flesh · Wilds Call +6' },
        staminaCost: 5,
        condition: { maxSanity: 35, hiddenIfUnmet: true },
        resolve: () => ({
          narrative: {
            zh: '理智的裂隙让你听见雪原的饥渴。你咬牙割下一块[[自己的肉]]，荒野的呼唤骤然清晰。',
            en: 'A fracture in your mind answers the snow’s hunger. You harvest [[Own Flesh]] as the wilds stir.',
          },
          hpDelta: -6,
          addItems: ['own_flesh'],
          wildsCallDelta: 6,
        }),
      },
    ],
  },
  {
    id: 'main_rift_monolith',
    title: { zh: '低语断崖 · 古旧界碑', en: 'Whispering Rift · The Boundary Obelisk' },
    description: {
      zh: '半截风化的黑石碑矗立在断崖边缘，碑面刻着通往荒野核心的三条古道痕迹。风雪在裂谷深处呼啸回荡。',
      en: 'A weathered obsidian obelisk stands on the cliff edge, etched with ancient markings toward the Heart of the Wilds.',
    },
    category: 'main',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['main'],
    unique: true,
    priority: 98,
    choices: [
      {
        id: 'decipher_high_sanity',
        label: { zh: '细察碑文方位与气象规律', en: 'Survey the obelisk carvings with a clear mind' },
        hint: { zh: '需要高理智(>=65) · 消耗 8 体力 · +裂纹罗盘或秘银锻石 · +10 理智', en: 'High Sanity (>=65) · -8 Stamina · Gain gear & +10 Sanity' },
        staminaCost: 8,
        declaredMemoryFlags: ['surveyed_rift_obelisk'],
        condition: { minSanity: RESOURCE_CONFIG.highSanityThreshold },
        resolve: (state) => ({
          narrative: {
            zh: '你凭借清醒的判断读懂了北境方位，并在碑座暗格里起出前人留下的物资。',
            en: 'With keen focus you decode the wind bearings and recover supplies tucked beneath the plinth.',
          },
          addItems: [hasItemInState(state, 'cracked_compass') ? 'enhance_stone' : 'cracked_compass'],
          sanityDelta: 10,
          addMemory: { flag: 'surveyed_rift_obelisk', label: { zh: '解读低语断崖界碑', en: 'Deciphered Rift Obelisk' } },
        }),
      },
      {
        id: 'listen_low_sanity',
        label: { zh: '贴耳倾听黑石内部脉动', en: 'Press your ear to the pulsing obsidian' },
        hint: { zh: '消耗 6 体力 · 荒野呼唤+8 · 习得法术或得奇物', en: '-6 Stamina · Wilds Call +8 · Dark insight' },
        staminaCost: 6,
        condition: { maxSanity: 45, hiddenIfUnmet: true },
        resolve: (state) => ({
          narrative: {
            zh: '黑石向你的耳膜灌入冰冷音节，一块[[祭坛遗物]]从石缝滑落，禁忌法术的轮廓浮现脑海。',
            en: 'Cold syllables flood your mind as an [[Altar Relic]] drops from a hidden seam.',
          },
          addItems: ['altar_relic'],
          unlockSpell: state.knownSpells.includes('abyssal_gaze') ? undefined : 'abyssal_gaze',
          wildsCallDelta: 8,
          sanityDelta: -6,
        }),
      },
      {
        id: 'carve_mark_continue',
        label: { zh: '在碑侧刻下记号继续前进', en: 'Carve your mark and press onward' },
        hint: { zh: '消耗 6 体力 · +6 金币 · 铭记界碑', en: '-6 Stamina · +6 Gold' },
        staminaCost: 6,
        declaredMemoryFlags: ['passed_rift_obelisk'],
        resolve: () => ({
          narrative: {
            zh: '你以石片划下记号，并在碑下雪窝拾得几枚冻住的旧银币。',
            en: 'You scratch your trail mark into stone and pocket frost-bitten coins at its base.',
          },
          goldDelta: 6,
          addMemory: { flag: 'passed_rift_obelisk', label: { zh: '越过低语断崖界碑', en: 'Crossed the Whispering Rift' } },
        }),
      },
    ],
  },
  {
    id: 'main_wilds_core_finale',
    title: { zh: '荒野核心 · 守望塔与心脉', en: 'Heart of Wilds · Beacon & Pulse' },
    description: {
      zh: '石砌守望塔高耸于暴雪尽头，塔顶火盆仍在微弱冒烟；塔基之下，整片低语荒野正随着深沉的心跳起伏。无论同行者或旧友是否仍在，终局就在眼前。',
      en: 'The stone watchtower rises at the edge of the storm, while beneath it beats the ancient heart of the wilds. Even alone, the final choice awaits.',
    },
    category: 'main',
    selectionMode: 'single',
    artKey: 'beacon',
    poolTags: ['core', 'main'],
    unique: false,
    priority: 100,
    choices: [
      {
        id: 'confront_wilds_heart',
        label: { zh: '踏入塔底裂隙，直面【荒野之心】（双形态终局 BOSS 战）', en: 'Descend into the rift and confront [Heart of the Wilds] (2-Phase Boss)' },
        hint: { zh: '消耗 8 体力 · 击败双形态终局 BOSS 后解锁四条声誉归宿结局并铭刻世界记忆', en: '-8 Stamina · Defeat the 2-phase final boss to unlock the 4 reputation-routed endings' },
        staminaCost: 8,
        condition: {
          excludedRunFlagsAny: ['defeated_wilds_heart_boss'],
        },
        resolve: () => ({
          narrative: {
            zh: '你推开守望塔基座下冰封千年的铁门，低沉心跳骤然化作震耳欲聋的脉动——盘踞在荒野核心的古根之躯苏醒了！',
            en: 'You force open the frozen gate beneath the watchtower. The ancient heartbeat roars to life as the Heart of the Wilds awakens!',
          },
          startCombatEnemyId: 'boss_wilds_heart_form1',
        }),
      },
      {
        id: 'ending_dawn_warden',
        label: { zh: '【秩序/旅人归宿】重燃北境守望圣火，重塑荒野防线', en: '[Order / Wanderers Ending] Rekindle the Northern Watch & Restore the Frontier' },
        hint: { zh: '需已击败荒野之心，且旅人/霜裔声誉 >= 6 或艾琳/凯尔同行 · 触发「破晓守望者」结局', en: 'Requires Heart defeated + Wanderers/Frostborn Rep >= 6 or Erin/Kael companion · Dawn Warden Ending' },
        staminaCost: 6,
        declaredEndingMemoryFlags: ['ending_dawn_warden_claimed'],
        condition: {
          requiredRunFlagsAll: ['defeated_wilds_heart_boss'],
        },
        resolve: (state) => {
          const eligible =
            (state.factionReputations.wanderers ?? 0) >= 6 ||
            (state.factionReputations.frost_kin ?? 0) >= 6 ||
            state.companion?.npcId === 'erin' ||
            state.companion?.npcId === 'kael';
          if (!eligible) {
            return {
              narrative: {
                zh: '塔顶火盆仍在余烬中低鸣，但你在旅人与霜裔阵营中尚无足够威望号召重筑防线。（需旅人/霜裔声誉 >= 6，或艾琳/凯尔同行；你也可选择其他已达成的终局归宿）',
                en: 'The watchtower brazier smolders, yet you lack the standing among Wanderers or Frostborn to rally a new frontier line. (Requires Wanderers/Frostborn Rep >= 6 or Erin/Kael)',
              },
            };
          }
          return {
            narrative: {
              zh: '荒野核心的狂乱低语随古核崩裂而平息。你高举守望火把重燃北境灯塔，旅人与斥候的号角在雪原尽头彼此呼应——寒夜终于迎来了破晓。',
              en: 'With the rogue Heart silenced, you rekindle the northern beacon. Horns of Wanderers and scouts answer across the snow—dawn returns to the frontier.',
            },
            addMemory: { flag: 'ending_dawn_warden_claimed', label: { zh: '击败荒野之心并成为破晓守望者', en: 'Slayer of the Heart · Dawn Warden' } },
            triggerEnding: 'VICTORY_DAWN_WARDEN',
          };
        },
      },
      {
        id: 'ending_verdant_cycle',
        label: { zh: '【自然/菌林归宿】以生机重塑心脉，开启苍翠新轮回', en: '[Nature / Mycelium Ending] Replant the Core & Begin the Verdant Cycle' },
        hint: { zh: '需已击败荒野之心，且荒野灵族/菌人声誉 >= 6 或持有树心/生命之刃 · 触发「苍翠轮回」结局', en: 'Requires Heart defeated + Wild Spirits/Mycelium Rep >= 6 or Tree Heart/Life Blade · Verdant Cycle Ending' },
        staminaCost: 6,
        declaredEndingMemoryFlags: ['ending_verdant_cycle_claimed'],
        condition: {
          requiredRunFlagsAll: ['defeated_wilds_heart_boss'],
        },
        resolve: (state) => {
          const hasNatureRelic =
            state.inventory.some((i) => i.quantity > 0 && (i.itemId === 'life_blade' || i.itemId === 'tree_heart'));
          const eligible =
            (state.factionReputations.wild_spirits ?? 0) >= 6 ||
            (state.factionReputations.mycelium ?? 0) >= 6 ||
            hasNatureRelic;
          if (!eligible) {
            return {
              narrative: {
                zh: '裂开的地脉渴望纯粹的生机种子，但你尚未赢得灵族与菌林的认可，也未携带着树心或生命之刃。（需灵族/菌人声誉 >= 6 或持有树心/生命之刃）',
                en: 'The fractured leyline awaits a seed of living renewal, yet you lack Wild Spirits/Mycelium standing or a Tree Heart / Life Blade.',
              },
            };
          }
          return {
            narrative: {
              zh: '你将温和的生机注入沉寂的地脉，冻土之下涌出柔光菌丝与翠绿嫩芽。低语不再充满恶意，荒野在新的苍翠轮回中重获宁静。',
              en: 'You pour gentle vitality into the quieted leyline. Soft glowing mycelium and green shoots break the frost—the wilds awaken into a peaceful verdant cycle.',
            },
            addMemory: { flag: 'ending_verdant_cycle_claimed', label: { zh: '以生机重塑荒野心脉，开启苍翠轮回', en: 'Restored the Wilds · Verdant Cycle' } },
            triggerEnding: 'VICTORY_VERDANT_CYCLE',
          };
        },
      },
      {
        id: 'ending_abyssal_sovereign',
        label: { zh: '【暗裔/深渊归宿】加冕残核王座，统御永夜低语', en: '[Darkkin / Abyssal Ending] Claim the Shattered Core & Rule the Night' },
        hint: { zh: '需已击败荒野之心，且暗裔声誉 >= 6 或暗裔花语/高呼唤 >= 75/尼克斯同行 · 触发「深渊主宰」结局', en: 'Requires Heart defeated + Darkkin Rep >= 6, Shadow Meld, Wilds Call >= 75, or Nyx · Abyssal Sovereign Ending' },
        staminaCost: 6,
        declaredEndingMemoryFlags: ['ending_abyssal_sovereign_claimed'],
        condition: {
          requiredRunFlagsAll: ['defeated_wilds_heart_boss'],
        },
        resolve: (state) => {
          const eligible =
            (state.factionReputations.darkkin_court ?? 0) >= 6 ||
            state.flowerLanguage.permanent.includes('shadow_meld') ||
            state.wildsCall >= 75 ||
            state.companion?.npcId === 'nyx';
          if (!eligible) {
            return {
              narrative: {
                zh: '残核中翻涌的暗影拒绝了你的号令——你与暗裔或深层低语的共鸣仍不够深。（需暗裔声誉 >= 6、暗裔花语、荒野呼唤 >= 75 或尼克斯同行）',
                en: 'The churning shadows reject your command—your bond with the Darkkin or deep whispers is not strong enough yet.',
              },
            };
          }
          return {
            narrative: {
              zh: '你踏上碎裂的黑曜王座，将失控的低语尽数收束于掌心。群鸦与暗裔在风雪中俯首，荒野从此有了新的永夜主宰。',
              en: 'You ascend the fractured obsidian throne and bind the wild whispers to your will. Ravens and Darkkin kneel as a new sovereign claims the endless night.',
            },
            addMemory: { flag: 'ending_abyssal_sovereign_claimed', label: { zh: '击溃旧核并加冕为深渊主宰', en: 'Crowned Abyssal Sovereign of the Wilds' } },
            triggerEnding: 'VICTORY_ABYSSAL_SOVEREIGN',
          };
        },
      },
      {
        id: 'ending_ashen_loner',
        label: { zh: '【独行者归宿】彻底击碎荒野残核，独自踏雪离去', en: '[Lone Survivor Ending] Shatter the Core Forever & Walk Away Alone' },
        hint: { zh: '需已击败荒野之心 · 无需任何阵营声誉，触发「灰烬独行者」结局', en: 'Requires Heart defeated · No faction requirement · Ashen Loner Ending' },
        staminaCost: 4,
        declaredEndingMemoryFlags: ['ending_ashen_loner_claimed'],
        condition: {
          requiredRunFlagsAll: ['defeated_wilds_heart_boss'],
        },
        resolve: () => ({
          narrative: {
            zh: '你没有向任何阵营屈膝，也没有留恋王座或神迹——你亲手将搏动的残核砸成灰烬，迎着渐歇的风雪独自走出了低语荒野。',
            en: 'Bowing to no faction and claiming no throne, you shatter the last beating shard into ash and walk out of the Whispering Wilds alone.',
          },
          addMemory: { flag: 'ending_ashen_loner_claimed', label: { zh: '粉碎荒野残核并独自走出风雪', en: 'Shattered the Core · Ashen Loner' } },
          triggerEnding: 'VICTORY_ASHEN_LONER',
        }),
      },
      {
        id: 'ignite_rescue_beacon',
        label: { zh: '点燃守望塔救援烽火（撤离生还）', en: 'Ignite the Watchtower Rescue Beacon (Evacuate)' },
        hint: { zh: '消耗 10 体力 · 触发撤离结局', en: '-10 Stamina · Victory Evacuation' },
        staminaCost: 10,
        declaredEndingMemoryFlags: ['beacon_evacuated'],
        resolve: () => ({
          narrative: {
            zh: '松脂与火光冲破暴雪，远方的救援号角终于穿透云层回应了你。你带着记忆活了下来。',
            en: 'Flame roars above the storm, answered by distant rescue horns. You survive to tell the tale.',
          },
          addMemory: { flag: 'beacon_evacuated', label: { zh: '点燃荒野核心守望塔生还', en: 'Evacuated at the Watchtower' } },
          triggerEnding: 'VICTORY_BEACON',
        }),
      },
      {
        id: 'embrace_wilds_covenant',
        label: { zh: '【暗裔/低理智契约】向荒野心脉献出真名', en: '[Darkkin / Low Sanity] Bind your name to the Heart' },
        hint: { zh: '需要 暗裔花语 或 荒野呼唤>=75 或 理智<35 · 触发契约结局', en: 'Requires Shadow Meld, Wilds Call>=75, or Sanity<35' },
        staminaCost: 6,
        declaredEndingMemoryFlags: ['wilds_covenant_bound'],
        condition: { maxSanity: 100 },
        resolve: (state) => {
          const eligible =
            state.flowerLanguage.permanent.includes('shadow_meld') ||
            state.wildsCall >= 75 ||
            state.sanity < RESOURCE_CONFIG.lowSanityThreshold ||
            state.companion?.npcId === 'nyx';
          if (!eligible) {
            return {
              narrative: {
                zh: '你试图倾听塔底心脉，但尚未被荒野深度同化，心脉对你闭口不言。（需低理智/高呼唤或暗裔契约）',
                en: 'The Heart remains silent—you have not yet sunk deep enough into the wilds.',
              },
              wildsCallDelta: 10,
              sanityDelta: -8,
            };
          }
          return {
            narrative: {
              zh: '你吹熄火盆，任由风雪与低语穿过胸膛。从今夜起，你成为了荒野本身的一部分。',
              en: 'You extinguish the brazier and let the whispers claim your name. You become part of the Wilds.',
            },
            addMemory: { flag: 'wilds_covenant_bound', label: { zh: '与荒野核心立下永夜契约', en: 'Bound to the Heart of Wilds' } },
            triggerEnding: 'VICTORY_COVENANT',
          };
        },
      },
    ],
  },

  // ======================== 2. 跨周目历史事件（未知遗体）========================
  {
    id: 'history_unknown_corpse',
    title: { zh: '雪堆下的未知遗体', en: 'Unknown Corpse Beneath the Frost' },
    description: {
      zh: '半截僵硬的手臂从积雪下露出，衣袍样式分明属于先前的荒野旅人。风雪掩盖了死者的姓名，但随身物品或许仍有用处。',
      en: 'A frozen hand protrudes from the drift—remains of a fallen explorer from a past run.',
    },
    category: 'history',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['edge', 'forest', 'fog', 'ruins', 'blizzard', 'ridge'],
    unique: false,
    priority: 92,
    choices: [
      {
        id: 'loot_corpse_pack',
        label: { zh: '搜检遗体并取走留存的物品', en: 'Search the unknown corpse for surviving gear' },
        hint: { zh: '消耗 6 体力 · 继承前代死亡留存物品', en: '-6 Stamina · Recover retained items from past run' },
        staminaCost: 6,
        resolve: (state) => {
          // 实际搜刮由引擎依据 state.currentNodeId 匹配未搜刮遗体完成
          return {
            narrative: {
              zh: '你合上死者冻僵的双眼，从怀中取出了前人没能带出荒野的遗物。',
              en: 'You close the stranger’s frozen eyes and claim the items left behind.',
            },
            lootCorpseId: state.currentNodeId,
            sanityDelta: -3,
            addMemory: { flag: `looted_corpse_${state.currentNodeId}`, label: { zh: '拾取前代遗体遗物', en: 'Recovered Fallen Explorer Gear' } },
          };
        },
      },
      {
        id: 'bury_corpse_quietly',
        label: { zh: '覆雪掩埋遗体，不去翻动遗物', en: 'Cover the corpse with snow and move on' },
        hint: { zh: '消耗 5 体力 · +6 理智', en: '-5 Stamina · +6 Sanity' },
        staminaCost: 5,
        resolve: () => ({
          narrative: {
            zh: '你用积雪将遗体好好掩盖，在冷风中替这位不知名的前辈默哀片刻。',
            en: 'You mound clean snow over the fallen traveler, sparing yourself the weight of scavenging.',
          },
          sanityDelta: 6,
        }),
      },
    ],
  },

  // ======================== 3. 成长型重复事件 ========================
  {
    id: 'growth_talking_mushroom',
    title: { zh: '游荡的「会说话的蘑菇」', en: 'The Wandering Talking Mushroom' },
    description: {
      zh: '潮湿的腐叶堆里钻出一株齐膝高的斑斓巨菇，伞盖一开一合，发出含混而急促的人声：“肉……新鲜的肉……给我三口，我就把最毒的秘宝吐给你……”',
      en: 'A knee-high speckled mushroom squelches from the moss, whispering: "Raw meat... feed me thrice, and my deadliest spore is yours..."',
    },
    category: 'growth',
    selectionMode: 'single',
    artKey: 'fog',
    npcId: 'talking_mushroom',
    poolTags: ['mushroom', 'fog', 'forest'],
    unique: false,
    priority: 84,
    condition: (state, world) =>
      !state.growth.talkingMushroom.rewarded &&
      !state.hasToxicSpore &&
      !hasItemInState(state, 'toxic_spore_gland') &&
      !worldHasUnlootedCorpseItem(world, 'toxic_spore_gland'),
    choices: [
      {
        id: 'feed_raw_meat',
        label: { zh: '投喂一块【生肉】', en: 'Feed it [Raw Meat]' },
        hint: { zh: '消耗 5 体力与生肉×1 · 推进蘑菇成长进度', en: '-5 Stamina, -1 Raw Meat · Advance growth (3 feeds total)' },
        staminaCost: 5,
        condition: {
          requiredItemsAny: ['raw_meat'],
          forbidKillingAuraRace: 'fungoid',
        },
        resolve: (state) => {
          const nextFeeds = state.growth.talkingMushroom.feeds + 1;
          const completes = nextFeeds >= STATUS_CONFIG.mushroomRequiredFeeds;
          return {
            narrative: completes
              ? {
                  zh: '第 3 块[[生肉]]滑入菌褶！巨菇剧烈膨胀后吐出一枚深紫色的[[剧毒孢子]]，从此你的每次攻击都将附带剧毒。',
                  en: 'After its 3rd [[Raw Meat]], the mushroom disgorges a [[Toxic Spore Sac]]. Your attacks now inflict Poison!',
                }
              : {
                  zh: `会说话的蘑菇贪婪地吞下[[生肉]]，伞盖愉快地颤抖起来（成长进度 ${nextFeeds}/${STATUS_CONFIG.mushroomRequiredFeeds}）。`,
                  en: `The mushroom gulps down the [[Raw Meat]] and shivers eagerly (${nextFeeds}/${STATUS_CONFIG.mushroomRequiredFeeds}).`,
                },
            removeItems: ['raw_meat'],
            incrementMushroomFeed: true,
            grantPoisonSpore: completes,
            factionReputationDelta: { faction: 'mycelium', delta: 8 },
            addMemory: completes
              ? { flag: 'mushroom_toxic_spore_earned', label: { zh: '完成蘑菇投喂获剧毒孢子', en: 'Earned Toxic Spore from Mushroom' } }
              : undefined,
          };
        },
      },
      {
        id: 'talk_mushroom_empty',
        label: { zh: '只是听它嘀咕一会儿', en: 'Listen to its damp rambling' },
        hint: { zh: '消耗 4 体力 · 理智-2 · 菌落好感+2', en: '-4 Stamina · Sanity -2' },
        staminaCost: 4,
        resolve: (state) => ({
          narrative: {
            zh: `巨菇咯咯作响：“我已经记住你了……还差 ${Math.max(0, STATUS_CONFIG.mushroomRequiredFeeds - state.growth.talkingMushroom.feeds)} 块生肉呢……”`,
            en: `"I remember your scent... ${Math.max(0, STATUS_CONFIG.mushroomRequiredFeeds - state.growth.talkingMushroom.feeds)} more cuts of raw meat..."`,
          },
          sanityDelta: -2,
          factionReputationDelta: { faction: 'mycelium', delta: 2 },
        }),
      },
      {
        id: 'attack_talking_mushroom',
        label: { zh: '斩断这株诡异的蘑菇', en: 'Strike down the whispering mushroom' },
        hint: { zh: '触发战斗 · 激怒菌裔种族', en: 'Start Combat · Angers Fungoid race' },
        staminaCost: 4,
        resolve: () => ({
          narrative: {
            zh: '你冷笑着举起兵器劈向伞盖，菌伞尖啸着喷出毒雾迎战！',
            en: 'You strike at the cap—it shrieks and erupts in venomous spores!',
          },
          startCombatEnemyId: 'enemy_npc_mushroom',
        }),
      },
    ],
  },
  {
    id: 'growth_cursed_blade',
    title: { zh: '插在冰岩中的「咒刃」虚影', en: 'The Cursed Blade Embedded in Black Ice' },
    description: {
      zh: '一柄缠绕暗红铭文的长刃半截没入黑冰，愈是神智清明之人愈能看清刃身缓缓流动的诅咒纹路。强行凝视它仿佛在割裂你的理智。',
      en: 'A dark-runed blade stands frozen in black ice. The clearer your mind, the sharper its perilous inscriptions appear.',
    },
    category: 'growth',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['blade', 'ruins', 'ridge', 'blizzard'],
    unique: false,
    priority: 82,
    condition: (state, world) =>
      !state.growth.cursedBlade.rewarded &&
      !hasItemInState(state, 'cursed_blade') &&
      !worldHasUnlootedCorpseItem(world, 'cursed_blade'),
    choices: [
      {
        id: 'study_cursed_blade',
        label: { zh: '耗费大量理智观摩咒刃纹路', en: 'Study the cursed inscriptions (heavy Sanity cost)' },
        hint: {
          zh: `消耗 8 体力 · -${STATUS_CONFIG.cursedBladeStudySanityCost} 理智 · 推进观摩进度 (${STATUS_CONFIG.cursedBladeRequiredStudies}次获得咒刃)`,
          en: `-8 Stamina · -${STATUS_CONFIG.cursedBladeStudySanityCost} Sanity · Study progress (3 to claim)`,
        },
        staminaCost: 8,
        condition: { minSanity: 25 },
        resolve: (state) => {
          const nextStudies = state.growth.cursedBlade.studies + 1;
          const completes = nextStudies >= STATUS_CONFIG.cursedBladeRequiredStudies;
          return {
            narrative: completes
              ? {
                  zh: '第 3 次观摩完成！铭文顺着你的视线烙入掌心，黑冰碎裂，[[咒刃]]落入你手！但你的理智上限也遭到永久封锁。',
                  en: 'On your 3rd study, the ice shatters and the [[Cursed Blade]] is yours—permanently capping your Max Sanity!',
                }
              : {
                  zh: `刃身铭文刺痛你的双眼与神识，你记下了其中一重秘纹（观摩进度 ${nextStudies}/${STATUS_CONFIG.cursedBladeRequiredStudies}）。`,
                  en: `Runes sear your mind as you memorize another layer (${nextStudies}/${STATUS_CONFIG.cursedBladeRequiredStudies}).`,
                },
            sanityDelta: -STATUS_CONFIG.cursedBladeStudySanityCost,
            incrementCursedBladeStudy: true,
            addItems: completes ? ['cursed_blade'] : undefined,
            wildsCallDelta: 5,
            addMemory: completes
              ? { flag: 'claimed_cursed_blade', label: { zh: '三次观摩拔出咒刃', en: 'Claimed the Cursed Blade' } }
              : undefined,
          };
        },
      },
      {
        id: 'avert_eyes_from_blade',
        label: { zh: '移开视线绕道而行', en: 'Look away and bypass the black ice' },
        hint: { zh: '消耗 4 体力 · +3 理智', en: '-4 Stamina · +3 Sanity' },
        staminaCost: 4,
        resolve: () => ({
          narrative: {
            zh: '你克制住窥探禁忌的冲动，稳住心神绕开黑冰。',
            en: 'You tear your gaze away from the whispering steel and keep your sanity intact.',
          },
          sanityDelta: 3,
        }),
      },
    ],
  },

  // ======================== 4. 延迟触发事件 ========================
  {
    id: 'delayed_yeti_ambush',
    title: { zh: '雪人寻踪伏击！', en: 'Yeti Vengeance Ambush!' },
    description: {
      zh: '伴随震耳欲聋的咆哮，一头壮硕的狂怒雪人从雪坡上方狂奔扑下——它闻到了雪人血肉或雪绒花的寒霜气息！',
      en: 'A roaring Yeti crashes down the slope, drawn by Yeti flesh or Alpine Edelweiss!',
    },
    category: 'delayed',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['delayed_only'],
    unique: false,
    priority: 120,
    choices: [
      {
        id: 'stand_fight_yeti',
        label: { zh: '迎战狂怒雪人', en: 'Stand and fight the Enraged Yeti' },
        hint: { zh: '进入战斗（雪人可掉落雪人肉）', en: 'Enter Combat' },
        staminaCost: 4,
        resolve: () => ({
          narrative: {
            zh: '暴雪翻涌，你摆开架势迎向狂怒雪人的巨拳！',
            en: 'You brace yourself against the charging Yeti!',
          },
          startCombatEnemyId: 'hunting_yeti',
        }),
      },
      {
        id: 'dodge_yeti_roll',
        label: { zh: '拼命翻滚跌入雪沟甩开它', en: 'Dive into a snow trench to escape' },
        hint: { zh: '消耗 18 体力 · -4 生命 · 逃避战斗', en: '-18 Stamina · -4 HP · Escape' },
        staminaCost: 18,
        resolve: () => ({
          narrative: {
            zh: '你耗尽气力滚落陡沟，肩背被碎冰划伤，勉强甩脱了雪人的追杀。',
            en: 'You hurl yourself down an icy gully, bruised and exhausted, barely escaping.',
          },
          hpDelta: -4,
        }),
      },
    ],
  },

  // ======================== 5. NPC 互动事件（招募 / 交易 / 背叛杀戮）========================
  {
    id: 'npc_erin_encounter',
    title: { zh: '迷途测绘师 · 艾琳', en: 'Erin the Lost Cartographer' },
    description: {
      zh: '披着褪色斗篷的艾琳正借着微光修补一张羊皮纸地图。听到你的脚步声，她警觉地按住怀中罗盘。',
      en: 'Erin crouches over a half-drawn parchment map, clutching her brass compass as you approach.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'erin',
    npcId: 'erin',
    poolTags: ['edge', 'fog', 'main', 'forest'],
    unique: false,
    priority: 74,
    condition: (state) => state.companion?.npcId !== 'erin',
    choices: [
      {
        id: 'recruit_erin',
        label: { zh: '邀请艾琳作为同行测绘师', en: 'Recruit Erin as your Cartographer companion' },
        hint: { zh: '消耗 5 体力 · 获得【测绘师】同行能力 · 理智+8', en: '-5 Stamina · Gain Cartographer companion · +8 Sanity' },
        staminaCost: 5,
        condition: { forbidKillingAuraRace: 'human', minFactionReputation: { faction: 'wanderers', value: -15 } },
        resolve: () => ({
          narrative: {
            zh: '艾琳点点头收起炭笔：“两人同行总比独行好，我来帮你节省探路气力。”',
            en: 'Erin rolls up her parchment. "Two pairs of eyes beat one in this frost."',
          },
          recruitCompanionNpcId: 'erin',
          npcRelationDelta: { npcId: 'erin', delta: 15 },
        }),
      },
      {
        id: 'share_trail_notes_erin',
        label: { zh: '与她交换路线笔记', en: 'Swap route notes with Erin' },
        hint: { zh: '消耗 5 体力 · +8 理智 · 关系+10', en: '-5 Stamina · +8 Sanity · Relation +10' },
        staminaCost: 5,
        condition: { forbidKillingAuraRace: 'human' },
        resolve: () => ({
          narrative: {
            zh: '你们核对了沿途风向与地形折痕，彼此心头都踏实了些。',
            en: 'Comparing wind bearings and landmarks lifts the dread from both your shoulders.',
          },
          sanityDelta: 8,
          npcRelationDelta: { npcId: 'erin', delta: 10 },
        }),
      },
      {
        id: 'rob_kill_erin',
        label: { zh: '趁她低头制图时挥刃偷袭', en: 'Ambush Erin while she studies her map' },
        hint: { zh: '进入战斗（唯一个体死亡后不再复活）', en: 'Start Combat (Permanent if slain)' },
        staminaCost: 4,
        resolve: () => ({
          narrative: {
            zh: '寒铁出鞘，艾琳惊呼后撤并抽出匕首反击！',
            en: 'Steel flashes—Erin leaps back, drawing her blade!',
          },
          startCombatEnemyId: 'enemy_npc_erin',
        }),
      },
    ],
  },
  {
    id: 'npc_lin_encounter',
    title: { zh: '荒原医师 · 林', en: 'Lin the Wilds Physician' },
    description: {
      zh: '女子林正在雪松下碾磨草药，腰间悬着整齐的银针袋与药瓶。她一眼便看出你呼吸里的疲惫与寒意。',
      en: 'Physician Lin grinds bitter herbs beneath a cedar, needle-pouch and medicine vials clinking at her belt.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'clear',
    npcId: 'lin',
    poolTags: ['fog', 'shelter', 'mushroom', 'blizzard', 'forest'],
    unique: false,
    priority: 76,
    condition: (state) => state.companion?.npcId !== 'lin',
    choices: [
      {
        id: 'recruit_lin',
        label: { zh: '聘请或说服医师林同行（免疫烟草成瘾）', en: 'Ask Lin to join as your Physician (prevents Nicotine Addiction)' },
        hint: { zh: '消耗 5 体力 · 与林同行使用烟草不染烟瘾', en: '-5 Stamina · Immune to tobacco addiction while traveling together' },
        staminaCost: 5,
        condition: { forbidKillingAuraRace: 'human', minFactionReputation: { faction: 'wanderers', value: -15 } },
        resolve: () => ({
          narrative: {
            zh: '林整理好药囊跟上你的步伐：“有我在，至少不会让你死在药草能救的病痛上。”',
            en: '"Stay near," Lin says, fastening her satchel. "I’ll keep your lungs clear of smoke and rot."',
          },
          recruitCompanionNpcId: 'lin',
          npcRelationDelta: { npcId: 'lin', delta: 15 },
        }),
      },
      {
        id: 'trade_with_lin',
        label: { zh: '向林购买草药与药品', en: 'Trade for medical supplies with Lin' },
        hint: { zh: '不额外消耗体力 · 打开交易界面', en: 'Open Trade interface' },
        staminaCost: 0,
        effect: {
          narrative: { zh: '林打开随身药箱，向你展示今日还能出让的药剂。', en: 'Lin opens her medicine chest for trade.' },
          openTradeNpcId: 'lin',
        },
      },
      {
        id: 'attack_lin',
        label: { zh: '抢夺她的药囊并灭口', en: 'Attack Lin to seize her medical bag' },
        hint: { zh: '进入战斗（将永久失去医师同伴）', en: 'Start Combat' },
        staminaCost: 4,
        resolve: () => ({
          narrative: { zh: '林脸色骤冷，手中手术银刀迎面刺来！', en: 'Lin’s eyes turn to ice as she draws a surgical blade!' },
          startCombatEnemyId: 'enemy_npc_lin',
        }),
      },
      {
        id: 'leave_lin',
        label: { zh: '向林道别，继续赶路', en: 'Bid Lin farewell and move on' },
        staminaCost: 0,
        resolve: () => ({
          narrative: { zh: '你收好行囊向林点头致意，转身继续前行。', en: 'You nod to Lin and continue along the trail.' },
        }),
      },
    ],
  },
  {
    id: 'npc_kael_encounter',
    title: { zh: '断矢猎手 · 凯德', en: 'Kael the Broken-Arrow Hunter' },
    description: {
      zh: '凯德正蹲在树根旁打磨猎矛，身旁躺着一头剥了半张皮的雪狐。他抬头审视着你的武器与血迹。',
      en: 'Kael sharpens a bone spear beside a skinned snow fox, eyeing your stance.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'clear',
    npcId: 'kael',
    poolTags: ['forest', 'hunt', 'shelter', 'blizzard'],
    unique: false,
    priority: 73,
    condition: (state) => state.companion?.npcId !== 'kael',
    choices: [
      {
        id: 'recruit_kael',
        label: { zh: '与猎手凯德结伴同行（战斗每回合+5助战伤害）', en: 'Recruit Kael (+5 assist damage every combat round)' },
        hint: { zh: '消耗 5 体力 · 获得猎人助战能力', en: '-5 Stamina · Gain Hunter companion' },
        staminaCost: 5,
        condition: { forbidKillingAuraRace: 'human', minFactionReputation: { faction: 'wanderers', value: -15 } },
        resolve: () => ({
          narrative: {
            zh: '凯德扛起长矛站起身：“荒野深处东西越发难缠了，我的矛替你盯着侧翼。”',
            en: 'Kael hefts his spear. "Deeper trails bite hard. I’ll watch your flank."',
          },
          recruitCompanionNpcId: 'kael',
          npcRelationDelta: { npcId: 'kael', delta: 15 },
        }),
      },
      {
        id: 'trade_kael',
        label: { zh: '看看凯德手头的猎具与磨刀石', en: 'Inspect Kael’s hunting gear for trade' },
        staminaCost: 0,
        effect: {
          narrative: { zh: '凯德摊开一块油布，上面摆着猎矛与磨刀石。', en: 'Kael spreads his weapons and whetstones on oiled cloth.' },
          openTradeNpcId: 'kael',
        },
      },
      {
        id: 'attack_kael',
        label: { zh: '向凯德发起死斗抢夺长矛', en: 'Attack Kael for his spear' },
        staminaCost: 4,
        resolve: () => ({
          narrative: { zh: '凯德嘴角露出一丝冷笑，骨矛一横迎了上来！', en: 'Kael grins grimly and levels his bone spear!' },
          startCombatEnemyId: 'enemy_npc_kael',
        }),
      },
      {
        id: 'leave_kael',
        label: { zh: '收起交易，向凯德告辞', en: 'Part ways with Kael' },
        staminaCost: 0,
        resolve: () => ({
          narrative: { zh: '凯德冲你微微颔首，各自退入松影之中。', en: 'Kael gives a brief nod as you head back into the pines.' },
        }),
      },
    ],
  },
  {
    id: 'npc_marrow_encounter',
    title: { zh: '提灯行商 · 马罗', en: 'Marrow the Lantern Peddler' },
    description: {
      zh: '暖黄的铜油灯在灰暗松林间晃动，行商马罗拍掉货箱上的积雪：“兵器、修复石、法术残卷还是烈焰余烬——只要金子够，我什么都卖。”',
      en: 'Brass lantern swinging, Marrow brushes snow from his crate: "Steel, whetstones, spells—everything has a price."',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'marrow',
    npcId: 'marrow',
    poolTags: ['edge', 'ruins', 'main', 'blizzard', 'forest'],
    unique: false,
    priority: 77,
    choices: [
      {
        id: 'open_marrow_trade',
        label: { zh: '打开马罗的行商货箱（购买与出售）', en: 'Open Marrow’s caravan shop (Buy & Sell)' },
        hint: { zh: '货物与价格受阵营声誉和荒野呼唤影响', en: 'Stock & prices scale with Reputation & Wilds Call' },
        staminaCost: 0,
        effect: {
          narrative: { zh: '马罗拨亮油灯，掀开沉重的铁箍货箱盖。', en: 'Marrow lifts the iron-bound lid of his caravan chest.' },
          openTradeNpcId: 'marrow',
        },
      },
      {
        id: 'extort_marrow',
        label: { zh: '拔刃威胁或伏击马罗抢劫货箱', en: 'Ambush Marrow to rob his caravan' },
        hint: { zh: '进入战斗 · 将触发人族阵营敌意与杀戮气息', en: 'Start Combat · Heavy Wanderer reputation loss' },
        staminaCost: 4,
        resolve: () => ({
          narrative: {
            zh: '马罗猛地踢翻货箱，抄起藏在毯下的钢刀朝你劈来！',
            en: 'Marrow overturns his crate and lunges with concealed steel!',
          },
          startCombatEnemyId: 'enemy_npc_marrow',
          playerAssaultCombat: true,
        }),
      },
      {
        id: 'leave_marrow',
        label: { zh: '收拢包袱，向马罗告别', en: 'Leave Marrow and his caravan' },
        staminaCost: 0,
        resolve: () => ({
          narrative: { zh: '马罗合上货箱扣锁，你伴着油灯微光离开。', en: 'Marrow latches his crate shut as you walk back into the snow.' },
        }),
      },
    ],
  },
  {
    id: 'npc_nyx_low_sanity',
    title: { zh: '暗裔低语者 · 尼克斯', en: 'Nyx, Emissary of the Darkkin' },
    description: {
      zh: '雾气仿佛被无形之手劈开，身披黑羽的暗裔使者尼克斯静立在冰石之上。只有神智偏离常轨之人才能看清它双眸中的三重倒影。',
      en: 'Mist parts around Nyx, a Darkkin emissary visible only to fractured minds or Shadow-Meld bearers.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    npcId: 'nyx',
    poolTags: ['darkkin', 'ruins', 'fog'],
    unique: false,
    priority: 88,
    condition: (state) =>
      state.sanity <= 48 || state.flowerLanguage.permanent.includes('shadow_meld'),
    choices: [
      {
        id: 'recruit_nyx',
        label: { zh: '接纳尼克斯作为异常同行者', en: 'Accept Nyx as an Anomaly Companion' },
        hint: { zh: '消耗 6 体力 · 理智-6 · 解锁深渊仪典助益', en: '-6 Stamina · -6 Sanity · Anomaly Companion' },
        staminaCost: 6,
        condition: { forbidKillingAuraRace: 'darkkin' },
        resolve: () => ({
          narrative: {
            zh: '尼克斯化作一道伴行在你影侧的黑雾：“清醒者只会冻死在雪里，让我们继续走吧。”',
            en: 'Nyx merges with your shadow’s edge: "Only the lucid freeze out here. Walk on."',
          },
          recruitCompanionNpcId: 'nyx',
          sanityDelta: -6,
          factionReputationDelta: { faction: 'darkkin_court', delta: 15 },
        }),
      },
      {
        id: 'trade_nyx',
        label: { zh: '与尼克斯交易禁忌法卷与奇花', en: 'Trade with Nyx for forbidden tomes & blooms' },
        staminaCost: 0,
        effect: {
          narrative: { zh: '尼克斯摊开漆黑的袖袍，显出数件散发寒气的秘宝。', en: 'Nyx unfurls dark robes lined with forbidden relics.' },
          openTradeNpcId: 'nyx',
        },
      },
      {
        id: 'attack_nyx',
        label: { zh: '向暗裔使者挥剑斩杀', en: 'Strike down the Darkkin emissary' },
        staminaCost: 5,
        resolve: () => ({
          narrative: { zh: '暗裔的冷笑在耳膜震荡，黑雾凝成利刃反扑而来！', en: 'Nyx hisses as obsidian mist condenses into blades!' },
          startCombatEnemyId: 'enemy_npc_nyx',
        }),
      },
      {
        id: 'leave_nyx',
        label: { zh: '移开视线，从尼克斯身旁退离', en: 'Step away from Nyx' },
        staminaCost: 0,
        resolve: () => ({
          narrative: { zh: '尼克斯未再阻拦，你的脚步悄然退入白雾。', en: 'Nyx makes no move to stop you as mist closes between you.' },
        }),
      },
    ],
  },

  // ======================== 6. 非唯一普通种族个体遭遇 ========================
  {
    id: 'npc_wanderer_peddler',
    title: { zh: '雪原散商的相遇', en: 'Wayfarer Trail Tinker' },
    description: {
      zh: '一位背着沉重竹篓的荒原旅人正生起小火烤手，见到你后示意可以做笔买卖。',
      en: 'A wandering trail tinker warms his hands over a small brazier, offering modest goods.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    npcId: 'wanderer_peddler',
    poolTags: ['forest', 'shelter', 'edge'],
    unique: false,
    priority: 58,
    choices: [
      {
        id: 'trade_wanderer',
        label: { zh: '查看散商的货物', en: 'Browse the tinker’s pack' },
        staminaCost: 0,
        effect: {
          narrative: { zh: '散商解下竹篓绳结，摆出几样实用补给。', en: 'The tinker unlaces his pack for trade.' },
          openTradeNpcId: 'wanderer_peddler',
        },
      },
      {
        id: 'rob_wanderer',
        label: { zh: '强抢他的背篓', en: 'Rob the tinker by force' },
        staminaCost: 4,
        resolve: () => ({
          narrative: { zh: '散商惊恐大叫，抓起短刀奋力反抗！', en: 'The tinker cries out and draws a rusty blade!' },
          startCombatEnemyId: 'enemy_npc_wanderer',
          playerAssaultCombat: true,
        }),
      },
      {
        id: 'wanderer_clear_wanted',
        label: {
          zh: '支付 42 金币，请行商代办销账',
          en: 'Pay 42 Gold to have the merchant settle your debt',
        },
        hint: {
          zh: '固定收取 42 金币，解除当前商队通缉。拒绝交易时也可代办。',
          en: 'Clears Caravan Wanted for a flat 42 Gold, even if the merchant refuses to trade.',
        },
        goldCost: 42,
        condition: { requiresSlainUniqueNpcIds: ['marrow'], requireCaravanWanted: true, hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '行商收下金币，在马罗留下的账页上划去红印，撕下收据递给你。商队撤销了对你的通缉。',
            en: 'The merchant takes your gold and strikes out the red stamp in Marrow’s ledger. Your receipt reads “Caravan Wanted — cleared.”',
          },
          caravanAction: 'clear_wanted',
        },
      },
      {
        id: 'pass_wanderer',
        label: { zh: '点头致意后直接离开', en: 'Nod politely and move on' },
        staminaCost: 3,
        resolve: () => ({
          narrative: { zh: '你们简短交换了雪情消息后各自赶路。', en: 'You trade brief trail warnings and part ways.' },
          sanityDelta: 2,
        }),
      },
    ],
  },
  {
    id: 'npc_frost_scout',
    title: { zh: '霜裔巡哨', en: 'Frostborn Patrol' },
    description: {
      zh: '冰蓝皮肤、披挂兽骨护肩的霜裔战士拦在风口，长斧垂在雪面，静待你的来意。',
      en: 'A blue-skinned Frostborn scout clad in bone plates watches you from the icy pass.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    npcId: 'frost_scout',
    poolTags: ['frostborn', 'blizzard', 'ridge'],
    unique: false,
    priority: 68,
    choices: [
      {
        id: 'trade_frost_scout',
        label: { zh: '以礼相待，请求交易霜铁重器', en: 'Show respect and request trade' },
        hint: { zh: '若曾杀害霜裔或声誉过低将被拒绝', en: 'Refused if you carry Frostborn killing aura' },
        staminaCost: 0,
        effect: {
          narrative: { zh: '霜裔战士审视了你的双手，缓缓开口回应。', en: 'The Frostborn inspects your hands before replying.' },
          openTradeNpcId: 'frost_scout',
        },
      },
      {
        id: 'challenge_frost_scout',
        label: { zh: '强闯隘口并与其交锋', en: 'Force past the Frostborn patrol' },
        staminaCost: 4,
        resolve: () => ({
          narrative: { zh: '霜铁战斧扬起刺骨雪浪，决斗一触即发！', en: 'Frostiron sparks as the scout lunges!' },
          startCombatEnemyId: 'enemy_frost_scout',
        }),
      },
      {
        id: 'leave_frost_scout',
        label: { zh: '拱手致意，绕过霜裔巡哨', en: 'Nod and pass the Frostborn patrol' },
        staminaCost: 0,
        resolve: () => ({
          narrative: { zh: '霜裔战士收起冷冽目光，任由你沿雪崖边经过。', en: 'The scout lowers his gaze as you slip past the ridge.' },
        }),
      },
    ],
  },
  {
    id: 'npc_fungoid_forager',
    title: { zh: '菌林采者', en: 'Fungoid Gatherer' },
    description: {
      zh: '披着苔衣的温和菌裔正在采摘发光蘑菇，背篓里装满草药与菌伞。',
      en: 'A moss-draped fungoid gathers luminous caps along the warm marsh edge.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    npcId: 'fungoid_forager',
    poolTags: ['mushroom', 'fog'],
    unique: false,
    priority: 64,
    choices: [
      {
        id: 'trade_fungoid',
        label: { zh: '与菌裔交换菌药与植物', en: 'Trade with the Fungoid Gatherer' },
        staminaCost: 0,
        effect: {
          narrative: { zh: '菌裔轻轻点头，摊开苔藓布上的货物。', en: 'The fungoid nods silently and displays its wares.' },
          openTradeNpcId: 'fungoid_forager',
        },
      },
      {
        id: 'slay_fungoid',
        label: { zh: '出手斩杀并夺取背篓', en: 'Slay the fungoid and seize its basket' },
        staminaCost: 4,
        resolve: () => ({
          narrative: { zh: '菌裔惊慌喷出麻痹孢子自卫！', en: 'The fungoid bursts with defensive spores!' },
          startCombatEnemyId: 'enemy_fungoid_forager',
        }),
      },
      {
        id: 'leave_fungoid_forager',
        label: { zh: '点头告别，继续赶路', en: 'Part ways with the fungoid gatherer' },
        staminaCost: 0,
        resolve: () => ({
          narrative: { zh: '温和菌裔重新埋首采菇，你穿过湿雾离开。', en: 'The fungoid returns to its harvest as you move on.' },
        }),
      },
    ],
  },
  {
    id: 'npc_darkkin_drifter',
    title: { zh: '暗裔流民', en: 'Darkkin Drifter' },
    description: {
      zh: '裹在黑纱里的暗裔流浪者贴着岩石阴影行走，袖中发出玻璃瓶与法卷的轻响。',
      en: 'A veiled Darkkin drifter glides along the rock shadows, carrying phials and scrolls.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    npcId: 'darkkin_drifter',
    poolTags: ['darkkin', 'ruins'],
    unique: false,
    priority: 66,
    choices: [
      {
        id: 'trade_darkkin_drifter',
        label: { zh: '与暗裔流民做笔交易', en: 'Trade with the Darkkin Drifter' },
        staminaCost: 0,
        effect: {
          narrative: { zh: '暗裔掀开半边黑纱，无声地指向摊开的奇异物品。', en: 'The drifter parts its veil and gestures to dark wares.' },
          openTradeNpcId: 'darkkin_drifter',
        },
      },
      {
        id: 'attack_darkkin_drifter',
        label: { zh: '拔刀袭杀暗裔流民', en: 'Attack the Darkkin drifter' },
        staminaCost: 4,
        resolve: () => ({
          narrative: { zh: '黑纱瞬间化作数道寒影向你扑来！', en: 'Shadow blades flash from beneath the veil!' },
          startCombatEnemyId: 'enemy_darkkin_drifter',
        }),
      },
      {
        id: 'leave_darkkin_drifter',
        label: { zh: '收好随身物品，转身告辞', en: 'Step back and leave the Darkkin drifter' },
        staminaCost: 0,
        resolve: () => ({
          narrative: { zh: '暗裔重新拉拢黑纱隐入岩影，你独自沿小径离开。', en: 'The drifter draws its veil back into the shadows as you walk away.' },
        }),
      },
    ],
  },

  // ======================== 7. BOSS 与战斗遭遇 ========================
  {
    id: 'boss_giant_elk_encounter',
    title: { zh: '林冠之主 · 荒野巨鹿', en: 'BOSS · Sovereign of Antlers' },
    description: {
      zh: '林间积雪无风自落，一头肩高丈余的古神巨鹿缓缓踏出松影。它双角间缠绕冰晶与青藤，唯有击败它才能夺得珍稀的「麋鹿肉」。',
      en: 'Snow stills as the towering Giant Elk steps into the clearing. Only by defeating this boss can you claim Giant Elk Meat.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'clear',
    npcId: 'giant_elk',
    poolTags: ['boss_elk'],
    unique: false,
    priority: 95,
    condition: (state) => !state.slainNpcIdsThisRun.includes('giant_elk'),
    choices: [
      {
        id: 'challenge_giant_elk',
        label: { zh: '直面 BOSS「荒野巨鹿」', en: 'Challenge BOSS: The Giant Elk' },
        hint: { zh: '高危战斗 · 首次击败必得麋鹿肉与巨鹿角', en: 'Boss Battle · First victory grants Giant Elk Meat and a Giant Elk Antler' },
        condition: { forbidSlainUniqueNpcIds: ['giant_elk'] },
        staminaCost: 5,
        resolve: () => ({
          narrative: {
            zh: '巨鹿低吼一声震碎树梢冰挂，角锋直指你的胸膛！',
            en: 'The Giant Elk lowers its colossal antlers and charges!',
          },
          startCombatEnemyId: 'boss_giant_elk',
        }),
      },
      {
        id: 'bow_retreat_elk',
        label: { zh: '俯首后退，暂避锋芒', en: 'Bow slowly and withdraw' },
        hint: { zh: '消耗 4 体力 · 林野古灵声誉+5', en: '-4 Stamina · Wild Spirits Rep +5' },
        staminaCost: 4,
        resolve: () => ({
          narrative: {
            zh: '巨鹿凝视了你片刻，转身隐入白雾深处。',
            en: 'The ancient beast studies you, then fades silently into the pines.',
          },
          factionReputationDelta: { faction: 'wild_spirits', delta: 5 },
        }),
      },
    ],
  },
  {
    id: 'combat_wild_boar',
    title: { zh: '雪林霜獠野猪', en: 'Frost-Tusk Wild Boar' },
    description: {
      zh: '灌木丛剧烈摇晃，一头喷着白气的霜獠野猪刨动前蹄准备冲撞！',
      en: 'Brambles shudder as a scarred wild boar paws the snow, ready to charge!',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['hunt', 'forest'],
    unique: false,
    priority: 62,
    choices: [
      {
        id: 'fight_boar',
        label: { zh: '迎战野猪（可获野猪肉）', en: 'Fight the Wild Boar (drops Wild Boar Meat)' },
        staminaCost: 3,
        resolve: () => ({
          narrative: { zh: '你紧握武器迎向野猪的冲锋！', en: 'You brace to meet the boar’s charge!' },
          startCombatEnemyId: 'wild_boar',
        }),
      },
      {
        id: 'climb_pine_avoid_boar',
        label: { zh: '迅速攀上松枝避开', en: 'Climb a pine branch to avoid it' },
        hint: { zh: '消耗 9 体力', en: '-9 Stamina' },
        staminaCost: 9,
        resolve: () => ({
          narrative: { zh: '野猪撞得树干震颤两下后悻悻离去。', en: 'The boar rams the trunk once before trotting off.' },
        }),
      },
    ],
  },
  {
    id: 'combat_snow_wolf',
    title: { zh: '雪原饥狼拦截', en: 'Starving Snow Wolf' },
    description: {
      zh: '一对绿幽幽的狼眼在风雪雾霭中亮起，瘦骨嶙峋的雪狼弓背低吼。',
      en: 'Pale green eyes gleam through the snow—a starving wolf stalks your trail.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['combat', 'forest', 'blizzard', 'hunt'],
    unique: false,
    priority: 60,
    choices: [
      {
        id: 'fight_wolf',
        label: { zh: '挥兵或徒手迎战雪狼', en: 'Fight the Snow Wolf' },
        staminaCost: 3,
        resolve: () => ({
          narrative: { zh: '雪狼扑跃而出，战斗展开！', en: 'The wolf lunges through the drift!' },
          startCombatEnemyId: 'snow_wolf',
        }),
      },
      {
        id: 'scare_wolf_torch',
        label: { zh: '挥舞火源逼退雪狼', en: 'Brandish fire to drive the wolf off' },
        hint: { zh: '需松脂火把或余烬之刃 · 消耗 4 体力 · +4 理智', en: 'Requires Fire Source · -4 Stamina · +4 Sanity' },
        staminaCost: 4,
        condition: { requiredItemsAny: ['pine_torch', 'ember_blade'] },
        resolve: () => ({
          narrative: { zh: '炽热火光让雪狼呜咽着夹尾退入树影。', en: 'The hungry wolf snarls at the flames and retreats.' },
          sanityDelta: 4,
        }),
      },
    ],
  },

  // ======================== 8. 多选多采集与奇遇事件 ========================
  {
    id: 'event_forage_thicket_multi',
    title: { zh: '背风药谷 · 多重采集点', en: 'Sheltered Thicket · Multi-Forage' },
    description: {
      zh: '背风凹谷内积雪较浅，同时生长着色泽各异的浆果、地下块根与零星野花。你可以按需多项搜寻（每项均消耗体力），再决定何时离开。',
      en: 'A wind-sheltered hollow reveals berries, roots, and blooms. Pick as many tasks as your stamina allows before leaving.',
    },
    category: 'random',
    selectionMode: 'multi',
    artKey: 'clear',
    poolTags: ['forage', 'forest', 'fog', 'shelter'],
    unique: false,
    priority: 65,
    providesStaminaRecovery: true,
    choices: [
      {
        id: 'pick_berries_bundle',
        label: { zh: '采摘红/黄/蓝浆果', en: 'Harvest Red, Yellow & Blue Berries' },
        hint: { zh: '消耗 8 体力 · 获得随机 2 枚浆果', en: '-8 Stamina · +2 assorted berries' },
        staminaCost: 8,
        stayInMultiEvent: true,
        resolve: (state) => {
          const pool = ['red_berry', 'yellow_berry', 'blue_berry', 'black_berry', 'purple_berry'] as const;
          const a = pool[state.turn % pool.length];
          const b = pool[(state.turn + 2) % pool.length];
          return {
            narrative: { zh: '你在灌木间细心摘下两把熟透的浆果收入行囊。', en: 'You carefully gather ripe berries into your satchel.' },
            addItems: [a, b],
          };
        },
      },
      {
        id: 'dig_roots_fungi',
        label: { zh: '挖掘块根与真菌', en: 'Dig for tubers and mushrooms' },
        hint: { zh: '消耗 9 体力 · 得不知名块根或奶白蘑菇/松茸', en: '-9 Stamina · +Tuber or Mushroom' },
        staminaCost: 9,
        stayInMultiEvent: true,
        resolve: (state) => {
          const item = state.turn % 3 === 0 ? 'matsutake' : state.turn % 2 === 0 ? 'milk_mushroom' : 'unknown_tuber';
          return {
            narrative: { zh: '拨开冻土腐叶，你收获了珍贵的林地菌根。', en: 'Clearing frozen leaf litter, you unearth wild roots and fungi.' },
            addItems: [item],
          };
        },
      },
      {
        id: 'gather_wild_bloom',
        label: { zh: '寻觅雪地花卉', en: 'Search for snow blooms' },
        hint: { zh: '消耗 10 体力 · 获得随机一种普通花卉', en: '-10 Stamina · +1 Normal Flower' },
        staminaCost: 10,
        stayInMultiEvent: true,
        resolve: (state) => {
          const flowers = ['rose', 'violet', 'edelweiss', 'fake_flower', 'demon_flower'] as const;
          const picked = flowers[(state.turn + state.wildsCall) % flowers.length];
          return {
            narrative: { zh: '你在石缝寒风中折下一朵色泽妖冶的野花。', en: 'From a frozen crevice you pluck an uncanny blossom.' },
            addItems: [picked],
          };
        },
      },
      {
        id: 'leave_thicket',
        label: { zh: '结束搜刮，整理行囊继续前行', en: 'Finish foraging and move on' },
        hint: { zh: '消耗 3 体力 · 切换下一事件', en: '-3 Stamina · Continue' },
        staminaCost: 3,
        stayInMultiEvent: false,
        resolve: () => ({
          narrative: { zh: '你拍去膝盖上的雪渣，沿着小径继续向荒野走去。', en: 'Brushing snow from your cloak, you return to the trail.' },
        }),
      },
    ],
  },
  {
    id: 'event_ancient_shrine_bloom',
    title: { zh: '古祭坛与奇花丛', en: 'Ancient Altar & Uncanny Blooms' },
    description: {
      zh: '半埋在雪里的石祭坛上供奉着一块散发诡香的遗物，祭坛角落还绽放着腐臭大王花或黑雾缠绕的暗裔遗种。',
      en: 'A frost-covered stone altar holds a sacrificial relic amidst rare blooms.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'flower', 'darkkin'],
    unique: false,
    priority: 72,
    choices: [
      {
        id: 'claim_altar_relic',
        label: { zh: '取走祭坛上的【祭坛遗物】', en: 'Take the [Altar Relic]' },
        hint: { zh: '消耗 7 体力 · 理智-4 · +祭坛遗物', en: '-7 Stamina · -4 Sanity · +Altar Relic' },
        staminaCost: 7,
        resolve: () => ({
          narrative: { zh: '你捧起冰凉的[[祭坛遗物]]，石坛发出一声沉闷回响。', en: 'You claim the [[Altar Relic]] as the stone groans.' },
          addItems: ['altar_relic'],
          sanityDelta: -4,
        }),
      },
      {
        id: 'pluck_darkkin_relic_flower',
        label: { zh: '【低理智/暗裔路线】采摘事件花卉「暗裔遗种」', en: '[Low Sanity] Pluck the Darkkin Relic Bloom' },
        hint: { zh: '需理智<=55 · 消耗 8 体力 · +暗裔遗种（事件花卉）', en: 'Sanity <= 55 · -8 Stamina · +Darkkin Relic Bloom' },
        staminaCost: 8,
        condition: { maxSanity: 55, hiddenIfUnmet: true },
        resolve: () => ({
          narrative: {
            zh: '黑紫色花瓣主动缠绕你的指尖，这株名为[[暗裔遗种]]的事件花卉令其余生灵为你让道，也招来敌视。',
            en: 'Ink-dark petals curl around your fingers—you obtain the [[Darkkin Relic Bloom]].',
          },
          addItems: ['darkkin_relic_flower'],
          wildsCallDelta: 6,
        }),
      },
      {
        id: 'pluck_rafflesia',
        label: { zh: '忍着恶臭割下「大王花」', en: 'Cut the pungent [Corpse Rafflesia]' },
        hint: { zh: '消耗 8 体力 · +大王花', en: '-8 Stamina · +Corpse Rafflesia' },
        staminaCost: 8,
        resolve: () => ({
          narrative: { zh: '你将巨大的[[大王花]]包入油布收好，恶臭一时散之不去。', en: 'You wrap the massive [[Corpse Rafflesia]] in oiled cloth.' },
          addItems: ['rafflesia'],
        }),
      },
    ],
  },
  {
    id: 'event_forgotten_supply_cache',
    title: { zh: '雪崩掩埋的补给箱', en: 'Half-Buried Expedition Cache' },
    description: {
      zh: '倒塌的松木雪橇下露出一个标有红十字与铁箍的补给箱，里面的口粮与蔗杆或许还能挽救体力将尽的旅人。',
      en: 'An iron-bound supply chest peeks from a collapsed sled, promising much-needed sustenance.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['edge', 'forest', 'fog', 'shelter', 'blizzard', 'ridge'],
    unique: false,
    priority: 63,
    providesStaminaRecovery: true,
    choices: [
      {
        id: 'open_ration_box',
        label: { zh: '撬开补给箱取走干粮与甘蔗', en: 'Pry open the crate for rations & sugarcane' },
        hint: { zh: '消耗 5 体力 · +甘蔗、熟肉或黄浆果', en: '-5 Stamina · +Sugarcane & Food' },
        staminaCost: 5,
        resolve: (state) => ({
          narrative: {
            zh: '箱内还留着整根抗冻紫皮[[甘蔗]]与密封食物，你精神一振！',
            en: 'Inside sits a frost-hardy [[Iron Sugarcane]] alongside preserved rations!',
          },
          addItems: ['sugarcane', state.turn % 2 === 0 ? 'cooked_meat' : 'yellow_berry'],
        }),
      },
      {
        id: 'take_alchemy_vials',
        label: { zh: '翻找箱底的药剂与叶绿精华', en: 'Take the tonic vials & chlorophyll essence' },
        hint: { zh: '消耗 5 体力 · +精力药剂、叶绿精华或烟草', en: '-5 Stamina · +Stamina Tonic / Chlorophyll / Tobacco' },
        staminaCost: 5,
        resolve: (state) => ({
          narrative: {
            zh: '你在棉絮里摸到几支冰冷但密封完好的玻璃药瓶。',
            en: 'Tucked in wool padding are intact tonic phials.',
          },
          addItems: ['stamina_tonic', state.turn % 2 === 0 ? 'chlorophyll_essence' : 'tobacco'],
        }),
      },
    ],
  },
  {
    id: 'event_hallucination_echo',
    title: { zh: '雪原回声 · 裂隙幻象', en: 'Snow Echo · Fractured Hallucination' },
    description: {
      zh: '极低的理智令四周松树仿佛生出无数注视你的眼睛。你看见雪地上摆着一枚心跳不止的琥珀果实，而自己的臂膀也在隐隐作痛。',
      en: 'At low Sanity, the pines sprout watching eyes. An amber fruit pulses on the snow while your own flesh aches.',
    },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'blizzard',
    poolTags: ['fog', 'ruins', 'blizzard', 'darkkin', 'ridge'],
    maxSanity: RESOURCE_CONFIG.lowSanityThreshold,
    unique: false,
    priority: 86,
    condition: (state) => state.sanity < RESOURCE_CONFIG.lowSanityThreshold,
    choices: [
      {
        id: 'pluck_eternal_fruit_vision',
        label: { zh: '伸手夺下幻象中的【永恒大果】', en: 'Seize the pulsing [Eternal Fruit] from the vision' },
        hint: { zh: '消耗 7 体力 · 理智-5 · +永恒大果', en: '-7 Stamina · -5 Sanity · +Eternal Fruit' },
        staminaCost: 7,
        resolve: () => ({
          narrative: {
            zh: '冰冷触感证明它并非虚幻——你死死攥住了温热搏动的[[永恒大果]]。',
            en: 'Your fingers close on cold skin—the [[Eternal Fruit]] is terribly real.',
          },
          addItems: ['eternal_fruit'],
          sanityDelta: -5,
        }),
      },
      {
        id: 'harvest_own_flesh',
        label: { zh: '割取【自己的肉】以充饥', en: 'Carve [Own Flesh] in desperation' },
        hint: { zh: '消耗 4 体力 · -6 生命 · +自己的肉', en: '-4 Stamina · -6 HP · +Own Flesh' },
        staminaCost: 4,
        resolve: () => ({
          narrative: {
            zh: '你在幻觉中麻木地切下一块血肉握在手中。',
            en: 'Numb to the chill, you sever a strip of [[Own Flesh]].',
          },
          hpDelta: -6,
          addItems: ['own_flesh'],
        }),
      },
      {
        id: 'scream_at_snow_recover',
        label: { zh: '咬破舌尖用痛感拉回清醒', en: 'Bite your tongue to snap back to reality' },
        hint: { zh: '消耗 4 体力 · -2 生命 · +14 理智', en: '-4 Stamina · -2 HP · +14 Sanity' },
        staminaCost: 4,
        resolve: () => ({
          narrative: {
            zh: '铁锈血腥味冲散了耳边呢喃，眼前的群树重新变回死寂松林。',
            en: 'The metallic sting shatters the whispers, restoring cold focus.',
          },
          hpDelta: -2,
          sanityDelta: 14,
        }),
      },
    ],
  },
  {
    id: 'event_traveler_rest_fire',
    title: { zh: '背风石窝与未熄余烬', en: 'Windbreak Hollow & Smoldering Coals' },
    description: {
      zh: '一面弧形黑岩挡住了狂风，石窝里还留着前人堆起的一圈余烬，微弱的暖意令人渴望稍作喘息。',
      en: 'A curved basalt ledge shelters still-warm embers from the gale.',
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['edge', 'forest', 'shelter', 'fog', 'ridge'],
    unique: false,
    priority: 55,
    providesStaminaRecovery: true,
    choices: [
      {
        id: 'sleep_by_embers',
        label: { zh: '在余烬旁沉沉睡上一觉', en: 'Sleep beside the warm embers' },
        hint: { zh: '恢复 35 体力 · +3 生命 · +6 理智 · -6 饱食（低理智无法睡眠）', en: '+35 Stamina, +3 HP, +6 Sanity, -6 Satiety (Blocked at Low Sanity)' },
        staminaCost: 0,
        isSleepAction: true,
        condition: { minSanity: RESOURCE_CONFIG.lowSanityThreshold },
        resolve: () => ({
          narrative: {
            zh: '难得的暖意伴你入眠，醒来时双腿的酸痛消散了大半。',
            en: 'Brief sleep beside the embers restores your strength.',
          },
          hpDelta: 3,
          staminaDelta: 35,
          sanityDelta: 6,
          satietyDelta: -6,
        }),
      },
      {
        id: 'warm_hands_no_sleep',
        label: { zh: '只烤火取暖不入睡，检查火灰', en: 'Warm your hands and inspect the coals' },
        hint: { zh: '消耗 4 体力 · +10 体力 · +2 金币', en: '-4 Stamina · +10 Stamina · +2 Gold' },
        staminaCost: 4,
        resolve: () => ({
          narrative: {
            zh: '火舌舔舐指尖驱散寒意，你在炭边拾得两枚被熏黑的铜币。',
            en: 'The warmth loosens stiff joints while you pocket soot-stained coins.',
          },
          staminaDelta: 10,
          goldDelta: 2,
        }),
      },
    ],
  },
];

export const LEGACY_GAME_EVENTS: GameEvent[] = RAW_LEGACY_GAME_EVENTS.map((ev) => ({
  ...ev,
  arc: ev.arc ?? 'core',
  weightModel: ev.weightModel ?? 'legacy',
}));

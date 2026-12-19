import {
  ALL_BERRY_ITEM_IDS,
  REPUTATION_DELTA_TIERS,
  RESOURCE_CONFIG,
  WILDS_CALL_TIERS,
  getWildsCallTier,
} from '../../config.ts';
import type { GameEvent, GameState, WorldHistory } from '../../types.ts';
import { normalizeUnitRoll, pickFromPool } from '../resolver.ts';
import { getUnredeemedPawnedMemoryGen, isCaravanWanted, isRavenGrudgeActive } from '../worldRelations.ts';

export const E06_MONKEY_FOOD_POOL = [
  'unknown_tuber',
  'red_berry',
  'yellow_berry',
  'blue_berry',
  'raw_meat',
] as const;

export function rollE06MonkeyRewardCount(roll: number): 0 | 1 | 2 {
  if (roll < 0.7) return 1;
  if (roll < 0.9) return 2;
  return 0;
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

/**
 * 商路与渡鸦暗线（Batch 2：E05 / E06 / E11 / E13）
 * 严格遵循：
 * - E05 每轮至多一次交易/互动机会，记仇与记忆典当跨周目独立持久化；梦魇物质不进普通低价池；
 * - E06 三档荒野呼唤铁笼分支条件明确，买笼/放生/袭击互斥，统一写入商路信誉与通缉；
 * - E11 删除野外即时炼金术，树心不得作普通盲盒奖励，共用 E06 商路状态；
 * - E13 保留预报/讣告/提前结账结构，乌鸦记仇与开局返利均做跨周目幂等校验。
 */
export const ARC_RAVEN_TRADE_EVENTS: GameEvent[] = [
  // E05 渡鸦的失物当铺
  {
    id: 'event_b2_raven_lost_pawnshop',
    code: 'E05',
    arc: 'raven_trade',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '渡鸦的失物当铺', en: "Raven's Lost Pawnshop" },
    description: {
      zh: '一只体型大得反常的渡鸦蹲在倾倒的石柱上，脚边堆着断刃、碎骨、发黑的硬币与撕碎的羊皮纸角。它歪着头敲了敲一块泛光的碎片：「活人总丢东西，死人更爱丢东西。拿点什么来换？」',
      en: 'An unnaturally large raven perches atop a toppled pillar beside broken blades, blackened coins, and torn parchment. It taps a gleaming shard: "The living drop things; the dead drop more. What will you trade?"',
    },
    renderDescription: (_state, world) => {
      if (isRavenGrudgeActive(world)) {
        return {
          zh: '石柱上的大渡鸦一看见你便猛地张开漆黑双翼，羽毛倒竖、发出刺耳嘶鸣！前代抢夺失物堆留下的【乌鸦的记仇】仍在作祟——它冷冷盯着你，拒绝任何和平交易，除非你献上足以令它息怒的恶魔血祭之花。',
          en: 'The giant raven flares its black wings and shrieks at your approach! [Raven Grudge] from a past theft remains active—it refuses all peaceful trade unless appeased with a Demon Blossom.',
        };
      }
      return {
        zh: '一只体型大得反常的渡鸦蹲在倾倒的石柱上，脚边堆着断刃、碎骨、发黑的硬币与撕碎的羊皮纸角。它歪着头敲了敲一块泛光的碎片：「活人总丢东西，死人更爱丢东西。拿点什么来换？」',
        en: 'An unnaturally large raven perches atop a toppled pillar beside broken blades, blackened coins, and torn parchment. It taps a gleaming shard: "The living drop things; the dead drop more. What will you trade?"',
      };
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins', 'forest'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['bone_cairn', 'old_altar'],
    },
    choices: [
      {
        id: 'e05_buy_rare_goods',
        label: { zh: '支付 24 金币换取渡鸦羽翼下的稀有失物', en: 'Pay 24 Gold for a Rare Pawnshop Relic' },
        hint: {
          zh: '花费 24 金币；随机换得暗影碎片 / 霜核 / 强化石 / 生命精华之一（不含梦魇物质）',
          en: 'Costs 24 Gold; receive Shadow Shard, Frost Core, Enhance Stone, or Life Essence (no Nightmare Matter)',
        },
        goldCost: 24,
        condition: { forbidRavenGrudge: true },
        resolve: (_state: GameState, _world?: WorldHistory, rng: () => number = Math.random) => {
          const pool = ['shadow_shard', 'frost_core', 'enhance_stone', 'life_essence'] as const;
          return {
            narrative: {
              zh: '渡鸦啄起 24 枚硬通货仔细验过成色，振翅抖落一件不知从哪位前代旅人手中收来的罕见材料。',
              en: 'The raven inspects all 24 Gold coins, then shakes a rare salvaged material out from beneath its black wing.',
            },
            addItems: [pickFromPool(pool, rng)],
          };
        },
      },
      {
        id: 'e05_pawn_memory',
        label: { zh: '向渡鸦典当一段记忆，换取「灵魂碎片」', en: 'Pawn a Memory to the Raven for a Soul Fragment' },
        hint: {
          zh: '理智 -12、荒野呼唤 +4；获得灵魂碎片×1，并在跨周目账本中记下可赎回的典当记忆',
          en: 'Sanity -12, Wilds Call +4; gain Soul Fragment×1 and record a redeemable Pawned Memory across runs',
        },
        declaredMemoryFlags: ['b2_e05_memory_pawned'],
        condition: { forbidRavenGrudge: true },
        effect: {
          narrative: {
            zh: '渡鸦轻啄你的额角，抽走一缕关于故乡炉火的残缺记忆，吐出一枚冰冷微光的「灵魂碎片」落在你掌心。',
            en: 'The raven taps your brow, plucking away a fragment of hearthfire memory and dropping a cold Soul Fragment into your palm.',
          },
          sanityDelta: -12,
          wildsCallDelta: 4,
          addItems: ['soul_fragment'],
          ravenAction: 'pawn_memory',
          addMemory: {
            flag: 'b2_e05_memory_pawned',
            label: { zh: '向渡鸦典当记忆换取灵魂碎片', en: 'Pawned a Memory to the Raven for a Soul Fragment' },
          },
        },
      },
      {
        id: 'e05_redeem_memory',
        label: {
          zh: '支付 32 金币赎回前任典当的记忆',
          en: 'Pay 32 Gold to Reclaim the Pawned Memory',
        },
        hint: {
          zh: '花费 32 金币；取回前代典当给渡鸦的残缺记忆（每份记忆仅限一次）',
          en: 'Costs 32 Gold; restores the pawned memory left with the raven (once per memory)',
        },
        goldCost: 32,
        declaredMemoryFlags: ['b2_e05_memory_redeemed'],
        condition: {
          requireUnredeemedPawnedMemory: true,
          forbidRavenGrudge: true,
          hiddenIfUnmet: true,
        },
        resolve: (state: GameState, world?: WorldHistory) => {
          const targetGen = getUnredeemedPawnedMemoryGen(world, state.generation);
          const pastRun =
            targetGen !== null ? world?.pastRuns.find((run) => run.generation === targetGen) : undefined;
          const genLabelZh = targetGen !== null ? `第 ${targetGen} 代` : '前代';
          const genLabelEn = targetGen !== null ? `Generation ${targetGen}` : 'previous generation';
          const originZh = pastRun ? `「${pastRun.originName.zh}」` : '';
          const originEn = pastRun ? ` (${pastRun.originName.en})` : '';
          return {
            narrative: {
              zh: `渡鸦清点完 32 枚硬通货后用喙扯下一段暗色布条。${genLabelZh}${originZh}被典当在风雪里的残缺记忆重新涌入你的脑海，渡鸦账本上的未赎回印记随之划销。`,
              en: `After counting 32 Gold, the raven drops a dark ribbon of cloth. The pawned memory of ${genLabelEn}${originEn} returns intact, clearing the pawnshop ledger.`,
            },
            ravenAction: 'redeem_memory',
            addMemory: {
              flag: 'b2_e05_memory_redeemed',
              label: {
                zh: `赎回了${genLabelZh}${originZh}的典当记忆`,
                en: `Redeemed Pawned Memory of ${genLabelEn}${originEn}`,
              },
            },
          };
        },
      },
      {
        id: 'e05_probe_with_charm',
        label: { zh: '【掌握魅力】施法诱使渡鸦吐露深处秘闻', en: '[Charm] Coax Deep Secrets from the Raven' },
        hint: { zh: '消耗 10 法力；揭示当前势力倾向并顺手讨得 1 枚暗影碎片', en: '-10 Mana; reveals watching factions and coaxes 1 Shadow Shard from the pile' },
        manaCost: 10,
        declaredMemoryFlags: ['b2_e05_raven_intel'],
        condition: { requiredSpellsAny: ['charm'], forbidRavenGrudge: true, hiddenIfUnmet: true },
        resolve: (state: GameState) => {
          const tier = getWildsCallTier(state.wildsCall);
          return {
            narrative: {
              zh: `魅力微光漾开，大渡鸦竟难得地收起尖酸腔调，不仅在「${WILDS_CALL_TIERS[tier].labelZh}」呼唤下为你点明荒野核心的脉动，还顺爪推来一枚暗影碎片作见面礼。`,
              en: `Under Charm's glow, the giant raven drops its mockery, shares secrets of the ${WILDS_CALL_TIERS[tier].labelEn} wilds, and nudges a Shadow Shard toward you.`,
            },
            addItems: ['shadow_shard'],
            addMemory: {
              flag: 'b2_e05_raven_intel',
              label: { zh: '以魅力套出渡鸦深层情报', en: 'Charmed Deep Secrets from the Raven' },
            },
          };
        },
      },
      {
        id: 'e05_probe_high_wilds_call',
        label: {
          zh: '抛上 1 份浆果，套问荒野深处的视线',
          en: 'Offer 1 Berry to Probe the Watching Eyes',
        },
        hint: {
          zh: '需在荒野深处气息渐浓且渡鸦未记仇时使用，消耗任意浆果 1 份；揭示当前注视你的势力倾向',
          en: 'Costs 1 berry while the wilds press close and the raven holds no grudge; reveals watching factions',
        },
        declaredMemoryFlags: ['b2_e05_raven_intel'],
        condition: {
          minWildsCall: WILDS_CALL_TIERS.warped.min,
          forbidRavenGrudge: true,
          requiredItemGroup: {
            itemIds: ALL_BERRY_ITEM_IDS,
            totalQuantity: 1,
            label: { zh: '任意浆果', en: 'any berry' },
          },
        },
        resolve: (state: GameState) => {
          const darkRep = state.factionReputations.darkkin_court ?? 0;
          const spiritRep = state.factionReputations.wild_spirits ?? 0;
          const wanderRep = state.factionReputations.wanderers ?? 0;
          const tier = getWildsCallTier(state.wildsCall);
          const leaningZh =
            darkRep < spiritRep && darkRep <= 0
              ? '【骷髅王与骸骨旧部】正注视你身上的冷铁血气，而【暗无天日】仍在试探你的理智底线'
              : wanderRep >= spiritRep
                ? '人类流民与林野灵脉尚肯回应你的名字，但核心处的凝视正在合拢'
                : '【暗无天日】与林野古老低语正顺着你的足迹聚集';
          const leaningEn =
            darkRep < spiritRep && darkRep <= 0
              ? 'The Skeleton King’s remnants watch your cold trail while Darkness tests your Sanity.'
              : wanderRep >= spiritRep
                ? 'Wanderers and wild spirits still answer your name, though deeper eyes are closing in.'
                : 'Darkness and ancient forest whispers are gathering along your tracks.';
          return {
            narrative: {
              zh: `渡鸦衔走浆果歪头打量着你，在当前「${WILDS_CALL_TIERS[tier].labelZh}」呼唤下嘎嘎笑道：「别猜了，${leaningZh}。今天这笔情报就算结清。」`,
              en: `The raven snaps up the berry and croaks beneath this ${WILDS_CALL_TIERS[tier].labelEn} tier: "${leaningEn} Our deal for this run is settled."`,
            },
            removeItemGroup: {
              itemIds: ALL_BERRY_ITEM_IDS,
              totalQuantity: 1,
            },
            addMemory: {
              flag: 'b2_e05_raven_intel',
              label: { zh: '渡鸦点破深层视线归属', en: "Heard Raven's Warning on Watching Powers" },
            },
          };
        },
      },
      {
        id: 'e05_appease_grudge_demon_flower',
        label: {
          zh: '献上 1 株「恶魔花」平息渡鸦的怨恨',
          en: 'Offer 1 Demon Blossom to Appease the Raven',
        },
        hint: {
          zh: '消耗 1 株恶魔花；平息渡鸦长久记下的仇怨，恢复往来',
          en: 'Consumes 1 Demon Blossom; settles the raven’s grudge and restores peaceful trade',
        },
        declaredMemoryFlags: ['b2_e05_raven_appeased'],
        condition: {
          requireRavenGrudge: true,
          requiredItemsAny: ['demon_flower'],
          hiddenIfUnmet: true,
        },
        effect: {
          narrative: {
            zh: '渡鸦用喙扯碎那株染血的恶魔花瓣，喉咙里滚出一声沉闷的嘶鸣，终于收拢黑翼退回石柱顶端——积攒在乌鸦账本上的仇怨就此一笔勾销。',
            en: 'The raven shreds the crimson petals in its beak, lets out a low croak, and folds its wings. Its grudge across the wilds is finally settled.',
          },
          removeItemsExact: [{ itemId: 'demon_flower', quantity: 1 }],
          ravenAction: 'appease_grudge',
          addMemory: {
            flag: 'b2_e05_raven_appeased',
            label: { zh: '以恶魔花平息渡鸦之怨', en: 'Appeased Raven Grudge with Demon Blossom' },
          },
        },
      },
      {
        id: 'e05_rob_pile',
        label: { zh: '趁其不备强抢渡鸦的失物堆', en: 'Ambush the Raven and Raid the Pile' },
        hint: { zh: '消耗 6 体力；立刻触发跨周目【渡鸦怨恨】并与【渡鸦】开战，胜后获 18 金币、暗影碎片与灵魂碎片', en: 'Costs 6 Stamina; immediately triggers [Raven Grudge] and fights Raven Boss for 18 Gold, Shadow Shard & Soul Fragment' },
        staminaCost: 6,
        declaredMemoryFlags: ['b2_e05_raven_robbed'],
        effect: {
          narrative: {
            zh: '你猛地扑向石柱旁的失物堆！大渡鸦厉鸣震林、漆黑双翼骤然暴涨——它记住你的脸了，先活下来再谈战利品！',
            en: 'You lunge for the hoard! The giant raven shrieks and flares into a towering darkkin foe—its grudge is sealed!',
          },
          ravenAction: 'trigger_grudge',
          startCombatEnemyId: 'boss_raven',
          combatVictoryRewards: {
            goldDelta: 18,
            addItems: ['shadow_shard', 'soul_fragment'],
            ravenAction: 'trigger_grudge',
            addMemory: {
              flag: 'b2_e05_raven_robbed',
              label: { zh: '强袭渡鸦并洗劫失物堆', en: "Raided the Raven's Lost Pawnshop" },
            },
          },
        },
      },
      {
        id: 'e05_leave',
        label: { zh: '记住石柱上的眼神，暂且告辞', en: 'Leave the stone pillar peacefully' },
        effect: {
          narrative: {
            zh: '你没有进一步打扰这只守着失物的渡鸦，顺着石阶退入雾中。',
            en: 'You back away from the watchful raven and descend into the fog.',
          },
        },
      },
    ],
  },

  // E06 背负铁笼的流浪商队
  {
    id: 'event_b2_caged_caravan',
    code: 'E06',
    arc: 'raven_trade',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '背负铁笼的流浪商队', en: 'Caged Wandering Caravan' },
    description: {
      zh: '疲惫的商人与两头瘦骨嶙峋的驮兽停在残垣下，车尾一只生锈的铁笼正剧烈摇晃，里面的东西不断抓挠铁栏。',
      en: 'A weary merchant and two gaunt pack beasts rest beside ruined walls while a rusted iron cage rattles violently at the rear of the cart.',
    },
    renderDescription: (state, world) => {
      const tier = getWildsCallTier(state.wildsCall);
      const cageCreatureZh =
        tier === 'calm' || tier === 'alert'
          ? '笼中关着一只焦躁呲牙的野【猴子】'
          : tier === 'danger'
            ? '笼中蜷缩着一头披着灰甲、不停敲击铁条的巨型【西瓜虫】'
            : '笼中渗出黑雾，一双暗红眼睛正死死瞪着笼外——那是被锁住的【暗裔小鬼】';
      const cageCreatureEn =
        tier === 'calm' || tier === 'alert'
          ? 'Inside the iron bars, a frantic Monkey chatters and bares its teeth.'
          : tier === 'danger'
            ? 'Curled inside the cage is an armored Giant Pillbug tapping against the iron.'
            : 'Black mist leaks from the cage where a bound Darkkin Imp glares out.';
      const wantedNoticeZh = isCaravanWanted(world)
        ? ' 商队护卫显然认出了【商队通缉】的通告，货价早已悄然翻倍。'
        : '';
      const wantedNoticeEn = isCaravanWanted(world)
        ? ' Recognizing the [Caravan Wanted] mark, the guards stare coldly and double all prices.'
        : '';
      return {
        zh: `疲惫的商人与两头瘦骨嶙峋的驮兽停在残垣下，车尾铁笼剧烈摇晃。在当前「${WILDS_CALL_TIERS[tier].labelZh}」呼唤下，${cageCreatureZh}。${wantedNoticeZh}`,
        en: `A weary merchant halts with a rattling iron cage. Under ${WILDS_CALL_TIERS[tier].labelEn} Wilds Call: ${cageCreatureEn}${wantedNoticeEn}`,
      };
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'marrow',
    poolTags: ['shelter', 'ruins', 'main'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['hunter_cabin', 'old_altar', 'whisper_rift'],
      minWildsCall: WILDS_CALL_TIERS.alert.min,
    },
    choices: [
      {
        id: 'e06_normal_supply_trade',
        label: {
          zh: '无视铁笼，与商队进行常规物资交易',
          en: 'Ignore the Cage and Trade Regular Supplies',
        },
        hint: {
          zh: '打开商队交易；未遭通缉时雪原流民声誉 +3，被通缉时货价翻倍',
          en: 'Opens caravan trade; +3 Wanderers Rep if clear, double price if Wanted',
        },
        declaredMemoryFlags: ['b2_e06_caravan_traded'],
        resolve: (_state: GameState, world?: WorldHistory) => {
          const wanted = isCaravanWanted(world);
          if (wanted) {
            return {
              narrative: {
                zh: '商人紧握护身木棒，冷冷翻开双倍价目的货箱——看在金币份上，他勉强允许你挑选基础补给，但对【商队通缉】的警惕丝毫未减。',
                en: 'Gripping his cudgel, the merchant opens his crates at double prices—still wary of your [Caravan Wanted] notoriety.',
              },
              openTradeNpcId: 'wanderer_peddler',
              addMemory: {
                flag: 'b2_e06_caravan_traded',
                label: { zh: '在通缉戒备下与商队交易', en: 'Traded with Caged Caravan under Wanted Surcharge' },
              },
            };
          }
          return {
            narrative: {
              zh: '你避开摇晃的铁笼只看货箱，商人紧绷的肩膀松了下来，热情地为你掀开补给布帘——这次守信往来也记入了商路信誉。',
              en: 'Ignoring the rattling cage, you inspect only regular crates. Relieved, the merchant opens his stock and notes your trustworthiness.',
            },
            factionReputationDelta: { faction: 'wanderers', delta: REPUTATION_DELTA_TIERS.small },
            caravanAction: 'increment_trust',
            openTradeNpcId: 'wanderer_peddler',
            addMemory: {
              flag: 'b2_e06_caravan_traded',
              label: { zh: '与流浪商队维持友好补给往来', en: 'Traded Peacefully with Caged Caravan' },
            },
          };
        },
      },
      {
        id: 'e06_buy_cage_monkey',
        label: { zh: '花 8 金币买下铁笼放出猴子', en: 'Buy the Cage (8 Gold) and Free the Monkey' },
        hint: {
          zh: '花费 8 金币；林野古灵声誉 +3（流民声誉不变），放生猴子后有概率获得 1~2 份林间吃食回礼',
          en: 'Costs 8 Gold; Wild Spirits Rep +3 (Wanderers unchanged), chance for 1-2 basic food items',
        },
        goldCost: 8,
        declaredMemoryFlags: ['b2_e06_monkey_freed'],
        condition: {
          maxWildsCall: WILDS_CALL_TIERS.alert.max,
          hiddenIfUnmet: true,
        },
        resolve: (_state: GameState, _world?: WorldHistory, rng: () => number = Math.random) => {
          const rewardCount = rollE06MonkeyRewardCount(normalizeUnitRoll(rng));
          const items = Array.from({ length: rewardCount }, () =>
            pickFromPool(E06_MONKEY_FOOD_POOL, rng)
          );
          const narrative =
            rewardCount === 2
              ? {
                  zh: '你付清 8 金币打开生锈的铁笼门锁。野猴一跃窜上松枝，回头顺手将两份藏在树洞里的林间吃食丢进你的怀中。',
                  en: 'You pay 8 Gold and unlatch the rusted cage. The freed monkey leaps into the pines and tosses two stashed rations back into your arms.',
                }
              : rewardCount === 1
                ? {
                    zh: '你付清 8 金币撬开铁笼，野猴窜出铁栏前抢过你包袱边的一把干草又丢下一份林间吃食，随即消失在雪林深处。',
                    en: 'You pay 8 Gold to open the cage. Before vanishing into the pines, the monkey drops one piece of wild food at your feet.',
                  }
                : {
                    zh: '你付清 8 金币拉开笼门，焦躁的野猴一声不吭地蹿进林海深处，只留下一阵簌簌落雪。',
                    en: 'You pay 8 Gold and unlatch the cage. The frantic monkey bolts straight into the snow-laden pines, leaving nothing behind.',
                  };
          return {
            narrative,
            factionReputationDelta: { faction: 'wild_spirits', delta: REPUTATION_DELTA_TIERS.small },
            ...(items.length > 0 ? { addItems: items } : {}),
            addMemory: {
              flag: 'b2_e06_monkey_freed',
              label: { zh: '买笼放生了林间野猴', en: 'Bought and Freed the Caged Monkey' },
            },
          };
        },
      },
      {
        id: 'e06_buy_cage_pillbug',
        label: { zh: '【危险档】花 14 金币买下铁笼放出西瓜虫', en: '[Danger Tier] Buy Cage (14 Gold) & Free Pillbug' },
        hint: { zh: '花费 14 金币；林野古灵声誉 +3，获得野猪皮×1 与松脂×1', en: 'Costs 14 Gold; Wild Spirits Rep +3, gain Boar Hide & Pine Resin' },
        goldCost: 14,
        declaredMemoryFlags: ['b2_e06_pillbug_freed'],
        condition: {
          minWildsCall: WILDS_CALL_TIERS.danger.min,
          maxWildsCall: WILDS_CALL_TIERS.danger.max,
          hiddenIfUnmet: true,
        },
        effect: {
          narrative: {
            zh: '你付清 14 金币打开铁笼。巨型西瓜虫舒展灰甲滚入林雾，笼底还残留着商队垫笼的野猪皮与块状松脂。',
            en: 'You pay 14 Gold and unlatch the iron cage. The Giant Pillbug rolls back into the forest, leaving Boar Hide and Pine Resin behind.',
          },
          factionReputationDelta: { faction: 'wild_spirits', delta: REPUTATION_DELTA_TIERS.small },
          addItems: ['boar_hide', 'pine_resin'],
          addMemory: {
            flag: 'b2_e06_pillbug_freed',
            label: { zh: '买笼放生了巨型西瓜虫', en: 'Bought and Freed the Caged Pillbug' },
          },
        },
      },
      {
        id: 'e06_buy_cage_imp',
        label: { zh: '【异化以上】花 18 金币买下铁笼放出暗裔小鬼', en: '[Warped+] Buy Cage (18 Gold) & Free Darkkin Imp' },
        hint: { zh: '花费 18 金币；暗无天日声誉 +3、呼唤 +4，获得暗影碎片×1', en: 'Costs 18 Gold; Darkkin Court Rep +3, Wilds Call +4, gain Shadow Shard×1' },
        goldCost: 18,
        declaredMemoryFlags: ['b2_e06_imp_freed'],
        condition: {
          minWildsCall: WILDS_CALL_TIERS.warped.min,
          hiddenIfUnmet: true,
        },
        effect: {
          narrative: {
            zh: '锁扣弹开的一瞬黑雾翻涌，暗裔小鬼发出尖利怪笑钻入雪幕，反手将一枚冰冷的暗影碎片塞进你手中。',
            en: 'Black mist erupts as the lock springs open. The Darkkin Imp cackles into the snow, pressing a cold Shadow Shard into your palm.',
          },
          factionReputationDelta: { faction: 'darkkin_court', delta: REPUTATION_DELTA_TIERS.small },
          wildsCallDelta: 4,
          addItems: ['shadow_shard'],
          addMemory: {
            flag: 'b2_e06_imp_freed',
            label: { zh: '买笼释放了暗裔小鬼', en: 'Freed the Caged Darkkin Imp' },
          },
        },
      },
      {
        id: 'e06_raid_caravan',
        label: { zh: '趁夜突袭流浪商队劫掠物资', en: 'Ambush the Caravan by Night' },
        hint: { zh: '消耗 8 体力；立刻触发跨周目【商队通缉】并与护卫【血犬】交战，胜后掠夺 22 金币、生肉、磨刀石与野猪皮', en: 'Costs 8 Stamina; immediately triggers [Caravan Wanted] and fights Bloodhound for 22 Gold, Raw Meat, Whetstone & Boar Hide' },
        staminaCost: 8,
        declaredMemoryFlags: ['b2_e06_caravan_raided'],
        effect: {
          narrative: {
            zh: '你趁夜色扑向货车，商队护卫当即拉响警哨并放出了呲牙狂吠的【血犬】！商路通缉令已注定贴满雪原！',
            en: 'You strike under cover of night! The caravan guards blow their whistle and unleash a Bloodhound—[Caravan Wanted] is sealed!',
          },
          caravanAction: 'trigger_wanted',
          startCombatEnemyId: 'bloodhound',
          combatVictoryRewards: {
            goldDelta: 22,
            addItems: ['raw_meat', 'whetstone', 'boar_hide'],
            factionReputationDelta: { faction: 'wanderers', delta: -REPUTATION_DELTA_TIERS.large },
            addMemory: {
              flag: 'b2_e06_caravan_raided',
              label: { zh: '夜袭流浪商队并掠夺物资', en: 'Ambushed and Looted the Caged Caravan' },
            },
          },
        },
      },
      {
        id: 'e06_leave',
        label: { zh: '与商队擦肩而过，不作停留', en: 'Pass the caravan without stopping' },
        effect: {
          narrative: {
            zh: '驮兽打了个响鼻，你压低帽檐从铁笼的寒意旁走过。',
            en: 'You nod briefly and leave the creaking caravan behind in the snow.',
          },
        },
      },
    ],
  },

  // E11 雾中独行商人的封蜡箱
  {
    id: 'event_b2_sealed_wax_crate',
    code: 'E11',
    arc: 'raven_trade',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '雾中独行商人的封蜡箱', en: "Fog Peddler's Wax-Sealed Crate" },
    description: {
      zh: '浓雾里传来车轮卡死的咯吱声。一名孤身赶路的商人正满头大汗地撬着陷入盘根的独轮车，一只涂满厚重松脂封蜡的扁木箱滑落在泥水里，箱缝隐隐渗出温热白雾。',
      en: 'Cart wheels groan in thick mist. A lone peddler strains to pry his barrow from tangled roots while a resin-sealed flat wooden crate leaks warm white vapor in the mud.',
    },
    renderDescription: (_state, world) => {
      if (isCaravanWanted(world)) {
        return {
          zh: '浓雾里独轮车卡在盘根之间，滑落的封蜡箱仍在渗出白雾。但那名商人一抬头认出你身上的【商队通缉】标记，瞬间抓紧车把、眼神充满戒备。',
          en: 'A lone peddler’s barrow is wedged in the roots beside a steaming wax-sealed crate—but the moment he spots your [Caravan Wanted] mark, he tenses and reaches for a smoke bomb.',
        };
      }
      return {
        zh: '浓雾里传来车轮卡死的咯吱声。一名孤身赶路的商人正满头大汗地撬着陷入盘根的独轮车，一只涂满厚重松脂封蜡的扁木箱滑落在泥水里，箱缝隐隐渗出温热白雾。',
        en: 'Cart wheels groan in thick mist. A lone peddler strains to pry his barrow from tangled roots while a resin-sealed flat wooden crate leaks warm white vapor in the mud.',
      };
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['fog', 'shelter'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['mist_hollow', 'hunter_cabin'],
    },
    choices: [
      {
        id: 'e11_help_cart_wanted',
        label: {
          zh: '【商队通缉】搭把手帮忙抬出独轮车',
          en: '[Caravan Wanted] Help Lift the Barrow from the Mud',
        },
        hint: {
          zh: '消耗 15 体力；处于商队通缉时商人会在你弯腰时塞烟雾弹逃跑（浪费体力且无收获）',
          en: 'Costs 15 Stamina; under Caravan Wanted, the merchant throws a smoke bomb and flees with no reward',
        },
        staminaCost: 15,
        declaredMemoryFlags: ['b2_e11_merchant_fled'],
        condition: {
          requireCaravanWanted: true,
          hiddenIfUnmet: true,
        },
        effect: {
          narrative: {
            zh: '你刚弯腰抓住车辕，商人却趁机朝你脚边砸下一颗刺鼻烟雾弹！等浓烟散尽，泥坑里只剩两道匆忙逃窜的车辙，白白耗费了气力。',
            en: 'As soon as you bend to lift the shafts, the terrified merchant hurls a choking smoke bomb and bolts into the fog, leaving nothing behind.',
          },
          addMemory: {
            flag: 'b2_e11_merchant_fled',
            label: { zh: '独行商人见通缉逃离现场', en: 'Peddler Fled over Caravan Wanted' },
          },
        },
      },
      {
        id: 'e11_help_cart_friendly',
        label: { zh: '搭把手将独轮车抬出树根泥潭', en: 'Help Lift the Barrow from the Mud' },
        hint: {
          zh: '消耗 15 体力；获得 8 金币与生肉×1，雪原流民声誉 +6，并赢得商队后续的酬谢折让',
          en: 'Costs 15 Stamina; gain 8 Gold & Raw Meat×1, Wanderers Rep +6, and earn a future caravan discount',
        },
        staminaCost: 15,
        declaredMemoryFlags: ['b2_e11_merchant_helped'],
        condition: {
          forbidCaravanWanted: true,
          hiddenIfUnmet: true,
        },
        effect: {
          narrative: {
            zh: '你咬牙发力将陷在盘根里的独轮车连人带货一起抬出泥潭。感激不已的商人塞给你 8 枚硬通货与一块鲜肉，并郑重记下你的姓名，承诺下一代再会时首件货物必有折让。',
            en: 'With a heavy heave you free the barrow from the tangled roots. Grateful, the peddler presses 8 Gold and a cut of Raw Meat into your hands, promising a first-item discount to your next lineage.',
          },
          goldDelta: 8,
          addItems: ['raw_meat'],
          factionReputationDelta: { faction: 'wanderers', delta: REPUTATION_DELTA_TIERS.medium },
          caravanActions: ['increment_trust', 'grant_discount'],
          addMemory: {
            flag: 'b2_e11_merchant_helped',
            label: { zh: '协助雾中独行商人抬出独轮车', en: 'Helped the Fog Peddler Lift His Barrow' },
          },
        },
      },
      {
        id: 'e11_buy_wax_crate',
        label: { zh: '支付 22 金币买下未开封的封蜡箱', en: 'Pay 22 Gold for the Wax-Sealed Crate' },
        hint: {
          zh: '花费 22 金币；撬开后随机获得生命精华 / 暗影碎片 / 强化石 / 松脂之一与木炭×1（不含树心）',
          en: 'Costs 22 Gold; yields Life Essence, Shadow Shard, Enhance Stone, or Pine Resin plus Charcoal×1 (no Tree Heart)',
        },
        goldCost: 22,
        condition: { forbidCaravanWanted: true },
        resolve: (_state: GameState, _world?: WorldHistory, rng: () => number = Math.random) => {
          const pool = ['life_essence', 'shadow_shard', 'enhance_stone', 'pine_resin'] as const;
          return {
            narrative: {
              zh: '你付清 22 枚硬通货抱起温热的封蜡箱。撬开厚重松脂后，干燥木炭衬垫中躺着一件保存完好的稀缺素材。',
              en: 'You pay 22 Gold and pry open the warm wax seal, finding a preserved rare material packed inside dry Charcoal.',
            },
            addItems: [pickFromPool(pool, rng), 'charcoal'],
          };
        },
      },
      {
        id: 'e11_inspect_with_charm',
        label: { zh: '【掌握魅力】谈笑杀价以 18 金币买下精选封蜡箱', en: '[Charm] Haggle Down to 18 Gold for the Best Crate' },
        hint: { zh: '消耗 10 法力与 18 金币；精准购得生命精华×1、松脂×1，且流民声誉 +2', en: '-10 Mana & 18 Gold; reliably acquire Life Essence×1, Pine Resin×1 & Wanderers Rep +2' },
        manaCost: 10,
        goldCost: 18,
        condition: { requiredSpellsAny: ['charm'], forbidCaravanWanted: true, hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '你借魅力法术三言两语便套出了箱底真货，商人笑呵呵地以 18 金币让出那只装有生命精华与松脂的封蜡箱。',
            en: 'Charm wins the peddler over; he gladly parts with his best crate containing Life Essence and Pine Resin for 18 Gold.',
          },
          addItems: ['life_essence', 'pine_resin'],
          factionReputationDelta: { faction: 'wanderers', delta: 2 },
        },
      },
      {
        id: 'e11_leave',
        label: { zh: '不插手泥潭里的推车，继续赶路', en: 'Leave the stranded barrow and move on' },
        effect: {
          narrative: {
            zh: '雾气越来越重，你没有去碰那只冒着热气的封蜡箱，沿着树影悄然走开。',
            en: 'Thick mist swallows the steaming crate as you slip quietly down the path.',
          },
        },
      },
    ],
  },

  // E13 渡鸦的树梢讣告
  {
    id: 'event_b2_raven_treetop_obituary',
    code: 'E13',
    arc: 'raven_trade',
    weightModel: 'rarity',
    rarity: 'common',
    baseWeight: 1,
    title: { zh: '渡鸦的树梢讣告', en: "Raven's Treetop Obituary" },
    description: {
      zh: '那只熟面孔的大渡鸦叼着一卷沾泥的长纸条立在枯枝上，用尖细怪腔念出一串旅人的死法。',
      en: 'That familiar giant raven perches on a dead bough with a mud-stained strip of paper, croaking out a list of travelers’ deaths.',
    },
    renderDescription: (_state, world) => {
      const lastDeath = getLastDeathRun(world);
      const partsZh = [
        '那只熟面孔的大渡鸦叼着一卷沾泥的长纸条立在枯枝上，用尖细怪腔念出一串旅人的死法。',
      ];
      const partsEn = [
        'That familiar giant raven perches on a dead bough with a mud-stained strip of paper, croaking out a list of travelers’ deaths.',
      ];
      if (lastDeath) {
        partsZh.push(
          `名单最后一行赫然写着你第 ${lastDeath.generation} 代前任「${lastDeath.originName.zh}」在「${lastDeath.deepestNodeName.zh}」咽气的模样。`
        );
        partsEn.push(
          `The final line recites the death of Generation ${lastDeath.generation} (${lastDeath.originName.en}) at ${lastDeath.deepestNodeName.en}.`
        );
      }
      if (isRavenGrudgeActive(world)) {
        partsZh.push(
          '但由于【乌鸦的记仇】尚未平息，它厉声嘶叫着合拢纸卷，拒绝一切正常情报交易！'
        );
        partsEn.push(
          'Because [Raven Grudge] is active, it screeches and refuses all peaceful offers!'
        );
      }
      return { zh: partsZh.join(' '), en: partsEn.join(' ') };
    },
    category: 'random',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['ruins'],
    repeatPolicy: { scope: 'once_per_run' },
    priority: 1,
    trigger: {
      allowedNodeIds: ['bone_cairn', 'old_altar'],
    },
    choices: [
      {
        id: 'e13_forecast_yeti_meat',
        label: {
          zh: '抛上 1 份「雪人肉」，换渡鸦念一段明天的预报',
          en: 'Toss 1 Yeti Meat for Tomorrow’s Forecast',
        },
        hint: {
          zh: '消耗 1 份雪人肉；揭示当前区域荒野呼唤档位与高危倾向',
          en: 'Costs 1 Yeti Meat; reveals current Wilds Call tier & threat outlook',
        },
        declaredMemoryFlags: ['b2_e13_raven_forecast'],
        condition: {
          forbidRavenGrudge: true,
          requiredItemsAny: ['yeti_meat'],
        },
        resolve: (state: GameState) => {
          const tier = getWildsCallTier(state.wildsCall);
          return {
            narrative: {
              zh: `渡鸦利落接住雪人肉大嚼起来，随即顺着纸条念出明天的预报：「前方已属【${WILDS_CALL_TIERS[tier].labelZh}】之地（呼唤 ${state.wildsCall}）。林深处饥兽与霜隙正在汇拢，出门前掂量好火源与体力。」`,
              en: `The raven gulps down the Yeti meat and recites tomorrow’s omen: "This region sits in the ${WILDS_CALL_TIERS[tier].labelEn} tier (${state.wildsCall} Wilds Call). Watch your torches and stamina ahead."`,
            },
            removeItemsExact: [{ itemId: 'yeti_meat', quantity: 1 }],
            addMemory: {
              flag: 'b2_e13_raven_forecast',
              label: { zh: '听取渡鸦的明日预报', en: "Heard the Raven's Forecast" },
            },
          };
        },
      },
      {
        id: 'e13_forecast_berries',
        label: {
          zh: '抛上 2 份任意浆果，换渡鸦念一段明天的预报',
          en: 'Toss 2 Berries for Tomorrow’s Forecast',
        },
        hint: {
          zh: '消耗任意浆果 2 份；揭示当前区域荒野呼唤档位与高危倾向',
          en: 'Costs any 2 berries; reveals current Wilds Call tier & threat outlook',
        },
        declaredMemoryFlags: ['b2_e13_raven_forecast'],
        condition: {
          forbidRavenGrudge: true,
          requiredItemGroup: {
            itemIds: ALL_BERRY_ITEM_IDS,
            totalQuantity: 2,
            label: { zh: '任意浆果', en: 'any berries' },
          },
        },
        resolve: (state: GameState) => {
          const tier = getWildsCallTier(state.wildsCall);
          return {
            narrative: {
              zh: `渡鸦啄食完两枚浆果，歪头念道：「听好了，这片地界已至【${WILDS_CALL_TIERS[tier].labelZh}】档位（呼唤 ${state.wildsCall}）。若理智不稳或体力见底，别往无人问津的深处硬闯。」`,
              en: `After swallowing the two berries, the raven croaks: "Mark this ${WILDS_CALL_TIERS[tier].labelEn} omen (${state.wildsCall} Wilds Call): do not press deeper on low Sanity or stamina."`,
            },
            removeItemGroup: {
              itemIds: ALL_BERRY_ITEM_IDS,
              totalQuantity: 2,
            },
            addMemory: {
              flag: 'b2_e13_raven_forecast',
              label: { zh: '听取渡鸦的明日预报', en: "Heard the Raven's Forecast" },
            },
          };
        },
      },
      {
        id: 'e13_grudge_ambush',
        label: { zh: '【乌鸦的记仇】顶着敌意靠近枯枝试探', en: '[Raven Grudge] Approach the Hostile Perch' },
        hint: { zh: '触发【鸟群】偷袭战斗；击败后可获 6 金币与生肉×1', en: 'Triggers a Wild Bird Flock ambush; win for 6 Gold & Raw Meat' },
        condition: { requireRavenGrudge: true, hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '你刚走近枯树，渡鸦一声尖啸唤来整群黑羽【鸟群】俯冲扑向你的面门！',
            en: 'As you near the bough, the resentful raven shrieks and summons a diving Wild Bird Flock!',
          },
          startCombatEnemyId: 'bird_flock',
          combatVictoryRewards: {
            goldDelta: 6,
            addItems: ['raw_meat'],
          },
        },
      },
      {
        id: 'e13_buy_obituary_slip',
        label: { zh: '支付 28 金币买下「逝者之书」讣告名录', en: 'Pay 28 Gold for the Obituary Slip Relic' },
        hint: {
          zh: '花费 28 金币；获得被动护佑遗物【逝者之书】（削弱深层头目反击理智侵蚀并减伤）',
          en: 'Costs 28 Gold; gain passive ward relic [Obituary Slip] (reduces endgame boss Sanity drain & counter damage)',
        },
        goldCost: 28,
        declaredMemoryFlags: ['b2_e13_obituary_bought'],
        condition: { forbidRavenGrudge: true },
        effect: {
          narrative: {
            zh: '渡鸦将沾泥的「逝者之书」名录抛进你怀中：「拿着吧，活人看清死法，才能多撑几个回合。」',
            en: 'The raven drops the mud-stained Obituary Slip into your arms: "Know how the dead fell, and you may last longer."',
          },
          addItems: ['obituary_slip'],
          addMemory: {
            flag: 'b2_e13_obituary_bought',
            label: { zh: '向渡鸦购得逝者之书名录', en: 'Bought the Obituary Slip from the Raven' },
          },
        },
      },
      {
        id: 'e13_sign_early_checkout_shadow',
        label: { zh: '【掌握影子】以影墨把自己的名字提前写进讣告', en: '[Shadow] Sign the Obituary in Shadow Ink' },
        hint: {
          zh: '消耗 10 法力；获暗影碎片×1，并签下跨周目【提前结账】契约（下一代在营地可领渡鸦返利）',
          en: '-10 Mana; gain Shadow Shard×1 and seal [Early Checkout] (next generation claims a Raven rebate at camp)',
        },
        manaCost: 10,
        declaredMemoryFlags: ['b2_e13_early_checkout_signed'],
        condition: { requiredSpellsAny: ['shadow'], forbidRavenGrudge: true, hiddenIfUnmet: true },
        effect: {
          narrative: {
            zh: '你以幽影为墨在讣告空白处签下真名。渡鸦满意地收起纸卷，先付给你一枚暗影碎片作定金，并约定下一代抵达营地时兑现返利。',
            en: 'You sign your name in shadow ink. Pleased, the raven pays a Shadow Shard deposit and promises a camp rebate for your next lineage.',
          },
          addItems: ['shadow_shard'],
          ravenAction: 'sign_early_checkout',
          addMemory: {
            flag: 'b2_e13_early_checkout_signed',
            label: { zh: '与渡鸦签下跨周目提前结账契约', en: 'Signed the Raven Early Checkout Pact' },
          },
        },
      },
      {
        id: 'e13_sign_early_checkout_low_sanity',
        label: { zh: '【低理智】蘸泥把自己的名字写进讣告换定金', en: '[Low Sanity] Sign the Obituary in Mud for a Deposit' },
        hint: {
          zh: '理智 -6；获木炭×2 与暗影碎片×1，并签下跨周目【提前结账】契约（下一代营地领返利）',
          en: 'Sanity -6; gain Charcoal×2 & Shadow Shard×1, and seal [Early Checkout] for your next generation',
        },
        declaredMemoryFlags: ['b2_e13_early_checkout_signed'],
        condition: {
          maxSanity: RESOURCE_CONFIG.lowSanityThreshold,
          forbidRavenGrudge: true,
          hiddenIfUnmet: true,
        },
        effect: {
          narrative: {
            zh: '你在低语催促下蘸着黑泥写下自己的名字。渡鸦嘎嘎大笑，丢下木炭与暗影碎片作定金，承诺下个世代在营地兑现余款。',
            en: 'Guided by whispers, you scrawl your name in mud. The raven cackles, tossing Charcoal and a Shadow Shard while pledging a rebate to your next run.',
          },
          sanityDelta: -6,
          addItems: ['charcoal', 'charcoal', 'shadow_shard'],
          ravenAction: 'sign_early_checkout',
          addMemory: {
            flag: 'b2_e13_early_checkout_signed',
            label: { zh: '在低理智下签下渡鸦提前结账契约', en: 'Signed the Raven Early Checkout Pact in Madness' },
          },
        },
      },
      {
        id: 'e13_leave',
        label: { zh: '不听枯枝上的不祥挽歌，径直离开', en: 'Walk away from the ominous perch' },
        effect: {
          narrative: {
            zh: '风雪吹散了枯枝上的怪腔念诵，你没有在讣告名单旁多留片刻。',
            en: 'Snow muffles the eerie recitation as you leave the dead tree behind.',
          },
        },
      },
    ],
  },
];

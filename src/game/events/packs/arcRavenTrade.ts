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
        label: { zh: '用硬通货换取羽翼下的稀有货 [待接入]', en: 'Trade Coin for Pawnshop Goods [Pending]' },
        hint: {
          zh: '需霜核/巨鹿角/暗影碎片及价格表定稿（梦魇物质禁入普通低价池）',
          en: 'Awaiting unregistered items & pricing (Nightmare Matter excluded from cheap pool)',
        },
        pendingFeatureTag: 'item:unregistered',
      },
      {
        id: 'e05_pawn_memory',
        label: { zh: '典当一段记忆换取灵魂 [待接入]', en: 'Pawn a Memory for Soul [Pending]' },
        pendingFeatureTag: 'item:unregistered',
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
        label: { zh: '【隐藏·掌握魅力】施法套问荒野视线 [未核实]', en: '[Hidden · Charm] Probe the Wilds [Pending]' },
        pendingFeatureTag: 'spell:charm',
        condition: { hiddenIfUnmet: true },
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
        label: { zh: '趁其不备抢夺失物堆 [待接入]', en: 'Ambush and Loot the Pile [Pending]' },
        hint: { zh: '需敌怪渡鸦/鸟群与暗影碎片实装', en: 'Awaiting Raven/Flock enemies & Shadow Shards' },
        pendingFeatureTag: 'enemy:unregistered',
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
        label: { zh: '【隐藏·危险档】买下铁笼放出西瓜虫 [待接入]', en: '[Hidden · Danger Tier] Buy Cage & Free Pillbug [Pending]' },
        pendingFeatureTag: 'item:unregistered',
        condition: {
          minWildsCall: WILDS_CALL_TIERS.danger.min,
          maxWildsCall: WILDS_CALL_TIERS.danger.max,
          hiddenIfUnmet: true,
        },
      },
      {
        id: 'e06_buy_cage_imp',
        label: { zh: '【隐藏·异化以上】买下铁笼放出暗裔小鬼 [待接入]', en: '[Hidden · Warped+] Buy Cage & Free Darkkin Imp [Pending]' },
        pendingFeatureTag: 'item:unregistered',
        condition: {
          minWildsCall: WILDS_CALL_TIERS.warped.min,
          hiddenIfUnmet: true,
        },
      },
      {
        id: 'e06_raid_caravan',
        label: { zh: '趁夜袭击商队 [待接入]', en: 'Ambush the Caravan by Night [Pending]' },
        hint: { zh: '需血犬及笼中逃出生物敌怪实装', en: 'Awaiting Bloodhound & caged enemy units' },
        pendingFeatureTag: 'enemy:unregistered',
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
        label: { zh: '支付硬通货买下未开封的封蜡箱 [待接入]', en: 'Buy the Wax-Sealed Crate [Pending]' },
        hint: {
          zh: '需松脂/生命精华/暗影碎片与统一价格表定稿（树心不入常规盲盒）',
          en: 'Awaiting crate materials & prices (Tree Heart excluded from normal blind box)',
        },
        pendingFeatureTag: 'item:unregistered',
      },
      {
        id: 'e11_inspect_with_charm',
        label: { zh: '【隐藏·掌握魅力】隔着松脂辨识内物并精准杀价 [未核实]', en: '[Hidden · Charm] Inspect Crate [Pending]' },
        hint: { zh: '已移除野外即时炼金术；魅力法术待核实成本与效果', en: 'Field Alchemy removed; Charm spell pending verification' },
        pendingFeatureTag: 'spell:charm',
        condition: { hiddenIfUnmet: true },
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
        label: { zh: '【乌鸦的记仇】尝试靠近树梢递出食物 [待接入]', en: '[Raven Grudge] Approach the Perch [Pending]' },
        hint: { zh: '乌鸦记仇时将招来鸟群偷袭；待鸟群敌怪/伤害平衡定稿', en: 'Flock ambush enemy & damage balance pending' },
        pendingFeatureTag: 'enemy:unregistered',
        condition: {
          requireRavenGrudge: true,
          hiddenIfUnmet: true,
        },
      },
      {
        id: 'e13_buy_obituary_slip',
        label: { zh: '支付硬通货买下前任死因讣告纸条 [待接入]', en: 'Buy the Obituary Slip [Pending]' },
        pendingFeatureTag: 'item:unregistered',
      },
      {
        id: 'e13_sign_early_checkout_shadow',
        label: { zh: '【隐藏·掌握影子】把自己的名字提前写进讣告 [未核实]', en: '[Hidden · Shadow] Sign Obituary [Pending]' },
        pendingFeatureTag: 'spell:shadow',
        condition: { hiddenIfUnmet: true },
      },
      {
        id: 'e13_sign_early_checkout_low_sanity',
        label: { zh: '【隐藏·低理智】蘸泥把自己的名字写进讣告换定金 [待接入]', en: '[Hidden · Low Sanity] Sign Obituary [Pending]' },
        hint: { zh: '定金物品暗影碎片/木炭与跨周目开局返利额度待定稿', en: 'Deposit items & next-gen rebate balance pending' },
        pendingFeatureTag: 'item:unregistered',
        condition: {
          maxSanity: RESOURCE_CONFIG.lowSanityThreshold,
          hiddenIfUnmet: true,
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

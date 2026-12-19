import { getWorldRelations, isCaravanWanted, isRavenGrudgeActive } from './events/worldRelations.ts';
import type { LocalizedText, WorldHistory } from './types.ts';

export interface CrossRunRelationEntry {
  kind: 'caravan_discount' | 'gentle_orchard';
  generation: number;
  status: 'active_now' | 'pending_next_gen' | 'paused_wanted' | 'consumed';
  label: LocalizedText;
}

export interface CrossRunWorldMarkEntry {
  flag: string;
  label: LocalizedText;
}

export interface CrossRunRelationSummary {
  entries: CrossRunRelationEntry[];
  worldMarks: CrossRunWorldMarkEntry[];
  caravanTrustCount: number;
  caravanWanted: boolean;
  ravenGrudge: boolean;
}

const WORLD_FLAG_LABELS: Record<string, LocalizedText> = {
  b2_forest_echo: { zh: '倒悬树脂林 · 林间回声', en: 'Inverted Resin Grove · Forest Echo' },
  b2_mycelium_whisper: { zh: '幽谷菌圈 · 菌丝耳语', en: 'Mycelium Ring · Underground Whisper' },
  v3_xr_stash_note_left: { zh: '旧储物坑 · 前代留字', en: 'Emptied Stash · Predecessor Note' },
  v3_xr_hearth_kept: { zh: '前代石灶 · 余火未绝', en: 'Dying Campfire · Hearth Kept' },
  v3_xr_warning_added: { zh: '悬岩背面 · 新旧刻字警告', en: 'Cliffside · Carved Warning' },
  v3_xr_stranger_repaid: { zh: '荒野旅人 · 旧恩已报', en: 'Rescued Stranger · Debt Repaid' },
  v3_xr_altar_vowed: { zh: '旧日石坛 · 历代立誓', en: 'Old Altar · Vow Kept' },
  v3_xr_altar_shattered: { zh: '旧日石坛 · 坛毁铭碎', en: 'Old Altar · Shattered Stone' },
  v3_xr_bargain_settled: { zh: '商路货单 · 前代契约结清', en: 'Unfinished Bargain · Settled' },
  v3_arc_shadowless_resolved: { zh: '连续剧情【没有影子的人】归影黎明', en: 'Story Arc [Shadowless Traveler] Dawn Finale' },
  v3_arc_secondcamp_beacon: { zh: '连续剧情【第二座营地】寄给下一轮的信', en: 'Story Arc [Second Camp] Letter Across Cycles' },
  v3_arc_bell_harmonized: { zh: '连续剧情【被埋葬的钟声】永冻和鸣', en: 'Story Arc [Buried Bell] Harmonized' },
  v3_arc_bell_destroyed: { zh: '连续剧情【被埋葬的钟声】碎钟沉寂', en: 'Story Arc [Buried Bell] Shattered' },
  v3_arc_bell_drained: { zh: '连续剧情【被埋葬的钟声】汲尽地脉', en: 'Story Arc [Buried Bell] Siphoned Dry' },
  v3_arc_hungergod_sated: { zh: '连续剧情【饥饿的神明】饱足圣约', en: 'Story Arc [Hungry God] Sated Covenant' },
  v3_arc_hungergod_denied: { zh: '连续剧情【饥饿的神明】抗拒枯槁终局', en: 'Story Arc [Hungry God] Denied Hunger' },
  v3_vr_first_cartographer_met: { zh: '极稀有 · 见证初代测绘师虚影', en: 'Very Rare · First Cartographer Ghost' },
  v3_vr_black_ice_library_claimed: { zh: '极稀有 · 启封黑冰沉书室', en: 'Very Rare · Black Ice Library Claimed' },
  boss_giant_elk_first_antler_claimed: { zh: '荒野巨鹿 · 首战巨鹿角已落袋', en: 'Giant Elk · First Antler Claimed' },
};

export function getWorldFlagLabel(flag: string): LocalizedText | undefined {
  return WORLD_FLAG_LABELS[flag];
}

/**
 * 构建跨周目关系与馈赠的只读展示摘要（仅读取真实已记录状态，绝不暴露未解锁隐藏条件）
 */
export function buildCrossRunRelationSummary(
  world: WorldHistory,
  currentGen: number
): CrossRunRelationSummary {
  const rel = getWorldRelations(world);
  const caravanWanted = isCaravanWanted(world);
  const ravenGrudge = isRavenGrudgeActive(world);
  const entries: CrossRunRelationEntry[] = [];

  const consumedDiscounts = new Set(rel.caravan.discountConsumedGens);
  for (const gen of rel.caravan.discountGrantedGens) {
    const isConsumed = consumedDiscounts.has(gen);
    const status: CrossRunRelationEntry['status'] = isConsumed
      ? 'consumed'
      : gen >= currentGen
        ? 'pending_next_gen'
        : caravanWanted
          ? 'paused_wanted'
          : 'active_now';
    const statusTextZh =
      status === 'consumed'
        ? '已消费'
        : status === 'pending_next_gen'
          ? '下一周目生效'
          : status === 'paused_wanted'
            ? '商队通缉期间暂缓'
            : '本周目可用';
    const statusTextEn =
      status === 'consumed'
        ? 'Consumed'
        : status === 'pending_next_gen'
          ? 'Active next generation'
          : status === 'paused_wanted'
            ? 'Paused while Caravan Wanted'
            : 'Active this run';
    entries.push({
      kind: 'caravan_discount',
      generation: gen,
      status,
      label: {
        zh: `商路首件 85 折资格（源自第 ${gen} 代）— ${statusTextZh}`,
        en: `Caravan First-Item 15% Off (Gen ${gen}) — ${statusTextEn}`,
      },
    });
  }

  const consumedOrchards = new Set(rel.orchard.gentleConsumedGens);
  for (const gen of rel.orchard.gentleGrantedGens) {
    const isConsumed = consumedOrchards.has(gen);
    const status: CrossRunRelationEntry['status'] = isConsumed
      ? 'consumed'
      : gen >= currentGen
        ? 'pending_next_gen'
        : 'active_now';
    const statusTextZh =
      status === 'consumed'
        ? '已领取'
        : status === 'pending_next_gen'
          ? '下一周目可领'
          : '本周目可领';
    const statusTextEn =
      status === 'consumed'
        ? 'Claimed'
        : status === 'pending_next_gen'
          ? 'Available next generation'
          : 'Available this run';
    entries.push({
      kind: 'gentle_orchard',
      generation: gen,
      status,
      label: {
        zh: `温和果园无伤补给资格（源自第 ${gen} 代）— ${statusTextZh}`,
        en: `Gentle Orchard Safe Harvest (Gen ${gen}) — ${statusTextEn}`,
      },
    });
  }

  const worldMarks: CrossRunWorldMarkEntry[] = [];
  for (const flag of world.worldFlags ?? []) {
    const label = WORLD_FLAG_LABELS[flag];
    if (label) {
      worldMarks.push({ flag, label });
    }
  }

  return {
    entries,
    worldMarks,
    caravanTrustCount: rel.caravan.trustCount,
    caravanWanted,
    ravenGrudge,
  };
}

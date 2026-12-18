import { getWorldRelations, isCaravanWanted, isRavenGrudgeActive } from './events/worldRelations.ts';
import type { LocalizedText, WorldHistory } from './types.ts';

export interface CrossRunRelationEntry {
  kind: 'caravan_discount' | 'gentle_orchard';
  generation: number;
  status: 'active_now' | 'pending_next_gen' | 'paused_wanted' | 'consumed';
  label: LocalizedText;
}

export interface CrossRunRelationSummary {
  entries: CrossRunRelationEntry[];
  caravanTrustCount: number;
  caravanWanted: boolean;
  ravenGrudge: boolean;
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

  return {
    entries,
    caravanTrustCount: rel.caravan.trustCount,
    caravanWanted,
    ravenGrudge,
  };
}

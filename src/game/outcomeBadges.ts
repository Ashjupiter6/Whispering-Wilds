import { ITEMS_CATALOG } from './data/items.ts';
import { FACTION_LABELS } from './data/npcs.ts';
import type { DeltaBadge, FactionId, GameState, ItemId } from './types.ts';

function aggregateInventory(state: GameState): Map<ItemId, number> {
  const counts = new Map<ItemId, number>();
  for (const entry of state.inventory) {
    if (entry.quantity > 0) {
      counts.set(entry.itemId, (counts.get(entry.itemId) ?? 0) + entry.quantity);
    }
  }
  return counts;
}

function signedBadge(
  kind: DeltaBadge['kind'],
  delta: number,
  zhUnit: string,
  enUnit: string,
  toneWhenPos: DeltaBadge['tone'],
  toneWhenNeg: DeltaBadge['tone']
): DeltaBadge {
  const sign = delta > 0 ? `+${delta}` : `${delta}`;
  return {
    kind,
    label: { zh: `${sign} ${zhUnit}`, en: `${sign} ${enUnit}` },
    tone: delta > 0 ? toneWhenPos : toneWhenNeg,
  };
}

/**
 * 统一前后状态 Delta 徽章生成器（基于真实状态差值计算，同一资源不重复生成）
 */
export function buildOutcomeDeltaBadges(
  before: GameState,
  after: GameState,
  extraBadges: readonly DeltaBadge[] = []
): DeltaBadge[] {
  const badges: DeltaBadge[] = [];

  const hpDelta = after.hp - before.hp;
  if (hpDelta !== 0) {
    badges.push(signedBadge('hp', hpDelta, '生命', 'HP', 'positive', 'negative'));
  }

  const staminaDelta = after.stamina - before.stamina;
  if (staminaDelta !== 0) {
    badges.push(signedBadge('stamina', staminaDelta, '体力', 'Stam', 'positive', 'neutral'));
  }

  const satietyDelta = after.satiety - before.satiety;
  if (satietyDelta !== 0) {
    badges.push(signedBadge('satiety', satietyDelta, '饱食', 'Sat', 'positive', 'neutral'));
  }

  const sanityDelta = after.sanity - before.sanity;
  if (sanityDelta !== 0) {
    badges.push(signedBadge('sanity', sanityDelta, '理智', 'San', 'positive', 'negative'));
  }

  const manaDelta = after.mana - before.mana;
  if (manaDelta !== 0) {
    badges.push(signedBadge('mana', manaDelta, '法力', 'Mana', 'positive', 'neutral'));
  }

  const goldDelta = after.gold - before.gold;
  if (goldDelta !== 0) {
    badges.push(signedBadge('gold', goldDelta, '金币', 'Gold', 'amber', 'neutral'));
  }

  for (const faction of Object.keys(FACTION_LABELS) as FactionId[]) {
    const repBefore = before.factionReputations?.[faction] ?? 0;
    const repAfter = after.factionReputations?.[faction] ?? 0;
    const repDelta = repAfter - repBefore;
    if (repDelta !== 0) {
      const sign = repDelta > 0 ? `+${repDelta}` : `${repDelta}`;
      badges.push({
        kind: 'reputation',
        label: {
          zh: `${FACTION_LABELS[faction].zh} ${sign}`,
          en: `${FACTION_LABELS[faction].en} ${sign}`,
        },
        tone: repDelta > 0 ? 'positive' : 'negative',
      });
    }
  }

  const wildsDelta = after.wildsCall - before.wildsCall;
  if (wildsDelta !== 0) {
    const sign = wildsDelta > 0 ? `+${wildsDelta}` : `${wildsDelta}`;
    badges.push({
      kind: 'wilds',
      label: { zh: `荒野呼唤 ${sign}`, en: `Wilds Call ${sign}` },
      tone: wildsDelta > 0 ? 'amber' : 'positive',
    });
  }

  const beforeInv = aggregateInventory(before);
  const afterInv = aggregateInventory(after);
  const allItemIds = new Set<ItemId>([...beforeInv.keys(), ...afterInv.keys()]);
  const specialItemNamesZh = new Set(
    extraBadges.filter((b) => b.kind === 'item').map((b) => b.label.zh)
  );

  for (const itemId of allItemIds) {
    const diff = (afterInv.get(itemId) ?? 0) - (beforeInv.get(itemId) ?? 0);
    if (diff === 0) continue;
    const def = ITEMS_CATALOG[itemId];
    if (!def) continue;
    if (
      diff > 0 &&
      [...specialItemNamesZh].some(
        (txt) =>
          txt.includes(def.name.zh) &&
          (txt.includes('遗物') || txt.includes('旧档重建'))
      )
    ) {
      continue;
    }
    const suffix = Math.abs(diff) > 1 ? `×${Math.abs(diff)}` : '';
    if (diff > 0) {
      badges.push({
        kind: 'item',
        label: { zh: `+${def.name.zh}${suffix}`, en: `+${def.name.en}${suffix}` },
        tone: 'positive',
      });
    } else {
      badges.push({
        kind: 'item',
        label: { zh: `-${def.name.zh}${suffix}`, en: `-${def.name.en}${suffix}` },
        tone: 'neutral',
      });
    }
  }

  const resourceKinds = new Set<DeltaBadge['kind']>([
    'hp',
    'stamina',
    'satiety',
    'sanity',
    'mana',
    'gold',
    'reputation',
    'wilds',
  ]);
  const seenKeys = new Set(badges.map((b) => `${b.kind}:${b.label.zh}`));
  for (const extra of extraBadges) {
    if (resourceKinds.has(extra.kind)) continue;
    if (
      extra.kind === 'item' &&
      !extra.label.zh.includes('耐久') &&
      !extra.label.zh.includes('遗物') &&
      !extra.label.zh.includes('旧档重建')
    ) {
      continue;
    }
    const key = `${extra.kind}:${extra.label.zh}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      badges.push(extra);
    }
  }

  return badges;
}

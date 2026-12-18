import type {
  EventChoice,
  EventResolution,
  EventRewardPool,
  GameEvent,
  GameState,
  ItemId,
  WorldHistory,
} from '../types.ts';

export function normalizeUnitRoll(rng: () => number): number {
  const raw = rng();
  if (Number.isNaN(raw)) return 0.5;
  if (raw <= 0) return 0;
  if (raw >= 1) return 1 - Number.EPSILON;
  return raw;
}

export function pickFromPool<T>(pool: readonly T[], rng: () => number): T {
  const idx = Math.floor(normalizeUnitRoll(rng) * pool.length);
  return pool[idx];
}

function rollRewardPool(
  pool: EventRewardPool,
  rng: () => number
): { items: ItemId[]; goldDelta: number; modifierId?: string } {
  const items: ItemId[] = [];
  let goldDelta = 0;
  let modifierId: string | undefined;

  const validEntries = pool.entries.filter((e) => e.weight > 0);
  const totalW = validEntries.reduce((acc, e) => acc + e.weight, 0);
  if (totalW <= 0 || pool.rolls <= 0) {
    return { items, goldDelta, modifierId };
  }

  for (let i = 0; i < pool.rolls; i += 1) {
    let roll = normalizeUnitRoll(rng) * totalW;
    let picked = validEntries[0];
    for (const entry of validEntries) {
      roll -= entry.weight;
      if (roll <= 0) {
        picked = entry;
        break;
      }
    }
    if (picked.itemId) items.push(picked.itemId);
    if (picked.goldDelta) goldDelta += picked.goldDelta;
    if (picked.addModifierId) modifierId = picked.addModifierId;
  }

  return { items, goldDelta, modifierId };
}

/**
 * 声明式效果与旧回调统一解释器：
 * - 优先支持 choice.resolve（保证旧 24 事件 100% 兼容）
 * - 支持纯数据 choice.effect 与 rewardPool 确定性展开
 * - 强制只保留 choice.declaredWorldFlags 中声明的世界标记
 */
export function resolveChoiceEffect(
  _event: GameEvent,
  choice: EventChoice,
  state: GameState,
  world: WorldHistory,
  rng: () => number
): EventResolution {
  if (_event.pendingFeatureTag || choice.pendingFeatureTag || choice.condition?.pendingFeatureTag) {
    return { narrative: { zh: '该选项尚未开放。', en: 'This option is not yet available.' } };
  }

  const rawRes: EventResolution =
    typeof choice.resolve === 'function'
      ? choice.resolve(state, world, rng)
      : choice.effect
        ? structuredClone(choice.effect)
        : { narrative: { zh: '什么都没有发生。', en: 'Nothing happens.' } };

  let nextRes: EventResolution = { ...rawRes };

  if (nextRes.rewardPool) {
    const rolled = rollRewardPool(nextRes.rewardPool, rng);
    if (rolled.items.length > 0) {
      nextRes.addItems = [...(nextRes.addItems ?? []), ...rolled.items];
    }
    if (rolled.goldDelta !== 0) {
      nextRes.goldDelta = (nextRes.goldDelta ?? 0) + rolled.goldDelta;
    }
    if (rolled.modifierId && !nextRes.addModifierId) {
      nextRes.addModifierId = rolled.modifierId;
    }
  }

  if (nextRes.addWorldFlags && nextRes.addWorldFlags.length > 0) {
    const allowed = new Set(choice.declaredWorldFlags ?? []);
    nextRes.addWorldFlags = nextRes.addWorldFlags.filter((f) => allowed.has(f));
  }

  return nextRes;
}

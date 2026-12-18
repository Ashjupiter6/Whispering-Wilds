import type {
  InventoryItem,
  ItemId,
  UnknownCorpse,
  WorldHistory,
  WorldRelations,
} from '../types.ts';

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function isNonNegInt(val: unknown): val is number {
  return typeof val === 'number' && Number.isInteger(val) && val >= 0;
}

function isGenArray(val: unknown, maxGen: number): val is number[] {
  if (!Array.isArray(val)) return false;
  const seen = new Set<number>();
  for (const g of val) {
    if (typeof g !== 'number' || !Number.isInteger(g) || g < 1 || g > maxGen || seen.has(g)) {
      return false;
    }
    seen.add(g);
  }
  return true;
}

function normalizeGenArray(val: unknown): number[] {
  if (!Array.isArray(val)) return [];
  const res: number[] = [];
  const seen = new Set<number>();
  for (const g of val) {
    if (typeof g === 'number' && Number.isInteger(g) && g >= 1 && !seen.has(g)) {
      seen.add(g);
      res.push(g);
    }
  }
  return res;
}

export function createInitialWorldRelations(): WorldRelations {
  return {
    raven: {
      grudgeSeq: 0,
      appeasedSeq: 0,
      pawnedMemoryGens: [],
      redeemedMemoryGens: [],
      earlyCheckoutSignedGens: [],
      earlyCheckoutClaimedGens: [],
    },
    caravan: {
      wantedSeq: 0,
      clearedWantedSeq: 0,
      trustCount: 0,
      discountGrantedGens: [],
      discountConsumedGens: [],
    },
    orchard: {
      gentleGrantedGens: [],
      gentleConsumedGens: [],
    },
  };
}

export function getWorldRelations(world?: WorldHistory): WorldRelations {
  if (!world?.worldRelations) return createInitialWorldRelations();
  return normalizeWorldRelations(world.worldRelations);
}

export function normalizeWorldRelations(raw: unknown): WorldRelations {
  const base = createInitialWorldRelations();
  if (!isPlainRecord(raw)) return base;

  const r = isPlainRecord(raw.raven) ? raw.raven : {};
  const c = isPlainRecord(raw.caravan) ? raw.caravan : {};
  const o = isPlainRecord(raw.orchard) ? raw.orchard : {};

  const grudgeSeq = isNonNegInt(r.grudgeSeq) ? r.grudgeSeq : 0;
  const appeasedSeq = isNonNegInt(r.appeasedSeq) ? Math.min(r.appeasedSeq, grudgeSeq) : 0;

  const wantedSeq = isNonNegInt(c.wantedSeq) ? c.wantedSeq : 0;
  const clearedWantedSeq = isNonNegInt(c.clearedWantedSeq)
    ? Math.min(c.clearedWantedSeq, wantedSeq)
    : 0;

  return {
    raven: {
      grudgeSeq,
      appeasedSeq,
      pawnedMemoryGens: normalizeGenArray(r.pawnedMemoryGens),
      redeemedMemoryGens: normalizeGenArray(r.redeemedMemoryGens),
      earlyCheckoutSignedGens: normalizeGenArray(r.earlyCheckoutSignedGens),
      earlyCheckoutClaimedGens: normalizeGenArray(r.earlyCheckoutClaimedGens),
    },
    caravan: {
      wantedSeq,
      clearedWantedSeq,
      trustCount: isNonNegInt(c.trustCount) ? c.trustCount : 0,
      discountGrantedGens: normalizeGenArray(c.discountGrantedGens),
      discountConsumedGens: normalizeGenArray(c.discountConsumedGens),
    },
    orchard: {
      gentleGrantedGens: normalizeGenArray(o.gentleGrantedGens),
      gentleConsumedGens: normalizeGenArray(o.gentleConsumedGens),
    },
  };
}

/**
 * 校验单调跨周目关系结构与因果子集约束
 */
export function validateWorldRelations(
  rawRelations: unknown,
  worldGeneration: number,
  pastRuns: WorldHistory['pastRuns']
): boolean {
  if (!isPlainRecord(rawRelations)) return false;
  const { raven, caravan, orchard } = rawRelations;
  if (!isPlainRecord(raven) || !isPlainRecord(caravan) || !isPlainRecord(orchard)) return false;

  if (!isNonNegInt(raven.grudgeSeq) || !isNonNegInt(raven.appeasedSeq)) return false;
  if (raven.appeasedSeq > raven.grudgeSeq) return false;
  if (
    !isGenArray(raven.pawnedMemoryGens, worldGeneration) ||
    !isGenArray(raven.redeemedMemoryGens, worldGeneration) ||
    !isGenArray(raven.earlyCheckoutSignedGens, worldGeneration) ||
    !isGenArray(raven.earlyCheckoutClaimedGens, worldGeneration)
  ) {
    return false;
  }
  const pawnedSet = new Set(raven.pawnedMemoryGens);
  if (raven.redeemedMemoryGens.some((g) => !pawnedSet.has(g))) return false;
  const signedSet = new Set(raven.earlyCheckoutSignedGens);
  if (raven.earlyCheckoutClaimedGens.some((g) => !signedSet.has(g))) return false;
  for (const claimedGen of raven.earlyCheckoutClaimedGens) {
    const matchedRun = pastRuns.find((run) => run.generation === claimedGen);
    if (!matchedRun || (matchedRun.ending !== 'DEATH_NORMAL' && matchedRun.ending !== 'DEVOURED_BY_WILDS')) {
      return false;
    }
  }

  if (
    !isNonNegInt(caravan.wantedSeq) ||
    !isNonNegInt(caravan.clearedWantedSeq) ||
    !isNonNegInt(caravan.trustCount)
  ) {
    return false;
  }
  if (caravan.clearedWantedSeq > caravan.wantedSeq) return false;
  if (
    !isGenArray(caravan.discountGrantedGens, worldGeneration) ||
    !isGenArray(caravan.discountConsumedGens, worldGeneration)
  ) {
    return false;
  }
  const discountGrantedSet = new Set(caravan.discountGrantedGens);
  if (caravan.discountConsumedGens.some((g) => !discountGrantedSet.has(g))) return false;

  if (
    !isGenArray(orchard.gentleGrantedGens, worldGeneration) ||
    !isGenArray(orchard.gentleConsumedGens, worldGeneration)
  ) {
    return false;
  }
  const gentleGrantedSet = new Set(orchard.gentleGrantedGens);
  if (orchard.gentleConsumedGens.some((g) => !gentleGrantedSet.has(g))) return false;

  return true;
}

/**
 * 防止旧标签页或篡改回退跨周目关系计数器或消费凭据
 */
export function hasWorldRelationsRegression(prev: WorldHistory, next: WorldHistory): boolean {
  const p = getWorldRelations(prev);
  const n = getWorldRelations(next);

  if (n.raven.grudgeSeq < p.raven.grudgeSeq) return true;
  if (n.raven.appeasedSeq < p.raven.appeasedSeq) return true;
  if (p.raven.pawnedMemoryGens.some((g) => !n.raven.pawnedMemoryGens.includes(g))) return true;
  if (p.raven.redeemedMemoryGens.some((g) => !n.raven.redeemedMemoryGens.includes(g))) return true;
  if (p.raven.earlyCheckoutSignedGens.some((g) => !n.raven.earlyCheckoutSignedGens.includes(g))) return true;
  if (p.raven.earlyCheckoutClaimedGens.some((g) => !n.raven.earlyCheckoutClaimedGens.includes(g))) return true;

  if (n.caravan.wantedSeq < p.caravan.wantedSeq) return true;
  if (n.caravan.clearedWantedSeq < p.caravan.clearedWantedSeq) return true;
  if (n.caravan.trustCount < p.caravan.trustCount) return true;
  if (p.caravan.discountGrantedGens.some((g) => !n.caravan.discountGrantedGens.includes(g))) return true;
  if (p.caravan.discountConsumedGens.some((g) => !n.caravan.discountConsumedGens.includes(g))) return true;

  if (p.orchard.gentleGrantedGens.some((g) => !n.orchard.gentleGrantedGens.includes(g))) return true;
  if (p.orchard.gentleConsumedGens.some((g) => !n.orchard.gentleConsumedGens.includes(g))) return true;

  return false;
}

export function getCorpseItemKey(item: InventoryItem | ItemId, index: number): string {
  return typeof item === 'string' ? `legacy:${index}:${item}` : `inst:${item.instanceId}`;
}

export function getAvailableCorpseItems(
  corpse: UnknownCorpse
): Array<{ key: string; item: InventoryItem | ItemId; index: number }> {
  if (corpse.looted) return [];
  const taken = new Set(corpse.takenItemKeys ?? []);
  const available: Array<{ key: string; item: InventoryItem | ItemId; index: number }> = [];
  for (let i = 0; i < corpse.items.length; i += 1) {
    const item = corpse.items[i];
    const key = getCorpseItemKey(item, i);
    if (!taken.has(key)) {
      available.push({ key, item, index: i });
    }
  }
  return available;
}

export function isRavenGrudgeActive(world?: WorldHistory): boolean {
  const { raven } = getWorldRelations(world);
  return raven.grudgeSeq > raven.appeasedSeq;
}

export function getUnredeemedPawnedMemoryGen(
  world: WorldHistory | undefined,
  currentGen: number
): number | null {
  const { raven } = getWorldRelations(world);
  const redeemed = new Set(raven.redeemedMemoryGens);
  const found = raven.pawnedMemoryGens.find((g) => g < currentGen && !redeemed.has(g));
  return found ?? null;
}

export function getClaimableEarlyCheckoutGen(
  world: WorldHistory | undefined,
  currentGen: number
): number | null {
  if (!world) return null;
  const { raven } = getWorldRelations(world);
  const claimed = new Set(raven.earlyCheckoutClaimedGens);
  for (const g of raven.earlyCheckoutSignedGens) {
    if (g >= currentGen || claimed.has(g)) continue;
    const pastRun = world.pastRuns.find((run) => run.generation === g);
    if (pastRun && (pastRun.ending === 'DEATH_NORMAL' || pastRun.ending === 'DEVOURED_BY_WILDS')) {
      return g;
    }
  }
  return null;
}

export function applyRavenRelationAction(
  world: WorldHistory,
  action:
    | 'trigger_grudge'
    | 'appease_grudge'
    | 'pawn_memory'
    | 'redeem_memory'
    | 'sign_early_checkout'
    | 'claim_early_checkout',
  currentGen: number
): { world: WorldHistory; changed: boolean; affectedGen?: number } {
  const rel = getWorldRelations(world);
  const raven = {
    ...rel.raven,
    pawnedMemoryGens: [...rel.raven.pawnedMemoryGens],
    redeemedMemoryGens: [...rel.raven.redeemedMemoryGens],
    earlyCheckoutSignedGens: [...rel.raven.earlyCheckoutSignedGens],
    earlyCheckoutClaimedGens: [...rel.raven.earlyCheckoutClaimedGens],
  };

  let changed = false;
  let affectedGen: number | undefined;

  switch (action) {
    case 'trigger_grudge':
      raven.grudgeSeq += 1;
      changed = true;
      break;
    case 'appease_grudge':
      if (raven.grudgeSeq > raven.appeasedSeq) {
        raven.appeasedSeq = raven.grudgeSeq;
        changed = true;
      }
      break;
    case 'pawn_memory':
      if (!raven.pawnedMemoryGens.includes(currentGen)) {
        raven.pawnedMemoryGens.push(currentGen);
        changed = true;
        affectedGen = currentGen;
      }
      break;
    case 'redeem_memory': {
      const targetGen = getUnredeemedPawnedMemoryGen(world, currentGen);
      if (targetGen !== null) {
        raven.redeemedMemoryGens.push(targetGen);
        changed = true;
        affectedGen = targetGen;
      }
      break;
    }
    case 'sign_early_checkout':
      if (!raven.earlyCheckoutSignedGens.includes(currentGen)) {
        raven.earlyCheckoutSignedGens.push(currentGen);
        changed = true;
        affectedGen = currentGen;
      }
      break;
    case 'claim_early_checkout': {
      const targetGen = getClaimableEarlyCheckoutGen(world, currentGen);
      if (targetGen !== null) {
        raven.earlyCheckoutClaimedGens.push(targetGen);
        changed = true;
        affectedGen = targetGen;
      }
      break;
    }
  }

  if (!changed) return { world, changed: false };
  return {
    world: {
      ...world,
      worldRelations: { ...rel, raven },
    },
    changed: true,
    affectedGen,
  };
}

export function isCaravanWanted(world?: WorldHistory): boolean {
  const { caravan } = getWorldRelations(world);
  return caravan.wantedSeq > caravan.clearedWantedSeq;
}

export function getConsumableCaravanDiscountGen(
  world: WorldHistory | undefined,
  currentGen: number
): number | null {
  if (isCaravanWanted(world)) return null;
  const { caravan } = getWorldRelations(world);
  const consumed = new Set(caravan.discountConsumedGens);
  const found = caravan.discountGrantedGens.find((g) => g < currentGen && !consumed.has(g));
  return found ?? null;
}

export function applyCaravanRelationAction(
  world: WorldHistory,
  action:
    | 'trigger_wanted'
    | 'clear_wanted'
    | 'increment_trust'
    | 'grant_discount'
    | 'consume_discount',
  currentGen: number
): { world: WorldHistory; changed: boolean; affectedGen?: number } {
  const rel = getWorldRelations(world);
  const caravan = {
    ...rel.caravan,
    discountGrantedGens: [...rel.caravan.discountGrantedGens],
    discountConsumedGens: [...rel.caravan.discountConsumedGens],
  };

  let changed = false;
  let affectedGen: number | undefined;

  switch (action) {
    case 'trigger_wanted':
      // 幂等保护：若已处于生效中的商队通缉状态，不重复递增 wantedSeq
      if (caravan.wantedSeq <= caravan.clearedWantedSeq) {
        caravan.wantedSeq = caravan.clearedWantedSeq + 1;
        changed = true;
      }
      break;
    case 'clear_wanted':
      if (caravan.wantedSeq > caravan.clearedWantedSeq) {
        caravan.clearedWantedSeq = caravan.wantedSeq;
        changed = true;
      }
      break;
    case 'increment_trust':
      caravan.trustCount += 1;
      changed = true;
      break;
    case 'grant_discount':
      if (!caravan.discountGrantedGens.includes(currentGen)) {
        caravan.discountGrantedGens.push(currentGen);
        changed = true;
        affectedGen = currentGen;
      }
      break;
    case 'consume_discount': {
      const targetGen = getConsumableCaravanDiscountGen(world, currentGen);
      if (targetGen !== null) {
        caravan.discountConsumedGens.push(targetGen);
        changed = true;
        affectedGen = targetGen;
      }
      break;
    }
  }

  if (!changed) return { world, changed: false };
  return {
    world: {
      ...world,
      worldRelations: { ...rel, caravan },
    },
    changed: true,
    affectedGen,
  };
}

export function getConsumableGentleOrchardGen(
  world: WorldHistory | undefined,
  currentGen: number
): number | null {
  const { orchard } = getWorldRelations(world);
  const consumed = new Set(orchard.gentleConsumedGens);
  const found = orchard.gentleGrantedGens.find((g) => g < currentGen && !consumed.has(g));
  return found ?? null;
}

export function applyOrchardRelationAction(
  world: WorldHistory,
  action: 'grant_gentle' | 'consume_gentle',
  currentGen: number
): { world: WorldHistory; changed: boolean; affectedGen?: number } {
  const rel = getWorldRelations(world);
  const orchard = {
    gentleGrantedGens: [...rel.orchard.gentleGrantedGens],
    gentleConsumedGens: [...rel.orchard.gentleConsumedGens],
  };

  let changed = false;
  let affectedGen: number | undefined;

  if (action === 'grant_gentle') {
    if (!orchard.gentleGrantedGens.includes(currentGen)) {
      orchard.gentleGrantedGens.push(currentGen);
      changed = true;
      affectedGen = currentGen;
    }
  } else if (action === 'consume_gentle') {
    const targetGen = getConsumableGentleOrchardGen(world, currentGen);
    if (targetGen !== null) {
      orchard.gentleConsumedGens.push(targetGen);
      changed = true;
      affectedGen = targetGen;
    }
  }

  if (!changed) return { world, changed: false };
  return {
    world: {
      ...world,
      worldRelations: { ...rel, orchard },
    },
    changed: true,
    affectedGen,
  };
}

import type { GameState, WorldHistory } from './types.ts';

const RUN_STORAGE_KEY = 'whispering_wilds_run_v01';
const WORLD_STORAGE_KEY = 'whispering_wilds_world_v01';

/** Node 测试环境下的内存回退存储 */
const memoryFallback = new Map<string, string>();

function readRaw(key: string): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
  } catch {
    // 忽略受限存储错误
  }
  return memoryFallback.get(key) ?? null;
}

function writeRaw(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
      return;
    }
  } catch {
    // 忽略存储配额限制
  }
  memoryFallback.set(key, value);
}

function removeRaw(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
  } catch {
    // 忽略
  }
  memoryFallback.delete(key);
}

export function createInitialWorldHistory(): WorldHistory {
  return {
    generation: 1,
    chartedNodes: {
      camp_edge: {
        discoveredAtGen: 1,
        note: { zh: '南缘余烬营地，一切探索的起点', en: 'Southern trailhead where expeditions begin' },
      },
    },
    corpses: [],
    slainUniqueNpcIds: [],
    historicalNotoriety: 0,
    worldFlags: [],
    pastRuns: [],
  };
}

export function loadWorldHistory(): WorldHistory {
  const raw = readRaw(WORLD_STORAGE_KEY);
  if (!raw) return createInitialWorldHistory();
  try {
    const parsed = JSON.parse(raw) as Partial<WorldHistory>;
    return {
      ...createInitialWorldHistory(),
      ...parsed,
      chartedNodes: parsed.chartedNodes ?? createInitialWorldHistory().chartedNodes,
      corpses: Array.isArray(parsed.corpses) ? parsed.corpses : [],
      slainUniqueNpcIds: Array.isArray(parsed.slainUniqueNpcIds) ? parsed.slainUniqueNpcIds : [],
      worldFlags: Array.isArray(parsed.worldFlags) ? parsed.worldFlags : [],
      pastRuns: Array.isArray(parsed.pastRuns) ? parsed.pastRuns : [],
    };
  } catch {
    return createInitialWorldHistory();
  }
}

export function saveWorldHistory(world: WorldHistory): void {
  writeRaw(WORLD_STORAGE_KEY, JSON.stringify(world));
}

export function clearWorldHistory(): WorldHistory {
  const fresh = createInitialWorldHistory();
  saveWorldHistory(fresh);
  return fresh;
}

export function saveActiveRun(state: GameState): void {
  writeRaw(RUN_STORAGE_KEY, JSON.stringify(state));
}

export function loadActiveRun(): GameState | null {
  const raw = readRaw(RUN_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (
      typeof parsed.hp !== 'number' ||
      typeof parsed.stamina !== 'number' ||
      typeof parsed.currentNodeId !== 'string' ||
      !Array.isArray(parsed.inventory)
    ) {
      return null;
    }
    return parsed as GameState;
  } catch {
    return null;
  }
}

export function clearActiveRun(): void {
  removeRaw(RUN_STORAGE_KEY);
}

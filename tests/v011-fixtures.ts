import assert from 'node:assert/strict';
import type { TestContext } from 'node:test';
import { createNewRun, moveToMapNode } from '../src/game/engine.ts';
import { createInitialWorldHistory } from '../src/game/storage.ts';
import type { GameState, ItemId, WorldHistory } from '../src/game/types.ts';

export type Session = { state: GameState; world: WorldHistory };
export const fixedRoll = () => 0.95;
export const deathCause = { zh: '测试角色陨落', en: 'Test death' };

export function newSession(origin = 'exiled_hunter', world = createInitialWorldHistory()): Session {
  return { state: createNewRun(world, origin, 'PLAYING', fixedRoll), world };
}

export function move(session: Session, nodeId: string): Session {
  const result = moveToMapNode(session.state, session.world, nodeId, fixedRoll);
  assert.equal(result.error, undefined);
  assert.equal(result.state.currentNodeId, nodeId);
  return result;
}

export function countItem(state: GameState, itemId: ItemId): number {
  return state.inventory.reduce((sum, item) => sum + (item.itemId === itemId ? item.quantity : 0), 0);
}

export function verify(
  context: TestContext,
  result: { initial: string; action: string; expected: unknown; actual: unknown }
): void {
  context.diagnostic(`初始：${result.initial}；操作：${result.action}`);
  context.diagnostic(`预期：${JSON.stringify(result.expected)}；实际：${JSON.stringify(result.actual)}`);
  assert.deepEqual(result.actual, result.expected);
}

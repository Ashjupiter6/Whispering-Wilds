/**
 * 事件库对外薄转发层：
 * 保持原有 import 路径与 GAME_EVENTS / GAME_EVENTS_MAP 导出签名 100% 不变，
 * 实际统一注册与索引由 src/game/events/registry.ts 管理。
 */
export { GAME_EVENTS, GAME_EVENTS_MAP } from '../events/registry.ts';

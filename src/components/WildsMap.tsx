import { X, Compass, Search, Moon, Skull, Lock, AlertTriangle } from 'lucide-react';
import { RESOURCE_CONFIG } from '../game/config.ts';
import { MAP_NODES, MAP_NODE_LIST } from '../game/data/map.ts';
import { computeEffectiveStaminaCost } from '../game/engine.ts';
import { RichProse } from './SceneArtwork.tsx';
import type { GameState, Language, LastOutcome, WorldHistory } from '../game/types.ts';

interface WildsMapProps {
  lang: Language;
  state: GameState;
  world: WorldHistory;
  isBusy: boolean;
  mapOutcome?: LastOutcome | null;
  onDismissOutcome?: () => void;
  onMoveNode: (nodeId: string) => void;
  onInvestigate: () => void;
  onRest: () => void;
}

export function WildsMap({
  lang,
  state,
  world,
  isBusy,
  mapOutcome,
  onDismissOutcome,
  onMoveNode,
  onInvestigate,
  onRest,
}: WildsMapProps) {
  const currentNode = MAP_NODES[state.currentNodeId];
  const isLowSanity = state.sanity < RESOURCE_CONFIG.lowSanityThreshold;
  const moveCost = computeEffectiveStaminaCost(state, RESOURCE_CONFIG.moveStaminaCost, true);
  const investigateCost = computeEffectiveStaminaCost(state, RESOURCE_CONFIG.investigateStaminaCost);
  const alreadyInvestigated = state.investigatedNodeIds.includes(state.currentNodeId);

  // 去重绘制连接线
  const edges: Array<{ from: string; to: string }> = [];
  const seenEdge = new Set<string>();
  for (const node of MAP_NODE_LIST) {
    for (const targetId of node.connections) {
      const key = [node.id, targetId].sort().join('--');
      if (!seenEdge.has(key)) {
        seenEdge.add(key);
        edges.push({ from: node.id, to: targetId });
      }
    }
  }

  return (
    <div className="animate-card-reveal flex flex-col gap-4 px-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#241911]/12 pb-2">
        <div>
          <h2 className="flex items-center gap-1.5 font-display text-base font-bold text-[#241911]">
            <Compass className="h-4 w-4 text-[#a85412]" />
            <span>{lang === 'zh' ? '低语荒野 · 羊皮纸测绘图' : 'Parchment Trail Chart'}</span>
          </h2>
          <p className="mt-0.5 text-xs text-[#65503e]">
            {lang === 'zh'
              ? '点击相邻节点即可深入或折返（已测绘节点跨周目保留）。查看地图不耗体力。'
              : 'Click connected nodes to advance or backtrack. Charted nodes persist across runs.'}
          </p>
        </div>
        <span className="font-ledger text-[11px] text-[#65503e]">
          {Object.keys(world.chartedNodes).length}/{MAP_NODE_LIST.length}{' '}
          {lang === 'zh' ? '已测绘' : 'Charted'}
        </span>
      </div>

      {isLowSanity && (
        <div className="flex items-center gap-2 rounded-[4px] border border-[#5c3a72]/40 bg-[#5c3a72]/10 px-3 py-2 text-xs text-[#4b2c5e]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            {lang === 'zh'
              ? `理智低于 ${RESOURCE_CONFIG.lowSanityThreshold}：感官扭曲，抵达未知区域将无法在世界地图上留下新的测绘记录，且无法睡眠。`
              : `Sanity < ${RESOURCE_CONFIG.lowSanityThreshold}: Charting new world nodes and sleeping are blocked.`}
          </span>
        </div>
      )}

      {/* 羊皮纸 SVG 路线图 */}
      <div
        className={`relative overflow-hidden rounded-[5px] border border-[#241911]/25 bg-[#ebdec0] shadow-inner ${
          isLowSanity ? 'ring-1 ring-[#5c3a72]/35' : ''
        }`}
      >
        <svg viewBox="0 0 100 100" className="h-[360px] w-full select-none sm:h-[420px]">
          {/* 羊皮纸暗格纹线 */}
          <defs>
            <pattern id="parchmentGrid" width="10" height="10" patternUnits="userSpaceOnUse">
              <path
                d="M 10 0 L 0 0 0 10"
                fill="none"
                stroke="rgba(36, 25, 17, 0.06)"
                strokeWidth="0.25"
              />
            </pattern>
          </defs>
          <rect x="0" y="0" width="100" height="100" fill="url(#parchmentGrid)" />

          {/* 节点连线 */}
          {edges.map(({ from, to }) => {
            const a = MAP_NODES[from];
            const b = MAP_NODES[to];
            const isReachable =
              (from === state.currentNodeId && currentNode.connections.includes(to)) ||
              (to === state.currentNodeId && currentNode.connections.includes(from));
            const bothCharted = Boolean(world.chartedNodes[from] && world.chartedNodes[to]);
            return (
              <line
                key={`${from}-${to}`}
                x1={a.xPercent}
                y1={a.yPercent}
                x2={b.xPercent}
                y2={b.yPercent}
                stroke={isReachable ? '#a85412' : bothCharted ? '#4a3728' : 'rgba(36,25,17,0.22)'}
                strokeWidth={isReachable ? 0.9 : 0.5}
                strokeDasharray={isReachable ? undefined : bothCharted ? undefined : '1.4 1.2'}
              />
            );
          })}

          {/* 节点圆点与标签 */}
          {MAP_NODE_LIST.map((node) => {
            const isCurrent = node.id === state.currentNodeId;
            const isConnected = currentNode.connections.includes(node.id);
            const isCharted = Boolean(world.chartedNodes[node.id]);
            const isVisitedThisRun = state.visitedNodeIds.includes(node.id);
            const hasCorpse = world.corpses.some((c) => c.nodeId === node.id && !c.looted && c.items.length > 0);
            const showName = isCharted || isVisitedThisRun || isConnected || isCurrent;

            return (
              <g
                key={node.id}
                onClick={() => {
                  if (isConnected && !isBusy) onMoveNode(node.id);
                }}
                className={isConnected ? 'cursor-pointer' : 'cursor-default'}
              >
                {isCurrent && (
                  <circle
                    cx={node.xPercent}
                    cy={node.yPercent}
                    r={4.2}
                    fill="rgba(168, 84, 18, 0.22)"
                    stroke="#a85412"
                    strokeWidth={0.45}
                  />
                )}
                <circle
                  cx={node.xPercent}
                  cy={node.yPercent}
                  r={isCurrent ? 2.5 : isConnected ? 2.2 : 1.7}
                  fill={
                    isCurrent
                      ? '#a85412'
                      : isConnected
                        ? '#241911'
                        : isCharted
                          ? '#5c4632'
                          : '#cbb894'
                  }
                  stroke="#f4ead2"
                  strokeWidth={0.5}
                />

                {/* 未知遗体标记 */}
                {hasCorpse && (
                  <circle
                    cx={node.xPercent + 2.4}
                    cy={node.yPercent - 2.1}
                    r={1.1}
                    fill="#8f2424"
                  />
                )}

                <text
                  x={node.xPercent}
                  y={node.yPercent + 4.8}
                  textAnchor="middle"
                  fontSize={isCurrent ? '2.8' : '2.35'}
                  fontWeight={isCurrent || isConnected ? '700' : '500'}
                  fill={isCurrent ? '#853e0a' : isConnected ? '#241911' : '#65503e'}
                >
                  {showName ? (isLowSanity && !isCharted ? '???' : node.name[lang]) : '???'}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#241911]/12 bg-[#e5d6b3]/80 px-3 py-1.5 font-ledger text-[10px] text-[#4b392a]">
          <span>
            ● {lang === 'zh' ? '当前所在' : 'Current'} · ●{' '}
            {lang === 'zh' ? '可前往/折返' : 'Connected'} ·{' '}
            <span className="text-[#8f2424]">● {lang === 'zh' ? '遗体痕迹' : 'Unknown Corpse'}</span>
          </span>
          <span>
            {lang === 'zh' ? `移动消耗 ${moveCost} 体力` : `Move cost: ${moveCost} Stamina`}
          </span>
        </div>
      </div>

      {/* 可达相邻节点快捷列表 + 调查 / 休整 */}
      <div className="rounded-[4px] border border-[#241911]/16 bg-[#f7efdc] p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-display text-sm font-bold text-[#241911]">
            {currentNode.name[lang]}
          </span>
          <span className="font-ledger text-[11px] text-[#853e0a]">
            {lang === 'zh'
              ? `区域荒野呼唤深度: ${currentNode.depthWildsCall}`
              : `Depth Wilds Call: ${currentNode.depthWildsCall}`}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-[#4f3d2e]">{currentNode.description[lang]}</p>

        {mapOutcome && (
          <div
            role="status"
            aria-live="polite"
            className="mt-3 rounded-[4px] border border-[#241911]/18 bg-[#ebe0c5]/90 px-3 py-2.5 text-xs text-[#2f2218]"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="leading-relaxed"><RichProse text={mapOutcome.narrative[lang]} /></p>
              {onDismissOutcome && (
                <button
                  type="button"
                  onClick={onDismissOutcome}
                  aria-label={lang === 'zh' ? '关闭操作反馈' : 'Dismiss action feedback'}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[2px] border border-[#241911]/15 bg-[#f7efdc] text-[#241911] hover:bg-[#e5d5b1]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            {mapOutcome.badges.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {mapOutcome.badges.map((badge, i) => (
                  <span
                    key={`${badge.kind}-${i}`}
                    className={`rounded-[2px] border px-1.5 py-0.5 font-ledger text-[10.5px] font-semibold ${
                      badge.tone === 'positive'
                        ? 'border-[#285935]/30 bg-[#285935]/10 text-[#1f4a2a]'
                        : badge.tone === 'negative'
                          ? 'border-[#8f2424]/35 bg-[#8f2424]/10 text-[#851d1d]'
                          : badge.tone === 'amber'
                            ? 'border-[#a85412]/35 bg-[#a85412]/12 text-[#853e0a]'
                            : 'border-[#241911]/18 bg-[#f4ead2] text-[#4d3b2b]'
                    }`}
                  >
                    {badge.label[lang]}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 原地调查与休整按钮 */}
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={isBusy || alreadyInvestigated}
            onClick={onInvestigate}
            className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-[3px] px-3 py-1.5 font-ledger text-xs font-semibold transition-colors ${
              alreadyInvestigated
                ? 'cursor-not-allowed border border-[#241911]/15 bg-[#e6d8b8] text-[#65503e]'
                : 'bg-[#241911] text-[#f4ead2] hover:bg-[#3a281c]'
            }`}
          >
            <Search className="h-3.5 w-3.5" />
            <span>
              {alreadyInvestigated
                ? lang === 'zh'
                  ? '此地已调查'
                  : 'Investigated'
                : lang === 'zh'
                  ? `调查此地 (-${investigateCost}体力)`
                  : `Investigate (-${investigateCost} Stam)`}
            </span>
          </button>

          <button
            type="button"
            disabled={isBusy || isLowSanity}
            onClick={onRest}
            className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-[3px] px-3 py-1.5 font-ledger text-xs font-semibold transition-colors ${
              isLowSanity
                ? 'cursor-not-allowed border border-[#5c3a72]/35 bg-[#e4d5e8]/60 text-[#4b2c5e]'
                : 'bg-[#285935] text-[#fdf8ec] hover:bg-[#1e4629]'
            }`}
          >
            {isLowSanity ? <Lock className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>
              {isLowSanity
                ? lang === 'zh'
                  ? '低理智无法睡眠'
                  : 'Low Sanity: Cannot Sleep'
                : lang === 'zh'
                  ? `原地休整 (+${RESOURCE_CONFIG.restStaminaGain}体力)`
                  : `Rest (+${RESOURCE_CONFIG.restStaminaGain} Stam)`}
            </span>
          </button>
        </div>

        {/* 邻接节点按钮 */}
        <div className="mt-3 border-t border-[#241911]/12 pt-2.5">
          <div className="mb-1.5 font-ledger text-[10px] font-semibold text-[#65503e]">
            {lang === 'zh' ? '可行进 / 折返路线：' : 'Connected Routes:'}
          </div>
          <div className="flex flex-wrap gap-2">
            {currentNode.connections.map((targetId) => {
              const target = MAP_NODES[targetId];
              const isBacktrack = state.visitedNodeIds.includes(targetId);
              const hasCorpse = world.corpses.some(
                (c) => c.nodeId === targetId && !c.looted && c.items.length > 0
              );
              return (
                <button
                  key={targetId}
                  type="button"
                  disabled={isBusy}
                  onClick={() => onMoveNode(targetId)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[3px] border border-[#241911]/22 bg-[#efe4ca] px-2.5 py-1 font-ledger text-xs font-semibold text-[#241911] transition-colors hover:bg-[#e2d0a8]"
                >
                  <span>{target.name[lang]}</span>
                  <span className="text-[10px] text-[#65503e]">
                    ({isBacktrack ? (lang === 'zh' ? '折返' : 'Back') :
                      lang === 'zh' ? `呼唤${target.depthWildsCall}` : `Wilds Call ${target.depthWildsCall}`})
                  </span>
                  {hasCorpse && <Skull className="h-3 w-3 text-[#8f2424]" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

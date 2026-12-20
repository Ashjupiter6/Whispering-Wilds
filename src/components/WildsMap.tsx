import { memo, useId, useState } from 'react';
import { X, Search, Moon, Skull, Lock, AlertTriangle } from 'lucide-react';
import { previewSpend } from '../game/actionPreviews.ts';
import { UI_ART_ASSETS, WORLD_MAP_ART } from '../assets/art/manifest.ts';
import { RESOURCE_CONFIG } from '../game/config.ts';
import { MAP_NODES, MAP_NODE_LIST } from '../game/data/map.ts';
import { staminaAfterRest } from '../game/engine.ts';
import { getAvailableCorpseItems } from '../game/events/worldRelations.ts';
import { getUiCopy } from '../game/i18n.ts';
import { RichProse } from './SceneArtwork.tsx';
import type { GameState, Language, LastOutcome, WorldHistory } from '../game/types.ts';

const signed = (delta: number) => delta > 0 ? `+${delta}` : String(delta);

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
  compact?: boolean;
}

export const WildsMap = memo(function WildsMap({
  lang,
  state,
  world,
  isBusy,
  mapOutcome,
  onDismissOutcome,
  onMoveNode,
  onInvestigate,
  onRest,
  compact = false,
}: WildsMapProps) {
  const [mapArtFailed, setMapArtFailed] = useState(false);
  const copy = getUiCopy(lang);
  const chart = useId();
  const currentNode = MAP_NODES[state.currentNodeId];
  const isLowSanity = state.sanity < RESOURCE_CONFIG.lowSanityThreshold;
  const move = previewSpend(state, RESOURCE_CONFIG.moveStaminaCost, true);
  const search = previewSpend(state, RESOURCE_CONFIG.investigateStaminaCost);
  const moveError = move.error;
  const investigateError = search.error;
  const moveDeltaText = signed(move.delta);
  const investigateDeltaText = signed(search.delta);
  const restGain = staminaAfterRest(state) - state.stamina;
  const alreadyInvestigated = state.investigatedNodeIds.includes(state.currentNodeId);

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
    <aside
      aria-label={copy.mapTitle}
      style={{ '--grain': `url(${UI_ART_ASSETS.parchmentGrain})` } as React.CSSProperties}
      className={`parchment-map-sheet flex h-full flex-col justify-between rounded-[2px] p-3.5 sm:p-4 text-paper-ink ${
        isLowSanity ? 'ring-1 ring-[#6f5788]/50' : ''
      }`}
    >
      {/* Top Parchment Header: Ornamental Title + Wilds Call + Compass Rose */}
      <div className="relative flex items-start justify-between gap-2 pb-2 border-b border-paper-ink/15">
        <div className="min-w-0 flex-1 text-center sm:pl-10">
          <div className="hidden items-center justify-center gap-2 sm:flex">
            <span className="h-[1px] w-6 bg-paper-ink/35" aria-hidden="true" />
            <h2 className="font-display text-lg sm:text-xl font-bold tracking-[0.2em] text-paper-ink">
              {copy.mapTitle}
            </h2>
            <span className="h-[1px] w-6 bg-paper-ink/35" aria-hidden="true" />
          </div>
          <div className="mt-0.5 flex flex-col items-center justify-center gap-1 font-ledger sm:flex-row sm:gap-2 text-[11px] text-paper-ink-muted">
            <span>
              {copy.wildsCall} <strong className="text-paper-ink">{state.wildsCall}</strong>
            </span>
            <span className="hidden sm:inline">·</span>
            <span>
              {Object.keys(world.chartedNodes).length}/{MAP_NODE_LIST.length}{' '}
              {lang === 'zh' ? '已测绘' : 'Charted'}
            </span>
          </div>
        </div>

        {/* Ink Compass Rose */}
        <svg
          viewBox="0 0 48 48"
          className="h-9 w-9 shrink-0 text-paper-ink sm:h-11 sm:w-11"
          aria-hidden="true"
        >
          <circle cx="24" cy="24" r="14" fill="none" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.5" />
          <circle cx="24" cy="24" r="11" fill="none" stroke="currentColor" strokeWidth="0.5" strokeDasharray="1.5 1.5" strokeOpacity="0.45" />
          <polygon points="24,6 26.5,21.5 24,24 21.5,21.5" fill="currentColor" />
          <polygon points="24,42 26.5,26.5 24,24 21.5,26.5" fill="currentColor" fillOpacity="0.35" />
          <polygon points="6,24 21.5,21.5 24,24 21.5,26.5" fill="currentColor" fillOpacity="0.35" />
          <polygon points="42,24 26.5,21.5 24,24 26.5,26.5" fill="currentColor" fillOpacity="0.7" />
          <text x="24" y="4.5" textAnchor="middle" fontSize="5" fontWeight="700" fill="currentColor">N</text>
          <text x="24" y="47" textAnchor="middle" fontSize="4.5" fill="currentColor">S</text>
          <text x="2.5" y="25.5" textAnchor="middle" fontSize="4.5" fill="currentColor">W</text>
          <text x="45.5" y="25.5" textAnchor="middle" fontSize="4.5" fill="currentColor">E</text>
        </svg>
      </div>

      {isLowSanity && (
        <div className="mt-2 flex items-center gap-1.5 rounded-[2px] border border-[#6f5788]/40 bg-[#6f5788]/10 px-2.5 py-1.5 text-[11px] text-[#453159]">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>
            {lang === 'zh'
              ? `理智低于 ${RESOURCE_CONFIG.lowSanityThreshold}：无法测绘新节点与正常睡眠。`
              : `Sanity < ${RESOURCE_CONFIG.lowSanityThreshold}: Charting & sleeping blocked.`}
          </span>
        </div>
      )}

      {/* Interactive Parchment SVG Chart with Ink Mountains & Mist */}
      <div className="relative my-2.5 overflow-hidden rounded-[2px] border border-paper-ink/20 bg-[#ebe0ca]/70">
        <svg
          viewBox="0 0 100 100"
          className={`w-full select-none ${compact ? 'aspect-square max-h-[260px]' : 'h-[310px] xl:h-[350px]'}`}
        >
          <defs>
            <pattern id={chart + 'ChartGrid'} width="12" height="12" patternUnits="userSpaceOnUse">
              <path
                d="M 12 0 L 0 0 0 12"
                fill="none"
                stroke="rgba(30, 27, 23, 0.05)"
                strokeWidth="0.22"
              />
            </pattern>
            <radialGradient id={chart + 'MistCloud'} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#353029" stopOpacity="0.58" />
              <stop offset="55%" stopColor="#6c665d" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#ebe0ca" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Hand-painted parchment world map terrain layer with SVG fallback */}
          {!mapArtFailed ? (
            <>
              <image
                href={WORLD_MAP_ART.url}
                aria-hidden="true"
                pointerEvents="none"
                x="0"
                y="0"
                width="100"
                height="100"
                preserveAspectRatio="xMidYMid slice"
                opacity="0.86"
                onError={() => setMapArtFailed(true)}
              />
              <rect x="0" y="0" width="100" height="100" fill="rgba(235, 224, 202, 0.14)" />
            </>
          ) : (
            <>
              <rect x="0" y="0" width="100" height="100" fill={`url(#${chart}ChartGrid)`} />
              <g fill="none" stroke="#3b342b" strokeOpacity="0.16" strokeWidth="0.45">
                <path d="M 4 22 L 15 11 L 24 19 L 36 8 L 48 18 L 62 10 L 75 20 L 89 9 L 97 18" />
                <path d="M 2 84 L 14 75 L 26 83 L 40 76 L 56 85 L 72 78 L 88 86 L 98 79" />
                <path d="M 45 20 Q 41 38 48 54 T 42 88" strokeDasharray="0.8 0.9" strokeOpacity="0.22" />
              </g>
            </>
          )}

          {/* Exploration Fog-of-War Mist over uncharted nodes */}
          {MAP_NODE_LIST.map((node) => {
            const isCharted = Boolean(world.chartedNodes[node.id]);
            const isVisited = state.visitedNodeIds.includes(node.id);
            const isCurrent = node.id === state.currentNodeId;
            if (isCharted || isVisited || isCurrent) return null;
            return (
              <ellipse
                key={`mist-${node.id}`}
                cx={node.xPercent}
                cy={node.yPercent}
                rx="11"
                ry="7.5"
                fill={`url(#${chart}MistCloud)`}
              />
            );
          })}

          {/* Dashed Ink Trails */}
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
                stroke={isReachable ? '#1e1b17' : bothCharted ? '#5b5347' : 'rgba(30,27,23,0.22)'}
                strokeWidth={isReachable ? 0.85 : 0.48}
                strokeDasharray={isReachable ? '1.8 1.2' : bothCharted ? '1.2 1.2' : '0.9 1.4'}
              />
            );
          })}

          {/* Map Nodes */}
          {MAP_NODE_LIST.map((node) => {
            const isCurrent = node.id === state.currentNodeId;
            const isConnected = currentNode.connections.includes(node.id);
            const isCharted = Boolean(world.chartedNodes[node.id]);
            const isVisitedThisRun = state.visitedNodeIds.includes(node.id);
            const hasCorpse = world.corpses.some(
              (c) => c.nodeId === node.id && !c.looted && getAvailableCorpseItems(c).length > 0
            );
            const showName = isCharted || isVisitedThisRun || isConnected || isCurrent;
            const canClickNode = isConnected && !isBusy && !moveError;

            return (
              <g
                key={node.id}
                onClick={() => {
                  if (canClickNode) onMoveNode(node.id);
                }}
                className={canClickNode ? 'cursor-pointer' : 'cursor-default'}
              >
                {/* Current Location Crimson Target & Flag (matching concept art) */}
                {isCurrent && (
                  <>
                    <circle
                      cx={node.xPercent}
                      cy={node.yPercent}
                      r={4.3}
                      fill="rgba(154, 52, 42, 0.14)"
                      stroke="#9a342a"
                      strokeWidth={0.5}
                    />
                    <circle
                      cx={node.xPercent}
                      cy={node.yPercent}
                      r={2.8}
                      fill="none"
                      stroke="#9a342a"
                      strokeWidth={0.45}
                    />
                    {/* Miniature crimson banner flag */}
                    <path
                      d={`M ${node.xPercent} ${node.yPercent} L ${node.xPercent} ${node.yPercent - 5.2} L ${node.xPercent + 3.4} ${node.yPercent - 4.1} L ${node.xPercent} ${node.yPercent - 2.9}`}
                      fill="#9a342a"
                      stroke="#6d211a"
                      strokeWidth="0.35"
                    />
                  </>
                )}

                <circle
                  cx={node.xPercent}
                  cy={node.yPercent}
                  r={isCurrent ? 1.5 : isConnected ? 2.1 : 1.55}
                  fill={
                    isCurrent
                      ? '#9a342a'
                      : isConnected
                        ? '#f6f1e6'
                        : isCharted
                          ? '#4a4339'
                          : '#c5b79d'
                  }
                  stroke={isCurrent ? '#f6f1e6' : '#1e1b17'}
                  strokeWidth={isConnected ? 0.65 : 0.4}
                />

                {/* Unlooted Corpse Pin */}
                {hasCorpse && (
                  <circle
                    cx={node.xPercent + 2.5}
                    cy={node.yPercent - 2.1}
                    r={1.15}
                    fill="#9a342a"
                    stroke="#f6f1e6"
                    strokeWidth="0.3"
                  />
                )}

                <text
                  x={node.xPercent}
                  y={node.yPercent + 5.2}
                  textAnchor="middle"
                  fontSize={isCurrent ? '2.95' : '2.45'}
                  fontWeight={isCurrent || isConnected ? '700' : '600'}
                  fill={isCurrent ? '#7a2219' : isConnected ? '#181511' : '#3e372e'}
                  stroke="#efe5cf"
                  strokeWidth="0.95"
                  strokeLinejoin="round"
                  paintOrder="stroke"
                >
                  {showName ? (isLowSanity && !isCharted ? '???' : node.name[lang]) : '???'}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Legend Footer */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-paper-ink/14 bg-[#e2d4b8]/75 px-2.5 py-1 font-ledger text-[10px] text-[#4c4439]">
          <span className="flex items-center gap-2">
            <span><span className="text-seal-crimson">◎</span> {lang === 'zh' ? '当前' : 'Here'}</span>
            <span>○ {lang === 'zh' ? '可达' : 'Route'}</span>
            <span className="text-seal-crimson">● {lang === 'zh' ? '遗体' : 'Corpse'}</span>
          </span>
          <span>
            {lang === 'zh' ? `移动 ${moveDeltaText} 体力` : `Move ${moveDeltaText} Stam`}
          </span>
        </div>
      </div>

      {/* Current Node Summary, Map Feedback & Actions */}
      <div className="flex flex-col gap-2.5 border-t border-paper-ink/15 pt-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-display text-sm font-bold text-paper-ink">
            <span aria-hidden="true" className="mr-1 inline-block h-5 w-5 bg-contain align-middle"
              style={{ backgroundImage: `url(${UI_ART_ASSETS.mapPin})` }} />
            {currentNode.name[lang]}
          </span>
          <span className="shrink-0 font-ledger text-[10.5px] text-[#6d542d]">
            {lang === 'zh'
              ? `呼唤深度 ${currentNode.depthWildsCall}`
              : `Depth ${currentNode.depthWildsCall}`}
          </span>
        </div>
        <p className="font-prose text-xs leading-relaxed text-[#4a4237]">
          {currentNode.description[lang]}
        </p>

        {mapOutcome && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-[2px] border border-paper-ink/20 bg-paper-light/90 px-2.5 py-2 text-xs text-paper-ink"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="leading-relaxed">
                <RichProse text={mapOutcome.narrative[lang]} tone="light" />
              </p>
              {onDismissOutcome && (
                <button
                  type="button"
                  onClick={onDismissOutcome}
                  aria-label={lang === 'zh' ? '关闭操作反馈' : 'Dismiss action feedback'}
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[2px] border border-paper-ink/18 bg-[#ebe0ca] text-paper-ink hover:bg-[#dfd0b3]"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>
            {mapOutcome.badges.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {mapOutcome.badges.map((badge, i) => (
                  <span
                    key={`${badge.kind}-${i}`}
                    className={`rounded-[2px] border px-1.5 py-0.5 font-ledger text-[10px] font-medium ${
                      badge.tone === 'negative'
                        ? 'border-seal-crimson/40 bg-seal-crimson/10 text-[#7d2219]'
                        : badge.tone === 'amber'
                          ? 'border-gold-muted/45 bg-gold-base/20 text-[#5e461f]'
                          : 'border-paper-ink/20 bg-paper-aged text-[#2b241b]'
                    }`}
                  >
                    {badge.label[lang]}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Investigate & Rest Buttons (Ink + Pale Gold, zero heavy green) */}
        {isBusy && (
          <p className="font-ledger text-xs text-seal-crimson">
            {state.combat
              ? (lang === 'zh' ? '战斗中无法调查、休整或移动' : 'Cannot search, rest or move in combat')
              : (lang === 'zh' ? '正在处理行动，请稍候' : 'Resolving action, please wait')}
          </p>
        )}
        <div className="grid grid-cols-1 min-[330px]:grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isBusy || alreadyInvestigated || Boolean(investigateError)}
            title={investigateError?.[lang]}
            onClick={onInvestigate}
            className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-[2px] px-2.5 py-1.5 font-ledger text-[11px] font-semibold transition-colors ${
              alreadyInvestigated || investigateError || isBusy
                ? 'cursor-not-allowed border border-paper-ink/15 bg-[#dfd3ba] text-[#6d6559]'
                : 'cursor-pointer bg-paper-ink text-[#f4efe3] hover:bg-[#322d26]'
            }`}
          >
            <Search className="h-3.5 w-3.5" />
            <span>
              {alreadyInvestigated
                ? lang === 'zh'
                  ? '已调查'
                  : 'Searched'
                : investigateError
                  ? (lang === 'zh' ? '调查 · ' : 'Search · ') + investigateError[lang]
                  : lang === 'zh'
                    ? `调查 (${investigateDeltaText}体)`
                    : `Search (${investigateDeltaText})`}
            </span>
          </button>

          <button
            type="button"
            disabled={isBusy || isLowSanity}
            onClick={onRest}
            className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-[2px] border px-2.5 py-1.5 font-ledger text-[11px] font-semibold transition-colors cursor-pointer ${
              isLowSanity
                ? 'cursor-not-allowed border-[#6f5788]/35 bg-[#e2d9e8]/65 text-[#4d3961]'
                : 'border-[#8f713e]/55 bg-[#d9bf89] text-gold-ink hover:bg-[#cfa964]'
            }`}
          >
            {isLowSanity ? <Lock className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>
              {isLowSanity
                ? lang === 'zh'
                  ? '理智过低，无法睡眠'
                  : 'Sanity too low to rest'
                : lang === 'zh'
                  ? `休整 (+${restGain}体)`
                  : `Rest (+${restGain})`}
            </span>
          </button>
        </div>

        {/* Connected Routes */}
        <div className="border-t border-paper-ink/12 pt-2">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 font-ledger text-[10px] font-semibold text-paper-ink-muted">
            <span>{lang === 'zh' ? '可行进 / 折返路线：' : 'Connected Routes:'}</span>
            {moveError && <span className="text-seal-crimson">{moveError[lang]}</span>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {currentNode.connections.map((targetId) => {
              const target = MAP_NODES[targetId];
              const isBacktrack = state.visitedNodeIds.includes(targetId);
              const hasCorpse = world.corpses.some(
                (c) => c.nodeId === targetId && !c.looted && getAvailableCorpseItems(c).length > 0
              );
              return (
                <button
                  key={targetId}
                  type="button"
                  disabled={isBusy || Boolean(moveError)}
                  title={moveError?.[lang] ?? (state.combat ? (lang === 'zh' ? '战斗中无法移动' : 'Locked in combat') : undefined)}
                  onClick={() => onMoveNode(targetId)}
                  className="inline-flex min-h-[30px] items-center gap-1 rounded-[2px] border border-paper-ink/25 bg-paper-light/85 px-2 py-1 font-ledger text-[11px] font-medium text-paper-ink transition-colors hover:bg-[#dfc896] cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span>{target.name[lang]}</span>
                  <span className="text-[10px] text-paper-ink-muted">
                    {`(${
                      isBacktrack
                        ? lang === 'zh'
                          ? '折返'
                          : 'Back'
                        : lang === 'zh'
                          ? `呼唤${target.depthWildsCall}`
                          : `Wilds Call ${target.depthWildsCall}`
                    })`}
                  </span>
                  {hasCorpse && <Skull className="h-3 w-3 text-seal-crimson" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
});

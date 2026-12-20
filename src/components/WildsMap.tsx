import { AtlasViewport } from './AtlasViewport.tsx';
import { chartBorder, nodeRings, trails } from './InkStrokes.tsx';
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
  artworkVisible?: boolean;
  textOnlyMode?: boolean;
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
  artworkVisible = true,
  textOnlyMode = false,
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

  const known = (id: string) => id === currentNode.id || Boolean(world.chartedNodes[id]) || state.visitedNodeIds.includes(id);
  const hasRelics = (id: string) => world.corpses.some(
    c => c.nodeId === id && !c.looted && getAvailableCorpseItems(c).length > 0
  );

  return (
    <aside
      aria-label={copy.mapTitle}
      style={artworkVisible ? ({ '--grain': `url(${UI_ART_ASSETS.parchmentGrain})` } as React.CSSProperties) : undefined}
      data-compact={compact}
      data-artwork-visible={artworkVisible}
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
      {textOnlyMode ? (
        <p className="my-2 text-xs font-semibold">{lang === 'zh' ? `移动 ${moveDeltaText} 体力` : `Move ${moveDeltaText} Stam`}</p>
      ) : (
      <div className="relative my-2.5 overflow-hidden rounded-[2px] border border-paper-ink/20 bg-[#ebe0ca]/70">
        <AtlasViewport key={currentNode.id} lang={lang}>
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
              <stop offset="0%" stopColor="#ede0c5" stopOpacity="0.9" />
              <stop offset="55%" stopColor="#e6d7ba" stopOpacity="0.56" />
              <stop offset="100%" stopColor="#ebe0ca" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Hand-painted parchment world map terrain layer (omitted in Text-Only Mode so no map image loads) */}
          {artworkVisible && !mapArtFailed ? (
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

          {/* Topography is decorative. No metadata is attached to an unknown site. */}
          <path d="M41 2 Q34 11 40 18 T39 38 Q43 46 34 52 T30 71 Q24 83 10 93"
            stroke="#496976" strokeWidth=".7" opacity=".35" fill="none" />
          <path d={chartBorder} transform="scale(.1)" stroke="#614520" strokeWidth="2.5" opacity=".65" fill="none" />
          {MAP_NODE_LIST.map(node => (
            !known(node.id) && (
              <ellipse key={node.id} cx={node.xPercent} cy={node.yPercent}
                rx="22" ry="14" fill={`url(#${chart}MistCloud)`} />
            )
          ))}
          <g fill="none" transform="scale(.1)" strokeLinecap="round" pointerEvents="none">
            {trails.map(({ from, to, d }) => {
              const reachable = (from === currentNode.id && currentNode.connections.includes(to)) ||
                (to === currentNode.id && currentNode.connections.includes(from));
              const traced = known(from) && known(to);
              return (
                <g key={from + '-' + to}>
                  {reachable && <path d={d} stroke="#fff1cc" strokeWidth="12" opacity=".78" />}
                  <path d={d} stroke={reachable ? '#742e1a' : '#483425'}
                    opacity={reachable ? 1 : traced ? .76 : .34}
                    strokeWidth={reachable ? 6 : 4}
                    strokeDasharray={reachable ? '13 9 3 8' : traced ? '9 8' : '2 12'} />
                </g>
              );
            })}
          </g>
          {MAP_NODE_LIST.map(node => {
            const here = node.id === currentNode.id;
            const linked = currentNode.connections.includes(node.id);
            const explored = known(node.id);
            const named = (explored || linked) && (!isLowSanity || !!world.chartedNodes[node.id]);
            const actionable = linked && !isBusy && !moveError;
            const marked = explored && named;
            const special = marked && ['sanctuary','camp','ruins'].includes(node.type);
            const danger = marked && ['core','ridge'].includes(node.type);
            const color = here ? '#912718' : linked ? '#2c2118' : '#574432';
            const label = named ? node.name[lang] : '?';
            return (
              <g key={node.id} transform={`translate(${node.xPercent} ${node.yPercent})`}
                onClick={() => { if (actionable) onMoveNode(node.id); }}
                className={actionable ? 'atlas-route' : undefined}>
                <circle r="5" fill="transparent" />
                {(here || linked) && <path transform="translate(-3.4 -3.4) scale(.1)"
                  d={nodeRings[node.id]} stroke={color} strokeWidth={here ? 5 : 3}
                  fill="#f4e6c4" />}
                <circle r={here ? 2 : linked ? 1.8 : explored ? 1.65 : 1.3}
                  fill={here ? color : explored ? '#463120' : '#f6e9cc'}
                  stroke={explored ? '#fcf0cf' : color} strokeWidth=".52" />
                {here && <path d="M0 0 V-6 l4 1.1 -4 1.8" stroke={color} strokeWidth=".55" fill={color} />}
                {special && <path d="M-7 0l1.8-2 1.8 2-1.8 2Z" fill="#69481f" stroke="#fff3d0" strokeWidth=".35"/>}
                {danger && <path d="M-8 1l2-4 2 4Z" fill="#922714" stroke="#fff3d0" strokeWidth=".35"/>}
                {marked && hasRelics(node.id) && (
                  <Skull x={3} y={-4} width={5} height={5} fill="#fff0d3" stroke="#812319" strokeWidth="2.6" />
                )}
                <text y={here || linked ? 6.8 : 5.6} textAnchor="middle"
                  fontSize={lang === 'zh' ? 3.45 : 3.12} fontWeight={here || linked ? 800 : 600}
                  textLength={lang === 'en' && label.length > 12 ? (node.type === 'core' ? 38 : 23) : undefined}
                  lengthAdjust="spacingAndGlyphs" fill={color} stroke="#faedcf"
                  strokeWidth="1.25" paintOrder="stroke" strokeLinejoin="round">
                  {label}
                </text>
              </g>
            );
          })}
        </AtlasViewport>
        <div className="atlas-legend">
          <b>◎ {lang === 'zh' ? '当前' : 'Here'}</b>
          <span>○ {lang === 'zh' ? '可达' : 'Route'}</span>
          <span>● {lang === 'zh' ? '已探' : 'Known'}</span>
          <span>? {lang === 'zh' ? '未探' : 'Unknown'}</span>
          <span>◆ {lang === 'zh' ? '地标' : 'Site'}</span>
          <span>▲ {lang === 'zh' ? '险地' : 'Risk'}</span>
          <span><Skull size={13} /> {lang === 'zh' ? '遗体' : 'Corpse'}</span>
          <strong>{lang === 'zh' ? `移动 ${moveDeltaText} 体力` : `Move ${moveDeltaText} Stam`}</strong>
        </div>
      </div>

      )}

      {/* Current Node Summary, Map Feedback & Actions */}
      <div className="flex flex-col gap-2.5 border-t border-paper-ink/15 pt-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-display text-sm font-bold text-paper-ink">
            {artworkVisible && <span aria-hidden="true" className="mr-1 inline-block h-5 w-5 bg-contain align-middle"
              style={{ backgroundImage: `url(${UI_ART_ASSETS.mapPin})` }} />}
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
              const obscured = isLowSanity && !world.chartedNodes[targetId];
              // A bearing keeps hidden destinations distinguishable without revealing their names.
              const bearing = Math.round(Math.atan2(target.xPercent - currentNode.xPercent,
                currentNode.yPercent - target.yPercent) * 180 / Math.PI + 360) % 360;
              const hasCorpse = known(targetId) && !obscured && hasRelics(targetId);
              return (
                <button
                  key={targetId}
                  type="button"
                  disabled={isBusy || Boolean(moveError)}
                  title={moveError?.[lang] ?? (state.combat ? (lang === 'zh' ? '战斗中无法移动' : 'Locked in combat') : undefined)}
                  onClick={() => onMoveNode(targetId)}
                  className="inline-flex min-h-[30px] items-center gap-1 rounded-[2px] border border-paper-ink/25 bg-paper-light/85 px-2 py-1 font-ledger text-[11px] font-medium text-paper-ink transition-colors hover:bg-[#dfc896] cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span>{obscured ? '? · ' + bearing + '°' : target.name[lang]}</span>
                  <span className="text-[10px] text-paper-ink-muted">
                    {obscured ? '' : `(${
                      isBacktrack
                        ? lang === 'zh'
                          ? '折返'
                          : 'Back'
                        : lang === 'zh'
                          ? `呼唤${target.depthWildsCall}`
                          : `Wilds Call ${target.depthWildsCall}`
                    })`}
                  </span>
                  {hasCorpse && (textOnlyMode ? (lang === 'zh' ? '遗体' : 'Corpse') : <Skull className="h-3 w-3 text-seal-crimson" />)}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
});

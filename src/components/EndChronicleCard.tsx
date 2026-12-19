import { useState } from 'react';
import { Copy, Check, RotateCcw, RefreshCw, Skull, Flame } from 'lucide-react';
import { APP_VERSION } from '../game/config.ts';
import { ITEMS_CATALOG } from '../game/data/items.ts';
import { MAP_NODES } from '../game/data/map.ts';
import type { GameState, Language, WorldHistory } from '../game/types.ts';
import { RichProse, SceneArtwork } from './SceneArtwork.tsx';

interface EndChronicleCardProps {
  lang: Language;
  state: GameState;
  world: WorldHistory;
  chronicleLoading: boolean;
  chronicleError: string | null;
  onRetryChronicle: () => void;
  onPlayAgain: () => void;
}

export function EndChronicleCard({
  lang,
  state,
  world,
  chronicleLoading,
  chronicleError,
  onRetryChronicle,
  onPlayAgain,
}: EndChronicleCardProps) {
  const [copied, setCopied] = useState(false);

  const isVictory = state.phase === 'VICTORY';
  const isDevoured = state.ending === 'DEVOURED_BY_WILDS';

  const heading = isVictory
    ? state.ending === 'VICTORY_COVENANT'
      ? lang === 'zh'
        ? '永夜契约 · 与荒野同生'
        : 'Covenant with the Wilds'
      : state.ending === 'VICTORY_DAWN_WARDEN'
        ? lang === 'zh'
          ? '破晓守望 · 秩序归位'
          : 'Dawn Warden · Order Restored'
        : state.ending === 'VICTORY_VERDANT_CYCLE'
          ? lang === 'zh'
            ? '翠影循环 · 荒野共鸣'
            : 'Verdant Cycle · Wilds Resonance'
          : state.ending === 'VICTORY_ABYSSAL_SOVEREIGN'
            ? lang === 'zh'
              ? '深渊王座 · 暗影统御'
              : 'Abyssal Sovereign · Crown of Shadows'
            : state.ending === 'VICTORY_ASHEN_LONER'
              ? lang === 'zh'
                ? '灰烬孤行 · 破核归途'
                : 'Ashen Loner · Shattered Core'
              : lang === 'zh'
                ? '烽火撤离 · 生还者'
                : 'Evacuated at the Watchtower'
    : isDevoured
      ? lang === 'zh'
        ? '特殊终局 · 被荒野吞噬'
        : 'Devoured by the Wilds'
      : lang === 'zh'
        ? '陨落于低语荒野'
        : 'Fallen in the Wilds';

  const currentNodeName = MAP_NODES[state.currentNodeId]?.name[lang] ?? state.currentNodeId;

  const handleCopyShare = async () => {
    const cardText =
      lang === 'zh'
        ? `低语荒野 ${APP_VERSION}（第${state.generation}代 ${state.origin.name.zh}）— ${heading}\n抵达：${currentNodeName} · 回合 ${state.turn} · 金币 ${state.gold}\n「${state.chronicle ?? ''}」`
        : `Whispering Wilds ${APP_VERSION} (Gen ${state.generation} ${state.origin.name.en}) — ${heading}\nLocation: ${currentNodeName} · Turns ${state.turn} · Gold ${state.gold}\n"${state.chronicle ?? ''}"`;
    try {
      await navigator.clipboard.writeText(cardText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // 忽略剪贴板受限
    }
  };

  return (
    <div className="animate-card-reveal flex flex-col gap-4 px-5 py-5">
      <SceneArtwork artKey={isVictory ? 'beacon' : 'blizzard'} compact />

      <div className="text-center">
        <p className="font-ledger text-[11px] font-semibold tracking-wide text-[#a85412]">
          {lang === 'zh'
            ? `第 ${state.generation} 代 · ${state.origin.name.zh}`
            : `Generation ${state.generation} · ${state.origin.name.en}`}
        </p>
        <h2 className="mt-1 flex items-center justify-center gap-2 font-display text-2xl font-bold text-[#241911]">
          {isVictory ? <Flame className="h-5 w-5 text-[#a85412]" /> : <Skull className="h-5 w-5 text-[#8f2424]" />}
          <span>{heading}</span>
        </h2>
        {state.lastOutcome && (
          <p className="mt-2 text-sm leading-relaxed text-[#3e2e21]">
            <RichProse text={state.lastOutcome.narrative[lang]} />
          </p>
        )}
      </div>

      {/* 遗体与跨周目继承反馈 */}
      {!isVictory && (
        <div
          className={`rounded-[4px] border p-3 text-xs ${
            isDevoured
              ? 'border-[#8f2424]/45 bg-[#8f2424]/10 text-[#7d1b1b]'
              : 'border-[#241911]/18 bg-[#ebe0c5]/80 text-[#35261a]'
          }`}
        >
          {isDevoured ? (
            <p className="font-medium">
              {lang === 'zh'
                ? '你没有留下遗体或随身物品。下一代仍会继承已测绘的地图和唯一 NPC 的死亡记录。'
                : 'Devoured by the Wilds: No corpse or retained items were left behind. Charted nodes and slain unique NPCs still persist.'}
            </p>
          ) : state.generatedCorpse ? (
            <div>
              <p className="font-semibold text-[#241911]">
                {lang === 'zh'
                  ? `已在【${currentNodeName}】留下未知遗体（后续角色探索至此可拾取遗留物）：`
                  : `Unknown Corpse left at [${currentNodeName}]:`}
              </p>
              <p className="mt-1 font-ledger text-[11px] text-[#4b392a]">
                {state.generatedCorpse.items.length > 0
                  ? state.generatedCorpse.items.map((item) => {
                      const id = typeof item === 'string' ? item : item.itemId;
                      return ITEMS_CATALOG[id].name[lang];
                    }).join(' · ')
                  : lang === 'zh'
                    ? '随身行囊空空，未留下物品。'
                    : 'No items retained.'}
              </p>
            </div>
          ) : null}
        </div>
      )}

      {/* 幸存者纪事 */}
      <div className="rounded-[4px] border border-[#241911]/18 bg-[#f7efdc] p-4">
        <div className="grid grid-cols-3 divide-x divide-[#241911]/12 border-b border-[#241911]/12 pb-3 text-center">
          <div>
            <div className="font-ledger text-[10px] text-[#65503e]">{lang === 'zh' ? '终局位置' : 'Location'}</div>
            <div className="mt-0.5 font-ledger text-xs font-semibold text-[#241911]">{currentNodeName}</div>
          </div>
          <div>
            <div className="font-ledger text-[10px] text-[#65503e]">{lang === 'zh' ? '经历回合' : 'Turns'}</div>
            <div className="mt-0.5 font-ledger text-sm font-semibold text-[#241911]">{state.turn}</div>
          </div>
          <div>
            <div className="font-ledger text-[10px] text-[#65503e]">{lang === 'zh' ? '世界已测绘' : 'Charted'}</div>
            <div className="mt-0.5 font-ledger text-sm font-semibold text-[#a85412]">
              {Object.keys(world.chartedNodes).length}/14
            </div>
          </div>
        </div>

        <div className="mt-3">
          <div className="font-ledger text-[10px] font-semibold tracking-wide text-[#65503e]">
            {lang === 'zh' ? '幸存者纪事' : 'Survivor Chronicle'}
          </div>
          {chronicleLoading ? (
            <p className="mt-1.5 text-sm italic text-[#65503e]">
              {lang === 'zh' ? '正在铭刻荒野纪事…' : 'Inscribing chronicle...'}
            </p>
          ) : state.chronicle ? (
            <p className="mt-1.5 text-[14px] italic leading-relaxed text-[#241911]">
              “{state.chronicle}”
            </p>
          ) : (
            <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-[#8f2424]">
              <span>{chronicleError}</span>
              <button
                type="button"
                onClick={onRetryChronicle}
                className="inline-flex items-center gap-1 rounded-[3px] border border-[#241911]/20 bg-[#efe4ca] px-2 py-1 font-ledger text-[11px] text-[#241911]"
              >
                <RefreshCw className="h-3 w-3" />
                <span>{lang === 'zh' ? '重试' : 'Retry'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 下周目继承开局 */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={handleCopyShare}
          className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[4px] border border-[#241911]/25 bg-[#ece0c2] px-4 py-2.5 font-ledger text-xs font-semibold text-[#241911] hover:bg-[#e1d1aa]"
        >
          {copied ? <Check className="h-4 w-4 text-[#285935]" /> : <Copy className="h-4 w-4 text-[#65503e]" />}
          <span>{copied ? (lang === 'zh' ? '已复制战报' : 'Copied') : lang === 'zh' ? '复制战报卡片' : 'Copy Card'}</span>
        </button>

        <button
          type="button"
          onClick={onPlayAgain}
          className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[4px] bg-[#a85412] px-4 py-2.5 font-display text-sm font-semibold text-[#fdf8ec] hover:bg-[#8b430d]"
        >
          <RotateCcw className="h-4 w-4" />
          <span>
            {lang === 'zh'
              ? `继承世界历史·第 ${world.generation} 代启程`
              : `Next Generation (Gen ${world.generation})`}
          </span>
        </button>
      </div>
    </div>
  );
}

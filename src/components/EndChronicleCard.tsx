import { useEffect, useState } from 'react';
import { Copy, Check, RotateCcw, RefreshCw, Skull, Flame, ScrollText } from 'lucide-react';
import { resolveEndingArtKey } from '../assets/art/manifest.ts';
import { APP_VERSION } from '../game/config.ts';
import { ITEMS_CATALOG } from '../game/data/items.ts';
import { MAP_NODES } from '../game/data/map.ts';
import type { GameState, Language, WorldHistory } from '../game/types.ts';
import { InkDivider } from './InkPrimitives.tsx';
import { RichProse, SceneArtwork } from './SceneArtwork.tsx';

interface EndChronicleCardProps {
  lang: Language;
  state: GameState;
  world: WorldHistory;
  chronicleLoading: boolean;
  chronicleError: string | null;
  onRetryChronicle: () => void;
  onPlayAgain: () => void;
  artworkVisible?: boolean;
  animationsEnabled?: boolean;
  showDeathTransition?: boolean;
}

export function EndChronicleCard({
  lang,
  state,
  world,
  chronicleLoading,
  chronicleError,
  onRetryChronicle,
  onPlayAgain,
  artworkVisible = true,
  animationsEnabled = true,
  showDeathTransition = false,
}: EndChronicleCardProps) {
  const [copied, setCopied] = useState(false);
  const [deathVeilVisible, setDeathVeilVisible] = useState(
    () => showDeathTransition && animationsEnabled && state.phase === 'GAME_OVER'
  );

  useEffect(() => {
    if (!deathVeilVisible) return;
    const timer = window.setTimeout(() => setDeathVeilVisible(false), 480);
    const skip = () => setDeathVeilVisible(false);
    window.addEventListener('keydown', skip, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', skip);
    };
  }, [deathVeilVisible]);

  const isVictory = state.phase === 'VICTORY';
  const isDevoured = state.ending === 'DEVOURED_BY_WILDS';

  const endingTag = isVictory
    ? state.ending === 'VICTORY_COVENANT'
      ? { zh: '结局 · 永夜契约', en: 'Ending · Covenant' }
      : state.ending === 'VICTORY_DAWN_WARDEN'
        ? { zh: '结局 · 破晓守望', en: 'Ending · Dawn Warden' }
        : state.ending === 'VICTORY_VERDANT_CYCLE'
          ? { zh: '结局 · 翠影循环', en: 'Ending · Verdant Cycle' }
          : state.ending === 'VICTORY_ABYSSAL_SOVEREIGN'
            ? { zh: '结局 · 深渊王座', en: 'Ending · Abyssal Sovereign' }
            : state.ending === 'VICTORY_ASHEN_LONER'
              ? { zh: '结局 · 灰烬孤行', en: 'Ending · Ashen Loner' }
              : { zh: '结局 · 烽火生还', en: 'Ending · Watchtower Escape' }
    : isDevoured
      ? { zh: '特殊终局 · 荒野吞噬', en: 'Special End · Devoured' }
      : { zh: '终局 · 荒野陨落', en: 'End · Fallen Traveler' };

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
    <div data-ending={state.ending} className="last-leaf relative animate-ink-reveal flex flex-col bg-[#161411] text-[#f3ece0]">
      {/* Skippable non-blocking death transition veil (save already committed) */}
      {deathVeilVisible && animationsEnabled && (
        <button
          type="button"
          onClick={() => setDeathVeilVisible(false)}
          aria-label={lang === 'zh' ? '跳过终局过渡' : 'Skip death transition'}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0d0a0a]/82 px-6 text-center cursor-pointer"
        >
          <Skull className="h-7 w-7 text-[#c75c4f]" aria-hidden="true" />
          <span className="mt-2 font-display text-lg tracking-[0.18em] text-paper-light">
            {lang === 'zh' ? '风雪吞没了最后的足迹' : 'The snow claims the final step'}
          </span>
          <span className="mt-2 font-ledger text-[11px] text-mist-mid">
            {lang === 'zh' ? '点击或按任意键立即跳过' : 'Click or press any key to skip'}
          </span>
        </button>
      )}

      {/* 终局卷首插画（纯文字模式自动隐藏并回收空间） */}
      <div className="relative overflow-hidden border-b border-gold-base/20">
        {artworkVisible && (
          <SceneArtwork artKey={resolveEndingArtKey(state.ending, isVictory)} lang={lang} hero />
        )}
        <div
          className={`relative z-10 px-5 pb-5 text-center sm:px-8 ${
            artworkVisible ? '-mt-12 sm:-mt-16' : 'pt-6'
          }`}
        >
          <div className="inline-flex items-center gap-1.5 rounded-[2px] border border-gold-base/35 bg-[#14120f]/90 px-2.5 py-0.5 font-ledger text-[10.5px] tracking-[0.12em] text-gold-bright">
            <span>{endingTag[lang]}</span>
            <span>·</span>
            <span>
              {lang === 'zh'
                ? `第 ${state.generation} 代 · ${state.origin.name.zh}`
                : `Gen ${state.generation} · ${state.origin.name.en}`}
            </span>
          </div>
          <h2 className="mt-2 flex items-center justify-center gap-2 font-display text-2xl font-bold tracking-wide text-paper-light sm:text-3xl">
            {isVictory ? (
              <Flame className="h-5 w-5 text-gold-bright" />
            ) : (
              <Skull className="h-5 w-5 text-[#d46960]" />
            )}
            <span>{heading}</span>
          </h2>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-[780px] flex-col gap-5 px-5 py-6 sm:px-8">
        {state.lastOutcome && (
          <p className="text-center text-[14.5px] leading-relaxed text-mist-light">
            <RichProse text={state.lastOutcome.narrative[lang]} tone="dark" />
          </p>
        )}

        {/* 遗体与跨周目继承反馈 */}
        {!isVictory && (
          <div
            className={`rounded-[2px] border p-3.5 text-xs ${
              isDevoured
                ? 'border-[#b4433a]/50 bg-[#261614] text-[#f0c0bb]'
                : 'border-gold-base/25 bg-[#1d1a16] text-mist-light'
            }`}
          >
            {isDevoured ? (
              <p className="leading-relaxed">
                {lang === 'zh'
                  ? '你没有留下遗体或随身物品。下一代仍会继承已测绘的地图和唯一 NPC 的死亡记录。'
                  : 'Devoured by the Wilds: No corpse or retained items were left behind. Charted nodes and slain unique NPCs still persist.'}
              </p>
            ) : state.generatedCorpse ? (
              <div>
                <p className="font-display text-sm font-semibold text-[#f3ece0]">
                  {lang === 'zh'
                    ? `已在【${currentNodeName}】留下未知遗体（后续旅人探索至此可拾取遗留物）：`
                    : `Unknown Corpse left at [${currentNodeName}]:`}
                </p>
                <p className={state.generatedCorpse.items.length ? 'relic-name mt-1.5' : 'mt-1.5 font-ledger text-xs text-gold-base'}>
                  {state.generatedCorpse.items.length > 0
                    ? state.generatedCorpse.items
                        .map((item) => {
                          const id = typeof item === 'string' ? item : item.itemId;
                          return ITEMS_CATALOG[id].name[lang];
                        })
                        .join(' · ')
                    : lang === 'zh'
                      ? '随身行囊空空，未留下物品。'
                      : 'No items retained.'}
                </p>
              </div>
            ) : null}
          </div>
        )}

        {/* 幸存者纪事卷轴 */}
        <section className="rounded-[2px] border border-gold-base/28 bg-[#1c1915] p-5">
          <div className="grid grid-cols-3 divide-x divide-[#c9a66b]/18 pb-4 text-center">
            <div className="px-2">
              <div className="font-ledger text-[10.5px] text-mist-mid">
                {lang === 'zh' ? '终局位置' : 'Location'}
              </div>
              <div className="mt-1 font-display text-sm font-semibold text-[#f3ece0]">
                {currentNodeName}
              </div>
            </div>
            <div className="px-2">
              <div className="font-ledger text-[10.5px] text-mist-mid">
                {lang === 'zh' ? '经历回合' : 'Turns'}
              </div>
              <div className="mt-1 font-ledger text-base font-bold text-[#f3ece0]">
                {state.turn}
              </div>
            </div>
            <div className="px-2">
              <div className="font-ledger text-[10.5px] text-mist-mid">
                {lang === 'zh' ? '世界已测绘' : 'Charted'}
              </div>
              <div className="mt-1 font-ledger text-base font-bold text-gold-bright">
                {Object.keys(world.chartedNodes).length}/14
              </div>
            </div>
          </div>

          <InkDivider artworkVisible={artworkVisible} className="mb-4" />

          <div>
            <div className="flex items-center gap-1.5 font-ledger text-[11px] font-semibold tracking-[0.12em] text-gold-base">
              <ScrollText className="h-3.5 w-3.5" />
              <span>{lang === 'zh' ? '幸存者纪事' : 'Survivor Chronicle'}</span>
            </div>
            {chronicleLoading ? (
              <p className="mt-2 text-sm italic text-mist-mid">
                {lang === 'zh' ? '正在铭刻荒野纪事…' : 'Inscribing chronicle...'}
              </p>
            ) : state.chronicle ? (
              <p className="mt-2 font-display text-[15px] italic leading-relaxed text-[#f3ece0]">
                “{state.chronicle}”
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#e2857b]">
                <span>{chronicleError}</span>
                <button
                  type="button"
                  onClick={onRetryChronicle}
                  className="inline-flex items-center gap-1 rounded-[2px] border border-gold-base/30 bg-[#24201a] px-2.5 py-1 font-ledger text-[11px] text-[#f3ece0] hover:border-gold-base/60"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>{lang === 'zh' ? '重试' : 'Retry'}</span>
                </button>
              </div>
            )}
          </div>
        </section>

        {/* 下周目继承操作 */}
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={handleCopyShare}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[2px] border border-gold-base/35 bg-ink-panel px-4 py-2.5 font-ledger text-xs font-semibold text-[#e7dfd1] transition-colors hover:border-gold-base/65 hover:bg-[#27231d]"
          >
            {copied ? (
              <Check className="h-4 w-4 text-gold-bright" />
            ) : (
              <Copy className="h-4 w-4 text-gold-base" />
            )}
            <span>
              {copied
                ? lang === 'zh'
                  ? '已复制战报'
                  : 'Copied'
                : lang === 'zh'
                  ? '复制战报卡片'
                  : 'Copy Card'}
            </span>
          </button>

          <button
            type="button"
            onClick={onPlayAgain}
            className="ink-choice-row ink-choice-row-featured flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[2px] px-4 py-2.5 font-display text-sm font-bold transition-opacity hover:opacity-95"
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
    </div>
  );
}

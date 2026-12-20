import { UI_ART_ASSETS } from '../assets/art/manifest.ts';
import { InkMark } from './InkStrokes.tsx';
import { BookOpen, Compass, History, Skull, Sparkles } from 'lucide-react';
import { MAP_NODES, MAP_NODE_LIST } from '../game/data/map.ts';
import { NPCS_CATALOG } from '../game/data/npcs.ts';
import { buildCrossRunRelationSummary } from '../game/crossRunSummary.ts';
import { getAvailableCorpseItems } from '../game/events/worldRelations.ts';
import type { GameState, Language, WorldHistory } from '../game/types.ts';
import { InkSectionHeader } from './InkPrimitives.tsx';

const ENDING_LABELS: Record<string, { zh: string; en: string }> = {
  VICTORY_BEACON: { zh: '守望烽火 · 撤离生还', en: 'Rescue Beacon · Evacuated' },
  VICTORY_COVENANT: { zh: '荒野契约 · 融入低语', en: 'Wilds Covenant' },
  VICTORY_DAWN_WARDEN: { zh: '破晓守望者', en: 'Dawn Warden' },
  VICTORY_VERDANT_CYCLE: { zh: '苍翠轮回', en: 'Verdant Cycle' },
  VICTORY_ABYSSAL_SOVEREIGN: { zh: '深渊主宰', en: 'Abyssal Sovereign' },
  VICTORY_ASHEN_LONER: { zh: '灰烬独行者', en: 'Ashen Loner' },
  DEATH_NORMAL: { zh: '风雪陨落（留存遗体）', en: 'Fallen in the Snow' },
  DEVOURED_BY_WILDS: { zh: '被荒野吞噬', en: 'Devoured by the Wilds' },
};

function formatEndingLabel(ending: string | null | undefined, lang: Language): string {
  if (ending) {
    const mapped = ENDING_LABELS[ending];
    if (mapped) return mapped[lang];
  }
  return lang === 'zh' ? '荒野终章' : 'Expedition Ended';
}

interface ChronicleTabProps {
  lang: Language;
  state: GameState;
  world: WorldHistory;
}

export function ChronicleTab({ lang, state, world }: ChronicleTabProps) {
  const relationSummary = buildCrossRunRelationSummary(world, state.generation);
  const chartedCount = Object.keys(world.chartedNodes).length;
  const activeCorpses = world.corpses.filter(
    (c) => !c.looted && getAvailableCorpseItems(c).length > 0
  ).length;

  return (
    <div className="animate-ink-reveal flex flex-col gap-5 p-4 sm:p-5 text-paper-warm">
      <InkSectionHeader
        title={lang === 'zh' ? '荒野编年史' : 'Wilds Chronicle'}
        subtitle={
          lang === 'zh'
            ? '跨代探索者的遗迹、前代遗体、世界回响与本局铭记。'
            : 'Cross-generation records, fallen traveler remains, world echoes & current deeds.'
        }
      />

      {/* World Summary Metrics */}
      <div className="archive-index grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-[2px] border border-gold-base/22 bg-[#1a1815] p-3">
          <div className="font-ledger text-[10.5px] text-mist-mid">
            {lang === 'zh' ? '当前世代' : 'Generation'}
          </div>
          <div className="mt-0.5 font-ledger text-lg font-bold text-gold-bright">
            {lang === 'zh' ? `第 ${state.generation} 代` : `Gen ${state.generation}`}
          </div>
        </div>
        <div className="rounded-[2px] border border-paper-warm/14 bg-[#1a1815] p-3">
          <div className="flex items-center gap-1 font-ledger text-[10.5px] text-mist-mid">
            <Compass className="h-3 w-3 text-gold-base" />
            <span>{lang === 'zh' ? '已测绘节点' : 'Charted'}</span>
          </div>
          <div className="mt-0.5 font-ledger text-lg font-bold text-paper-light">
            {chartedCount}/{MAP_NODE_LIST.length}
          </div>
        </div>
        <div className="rounded-[2px] border border-paper-warm/14 bg-[#1a1815] p-3">
          <div className="flex items-center gap-1 font-ledger text-[10.5px] text-mist-mid">
            <Skull className="h-3 w-3 text-[#cf6a5d]" />
            <span>{lang === 'zh' ? '未拾遗体' : 'Unlooted Corpses'}</span>
          </div>
          <div className="mt-0.5 font-ledger text-lg font-bold text-paper-light">
            {activeCorpses}
          </div>
        </div>
        <div className="rounded-[2px] border border-paper-warm/14 bg-[#1a1815] p-3">
          <div className="font-ledger text-[10.5px] text-mist-mid">
            {lang === 'zh' ? '历史恶名值' : 'Notoriety'}
          </div>
          <div className="mt-0.5 font-ledger text-lg font-bold text-paper-light">
            {world.historicalNotoriety}
          </div>
        </div>
      </div>

      {/* Slain Unique NPCs */}
      {world.slainUniqueNpcIds.length > 0 && (
        <div className="rounded-[2px] border border-vital-hp/35 bg-seal-crimson/14 px-3.5 py-2.5 text-xs text-[#f0b4ac]">
          <span className="font-semibold">
            {lang === 'zh' ? '已永久陨落的唯一人物：' : 'Permanently Slain Unique NPCs: '}
          </span>
          <span>
            {world.slainUniqueNpcIds
              .map((id) => NPCS_CATALOG[id]?.name[lang] ?? id)
              .join(lang === 'zh' ? '、' : ', ')}
          </span>
        </div>
      )}

      {/* 1. Explorer Corpses */}
      <section className="flex flex-col gap-2">
        <h3 className="flex items-center gap-1.5 border-b border-gold-base/20 pb-1.5 font-display text-sm font-semibold text-gold-bright">
          <Skull className="h-4 w-4 text-[#cf6a5d]" />
          <span>{lang === 'zh' ? '荒野中的前代遗体' : 'Fallen Explorer Remains'}</span>
        </h3>
        {world.corpses.length === 0 ? (
          <p className="font-prose text-xs italic text-mist-mid">
            {lang === 'zh' ? '风雪尚未掩埋任何前代旅人的遗骸。' : 'No fallen traveler remains recorded yet.'}
          </p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {world.corpses.map((c) => {
              const availableItems = c.looted ? [] : getAvailableCorpseItems(c);
              const hasRelics = !c.looted && availableItems.length > 0;
              return (
                <div
                  key={c.id} data-hand={c.generation % 3} data-relics={hasRelics}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[2px] border border-paper-warm/12 bg-[#1a1815] px-3 py-2 text-xs"
                >
                  <div className="text-[#e8e1d5]">
                    <span className="font-display font-medium text-paper-light">
                      {lang === 'zh'
                        ? `第 ${c.generation} 代 · ${c.originName.zh}`
                        : `Gen ${c.generation} · ${c.originName.en}`}
                    </span>
                    <span className="mx-1.5 text-mist-dim">·</span>
                    <span className="text-gold-bright">
                      {MAP_NODES[c.nodeId]?.name[lang] ?? c.nodeId}
                    </span>
                  </div>
                  <span
                    className={`font-ledger text-[11px] ${
                      hasRelics ? 'text-[#e8a39a]' : 'text-[#7a746a]'
                    }`}
                  >
                    {c.looted
                      ? lang === 'zh'
                        ? '已搜刮'
                        : 'Looted'
                      : availableItems.length === 0
                        ? lang === 'zh'
                          ? '遗物已散失'
                          : 'No relics left'
                        : lang === 'zh'
                          ? `留存 ${availableItems.length} 件遗物`
                          : `${availableItems.length} relics`}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. Cross-Run Relations, Boons & World Echoes */}
      {(relationSummary.entries.length > 0 ||
        relationSummary.worldMarks.length > 0 ||
        relationSummary.caravanTrustCount > 0 ||
        relationSummary.caravanWanted ||
        relationSummary.ravenGrudge) && (
        <section className="flex flex-col gap-2">
          <h3 className="flex items-center gap-1.5 border-b border-gold-base/20 pb-1.5 font-display text-sm font-semibold text-gold-bright">
            <Sparkles className="h-4 w-4 text-gold-base" />
            <span>
              {lang === 'zh'
                ? '跨周目关系、馈赠与世界印记'
                : 'Cross-Run Relations, Boons & World Echoes'}
            </span>
          </h3>
          <div className="rounded-[2px] border border-paper-warm/12 bg-[#1a1815] p-3.5 flex flex-col gap-2.5">
            <div className="flex flex-wrap gap-1.5 font-ledger text-[11px]">
              {relationSummary.caravanTrustCount > 0 && (
                <span className="rounded-[2px] border border-gold-base/40 bg-gold-base/14 px-2 py-0.5 text-[#e5cb96]">
                  {lang === 'zh'
                    ? `商路信任累积：${relationSummary.caravanTrustCount}`
                    : `Caravan Trust: ${relationSummary.caravanTrustCount}`}
                </span>
              )}
              {relationSummary.caravanWanted && (
                <span className="rounded-[2px] border border-vital-hp/45 bg-seal-crimson/18 px-2 py-0.5 text-[#f0b4ac]">
                  {lang === 'zh' ? '商队通缉生效中' : 'Caravan Wanted'}
                </span>
              )}
              {relationSummary.ravenGrudge && (
                <span className="rounded-[2px] border border-vital-hp/45 bg-seal-crimson/18 px-2 py-0.5 text-[#f0b4ac]">
                  {lang === 'zh' ? '渡鸦记仇生效中' : 'Raven Grudge'}
                </span>
              )}
            </div>

            {relationSummary.entries.length > 0 && (
              <ul className="flex flex-col gap-1 text-xs">
                {relationSummary.entries.map((entry) => (
                  <li
                    key={`${entry.kind}-${entry.generation}`}
                    className={
                      entry.status === 'consumed'
                        ? 'text-[#7a746a]'
                        : entry.status === 'active_now'
                          ? 'font-medium text-gold-bright'
                          : 'text-mist-light'
                    }
                  >
                    · {entry.label[lang]}
                  </li>
                ))}
              </ul>
            )}

            {relationSummary.worldMarks.length > 0 && (
              <ul className="flex flex-col gap-1 border-t border-paper-warm/10 pt-2 text-xs">
                {relationSummary.worldMarks.map((mark) => (
                  <li key={mark.flag} className="text-[#d4c3e8]">
                    ✦ {mark.label[lang]}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* 3. Past Runs Archive */}
      <section className="flex flex-col gap-2">
        <h3 className="flex items-center gap-1.5 border-b border-gold-base/20 pb-1.5 font-display text-sm font-semibold text-gold-bright">
          <History className="h-4 w-4 text-gold-base" />
          <span>{lang === 'zh' ? '历代远征纪要' : 'Past Expeditions'}</span>
        </h3>
        {world.pastRuns.length === 0 ? (
          <p className="font-prose text-xs italic text-mist-mid">
            {lang === 'zh' ? '你正书写第一代旅人的开篇。' : 'You are writing the first generation.'}
          </p>
        ) : (
          <div className="archive-roll" style={{ '--archive-grain': 'url(' + UI_ART_ASSETS.parchmentGrain + ')' } as React.CSSProperties}>
            {world.pastRuns
              .slice()
              .reverse()
              .map((r) => (
                <div
                  key={r.generation} data-hand={r.generation % 3}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"
                >
                  <div>
                    <span className="font-display font-semibold">
                      {lang === 'zh'
                        ? `第 ${r.generation} 代 · ${r.originName.zh}`
                        : `Gen ${r.generation} · ${r.originName.en}`}
                    </span>
                    <span className="mx-1.5 text-mist-dim">·</span>
                    <span>{r.deepestNodeName[lang]}</span>
                    <span className="ml-2 text-xs">{lang === 'zh' ? r.turns + ' 回合' : r.turns + ' turns'}</span>
                  </div>
                  <span className="marginal-note">{formatEndingLabel(r.ending, lang)}<InkMark kind="line" /></span>
                  {r.notableDeed?.[lang] && <p className="archive-deed">{r.notableDeed[lang]}</p>}
                </div>
              ))}
          </div>
        )}
      </section>

      {/* 4. Current Run Memory */}
      <section className="flex flex-col gap-2">
        <h3 className="flex items-center gap-1.5 border-b border-gold-base/20 pb-1.5 font-display text-sm font-semibold text-gold-bright">
          <BookOpen className="h-4 w-4 text-gold-base" />
          <span>{lang === 'zh' ? '本局已铭记事件' : 'Current Run Memory'}</span>
        </h3>
        {state.worldMemory.length === 0 ? (
          <p className="font-prose text-xs italic text-mist-mid">
            {lang === 'zh' ? '雪地尚无足迹，荒野还未记住你的名字。' : 'No deeds recorded yet.'}
          </p>
        ) : (
          <ul className="archive-memory flex flex-col gap-1.5 text-xs">
            {state.worldMemory.map((m) => (
              <li
                key={m.flag}
                className="flex items-center justify-between gap-2 rounded-[2px] border border-paper-warm/12 bg-[#1a1815] px-3 py-2"
              >
                <span className="font-prose text-[#e8e1d5]">{m.label[lang]}</span>
                <span className="font-ledger text-[10.5px] text-mist-mid">T{m.turn}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

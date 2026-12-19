import { BookOpen, Compass, History, Skull, Sparkles } from 'lucide-react';
import { MAP_NODES, MAP_NODE_LIST } from '../game/data/map.ts';
import { NPCS_CATALOG } from '../game/data/npcs.ts';
import { buildCrossRunRelationSummary } from '../game/crossRunSummary.ts';
import type { GameState, Language, WorldHistory } from '../game/types.ts';
import { InkSectionHeader } from './InkPrimitives.tsx';

interface ChronicleTabProps {
  lang: Language;
  state: GameState;
  world: WorldHistory;
}

export function ChronicleTab({ lang, state, world }: ChronicleTabProps) {
  const relationSummary = buildCrossRunRelationSummary(world, state.generation);
  const chartedCount = Object.keys(world.chartedNodes).length;
  const activeCorpses = world.corpses.filter((c) => !c.looted && c.items.length > 0).length;

  return (
    <div className="animate-ink-reveal flex flex-col gap-5 p-4 sm:p-5 text-[#f3ede0]">
      <InkSectionHeader
        title={lang === 'zh' ? '荒野编年史' : 'Wilds Chronicle'}
        subtitle={
          lang === 'zh'
            ? '跨代探索者的遗迹、前代遗体、世界回响与本局铭记。'
            : 'Cross-generation records, fallen traveler remains, world echoes & current deeds.'
        }
      />

      {/* World Summary Metrics */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-[2px] border border-[#c9a66b]/22 bg-[#1a1815] p-3">
          <div className="font-ledger text-[10.5px] text-[#9d9689]">
            {lang === 'zh' ? '当前世代' : 'Generation'}
          </div>
          <div className="mt-0.5 font-ledger text-lg font-bold text-[#e0c389]">
            {lang === 'zh' ? `第 ${state.generation} 代` : `Gen ${state.generation}`}
          </div>
        </div>
        <div className="rounded-[2px] border border-[#f3ede0]/14 bg-[#1a1815] p-3">
          <div className="flex items-center gap-1 font-ledger text-[10.5px] text-[#9d9689]">
            <Compass className="h-3 w-3 text-[#c9a66b]" />
            <span>{lang === 'zh' ? '已测绘节点' : 'Charted'}</span>
          </div>
          <div className="mt-0.5 font-ledger text-lg font-bold text-[#f6f1e6]">
            {chartedCount}/{MAP_NODE_LIST.length}
          </div>
        </div>
        <div className="rounded-[2px] border border-[#f3ede0]/14 bg-[#1a1815] p-3">
          <div className="flex items-center gap-1 font-ledger text-[10.5px] text-[#9d9689]">
            <Skull className="h-3 w-3 text-[#cf6a5d]" />
            <span>{lang === 'zh' ? '未拾遗体' : 'Unlooted Corpses'}</span>
          </div>
          <div className="mt-0.5 font-ledger text-lg font-bold text-[#f6f1e6]">
            {activeCorpses}
          </div>
        </div>
        <div className="rounded-[2px] border border-[#f3ede0]/14 bg-[#1a1815] p-3">
          <div className="font-ledger text-[10.5px] text-[#9d9689]">
            {lang === 'zh' ? '历史恶名值' : 'Notoriety'}
          </div>
          <div className="mt-0.5 font-ledger text-lg font-bold text-[#f6f1e6]">
            {world.historicalNotoriety}
          </div>
        </div>
      </div>

      {/* Slain Unique NPCs */}
      {world.slainUniqueNpcIds.length > 0 && (
        <div className="rounded-[2px] border border-[#b54a3d]/35 bg-[#9a342a]/14 px-3.5 py-2.5 text-xs text-[#f0b4ac]">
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
        <h3 className="flex items-center gap-1.5 border-b border-[#c9a66b]/20 pb-1.5 font-display text-sm font-semibold text-[#e0c389]">
          <Skull className="h-4 w-4 text-[#cf6a5d]" />
          <span>{lang === 'zh' ? '荒野中的前代遗体' : 'Fallen Explorer Remains'}</span>
        </h3>
        {world.corpses.length === 0 ? (
          <p className="font-prose text-xs italic text-[#9d9689]">
            {lang === 'zh' ? '风雪尚未掩埋任何前代旅人的遗骸。' : 'No fallen traveler remains recorded yet.'}
          </p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {world.corpses.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[2px] border border-[#f3ede0]/12 bg-[#1a1815] px-3 py-2 text-xs"
              >
                <div className="text-[#e8e1d5]">
                  <span className="font-display font-medium text-[#f6f1e6]">
                    {lang === 'zh'
                      ? `第 ${c.generation} 代 · ${c.originName.zh}`
                      : `Gen ${c.generation} · ${c.originName.en}`}
                  </span>
                  <span className="mx-1.5 text-[#6f695f]">@</span>
                  <span className="text-[#e0c389]">
                    {MAP_NODES[c.nodeId]?.name[lang] ?? c.nodeId}
                  </span>
                </div>
                <span
                  className={`font-ledger text-[11px] ${
                    c.looted ? 'text-[#7a746a]' : 'text-[#e8a39a]'
                  }`}
                >
                  {c.looted
                    ? lang === 'zh'
                      ? '已搜刮'
                      : 'Looted'
                    : lang === 'zh'
                      ? `留存 ${c.items.length} 件遗物`
                      : `${c.items.length} relics`}
                </span>
              </div>
            ))}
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
          <h3 className="flex items-center gap-1.5 border-b border-[#c9a66b]/20 pb-1.5 font-display text-sm font-semibold text-[#e0c389]">
            <Sparkles className="h-4 w-4 text-[#c9a66b]" />
            <span>
              {lang === 'zh'
                ? '跨周目关系、馈赠与世界印记'
                : 'Cross-Run Relations, Boons & World Echoes'}
            </span>
          </h3>
          <div className="rounded-[2px] border border-[#f3ede0]/12 bg-[#1a1815] p-3.5 flex flex-col gap-2.5">
            <div className="flex flex-wrap gap-1.5 font-ledger text-[11px]">
              {relationSummary.caravanTrustCount > 0 && (
                <span className="rounded-[2px] border border-[#c9a66b]/40 bg-[#c9a66b]/14 px-2 py-0.5 text-[#e5cb96]">
                  {lang === 'zh'
                    ? `商路信任累积：${relationSummary.caravanTrustCount}`
                    : `Caravan Trust: ${relationSummary.caravanTrustCount}`}
                </span>
              )}
              {relationSummary.caravanWanted && (
                <span className="rounded-[2px] border border-[#b54a3d]/45 bg-[#9a342a]/18 px-2 py-0.5 text-[#f0b4ac]">
                  {lang === 'zh' ? '商队通缉生效中' : 'Caravan Wanted'}
                </span>
              )}
              {relationSummary.ravenGrudge && (
                <span className="rounded-[2px] border border-[#b54a3d]/45 bg-[#9a342a]/18 px-2 py-0.5 text-[#f0b4ac]">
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
                          ? 'font-medium text-[#e0c389]'
                          : 'text-[#d6d0c4]'
                    }
                  >
                    · {entry.label[lang]}
                  </li>
                ))}
              </ul>
            )}

            {relationSummary.worldMarks.length > 0 && (
              <ul className="flex flex-col gap-1 border-t border-[#f3ede0]/10 pt-2 text-xs">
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
        <h3 className="flex items-center gap-1.5 border-b border-[#c9a66b]/20 pb-1.5 font-display text-sm font-semibold text-[#e0c389]">
          <History className="h-4 w-4 text-[#c9a66b]" />
          <span>{lang === 'zh' ? '历代远征纪要' : 'Past Expeditions'}</span>
        </h3>
        {world.pastRuns.length === 0 ? (
          <p className="font-prose text-xs italic text-[#9d9689]">
            {lang === 'zh' ? '你正书写第一代旅人的开篇。' : 'You are writing the first generation.'}
          </p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {world.pastRuns
              .slice()
              .reverse()
              .map((r) => (
                <div
                  key={r.generation}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[2px] border border-[#f3ede0]/12 bg-[#1a1815] px-3 py-2 text-xs"
                >
                  <div className="text-[#e8e1d5]">
                    <span className="font-display font-medium text-[#f6f1e6]">
                      {lang === 'zh'
                        ? `第 ${r.generation} 代 · ${r.originName.zh}`
                        : `Gen ${r.generation} · ${r.originName.en}`}
                    </span>
                    <span className="mx-1.5 text-[#6f695f]">·</span>
                    <span className="text-[#c2bbb0]">{r.deepestNodeName[lang]}</span>
                  </div>
                  <span className="font-ledger text-[11px] text-[#e0c389]">{r.ending}</span>
                </div>
              ))}
          </div>
        )}
      </section>

      {/* 4. Current Run Memory */}
      <section className="flex flex-col gap-2">
        <h3 className="flex items-center gap-1.5 border-b border-[#c9a66b]/20 pb-1.5 font-display text-sm font-semibold text-[#e0c389]">
          <BookOpen className="h-4 w-4 text-[#c9a66b]" />
          <span>{lang === 'zh' ? '本局已铭记事件' : 'Current Run Memory'}</span>
        </h3>
        {state.worldMemory.length === 0 ? (
          <p className="font-prose text-xs italic text-[#9d9689]">
            {lang === 'zh' ? '雪地尚无足迹，荒野还未记住你的名字。' : 'No deeds recorded yet.'}
          </p>
        ) : (
          <ul className="flex flex-col gap-1.5 text-xs">
            {state.worldMemory.map((m) => (
              <li
                key={m.flag}
                className="flex items-center justify-between gap-2 rounded-[2px] border border-[#f3ede0]/12 bg-[#1a1815] px-3 py-2"
              >
                <span className="font-prose text-[#e8e1d5]">{m.label[lang]}</span>
                <span className="font-ledger text-[10.5px] text-[#9d9689]">T{m.turn}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

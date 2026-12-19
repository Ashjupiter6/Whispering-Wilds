import { BookOpen, Flame, Flower2, History, Shield, Skull, Sparkles, Sprout, Sword, Users } from 'lucide-react';
import { computePhysicalDamagePreview, getEquippedWeapon, getSatietyMultiplier } from '../game/combat.ts';
import { getModifierDefinition, STATUS_CONFIG } from '../game/config.ts';
import { FLOWER_LANGUAGES_META } from '../game/data/flowers.ts';
import { ITEMS_CATALOG } from '../game/data/items.ts';
import { MAP_NODES } from '../game/data/map.ts';
import { FACTION_LABELS, NPCS_CATALOG, RACE_LABELS } from '../game/data/npcs.ts';
import { SPELLS_CATALOG } from '../game/data/spells.ts';
import { explorationSpellAvailability } from '../game/engine.ts';
import {
  buildCrossRunRelationSummary,
  type CrossRunRelationEntry,
  type CrossRunRelationSummary,
} from '../game/crossRunSummary.ts';
import type { FactionId, GameState, Language, SpellId, WorldHistory } from '../game/types.ts';
import { combatSpellText } from './combatSpellText.ts';

export {
  buildCrossRunRelationSummary,
  type CrossRunRelationEntry,
  type CrossRunRelationSummary,
};

interface CharacterTabProps {
  lang: Language;
  state: GameState;
  world: WorldHistory;
  onDismissCompanion: () => void;
  onCastExplorationSpell?: (spellId: SpellId) => void;
}

export function CharacterTab({
  lang,
  state,
  world,
  onDismissCompanion,
  onCastExplorationSpell,
}: CharacterTabProps) {
  const preview = computePhysicalDamagePreview(state);
  const satBand = getSatietyMultiplier(state.satiety);
  const weapon = getEquippedWeapon(state);
  const relationSummary = buildCrossRunRelationSummary(world, state.generation);

  return (
    <div className="animate-card-reveal flex flex-col gap-5 px-4 py-4">
      {/* 1. 角色身份与战斗属性 */}
      <section>
        <h2 className="mb-2.5 flex items-center gap-1.5 border-b border-[#241911]/12 pb-1.5 font-display text-base font-bold text-[#241911]">
          <Sword className="h-4 w-4 text-[#a85412]" />
          <span>{lang === 'zh' ? '旅人档案与战斗数值' : 'Traveler Dossier'}</span>
        </h2>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-[4px] border border-[#241911]/15 bg-[#f7efdc] p-3">
            <div className="font-ledger text-[10.5px] text-[#65503e]">
              {lang === 'zh' ? '当前物理攻击估算' : 'Estimated Physical Hit'}
            </div>
            <div className="mt-0.5 font-ledger text-xl font-bold text-[#241911]">
              {preview.finalDamage}
            </div>
            <div className="mt-1 font-ledger text-[10.5px] text-[#4f3d2e]">
              {lang === 'zh'
                ? `基础 ${state.baseCombat} + 武器 ${preview.weaponAtk} (${weapon ? ITEMS_CATALOG[weapon.itemId].name[lang] : '空手'})`
                : `Base ${state.baseCombat} + Weapon ${preview.weaponAtk}`}
            </div>
            <div className="mt-0.5 font-ledger text-[10.5px] text-[#853e0a]">
              {satBand.label[lang]}
              {preview.sugarcaneExtraDamage > 0
                ? lang === 'zh'
                  ? ` · 甘蔗追加 +${preview.sugarcaneExtraDamage}`
                  : ` · Cane +${preview.sugarcaneExtraDamage}`
                : ''}
            </div>
          </div>

          <div className="rounded-[4px] border border-[#241911]/15 bg-[#f7efdc] p-3">
            <div className="flex items-center justify-between font-ledger text-[10.5px] text-[#65503e]">
              <span>{lang === 'zh' ? '荒野呼唤' : 'Wilds Call'}</span>
              <Flame className="h-3.5 w-3.5 text-[#a85412]" />
            </div>
            <div className="mt-0.5 font-ledger text-xl font-bold text-[#853e0a]">
              {state.wildsCall}/100
            </div>
            <p className="mt-1 text-[11px] leading-snug text-[#4f3d2e]">
              {lang === 'zh'
                ? '仅影响：敌我强度、高/低级事件权重、理智波动幅度及祝福诅咒概率。'
                : 'Scales enemy power, high/low event odds, Sanity swings & blessings/curses.'}
            </p>
          </div>
        </div>
      </section>

      {/* 2. 同行者卡片 */}
      <section>
        <h2 className="mb-2 flex items-center gap-1.5 border-b border-[#241911]/12 pb-1.5 font-display text-sm font-bold text-[#241911]">
          <Users className="h-4 w-4 text-[#285935]" />
          <span>{lang === 'zh' ? '同行者（放大理智正反馈，减轻负向损耗）' : 'Active Companion'}</span>
        </h2>
        {state.companion ? (
          <div className="flex items-start justify-between gap-3 rounded-[4px] border border-[#285935]/30 bg-[#eef4ed] p-3">
            <div>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-sm font-bold text-[#1d4026]">
                  {state.companion.name[lang]}
                </span>
                <span className="font-ledger text-[10px] text-[#285935]">
                  {RACE_LABELS[state.companion.race][lang]}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#2d4a34]">{state.companion.abilityDesc[lang]}</p>
            </div>
            <button
              type="button"
              onClick={onDismissCompanion}
              className="shrink-0 rounded-[3px] border border-[#8f2424]/30 bg-[#f9ecec] px-2.5 py-1 font-ledger text-[11px] font-semibold text-[#8f2424] hover:bg-[#f2dada]"
            >
              {lang === 'zh' ? '解散' : 'Dismiss'}
            </button>
          </div>
        ) : (
          <p className="text-xs italic text-[#65503e]">
            {lang === 'zh' ? '当前独自前行。招募同行者可稳定理智并获得专属能力。' : 'Traveling solo.'}
          </p>
        )}
      </section>

      {/* 2.5 已掌握法术 */}
      <section>
        <h2 className="mb-2 flex items-center gap-1.5 border-b border-[#241911]/12 pb-1.5 font-display text-sm font-bold text-[#241911]">
          <Sparkles className="h-4 w-4 text-[#2d5a7b]" />
          <span>{lang === 'zh' ? '已掌握法术（战斗施放或匹配事件调用）' : 'Known Spells (Combat & Event Casting)'}</span>
        </h2>
        {state.knownSpells.length === 0 ? (
          <p className="text-xs italic text-[#65503e]">
            {lang === 'zh'
              ? '当前尚未习得任何法术。研读法术卷轴或在特定遗迹中可领悟秘术。'
              : 'No spells learned yet. Study spell tomes or uncover ancient insights.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {state.knownSpells.map((spellId) => {
              const spell = SPELLS_CATALOG[spellId];
              const { cost, description } = combatSpellText(state, spell, lang);
              const sanitySign = spell.sanityDeltaOnCast >= 0 ? `+${spell.sanityDeltaOnCast}` : `${spell.sanityDeltaOnCast}`;
              const isExploration = Boolean(spell.explorationEffect);
              const expAvail = isExploration ? explorationSpellAvailability(state, spellId) : null;
              return (
                <div
                  key={spellId}
                  className="rounded-[4px] border border-[#2d5a7b]/25 bg-[#eef3f6] p-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1 font-semibold text-[#1d3f57]">
                    <span>{spell.name[lang]}</span>
                    <span className="font-ledger text-[10.5px]">
                      {lang === 'zh'
                        ? `${isExploration ? '非战' : '战时'} ${cost} · 理智 ${sanitySign}`
                        : `${cost} · Sanity ${sanitySign}`}
                    </span>
                  </div>
                  {spell.maxSanityRequirement !== undefined && (
                    <div className="mt-1 inline-block rounded-[2px] bg-[#5c3a72]/12 px-1.5 py-0.5 font-ledger text-[10px] font-semibold text-[#4b2c5e]">
                      {lang === 'zh'
                        ? `限制: 需理智 < ${spell.maxSanityRequirement}`
                        : `Restriction: Sanity < ${spell.maxSanityRequirement}`}
                    </div>
                  )}
                  <p className="mt-1 text-[11px] leading-snug text-[#3d4d59]">{description}</p>
                  {isExploration && onCastExplorationSpell && expAvail && (
                    <button
                      type="button"
                      disabled={!expAvail.canCast}
                      title={expAvail.disabledReason?.[lang]}
                      onClick={() => onCastExplorationSpell(spellId)}
                      className="mt-2 rounded-[3px] border border-[#2d5a7b]/35 bg-[#dce8ef] px-2.5 py-1 font-ledger text-[11px] font-semibold text-[#1d3f57] hover:bg-[#cde0eb] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {expAvail.canCast
                        ? (lang === 'zh' ? '施放探索法术' : 'Cast Exploration Spell')
                        : (expAvail.disabledReason?.[lang] ?? (lang === 'zh' ? '暂不可施放' : 'Unavailable'))}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. 祝福、诅咒与花语独立展示 */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-[4px] border border-[#241911]/15 bg-[#f7efdc] p-3">
          <div className="mb-1.5 flex items-center gap-1 font-display text-sm font-bold text-[#241911]">
            <Shield className="h-4 w-4 text-[#a85412]" />
            <span>{lang === 'zh' ? '祝福与诅咒' : 'Blessings & Curses'}</span>
          </div>
          {state.modifiers.length === 0 ? (
            <p className="text-xs italic text-[#65503e]">{lang === 'zh' ? '当前无祝福或诅咒。' : 'None active.'}</p>
          ) : (
            <ul className="flex flex-col gap-1.5 text-xs">
              {state.modifiers.map((mod) => {
                const def = getModifierDefinition(mod.id);
                if (!def) return null;
                const unit = mod.durationUnit ?? 'exploration_action';
                const unitLabel =
                  unit === 'combat_round'
                    ? lang === 'zh' ? '回合' : 'rd'
                    : unit === 'combat_encounter'
                      ? lang === 'zh' ? '场' : 'btl'
                      : lang === 'zh' ? '次' : 'act';
                const colorClass =
                  mod.kind === 'blessing'
                    ? 'text-[#285935]'
                    : mod.kind === 'potion'
                      ? 'text-[#2d5a7b]'
                      : 'text-[#8f2424]';
                return (
                  <li key={mod.id} className="rounded bg-[#efe4ca] px-2 py-1">
                    <div className="flex justify-between font-semibold">
                      <span className={colorClass}>
                        {lang === 'zh' ? def.nameZh : def.nameEn}
                      </span>
                      <span className="font-ledger text-[10px]">
                        {mod.remainingActions} {unitLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#4f3d2e]">{lang === 'zh' ? def.descZh : def.descEn}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="rounded-[4px] border border-[#6d3a7c]/25 bg-[#f5ecf8] p-3">
          <div className="mb-1.5 flex items-center gap-1 font-display text-sm font-bold text-[#4b2c5e]">
            <Flower2 className="h-4 w-4 text-[#6d3a7c]" />
            <span>{lang === 'zh' ? '花语效果（独立体系）' : 'Flower Languages'}</span>
          </div>
          {state.flowerLanguage.permanent.length === 0 &&
          !state.flowerLanguage.oneShot.replaceNextActionWithFriendlyNpc &&
          !state.flowerLanguage.oneShot.immuneNextCombatDamage &&
          state.flowerLanguage.inversionActionsLeft === 0 ? (
            <p className="text-xs italic text-[#65503e]">{lang === 'zh' ? '尚未唤醒任何花语。' : 'No active flower languages.'}</p>
          ) : (
            <ul className="flex flex-col gap-1.5 text-xs">
              {state.flowerLanguage.permanent.map((fl) => (
                <li key={fl} className="rounded bg-[#ebdcf0] px-2 py-1">
                  <strong className="text-[#4b2c5e]">{FLOWER_LANGUAGES_META[fl].name[lang]}</strong>
                  <p className="text-[11px] text-[#4b392a]">{FLOWER_LANGUAGES_META[fl].description[lang]}</p>
                </li>
              ))}
              {state.flowerLanguage.oneShot.replaceNextActionWithFriendlyNpc && (
                <li className="rounded bg-[#ebdcf0] px-2 py-1 text-[11px]">
                  <strong>{FLOWER_LANGUAGES_META.charismatic.name[lang]}</strong>：
                  {FLOWER_LANGUAGES_META.charismatic.description[lang]}
                </li>
              )}
              {state.flowerLanguage.oneShot.immuneNextCombatDamage && (
                <li className="rounded bg-[#ebdcf0] px-2 py-1 text-[11px]">
                  <strong>{FLOWER_LANGUAGES_META.phantom.name[lang]}</strong>：
                  {FLOWER_LANGUAGES_META.phantom.description[lang]}
                </li>
              )}
              {state.flowerLanguage.inversionActionsLeft > 0 && (
                <li className="rounded bg-[#ebdcf0] px-2 py-1 text-[11px]">
                  <strong>
                    {FLOWER_LANGUAGES_META.inversion.name[lang]} ({state.flowerLanguage.inversionActionsLeft})
                  </strong>
                  ：{FLOWER_LANGUAGES_META.inversion.description[lang]}
                </li>
              )}
            </ul>
          )}
        </div>
      </section>

      {/* 4. 成长型重复事件进度 */}
      <section>
        <h2 className="mb-2 flex items-center gap-1.5 border-b border-[#241911]/12 pb-1.5 font-display text-sm font-bold text-[#241911]">
          <Sprout className="h-4 w-4 text-[#285935]" />
          <span>{lang === 'zh' ? '成长型重复事件进度' : 'Growth Events'}</span>
        </h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-[4px] border border-[#241911]/14 bg-[#f7efdc] p-2.5 text-xs">
            <div className="flex justify-between font-semibold">
              <span>{lang === 'zh' ? '会说话的蘑菇（喂食生肉）' : 'Talking Mushroom'}</span>
              <span className="font-ledger">
                {state.growth.talkingMushroom.feeds}/{STATUS_CONFIG.mushroomRequiredFeeds}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#4f3d2e]">
              {state.growth.talkingMushroom.rewarded
                ? lang === 'zh'
                  ? '已完成！已获得【剧毒孢子】（攻击附毒）。'
                  : 'Complete: Toxic Spore earned.'
                : lang === 'zh'
                  ? '累计喂食生肉 3 次后获得「剧毒孢子」。'
                  : 'Feed Raw Meat 3 times for Toxic Spore.'}
            </p>
          </div>
          <div className="rounded-[4px] border border-[#241911]/14 bg-[#f7efdc] p-2.5 text-xs">
            <div className="flex justify-between font-semibold">
              <span>{lang === 'zh' ? '咒刃虚影（消耗理智观摩）' : 'Cursed Blade'}</span>
              <span className="font-ledger">
                {state.growth.cursedBlade.studies}/{STATUS_CONFIG.cursedBladeRequiredStudies}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#4f3d2e]">
              {state.growth.cursedBlade.rewarded
                ? lang === 'zh'
                  ? '已拔出咒刃！攻击零消耗，但理智上限已受永久限制。'
                  : 'Claimed Cursed Blade (Sanity cap lowered).'
                : lang === 'zh'
                  ? '理智越高越易相遇；累计观摩 3 次可获得咒刃。'
                  : 'Higher Sanity raises odds; study 3 times to claim.'}
            </p>
          </div>
        </div>
      </section>

      {/* 5. 阵营声誉与杀戮气息 */}
      <section>
        <h2 className="mb-2 flex items-center gap-1.5 border-b border-[#241911]/12 pb-1.5 font-display text-sm font-bold text-[#241911]">
          <Skull className="h-4 w-4 text-[#8f2424]" />
          <span>{lang === 'zh' ? '阵营声誉与杀戮气息' : 'Factions & Killing Aura'}</span>
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(state.factionReputations) as FactionId[]).map((fac) => {
            const rep = state.factionReputations[fac];
            return (
              <span
                key={fac}
                className={`rounded-[3px] border px-2 py-1 font-ledger text-[11px] ${
                  rep <= -20
                    ? 'border-[#8f2424]/40 bg-[#8f2424]/10 text-[#8f2424]'
                    : rep >= 20
                      ? 'border-[#285935]/40 bg-[#285935]/10 text-[#1f4a2a]'
                      : 'border-[#241911]/15 bg-[#f7efdc] text-[#241911]'
                }`}
              >
                {FACTION_LABELS[fac][lang]}: {rep}
              </span>
            );
          })}
        </div>
        {state.killingAuraRaces.length > 0 && (
          <p className="mt-2 rounded-[3px] border border-[#8f2424]/35 bg-[#8f2424]/10 px-2.5 py-1.5 text-xs text-[#7d1b1b]">
            {lang === 'zh'
              ? `「你身上有杀戮的气息。」已染血种族：${state.killingAuraRaces
                  .map((r) => RACE_LABELS[r].zh)
                  .join('、')}`
              : `Killing Aura against: ${state.killingAuraRaces.map((r) => RACE_LABELS[r].en).join(', ')}`}
          </p>
        )}
      </section>

      {/* 6. 跨周目世界历史档案 */}
      <section>
        <h2 className="mb-2 flex items-center gap-1.5 border-b border-[#241911]/12 pb-1.5 font-display text-sm font-bold text-[#241911]">
          <History className="h-4 w-4 text-[#a85412]" />
          <span>{lang === 'zh' ? '跨周目世界历史' : 'Cross-Run World History'}</span>
        </h2>
        <div className="flex flex-col gap-2 rounded-[4px] border border-[#241911]/15 bg-[#efe4ca]/70 p-3 text-xs">
          <div className="flex flex-wrap gap-3 font-ledger text-[11px] text-[#4b392a]">
            <span>{lang === 'zh' ? `历史恶名值: ${world.historicalNotoriety}` : `Notoriety: ${world.historicalNotoriety}`}</span>
            <span>
              {lang === 'zh'
                ? `已陨落唯一NPC: ${
                    world.slainUniqueNpcIds.length > 0
                      ? world.slainUniqueNpcIds.map((id) => NPCS_CATALOG[id]?.name.zh ?? id).join('、')
                      : '无'
                  }`
                : `Slain Unique NPCs: ${world.slainUniqueNpcIds.length}`}
            </span>
          </div>

          {world.corpses.length > 0 && (
            <div>
              <div className="font-semibold text-[#241911]">
                {lang === 'zh' ? '荒野中的前代遗体：' : 'Past Explorer Corpses:'}
              </div>
              <ul className="mt-1 flex flex-col gap-1">
                {world.corpses.map((c) => (
                  <li key={c.id} className="text-[11px] text-[#4f3d2e]">
                    · {lang === 'zh' ? `第${c.generation}代 ${c.originName.zh}` : `Gen ${c.generation} ${c.originName.en}`} @{' '}
                    {MAP_NODES[c.nodeId]?.name[lang] ?? c.nodeId} —{' '}
                    {c.looted ? (lang === 'zh' ? '已搜刮' : 'Looted') : lang === 'zh' ? `留存 ${c.items.length} 件遗物` : `${c.items.length} relics`}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {world.pastRuns.length > 0 && (
            <div>
              <div className="font-semibold text-[#241911]">
                {lang === 'zh' ? '历代探索记录：' : 'Past Runs:'}
              </div>
              <ul className="mt-1 flex flex-col gap-1">
                {world.pastRuns.slice(-4).reverse().map((r) => (
                  <li key={r.generation} className="text-[11px] text-[#4f3d2e]">
                    · {lang === 'zh' ? `第${r.generation}代 ${r.originName.zh}` : `Gen ${r.generation} ${r.originName.en}`} ·{' '}
                    {r.deepestNodeName[lang]} · {r.ending}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(relationSummary.entries.length > 0 ||
            relationSummary.worldMarks.length > 0 ||
            relationSummary.caravanTrustCount > 0 ||
            relationSummary.caravanWanted ||
            relationSummary.ravenGrudge) && (
            <div className="border-t border-[#241911]/10 pt-2">
              <div className="font-semibold text-[#241911]">
                {lang === 'zh' ? '已生效的跨周目关系、馈赠与世界印记：' : 'Active Cross-Run Relations, Boons & World Echoes:'}
              </div>
              <div className="mt-1 flex flex-wrap gap-1.5 font-ledger text-[10.5px]">
                {relationSummary.caravanTrustCount > 0 && (
                  <span className="rounded-[2px] border border-[#285935]/30 bg-[#eef4ed] px-1.5 py-0.5 text-[#1f4a2a]">
                    {lang === 'zh'
                      ? `商路信任累积: ${relationSummary.caravanTrustCount}`
                      : `Caravan Trust: ${relationSummary.caravanTrustCount}`}
                  </span>
                )}
                {relationSummary.caravanWanted && (
                  <span className="rounded-[2px] border border-[#8f2424]/35 bg-[#8f2424]/10 px-1.5 py-0.5 text-[#7d1b1b]">
                    {lang === 'zh' ? '商队通缉生效中' : 'Caravan Wanted'}
                  </span>
                )}
                {relationSummary.ravenGrudge && (
                  <span className="rounded-[2px] border border-[#8f2424]/35 bg-[#8f2424]/10 px-1.5 py-0.5 text-[#7d1b1b]">
                    {lang === 'zh' ? '渡鸦记仇生效中' : 'Raven Grudge'}
                  </span>
                )}
              </div>
              {relationSummary.entries.length > 0 && (
                <ul className="mt-1.5 flex flex-col gap-1">
                  {relationSummary.entries.map((entry) => (
                    <li
                      key={`${entry.kind}-${entry.generation}`}
                      className={`text-[11px] ${
                        entry.status === 'consumed'
                          ? 'text-[#65503e]'
                          : entry.status === 'active_now'
                            ? 'font-semibold text-[#1f4a2a]'
                            : 'text-[#4f3d2e]'
                      }`}
                    >
                      · {entry.label[lang]}
                    </li>
                  ))}
                </ul>
              )}
              {relationSummary.worldMarks.length > 0 && (
                <ul className="mt-1.5 flex flex-col gap-1">
                  {relationSummary.worldMarks.map((mark) => (
                    <li key={mark.flag} className="text-[11px] text-[#4b2c5e]">
                      ✦ {mark.label[lang]}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 7. 本局世界记忆 */}
      <section>
        <h2 className="mb-2 flex items-center gap-1.5 border-b border-[#241911]/12 pb-1.5 font-display text-sm font-bold text-[#241911]">
          <BookOpen className="h-4 w-4 text-[#a85412]" />
          <span>{lang === 'zh' ? '本局已铭记事件' : 'Run Memory'}</span>
        </h2>
        {state.worldMemory.length === 0 ? (
          <p className="text-xs italic text-[#65503e]">{lang === 'zh' ? '尚无重大记忆。' : 'No deeds recorded yet.'}</p>
        ) : (
          <ul className="flex flex-col gap-1 text-xs">
            {state.worldMemory.map((m) => (
              <li key={m.flag} className="flex justify-between rounded bg-[#f7efdc] px-2.5 py-1.5">
                <span>{m.label[lang]}</span>
                <span className="font-ledger text-[10.5px] text-[#65503e]">T{m.turn}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

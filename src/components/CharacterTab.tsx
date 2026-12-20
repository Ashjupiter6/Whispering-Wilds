import { Insignia } from './Insignia.tsx';
import { Flame, Flower2, Shield, Skull, Sparkles, Sprout, Sword, Users } from 'lucide-react';
import { computePhysicalDamagePreview, getEquippedWeapon, getSatietyMultiplier } from '../game/combat.ts';
import { getModifierDefinition, STATUS_CONFIG } from '../game/config.ts';
import { FLOWER_LANGUAGES_META } from '../game/data/flowers.ts';
import { ITEMS_CATALOG } from '../game/data/items.ts';
import { FACTION_LABELS, RACE_LABELS } from '../game/data/npcs.ts';
import { SPELLS_CATALOG } from '../game/data/spells.ts';
import { explorationSpellAvailability } from '../game/engine.ts';
import {
  buildCrossRunRelationSummary,
  type CrossRunRelationEntry,
  type CrossRunRelationSummary,
} from '../game/crossRunSummary.ts';
import type { FactionId, GameState, Language, SpellId, WorldHistory } from '../game/types.ts';
import { combatSpellText } from './combatSpellText.ts';
import { InkSectionHeader } from './InkPrimitives.tsx';

// Preserve re-exports for backward compatibility with tests and external callers
export {
  buildCrossRunRelationSummary,
  type CrossRunRelationEntry,
  type CrossRunRelationSummary,
};

interface CharacterTabProps {
  lang: Language;
  state: GameState;
  world?: WorldHistory;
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
  const relationSummary = world ? buildCrossRunRelationSummary(world, state.generation) : null;
  const preview = computePhysicalDamagePreview(state);
  const satBand = getSatietyMultiplier(state.satiety);
  const weapon = getEquippedWeapon(state);

  return (
    <div className="animate-ink-reveal flex flex-col gap-5 p-4 sm:p-5 text-paper-warm">
      <InkSectionHeader
        title={lang === 'zh' ? '旅人档案' : 'Traveler Dossier'}
        subtitle={`${state.origin.name[lang]} · ${state.origin.title[lang]}`}
      />

      {/* 1. Core Combat & Wilds Call Summary */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-[2px] border border-gold-base/25 bg-[#1b1915] p-3.5">
          <div className="flex items-center justify-between font-ledger text-[11px] text-mist-mid">
            <span>{lang === 'zh' ? '当前物理攻击估算' : 'Estimated Physical Hit'}</span>
            <Sword className="h-3.5 w-3.5 text-gold-base" />
          </div>
          <div className="mt-1 font-ledger text-2xl font-bold text-paper-light">
            {preview.totalDamage}
          </div>
          <div className="mt-1 font-ledger text-[11px] text-mist-soft">
            {lang === 'zh'
              ? `基础 ${state.baseCombat} + 武器 ${preview.weaponAtk} (${weapon ? ITEMS_CATALOG[weapon.itemId].name[lang] : '空手'})`
              : `Base ${state.baseCombat} + Weapon ${preview.weaponAtk}`}
          </div>
          <div className="mt-0.5 font-ledger text-[10.5px] text-gold-bright">
            {satBand.label[lang]}
            {preview.ravenDodgeHalved
              ? lang === 'zh'
                ? ' · 化羽闪避 ×0.5'
                : ' · Feather Dodge ×0.5'
              : ''}
            {preview.totalDamage > preview.finalDamage
              ? lang === 'zh'
                ? ` · 主击 ${preview.finalDamage} + 甘蔗 ${preview.sugarcaneExtraDamage}（主击未致死合计 ${preview.totalDamage}）`
                : ` · Primary ${preview.finalDamage} + Cane ${preview.sugarcaneExtraDamage} (${preview.totalDamage} if non-lethal)`
              : ''}
          </div>
        </div>

        <div className="rounded-[2px] border border-gold-base/25 bg-[#1b1915] p-3.5">
          <div className="flex items-center justify-between font-ledger text-[11px] text-mist-mid">
            <span>{lang === 'zh' ? '荒野呼唤' : 'Wilds Call'}</span>
            <Flame className="h-3.5 w-3.5 text-gold-base" />
          </div>
          <div className="mt-1 font-ledger text-2xl font-bold text-gold-bright">
            {state.wildsCall}/100
          </div>
          <p className="mt-1 font-prose text-xs leading-relaxed text-mist-mid">
            {lang === 'zh'
              ? '影响敌我强度、高/低级事件权重、理智波动幅度及祝福诅咒概率。'
              : 'Scales enemy power, event odds, Sanity swings & blessings/curses.'}
          </p>
        </div>
      </section>

      {/* 2. Active Companion */}
      <section className="flex flex-col gap-2">
        <h3 className="flex items-center gap-1.5 border-b border-gold-base/20 pb-1.5 font-display text-sm font-semibold text-gold-bright">
          <Users className="h-4 w-4 text-gold-base" />
          <span>{lang === 'zh' ? '同行者（稳定理智与专属能力）' : 'Active Companion'}</span>
        </h3>
        {state.companion ? (
          <div className="flex items-start justify-between gap-3 rounded-[2px] border border-gold-base/35 bg-[#221e18] p-3.5">
            <div>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-sm font-semibold text-paper-light">
                  {state.companion.name[lang]}
                </span>
                <span className="font-ledger text-[10.5px] text-gold-bright">
                  {RACE_LABELS[state.companion.race][lang]}
                </span>
              </div>
              <p className="mt-1 font-prose text-xs leading-relaxed text-mist-soft">
                {state.companion.abilityDesc[lang]}
              </p>
            </div>
            <button
              type="button"
              onClick={onDismissCompanion}
              className="shrink-0 rounded-[2px] border border-vital-hp/45 bg-seal-crimson/18 px-2.5 py-1 font-ledger text-[11px] font-medium text-[#f0b4ac] hover:bg-seal-crimson/32 cursor-pointer"
            >
              {lang === 'zh' ? '解散' : 'Dismiss'}
            </button>
          </div>
        ) : (
          <p className="font-prose text-xs italic text-mist-mid">
            {lang === 'zh' ? '当前独自前行。招募同行者可稳定理智并获得专属能力。' : 'Traveling solo.'}
          </p>
        )}
      </section>

      {/* 3. Known Spells */}
      <section className="flex flex-col gap-2">
        <h3 className="flex items-center gap-1.5 border-b border-vital-mana/30 pb-1.5 font-display text-sm font-semibold text-[#d4c3e8]">
          <Sparkles className="h-4 w-4 text-[#b197cf]" />
          <span>{lang === 'zh' ? '已掌握法术' : 'Known Spells'}</span>
        </h3>
        {state.knownSpells.length === 0 ? (
          <p className="font-prose text-xs italic text-mist-mid">
            {lang === 'zh'
              ? '尚未习得任何法术。研读法术卷轴或在遗迹中可领悟秘术。'
              : 'No spells learned yet. Study spell tomes or uncover ancient insights.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {state.knownSpells.map((spellId) => {
              const spell = SPELLS_CATALOG[spellId];
              const { cost, description, delta } = combatSpellText(state, spell, lang);
              const sanitySign = delta > 0 ? `+${delta}` : String(delta);
              const isExploration = Boolean(spell.explorationEffect);
              const expAvail = isExploration ? explorationSpellAvailability(state, spellId) : null;
              return (
                <div
                  key={spellId}
                  className="rounded-[2px] border border-vital-mana/30 bg-[#1e1a24] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1 font-semibold text-[#ede3f7]">
                    <span className="font-display text-sm">{spell.name[lang]}</span>
                    <span className="font-ledger text-[10.5px] text-gold-bright">
                      {lang === 'zh'
                        ? `${isExploration ? '非战' : '战时'} ${cost} · 理智 ${sanitySign}`
                        : `${cost} · Sanity ${sanitySign}`}
                    </span>
                  </div>
                  {spell.maxSanityRequirement !== undefined && (
                    <div className="mt-1 inline-block rounded-[2px] border border-vital-mana/35 bg-vital-mana/14 px-1.5 py-0.5 font-ledger text-[10px] text-[#d4c3e8]">
                      {lang === 'zh'
                        ? `限制：需理智 < ${spell.maxSanityRequirement}`
                        : `Requires Sanity < ${spell.maxSanityRequirement}`}
                    </div>
                  )}
                  <p className="mt-1.5 font-prose text-xs leading-relaxed text-mist-soft">
                    {description}
                  </p>
                  {isExploration && onCastExplorationSpell && expAvail && (
                    <button
                      type="button"
                      disabled={!expAvail.canCast}
                      title={expAvail.disabledReason?.[lang]}
                      onClick={() => onCastExplorationSpell(spellId)}
                      className="mt-2 rounded-[2px] border border-[#b197cf]/50 bg-vital-mana/22 px-2.5 py-1 font-ledger text-[11px] font-medium text-[#ede3f7] hover:bg-vital-mana/36 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {expAvail.canCast
                        ? lang === 'zh'
                          ? '施放探索法术'
                          : 'Cast Exploration Spell'
                        : expAvail.disabledReason?.[lang] ??
                          (lang === 'zh' ? '暂不可施放' : 'Unavailable')}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Blessings/Curses & Flower Languages */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-[2px] border border-paper-warm/14 bg-[#1a1815] p-3.5">
          <div className="mb-2 flex items-center gap-1.5 font-display text-sm font-semibold text-gold-bright">
            <Shield className="h-4 w-4 text-gold-base" />
            <span>{lang === 'zh' ? '祝福与诅咒' : 'Blessings & Curses'}</span>
          </div>
          {state.modifiers.length === 0 ? (
            <p className="font-prose text-xs italic text-mist-mid">
              {lang === 'zh' ? '当前无祝福或诅咒。' : 'None active.'}
            </p>
          ) : (
            <ul className="flex flex-col gap-2 text-xs">
              {state.modifiers.map((mod) => {
                const def = getModifierDefinition(mod.id);
                if (!def) return null;
                const unit = mod.durationUnit ?? 'exploration_action';
                const unitLabel =
                  unit === 'combat_round'
                    ? lang === 'zh'
                      ? '回合'
                      : 'rd'
                    : unit === 'combat_encounter'
                      ? lang === 'zh'
                        ? '场'
                        : 'btl'
                      : lang === 'zh'
                        ? '次'
                        : 'act';
                const colorClass =
                  mod.kind === 'blessing'
                    ? 'text-gold-bright'
                    : mod.kind === 'potion'
                      ? 'text-[#9bc0d6]'
                      : 'text-[#e8a39a]';
                return (
                  <li key={mod.id} className="rounded-[2px] border border-paper-warm/10 bg-[#151310] px-2.5 py-2">
                    <div className="flex justify-between font-semibold">
                      <span className={colorClass}>
                        <Insignia glyph={mod.kind === 'blessing' ? 'angel-wings' : mod.kind === 'potion' ? 'potion-ball' : 'skull-crossed-bones'} />{' '}
                        {lang === 'zh' ? def.nameZh : def.nameEn}
                      </span>
                      <span className="font-ledger text-[10.5px] text-mist-mid">
                        {mod.remainingActions} {unitLabel}
                      </span>
                    </div>
                    <p className="mt-0.5 font-prose text-[11px] text-[#b4ada0]">
                      {lang === 'zh' ? def.descZh : def.descEn}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="rounded-[2px] border border-vital-mana/30 bg-[#1e1a24] p-3.5">
          <div className="mb-2 flex items-center gap-1.5 font-display text-sm font-semibold text-[#d4c3e8]">
            <Flower2 className="h-4 w-4 text-[#b197cf]" />
            <span>{lang === 'zh' ? '花语效果（独立体系）' : 'Flower Languages'}</span>
          </div>
          {state.flowerLanguage.permanent.length === 0 &&
          !state.flowerLanguage.oneShot.replaceNextActionWithFriendlyNpc &&
          !state.flowerLanguage.oneShot.immuneNextCombatDamage &&
          state.flowerLanguage.inversionActionsLeft === 0 ? (
            <p className="font-prose text-xs italic text-mist-mid">
              {lang === 'zh' ? '尚未唤醒任何花语。' : 'No active flower languages.'}
            </p>
          ) : (
            <ul className="flex flex-col gap-2 text-xs">
              {state.flowerLanguage.permanent.map((fl) => (
                <li key={fl} className="rounded-[2px] border border-vital-mana/25 bg-[#16131a] px-2.5 py-2">
                  <strong className="text-[#e6daf2]">{FLOWER_LANGUAGES_META[fl].name[lang]}</strong>
                  <p className="mt-0.5 font-prose text-[11px] text-mist-soft">
                    {FLOWER_LANGUAGES_META[fl].description[lang]}
                  </p>
                </li>
              ))}
              {state.flowerLanguage.oneShot.replaceNextActionWithFriendlyNpc && (
                <li className="rounded-[2px] border border-vital-mana/25 bg-[#16131a] px-2.5 py-2 text-[11px] text-mist-soft">
                  <strong className="text-[#e6daf2]">
                    {FLOWER_LANGUAGES_META.charismatic.name[lang]}
                  </strong>
                  ：{FLOWER_LANGUAGES_META.charismatic.description[lang]}
                </li>
              )}
              {state.flowerLanguage.oneShot.immuneNextCombatDamage && (
                <li className="rounded-[2px] border border-vital-mana/25 bg-[#16131a] px-2.5 py-2 text-[11px] text-mist-soft">
                  <strong className="text-[#e6daf2]">
                    {FLOWER_LANGUAGES_META.phantom.name[lang]}
                  </strong>
                  ：{FLOWER_LANGUAGES_META.phantom.description[lang]}
                </li>
              )}
              {state.flowerLanguage.inversionActionsLeft > 0 && (
                <li className="rounded-[2px] border border-vital-mana/25 bg-[#16131a] px-2.5 py-2 text-[11px] text-mist-soft">
                  <strong className="text-[#e6daf2]">
                    {FLOWER_LANGUAGES_META.inversion.name[lang]} (
                    {state.flowerLanguage.inversionActionsLeft})
                  </strong>
                  ：{FLOWER_LANGUAGES_META.inversion.description[lang]}
                </li>
              )}
            </ul>
          )}
        </div>
      </section>

      {/* 5. Growth Events */}
      <section className="flex flex-col gap-2">
        <h3 className="flex items-center gap-1.5 border-b border-gold-base/20 pb-1.5 font-display text-sm font-semibold text-gold-bright">
          <Sprout className="h-4 w-4 text-gold-base" />
          <span>{lang === 'zh' ? '成长型重复事件进度' : 'Growth Events'}</span>
        </h3>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="rounded-[2px] border border-paper-warm/14 bg-[#1a1815] p-3 text-xs">
            <div className="flex justify-between font-semibold text-paper-light">
              <span>{lang === 'zh' ? '会说话的蘑菇（喂食生肉）' : 'Talking Mushroom'}</span>
              <span className="font-ledger text-gold-bright">
                {state.growth.talkingMushroom.feeds}/{STATUS_CONFIG.mushroomRequiredFeeds}
              </span>
            </div>
            <p className="mt-1 font-prose text-[11px] text-mist-mid">
              {state.growth.talkingMushroom.rewarded
                ? lang === 'zh'
                  ? '已完成！已获得【剧毒孢子】（攻击附毒）。'
                  : 'Complete: Toxic Spore earned.'
                : lang === 'zh'
                  ? '累计喂食生肉 3 次后获得「剧毒孢子」。'
                  : 'Feed Raw Meat 3 times for Toxic Spore.'}
            </p>
          </div>

          <div className="rounded-[2px] border border-paper-warm/14 bg-[#1a1815] p-3 text-xs">
            <div className="flex justify-between font-semibold text-paper-light">
              <span>{lang === 'zh' ? '咒刃虚影（消耗理智观摩）' : 'Cursed Blade'}</span>
              <span className="font-ledger text-gold-bright">
                {state.growth.cursedBlade.studies}/{STATUS_CONFIG.cursedBladeRequiredStudies}
              </span>
            </div>
            <p className="mt-1 font-prose text-[11px] text-mist-mid">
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

      {/* 6. Factions & Killing Aura */}
      <section className="flex flex-col gap-2">
        <h3 className="flex items-center gap-1.5 border-b border-gold-base/20 pb-1.5 font-display text-sm font-semibold text-gold-bright">
          <Skull className="h-4 w-4 text-[#cf6a5d]" />
          <span>{lang === 'zh' ? '阵营声誉与杀戮气息' : 'Factions & Killing Aura'}</span>
        </h3>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(state.factionReputations) as FactionId[]).map((fac) => {
            const rep = state.factionReputations[fac];
            return (
              <span
                key={fac}
                className={`rounded-[2px] border px-2.5 py-1 font-ledger text-xs ${
                  rep <= -20
                    ? 'border-vital-hp/45 bg-seal-crimson/18 text-[#e8a39a]'
                    : rep >= 20
                      ? 'border-gold-base/45 bg-gold-base/14 text-[#e5cb96]'
                      : 'border-paper-warm/14 bg-[#1a1815] text-mist-light'
                }`}
              >
                {FACTION_LABELS[fac][lang]}: {rep}
              </span>
            );
          })}
        </div>
        {state.killingAuraRaces.length > 0 && (
          <p className="mt-1 rounded-[2px] border border-vital-hp/45 bg-seal-crimson/16 px-3 py-2 font-prose text-xs text-[#f0b4ac]">
            {lang === 'zh'
              ? `「你身上有杀戮的气息。」已染血种族：${state.killingAuraRaces
                  .map((r) => RACE_LABELS[r].zh)
                  .join('、')}`
              : `Killing Aura against: ${state.killingAuraRaces.map((r) => RACE_LABELS[r].en).join(', ')}`}
          </p>
        )}
      </section>

      {/* Optional read-only cross-run world summary when world prop is passed */}
      {relationSummary &&
        (relationSummary.entries.length > 0 ||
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
            <div className="flex flex-col gap-2 rounded-[2px] border border-paper-warm/12 bg-[#1a1815] p-3.5 text-xs">
              {relationSummary.entries.length > 0 && (
                <ul className="flex flex-col gap-1">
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
                <ul className="flex flex-col gap-1 border-t border-paper-warm/10 pt-2">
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
    </div>
  );
}

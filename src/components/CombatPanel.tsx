import { useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Sword, Sparkles, Backpack, LogOut, Snowflake, Skull, ArrowDown, AlertTriangle, Shield } from 'lucide-react';
import {
  combatSpellAvailability,
  computePhysicalDamagePreview,
  computeRetreatPreview,
  getCombatSpellDisabledReason,
  getEquippedWeapon,
} from '../game/combat.ts';
import { COMBAT_CONFIG } from '../game/config.ts';
import { ITEMS_CATALOG } from '../game/data/items.ts';
import { SPELLS_CATALOG } from '../game/data/spells.ts';
import type { CombatFeedbackPayload } from '../game/feedbackEngine.ts';
import type { GameState, Language, SpellId } from '../game/types.ts';
import { combatSpellText } from './combatSpellText.ts';

interface CombatPanelProps {
  lang: Language;
  state: GameState;
  isBusy: boolean;
  onPhysicalAttack: () => void;
  onCastSpell: (spellId: SpellId) => void;
  onRetreat: () => void;
  onOpenInventory: () => void;
  combatFeedback?: CombatFeedbackPayload | null;
  combatFeedbackStamp?: number;
  animationsEnabled?: boolean;
}

/**
 * Pure-text ink-wash combat panel embedded directly within the adventure column.
 * Strictly text-only: battle report, enemy status, and action choices.
 * No graphical combat stage, no enemy portraits, no battle animations.
 */
export function CombatPanel({
  lang,
  state,
  isBusy,
  onPhysicalAttack,
  onCastSpell,
  onRetreat,
  onOpenInventory,
  combatFeedback = null,
  combatFeedbackStamp = 0,
  animationsEnabled = true,
}: CombatPanelProps) {
  const combat = state.combat;
  const logContainerRef = useRef<HTMLDivElement | null>(null);
  const [autoFollow, setAutoFollow] = useState(true);

  useLayoutEffect(() => {
    const el = logContainerRef.current;
    if (!el || !autoFollow) return;
    el.scrollTop = el.scrollHeight;
  }, [combat?.logs, lang, autoFollow]);

  if (!combat) return null;

  const handleLogScroll = () => {
    const el = logContainerRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= 24;
    if (nearBottom !== autoFollow) {
      setAutoFollow(nearBottom);
    }
  };

  const scrollToLatestLog = () => {
    const el = logContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
    setAutoFollow(true);
  };

  const preview = computePhysicalDamagePreview(state);
  const retreat = computeRetreatPreview(state);
  const retreatChange = retreat.staminaDelta > 0 ? `+${retreat.staminaDelta}` : retreat.staminaDelta;
  const staminaChange = preview.staminaGain > 0 ? `+${preview.staminaGain}` : -preview.staminaCost;
  const weapon = getEquippedWeapon(state);
  const enemyHpPct = Math.max(0, Math.min(100, Math.round((combat.enemyHp / combat.enemyMaxHp) * 100)));

  const showFeedback = combatFeedback !== null && combatFeedbackStamp > 0;
  const hitPulseClass =
    showFeedback && animationsEnabled && combatFeedback.playerHitLanded
      ? 'animate-combat-hit-pulse'
      : '';

  return (
    <section
      id="text-combat" tabIndex={-1}
      aria-label={lang === 'zh' ? '纯文字战斗' : 'Text Combat'}
      className={`flex flex-col gap-3.5 rounded-[2px] border border-vital-hp/40 bg-[#1d1a16] p-4 text-paper-warm ${hitPulseClass}`}
    >
      {/* Enemy Status Header (Text Only) */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-paper-warm/12 pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Skull className="h-4 w-4 text-[#cf6a5d]" aria-hidden="true" />
            <h3 className="font-display text-lg font-semibold tracking-wide text-paper-light">
              {combat.enemyName[lang]}
            </h3>
            <span className="rounded-[2px] border border-gold-base/30 bg-[#27231d] px-1.5 py-0.5 font-ledger text-[10.5px] text-gold-bright">
              {lang === 'zh' ? `第 ${combat.round} 回合` : `Round ${combat.round}`}
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-2 font-ledger text-[11px] text-mist-soft">
            <span>
              {lang === 'zh'
                ? `敌人生命 ${combat.enemyHp}/${combat.enemyMaxHp}`
                : `Enemy HP ${combat.enemyHp}/${combat.enemyMaxHp}`}
            </span>
            <span className="text-mist-dim">·</span>
            <span>
              {lang === 'zh' ? `攻击力 ${combat.enemyAtk}` : `ATK ${combat.enemyAtk}`}
            </span>
            {combat.enemyFrozenTurns > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded-[2px] border border-vital-sanity/45 bg-vital-sanity/16 px-1.5 py-0.5 text-[#bfd8e6]">
                <Snowflake className="h-3 w-3" />
                {lang === 'zh' ? '已冻结' : 'Frozen'}
              </span>
            )}
            {combat.enemyPoisonTurns > 0 && (
              <span className="rounded-[2px] border border-vital-stamina/45 bg-vital-stamina/18 px-1.5 py-0.5 text-[#cfd6ac]">
                {lang === 'zh' ? `中毒(${combat.enemyPoisonTurns})` : `Poison(${combat.enemyPoisonTurns})`}
              </span>
            )}
            {(combat.enemyWeakenedCountersLeft ?? 0) > 0 && (
              <span className="rounded-[2px] border border-gold-base/40 bg-gold-base/14 px-1.5 py-0.5 text-[#e5cb96]">
                {lang === 'zh' ? `乏力(${combat.enemyWeakenedCountersLeft})` : `Weakened(${combat.enemyWeakenedCountersLeft})`}
              </span>
            )}
            {(combat.empowerStrikesLeft ?? 0) > 0 && (
              <span className="rounded-[2px] border border-gold-base/50 bg-gold-base/20 px-1.5 py-0.5 text-[#f2dba6]">
                {lang === 'zh' ? `强力(${combat.empowerStrikesLeft})` : `Empowered(${combat.empowerStrikesLeft})`}
              </span>
            )}
            {(combat.barrierRemaining ?? 0) > 0 && (
              <span className="rounded-[2px] border border-vital-sanity/45 bg-vital-sanity/16 px-1.5 py-0.5 text-[#bfd8e6]">
                {lang === 'zh' ? `屏障(${combat.barrierRemaining})` : `Barrier(${combat.barrierRemaining})`}
              </span>
            )}
            {combat.enemyId === 'skeleton_swordsman' && !combat.enemyFirstPhysicalGuardUsed && (
              <span className="rounded-[2px] border border-paper-warm/20 bg-ink-elevated px-1.5 py-0.5 text-mist-light">
                {lang === 'zh' ? '残盾格挡(-3)' : 'First-Hit Guard (-3)'}
              </span>
            )}
            {combat.enemyId === 'pillbug' && combat.round % 2 === 0 && (
              <span className="rounded-[2px] border border-paper-warm/20 bg-ink-elevated px-1.5 py-0.5 text-mist-light">
                {lang === 'zh' ? '偶数缩壳(普攻减半)' : 'Shell Curled (Half Phys)'}
              </span>
            )}
            {preview.ravenDodgeHalved && (
              <span className="rounded-[2px] border border-paper-warm/20 bg-ink-elevated px-1.5 py-0.5 text-mist-light">
                {lang === 'zh' ? '化羽闪避(普攻减半)' : 'Feather Dodge (Half Phys)'}
              </span>
            )}
            {(combat.boarKingNextCounterBonus ?? 0) > 0 && (
              <span className="rounded-[2px] border border-vital-hp/50 bg-seal-crimson/20 px-1.5 py-0.5 text-[#f0b4ac]">
                {lang === 'zh' ? `狂暴蓄力(+${combat.boarKingNextCounterBonus}攻)` : `Enraged (+${combat.boarKingNextCounterBonus} ATK)`}
              </span>
            )}
            {combat.shadowDodgePending && (
              <span className="rounded-[2px] border border-vital-mana/45 bg-vital-mana/18 px-1.5 py-0.5 text-[#d9c8ec]">
                {lang === 'zh' ? '影子闪避就绪' : 'Shadow Dodge Ready'}
              </span>
            )}
            {(combat.monkeyStolenGold ?? 0) > 0 && (
              <span className="rounded-[2px] border border-gold-base/45 bg-gold-base/18 px-1.5 py-0.5 text-[#e5cb96]">
                {lang === 'zh' ? `藏金 ${combat.monkeyStolenGold}` : `Stashed ${combat.monkeyStolenGold}G`}
              </span>
            )}
          </div>
        </div>

        {combat.immuneAllDamageThisCombat && (
          <span className="rounded-[2px] border border-vital-mana/50 bg-vital-mana/16 px-2 py-1 font-ledger text-[10.5px] text-[#d9c8ec]">
            {lang === 'zh' ? '❀ 鬼魅：本战免疫所有伤害' : 'Phantom: Damage Immune'}
          </span>
        )}
      </div>

      {/* Smooth Crimson Ink Progress Bar with Enemy HP Delta */}
      <div className="flex flex-col gap-1">
        <div className="h-[6px] w-full overflow-hidden rounded-[1px] bg-[#2e2a24]">
          <div
            className="vital-bar-fill h-full bg-vital-hp"
            style={{ width: `${enemyHpPct}%` }}
          />
        </div>
        <AnimatePresence initial={false}>
          {showFeedback && (
            combatFeedback.bossPhaseTransition ||
            combatFeedback.weaponBrokenName ||
            combatFeedback.newStatusAlerts.length > 0 ||
            combatFeedback.enemyHpDelta < 0 ||
            combatFeedback.dodgedOrImmune ||
            combatFeedback.spellKind
          ) && (
            <motion.div
              key={combatFeedbackStamp}
              initial={animationsEnabled ? { opacity: 0, y: -3 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={animationsEnabled ? { opacity: 0 } : { opacity: 0 }}
              transition={{ duration: animationsEnabled ? 0.16 : 0.01 }}
              aria-live="polite"
              className="flex flex-wrap items-center gap-1.5 pt-0.5 font-ledger text-[10.5px]"
            >
              {combatFeedback.bossPhaseTransition && (
                <span className="inline-flex items-center gap-1 rounded-[2px] border border-gold-bright/70 bg-gold-base/18 px-2 py-0.5 font-display text-xs font-semibold text-gold-bright">
                  {lang === 'zh' ? '✦ 阶段转换：荒野之心展露第二形态' : '✦ Phase Shift: Wilds Heart Enters Phase II'}
                </span>
              )}
              {combatFeedback.enemyHpDelta < 0 && (
                <span className="rounded-[2px] border border-gold-base/45 bg-gold-base/14 px-1.5 py-0.5 font-semibold text-gold-bright">
                  {lang === 'zh' ? `命中 ${combatFeedback.enemyHpDelta} 敌方生命` : `Hit ${combatFeedback.enemyHpDelta} Enemy HP`}
                </span>
              )}
              {combatFeedback.spellKind === 'heal' && (
                <span className="rounded-[2px] border border-vital-stamina/50 bg-vital-stamina/18 px-1.5 py-0.5 text-[#d7e0b6]">
                  {lang === 'zh' ? '法术·治愈生效' : 'Spell · Healing Applied'}
                </span>
              )}
              {combatFeedback.spellKind === 'defense' && (
                <span className="inline-flex items-center gap-1 rounded-[2px] border border-vital-sanity/50 bg-vital-sanity/18 px-1.5 py-0.5 text-[#c7dfed]">
                  <Shield className="h-3 w-3" />
                  {lang === 'zh' ? '法术·防护生效' : 'Spell · Defense Active'}
                </span>
              )}
              {combatFeedback.spellKind === 'damage' && combatFeedback.enemyHpDelta === 0 && (
                <span className="rounded-[2px] border border-vital-mana/45 bg-vital-mana/16 px-1.5 py-0.5 text-[#d9c8ec]">
                  {lang === 'zh' ? '法术已施放' : 'Spell Cast'}
                </span>
              )}
              {combatFeedback.dodgedOrImmune && (
                <span className="rounded-[2px] border border-vital-mana/45 bg-vital-mana/16 px-1.5 py-0.5 text-[#d9c8ec]">
                  {lang === 'zh' ? '免疫 / 闪避（零伤害）' : 'Immune / Dodged (0 DMG)'}
                </span>
              )}
              {combatFeedback.weaponBrokenName && (
                <span className="inline-flex items-center gap-1 rounded-[2px] border border-vital-hp/60 bg-seal-crimson/22 px-1.5 py-0.5 font-semibold text-[#f3b6ae]">
                  <AlertTriangle className="h-3 w-3" />
                  {lang === 'zh'
                    ? `武器损毁：${combatFeedback.weaponBrokenName.zh}`
                    : `Weapon Broken: ${combatFeedback.weaponBrokenName.en}`}
                </span>
              )}
              {combatFeedback.newStatusAlerts.map((alert) => (
                <span
                  key={alert.key}
                  className="inline-flex items-center gap-1 rounded-[2px] border border-vital-hp/50 bg-seal-crimson/18 px-1.5 py-0.5 text-[#f0b4ac]"
                >
                  <AlertTriangle className="h-3 w-3" />
                  {alert.label[lang]}
                </span>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Text Battle Report (Logs) */}
      <div className="flex flex-col gap-1.5">
        <div
          ref={logContainerRef}
          onScroll={handleLogScroll}
          role="log"
          tabIndex={0}
          aria-live="polite"
          aria-label={lang === 'zh' ? '文字战报' : 'Combat Log'}
          className="max-h-44 overflow-y-auto rounded-[2px] border border-paper-warm/10 bg-[#151310] p-3 font-prose text-[13px] leading-relaxed text-[#e8e1d5]"
        >
          {combat.logs.slice(-12).map((entry, idx) => (
            <p
              key={idx}
              className={idx > 0 ? 'mt-1.5 border-t border-paper-warm/8 pt-1.5' : ''}
            >
              {entry[lang]}
            </p>
          ))}
        </div>
        {!autoFollow && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={scrollToLatestLog}
              className="inline-flex items-center gap-1 rounded-[2px] border border-gold-base/40 bg-[#231f19] px-2.5 py-1 font-ledger text-[10.5px] font-medium text-gold-bright hover:border-gold-base/70 hover:bg-[#2c261d] cursor-pointer"
            >
              <ArrowDown className="h-3 w-3" />
              <span>{lang === 'zh' ? '跳转最新战报' : 'Jump to latest'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Combat Formula Breakdown */}
      <div className="rounded-[2px] border border-gold-base/20 bg-ink-surface px-3 py-2 font-ledger text-[11px] text-mist-soft">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            {lang === 'zh' ? '当前武器：' : 'Weapon: '}
            <strong className="text-paper-warm">
              {weapon
                ? `${ITEMS_CATALOG[weapon.itemId].name[lang]} (${lang === 'zh' ? '耐久' : 'Durability'} ${weapon.durability}/${weapon.maxDurability})`
                : lang === 'zh'
                  ? '空手（受反击伤害更高）'
                  : 'Unarmed (higher counter risk)'}
            </strong>
          </span>
          <span className="font-semibold text-gold-bright">
            {preview.totalDamage > preview.finalDamage
              ? lang === 'zh'
                ? `预计物理：主击 ${preview.finalDamage} + 甘蔗 ${preview.sugarcaneExtraDamage}（预计合计 ${preview.totalDamage}）`
                : `Est. Phys: ${preview.finalDamage} + Cane ${preview.sugarcaneExtraDamage} (Total ${preview.totalDamage})`
              : lang === 'zh'
                ? `预计物理伤害 ${preview.finalDamage}`
                : `Est. Physical ${preview.finalDamage}`}
          </span>
        </div>
        <div className="mt-1 text-[10.5px] text-mist-mid">
          {lang === 'zh'
            ? `公式：(基础${preview.baseCombat} + 武器${preview.weaponAtk}) × 增益${preview.buffMultiplier.toFixed(2)} × 饱食${preview.satietyMultiplier.toFixed(2)} → 四舍五入 = ${preview.baseScaledDamage}`
            : `Formula: (${preview.baseCombat} + ${preview.weaponAtk}) × ${preview.buffMultiplier.toFixed(2)} × ${preview.satietyMultiplier.toFixed(2)} → round = ${preview.baseScaledDamage}`}
          {preview.empowerBonus > 0 && (
            <span className="ml-2 text-gold-bright">
              + {lang === 'zh' ? `强力 ${preview.empowerBonus}` : `Empower +${preview.empowerBonus}`}
            </span>
          )}
          {preview.hunterBladeHeavyBonus > 0 && (
            <span className="ml-2 text-[#e8a39a]">
              + {lang === 'zh' ? `猎刃重斩 ${preview.hunterBladeHeavyBonus} (耗2耐久)` : `Heavy Slash +${preview.hunterBladeHeavyBonus}`}
            </span>
          )}
          {preview.skeletonGuardReduction > 0 && (
            <span className="ml-2 text-mist-soft">
              {lang === 'zh' ? `· 残盾减伤 -${preview.skeletonGuardReduction}` : `· Guard -${preview.skeletonGuardReduction}`}
            </span>
          )}
          {preview.bypassesSkeletonGuard && (
            <span className="ml-2 text-gold-bright">
              {lang === 'zh' ? '· 骨刺破盾' : '· Pierces Guard'}
            </span>
          )}
          {preview.weaponSpecialBonus > 0 && preview.weaponSpecialLabel && (
            <span className="ml-2 text-[#e8a39a]">
              + {preview.weaponSpecialLabel[lang]}
            </span>
          )}
          {preview.pillbugShellHalved && (
            <span className="ml-2 text-mist-soft">
              {lang === 'zh' ? '· 缩壳减半(向上取整)' : '· Shell Halved (ceil)'}
            </span>
          )}
          {preview.ravenDodgeHalved && (
            <span className="ml-2 text-mist-soft">
              {lang === 'zh' ? '· 渡鸦闪避减半(向上取整)' : '· Raven Dodge Halved (ceil)'}
            </span>
          )}
          {preview.sugarcaneExtraDamage > 0 && (
            <div className="mt-1 text-gold-bright">
              {preview.totalDamage === preview.finalDamage
                ? (lang === 'zh' ? '主击致死，甘蔗不追加' : 'Lethal primary hit. No cane strike.')
                : <>
                    {lang === 'zh' ? '甘蔗追加（主击未致死）' : 'Cane if target survives'}
                    {` (${preview.baseCombat} + ${COMBAT_CONFIG.sugarcaneBonusBaseDamage}) × ${preview.buffMultiplier.toFixed(2)} × ${preview.satietyMultiplier.toFixed(2)} → ${lang === 'zh' ? '四舍五入' : 'round'} = ${preview.caneScaledDamage}`}
                    {(preview.pillbugShellHalved || preview.ravenDodgeHalved) &&
                      (lang === 'zh' ? ' → 减半向上取整' : ' → half, ceil')}
                    {' = '}{preview.sugarcaneExtraDamage}
                  </>}
            </div>
          )}
          {preview.isCursedBlade && (
            <span className="ml-2 text-[#d4c3e8]">
              {lang === 'zh' ? '· 咒刃零体/饱食消耗' : '· Cursed Blade 0 cost'}
            </span>
          )}
        </div>
      </div>

      {/* Primary Text Action Options */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          disabled={isBusy || !preview.canAttack}
          title={preview.disabledReason?.[lang]}
          onClick={onPhysicalAttack}
          className="ink-btn flex min-h-[42px] items-center justify-center gap-2 rounded-[2px] border border-gold-bright/60 bg-gold-base px-4 py-2 font-display text-sm font-semibold text-gold-ink cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Sword className="h-4 w-4" />
          <span>
            {preview.disabledReason ? (lang === 'zh' ? '物理攻击 · ' : 'Strike · ') + preview.disabledReason[lang] :
              (lang === 'zh'
                ? `${preview.isCursedBlade ? '咒刃斩击' : '物理攻击'} (${staminaChange}体力 / ${-preview.satietyCost}饱食)`
                : `Strike (${preview.totalDamage} DMG, ${staminaChange} Stam / ${-preview.satietyCost} Sat)`)}
          </span>
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={onOpenInventory}
          className="ink-btn flex min-h-[42px] items-center justify-center gap-2 rounded-[2px] border border-paper-warm/20 bg-[#25211c] px-4 py-2 font-ledger text-xs font-medium text-paper-warm cursor-pointer"
        >
          <Backpack className="h-4 w-4 text-gold-base" />
          <span>{lang === 'zh' ? '开启行囊（使用药物/花卉）' : 'Open Satchel (Items/Flowers)'}</span>
        </button>
      </div>

      {/* Independent Spells */}
      {state.knownSpells.length > 0 && (
        <div className="border-t border-paper-warm/10 pt-2.5">
          <div className="mb-2 flex items-center gap-1.5 font-ledger text-[10.5px] font-semibold text-[#b197cf]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{lang === 'zh' ? '独立法术（不继承武器攻击力）' : 'Spells (Independent Scaling)'}</span>
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {state.knownSpells.map((spellId) => {
              const spell = SPELLS_CATALOG[spellId];
              const { canCast } = combatSpellAvailability(state, spellId);
              const disabledReason = getCombatSpellDisabledReason(state, spellId);
              const { cost, description } = combatSpellText(state, spell, lang);
              const disabled = isBusy || !canCast;
              return (
                  <button
                    key={spellId}
                    type="button"
                    disabled={disabled}
                    title={disabledReason?.[lang]}
                    onClick={() => onCastSpell(spellId)}
                    className={`flex flex-col items-start rounded-[2px] border px-2.5 py-2 text-left transition-colors ${
                      disabled
                        ? 'cursor-not-allowed border-paper-warm/10 bg-[#191714] opacity-55'
                        : 'cursor-pointer border-vital-mana/40 bg-[#221e28] hover:border-[#c5addf]/65 hover:bg-[#2a2433]'
                    }`}
                  >
                    <div className="flex w-full flex-wrap items-center justify-between gap-1 font-ledger text-xs font-semibold text-[#e6daf2]">
                      <span>{spell.name[lang]}</span>
                      <span className="text-gold-base">{cost}</span>
                    </div>
                    <span className="mt-0.5 text-[11px] text-[#b4ada0]">
                      {disabledReason ? disabledReason[lang] : description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

      {/* Retreat */}
      {combat.escapeAllowed && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {!retreat.canRetreat && retreat.disabledReason && (
            <span
              id="combat-retreat-reason"
              className="font-ledger text-[11px] text-[#e5877b]"
            >
              {retreat.disabledReason[lang]}
            </span>
          )}
          <button
            type="button"
            disabled={isBusy || !retreat.canRetreat}
            title={retreat.disabledReason?.[lang]}
            aria-describedby={
              !retreat.canRetreat && retreat.disabledReason ? 'combat-retreat-reason' : undefined
            }
            onClick={onRetreat}
            className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-[2px] border border-paper-warm/18 bg-[#24201b] px-3 py-1 font-ledger text-xs text-mist-light hover:border-gold-base/45 hover:text-paper-light cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>
              {lang === 'zh' ? `尝试撤退 (${retreatChange}体力)` : `Retreat (${retreatChange} Stamina)`}
            </span>
          </button>
        </div>
      )}
    </section>
  );
}

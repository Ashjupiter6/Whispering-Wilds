import { Sword, Sparkles, ShieldAlert, LogOut, Snowflake, Skull } from 'lucide-react';
import {
  combatSpellAvailability,
  computePhysicalDamagePreview,
  computeRetreatPreview,
  getCombatSpellDisabledReason,
  getEquippedWeapon,
} from '../game/combat.ts';
import { ITEMS_CATALOG } from '../game/data/items.ts';
import { SPELLS_CATALOG } from '../game/data/spells.ts';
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
}

export function CombatPanel({
  lang,
  state,
  isBusy,
  onPhysicalAttack,
  onCastSpell,
  onRetreat,
  onOpenInventory,
}: CombatPanelProps) {
  const combat = state.combat;
  if (!combat) return null;

  const preview = computePhysicalDamagePreview(state);
  const retreat = computeRetreatPreview(state);
  const retreatChange = retreat.staminaDelta > 0 ? `+${retreat.staminaDelta}` : retreat.staminaDelta;
  const staminaChange = preview.staminaGain > 0 ? `+${preview.staminaGain}` : -preview.staminaCost;
  const weapon = getEquippedWeapon(state);
  const enemyHpPct = Math.max(0, Math.min(100, Math.round((combat.enemyHp / combat.enemyMaxHp) * 100)));

  return (
    <div className="animate-card-reveal flex flex-col gap-3.5 rounded-[5px] border border-[#8f2424]/35 bg-[#f7efdc] p-4 shadow-sm">
      {/* 敌方信息面板 */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#241911]/12 pb-3">
        <div>
          <div className="flex items-center gap-1.5">
            <Skull className="h-4 w-4 text-[#8f2424]" />
            <span className="font-display text-lg font-bold text-[#241911]">
              {combat.enemyName[lang]}
            </span>
            <span className="rounded-[2px] bg-[#241911]/10 px-1.5 py-0.5 font-ledger text-[10px] text-[#4b392a]">
              {lang === 'zh' ? `第 ${combat.round} 回合` : `Round ${combat.round}`}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap gap-1.5 font-ledger text-[11px] text-[#65503e]">
            <span>
              {lang === 'zh' ? `敌人生命: ${combat.enemyHp}/${combat.enemyMaxHp}` : `HP: ${combat.enemyHp}/${combat.enemyMaxHp}`}
            </span>
            <span>·</span>
            <span>{lang === 'zh' ? `攻击力: ${combat.enemyAtk}` : `ATK: ${combat.enemyAtk}`}</span>
            {combat.enemyFrozenTurns > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded bg-[#2d5a7b]/15 px-1 text-[#1c4b6e]">
                <Snowflake className="h-3 w-3" />
                {lang === 'zh' ? '已冻结' : 'Frozen'}
              </span>
            )}
            {combat.enemyPoisonTurns > 0 && (
              <span className="rounded bg-[#285935]/15 px-1 text-[#1f4a2a]">
                {lang === 'zh' ? `中毒(${combat.enemyPoisonTurns})` : `Poison(${combat.enemyPoisonTurns})`}
              </span>
            )}
            {(combat.enemyWeakenedCountersLeft ?? 0) > 0 && (
              <span className="rounded bg-[#7b4c2d]/15 px-1 text-[#633a1e]">
                {lang === 'zh' ? `乏力(${combat.enemyWeakenedCountersLeft})` : `Weakened(${combat.enemyWeakenedCountersLeft})`}
              </span>
            )}
            {(combat.empowerStrikesLeft ?? 0) > 0 && (
              <span className="rounded bg-[#a85412]/15 px-1 text-[#8a420c]">
                {lang === 'zh' ? `强力(${combat.empowerStrikesLeft})` : `Empowered(${combat.empowerStrikesLeft})`}
              </span>
            )}
            {(combat.barrierRemaining ?? 0) > 0 && (
              <span className="rounded bg-[#2d5a7b]/15 px-1 text-[#1c4b6e]">
                {lang === 'zh' ? `屏障(${combat.barrierRemaining})` : `Barrier(${combat.barrierRemaining})`}
              </span>
            )}
            {combat.enemyId === 'skeleton_swordsman' && !combat.enemyFirstPhysicalGuardUsed && (
              <span className="rounded bg-[#4b392a]/15 px-1 text-[#35261a]">
                {lang === 'zh' ? '残盾格挡(-3)' : 'First-Hit Guard (-3)'}
              </span>
            )}
            {combat.enemyId === 'pillbug' && combat.round % 2 === 0 && (
              <span className="rounded bg-[#4b392a]/15 px-1 text-[#35261a]">
                {lang === 'zh' ? '偶数缩壳(普攻减半)' : 'Shell Curled (Half Phys)'}
              </span>
            )}
            {(combat.boarKingNextCounterBonus ?? 0) > 0 && (
              <span className="rounded bg-[#8f2424]/15 px-1 text-[#8f2424]">
                {lang === 'zh' ? `狂暴蓄力(+${combat.boarKingNextCounterBonus}攻)` : `Enraged (+${combat.boarKingNextCounterBonus} ATK)`}
              </span>
            )}
            {combat.shadowDodgePending && (
              <span className="rounded bg-[#5c3a72]/15 px-1 text-[#5c3a72]">
                {lang === 'zh' ? '影子闪避就绪' : 'Shadow Dodge Ready'}
              </span>
            )}
            {(combat.monkeyStolenGold ?? 0) > 0 && (
              <span className="rounded bg-[#a85412]/15 px-1 text-[#8a420c]">
                {lang === 'zh' ? `藏金 ${combat.monkeyStolenGold}` : `Stashed ${combat.monkeyStolenGold}G`}
              </span>
            )}
          </div>
        </div>

        {combat.immuneAllDamageThisCombat && (
          <span className="rounded-[3px] border border-[#6d3a7c]/40 bg-[#6d3a7c]/12 px-2 py-1 font-ledger text-[10px] font-semibold text-[#552863]">
            {lang === 'zh' ? '❀ 鬼魅：本战免疫所有伤害' : 'Phantom: Damage Immune'}
          </span>
        )}
      </div>

      {/* 敌人血条 */}
      <div className="h-2.5 w-full overflow-hidden rounded-[2px] bg-[#241911]/15">
        <div
          className="h-full bg-[#8f2424] transition-all duration-200"
          style={{ width: `${enemyHpPct}%` }}
        />
      </div>

      {/* 物理公式拆解预览 */}
      <div className="rounded-[4px] border border-[#241911]/14 bg-[#efe4ca]/85 p-2.5 font-ledger text-[11px] text-[#35261a]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            {lang === 'zh' ? '当前武器：' : 'Weapon: '}
            <strong className="text-[#241911]">
              {weapon
                ? `${ITEMS_CATALOG[weapon.itemId].name[lang]} (${lang === 'zh' ? '耐久' : 'Durability'} ${weapon.durability}/${weapon.maxDurability})`
                : lang === 'zh'
                  ? '空手（受反击伤害更高）'
                  : 'Unarmed (higher counter risk)'}
            </strong>
          </span>
          <span className="font-semibold text-[#a85412]">
            {lang === 'zh' ? `预计物理伤害: ${preview.finalDamage}` : `Est. Hit: ${preview.finalDamage}`}
          </span>
        </div>
        <div className="mt-1 text-[10.5px] text-[#65503e]">
          {lang === 'zh'
            ? `公式: (基础${preview.baseCombat} + 武器${preview.weaponAtk}) × 增益${preview.buffMultiplier.toFixed(2)} × 饱食${preview.satietyMultiplier.toFixed(2)}`
            : `Formula: (${preview.baseCombat} + ${preview.weaponAtk}) × ${preview.buffMultiplier.toFixed(2)} × ${preview.satietyMultiplier.toFixed(2)}`}
          {preview.empowerBonus > 0 && (
            <span className="ml-2 font-semibold text-[#a85412]">
              + {lang === 'zh' ? `强力 ${preview.empowerBonus}` : `Empower +${preview.empowerBonus}`}
            </span>
          )}
          {preview.hunterBladeHeavyBonus > 0 && (
            <span className="ml-2 font-semibold text-[#8f2424]">
              + {lang === 'zh' ? `猎刃重斩 ${preview.hunterBladeHeavyBonus} (耗2耐久)` : `Heavy Slash +${preview.hunterBladeHeavyBonus} (2 Dur)`}
            </span>
          )}
          {preview.skeletonGuardReduction > 0 && (
            <span className="ml-2 font-semibold text-[#4b392a]">
              {lang === 'zh' ? `· 残盾减伤 -${preview.skeletonGuardReduction}` : `· Shield Guard -${preview.skeletonGuardReduction}`}
            </span>
          )}
          {preview.bypassesSkeletonGuard && (
            <span className="ml-2 font-semibold text-[#285935]">
              {lang === 'zh' ? '· 骨刺破盾' : '· Pierces Guard'}
            </span>
          )}
          {preview.weaponSpecialBonus > 0 && preview.weaponSpecialLabel && (
            <span className="ml-2 font-semibold text-[#8f2424]">
              + {preview.weaponSpecialLabel[lang]}
            </span>
          )}
          {preview.pillbugShellHalved && (
            <span className="ml-2 font-semibold text-[#4b392a]">
              {lang === 'zh' ? '· 缩壳减半(向上取整)' : '· Shell Halved (ceil)'}
            </span>
          )}
          {preview.sugarcaneExtraDamage > 0 && (
            <span className="ml-2 font-semibold text-[#285935]">
              + {lang === 'zh' ? `甘蔗额外打击 ${preview.sugarcaneExtraDamage}` : `Sugarcane +${preview.sugarcaneExtraDamage}`}
            </span>
          )}
          {preview.isCursedBlade && (
            <span className="ml-2 font-semibold text-[#5c3a72]">
              {lang === 'zh' ? '· 咒刃零体/饱食消耗' : '· Cursed Blade 0 cost'}
            </span>
          )}
        </div>
      </div>

      {/* 战斗操作按钮 */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          disabled={isBusy || !preview.canAttack}
          title={preview.disabledReason?.[lang]}
          onClick={onPhysicalAttack}
          className="flex min-h-[42px] items-center justify-center gap-2 rounded-[4px] bg-[#8f2424] px-4 py-2 font-display text-sm font-semibold text-[#fdf8ec] transition-colors hover:bg-[#731c1c] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Sword className="h-4 w-4" />
          <span>
            {preview.disabledReason?.[lang] ?? (lang === 'zh'
              ? `${preview.isCursedBlade ? '咒刃斩击' : '物理攻击'} (${staminaChange}体力 / ${-preview.satietyCost}饱食)`
              : `Strike (${preview.finalDamage} DMG, ${staminaChange} Stamina / ${-preview.satietyCost} Satiety)`)}
          </span>
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={onOpenInventory}
          className="flex min-h-[42px] items-center justify-center gap-2 rounded-[4px] border border-[#241911]/25 bg-[#efe4ca] px-4 py-2 font-ledger text-xs font-semibold text-[#241911] hover:bg-[#e3d1a9]"
        >
          <ShieldAlert className="h-4 w-4 text-[#a85412]" />
          <span>{lang === 'zh' ? '打开行囊（使用药物/花卉）' : 'Open Satchel (Items/Flowers)'}</span>
        </button>
      </div>

      {/* 独立法术列表 */}
      {state.knownSpells.length > 0 && (
        <div className="border-t border-[#241911]/12 pt-2.5">
          <div className="mb-1.5 flex items-center gap-1 font-ledger text-[10.5px] font-semibold text-[#2d5a7b]">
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
                  onClick={() => onCastSpell(spellId)}
                  className={`flex flex-col items-start rounded-[3px] border px-2.5 py-1.5 text-left transition-colors ${
                    disabled
                      ? 'cursor-not-allowed border-[#241911]/12 bg-[#e8dcc0] opacity-60'
                      : 'border-[#2d5a7b]/35 bg-[#e6eef2] hover:bg-[#d8e6ed]'
                  }`}
                >
                  <div className="flex w-full flex-wrap items-center justify-between gap-1 font-ledger text-xs font-semibold text-[#1d3f57]">
                    <span>{spell.name[lang]}</span>
                    <span>{cost}</span>
                  </div>
                  <span className="mt-0.5 text-[11px] text-[#4b392a]">
                    {disabledReason ? disabledReason[lang] : description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 撤退 */}
      {combat.escapeAllowed && (
        <button
          type="button"
          disabled={isBusy || !retreat.canRetreat}
          title={retreat.disabledReason?.[lang]}
          onClick={onRetreat}
          className="inline-flex min-h-[34px] items-center justify-center gap-1.5 self-end rounded-[3px] border border-[#241911]/20 bg-[#ebe0c5] px-3 py-1 font-ledger text-xs text-[#4b392a] hover:bg-[#e1d0a8] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{lang === 'zh' ? `尝试撤退 (${retreatChange}体力)` : `Retreat (${retreatChange} Stamina)`}</span>
        </button>
      )}

      {/* 战斗日志 */}
      <div className="max-h-40 overflow-y-auto rounded-[3px] border border-[#241911]/12 bg-[#ebe0c5]/70 p-2.5 font-prose text-xs leading-relaxed text-[#241911]">
        {combat.logs.slice(-6).map((entry, idx) => (
          <p key={idx} className={idx > 0 ? 'mt-1 border-t border-[#241911]/8 pt-1' : ''}>
            {entry[lang]}
          </p>
        ))}
      </div>
    </div>
  );
}

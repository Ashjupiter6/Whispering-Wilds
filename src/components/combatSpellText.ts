import { combatSpellSanityDelta, getEffectiveCombatSpellManaCost } from '../game/combat.ts';
import { applySanityDelta } from '../game/engine.ts';
import type { SpellDefinition } from '../game/data/spells.ts';
import type { GameState, Language } from '../game/types.ts';

/** 战斗面板和人物页使用同一费用。免蓝时目录叙述含原价，改为按定义列出实际效果。 */
export function combatSpellText(state: GameState, spell: SpellDefinition, lang: Language) {
  const zh = lang === 'zh';
  if (spell.explorationEffect) {
    const mana = spell.manaCost;
    const cost = zh ? `${mana} 法力` : `${mana} MP`;
    const delta = applySanityDelta(state, spell.sanityDeltaOnCast).sanity - state.sanity;
    const baseDesc = spell.description[lang];
    const description =
      delta === spell.sanityDeltaOnCast
        ? baseDesc
        : `${baseDesc} · ${zh ? `当前实际理智 ${delta > 0 ? '+' : ''}${delta}` : `Actual Sanity ${delta > 0 ? '+' : ''}${delta}`}`;
    return { cost, delta, description };
  }
  const mana = getEffectiveCombatSpellManaCost(state, spell);
  const cost = zh ? `${mana} 法力` : `${mana} MP`;
  const delta = applySanityDelta(state, combatSpellSanityDelta(state, spell)).sanity - state.sanity;
  const free = mana < spell.manaCost;
  if (!free && delta === spell.sanityDeltaOnCast) return { cost, delta, description: spell.description[lang] };

  const effects: string[] = [];
  if (spell.multiHitSpellDamage) {
    const { hits, perHit } = spell.multiHitSpellDamage;
    effects.push(zh ? `${hits}×${perHit} 法术伤害` : `${hits}×${perHit} spell damage`);
  } else if (spell.baseDamage) {
    const bonus =
      spell.lowSanityBonusDamage && state.sanity < spell.lowSanityBonusDamage.threshold
        ? spell.lowSanityBonusDamage.bonus
        : 0;
    const total = spell.baseDamage + bonus;
    effects.push(
      zh
        ? `${spell.isFireDamage ? '火焰伤害' : '伤害'} ${total}`
        : `${total} ${spell.isFireDamage ? 'fire ' : ''}damage`
    );
  }
  if (spell.weakenEnemyCounters) {
    const { count, atkReduction } = spell.weakenEnemyCounters;
    effects.push(
      zh ? `下 ${count} 次反击 -${atkReduction}` : `Next ${count} counters -${atkReduction}`
    );
  }
  if (spell.empowerStrikes) {
    const { count, bonusDamage } = spell.empowerStrikes;
    effects.push(
      zh ? `下 ${count} 次普攻 +${bonusDamage}` : `Next ${count} strikes +${bonusDamage}`
    );
  }
  if (spell.barrierAbsorb) {
    effects.push(zh ? `抵挡 ${spell.barrierAbsorb} 反击伤` : `Absorb ${spell.barrierAbsorb} counter DMG`);
  }
  if (spell.dodgeNextCounter) {
    effects.push(zh ? '躲开下次反击' : 'Dodge next counter');
  }
  if (spell.skipNormalEnemyCounterThisRound) {
    effects.push(zh ? '普通敌人本轮禁反击' : 'Normal foe skips counter');
  }
  if (spell.freezeTurns) {
    const turns = spell.freezeTurns;
    effects.push(zh ? `冻结 ${turns} 回合` : `Freeze for ${turns} ${turns === 1 ? 'round' : 'rounds'}`);
  }
  if (spell.freezeNonBossTurns) {
    effects.push(zh ? `冻结非首领 ${spell.freezeNonBossTurns} 回合` : `Freeze non-boss ${spell.freezeNonBossTurns}r`);
  }
  if (spell.healHp) effects.push(zh ? `生命 +${spell.healHp}` : `HP +${spell.healHp}`);
  if (spell.curesBleeding) effects.push(zh ? '解除流血' : 'Cure Bleeding');
  if (spell.healStamina) effects.push(zh ? `体力 +${spell.healStamina}` : `Stamina +${spell.healStamina}`);
  effects.push(`${zh ? '理智' : 'Sanity'} ${delta > 0 ? '+' : ''}${delta}`);
  return {
    cost: free ? cost + (zh ? ' · 融入暗影首施免蓝' : ' · Shadow Meld (first cast)') : cost,
    delta,
    description: effects.join(' · '),
  };
}

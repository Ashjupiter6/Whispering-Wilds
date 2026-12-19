import { getEffectiveCombatSpellManaCost } from '../game/combat.ts';
import type { SpellDefinition } from '../game/data/spells.ts';
import type { GameState, Language } from '../game/types.ts';

/** 战斗面板和人物页使用同一费用。免蓝时目录叙述含原价，改为按定义列出实际效果。 */
export function combatSpellText(state: GameState, spell: SpellDefinition, lang: Language) {
  const zh = lang === 'zh';
  const mana = getEffectiveCombatSpellManaCost(state, spell);
  const cost = zh ? `${mana} 法力` : `${mana} MP`;
  if (mana === spell.manaCost) return { cost, description: spell.description[lang] };

  const effects: string[] = [];
  if (spell.baseDamage) {
    effects.push(
      zh
        ? `${spell.isFireDamage ? '火焰伤害' : '伤害'} ${spell.baseDamage}`
        : `${spell.baseDamage} ${spell.isFireDamage ? 'fire ' : ''}damage`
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
  if (spell.freezeTurns) {
    const turns = spell.freezeTurns;
    effects.push(zh ? `冻结 ${turns} 回合` : `Freeze for ${turns} ${turns === 1 ? 'round' : 'rounds'}`);
  }
  if (spell.healHp) effects.push(zh ? `生命 +${spell.healHp}` : `HP +${spell.healHp}`);
  if (spell.healStamina) effects.push(zh ? `体力 +${spell.healStamina}` : `Stamina +${spell.healStamina}`);
  const delta = spell.sanityDeltaOnCast;
  if (delta !== 0) {
    effects.push(`${zh ? '理智' : 'Sanity'} ${delta > 0 ? '+' : ''}${delta}`);
  }
  return {
    cost: cost + (zh ? ' · 融入暗影首施免蓝' : ' · Shadow Meld (first cast)'),
    description: effects.join(' · '),
  };
}

import { combatSpellSanityDelta, getEffectiveCombatSpellManaCost } from '../game/combat.ts';
import { applySanityDelta } from '../game/engine.ts';
import type { SpellDefinition } from '../game/data/spells.ts';
import type { GameState, Language } from '../game/types.ts';

/** 战斗面板和人物页使用同一费用。免蓝时目录叙述含原价，改为按定义列出实际效果。 */
export function combatSpellText(state: GameState, spell: SpellDefinition, lang: Language) {
  const zh = lang === 'zh';
  const mana = getEffectiveCombatSpellManaCost(state, spell);
  const cost = zh ? `${mana} 法力` : `${mana} MP`;
  const delta = applySanityDelta(state, combatSpellSanityDelta(state, spell)).sanity - state.sanity;
  const free = mana < spell.manaCost;
  if (!free && delta === spell.sanityDeltaOnCast) return { cost, delta, description: spell.description[lang] };

  const effects: string[] = [];
  if (spell.baseDamage) effects.push(zh ? `伤害 ${spell.baseDamage}` : `${spell.baseDamage} damage`);
  if (spell.freezeTurns) {
    const turns = spell.freezeTurns;
    effects.push(zh ? `冻结 ${turns} 回合` : `Freeze for ${turns} ${turns === 1 ? 'round' : 'rounds'}`);
  }
  if (spell.healHp) effects.push(zh ? `生命 +${spell.healHp}` : `HP +${spell.healHp}`);
  if (spell.healStamina) effects.push(zh ? `体力 +${spell.healStamina}` : `Stamina +${spell.healStamina}`);
  effects.push(`${zh ? '理智' : 'Sanity'} ${delta > 0 ? '+' : ''}${delta}`);
  return {
    cost: free ? cost + (zh ? ' · 融入暗影首施免蓝' : ' · Shadow Meld (first cast)') : cost,
    delta,
    description: effects.join(' · '),
  };
}

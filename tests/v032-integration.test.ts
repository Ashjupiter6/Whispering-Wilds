import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STATUS_CONFIG } from '../src/game/config.ts';
import { SPELLS_CATALOG } from '../src/game/data/spells.ts';
import {
  createInventoryItem, performCombatAttack, performCombatSpell, resolveEventChoice,
} from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import { isCaravanWanted } from '../src/game/events/worldRelations.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

for (const direct of [false, true]) {
  test('集成：主动袭击散商时独立判断通缉、首施和咒刃归属，致死来源为' + (direct ? '末点咒刃' : '法术'), () => {
    const { state, world } = newSession();
    const blade = { ...createInventoryItem('cursed_blade', 1, fixedRoll), durability: 1 };
    const encounter = enterEvent({
      ...state, currentNodeId: 'pine_trail', inventory: [blade], equippedWeaponInstanceId: blade.instanceId,
      sanity: 40, maxSanity: 65, mana: 0, knownSpells: ['frost_needle'],
      flowerLanguage: { ...state.flowerLanguage, permanent: ['shadow_meld'] },
    }, 'npc_wanderer_peddler', { reason: 'encounter' });
    const start = resolveEventChoice(encounter, world, 'rob_wanderer', fixedRoll);
    assert.equal(start.error, undefined);
    const { combat } = start.state;
    assert.ok(combat?.initiatedByPlayerAssault);
    assert.equal(combat.hasCastSpell, false);
    assert.equal(combat.shadowMeldFreeSpellUsed, false);
    assert.equal(isCaravanWanted(start.world), false);
    const turn = { ...start.state, combat: { ...combat, enemyHp: 1 } };
    const win = direct
      ? performCombatAttack(turn, start.world, fixedRoll)
      : performCombatSpell(turn, start.world, 'frost_needle', fixedRoll);
    assert.equal(win.state.combat, null);
    assert.equal(isCaravanWanted(win.world), true);
    assert.equal(win.state.sanity, turn.sanity + (direct
      ? STATUS_CONFIG.cursedBladeKillSanityGain : SPELLS_CATALOG.frost_needle.sanityDeltaOnCast));
    assert.equal(win.state.inventory.find(i => i.instanceId === blade.instanceId)?.durability, direct ? 0 : 1);
  });
}

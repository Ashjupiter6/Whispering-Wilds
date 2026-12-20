import assert from 'node:assert/strict';
import { newSession } from '../v011-fixtures.ts';
import { choiceSession } from './v051-choices.mjs';
import { GAME_EVENTS } from '../../src/game/events/registry.ts';
import { createCombatState } from '../../src/game/combat.ts';
import { COMBAT_CONFIG } from '../../src/game/config.ts';
import { RUN_STORAGE_KEY, WORLD_STORAGE_KEY } from '../../src/game/storage.ts';

const scenarios = [
  ['ignite_rescue_beacon','VICTORY_BEACON','ending_escape'],
  ['embrace_wilds_covenant','VICTORY_COVENANT','ending_covenant'],
  ['ending_dawn_warden','VICTORY_DAWN_WARDEN','ending_dawn_warden','wanderers'],
  ['ending_verdant_cycle','VICTORY_VERDANT_CYCLE','ending_verdant_cycle','wild_spirits'],
  ['ending_abyssal_sovereign','VICTORY_ABYSSAL_SOVEREIGN','ending_abyssal_sovereign','darkkin_court'],
  ['ending_ashen_loner','VICTORY_ASHEN_LONER','ending_ashen_loner'],
  [null,'DEATH_NORMAL','blizzard'],
  [null,'DEVOURED_BY_WILDS','blizzard'],
];

export async function checkEndings({fresh,resume,shot,textOnly=false}){
  const event=GAME_EVENTS.find(e=>e.id==='main_wilds_core_finale');
  const results=[];
  for(const lang of ['zh','en']){
    const p=await fresh(lang==='zh'?1440:360,900,{reducedMotion:lang==='zh'?'no-preference':'reduce'});
    for(const [id,ending,art,faction] of scenarios){
      console.log(lang,ending);
      const choice=event.choices.find(c=>c.id===id);
      const session=id?choiceSession(event,choice):newSession();
      const {state,world}=session;
      if(id){
        state.wildsCall=100;
        for(const k in state.factionReputations) state.factionReputations[k]=k===faction?6:0;
      }else{
        if(ending==='DEATH_NORMAL') state.hp=1;
        else Object.assign(state,{sanity:12,inventory:[],knownSpells:[],stamina:COMBAT_CONFIG.attackStaminaCost,mana:0,equippedWeaponInstanceId:null});
        session.state=createCombatState('boss_raven',state).nextState;
      }
      await resume(p,session,lang);
      if(id) await p.getByText(choice.label[lang],{exact:true}).click();
      else await p.getByRole('button',{name:/物理攻击|Strike/i}).click();
      const card=p.locator('.last-leaf');
      await card.waitFor();
      assert.equal(await card.getAttribute('data-ending'),ending);
      const picture=card.locator('[data-scene-art]');
      if(textOnly){
        assert.equal(await card.locator('img,image,[data-scene-art]').count(),0);
      }else{
        assert.equal(await picture.getAttribute('data-scene-art'),art);
        await picture.locator('img').evaluate(img=>img.decode());
      }
      assert.ok((await card.innerText()).length>40);
      const result=await p.evaluate(([rk,wk])=>{
        const {world,hasActiveRun}=JSON.parse(localStorage.getItem(wk));
        return [world.pastRuns.at(-1)?.ending,world.generation,world.corpses.length,hasActiveRun,localStorage.getItem(rk)===null];
      },[RUN_STORAGE_KEY,WORLD_STORAGE_KEY]);
      assert.deepEqual(result,[ending,world.generation+1,world.corpses.length+Number(ending==='DEATH_NORMAL'),false,true]);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(lang==='zh'){
        if(!id) await p.waitForTimeout(510);
        await shot(p,ending.toLowerCase());
      }
      results.push({lang,ending,art:textOnly?null:art,committed:true});
    }
    await p.close();
  }
  return results;
}

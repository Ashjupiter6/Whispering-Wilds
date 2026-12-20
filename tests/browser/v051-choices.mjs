import assert from 'node:assert/strict';
import { newSession, fixedRoll } from '../v011-fixtures.ts';
import { enterEvent } from '../../src/game/eventProgress.ts';
import { createInventoryItem, finalizeDeathCheck, recruitCompanion, resolveEventChoice } from '../../src/game/engine.ts';
import { previewChoice } from '../../src/game/actionPreviews.ts';
import { getVisibleEventChoices } from '../../src/game/events/conditions.ts';
import { GAME_EVENTS } from '../../src/game/events/registry.ts';
import { ITEMS_CATALOG } from '../../src/game/data/items.ts';
import { SPELLS_CATALOG } from '../../src/game/data/spells.ts';
import { RUN_STORAGE_KEY, WORLD_STORAGE_KEY } from '../../src/game/storage.ts';
import eventSites from './v051-event-sites.json' with {type:'json'};

// Known encounter sites from the project's V0.5.0 integration QA fixtures.
export function choiceSession(event,choice){
  let {state,world}=newSession();
  const prior=newSession();
  world=finalizeDeathCheck({...prior.state,hp:0},world,{zh:'前代',en:'Past'},fixedRoll).world;
  const condition=choice.condition || {};
  Object.assign(state,{
    generation:world.generation,currentNodeId:eventSites[event.id],
    hp:90,maxHp:90,stamina:140,maxStamina:140,satiety:100,
    sanity:Math.min(condition.maxSanity??90,Math.max(condition.minSanity??0,40)),maxSanity:90,
    wildsCall:Math.max(condition.minWildsCall??0,Math.min(condition.maxWildsCall??100,85)),
    mana:80,maxMana:80,gold:500,knownSpells:Object.keys(SPELLS_CATALOG),
    inventory:Object.keys(ITEMS_CATALOG).map(id=>createInventoryItem(id,5,fixedRoll)),
    factionReputations:Object.fromEntries(Object.keys(state.factionReputations).map(id=>[id,12])),
  });
  state.equippedWeaponInstanceId=state.inventory.find(item=>item.itemId==='life_blade').instanceId;
  if(event.category==='growth') state.inventory=state.inventory.filter(item=>!['toxic_spore_gland','cursed_blade'].includes(item.itemId));
  if(event.category==='history') world.corpses[0].nodeId=state.currentNodeId;
  if(condition.requiredCompanionNpcId) state=recruitCompanion(state,condition.requiredCompanionNpcId);
  if(condition.requiresSlainUniqueNpcIds) world.slainUniqueNpcIds=condition.requiresSlainUniqueNpcIds;
  if(condition.requiredWorldFlagsAll){
    const source=event.choices.find(c=>c.declaredWorldFlags?.includes(condition.requiredWorldFlagsAll[0]));
    world=resolveEventChoice(enterEvent(state,event.id,{reason:'encounter'}),world,source.id,fixedRoll).world;
  }
  if(condition.requiredRunFlagsAll){
    if(condition.requiredRunFlagsAll.includes('v3_arc_hu_covenant')){
      state=resolveEventChoice(enterEvent(state,'v3_arc_hunger_03',{reason:'encounter'}),world,'v3_arc_hu03_feast_offering',fixedRoll).state;
    }else{
      world.worldFlags=['world_wilds_heart_slain'];
      state.worldMemory=[{flag:'defeated_wilds_heart_boss',label:{zh:'击败荒野之心',en:'Heart defeated'},turn:0}];
    }
  }
  const relations=world.worldRelations;
  if(condition.requireRavenGrudge) relations.raven.grudgeSeq=1;
  if(condition.requireCaravanWanted) relations.caravan.wantedSeq=1;
  if(condition.requireUnredeemedPawnedMemory) relations.raven.pawnedMemoryGens=[1];
  if(condition.requireUnconsumedGentleOrchard) relations.orchard.gentleGrantedGens=[1];
  return {state:enterEvent(state,event.id,{reason:'encounter'}),world};
}

export async function checkChoices({fresh,resume},workers=6){
  const cases=['zh','en'].flatMap(lang=>GAME_EVENTS.flatMap(event=>event.choices.map(choice=>({lang,event,choice}))));
  assert.equal(cases.length,1120);
  let next=0;
  const totals={zh:0,en:0};
  const failures=[];
  await Promise.all(Array.from({length:workers},async()=>{
    const page=await fresh(390,844,{reducedMotion:'reduce'});
    try {
      while(next<cases.length){
        const {lang,event,choice}=cases[next++];
        try{
          const session=choiceSession(event,choice);
          const visible=getVisibleEventChoices(event,session.state,session.world).find(entry=>entry.choice.id===choice.id);
          const expected=visible.choice.label[lang];
          await resume(page,session,lang);
          // Match the label itself, including punctuation and identical hint text elsewhere.
          const button=page.locator('.ink-choice-row').filter({has:page.getByText(expected,{exact:true})});
          assert.equal(await button.count(),1);
          assert.equal(await button.locator('.ink-choice-label').textContent(),expected);
          assert.ok(await button.locator('.ink-choice-label,.ink-choice-cost,.choice-condition').evaluateAll(elements=>elements.every(el=>{
            const r=el.getBoundingClientRect(), b=el.closest('button').getBoundingClientRect();
            return el.checkVisibility() && r.width>0 && el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1 &&
              r.left>=0 && r.right<=innerWidth && r.top>=b.top && r.bottom<=b.bottom+1;
          })));
          const {delta}=previewChoice(session.state,session.world,event,visible.choice);
          if(delta!==null){
            const amount=delta>0?'+'+delta:String(delta);
            const cost=lang==='zh'?'体力 '+amount:amount+' Stamina';
            assert.ok((await button.locator('.ink-choice-cost').textContent()).includes(cost));
          }
          assert.ok(await button.isEnabled());
          await button.click();
          await page.waitForFunction(([rk,wk])=>{
            const w=JSON.parse(localStorage.getItem(wk)),r=JSON.parse(localStorage.getItem(rk));
            return w?.version===1 && (w.hasActiveRun?r?.current?.commitId===w.commitId:!r);
          },[RUN_STORAGE_KEY,WORLD_STORAGE_KEY],{timeout:3500});
          totals[lang]++;
        }catch(e){ failures.push({lang,event:event.id,choice:choice.id,reason:e.message.split('\n')[0]}); }
        if((totals.zh+totals.en+failures.length)%160===0)console.log('Choices',totals,'failures',failures.length);
      }
    }finally{await page.context().close();}
  }));
  return {totals,failures};
}

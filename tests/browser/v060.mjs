import assert from 'node:assert/strict';
import {newSession,fixedRoll} from '../v011-fixtures.ts';
import {createCombatState} from '../../src/game/combat.ts';
import {enterEvent} from '../../src/game/eventProgress.ts';
import {resolveEventChoice,createInventoryItem} from '../../src/game/engine.ts';
import {GAME_EVENTS} from '../../src/game/events/registry.ts';
import {RUN_STORAGE_KEY as run,WORLD_STORAGE_KEY as world} from '../../src/game/storage.ts';
import {PRESENTATION_SETTINGS_KEY as prefs} from '../../src/game/presentationSettings.ts';
import {SFX_ASSET_MANIFEST,AMBIENT_ASSET_MANIFEST} from '../../src/assets/audio/manifest.ts';
import {checkEndings} from './v051-endings.mjs';
import {choiceSession} from './v051-choices.mjs';

// Observe real Web Audio source starts and sample the master bus without replacing playback.
export function observeAudio(){
  window.starts=[];
  window.motionLog=[];
  document.addEventListener('animationstart',e=>window.motionLog.push(e.animationName));
  const start=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...args){
    const result=start.apply(this,args);
    const h=window.Howler?._howls.find(h=>h._sounds.some(s=>s._node?.bufferSource===this));
    if(h){
      const name=h._src.startsWith('data:')?'fallback':h._src.split('/').pop().split('.')[0];
      window.starts.push(name);
    }
    return result;
  };
  window.mix=()=>{
    if(!window.Howler?.ctx)return [];
    return Howler._howls.flatMap(h=>h._sounds.filter(s=>h.playing(s._id)).map(s=>[
      h._src.split('/').pop().split('.')[0],s._node.gain.value
    ]));
  };
  window.level=()=>{
    if(!window.Howler?.masterGain)return 0;
    if(!window.probe){
      window.probe=Howler.ctx.createAnalyser();
      Howler.masterGain.connect(probe);
    }
    const data=new Float32Array(probe.fftSize);
    probe.getFloatTimeDomainData(data);
    return Math.max(...data.map(Math.abs));
  };
}

const nav=(p,i)=>p.locator('nav button').nth(i).click();
const attack=p=>p.getByRole('button',{name:/物理攻击|Strike/i});
const toggle=p=>p.getByRole('button',{name:/纯文字模式|Text-Only Mode/});
const waitCue=(p,c)=>p.waitForFunction(c=>starts.includes(c),c);
const mix=p=>p.evaluate(()=>mix());
const output=p=>p.waitForFunction(()=>level()>0.00001);
const stateValue=(p,key)=>p.evaluate(([k,key])=>JSON.parse(localStorage.getItem(k)).current.state[key],[run,key]);

async function audio({fresh,resume}){
  const p=await fresh();
  const session=newSession();
  await resume(p,session);
  await waitCue(p,'ui_confirm');
  await waitCue(p,'camp');
  await output(p);
  assert.equal(await p.evaluate(()=>Howler.ctx.state),'running');
  const files=[...Object.values(SFX_ASSET_MANIFEST),...Object.values(AMBIENT_ASSET_MANIFEST)];
  // Independently play every published WAV through real Web Audio. Do not substitute the app's own cues.
  const peaks=await p.evaluate(async files=>{
    const ctx=Howler.ctx;
    const meter=ctx.createAnalyser();
    meter.connect(ctx.destination);
    const data=new Float32Array(2048),peaks={};
    for(const {id,file} of files){
      const res=await fetch(file);
      if(res.status!==200||res.headers.get('content-type')!=='audio/wav')throw Error(file);
      const src=ctx.createBufferSource();
      src.buffer=await ctx.decodeAudioData(await res.arrayBuffer());
      src.connect(meter);
      src.start();
      let peak=0;
      for(let i=0;i<15&&!peak;i++){
        await new Promise(r=>setTimeout(r,20));
        meter.getFloatTimeDomainData(data);
        peak=Math.max(...data.map(Math.abs));
      }
      src.stop();
      src.disconnect();
      peaks[id]=peak;
      await new Promise(r=>setTimeout(r,60));
    }
    return peaks;
  },files);
  assert.equal(Object.keys(peaks).length,42);
  for(const [id,v] of Object.entries(peaks))assert.ok(v>0,id);
  const change=async(id,value)=>{
    await p.locator('#vol-'+id).fill(String(value));
    await p.waitForFunction(([k,id,v])=>JSON.parse(localStorage.getItem(k))[id+'Volume']===v,[prefs,id,value]);
  };
  await nav(p,5);
  const mute=p.getByRole('switch',{name:/一键静音|已静音/});
  const silent=async()=>{await p.waitForTimeout(165);assert.equal(await p.evaluate(()=>level()),0)};
  await mute.click();await silent();await mute.click();await output(p);
  for(const k of ['master','ambient']){
    await change(k,0);await silent();
    await change(k,100);await output(p);
  }
  await change('ui',0);
  await p.evaluate(()=>starts.length=0);
  await nav(p,1);await nav(p,5);
  assert.deepEqual(await p.evaluate(()=>starts),[]);
  await change('ui',100);await nav(p,0);
  await waitCue(p,'ui_switch');
  const before=await mix(p);
  await p.getByRole('button',{name:/霜松猎径/}).first().click();
  await waitCue(p,'pine_forest');
  await p.waitForTimeout(800);
  const during=await mix(p);
  await p.waitForTimeout(1550);
  const after=await mix(p);
  console.log({before,during,after});
  const gain=(list,key)=>list.find(([id])=>id===key)?.[1]??0;
  assert.ok(gain(before,'camp')>gain(during,'camp')&&gain(during,'camp')>0);
  assert.ok(gain(after,'pine_forest')>gain(during,'pine_forest')&&gain(during,'pine_forest')>0);
  assert.equal(gain(after,'camp'),0);
  const scenes=[];
  for(const [node,scene] of [['whisper_rift','cliff'],['howling_ridge','snowfield'],['fungal_bog','mycelium_marsh'],['old_altar','ruins'],['wilds_core','wilds_core']]){
    const s=newSession();
    Object.assign(s.state,{currentNodeId:node,weather:'Clear'});
    await resume(p,s);
    await waitCue(p,scene);await output(p);
    await p.waitForFunction(scene=>mix().some(([name,v])=>name===scene&&v>0.01),scene);
    scenes.push(scene);
  }
  await resume(p,battle(6));
  await nav(p,5);await change('combat',0);await nav(p,0);
  await attack(p).click();
  await committed(p,1);
  assert.ok(!await p.evaluate(()=>starts.includes('combat_hit')));
  await nav(p,5);await change('combat',100);await nav(p,0);
  await attack(p).click();await waitCue(p,'combat_hit');
  await p.context().close();
  return {peaks,before,during,after,scenes,channels:4};
}

function battle(atk,id='boss_raven'){
  const s=newSession();
  Object.assign(s.state,{maxHp:100,hp:100,stamina:120,maxStamina:120,mana:60,maxMana:60,knownSpells:['whisper_mend','barrier','ember_bolt']});
  s.state=createCombatState(id,s.state).nextState;
  Object.assign(s.state.combat,{enemyAtk:atk||6,enemyHp:300,enemyMaxHp:300,immuneAllDamageThisCombat:atk===0});
  return s;
}
const committed=(p,v)=>p.waitForFunction(([k,v])=>JSON.parse(localStorage.getItem(k))?.version===v,[world,v]);
async function combat({fresh,resume,shot}){
  const p=await fresh();
  const rows=[];
  for(const [atk,shake] of [[0,''],[6,''],[10,'hitShakeLight'],[25,'hitShakeHeavy']]){
    await resume(p,battle(atk));
    await p.getByRole('log').waitFor();
    await attack(p).click();
    await committed(p,1);
    const loss=100-await stateValue(p,'hp');
    await p.waitForTimeout(105);
    const flags=await p.evaluate(()=>[motionLog.filter(x=>x.startsWith('hitShake')),!!document.querySelector('.animate-heavy-vignette'),!!document.querySelector('.vital-cell .ring-1')]);
    console.log({atk,loss,flags});
    assert.equal(loss,atk);
    assert.deepEqual(flags,[shake?[shake]:[],atk>=25,atk>0]);
    if(!atk)await p.getByText(/免疫 \/ 闪避/).waitFor();
    rows.push({loss,flags});
  }
  for(const lang of ['zh','en']){
    const s=battle(1,'boss_wilds_heart_form1');
    s.state.combat.enemyHp=1;
    await resume(p,s,lang);
    await attack(p).click();
    const shift=p.getByText(lang==='zh'?/阶段转换：荒野之心/:/Phase Shift:/);
    await shift.waitFor();
    await waitCue(p,'explore_special');
    assert.equal(await shift.count(),1);
    assert.equal((await stateValue(p,'combat')).enemyId,'boss_wilds_heart_form2');
    await shot(p,'boss-'+lang);
    await attack(p).click();
    await shift.waitFor({state:'detached'});
    assert.equal(await p.evaluate(()=>starts.filter(x=>x==='explore_special').length),1);
    const heal=battle(1);
    heal.state.hp=55;
    await resume(p,heal,lang);
    await p.getByRole('button',{name:/低语缝合|Whisper Mend/}).click();
    await p.getByText(lang==='zh'?'法术·治愈生效':'Spell · Healing Applied').waitFor();
    assert.ok(await stateValue(p,'hp')>55);
    await waitCue(p,'combat_heal');
    await p.getByRole('button',{name:/^屏障|^Barrier/}).click();
    await waitCue(p,'combat_block');
  }
  await resume(p,battle(10));
  await attack(p).waitFor();
  await attack(p).evaluate(async b=>{
    for(let i=0;i<5;i++){b.click();await new Promise(r=>setTimeout(r,45))}
  });
  await p.waitForTimeout(420);
  const burst=await p.evaluate(()=>[motionLog.filter(x=>x.startsWith('hitShake')).length,document.querySelectorAll('main[class*="animate-hit-shake"]').length]);
  assert.ok(burst[0]>0&&burst[0]<5&&burst[1]===0);
  for(const method of ['click','key']){
    const s=battle(25);s.state.hp=1;
    await resume(p,s);
    await attack(p).click();
    const veil=p.getByRole('button',{name:'跳过终局过渡'});
    await veil.waitFor();
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),run),null);
    if(method==='key')await p.keyboard.press('Space');
    else await veil.click({force:true});
    await veil.waitFor({state:'hidden',timeout:250});
    await waitCue(p,'combat_player_death');
    await p.reload();await p.locator('h1').waitFor();
    assert.equal(await veil.count(),0);
    assert.deepEqual(await p.evaluate(()=>starts),[]);
  }
  await p.context().close();
  return {rows,burst};
}

export async function checkImmersion(harness){
  const results={};
  for(const test of [combat,audio]){
    console.log(test.name);
    try{results[test.name]=await test(harness)}
    catch(e){console.error(test.name,e);results[test.name]=false}
  }
  assert.ok(Object.values(results).every(Boolean));
  return results;
}

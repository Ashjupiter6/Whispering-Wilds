import {getVisibleEventChoices} from '../../src/game/events/conditions.ts';
import {GAME_EVENTS_MAP} from '../../src/game/events/registry.ts';
import assert from 'node:assert/strict';
import {newSession,fixedRoll,deathCause} from '../v011-fixtures.ts';
import {createCombatState} from '../../src/game/combat.ts';
import {finalizeDeathCheck,resolveEventChoice,grantItemToState} from '../../src/game/engine.ts';
import {enterEvent} from '../../src/game/eventProgress.ts';
import {RUN_STORAGE_KEY,WORLD_STORAGE_KEY} from '../../src/game/storage.ts';
import {MAP_NODES,MAP_NODE_LIST} from '../../src/game/data/map.ts';

const sizes=[[360,800],[390,844],[430,932],[768,1024],[1024,768],[1440,900],[1920,1080]];
const tabs=['adventure','inventory','crafting','character','chronicle','settings'];
async function tab(p,i){
  await p.locator('nav button').nth(i).click();
  await p.locator('[data-page="'+tabs[i]+'"] '+(i?'.folio-heading':'.journal-page')).waitFor();
}
function market(){
  const {state,world}=newSession();
  const s=enterEvent({...state,gold:500,wildsCall:30},'npc_marrow_encounter');
  return resolveEventChoice(s,world,'open_marrow_trade',fixedRoll);
}
function archive(){
  let session=newSession();
  for(let i=0;i<3;i++){
    const {state,world}=session;
    const site=['camp_edge','pine_trail','whisper_rift'][i];
    const memory={flag:'surveyed_rift_obelisk',label:{zh:'解读低语断崖界碑',en:'Deciphered Rift Obelisk'},turn:17};
    const prior={...state,hp:0,turn:[3,9,19][i],currentNodeId:site,worldMemory:i===2?[memory]:[]};
    const next=['amnesiac_scholar','field_physician','exiled_hunter'][i];
    session=newSession(next,finalizeDeathCheck(prior,world,deathCause,fixedRoll).world);
  }
  for(const id of ['life_blade','whetstone','red_berry']){
    session.state=grantItemToState(session.state,id,1,fixedRoll).state;
  }
  return session;
}
async function openMap(p,lang){
  if(p.viewportSize().width<1024){
    await p.getByRole('button',{name:lang==='zh'?'展开舆图':'Open Atlas'}).first().click();
    await p.getByRole('dialog').waitFor();
  }
  return p.locator('.parchment-map-sheet:visible');
}

async function overflow(p){
  await p.evaluate(()=>document.fonts.ready.then(()=>true));
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  return p.evaluate(()=>{
    const failures=[];
    if(document.documentElement.scrollWidth>innerWidth) failures.push('page width '+document.documentElement.scrollWidth);
    for(const el of document.querySelectorAll('.nav-label')){
      if(el.offsetHeight>parseFloat(getComputedStyle(el).lineHeight)+1)failures.push('split tab '+el.innerText);
    }
    const scope=document.querySelector('dialog[open]')||document;
    for(const el of scope.querySelectorAll('button,.relic-name,.improvise-field span,.ink-choice-label,.ink-choice-cost,.nav-label,.vital-cell,h1,h2,h3,p,.ingredient,.art-row,.market-row, .folio-heading, [data-hand],dialog')){
      if(!el.checkVisibility()||el.closest('[hidden]'))continue;
      const r=el.getBoundingClientRect();
      if(!r.width||!r.height) continue;
      if(r.left< -1||r.right>innerWidth+1||(el.clientWidth>0&&el.scrollWidth>el.clientWidth+1)||
        (el.clientHeight>0&&el.scrollHeight>el.clientHeight+1&&getComputedStyle(el).overflowY!=='auto')){
        failures.push([el.tagName,el.innerText.slice(0,24),[r.left,r.right,el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight].map(Math.round)]);
      }
    }
    for(const el of scope.querySelectorAll('img')) if(el.complete&&!el.naturalWidth)failures.push('missing '+el.alt);
    return failures;
  });
}
export async function checkMatrix({fresh,resume,shot}){
  const checks=[],failures=[];
  for(const [width,height] of sizes) for(const lang of ['zh','en']){
    console.log(width,lang);
    const p=await fresh(width,height,{hasTouch:width<=768,reducedMotion:'reduce'});
    const check=async screen=>{
      const problems=await overflow(p);
      checks.push({width,height,lang,screen});
      if(problems.length) failures.push({width,lang,screen,problems});
    };
    if(lang==='en')await p.getByText('中文 / EN',{exact:true}).click();
    await check('title');
    await resume(p,archive(),lang);
    assert.equal(await p.locator('.vital-cell:visible').count(),5);
    await check('adventure');
    const prompt=p.locator('.improvise-field span');
    assert.ok(await prompt.isVisible());
    const field=p.locator('.improvise-field input');
    await field.fill('camp');
    assert.ok(await prompt.isHidden());
    await field.fill('');
    await field.blur();
    await p.evaluate(()=>scrollTo(0,0));
    assert.ok(await prompt.isVisible());
    if(width===768&&lang==='zh'||width===360&&lang==='en'||width===1024&&lang==='en'||width===1920&&lang==='zh')await shot(p,'journal-'+width+'-'+lang);
    const map=await openMap(p,lang);
    assert.equal(await map.locator('.atlas-route').count(),3);
    await check('map');
    if(width<1024)await p.keyboard.press('Escape');
    for(let i=1;i<tabs.length;i++){
      await tab(p,i);
      await check(tabs[i]);
      if(i===4){
        assert.ok(await p.locator('[data-hand]').count()>=3);
        assert.equal(await p.locator('.archive-deed').count(),1);
      }
      if((i===4||i===2)&&width===1440&&lang==='zh')await shot(p,tabs[i]);
    }
    const trade=market();
    await resume(p,trade,lang);
    await p.locator('.market-row').first().waitFor();
    await check('trade');
    if(width===390&&lang==='zh')await shot(p,'market');
    if(width===390){
      await p.locator('.market-row button:enabled').first().click();
      await p.waitForFunction(([rk,gold])=>JSON.parse(localStorage.getItem(rk))?.current?.state.gold<gold,[RUN_STORAGE_KEY,trade.state.gold]);
      await p.locator('[aria-label="物品反馈提示"],[aria-label="Item Notifications"]').locator('button').first().waitFor();
    }
    const battle=newSession();
    battle.state=createCombatState('boss_raven',battle.state).nextState;
    await resume(p,battle,lang);
    await p.getByRole('log').waitFor();
    assert.equal(await p.locator('.journal-page :is(img,canvas,video)').count(),0);
    await check('combat');
    if(width===430&&lang==='zh')await shot(p,'combat');
    await p.context().close();
  }
  console.log('Layout checks',checks.length,'failures',failures.length,JSON.stringify(failures.slice(0,5)).slice(0,1200));
  return {checks,failures};
}

export async function checkInteraction({fresh,resume,shot}){
  const result={sanity:[],settings:[],touch:[]};
  const fonts=await fresh();
  const cd=await fonts.context().newCDPSession(fonts);
  await cd.send('DOM.enable');
  await cd.send('CSS.enable');
  const paintedFonts=async selector=>{
    await fonts.locator(selector).first().waitFor();
    await fonts.evaluate(()=>document.fonts.ready.then(()=>true));
    const {root}=await cd.send('DOM.getDocument');
    const {nodeId}=await cd.send('DOM.querySelector',{nodeId:root.nodeId,selector});
    const {fonts:painted}=await cd.send('CSS.getPlatformFontsForNode',{nodeId});
    return painted.filter(f=>f.glyphCount>0).map(f=>f.familyName);
  };
  const cover=await paintedFonts('h1');
  await resume(fonts);
  const chapter=await paintedFonts('.journal-caption h2');
  const scene=await paintedFonts('.journal-caption p');
  await tab(fonts,1);
  const relic=await paintedFonts('.gear-entry .relic-name');
  result.type={cover,chapter,scene,relic};
  console.log(result.type);
  assert.ok(cover.some(f=>/Ma Shan Zheng/i.test(f)));
  assert.ok(chapter.some(f=>/Ma Shan Zheng/i.test(f)));
  assert.ok(relic.some(f=>/ZCOOL XiaoWei/i.test(f)));
  assert.ok(scene.length>0&&!scene.some(f=>relic.includes(f)));
  await fonts.context().close();
  const p=await fresh(1440,900);
  let lines;
  const routes=sheet=>sheet.locator('path[stroke-dasharray]').evaluateAll(paths=>paths.map(el=>el.getAttribute('d')));
  for(const sanity of [35,34,20,19]){
    const session=newSession();
    session.state.sanity=sanity;
    await resume(p,session);
    const level=sanity<20?'critical':sanity<35?'low':'steady';
    assert.equal(await p.locator('main').getAttribute('data-sanity'),level);
    const current=await p.locator('.ink-choice-label').allTextContents();
    const expected=getVisibleEventChoices(GAME_EVENTS_MAP[session.state.currentEventId],session.state,session.world);
    assert.deepEqual(current,expected.map(entry=>entry.choice.label.zh));
    assert.equal(await p.locator('.journal-entry .ink-mark').count(),sanity<35?2:0);
    const map=await openMap(p,'zh');
    const d=await routes(map);
    assert.equal(d.length,new Set(MAP_NODE_LIST.flatMap(a=>a.connections.map(b=>[a.id,b].sort().join('--')))).size);
    assert.ok(d.every(path=>path.includes('C')));
    assert.deepEqual(d,lines??d);
    lines=d;
    const display=await map.innerText();
    assert.ok(!display.includes(MAP_NODES.wilds_core.name.zh));
    for(const node of MAP_NODES[session.state.currentNodeId].connections)assert.equal(display.includes(MAP_NODES[node].name.zh),sanity>=35);
    if(sanity===34||sanity===19)await shot(p,level);
    result.sanity.push({sanity,level,paths:d.length});
  }
  const flags=async (ui,reduce)=>{
    await p.locator('html[data-ui-animations="'+ui+'"][data-reduced-motion="'+reduce+'"]').waitFor();
    if(!ui){
      await p.waitForTimeout(80);
      assert.deepEqual(await p.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&a.effect.getTiming().duration>1)
        .map(a=>[a.animationName??a.transitionProperty,a.effect.getTiming().duration,a.effect.target.tagName,String(a.effect.target.className).slice(0,60)])),[]);
    }
    result.settings.push({ui,reduce});
  };
  await flags(true,false);
  await p.emulateMedia({reducedMotion:'reduce'});
  await flags(false,true);
  await p.emulateMedia({reducedMotion:'no-preference'});
  await flags(true,false);
  await tab(p,5);
  const toggle=name=>p.getByRole('switch',{name,exact:true}).click();
  await toggle('减少动态效果');
  await flags(false,true);
  await toggle('减少动态效果');
  await toggle('界面动画');
  await flags(false,false);
  await toggle('纯文字模式');
  await p.locator('main[data-art=false]').waitFor();
  for(const i of [0,1,2]){
    await tab(p,i);
    assert.equal(await p.locator('main :is(img,image,.insignia:visible,.ink-mark:visible)').count(),0);
    assert.deepEqual(await overflow(p),[]);
  }
  await resume(p,market());
  await p.locator('.market-row').first().waitFor();
  assert.equal(await p.locator('main :is(img,image)').count(),0);
  await p.context().close();
  result.textOnly=true;
  const q=await fresh(390,844,{hasTouch:true,isMobile:true});
  await resume(q);
  const map=await openMap(q,'zh');
  const sheet=map.locator('.atlas-sheet');
  const view=async()=>(await sheet.getAttribute('viewBox')).split(' ').map(Number);
  const tools=map.locator('.atlas-tools button');
  await tools.nth(0).tap();
  assert.ok((await view())[2]<100);
  await tools.nth(1).tap();
  await tools.nth(2).tap();
  assert.deepEqual(await view(),[0,0,100,100]);
  const box=await sheet.boundingBox();
  const client=await q.context().newCDPSession(q);
  const touch=(type,...points)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x:box.x+x*box.width,y:box.y+y*box.height,id}))});
  await touch('touchStart',[.4,.5],[.6,.5]);
  await touch('touchMove',[.32,.5],[.68,.5]);
  await touch('touchMove',[.29,.5],[.71,.5]);
  await touch('touchEnd');
  await q.waitForTimeout(150);
  const zoom=await view();
  assert.ok(zoom[2]<80);
  await touch('touchStart',[.5,.5]);
  await touch('touchMove',[.62,.55]);
  await touch('touchMove',[.72,.6]);
  await touch('touchEnd');
  await q.waitForTimeout(150);
  assert.ok((await view())[0]<zoom[0]);
  await tools.nth(2).tap();
  await touch('touchStart',[.22,.76]);
  await touch('touchMove',[.23,.72]);
  await touch('touchEnd');
  await q.waitForTimeout(180);
  assert.ok(await q.evaluate(key=>!JSON.parse(localStorage.getItem(key)).version,WORLD_STORAGE_KEY));
  assert.deepEqual(await routes(map),lines);
  await map.locator('g.atlas-route').first().locator('circle').last().tap();
  await q.waitForFunction(key=>JSON.parse(localStorage.getItem(key))?.current?.state.currentNodeId==='pine_trail',RUN_STORAGE_KEY);
  await q.context().close();
  result.touch=['zoom buttons','pinch','pan','reset','drag without action','tap to move'];
  const bag=await fresh(360,800,{hasTouch:true,isMobile:true});
  const shortage=newSession();
  shortage.state.stamina=1;
  await resume(bag,shortage);
  const disabled=bag.locator('.ink-choice-row:disabled');
  assert.equal(await disabled.count(),2);
  assert.equal(await disabled.locator('.choice-condition').count(),2);
  assert.equal(await disabled.locator('.ink-choice-cost').count(),2);
  assert.deepEqual(await overflow(bag),[]);
  await shot(bag,'costs');
  await resume(bag,archive());
  await tab(bag,1);
  await bag.locator('.comparison').first().waitFor();
  await bag.locator('.wear').first().waitFor();
  await bag.getByRole('button',{name:'装备',exact:true}).first().tap();
  await bag.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.version===1,WORLD_STORAGE_KEY);
  await tab(bag,2);
  assert.ok(await bag.locator('.ingredient[data-ready=true]').count()>0);
  assert.ok(await bag.locator('.ingredient[data-ready=false]').count()>0);
  await bag.locator('.art-row button:enabled').first().tap();
  await bag.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.version===2,WORLD_STORAGE_KEY);
  await bag.context().close();
  result.satchel=['disabled choice costs','durability','comparison','equip','ingredients','cook'];
  const full=archive();
  full.state.visitedNodeIds=MAP_NODE_LIST.map(n=>n.id);
  const a=await fresh(1440,900);
  await resume(a,full,'en');
  await shot(a,'all-routes');
  const labels=await a.locator('.atlas-sheet:visible text').evaluateAll(els=>els.map(el=>{
    const b=el.getBoundingClientRect(),s=el.closest('.atlas-sheet').getBoundingClientRect();
    return {name:el.textContent,x:b.left-s.left,right:b.right-s.left,y:b.top-s.top,bottom:b.bottom-s.top,w:s.width};
  }));
  assert.equal(labels.length,MAP_NODE_LIST.length);
  for(let i=0;i<labels.length;i++){
    const l=labels[i];
    assert.ok(l.x>=0&&l.right<=l.w&&l.y>=0&&l.bottom<=l.w,l.name);
    for(const other of labels.slice(i+1)){
      assert.ok(other.x>=l.right || other.right<=l.x || other.y>=l.bottom || other.bottom<=l.y,l.name+' overlaps '+other.name);
    }
  }
  result.knownNodes=labels.length;
  await a.context().close();
  return result;
}

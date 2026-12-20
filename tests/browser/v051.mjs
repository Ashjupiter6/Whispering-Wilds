import {checkMatrix,checkInteraction} from './v051-matrix.mjs';
import {checkEndings} from './v051-endings.mjs';
import {checkSession} from './v050-session.mjs';
import {checkChoices} from './v051-choices.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createRequire} from 'node:module';
import {gzipSync} from 'node:zlib';
import {newSession} from '../v011-fixtures.ts';
import {RUN_STORAGE_KEY, WORLD_STORAGE_KEY} from '../../src/game/storage.ts';
import {checkMapDialog} from './v050-map.mjs';
import {decodeArt,checkImageStability} from './v050-image-stability.mjs';

const {chromium} = createRequire(import.meta.url)(process.env.WW_PLAYWRIGHT || 'playwright');
const mode = process.argv[2] || 'after';
const base = mode === 'before' ? 'build/qa051/before' : 'dist';
const output = process.env.WW_QA_OUTPUT || 'docs/ui/screenshots/v051';
fs.mkdirSync(output,{recursive:true});
const mime = {woff2:'font/woff2',txt:'text/plain;charset=utf-8',wav:'audio/wav',html:'text/html;charset=utf-8',js:'text/javascript',css:'text/css',svg:'image/svg+xml',jpg:'image/jpeg',webp:'image/webp',ico:'image/x-icon'};
const server = http.createServer((req,res)=>{
  const url = new URL(req.url,'http://127.0.0.1').pathname;
  if(url.startsWith('/api/')){
    res.setHeader('Content-Type','application/json');
    return res.end(JSON.stringify({expeditionsStarted:12,survivorsEvacuated:2,chronicle:'…'}));
  }
  const file=path.join(base,url==='/'?'index.html':url);
  const type=mime[file.split('.').pop()];
  if(!type || !fs.statSync(file,{throwIfNoEntry:false})?.isFile()){ res.writeHead(404); return res.end(); }
  res.setHeader('Content-Type',type);
  res.end(fs.readFileSync(file));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
const issues=[];
const fresh=async(width=1440,height=900,options={})=>{
  const context=await browser.newContext({viewport:{width,height},...options});
  if(mode==='v060'){
    const { observeAudio }=await import('./v060.mjs');
    await context.addInitScript(observeAudio);
    context.on('response',r=>{if(r.status()>=400) issues.push([r.status(),r.url()]);});
    context.on('requestfailed',r=>{
      if(r.url().startsWith(url)&&r.failure()?.errorText!=='net::ERR_ABORTED')issues.push(r.url());
    });
  }
  const p=await context.newPage();
  p.setDefaultTimeout(4500);
  context.on('weberror',e=>issues.push(e.error().message.split('\n')[0]));
  await p.context().route('https://**/*',route=>route.abort());
  await p.goto(url);
  await p.locator('h1').waitFor();
  return p;
};
async function resume(p,{state,world}=newSession(),lang='zh'){
  await p.evaluate(([rk,wk,s,w])=>{
    localStorage.setItem(rk,JSON.stringify(s));
    localStorage.setItem(wk,JSON.stringify(w));
  },[RUN_STORAGE_KEY,WORLD_STORAGE_KEY,state,world]);
  await p.reload();
  if(lang==='en') await p.getByText('中文 / EN',{exact:true}).click();
  await p.getByText(/^(继续上次远征|Resume Expedition)$/).click();
  await p.locator('nav').waitFor();
}
async function shot(p,name){
  await p.mouse.move(0,0);
  await p.waitForTimeout(380);
  await p.evaluate(()=>document.fonts.ready.then(()=>true));
  await p.screenshot({path:output+'/'+mode+'-'+name+'.jpg',quality:89,fullPage:true,animations:'disabled'});
}
async function compare(){
  let samples=[];
  for(let i=0;i<7;i++){
    const p=await fresh();
    await p.waitForFunction(()=>document.querySelector('[data-scene-art] img')?.naturalWidth);
    await p.waitForTimeout(100);
    const metrics=await p.evaluate(()=>[
      performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
      performance.getEntriesByType('navigation')[0].loadEventEnd,
      performance.getEntriesByType('resource').reduce((n,r)=>n+r.encodedBodySize,0)]);
    if(i===0) await shot(p,'cover');
    await resume(p);
    if(i===0){
      await shot(p,'camp');
      await p.locator('nav button').nth(1).click();
      await shot(p,'satchel');
      await p.locator('nav button').first().click();
      await p.setViewportSize({width:390,height:844});
      await shot(p,'mobile');
      await p.getByRole('button',{name:'展开舆图'}).first().click();
      await shot(p,'map');
    }
    samples.push(metrics);
    await p.context().close();
  }
  const files=fs.readdirSync(base+'/assets').filter(f=>/\.(js|css)$/.test(f)).map(f=>fs.readFileSync(base+'/assets/'+f));
  const report={mode,browser:browser.version(),bytes:files.reduce((s,b)=>s+b.length,0),gzip:files.reduce((s,b)=>s+gzipSync(b).length,0),samples};
  fs.writeFileSync(output+'/'+mode+'.json',JSON.stringify(report,null,2));
  console.log(report);
}
async function verify(){
  const report={browser:browser.version(),images:[]};
  const p=await fresh();
  const art=await decodeArt(p);
  for(const entry of art) {
    assert.ok(fs.readFileSync(entry.url.slice(1)).equals(fs.readFileSync(base+entry.url)),entry.url);
  }
  const icons=fs.readdirSync('public/insignia').filter(n=>n.endsWith('.svg'));
  assert.equal(icons.length,7);
  const credits=await p.evaluate(()=>fetch('/credits.txt').then(r=>r.text()));
  assert.match(credits,/Lorc/);
  assert.match(credits,/CC BY 3.0/);
  for(const name of icons) {
    assert.ok(credits.includes(name.slice(0,-4)));
    await p.evaluate(async name=>{const img=new Image();img.src='/insignia/'+name; await img.decode();},name);
  }
  report.assets=art.length;
  report.insignia=icons;
  await p.context().close();
  for(const test of [checkMapDialog,checkSession]){
    console.log(test.name);
    const tab=await fresh();
    await test(tab);
    report[test.name]=true;
    await tab.context().close();
  }
  for(const lang of ['zh','en']) for(const fail of [false,true]){
    console.log('image stability',lang,fail);
    const tab=await fresh(390,844);
    report.images.push(await checkImageStability(tab,{lang,fail}));
    await tab.context().close();
  }
  return report;
}
try {
  const suites={verify,endings:checkEndings,matrix:checkMatrix,interaction:checkInteraction};
  if(mode==='v060') suites.v060=(await import('./v060.mjs')).checkImmersion;
  assert.ok([...Object.keys(suites),'before','after','choices'].includes(mode));
  if(Object.hasOwn(suites,mode)){
    const result=await suites[mode]({fresh,resume,shot});
    assert.deepEqual(issues,[]);
    fs.writeFileSync(output+'/'+mode+'.json',JSON.stringify(result,null,2));
    if(result.failures)assert.equal(result.failures.length,0);
    console.log(mode,'passed');
  }
  if(mode==='choices'){
    const result=await checkChoices({fresh,resume});
    fs.writeFileSync(output+'/choices.json',JSON.stringify(result,null,2));
    console.log(result.totals, result.failures.slice(0,8));
    assert.deepEqual(result.totals,{zh:560,en:560});
  }
  if(mode==='before'||mode==='after') await compare();
  assert.deepEqual(issues,[]);
} finally {
  await browser.close();
  server.close();
}

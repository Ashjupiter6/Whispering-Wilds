// Bake a paper surface once. Source-free procedural pattern, no game RNG.
import fs from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.WW_PLAYWRIGHT || 'playwright');
const browser=await chromium.launch();
try {
 const p=await browser.newPage();
 const url=await p.evaluate(()=>{
  const w=900,h=576;
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  const ctx=canvas.getContext('2d');
  let seed=19447;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const layers=[138,76,37,19,8,3].map(scale=>{
    const nx=Math.ceil(w/scale)+1,ny=Math.ceil(h/scale)+1;
    const v=Array.from({length:nx*ny},()=>rand()-.5);
    const sm=t=>t*t*(3-2*t);
    return (x,y)=>{
      x/=scale; y/=scale;
      const i=Math.floor(x)+Math.floor(y)*nx;
      const fx=sm(x%1),fy=sm(y%1);
      return (1-fy)*((1-fx)*v[i]+fx*v[i+1])+fy*((1-fx)*v[i+nx]+fx*v[i+nx+1]);
    };
  });
  const pixels=ctx.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const [a,b,c,d,e,f]=layers.map(fn=>fn(x,y));
    const edge=Math.min(x,w-x,y,h-y);
    const pulp=.8*a+.62*b+.44*c+.32*d+.23*e+.14*f;
    const fray=Math.max(0,edge+(c+d)*10+(e+f)*4);
    let v=15+20*pulp+11*(rand()+rand()-1)+8*f;
    v+=52*Math.exp(-fray/19)+32*Math.exp(-fray/4);
    const tide=edge+24*pulp+5*e;
    if(tide<23)v+=8;
    v+=17*Math.exp(-Math.abs(tide-23)/2.7);
    for(const line of [x-589-y*.038+4*b+1.6*e,y-365+x*.033+2*c+e]){
      v+= (line<0?17:-12)*Math.exp(-Math.abs(line)/3);
    }
    const i=4*(x+y*w);
    pixels.data.set([255-v*.73,250-v,236-v*1.25,255],i);
  }
  ctx.putImageData(pixels,0,0);
  for(let n=0;n<7400;n++){
    const x=rand()*w,y=rand()*h,r=rand()**5;
    ctx.fillStyle=rand()<.23?'#fff9e598':'rgba(79,38,10,'+(.045+.25*rand())+')';
    ctx.beginPath(); ctx.ellipse(x,y,.5+3.4*r,.16+rand()*.45,rand()*Math.PI,0,Math.PI*2);ctx.fill();
  }
  for(let i=0;i<190;i++){
    const x=rand()*w,y=rand()*h,r=rand()**4*18+.8;
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'#99440b10');g.addColorStop(.67,'#86521413');g.addColorStop(1,'#ad792900');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  return canvas.toDataURL('image/webp',.8);
 });
 fs.mkdirSync('public/paper',{recursive:true});
 fs.writeFileSync('public/paper/fibres.webp',Buffer.from(url.split(',')[1],'base64'));
}finally{await browser.close()}

// Irregular contours with a few deeper missing fibres, scaled only on backgrounds.
let seed=339;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function edge(length,point){
  const path=[];
  let i=0,j=3;
  while(i<length){
    j=Math.max(2,Math.min(7,j+(rand()-.5)*3));
    path.push(point(i,Math.round(j+rand()*3+(rand()>.94?rand()*9:0))));
    i+=Math.ceil(rand()*6);
  }
  return path;
}
const pts=[
 ...edge(970,(x,y)=>[x+16,y+Math.max(0,9-x*.19)]),[993,8],
 ...edge(468,(x,y)=>[1000-y,x+10]),[985,482],[987,485],[970,494],
 ...edge(946,(x,y)=>[970-x,500-y]),[15,490],[14,485],[8,488],
 ...edge(463,(x,y)=>[y,485-x]),[11,18],[8,13]
];
fs.writeFileSync('public/paper/deckle.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 500" preserveAspectRatio="none"><polygon points="'+pts.join(' ')+'"/></svg>\n');

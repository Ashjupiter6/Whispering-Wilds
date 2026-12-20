import { useRef, useState, type ReactNode, type PointerEvent } from 'react';
import { Minus, Plus, Scan } from 'lucide-react';
import type { Language } from '../game/types.ts';

type Point = { x: number; y: number };
const whole = { x: 0, y: 0, size: 100 };
const clamp = (v: number, max: number) => Math.max(0, Math.min(v, max));

function geometry(points: Map<number, Point>) {
  const [a,b] = points.values();
  return b ? { x:(a.x+b.x)/2, y:(a.y+b.y)/2, span:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)) }
    : { ...a, span:1 };
}

/** Only the visible SVG window changes. Node coordinates and route buttons stay in world space. */
export function AtlasViewport({lang, children}: {lang: Language; children: ReactNode}) {
  const [view, setView] = useState(whole);
  const points = useRef(new Map<number, Point>());
  const moved = useRef(false);
  const zh = lang === 'zh';
  function adjust(factor: number, from: Point, to = from) {
    setView(prev => {
      const size = Math.max(33.333, Math.min(100, prev.size / factor));
      return {
        x:clamp(prev.x + prev.size * from.x - size * to.x, 100 - size),
        y:clamp(prev.y + prev.size * from.y - size * to.y, 100 - size),
        size,
      };
    });
  }
  function drag(e: PointerEvent<SVGSVGElement>) {
    const active = points.current;
    const last = active.get(e.pointerId);
    if (!last) return;
    if (!moved.current && Math.hypot(last.x-e.clientX,last.y-e.clientY)<6) return;
    moved.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const before = geometry(active);
    active.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const after = geometry(active);
    const r = e.currentTarget.getBoundingClientRect();
    const local = (p: Point) => ({x:(p.x-r.left)/r.width,y:(p.y-r.top)/r.height});
    adjust(after.span/before.span,local(before),local(after));
  }
  const end = (e: PointerEvent<SVGSVGElement>) => { points.current.delete(e.pointerId); };
  const center = {x:.5,y:.5};
  return (
    <div className="atlas-window">
      <svg className="atlas-sheet" viewBox={[view.x,view.y,view.size,view.size].join(' ')}
        onPointerDown={e=>{
          if (e.button !== 0) return;
          moved.current = points.current.size > 0;
          points.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
        }}
        onPointerMove={drag} onPointerUp={end} onPointerCancel={end}
        onPointerLeave={end}
        onClickCapture={e=>{ if (moved.current) e.stopPropagation(); }}>
        {children}
      </svg>
      <div className="atlas-tools">
        <button type="button" aria-label={zh?'放大':'Zoom in'} disabled={view.size<=33.334} onClick={()=>adjust(1.5,center)}><Plus /></button>
        <button type="button" aria-label={zh?'缩小':'Zoom out'} disabled={view.size>=100} onClick={()=>adjust(1/1.5,center)}><Minus /></button>
        <button type="button" aria-label={zh?'查看全图':'Fit map'} onClick={()=>setView(whole)}><Scan /></button>
      </div>
    </div>
  );
}

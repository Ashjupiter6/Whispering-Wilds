import rough from 'roughjs';
import { MAP_NODE_LIST, MAP_NODES } from '../game/data/map.ts';

// Draw in a 1000-unit square to keep pencil jitter smaller than a node.
// All strokes are immutable and generated once, independently of game RNG.
const pencil = rough.generator();
function seed(key: string) {
  let n = 17;
  for (const c of key) n = (31 * n + c.charCodeAt(0)) & 0x7fffffff;
  return n || 1;
}
function ring(key: string, w: number, h: number) {
  return pencil.toPaths(pencil.ellipse(w / 2, h / 2, w, h, {
    seed: seed(key), roughness: 1.15, curveFitting: 0.99,
  }))[0].d;
}

export function InkMark({ kind }: { kind: 'ring' | 'line' | 'scratch' }) {
  return (
    <svg aria-hidden="true" className={'ink-mark ink-' + kind}
      viewBox="0 0 120 24" preserveAspectRatio="none" fill="none" stroke="currentColor">
      <path d={marks[kind]} strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const marks = {
  ring: ring('marginalia', 120, 24),
  line: pencil.toPaths(pencil.curve([[0,18],[32,14],[78,15],[120,10]], { seed: 889 }))[0].d,
  scratch: pencil.toPaths(pencil.linearPath([[0,22],[105,4],[26,21],[119,8]], { seed: 541 }))[0].d,
};
const seen = new Set<string>();
export const trails = MAP_NODE_LIST.flatMap(a => a.connections.flatMap(to => {
  const key = [a.id, to].sort().join('--');
  if (seen.has(key)) return [];
  seen.add(key);
  const b = MAP_NODES[to];
  const x = a.xPercent * 10, y = a.yPercent * 10;
  const dx = b.xPercent * 10 - x, dy = b.yPercent * 10 - y;
  const bend = seed(key) % 2 ? 0.075 : -0.075;
  const d = pencil.toPaths(pencil.curve([
    [x,y], [x + dx * .36 - dy * bend, y + dy * .36 + dx * bend],
    [x + dx * .7 + dy * bend / 2, y + dy * .7 - dx * bend / 2], [x+dx,y+dy],
  ], { seed: seed(key), roughness: 1.35, disableMultiStroke: true, preserveVertices: true }))[0].d;
  return [{from: a.id, to, d}];
}));
export const nodeRings = Object.fromEntries(MAP_NODE_LIST.map(n => [n.id, ring(n.id, 68, 68)]));
export const chartBorder = pencil.toPaths(pencil.rectangle(5, 5, 990, 990, {
  seed: 628, roughness: 1.9,
}))[0].d;

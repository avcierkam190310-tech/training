// Projektion und Grundformen: alles wird aus 3D-Ellipsoiden, Quadern und Zylindern zu SVG-Pfaden.
import { add, sub, mul, dot, cross, norm, mix, rad, at } from './vec.js';

export function camera({ yaw = 0, pitch = 0 }) {           // yaw 0 = Seitenansicht, 90 = frontal
  const y = rad(yaw), p = rad(pitch);
  const R = [Math.cos(y), 0, -Math.sin(y)];
  const V = [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)];
  const U = cross(V, R);
  return { R, U, V, pt: v => [dot(v, R), -dot(v, U)], depth: v => dot(v, V) };
}

const N = 22;
const DIRS = Array.from({ length: N }, (_, i) => [Math.cos((i / N) * 2 * Math.PI), Math.sin((i / N) * 2 * Math.PI)]);
const f = n => n.toFixed(2);
const poly = pts => 'M' + pts.map(p => f(p[0]) + ' ' + f(p[1])).join('L') + 'Z';

function hull(points) {                                    // konvexe Hülle, immer gleicher Umlaufsinn
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = src => { const h = []; for (const q of src) { while (h.length > 1 && c(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  return half(p).concat(half(p.reverse()));
}

// Ellipsoid {c, ax:[v1,v2,v3]} → Umriss auf dem Schirm (scale/shift für Glanzlichter)
function outline(cam, e, scale = 1, shift = 0) {
  const c = cam.pt(e.c), q = e.ax.map(cam.pt);
  let a = 0, b = 0, d = 0;
  for (const [x, y] of q) { a += x * x; b += x * y; d += y * y; }
  const r = Math.sqrt(Math.min(a, d) + 0.01);
  const cx = c[0] - shift * r * 0.55, cy = c[1] - shift * r;
  return DIRS.map(([x, y]) => {
    const mx = a * x + b * y, my = b * x + d * y, s = scale / Math.sqrt(x * mx + y * my || 1e-6);
    return [cx + mx * s, cy + my * s];
  });
}

export function blobPath(cam, chain, scale = 1, shift = 0) { // weiche Hülle um eine Ellipsoid-Kette
  const o = chain.map(e => outline(cam, e, scale, shift));
  if (o.length === 1) return poly(hull(o[0]));
  let d = '';
  for (let i = 1; i < o.length; i++) d += poly(hull(o[i - 1].concat(o[i])));
  return d;
}

export function smooth(sections, steps = 3) {              // Querschnitte per Catmull-Rom verfeinern
  const out = [], n = sections.length;
  for (let i = 0; i < n - 1; i++) {
    const [p0, p1, p2, p3] = [sections[Math.max(0, i - 1)], sections[i], sections[i + 1], sections[Math.min(n - 1, i + 2)]];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push(p1.map((_, j) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t * t * t)));
    }
  }
  out.push(sections[n - 1]);
  return out;
}

const avgDepth = (cam, pts) => pts.reduce((s, p) => s + cam.depth(p), 0) / pts.length;

// Zeichenobjekte: { id, z, paths:[{ d, cls }] }
export function body(cam, id, chain, cls, z, hl = true) {   // chain: eine Kette oder mehrere (verschmelzen ohne Naht)
  const all = Array.isArray(chain[0]) ? chain : [chain], d = (...a) => all.map(c => blobPath(cam, c, ...a)).join('');
  const paths = [{ d: d(), cls: 'o ' + cls }];
  if (hl) paths.push({ d: d(0.62, 0.26), cls: cls + ' hl' });
  return { id, z, paths };
}

export function box(cam, id, c, axes, half, cls, z) {      // Quader mit drei sichtbaren Flächen
  const [a, b, d] = axes.map((v, i) => mul(v, half[i]));
  const faces = [[a, b, d], [b, d, a], [d, a, b]];
  const paths = [];
  for (const [n, u, v] of faces) {
    const nn = dot(n, cam.V) >= 0 ? n : mul(n, -1);
    const o = add(c, nn);
    const pts = [at(o, [u, 1], [v, 1]), at(o, [u, 1], [v, -1]), at(o, [u, -1], [v, -1]), at(o, [u, -1], [v, 1])].map(cam.pt);
    const up = norm(nn)[1], side = Math.abs(norm(nn)[2]);
    paths.push({ d: poly(hull(pts)), cls: `eq ${cls} ` + (up > 0.35 ? 'top' : side > 0.6 ? 'mid' : 'low') });
  }
  return { id, z: z ?? cam.depth(c), paths };
}

export function cyl(cam, id, p0, p1, r, cls, z) {          // Zylinder mit sichtbarer Stirnfläche
  const ax = norm(sub(p1, p0)), h = Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = norm(cross(ax, h)), v = cross(ax, u);
  const ring = p => Array.from({ length: 28 }, (_, i) => { const t = (i / 28) * 2 * Math.PI; return cam.pt(at(p, [u, r * Math.cos(t)], [v, r * Math.sin(t)])); });
  const a = ring(p0), b = ring(p1), front = dot(ax, cam.V) > 0 ? b : a;
  return { id, z: z ?? avgDepth(cam, [p0, p1]), paths: [{ d: poly(hull(a.concat(b))), cls: `eq ${cls} low` }, { d: poly(hull(front)), cls: `eq ${cls} top` }] };
}

export const line = (cam, id, pts, cls, z) => ({ id, z: z ?? avgDepth(cam, pts), paths: [{ d: 'M' + pts.map(cam.pt).map(p => f(p[0]) + ' ' + f(p[1])).join('L'), cls }] });
export { mix };

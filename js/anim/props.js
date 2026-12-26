// Geräte als 3D-Bauteile
import { at, add, sub, mul, cross, norm, rad, mix } from './vec.js';
import { box, cyl, line } from './draw.js';

const Z = [0, 0, 1], X = [1, 0, 0], Y = [0, 1, 0];
export const slab = (cam, id, c, half, cls = 'frame', z = -300, u = X) => box(cam, id, c, [u, norm(cross(Z, u)), Z], half, cls, z);   // Quader, in der Seitenebene gedreht
export function beam(cam, id, p, q, w = 2.4, cls = 'frame', z = -300) {        // Vierkantrohr zwischen zwei Punkten
  const d = sub(q, p), u = norm(d), v = norm(cross(Math.abs(u[2]) > 0.8 ? Y : Z, u)), l = Math.hypot(...d) / 2;
  return box(cam, id, mix(p, q, 0.5), [u, v, cross(u, v)], [l, w, w], cls, z);
}
export const rod = (cam, id, p, q, r = 1.4, z = 0, cls = 'steel') => cyl(cam, id, p, q, r, cls, z);
export const cable = (cam, id, pts, z = -20) => line(cam, id, pts, 'cable', z);

// Kabelturm: x/zz = Standort, y = Höhe der Umlenkrolle, dir = Seite der Rolle entlang der Achse ax
export function tower(cam, id, { x, zz = 0, y, dir = -1, ax = X, h = 212, z = -300, reach = 9 }) {
  const c = [x, 0, zz], pu = at(c, [ax, dir * reach], [Y, y]);
  return { pulley: pu, items: [
    box(cam, id + 'base', at(c, [Y, 2.5]), [X, Y, Z], [13, 2.5, 20], 'frame', z - 3),
    box(cam, id + 'stack', at(c, [Y, 38], [ax, -dir * 9]), [X, Y, Z], [6, 34, 11], 'iron', z - 2),
    box(cam, id + 'col', at(c, [Y, h / 2]), [X, Y, Z], [4, h / 2, 5], 'frame', z - 1),
    box(cam, id + 'arm', at(c, [Y, y], [ax, dir * (reach - 3) / 2]), [X, Y, Z], ax === X ? [reach / 2 + 1.5, 2.8, 3] : [3, 2.8, reach / 2 + 1.5], 'frame', z),
    cyl(cam, id + 'pul', at(pu, [ax === X ? Z : X, -1.6]), at(pu, [ax === X ? Z : X, 1.6]), 4.6, 'iron', z + 1),
  ] };
}

// Langhantel/SZ-Stange quer durch beide Hände; near/mid/far = Zeichenebenen für nahe Scheibe, Stange, ferne Scheibe
export function barbell(cam, c, { half = 62, plate = 15, near = 120, mid = 40, far = -210, sz = false } = {}) {
  const p = (z, y = 0) => add(c, [0, y, z]), out = [];
  if (sz) out.push({ ...line(cam, 'bar', [p(-half), p(-26), p(-20, -2.4), p(-12, 1.8), p(-5, 0), p(5, 0), p(12, 1.8), p(20, -2.4), p(26), p(half)], 'szbar', mid) });
  else out.push(rod(cam, 'bar', p(-half), p(half), 1.4, mid));
  if (plate) for (const [n, sg, z] of [['pn', 1, near], ['pf', -1, far]]) out.push(cyl(cam, n, p(sg * (half - 11)), p(sg * (half - 5)), plate, 'iron', z), rod(cam, n + 'e', p(sg * (half - 5)), p(sg * half), 1.8, z + 0.1));
  return out;
}

// Trizepsseil: Karabiner auf der Linie zur Rolle, je ein Strang zu den Händen
export function rope(cam, j, pulley, { z = 60, zc = -20 } = {}) {
  const r = j.sides.R, l = j.sides.L, m = mix(r.H, l.H, 0.5), k = at(m, [norm(sub(pulley, m)), 13]);
  const end = s => at(s.H, [norm(sub(s.H, k)), 7]);
  return [cable(cam, 'cab', [pulley, k], zc), line(cam, 'ropR', [k, r.H, end(r)], 'rope', z), line(cam, 'ropL', [k, l.H, end(l)], 'rope', zc)];
}

export function dumbbell(cam, id, c, axis, { r = 7.2, order, hip } = {}) {   // order = Ebene des Arms, der sie hält
  const a = norm(axis), z = p => order + 0.7 + (cam.depth(p) - cam.depth(hip)) * 0.1;
  const seg = (x0, x1, rr, cls, n, dz = 0) => cyl(cam, id + n, at(c, [a, x0]), at(c, [a, x1]), rr, cls, z(at(c, [a, (x0 + x1) / 2])) + dz);
  return [seg(-7, 7, 1.5, 'steel', 'g', -0.6), seg(-13, -6, r, 'iron', 'a'), seg(6, 13, r, 'iron', 'b')];
}

// Verstellbare Bank. hip = Hüftgelenk der Figur [x,y], back = Lehnenwinkel zur Waagerechten, seat = Sitzneigung
export function bench(cam, { hip, back, seat = 0, backLen = 84, seatLen = 36, z = -100 }) {
  const out = [], Z = [0, 0, 1], T = 3.4, W = 14;
  const b = rad(180 - back), bu = [Math.cos(b), Math.sin(b), 0], bn = [Math.sin(b), -Math.cos(b), 0];    // entlang / aus der Lehne heraus
  const s = rad(seat), su = [Math.cos(s), Math.sin(s), 0], sn = [-Math.sin(s), Math.cos(s), 0];
  const H = [hip[0], hip[1], 0];
  const backLow = at(H, [bn, -11.8 - T], [bu, 2]), seatIn = at(H, [sn, -10.6 - T], [su, -6]);
  const sc = at(seatIn, [su, seatLen / 2]), bc = at(backLow, [bu, backLen / 2]);
  const beam = (id, p, q, w, dz) => { const d = [q[0] - p[0], q[1] - p[1], 0], l = Math.hypot(d[0], d[1]), u = norm(d); out.push(box(cam, id, at(p, [d, 0.5]), [u, [-u[1], u[0], 0], Z], [l / 2, w, w], 'frame', z + dz)); };
  const foot = seatIn[0] + seatLen * 0.62, rear = Math.min(bc[0] - 8, seatIn[0] - 42);
  out.push(box(cam, 'bf1', [foot, 2.5, 0], [[1, 0, 0], [0, 1, 0], Z], [3, 2.5, 22], 'frame', z - 9));
  out.push(box(cam, 'bf2', [rear, 2.5, 0], [[1, 0, 0], [0, 1, 0], Z], [3, 2.5, 26], 'frame', z - 9.2));
  beam('bb', [rear, 5, 0], [foot, 5, 0], 2.4, -8);
  beam('bp', [foot - 2, 5, 0], [at(sc, [su, 4])[0], sc[1] - T, 0], 2.6, -7);
  beam('bs', [rear + 14, 5, 0], [at(bc, [bn, -T])[0], at(bc, [bn, -T])[1], 0], 2.2, -7.5);
  out.push(box(cam, 'bseat', sc, [su, sn, Z], [seatLen / 2, T, W], 'pad', z - 3));
  out.push(box(cam, 'bback', bc, [bu, bn, Z], [backLen / 2, T, W], 'pad', z - 2));
  return out;
}

// Wiederverwendbare Gelenkfigur (180 cm, Segmentlängen nach anthropometrischen Tabellen).
// Eine Pose beschreibt nur Gelenke; Körperform, Muskeln und Zeichenreihenfolge sind für alle Übungen gleich.
import { add, sub, mul, dot, cross, norm, mix, perp, rad, at, ik, mirror, lerp } from './vec.js';
import { body, smooth } from './draw.js';

export const DIM = { torso: 52, upperArm: 32, forearm: 26, hand: 8, thigh: 44, shank: 43, shoulderZ: 18.5, hipZ: 9.5, ankleH: 8 };

/* pose = {
     hip:[x,y], lean, bend=0,             // Oberkörperneigung in Grad (− = zurückgelehnt), bend = Rundung der Wirbelsäule
     headPitch=0, shoulderUp=0, shoulderFwd=0,
     arm:  { dir, flex, bendDir } | { dir, fore } | { grip | onChest, pole },   // für die rechte Seite, links wird gespiegelt
     leg:  { ankle, pole, toe },
     armL, legL                            // optional abweichend für links
   } */
export function solve(pose) {
  const D = DIM, hip = [pose.hip[0], pose.hip[1], 0];
  const frame = deg => { const a = rad(deg); const up = [Math.sin(a), Math.cos(a), 0]; return { up, fwd: [Math.cos(a), -Math.sin(a), 0] }; };
  const low = frame(pose.lean - (pose.bend || 0) / 2), high = frame(pose.lean + (pose.bend || 0) / 2);
  const spine = s => {                                     // Punkt und Achsen auf der Wirbelsäule, s in cm ab Hüfte
    const t = Math.max(0, Math.min(1, s / D.torso)), a = pose.lean + (pose.bend || 0) * (t - 0.5), fr = frame(a);
    let p = hip; const n = 8, l = Math.min(s, D.torso);
    if (s <= 0) return { p: at(hip, [low.up, s]), ...low };
    for (let i = 0; i < n; i++) p = at(p, [frame(pose.lean + (pose.bend || 0) * (((i + 0.5) / n) * t - 0.5)).up, l / n]);
    if (s > D.torso) p = at(p, [high.up, s - D.torso]);
    return { p, ...fr };
  };
  const chest = spine(D.torso);
  const j = { hip, spine, low, high, chest, sides: {} };
  for (const side of ['R', 'L']) {
    const m = side === 'R' ? v => v : mirror, sg = side === 'R' ? 1 : -1;
    const A = (side === 'L' && pose.armL) || pose.arm, G = (side === 'L' && pose.legL) || pose.leg;
    const S = at(chest.p, [[0, 0, 1], sg * D.shoulderZ], [chest.up, pose.shoulderUp || 0], [chest.fwd, pose.shoulderFwd || 0]);
    if (A.onChest) { const o = A.onChest, r = A.turn !== undefined ? [o[0] * chest.fwd[0] + o[1] * chest.up[0], o[0] * chest.fwd[1] + o[1] * chest.up[1]] : o; A.grip = [chest.p[0] + r[0], chest.p[1] + r[1], o[2]]; }
    let E, W, H, ant;
    if (A.fore) {                                            // Ober- und Unterarmrichtung direkt vorgegeben
      const d = norm(m(A.dir)), fd = norm(m(A.fore));
      E = at(S, [d, D.upperArm]); W = at(E, [fd, D.forearm]); H = at(W, [fd, D.hand]); ant = norm(perp(fd, d));
    } else if (A.dir) {
      const d = norm(m(A.dir)), b = norm(perp(m(A.bendDir), d)), fl = rad(A.flex);
      E = at(S, [d, D.upperArm]);
      const fd = add(mul(d, Math.cos(fl)), mul(b, Math.sin(fl)));
      W = at(E, [fd, D.forearm]); H = at(W, [fd, D.hand]); ant = A.ant ? norm(perp(m(A.ant), d)) : b;
    } else {
      const r = ik(S, m(A.grip), D.upperArm, D.forearm + D.hand, m(A.pole));
      E = r.mid; H = r.end; const fd = norm(sub(H, E)); W = at(E, [fd, D.forearm]);
      ant = norm(perp(fd, norm(sub(E, S))));
      j.reach = r.reach;
    }
    const foreAnt = norm(perp(mul(sub(S, E), 1), norm(sub(H, E))));     // Beugeseite des Unterarms
    const P = at(hip, [[0, 0, 1], sg * D.hipZ]);
    const k = ik(P, m(G.ankle), D.thigh, D.shank, m(G.pole || [1, 0.3, 0]));
    const tq = norm(sub(k.mid, P)), sh = norm(sub(k.end, k.mid));
    j.sides[side] = { S, E, W, H, armAnt: ant, foreAnt, hip: P, knee: k.mid, ankle: k.end, legAnt: norm(perp(mul(sh, -1), tq)), shankAnt: norm(perp(tq, sh)), toe: norm(m(G.toe || [1, 0, 0.12])) };
  }
  return j;
}

// Querschnitte: [Position, Halbbreite seitlich, Halbtiefe vorn/hinten, Versatz nach vorn, Versatz nach außen]
const TORSO = [[-5, 12, 8.5, -1, 0], [1, 16.3, 11.2, -1.4, 0], [9, 15.4, 10, -0.4, 0], [18, 13.8, 9.2, 0.6, 0], [28, 15.2, 10.4, 0.6, 0], [38, 17, 11.8, 0.8, 0], [45, 17.4, 11, 0.2, 0], [51, 15.5, 8.2, -0.8, 0], [56, 8.5, 6, -1, 0]];
const SHORTS = [[-6, 12.4, 9, -1, 0], [1, 16.9, 11.8, -1.4, 0], [8, 16.1, 10.7, -0.5, 0], [11, 15.6, 10.2, -0.2, 0]];
const UPPER = [[0, 5.6, 6, 0, 0], [0.18, 5.3, 6.1, 0, 0], [0.42, 4.7, 5.8, 0.3, 0], [0.68, 4.3, 5, 0.1, 0], [0.88, 4.1, 4.2, 0, 0], [1, 4, 4, 0, 0]];
const FORE = [[0, 4.1, 4.1, 0, 0], [0.18, 4.7, 4.6, 0, 0], [0.42, 4.3, 4.1, 0, 0], [0.75, 3.1, 3, 0, 0], [1, 2.7, 2.5, 0, 0]];
const THIGH = [[0, 8.6, 9.6, -0.4, 0], [0.22, 8.6, 9.4, 0.2, 0], [0.5, 7.6, 8.2, 0.7, 0], [0.8, 6, 6.2, 0.3, 0], [1, 5.6, 5.6, 0.3, 0]];
const LEGSHORT = [[0, 9.3, 10.3, -0.4, 0], [0.22, 9.4, 10.2, 0.2, 0], [0.46, 8.9, 9.6, 0.5, 0]];
const SHANK = [[0, 5.3, 5.4, 0.2, 0], [0.16, 5.3, 5.6, -0.7, 0], [0.34, 5.4, 5.9, -1.4, 0], [0.6, 4.2, 4.5, -0.8, 0], [0.85, 3.2, 3.5, 0, 0], [1, 3.4, 3.6, 0, 0]];

const ell = (c, lat, ant, axial, rl, ra, rx) => ({ c, ax: [mul(lat, rl), mul(ant, ra), mul(axial, rx)] });
function limb(A, B, ant, secs) {
  const d = sub(B, A), ax = norm(d), lat = norm(cross(ax, ant));
  return smooth(secs).map(([t, rl, ra, oa]) => ell(at(A, [d, t], [ant, oa]), lat, ant, ax, rl, ra, Math.min(rl, ra) * 0.8));
}

// Muskeln: Punkte im Gelenksystem → Ellipsoid-Kette; c = Anspannung 0…1 (wölbt den Muskel)
const MUSCLES = {
  biceps: (s, j, c) => armBelly(s, s.armAnt, [[0.2, 2.4, 2.6], [0.4, 3.4 + c * 0.5, 3.3 + c * 0.8], [0.6, 3.6 + c * 0.7, 3.3 + c * 1.1], [0.78, 2.9, 2.7], [0.92, 1.6, 2]], 1),
  triceps: (s, j, c) => armBelly(s, mul(s.armAnt, -1), [[0.14, 2.6, 2.6], [0.34, 3.7, 3.2 + c * 0.6], [0.55, 3.6, 2.9 + c * 0.5], [0.75, 2.5, 2.2], [0.93, 1.6, 1.8]], 1),
  deltFront: (s, j) => delt(s, j, j.chest.fwd, 2.6),
  deltSide: (s, j) => { const ax = norm(sub(s.E, s.S)); return delt(s, j, add(perp([0, 0, s.sg], ax), perp(j.chest.up, ax)), 2.4); },
  chest: (s, j, c) => [[2, 7.5, 4.6], [-6, 10.2, 5], [-13, 10.4, 4.6]].map(p => pec(s, j, p, c)),
  abs: (s, j, c, pri) => [[33, 3.4], [25, 3.3], [17.5, 3.2], ...(pri ? [[10, 3.3]] : [])].map(([h, r]) => { const q = j.spine(h); return [ell(at(q.p, [q.fwd, h > 30 ? 8.9 : h > 20 ? 8 : 7], [[0, 0, s.sg], pri ? 5 : 3.5]), [0, 0, 1], q.fwd, q.up, pri ? 4.6 : 3, pri ? 3 : 1.9, pri ? r * 1.12 : r)]; }),
  lats: (s, j, c) => [[[43, 14, -4, 3.4], [35, 13.6, -5.5, 4.6 + c * 0.5], [26, 10.5, -7, 4.3 + c * 0.4], [15, 5.5, -7.6, 2.6]], [[37, 8.5, -8.6, 3.8], [27, 6.5, -7.8, 3.8], [14, 3.6, -7.8, 2.4]]].map(q => trunkBelly(s, j, q)),
  upperBack: (s, j, c) => [[[55, 5.5, -5.5, 2.8], [47, 8.5, -7.4, 4.2 + c * 0.4], [38, 5.5, -9, 4 + c * 0.4], [28, 2.6, -8.2, 2]]].map(q => trunkBelly(s, j, q)),
  lowerBack: (s, j) => [[[8, 3.6, -8.6, 2.4], [17, 3.4, -7.4, 2.6], [28, 3.2, -8.4, 2.2]]].map(q => trunkBelly(s, j, q)),
  deltRear: (s, j) => delt(s, j, mul(j.chest.fwd, -1), 2.6),
  forearm: (s, j, c) => [limbBelly(s.E, s.W, s.foreAnt, [[-0.06, 2, 1.8], [0.14, 3.2 + c * 0.3, 2], [0.4, 3, 1.7], [0.72, 1.7, 1.2]])],
  quads: (s, j, c) => [limbBelly(s.hip, s.knee, s.legAnt, [[0.16, 4.2, 5], [0.4, 5.8 + c * 0.4, 5], [0.66, 5.4 + c * 0.3, 3.8], [0.88, 3.2, 3]])],
  hams: (s, j, c) => [limbBelly(s.hip, s.knee, mul(s.legAnt, -1), [[0.12, 4, 5], [0.38, 5.5 + c * 0.4, 4.3], [0.66, 4.6 + c * 0.3, 3], [0.92, 2.6, 2.6]])],
  glutes: (s, j) => { const l = j.low, d = norm(sub(s.knee, s.hip)); return [[ell(at(s.hip, [l.fwd, -5.4], [l.up, 4], [[0, 0, s.sg], 0.5]), [0, 0, 1], l.fwd, l.up, 7, 6.4, 6.6), ell(at(s.hip, [l.fwd, -5], [d, 4]), [0, 0, 1], l.fwd, l.up, 6.6, 5.6, 5.5)]]; },
  calves: (s, j, c) => [limbBelly(s.knee, s.ankle, mul(s.shankAnt, -1), [[0.04, 2.8, 2.4], [0.18, 4.4, 3 + c * 0.6], [0.34, 4.5, 3 + c * 0.6], [0.52, 2.8, 2], [0.7, 1.4, 1.9]])],
  chestUpper: (s, j, c) => [[1.5, 7.8, 4.4], [-5, 10, 4.8]].map(p => pec(s, j, p, c)),
};
function armBelly(s, dir, pts) {
  const d = sub(s.E, s.S), ax = norm(d), lat = norm(cross(ax, dir));
  return [smooth(pts, 3).map(([t, rl, off]) => ell(at(s.S, [d, t], [dir, off]), lat, dir, ax, rl, rl * 0.86, rl))];
}
function limbBelly(A, B, dir, pts) {
  const d = sub(B, A), ax = norm(d), lat = norm(cross(ax, dir));
  return smooth(pts, 3).map(([t, r, off]) => ell(at(A, [d, t], [dir, off]), lat, dir, ax, r, r * 0.86, r));
}
function trunkBelly(s, j, pts) {                           // Punkte [Höhe auf der Wirbelsäule, seitlich, vorn, Radius]
  return smooth(pts, 3).map(([h, z, f, r]) => { const q = j.spine(h); return ell(at(q.p, [q.fwd, f], [[0, 0, s.sg], z]), [0, 0, 1], q.fwd, q.up, r, r * 0.6, r); });
}
const TRUNK = ['chest', 'chestUpper', 'abs', 'lats', 'upperBack', 'lowerBack'], LEG = ['quads', 'hams', 'glutes', 'calves'];
function delt(s, j, dir, off) {
  const d = sub(s.E, s.S), ax = norm(d), out = [0, 0, s.sg];
  const v = norm(add(perp(dir, ax), mul(perp(out, ax), 0.35)));
  return [smooth([[-0.05, 4.4, off - 0.4], [0.1, 5, off], [0.24, 3.7, off + 0.3], [0.38, 1.7, off + 0.5]], 3).map(([t, r, o]) => ell(at(s.S, [d, t], [v, o]), v, cross(ax, v), ax, r * 0.8, r, r))];
}
function pec(s, j, [up, fwd, r], c) {                      // Faserstrang vom Brustbein zum Oberarm
  const { p, up: u, fwd: f } = j.spine(52 + up), o = at(p, [f, fwd - 2.6], [[0, 0, s.sg], 4.4]);
  const ins = at(s.S, [sub(s.E, s.S), 0.14], [f, 2.2]);
  const mid = at(mix(o, ins, 0.5), [f, 1.6 + c * 0.9]);
  return smooth([[...o, r * 0.86], [...mid, r], [...ins, r * 0.62]], 4).map(([x, y, z, q]) => ell([x, y, z], [0, 0, 1], f, u, q, q * 0.72, q));
}

/* opts: { muscles:{name:'pri'|'sec'}, load:0…1, order:{armR,armL,legR,legL,torso,head} } */
export const SIDE_ORDER = { armL: -200, legL: -50, torso: 0, head: 6, legR: 50, armR: 100 };
export const FRONT_ORDER = { head: -10, torso: 0, armL: 40, armR: 40, legL: 80, legR: 80 };
export function figure(cam, j, { muscles = {}, load = 0, order = SIDE_ORDER, only } = {}) {
  const out = [], put = (...a) => out.push(body(cam, ...a));
  const ref = cam.depth(j.hip), local = p => (cam.depth(p) - ref) * 0.1;
  const farSide = order.armL < 0 && Math.abs(cam.V[2]) > 0.8;
  const torso = smooth(TORSO, 3).map(([s, rl, ra, oa]) => { const q = j.spine(s); return ell(at(q.p, [q.fwd, oa]), [0, 0, 1], q.fwd, q.up, rl, ra, Math.min(rl, ra) * 0.7); });
  put('torso', torso, 'skin', order.torso);
  const hips = smooth(SHORTS, 3).map(([s, rl, ra, oa]) => { const q = j.spine(s); return ell(at(q.p, [q.fwd, oa]), [0, 0, 1], q.fwd, q.up, rl, ra, 5); });

  // Kopf mit Kiefer und Nase, damit die Blickrichtung klar ist
  const ch = j.chest, h = rad(j.headPitch || 0);
  const hu = add(mul(ch.up, Math.cos(h)), mul(ch.fwd, Math.sin(h))), hf = add(mul(ch.fwd, Math.cos(h)), mul(ch.up, -Math.sin(h)));
  const nb = at(ch.p, [ch.up, 1], [ch.fwd, -1]), hc = at(nb, [ch.up, 9], [hu, 12.5], [hf, 1.2]), Z = [0, 0, 1];
  put('neck', [ell(nb, Z, ch.fwd, ch.up, 6.4, 6, 4), ell(at(nb, [ch.up, 9], [hf, 0.4]), Z, hf, hu, 5.4, 5.6, 4)], 'skin', order.torso + 0.2);
  const oh = order.head;
  put('skull', [[ell(at(hc, [hu, 2]), Z, hf, hu, 7.3, 9, 8.8), ell(at(hc, [hf, 2.4], [hu, -4]), Z, hf, hu, 6, 6.6, 6), ell(at(hc, [hf, 4.2], [hu, -8.2]), Z, hf, hu, 3.8, 4, 3.2)],
    [ell(at(hc, [hf, 8.2], [hu, 1.5]), Z, hf, hu, 1, 1, 1), ell(at(hc, [hf, 10], [hu, -2]), Z, hf, hu, 1.5, 1.4, 1.2)]], 'skin', oh);
  const hair = (id, at0, chain) => put(id, chain, 'hair', oh + (cam.depth(at0) - cam.depth(hc) > -3 ? 0.1 : -0.1));
  const crown = at(hc, [hu, 6], [hf, -2.2]), nape = at(hc, [hu, 0.4], [hf, -6]);
  hair('hairB', nape, [ell(crown, Z, hf, hu, 7.5, 7, 5), ell(nape, Z, hf, hu, 6.2, 3.5, 4.6)]);
  hair('hairT', crown, [ell(at(hc, [hu, 6.6], [hf, 2.4]), Z, hf, hu, 6.5, 5.6, 4.2), ell(crown, Z, hf, hu, 7.7, 7.3, 5.4)]);
  if (cam.depth(crown) - cam.depth(hc) <= -3) put('fringe', [ell(at(hc, [hu, 8.3], [hf, 2.6]), Z, hf, hu, 5.9, 5.2, 2.6)], 'hair', oh + 0.15);
  for (const sg of [-1, 1]) {
    const eye = at(hc, [hf, 8.1], [hu, 0], [Z, sg * 3]), ear = at(hc, [hf, -0.6], [hu, -1.2], [Z, sg * 7.2]);
    if (dot(norm(add(hf, mul(Z, sg * 0.75))), cam.V) > 0.12) put('eye' + sg, [ell(eye, Z, hf, hu, 0.85, 0.6, 0.95)], 'eye', oh + 0.2, false);
    if (sg * cam.V[2] > 0.1) put('ear' + sg, [ell(ear, Z, hf, hu, 1, 1.7, 2.5)], 'skin', oh + 0.3, false);
  }

  const legsBehind = order.legR < order.torso;
  const pants = legsBehind ? [] : [hips];
  if (legsBehind) put('hips', hips, 'cloth', order.torso + 0.5);
  for (const side of ['L', 'R']) {
    const s = j.sides[side]; s.sg = side === 'R' ? 1 : -1;
    const far = farSide && side === 'L' ? ' far' : '', oa = order['arm' + side], ol = order['leg' + side], of = order['fore' + side] ?? oa;
    const c = (id, chain, cls, base, p, hl) => put(id + side, chain, cls + far, base + local(p), hl);
    // Bein
    c('shank', limb(s.knee, s.ankle, s.shankAnt, SHANK), 'skin', ol, mix(s.knee, s.ankle, 0.5));
    c('thigh', limb(s.hip, s.knee, s.legAnt, THIGH), 'skin', ol + 1, mix(s.hip, s.knee, 0.5));
    const leg = limb(s.hip, s.knee, s.legAnt, LEGSHORT);
    if (farSide) c('short', side === 'R' && !legsBehind ? [hips, leg] : leg, 'cloth', ol + 1.2, mix(s.hip, s.knee, 0.5));
    else { pants.push(leg); c('knee', limb(s.hip, s.knee, s.legAnt, THIGH).slice(9), 'skin', ol + 6, s.hip); }
    const t = s.toe, n = norm(perp(mul(sub(s.ankle, s.knee), 1), t)), w = norm(cross(t, n));
    c('foot', smooth([[-4.5, 4, 3.4, 3.4], [2, 3, 3.6, 4], [8, 4.2, 4.3, 3.4], [14, 4.8, 4.5, 2.9], [18, 5.1, 3.7, 2.5]], 2).map(([x, y, rl, ra]) => ell(at(s.ankle, [t, x], [n, y]), w, n, t, rl, ra, 2.6)), 'shoe', ol + 0.5, s.ankle);
    // Arm
    c('fore', limb(s.E, s.W, s.foreAnt, FORE), 'skin', of + 0.6, mix(s.E, s.W, 0.5));
    const fd = norm(sub(s.H, s.W)), fa = s.foreAnt, fl = norm(cross(fd, fa));
    c('hand', [ell(at(s.W, [fd, 0.5]), fl, fa, fd, 2.7, 2.6, 2), ell(at(s.W, [fd, 5]), fl, fa, fd, 4, 3.3, 3), ell(at(s.H, [fd, 0.4]), fl, fa, fd, 4.3, 3.9, 3.6)], 'skin', of + 0.7, mix(s.E, s.H, 0.7));
    const shoulder = smooth([[-0.08, 6, 0.6], [0.08, 6.7, 0.7], [0.26, 5.7, 0.4], [0.44, 4.4, 0]], 2).map(([q, r, o]) => ell(at(s.S, [sub(s.E, s.S), q], [[0, 0, s.sg], o]), s.armAnt, norm(cross(norm(sub(s.E, s.S)), s.armAnt)), norm(sub(s.E, s.S)), r, r, r * 0.9));
    c('upper', [limb(s.S, s.E, s.armAnt, UPPER), shoulder], 'skin', oa, mix(s.S, s.E, 0.5));
    // Muskeln
    const relief = Object.fromEntries(['abs', 'chest', 'biceps', 'upperBack', 'calves'].filter(n => !muscles[n] && !(n === 'chest' && muscles.chestUpper)).map(n => [n, 'tone']));
    for (const [name, role] of Object.entries({ ...relief, ...(only && only !== side ? {} : muscles) })) {
      const trunk = TRUNK.includes(name), leg = LEG.includes(name), fore = name === 'forearm';
const [ba, bb] = name === 'calves' ? [s.knee, s.ankle] : leg ? [s.hip, s.knee] : fore ? [s.E, s.W] : [s.S, s.E], bone = norm(sub(bb, ba));   // Knochen, an dem der Muskel liegt
      MUSCLES[name](s, j, load, role === 'pri').forEach((chain, i) => {
        const mid = chain[chain.length >> 1].c, front = cam.depth(mid) - cam.depth(trunk ? j.spine(name === 'abs' ? 25 : 38).p : at(ba, [bone, dot(sub(mid, ba), bone)])) > (trunk ? -1.5 : -2.6);
        const legBase = name === 'calves' ? ol + local(mix(s.knee, s.ankle, 0.5)) : ol + 1.2 + local(mix(s.hip, s.knee, 0.5)) + (farSide ? 0 : 5.5);
        const base = trunk ? order.torso + (front ? 0.4 + i * 0.01 : -0.5) : leg ? legBase + (front ? 0.3 : -1.6 - (farSide ? 0 : 5))
          : fore ? of + 0.6 + local(mix(s.E, s.W, 0.5)) + (front ? 0.05 : -0.05) : oa + local(mix(s.S, s.E, 0.5)) + (front ? 0.3 : -0.3);
        put(name + i + side, chain, role + (trunk ? '' : far), base + (role === 'tone' ? -0.05 : 0), role !== 'tone');
      });
    }
  }
  if (!farSide) put('shorts', pants, 'cloth', order.legR + 5);
  return out;
}

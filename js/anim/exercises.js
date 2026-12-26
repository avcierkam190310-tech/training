// Jede Übung liefert für k (0 = Start, 1 = Ende) eine Pose plus Geräte.
import { lerp, rad, at, add, sub, mix, norm } from './vec.js';
import { bench, dumbbell, barbell, rope, cable, tower, slab, beam, rod } from './props.js';

const UP = [0, 1, 0], ZZ = [0, 0, 1];
const rot = (a, b, k) => { const t = k * Math.PI / 2; return a.map((v, i) => v * Math.cos(t) + b[i] * Math.sin(t)); };  // Drehung von a nach b
const shoulder = (hip, lean) => [hip[0] + 52 * Math.sin(rad(lean)), hip[1] + 52 * Math.cos(rad(lean))];
const STAND = { hip: [0, 94.2], leg: { ankle: [-1, 8, 12], pole: [1, 0, 0.1], toe: [1, 0, 0.2] } };
const SLOWFIRST = { up: 2, top: 0.45, down: 1.3, bottom: 0.5 };                // Übungen, die mit dem Ablassen beginnen
const NORMAL = { up: 1.3, top: 0.5, down: 2, bottom: 0.45 };
const BACK = { torso: 0, head: 6, armR: 30, armL: 20, legR: -40, legL: -60 };  // Kamera schräg von hinten
const STANDFRONT = { head: -10, torso: 0, armL: 100, armR: 100, legL: 40, legR: 40 };
const two = (cam, j, order, axis, r = 7.2) => ['R', 'L'].flatMap(s => dumbbell(cam, 'd' + s, j.sides[s].H, typeof axis === 'function' ? axis(j.sides[s]) : s === 'R' ? axis : [axis[0], axis[1], -axis[2]], { r, order: order['fore' + s] ?? order['arm' + s], hip: j.hip }));

// Sitzende Maschine: Polster, Rückenlehne, Ständer
function seat(cam, x, y, { back = true, h = 62, lean = 0, z = -100 } = {}) {
  const u = [Math.sin(rad(lean)), Math.cos(rad(lean)), 0], out = [slab(cam, 'seat', [x + 9, y - 14, 0], [19, 3.4, 16], 'pad', z), beam(cam, 'seatp', [x + 8, 4, 0], [x + 8, y - 17, 0], 3, 'frame', z - 5), slab(cam, 'seatb', [x + 4, 2.5, 0], [32, 2.5, 5], 'frame', z - 6), slab(cam, 'seatq', [x + 30, 2.5, 0], [3, 2.5, 20], 'frame', z - 5.5)];
  if (back) out.push(slab(cam, 'back', at([x, y, 0], [u, h / 2 + 2], [[Math.cos(rad(lean)), -Math.sin(rad(lean)), 0], -15.4]), [h / 2, 3.4, 14], 'pad', z + 1, u));
  return out;
}

const pushdown = (seil) => ({
  camera: { yaw: 24, pitch: 7 }, times: NORMAL, muscles: { triceps: 'pri' },
  pose(k) {
    return { ...STAND, lean: 10, headPitch: -4, arm: { dir: [-0.02, -1, 0.05], ant: [1, 0, 0], bendDir: [1, 0, seil ? lerp(-0.42, 0.7, k) : -0.05], flex: lerp(108, 7, k) } };
  },
  props(cam, j, k, order) {
    const t = tower(cam, 't', { x: 66, y: 203, reach: 22 }), R = j.sides.R.H, L = j.sides.L.H, p = [44, 199, 0];
    const m = mix(R, L, 0.5);
    return [...t.items, ...(seil ? rope(cam, j, p, { z: order.armR + 0.5, zc: 20 })
      : [cable(cam, 'cab', [p, at(m, [UP, 6])], 20), cable(cam, 'c2', [at(m, [ZZ, -9]), at(m, [UP, 7]), at(m, [ZZ, 9])], 21), rod(cam, 'bar', at(m, [ZZ, -27]), at(m, [ZZ, 27]), 1.5, 22)])];
  },
});
const calfPose = (k, x = 0) => {                            // Drehung um den Fußballen, Ballen liegt fest auf der Stufe
  const a = rad(lerp(16, -34, k)), t = [Math.cos(a), Math.sin(a)], n = [Math.sin(a), -Math.cos(a)], ball = [x + 13, 14];
  const ankle = [ball[0] - 13 * t[0] - 7.4 * n[0], ball[1] - 13 * t[1] - 7.4 * n[1]];
  return { ankle, toe: [t[0], t[1], 0.1], hip: [ankle[0] + 2, ankle[1] + 86.4] };
};

export const EXERCISES = {
  'schraegbank-curls': {
    name: 'Schrägbank-Curls',
    target: 'Bizeps (vor allem langer Kopf)',
    tips: ['Lehne auf etwa 55°, Rücken und Kopf bleiben angelehnt.', 'Oberarme hängen senkrecht und bleiben ruhig, nur der Unterarm bewegt sich.', 'Unten den Arm fast ganz strecken und langsam ablassen.'],
    muscles: { biceps: 'pri' },
    camera: { yaw: 24, pitch: 7 },
    times: { up: 1.3, top: 0.5, down: 2, bottom: 0.45 },
    pose(k) {
      return {
        hip: [0, 56], lean: -35, headPitch: 6,
        arm: { dir: [0.02 + 0.07 * k, -1, 0.15], bendDir: [1, 0, 0.2], flex: lerp(8, 132, k) },
        leg: { ankle: [50, 8, 15], pole: [0.6, 1, 0.12], toe: [1, 0, 0.18] },
      };
    },
    props(cam, j, k, order) {
      return [
        ...bench(cam, { hip: [0, 56], back: 55, seat: 8 }),
        ...dumbbell(cam, 'dR', j.sides.R.H, [0.05, 0, 1], { r: 7.2, order: order.armR, hip: j.hip }),
        ...dumbbell(cam, 'dL', j.sides.L.H, [-0.05, 0, 1], { r: 7.2, order: order.armL, hip: j.hip }),
      ];
    },
  },
  'schraegbankdruecken': {
    name: 'Schrägbankdrücken mit Kurzhanteln',
    target: 'Obere Brust, dazu vordere Schulter und Trizeps',
    tips: ['Lehne auf etwa 30°, Schulterblätter zusammen und nach unten ziehen.', 'Unterarme bleiben senkrecht, Ellbogen etwa 60° vom Körper.', 'Hanteln neben die obere Brust ablassen, dann nach oben drücken.'],
    muscles: { chestUpper: 'pri', deltFront: 'sec', triceps: 'sec' },
    camera: { yaw: 52, pitch: 14 },
    times: { up: 1.2, top: 0.5, down: 2, bottom: 0.45 },
    pose(k) {
      const a = k * Math.PI / 2, low = [0.383, -0.337, 0.866], high = [0.05, 1, 0.1];  // Ellbogen ~60° vom Rumpf → über der Schulter
      const dir = low.map((v, i) => v * Math.cos(a) + high[i] * Math.sin(a));
      return {
        hip: [0, 55], lean: -60, headPitch: 6, shoulderFwd: 1.5 * k,
        arm: { dir, fore: [0, 1, -0.02 - 0.07 * k - 0.1 * Math.sin(Math.PI * k)] },
        leg: { ankle: [47, 8, 19], pole: [0.6, 1, 0.2], toe: [1, 0, 0.25] },
      };
    },
    props(cam, j, k, order) {
      return [
        ...bench(cam, { hip: [0, 55], back: 30, seat: 12 }),
        ...dumbbell(cam, 'dR', j.sides.R.H, [0.12, 0, 1], { r: 8.4, order: order.armR, hip: j.hip }),
        ...dumbbell(cam, 'dL', j.sides.L.H, [-0.12, 0, 1], { r: 8.4, order: order.armL, hip: j.hip }),
      ];
    },
  },
  'trizeps-ueberkopf': {
    name: 'Trizeps Überkopf am Kabel', target: 'Trizeps (langer Kopf)',
    tips: ['Rücken zum Turm, ein Schritt nach vorn, Oberkörper leicht vorgebeugt.', 'Oberarme bleiben neben dem Kopf, nur die Unterarme bewegen sich.', 'Hinten weit dehnen, vorn die Arme ganz strecken.'],
    muscles: { triceps: 'pri' }, camera: { yaw: 24, pitch: 7 }, times: NORMAL,
    pose: k => ({ hip: [0, 90], lean: 22, headPitch: -8, shoulderUp: 2,
      arm: { dir: [0.62, 0.8, -0.05], bendDir: [-0.8, 0.6, -0.16], flex: lerp(128, 10, k) },
      leg: { ankle: [24, 8, 11], pole: [1, 0, 0], toe: [1, 0, 0.1] }, legL: { ankle: [-30, 13, 10], pole: [1, 0, 0], toe: [1, -0.45, 0.1] } }),
    props(cam, j, k, order) { const t = tower(cam, 't', { x: -84, y: 152, dir: 1 }); return [...t.items, ...rope(cam, j, t.pulley, { z: order.armR + 0.5, zc: -150 })]; },
  },
  'sz-curls': {
    name: 'SZ-Curls', target: 'Bizeps',
    tips: ['Aufrecht stehen, Bauch fest, kein Schwung aus dem Rücken.', 'Ellbogen bleiben dicht am Körper und wandern nicht nach vorn.', 'Unten fast ganz strecken, etwa 2 Sekunden ablassen.'],
    muscles: { biceps: 'pri', forearm: 'sec' }, camera: { yaw: 30, pitch: 8 }, times: NORMAL,
    pose: k => ({ ...STAND, lean: -2, arm: { dir: [0.1 + 0.05 * k, -1, 0.06], bendDir: [1, 0, -0.04], flex: lerp(16, 130, k) } }),
    props: (cam, j, k, o) => barbell(cam, [j.sides.R.H[0], j.sides.R.H[1], 0], { sz: true, half: 48, plate: 11, near: o.armR + 5, mid: 40, far: -210 }),
  },
  'latzug': {
    name: 'Latzug', target: 'Latissimus, dazu Bizeps',
    tips: ['Griff etwas weiter als die Schultern, Oberschenkel unter dem Polster fixieren.', 'Brust raus, Ellbogen nach unten zu den Hüften ziehen.', 'Stange bis zur oberen Brust, oben die Arme fast ganz strecken.'],
    muscles: { lats: 'pri', biceps: 'sec', upperBack: 'sec' }, camera: { yaw: -48, pitch: 8 }, times: NORMAL, order: BACK,
    pose: k => { const lean = lerp(-4, -14, k), S = shoulder([0, 58], lean); return { hip: [0, 58], lean, headPitch: 6, shoulderUp: lerp(4, -1, k),
      arm: { grip: [lerp(S[0] + 13, S[0] + 17, k), lerp(S[1] + 67, S[1] + 1, k), 35], pole: [-0.35, -1, 0.35] }, leg: { ankle: [42, 8, 14], pole: [0.4, 1, 0], toe: [1, 0, 0.15] } }; },
    props(cam, j) { const H = j.sides.R.H, p = [H[0] + 4, 214, 0]; return [...seat(cam, 0, 58, { back: false, z: -70 }), slab(cam, 'kp', [36, 71, 0], [4.5, 4.5, 24], 'pad', -30), beam(cam, 'kp2', [56, 62, 0], [38, 71, 0], 2.4, 'frame', -290),
      slab(cam, 'col', [62, 108, 0], [4, 108, 5], 'frame', -300), slab(cam, 'stk', [74, 42, 0], [6, 38, 12], 'iron', -302), beam(cam, 'top', [62, 217, 0], [10, 217, 0], 3, 'frame', -299), slab(cam, 'colb', [60, 2.5, 0], [22, 2.5, 22], 'frame', -303),
      cable(cam, 'cab', [p, [H[0], H[1], 0]], -12), rod(cam, 'bar', [H[0], H[1], -34], [H[0], H[1], 34], 1.5, -11), rod(cam, 'be1', [H[0], H[1], 33], [H[0] - 2, H[1] - 6, 50], 1.5, -10.5), rod(cam, 'be2', [H[0], H[1], -33], [H[0] - 2, H[1] - 6, -50], 1.5, -10.6)]; },
  },
  'beinpresse': {
    name: 'Beinpresse', target: 'Oberschenkel vorn, dazu Gesäß',
    tips: ['Rücken und Gesäß bleiben fest am Polster.', 'Schlitten ablassen, bis die Knie etwa 90° gebeugt sind.', 'Knie zeigen in Richtung der Fußspitzen, oben nicht ganz durchstrecken.'],
    muscles: { quads: 'pri', glutes: 'sec' }, camera: { yaw: 20, pitch: 10 }, times: SLOWFIRST,
    pose: k => { const d = lerp(85, 57, k), h = [0, 36]; return { hip: h, lean: -62, headPitch: 14,
      arm: { grip: [2, 31, 27], pole: [-1, 0.1, 0.3] }, leg: { ankle: [h[0] + d * 0.707 + 3, h[1] + d * 0.707 - 3, 14], pole: [-0.7, 0.8, 0.12], toe: [-0.707, 0.707, 0.12] } }; },
    props(cam, j, k) { const u = [0.707, 0.707, 0], v = [-0.707, 0.707, 0], A = j.sides.R.ankle, foot = [A[0], A[1], 0], pl = at(foot, [u, 10.5], [v, 6]), tl = [Math.sin(rad(-62)), Math.cos(rad(-62)), 0], n = [Math.cos(rad(-62)), -Math.sin(rad(-62)), 0];
      return [slab(cam, 'bk', at([0, 36, 0], [tl, 40], [n, -15.2]), [42, 3.4, 17], 'pad', -100, tl), slab(cam, 'st', [9, 22, 0], [15, 3.4, 17], 'pad', -101, norm([1, 0.25, 0])), beam(cam, 'l1', [-50, 3, 0], [-50, 47, 0], 3, 'frame', -120), beam(cam, 'l2', [4, 3, 0], [4, 20, 0], 3, 'frame', -120), beam(cam, 'fl', [-56, 3, 0], [108, 3, 0], 3, 'frame', -125),
        beam(cam, 'r1', [18, 10, -26], [104, 96, -26], 2.6, 'frame', -260), beam(cam, 'r2', [104, 3, -26], [104, 96, -26], 2.6, 'frame', -261), beam(cam, 'r3', [18, 10, 26], [104, 96, 26], 2.6, 'frame', -70), beam(cam, 'r4', [104, 3, 26], [104, 96, 26], 2.6, 'frame', -71),
        slab(cam, 'plate', pl, [2.4, 21, 24], 'frame', -60, u), rod(cam, 'w0', at(pl, [u, 12], [v, -14], [ZZ, -46]), at(pl, [u, 12], [v, -14], [ZZ, 46]), 2, -65),
        rod(cam, 'w1', at(pl, [u, 12], [v, -14], [ZZ, 30]), at(pl, [u, 12], [v, -14], [ZZ, 40]), 17, -50, 'iron'), rod(cam, 'w2', at(pl, [u, 12], [v, -14], [ZZ, -40]), at(pl, [u, 12], [v, -14], [ZZ, -30]), 17, -255, 'iron'), rod(cam, 'gr', [2, 22, 27], [2, 37, 27], 1.5, 99)]; },
  },
  'seitheben': {
    name: 'Seitheben mit Kurzhanteln', target: 'Seitliche Schulter',
    tips: ['Ellbogen leicht gebeugt, Arme etwas vor dem Körper anheben.', 'Nur bis Schulterhöhe, die Ellbogen führen die Bewegung.', 'Schultern unten lassen, ohne Schwung arbeiten.'],
    muscles: { deltSide: 'pri' }, order: STANDFRONT, camera: { yaw: 72, pitch: 8 }, times: NORMAL,
    pose: k => ({ ...STAND, lean: 3, arm: { dir: rot([0.08, -1, 0.16], [0.3, 0.1, 1], k), bendDir: [1, 0.1, 0], flex: 20 } }),
    props: (cam, j, k, o) => two(cam, j, o, [1, 0, -0.25], 6),
  },
  'kabel-crunches': {
    name: 'Kabel-Crunches', target: 'Gerade Bauchmuskeln',
    tips: ['Vor dem Turm knien, das Seil neben dem Kopf halten.', 'Die Hüfte bleibt ruhig, nur die Wirbelsäule rollt sich ein.', 'Ellbogen Richtung Oberschenkel, oben langsam wieder aufrichten.'],
    muscles: { abs: 'pri' }, camera: { yaw: 26, pitch: 7 }, times: NORMAL,
    pose: k => { const lean = lerp(12, 62, k), bend = lerp(4, 72, k), top = lean + bend / 2, up = [Math.sin(rad(top)), Math.cos(rad(top))], f = [up[1], -up[0]];
      const b = { hip: [0, 50], lean, bend, headPitch: lerp(4, 22, k) }; b.arm = { onChest: [up[0] * 15 + f[0] * 16, up[1] * 15 + f[1] * 16, 11], pole: [f[0] + up[0] * 0.7, f[1] + up[1] * 0.7, 0.2] };
      b.leg = { ankle: [-42, 18, 11], pole: [1, -0.3, 0], toe: [-0.25, -1, 0] }; return b; },
    props(cam, j, k, o) { const t = tower(cam, 't', { x: 82, y: 203 }); return [...t.items, slab(cam, 'mat', [-10, 0.6, 0], [46, 1.2, 26], 'mat', -290), ...rope(cam, j, t.pulley, { z: o.armR + 0.5, zc: 12 })]; },
  },
  'dips': {
    name: 'Dips', target: 'Brust und Trizeps',
    tips: ['Oben die Arme strecken, Schultern tief halten.', 'Oberkörper leicht nach vorn neigen, Ellbogen nah am Körper.', 'Ablassen, bis die Oberarme etwa waagerecht sind, nicht tiefer.'],
    muscles: { chest: 'pri', triceps: 'pri', deltFront: 'sec' }, camera: { yaw: 32, pitch: 8 }, times: SLOWFIRST,
    pose: k => { const lean = lerp(10, 30, k), S = [lerp(3, 22, k), lerp(176.5, 143, k)], hip = [S[0] - 52 * Math.sin(rad(lean)), S[1] - 52 * Math.cos(rad(lean))];
      return { hip, lean, headPitch: -8, arm: { grip: [0, 112, 25], pole: [-1, 0.1, 0.15] }, leg: { ankle: [hip[0] - 34, hip[1] - 58, 7], pole: [1, -0.2, 0], toe: [0.1, -1, 0] } }; },
    props: cam => [1, -1].flatMap(s => [beam(cam, 'h' + s, [-42, 110, 25 * s], [34, 110, 25 * s], 1.9, 'frame', s > 0 ? 99 : -202), beam(cam, 'p' + s, [-42, 3, 25 * s], [-42, 110, 25 * s], 2.6, 'frame', s > 0 ? -210 : -260), beam(cam, 'b' + s, [-60, 3, 25 * s], [26, 3, 25 * s], 2.6, 'frame', s > 0 ? -211 : -261)]).concat([beam(cam, 'q', [-42, 60, -25], [-42, 60, 25], 2.4, 'frame', -230)]),
  },
  'enges-bankdruecken': {
    name: 'Enges Bankdrücken', target: 'Trizeps, dazu Brust',
    tips: ['Griff etwa schulterbreit, nicht enger.', 'Ellbogen bleiben nah am Körper.', 'Stange zur unteren Brust ablassen, dann ganz durchdrücken.'],
    muscles: { triceps: 'pri', chest: 'sec', deltFront: 'sec' }, camera: { yaw: 50, pitch: 14 }, times: NORMAL,
    pose: k => flat(k, [0.72, -0.55, 0.42], [0.06, 1, 0.06], 21), props: flatProps,
  },
  'kabelrudern': {
    name: 'Kabelrudern sitzend', target: 'Rücken (Latissimus und Mitte)',
    tips: ['Knie leicht gebeugt, Rücken gerade und Brust raus.', 'Griff zum Bauch ziehen, Ellbogen dicht am Körper nach hinten.', 'Schulterblätter zusammenziehen, vorn die Arme lang werden lassen.'],
    muscles: { lats: 'pri', upperBack: 'pri', biceps: 'sec' }, camera: { yaw: -22, pitch: 12 }, times: NORMAL, order: { torso: 0, head: 6, armR: 100, foreR: 60, armL: -200, legR: -20, legL: -60 },
    pose: k => { const lean = lerp(14, -4, k), h = [0, 47], S = shoulder(h, lean); return { hip: h, lean, headPitch: lerp(-8, 2, k), shoulderFwd: lerp(4, -2, k),
      arm: { grip: [lerp(S[0] + 65.5, 21, k), lerp(S[1] - 18, 72, k), 5], pole: [-0.8, -0.5, 0.35] }, leg: { ankle: [82, 38, 11], pole: [0, 1, 0.1], toe: [0.25, 1, 0.1] } }; },
    props(cam, j) { const H = j.sides.R.H, m = [H[0], H[1], 0]; return [slab(cam, 's', [2, 32, 0], [24, 3.4, 16], 'pad', -100), beam(cam, 'sp', [2, 3, 0], [2, 29, 0], 3, 'frame', -110), beam(cam, 'fl', [-20, 3, 0], [128, 3, 0], 3, 'frame', -112), slab(cam, 'fp', [94, 45, 0], [2, 17, 22], 'frame', -70, norm([1, -0.25, 0])), beam(cam, 'fpp', [95, 3, 0], [95, 34, 0], 3, 'frame', -111),
      slab(cam, 'c', [126, 60, 0], [4, 58, 5], 'frame', -300), slab(cam, 'st', [137, 40, 0], [6, 36, 12], 'iron', -301), rod(cam, 'pu', [118, 66, -1.6], [118, 66, 1.6], 4.6, -299, 'iron'), cable(cam, 'cab', [[118, 68, 0], [m[0] + 9, m[1], 0]], -56), cable(cam, 'v1', [[m[0] + 9, m[1], 0], [m[0], m[1] + 5, 5], [m[0], m[1] - 5, 5]], -15), cable(cam, 'v2', [[m[0] + 9, m[1], 0], [m[0], m[1] + 5, -5], [m[0], m[1] - 5, -5]], -55)]; },
  },
  'butterfly': {
    name: 'Butterfly', target: 'Brust',
    tips: ['Griffe auf Brusthöhe, Rücken am Polster.', 'Arme leicht gebeugt wie bei einer Umarmung zusammenführen.', 'Vorn kurz anspannen, hinten nur so weit öffnen, wie es angenehm ist.'],
    muscles: { chest: 'pri', deltFront: 'sec' }, camera: { yaw: 62, pitch: 14 }, times: NORMAL,
    pose: k => ({ hip: [0, 58], lean: -4, arm: { dir: rot([-0.08, -0.16, 1], [1, -0.14, 0.02], k), bendDir: [lerp(1, 0.2, k), 0, lerp(0.2, -1, k)], flex: 24 }, leg: { ankle: [42, 8, 17], pole: [0.4, 1, 0.1], toe: [1, 0, 0.2] } }),
    props: (cam, j) => [...seat(cam, 0, 58, { h: 72, lean: -4 }), slab(cam, 'co', [-26, 92, 0], [4, 92, 8], 'frame', -310), beam(cam, 'tp', [-28, 184, 0], [0, 184, 0], 4, 'frame', -309),
      ...['R', 'L'].flatMap(s => { const H = j.sides[s].H, g = s === 'R' ? 1 : -1, pv = [-3, 180, 9 * g], q = [H[0], H[1] + 26, H[2]]; return [rod(cam, 'g' + s, [H[0], H[1] - 9, H[2]], q, 1.7, 39), beam(cam, 'a' + s, q, [pv[0] + (q[0] - pv[0]) * 0.03, 180, pv[2] + (q[2] - pv[2]) * 0.03], 2.2, 'frame', -40), rod(cam, 'pv' + s, [pv[0], 176, pv[2]], [pv[0], 186, pv[2]], 4, -39, 'iron')]; })],
  },
  'rdl': {
    name: 'Rumänisches Kreuzheben', target: 'Hintere Oberschenkel und Gesäß',
    tips: ['Hüfte weit nach hinten schieben, Knie nur leicht beugen.', 'Rücken bleibt gerade, Stange streift an den Beinen entlang.', 'Bis zur Dehnung hinten im Oberschenkel, dann die Hüfte strecken.'],
    muscles: { hams: 'pri', glutes: 'pri', lowerBack: 'sec' }, camera: { yaw: 14, pitch: 7 }, times: SLOWFIRST,
    pose: k => { const lean = lerp(3, 70, k), hip = [lerp(0, -27, k), lerp(93.6, 88.5, k)], S = shoulder(hip, lean), x = lerp(14, 10.5, Math.min(1, k * 1.3)), y = S[1] - Math.sqrt(65.2 ** 2 - (S[0] - x) ** 2);
      return { hip, lean, headPitch: lerp(0, -22, k), arm: { grip: [x, y, 23], pole: [-1, 0, 0.6] }, leg: { ankle: [0, 8, 10], pole: [1, 0, 0.1], toe: [1, 0, 0.15] } }; },
    props: (cam, j, k, o) => barbell(cam, [j.sides.R.H[0], j.sides.R.H[1], 0], { near: o.armR + 6, mid: 60, far: -210, plate: 17 }),
  },
  'hammercurls': {
    name: 'Hammercurls', target: 'Bizeps und Oberarm außen, dazu Unterarm',
    tips: ['Handflächen zeigen die ganze Zeit zueinander.', 'Ellbogen bleiben seitlich am Körper.', 'Ohne Schwung heben, langsam ablassen.'],
    muscles: { biceps: 'pri', forearm: 'pri' }, camera: { yaw: 26, pitch: 8 }, times: NORMAL,
    pose: k => ({ ...STAND, lean: -1, arm: { dir: [0.04 + 0.05 * k, -1, 0.14], bendDir: [1, 0, 0.02], flex: lerp(10, 128, k) } }),
    props: (cam, j, k, o) => two(cam, j, o, s => s.foreAnt, 6.6),
  },
  'trizepsdruecken-kabel': {
    name: 'Trizepsdrücken am Kabel', target: 'Trizeps',
    tips: ['Ellbogen bleiben fest neben dem Körper.', 'Stange nach unten drücken, bis die Arme gestreckt sind.', 'Oben nur bis knapp über 90° zurückgehen.'],
    ...pushdown(false),
  },
  'trizepsdruecken-seil': {
    name: 'Trizepsdrücken mit Seil', target: 'Trizeps',
    tips: ['Ellbogen bleiben fest neben dem Körper.', 'Unten die Seilenden auseinanderziehen und kurz halten.', 'Langsam zurück, ohne die Schultern hochzuziehen.'],
    ...pushdown(true),
  },
  'flachbankdruecken': {
    name: 'Flachbankdrücken', target: 'Brust, dazu vordere Schulter und Trizeps',
    tips: ['Schulterblätter zusammen, Füße fest am Boden.', 'Stange kontrolliert zur mittleren Brust ablassen.', 'Unterarme bleiben unten senkrecht, Ellbogen nicht ganz im rechten Winkel abspreizen.'],
    muscles: { chest: 'pri', deltFront: 'sec', triceps: 'sec' }, camera: { yaw: 50, pitch: 14 }, times: NORMAL,
    pose: k => flat(k, [0.42, -0.6, 0.68], [0.05, 1, 0.3], 39), props: flatProps,
  },
  'preacher-curls': {
    name: 'Preacher Curls an der Maschine', target: 'Bizeps',
    tips: ['Sitz so einstellen, dass die Achsel an der Polsterkante liegt.', 'Oberarme bleiben komplett auf dem Polster.', 'Unten nicht ruckartig durchstrecken, langsam ablassen.'],
    muscles: { biceps: 'pri', forearm: 'sec' }, camera: { yaw: 26, pitch: 10 }, times: NORMAL,
    pose: k => ({ hip: [0, 56], lean: 12, headPitch: 4, arm: { dir: [0.72, -0.69, -0.03], bendDir: [0.69, 0.72, 0], flex: lerp(12, 122, k) }, leg: { ankle: [40, 8, 19], pole: [0.4, 1, 0.2], toe: [1, 0, 0.2] } }),
    props(cam, j, k, o) { const s = j.sides.R, u = norm(sub(s.E, s.S)), n = [-u[1], u[0], 0], um = [norm([u[0], u[1], 0])[0], norm([u[0], u[1], 0])[1], 0], nn = [-um[1], um[0], 0], pc = at([s.S[0], s.S[1], 0], [um, 23], [nn, -9]), E = [s.E[0], s.E[1], 0], H = [s.H[0], s.H[1], 0];
      return [...seat(cam, 0, 56, { back: false }), slab(cam, 'arm', pc, [16, 3.2, 27], 'pad', 20, um), beam(cam, 'ap', [pc[0] + 14, 4, 0], at(pc, [nn, -3]), 3.2, 'frame', 10), slab(cam, 'apb', [pc[0] + 16, 2.5, 0], [22, 2.5, 20], 'frame', -110),
        beam(cam, 'lvL', [E[0], E[1], -30], [H[0], H[1], -30], 2, 'frame', -205), rod(cam, 'h', [H[0], H[1], -30], [H[0], H[1], 30], 1.5, 60), beam(cam, 'lvR', [E[0], E[1], 30], [H[0], H[1], 30], 2, 'frame', o.armR + 5), rod(cam, 'pvR', [E[0], E[1], 28], [E[0], E[1], 33], 5, o.armR + 5.2, 'iron')]; },
  },
  'rudern-brustauflage': {
    name: 'Rudern am Seilzug mit Brustauflage', target: 'Oberer Rücken und Latissimus',
    tips: ['Schrägbank vor den tiefen Kabelzug stellen, die Brust bleibt am Polster.', 'Ellbogen nach hinten ziehen und die Schulterblätter zusammenziehen.', 'Vorn die Arme lang werden lassen, ohne die Brust abzuheben.'],
    muscles: { upperBack: 'pri', lats: 'pri', deltRear: 'sec', biceps: 'sec' }, camera: { yaw: -24, pitch: 16 }, times: NORMAL, order: { torso: 0, head: 6, armR: 100, foreR: 90, armL: -200, legR: 40, legL: -60 },
    pose: k => { const h = [0, 74], S = shoulder(h, 42); return { hip: h, lean: 42, headPitch: -14, shoulderFwd: lerp(4, -3, k), arm: { grip: mix([S[0] + 52, S[1] - 46, 21], [S[0] + 6, S[1] - 27, 25], k), pole: [-0.6, 0.35, 0.75] }, leg: { ankle: [-36, 14, 19], pole: [1, -0.1, 0.2], toe: [0.75, -0.65, 0.1] } }; },
    props(cam, j) { const u = [Math.sin(rad(42)), Math.cos(rad(42)), 0], n = [u[1], -u[0], 0], t = tower(cam, 't', { x: 142, y: 34, h: 190 }), c = at([0, 74, 0], [u, 30], [n, 16]);
      return [...t.items, slab(cam, 'pad', c, [31, 3.4, 13], 'pad', -20, u), beam(cam, 'p1', [44, 4, 0], at(c, [n, 3]), 2.8, 'frame', -25), slab(cam, 'st', [-4, 55, 0], [12, 3.2, 13], 'pad', -22), beam(cam, 'p2', [-4, 4, 0], [-4, 52, 0], 2.8, 'frame', -26), beam(cam, 'fl', [-14, 3, 0], [60, 3, 0], 2.8, 'frame', -28), slab(cam, 'f2', [58, 2.5, 0], [3, 2.5, 22], 'frame', -27),
        ...['R', 'L'].flatMap(s => { const H = j.sides[s].H, d = norm(sub([t.pulley[0], t.pulley[1], H[2] * 0.3], H)), a = at(H, [d, 11]), z = s === 'R' ? 89 : -203; return [cable(cam, 'c' + s, [[t.pulley[0], t.pulley[1], H[2] * 0.3], a], z), cable(cam, 'g' + s, [a, at(H, [UP, 5]), at(H, [UP, -5]), a], z), rod(cam, 'h' + s, at(H, [UP, -6]), at(H, [UP, 6]), 1.6, z + 0.5)]; })]; },
  },
  'schulterdruecken': {
    name: 'Schulterdrücken mit Kurzhanteln', target: 'Vordere und seitliche Schulter, dazu Trizeps',
    tips: ['Lehne fast senkrecht, Rücken bleibt angelehnt.', 'Ellbogen leicht vor dem Körper, Unterarme senkrecht.', 'Bis etwa Ohrhöhe ablassen, oben nicht hart durchstrecken.'],
    muscles: { deltFront: 'pri', deltSide: 'pri', triceps: 'sec' }, camera: { yaw: 62, pitch: 8 }, times: NORMAL,
    pose: k => ({ hip: [0, 56], lean: -10, shoulderUp: 2.5 * k, arm: { dir: rot([0.42, -0.42, 0.8], [0.03, 1, 0.14], k), fore: [0.02, 1, 0.03 - 0.12 * k - 0.1 * Math.sin(Math.PI * k)] }, leg: { ankle: [44, 8, 18], pole: [0.5, 1, 0.15], toe: [1, 0, 0.2] } }),
    props: (cam, j, k, o) => [...bench(cam, { hip: [0, 56], back: 80, seat: 6, backLen: 66 }), ...two(cam, j, o, [0.2, 0, 1], 7.4)],
  },
  'beinbeuger': {
    name: 'Beinbeuger liegend', target: 'Hintere Oberschenkel',
    tips: ['Kniegelenk auf Höhe der Drehachse, Polster knapp über der Ferse.', 'Hüfte bleibt auf der Bank.', 'Fersen Richtung Gesäß ziehen, langsam zurück.'],
    muscles: { hams: 'pri', calves: 'sec' }, camera: { yaw: 14, pitch: 14 }, times: NORMAL,
    pose: k => { const f = rad(lerp(8, 112, k)), h = [0, 76], kn = [-43.8, 72], s = [-Math.cos(f), Math.sin(f)]; return { hip: h, lean: 88, headPitch: -10, arm: { grip: [68, 42, 21], pole: [-1, -0.2, 0.7] },
      leg: { ankle: [kn[0] + 43 * s[0], kn[1] + 43 * s[1], 10], pole: [0.02, -1, 0], toe: [-Math.sin(f) + 0.5 * s[0], -Math.cos(f) + 0.5 * s[1], 0] } }; },
    props(cam, j, k, o) { const s = j.sides.R, K = [s.knee[0] + 1, s.knee[1], 0], fr = s.shankAnt, r = at([s.ankle[0], s.ankle[1], 0], [fr, -8.4], [norm(sub(s.knee, s.ankle)), 4]);
      return [slab(cam, 'p1', [28, 60, 0], [37, 3.4, 17], 'pad', -100), slab(cam, 'p2', [-24, 58.5, 0], [16, 3.4, 17], 'pad', -101, norm([1, 0.12, 0])), beam(cam, 'l1', [44, 3, 0], [44, 57, 0], 3, 'frame', -110), beam(cam, 'l2', [-24, 3, 0], [-24, 56, 0], 3, 'frame', -110), beam(cam, 'fl', [-46, 3, 0], [74, 3, 0], 3, 'frame', -112), slab(cam, 'f1', [-46, 2.5, 0], [3, 2.5, 24], 'frame', -113), slab(cam, 'f2', [72, 2.5, 0], [3, 2.5, 24], 'frame', -113),
        rod(cam, 'hb', [68, 42, -24], [68, 42, 24], 1.5, -90), beam(cam, 'hb2', [52, 57, 0], [68, 42, 0], 2, 'frame', -95), beam(cam, 'lv', [K[0], K[1], -24], [r[0], r[1], -24], 2.2, 'frame', -80), rod(cam, 'pv', [K[0], K[1], -27], [K[0], K[1], -21], 6, -79, 'iron'), rod(cam, 'ro', at(r, [ZZ, -22]), at(r, [ZZ, 22]), 4.6, o.legL - 3, 'pad')]; },
  },
  'wadenheben': {
    name: 'Wadenheben stehend', target: 'Waden',
    tips: ['Fußballen auf die Stufe, Knie fast gestreckt.', 'Ferse unten tief absenken und kurz dehnen.', 'So hoch wie möglich drücken, oben kurz halten.'],
    muscles: { calves: 'pri' }, camera: { yaw: 18, pitch: 8 }, times: NORMAL,
    pose: k => { const c = calfPose(k), S = shoulder(c.hip, 2); return { hip: c.hip, lean: 2, arm: { grip: [S[0] + 22, S[1] + 6, 21], pole: [0.4, -1, 0.2] }, leg: { ankle: [...c.ankle, 9], pole: [1, 0, 0], toe: c.toe } }; },
    props(cam, j) { const S = j.chest.p, y = S[1] + 10.5; return [slab(cam, 'step', [16, 6.4, 0], [10, 6.4, 26], 'frame', -90), slab(cam, 'base', [26, 1.6, 0], [46, 1.6, 26], 'frame', -95), slab(cam, 'col', [64, 90, 0], [5, 88, 6], 'frame', -300), slab(cam, 'stk', [76, 42, 0], [6, 38, 12], 'iron', -301),
      ...[1, -1].flatMap(s => [slab(cam, 'sp' + s, [S[0], y, 19 * s], [10, 3.2, 6.5], 'pad', s > 0 ? 104 : -190), beam(cam, 'sb' + s, [S[0] + 8, y + 2, 19 * s], [62, y - 4 - (y - 150) * 0.5, 6 * s], 2, 'frame', s > 0 ? -5 : -210), rod(cam, 'hg' + s, [S[0] + 22, y - 9, 19 * s], [S[0] + 22, y + 1, 19 * s], 1.5, s > 0 ? 99 : -202)])]; },
  },
  'kabelfliegende': {
    name: 'Kabelfliegende', target: 'Brust',
    tips: ['Ein Fuß vorn, Oberkörper leicht nach vorn geneigt.', 'Arme leicht gebeugt lassen und vor der Brust zusammenführen.', 'Schultern unten lassen, langsam öffnen.'],
    muscles: { chest: 'pri', deltFront: 'sec' }, order: STANDFRONT, camera: { yaw: 70, pitch: 10 }, times: NORMAL,
    pose: k => ({ hip: [0, 91], lean: 12, headPitch: -6, arm: { dir: rot([-0.12, -0.06, 1], [0.95, -0.26, 0.02], k), bendDir: [lerp(1, 0.15, k), -0.25, lerp(0.1, -1, k)], flex: 24 }, leg: { ankle: [20, 8, 9], pole: [1, 0, 0.1], toe: [1, 0, 0.12] }, legL: { ankle: [-24, 11, 9], pole: [1, 0, 0.1], toe: [1, -0.3, 0.12] } }),
    props: (cam, j) => ['R', 'L'].flatMap(s => { const g = s === 'R' ? 1 : -1, t = tower(cam, 't' + s, { x: -16, zz: 98 * g, y: 172, dir: -g, ax: ZZ, h: 196 }), H = j.sides[s].H, d = norm(sub(t.pulley, H)), a = at(H, [d, 11]); return [...t.items, cable(cam, 'c' + s, [t.pulley, a], 96), cable(cam, 'g' + s, [a, at(H, [UP, 5]), at(H, [UP, -5]), a], 97), rod(cam, 'h' + s, at(H, [UP, -6]), at(H, [UP, 6]), 1.6, 98)]; }),
  },
  'kabel-seitheben': {
    name: 'Seitheben am Kabel', target: 'Seitliche Schulter',
    tips: ['Seitlich zum tiefen Kabelzug stehen, der äußere Arm arbeitet.', 'Kabel läuft vor dem Körper, Ellbogen leicht gebeugt.', 'Bis Schulterhöhe heben, danach die Seite wechseln.'],
    muscles: { deltSide: 'pri' }, only: 'R', order: STANDFRONT, camera: { yaw: 74, pitch: 8 }, times: NORMAL,
    pose: k => ({ ...STAND, lean: 2, arm: { dir: rot([0.3, -1, -0.02], [0.3, 0.08, 1], k), bendDir: [1, 0.1, lerp(-0.4, 0, k)], flex: 20 }, armL: { grip: [6, 112, 50], pole: [-0.4, -1, 0.2] } }),
    props(cam, j) { const t = tower(cam, 't', { x: 4, zz: -70, y: 14, dir: 1, ax: ZZ, h: 190 }), H = j.sides.R.H, d = norm(sub(t.pulley, H)), a = at(H, [d, 10]); return [...t.items, rod(cam, 'hold', [6, 104, -52], [6, 120, -52], 1.6, 97), beam(cam, 'hold2', [6, 112, -52], [4, 112, -66], 1.6, 'frame', -290), cable(cam, 'c', [t.pulley, a], 95), rod(cam, 'h', at(H, [[1, 0, -0.2], -6]), at(H, [[1, 0, -0.2], 6]), 1.7, 97), cable(cam, 'g', [a, at(H, [[1, 0, -0.2], -6]), at(H, [[1, 0, -0.2], 6]), a], 96)]; },
  },
  'crunches': {
    name: 'Crunches am Boden', target: 'Gerade Bauchmuskeln',
    tips: ['Füße aufstellen, der untere Rücken bleibt am Boden.', 'Schulterblätter anheben und Rippen Richtung Becken ziehen.', 'Nicht am Kopf ziehen, langsam abrollen.'],
    muscles: { abs: 'pri' }, camera: { yaw: 18, pitch: 12 }, times: NORMAL,
    pose: k => { const bend = lerp(2, 50, k), lean = -90 + bend / 2, top = lean + bend / 2, up = [Math.sin(rad(top)), Math.cos(rad(top))], f = [up[1], -up[0]];
      return { hip: [0, 13], lean, bend, headPitch: lerp(0, 14, k), arm: { onChest: [up[0] * 19 + f[0] * 5, up[1] * 19 + f[1] * 5, 11], pole: [up[0] * 0.3 + f[0] * 0.5, up[1] * 0.3 + f[1] * 0.5, 1] }, leg: { ankle: [44, 8, 11], pole: [0.2, 1, 0], toe: [1, 0, 0.1] } }; },
    props: cam => [slab(cam, 'mat', [-14, 0.6, 0], [92, 1.4, 34], 'mat', -290)],
  },
  'goblet-kniebeuge': {
    name: 'Goblet-Kniebeuge', target: 'Oberschenkel vorn und Gesäß',
    tips: ['Hantel senkrecht dicht vor der Brust halten.', 'Hüfte nach hinten unten, Knie folgen den Fußspitzen.', 'Fersen bleiben am Boden, Oberkörper aufrecht.'],
    muscles: { quads: 'pri', glutes: 'pri' }, camera: { yaw: 34, pitch: 8 }, times: SLOWFIRST,
    pose: k => { const lean = lerp(2, 27, k); return { hip: [lerp(0, -24, k), lerp(93, 49, k)], lean, headPitch: lerp(0, -14, k), arm: { onChest: [19, -13, 5], turn: lean, pole: [0.2, -1, 0.25] }, leg: { ankle: [0, 8, 17], pole: [1, 0.1, 0.4], toe: [1, 0, 0.4] } }; },
    props: (cam, j, k, o) => dumbbell(cam, 'd', at(mix(j.sides.R.H, j.sides.L.H, 0.5), [UP, -8]), UP, { r: 8.4, order: 100, hip: j.hip }),
  },
  'wadenheben-einbeinig': {
    name: 'Wadenheben einbeinig', target: 'Waden',
    tips: ['Ein Fußballen auf der Stufe, mit einer Hand festhalten.', 'Ferse tief absenken, dann so hoch wie möglich drücken.', 'Knie fast gestreckt lassen, danach die Seite wechseln.'],
    muscles: { calves: 'pri' }, only: 'R', camera: { yaw: 18, pitch: 8 }, times: NORMAL,
    pose: k => { const c = calfPose(k), S = shoulder(c.hip, 2); return { hip: c.hip, lean: 2, arm: { dir: [0, -1, 0.14], bendDir: [1, 0, 0], flex: 8 }, armL: { grip: [44, 128, 16], pole: [-0.3, -1, 0.3] }, leg: { ankle: [...c.ankle, 7], pole: [1, 0, 0], toe: c.toe }, legL: { ankle: [c.hip[0] - 30, c.hip[1] - 66, 8], pole: [1, -0.1, 0], toe: [0.3, -1, 0] } }; },
    props: (cam, j, k, o) => [slab(cam, 'step', [16, 6.4, 0], [10, 6.4, 24], 'frame', -90), slab(cam, 'pole', [44, 88, -16], [2.4, 88, 2.4], 'frame', -205), slab(cam, 'pb', [44, 1.6, -16], [16, 1.6, 16], 'frame', -206), ...dumbbell(cam, 'd', j.sides.R.H, [1, 0, 0], { r: 7, order: o.armR, hip: j.hip })],
  },
};

// Bankdrücken flach: Oberarm dreht von lo nach hi, Unterarm bleibt senkrecht über dem Ellbogen, Griffweite fest
function flat(k, lo, hi, grip) {
  const dir = norm(rot(lo, hi, k)), fz = (grip - 18.5 - dir[2] * 32) / 34;
  return { hip: [0, 56], lean: -90, headPitch: 4, arm: { dir, fore: [0.02, Math.sqrt(1 - fz * fz), fz] }, leg: { ankle: [44, 8, 20], pole: [0.6, 1, 0.2], toe: [1, 0, 0.25] } };
}
function flatProps(cam, j, k) {
  const H = j.sides.R.H;
  return [...bench(cam, { hip: [0, 56], back: 0, seat: 0 }), ...[1, -1].flatMap(s => [beam(cam, 'u' + s, [-78, 3, 52 * s], [-78, 112, 52 * s], 2.8, 'frame', -140 + s), beam(cam, 'uf' + s, [-98, 2.6, 52 * s], [-52, 2.6, 52 * s], 2.6, 'frame', -142 + s), beam(cam, 'uh' + s, [-78, 106, 52 * s], [-70, 106, 52 * s], 1.8, 'frame', -139 + s)]),
    ...barbell(cam, [H[0], H[1], 0], { half: 84, plate: 20, near: 60, mid: 39, far: 59 })];
}

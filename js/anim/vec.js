// Kleine 3D-Vektorhilfen. Welt: x = Blickrichtung der Figur, y = oben, z = rechte Körperseite. Einheit: cm.
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a, b, t) => add(mul(a, 1 - t), mul(b, t));
export const lerp = (a, b, t) => a + (b - a) * t;
export const perp = (v, axis) => sub(v, mul(axis, dot(v, axis)));      // Anteil von v senkrecht zu axis
export const rad = d => (d * Math.PI) / 180;
export const deg = r => (r * 180) / Math.PI;
export const angle = (a, b) => deg(Math.acos(Math.max(-1, Math.min(1, dot(norm(a), norm(b))))));
export const mirror = v => [v[0], v[1], -v[2]];
export const at = (o, ...pairs) => pairs.reduce((p, [v, s]) => add(p, mul(v, s)), o); // o + Σ v·s

// Zwei-Knochen-IK: Wurzel S, Ziel T, Längen a/b, Knickrichtung pole → Gelenkpunkt
export function ik(S, T, a, b, pole) {
  const d = sub(T, S), full = len(d), L = Math.min(full, (a + b) * 0.9995), n = norm(d);
  const x = (a * a - b * b + L * L) / (2 * L);
  const h = Math.sqrt(Math.max(0, a * a - x * x));
  const mid = at(S, [n, x], [norm(perp(pole, n)), h]);
  return { mid, end: at(S, [n, L]), reach: full <= a + b };
}

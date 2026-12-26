// Zeichnet eine Übung als SVG und spielt sie als weiche Schleife ab.
import { camera, line } from './draw.js';
import { solve, figure, SIDE_ORDER, FRONT_ORDER } from './figure.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (n, a = {}, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p?.appendChild(e); return e; };
const ease = t => t * t * t * (t * (t * 6 - 15) + 10);

export function frame(ex, k) {
  const order = ex.order || (ex.camera.yaw >= 40 ? FRONT_ORDER : SIDE_ORDER);
  const cam = camera(ex.camera), pose = ex.pose(k), j = solve(pose);
  return { cam, j, items: [...figure(cam, j, { muscles: ex.muscles, load: k, order, only: ex.only }), ...ex.props(cam, j, k, order)].sort((a, b) => a.z - b.z) };
}

function bounds(ex) {                                       // fester Bildausschnitt über die ganze Bewegung
  let b = [1e9, 1e9, -1e9, -1e9];
  for (const k of [0, 0.25, 0.5, 0.75, 1]) for (const it of frame(ex, k).items) for (const p of it.paths) {
    const n = p.d.match(/-?\d+\.\d+/g).map(Number);
    for (let i = 0; i < n.length; i += 2) b = [Math.min(b[0], n[i]), Math.min(b[1], n[i + 1]), Math.max(b[2], n[i]), Math.max(b[3], n[i + 1])];
  }
  return b;
}

function scene(svg, ex, path = true) {
  const [x0, y0, x1, y1] = (ex._b ??= bounds(ex)), m = 10;
  svg.setAttribute('viewBox', [x0 - m, y0 - m, x1 - x0 + 2 * m, y1 - y0 + 2 * m].map(n => n.toFixed(1)).join(' '));
  svg.classList.add('anim');
  el('ellipse', { cx: (x0 + x1) / 2, cy: y1 - 3, rx: (x1 - x0) * 0.5, ry: 7, class: 'floor' }, svg);
  const root = el('g', {}, svg), nodes = new Map();
  let order = '';
  if (path) {                                              // gepunktete Bahn der vorderen Hand
    const pts = Array.from({ length: 25 }, (_, i) => frame(ex, i / 24).j.sides.R.H), cam = camera(ex.camera);
    el('path', { d: line(cam, 'p', pts, '').paths[0].d, class: 'track' }, svg);
  }
  return k => {
    const { items } = frame(ex, k);
    for (const it of items) {
      let g = nodes.get(it.id);
      if (!g) { g = el('g'); g._p = it.paths.map(() => el('path', {}, g)); nodes.set(it.id, g); }
      it.paths.forEach((p, i) => { if (g._p[i]._d !== p.d) g._p[i].setAttribute('d', g._p[i]._d = p.d); if (g._p[i]._c !== p.cls) g._p[i].setAttribute('class', g._p[i]._c = p.cls); });
    }
    const o = items.map(i => i.id).join();
    if (o !== order) { order = o; items.forEach(i => root.appendChild(nodes.get(i.id))); }
    svg.style.setProperty('--load', k.toFixed(2));
  };
}

export function still(ex, k) { const svg = el('svg'); scene(svg, ex, false)(k); return svg; }

// Kurz alle Animationen anhalten: Solange laufend gezeichnet wird, schiebt der Browser das Laden von Updates auf.
const live = new Set(); let calm = false;
export function hush(on) { calm = on; live.forEach(spin => spin()); }

export function play(host, ex) {                            // host: Element, das die Animation aufnimmt
  const svg = el('svg'), draw = scene(svg, ex), T = ex.times, total = T.bottom + T.up + T.top + T.down;
  host.classList.add('stage');
  host.setAttribute('role', 'button'); host.tabIndex = 0;
  const tag = document.createElement('div'); tag.className = 'phase'; tag.innerHTML = '<b>Start</b><i><u></u></i><b>Ende</b>';
  const pause = document.createElement('div'); pause.className = 'paused'; pause.textContent = 'Pausiert · antippen zum Weiterlaufen';
  host.replaceChildren(svg, tag, pause);
  let t = 0, last = 0, running = !matchMedia('(prefers-reduced-motion: reduce)').matches, raf = 0, nap = 0, visible = true;
  const kAt = s => { s %= total; if (s < T.bottom) return 0; s -= T.bottom; if (s < T.up) return ease(s / T.up); s -= T.up; if (s < T.top) return 1; return 1 - ease((s - T.top) / T.down); };
  const show = k => { draw(k); tag.style.setProperty('--k', k); tag.dataset.at = k < 0.03 ? 'start' : k > 0.97 ? 'ende' : ''; };
  // Haltezeit am Start- und Endpunkt: dort wirklich ruhen, das spart Akku.
  const hold = () => { const s = t % total, up = T.bottom + T.up; return s < T.bottom ? T.bottom - s : s >= up && s < up + T.top ? up + T.top - s : 0; };
  const loop = now => { if (!svg.isConnected && last) return; t += last ? Math.min(0.1, (now - last) / 1000) : 0; last = now; show(kAt(t));
    const h = hold(); if (h > 0.05) { t += h; last = 0; nap = setTimeout(() => { raf = requestAnimationFrame(loop); }, h * 1000); } else raf = requestAnimationFrame(loop); };
  const spin = () => { cancelAnimationFrame(raf); clearTimeout(nap); last = 0; if (running && visible && !calm) raf = requestAnimationFrame(loop); };
  const set = on => { running = on; spin(); host.classList.toggle('is-paused', !on); host.setAttribute('aria-label', `${ex.name}: Animation ${on ? 'anhalten' : 'abspielen'}`); };
  const io = new IntersectionObserver(e => { visible = e.at(-1).isIntersecting; spin(); }); io.observe(host);   // außerhalb des Bildes ruht sie
  host.onclick = () => set(!running);
  host.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); set(!running); } };
  live.add(spin); show(0); set(running);
  return { stop: () => { running = false; live.delete(spin); io.disconnect(); cancelAnimationFrame(raf); clearTimeout(nap); }, seek: k => { set(false); show(k); } };
}

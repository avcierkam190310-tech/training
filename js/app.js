import { DAYS, restFor, alternatives, stepFor, unitFor, isBodyweight } from './plan.js';
import * as L from './logic.js';
import * as db from './db.js';
import { EXERCISES } from './anim/exercises.js';
import { play, still, hush } from './anim/player.js';

const APP_VERSION = '1.1.2';
const $ = s => document.querySelector(s), view = $('#view'), dock = $('#dock'), sheet = $('#sheet');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const nf = n => n.toLocaleString('de-DE', { maximumFractionDigits: 2 });
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const exName = id => EXERCISES[id]?.name || id;
const dateLong = t => new Date(t).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
const dateShort = t => new Date(t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });
const setText = (sets, unit = true) => { const k = [...new Set(sets.map(s => s.kg))]; return k.length === 1 ? `${nf(k[0])} kg × ${sets.map(s => s.reps).join(' / ')}` : sets.map(s => `${nf(s.kg)} kg × ${s.reps}`).join(', '); };
function daysAgo(t) {
  const d0 = x => { const d = new Date(x); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
  const n = Math.round((d0(Date.now()) - d0(t)) / 864e5);
  return n;
}
const ago = t => { const n = daysAgo(t); return n <= 0 ? 'heute' : n === 1 ? 'gestern' : `vor ${n} Tagen`; };
const agoShort = t => { const n = daysAgo(t); return n <= 0 ? 'heute' : n === 1 ? 'gestern' : `${n} Tage`; };
const thumbs = {}; const thumb = id => { const d = document.createElement('span'); d.className = 'thumb'; d.append((thumbs[id] ??= still(EXERCISES[id], 0.6)).cloneNode(true)); return d; };
const fillThumbs = box => box.querySelectorAll('[data-thumb]').forEach(e => e.replaceWith(thumb(e.dataset.thumb)));

let sessions = [], active = null, cfg = { intro: false, sound: true, lastBackup: 0 }, tab = 'home', pick = null, player = null, histEx = null, update = null;
const saveCfg = () => guard(db.setKV('cfg', cfg));
const saveActive = () => guard(db.setKV('active', active));
const guard = p => p.catch(e => { console.error(e); toast('Speichern hat nicht geklappt'); });

let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2400); }

// ---------- Blatt von unten ----------
let sheetPlayer = null;
function openSheet(html) { closeSheet(); sheet.innerHTML = html; sheet.showModal(); sheet.scrollTop = 0; }
function closeSheet() { sheetPlayer?.stop(); sheetPlayer = null; if (sheet.open) sheet.close(); }
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
sheet.addEventListener('close', () => { sheetPlayer?.stop(); sheetPlayer = null; });
function ask(title, text, yes, act, cls = 'cta') { openSheet(`<h3>${title}</h3><p class="mut">${text}</p><button class="${cls}" data-act="${act}">${yes}</button><button data-act="close">Abbrechen</button>`); }

// ---------- Ton, Bildschirm ----------
let audio; function unlockAudio() { if (!cfg.sound) return; try { if (navigator.audioSession) navigator.audioSession.type = 'transient'; audio ??= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state !== 'running') audio.resume(); } catch {} }
function beep() {
  if (!cfg.sound || !audio) return;
  [0, 0.22, 0.44].forEach((d, i) => { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + d; o.frequency.value = i === 2 ? 1175 : 880; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + (i === 2 ? 0.4 : 0.16)); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.45); });
}
let lock = null, locking = false;
async function keepAwake() {                               // Bildschirm bleibt an, solange ein Training offen ist
  if (!active) { lock?.release(); lock = null; return; }
  if (lock || locking || document.visibilityState !== 'visible' || !navigator.wakeLock) return;
  locking = true;
  try { const l = await navigator.wakeLock.request('screen'); lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); } catch {} finally { locking = false; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { keepAwake(); tick(); if (!active && tab === 'home') render(); } });
document.addEventListener('pointerup', () => { keepAwake(); });

// ---------- Ansichten ----------
function render() {
  player?.stop(); player = null;
  if (tab === 'train' && !active) tab = 'home';
  view.className = tab; document.body.dataset.d = active?.day || L.suggestDay(sessions);
  if (tab === 'train' && active) renderExercise(); else ({ home: renderHome, history: renderHistory, more: renderMore })[tab]();
  renderDock(); view.scrollTop = 0; keepAwake();
}
const ICON = { home: '<path d="M4 9v6M7 6.5v11M17 6.5v11M20 9v6M7 12h10"/>', history: '<path d="M4 5v14h16M8 14l3.5-4 3 2.5L20 7"/>', more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.6"/>' };
const tabs = () => `<nav class="tabs">${[['home', 'Training'], ['history', 'Verlauf'], ['more', 'Mehr']].map(([k, n]) => `<button data-act="tab" data-v="${k}" ${tab === k ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${n}</button>`).join('')}</nav>`;

function backupDue() { const since = sessions.filter(s => s.end > (cfg.lastBackup || 0)); return since.length >= 6 ? since.length : 0; }
function renderHome() {
  const next = L.suggestDay(sessions), last = L.lastTrained(sessions); pick ??= active?.day || next;
  const due = backupDue(), day = DAYS[pick], setsOf = i => (cfg.intro ? Math.min(2, i.sets) : i.sets);
  const when = d => (last[d] ? `zuletzt ${ago(last[d])}` : 'noch nie trainiert'), lead = active?.day === pick ? 'Läuft gerade' : !active && pick === next ? 'Als Nächstes dran' : day.optional ? 'Optional' : '';
  player?.stop(); document.body.dataset.d = pick;
  view.innerHTML = `<div class="hero"><div class="big" aria-hidden="true">${pick}</div><div class="top"><p>${lead ? `${lead}, ${when(pick)}` : when(pick)[0].toUpperCase() + when(pick).slice(1)}</p><h1>Tag ${pick}</h1></div><div class="fig" aria-hidden="true"></div>
    <div class="cap"><b>${day.focus}</b><p class="num">${day.items.length} Übungen, ${day.items.reduce((n, i) => n + setsOf(i), 0)} Sätze</p></div></div>
    <div class="body">
    ${update ? `<div class="note"><span>Eine neue Version ist da.</span><button data-act="update">Laden</button></div>` : ''}
    ${due ? `<div class="note"><span>${due} Trainings sind noch nicht gesichert.</span><button data-act="export">Sichern</button></div>` : ''}
    <div class="days">${Object.keys(DAYS).map(d => `<button class="day ${d === (active?.day || next) ? 'next' : ''}" data-d="${d}" data-act="pick" data-v="${d}" aria-pressed="${pick === d}" aria-label="Tag ${d}, ${when(d)}"><b>${d}</b>${active?.day === d ? 'läuft' : last[d] ? agoShort(last[d]) : 'noch nie'}</button>`).join('')}</div>
    <label class="switch"><span>Einstiegswochen<small>Nur 2 Sätze pro Übung</small></span><input type="checkbox" role="switch" data-cfg="intro" ${cfg.intro ? 'checked' : ''}></label>
    <div class="list">${day.items.map(i => `<button class="item" data-act="info" data-v="${i.id}"><i data-thumb="${i.id}"></i><span class="nm">${exName(i.id)}<small class="num">${setsOf(i)} × ${i.min}–${i.max}</small></span></button>`).join('')}</div></div>`;
  fillThumbs(view);
  const fig = view.querySelector('.fig'); player = play(fig, EXERCISES[day.hero]); fig.removeAttribute('role'); fig.removeAttribute('aria-label'); fig.tabIndex = -1;
}

function renderDock() {
  if (tab === 'train' && active) {
    const e = active.entries[active.pos], isLast = active.entries.every((x, i) => i === active.pos || L.entryDone(x)), done = L.entryDone(e);
    dock.innerHTML = `<div id="timer"></div><div class="nav"><button class="prev" data-act="prev" aria-label="Vorherige Übung" ${active.pos ? '' : 'disabled style="opacity:.35"'}>‹</button>${done && isLast ? '<button class="cta" data-act="finish">Training beenden</button>' : `<button class="${done ? 'cta' : ''}" style="flex:1" data-act="next">Nächste Übung</button>`}</div>`;
    drawTimer(); return;
  }
  dock.innerHTML = (tab === 'home' ? (active ? `<button class="cta" data-act="resume">Training ${active.day} fortsetzen</button>` : `<button class="cta" data-act="start">Training ${pick} starten</button>`) : '') + tabs();
}

function renderExercise() {
  const e = active.entries[active.pos], ex = EXERCISES[e.id];
  view.innerHTML = `<div class="hero"><div class="head"><button data-act="home" aria-label="Zur Startseite">‹ Start</button><span class="mid num">Tag ${active.day} · ${active.pos + 1} von ${active.entries.length}</span><button data-act="overview">Übersicht</button></div>
    <div class="prog" aria-hidden="true">${active.entries.map((x, i) => `<i class="${i === active.pos ? 'on' : L.entryDone(x) ? 'd' : ''}"></i>`).join('')}</div><div class="a"></div></div>
    <div class="body"><h1>${ex.name}</h1><p class="t">${ex.target}</p><div id="sets"></div>
    <ul class="tips">${ex.tips.map(t => `<li>${t}</li>`).join('')}</ul></div>`;
  player = play(view.querySelector('.a'), ex); renderSets();
}
function renderSets() {
  const e = active.entries[active.pos], box = $('#sets'), last = e.last;
  const open = e.sets.filter(s => !s.done), won = !open.length && L.readyForMore(e);
  const hint = e.raiseTo != null && open.some(s => (s.kg ?? 0) < e.raiseTo);
  box.innerHTML = `<div class="goal"><b class="num">${e.planned} × ${e.min}–${e.max}</b><span class="num">${last ? `${last.same ? 'Letztes Mal' : `Zuletzt mit ${last.min}–${last.max} Wdh`}: ${setText(last.sets)}` : 'Zum ersten Mal: leicht anfangen'}</span></div>
    ${e.skipped ? '<div class="note"><span>Übersprungen</span><button data-act="unskip">Doch machen</button></div>' : `
    ${won ? `<div class="note ok"><span>Überall ${e.max} Wiederholungen geschafft. Nimm nächstes Mal mehr Gewicht.</span></div>` : hint ? `<div class="note ok"><span>Letztes Mal alles geschafft. Zeit für mehr Gewicht.</span><button data-act="raise">${nf(e.raiseTo)} kg</button></div>` : ''}
    <div class="cols"><span></span><span>${unitFor(e.id)}</span><span>Wdh</span><span></span></div>
    ${e.sets.map((s, i) => `<div class="set ${s.done ? 'done' : ''}"><i class="num">${i + 1}</i>${stepper(i, 'kg', s.kg)}${stepper(i, 'reps', s.reps)}<button class="check" data-act="check" data-i="${i}" aria-pressed="${s.done}" aria-label="Satz ${i + 1} erledigt">✓</button></div>`).join('')}
    <div class="row" style="margin-top:4px"><button data-act="swap">Tauschen</button><button data-act="skip">Überspringen</button></div>`}`;
}
const stepper = (i, f, v) => `<div class="step"><button data-act="dec" data-i="${i}" data-f="${f}" aria-label="${f === 'kg' ? 'Gewicht' : 'Wiederholungen'} verringern">−</button><input data-i="${i}" data-f="${f}" inputmode="${f === 'kg' ? 'decimal' : 'numeric'}" autocomplete="off" aria-label="Satz ${i + 1}, ${f === 'kg' ? 'Gewicht' : 'Wiederholungen'}" value="${shown(v)}" placeholder="–"><button data-act="inc" data-i="${i}" data-f="${f}" aria-label="${f === 'kg' ? 'Gewicht' : 'Wiederholungen'} erhöhen">+</button></div>`;

const shown = v => (v == null ? '' : nf(v).replace(/\./g, ''));
function syncInputs(all) { const sets = active?.entries[active.pos].sets; for (const n of view.querySelectorAll('.step input')) if (all || n !== document.activeElement) n.value = shown(sets[+n.dataset.i][n.dataset.f]); }
function setValue(i, f, v) {                               // gilt auch für die folgenden offenen Sätze, wenn sie gleich waren
  const sets = active.entries[active.pos].sets, old = sets[i][f];
  sets[i][f] = v;
  if (f === 'kg' && !sets[i].done) for (let n = i + 1; n < sets.length; n++) if (!sets[n].done && sets[n].kg === old) sets[n].kg = v;
  saveActive();
}
function parse(f, raw) { const n = parseFloat(raw.replace(',', '.')); if (!isFinite(n) || n < 0) return null; return f === 'kg' ? Math.min(999, Math.round(n * 100) / 100) : Math.min(200, Math.round(n)); }

// ---------- Pausentimer (läuft über Zeitstempel, also auch bei gesperrtem Bildschirm richtig) ----------
function startRest() { const s = restFor(active.entries[active.pos].id); active.rest = { end: Date.now() + s * 1000, total: s, rang: false }; }
function drawTimer() {
  const box = $('#timer'); if (!box) return; const r = active?.rest;
  if (!r) { box.innerHTML = ''; box.dataset.s = ''; return; }
  const left = Math.ceil((r.end - Date.now()) / 1000), over = left <= 0, state = over ? 'over' : 'run';
  if (box.dataset.s !== state) { box.dataset.s = state; box.innerHTML = over ? `<div class="timer over"><b>Pause vorbei</b><button data-act="restoff">Ausblenden</button></div>` : `<div class="timer"><b><small>Pause</small><span></span></b><button data-act="rest" data-v="-15">−15</button><button data-act="rest" data-v="15">+15</button><button data-act="restoff">Weiter</button><u></u></div>`; }
  if (!over) { box.querySelector('b span').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; box.firstChild.style.setProperty('--p', Math.min(1, (r.end - Date.now()) / 1000 / r.total)); }
}
function tick() {
  const r = active?.rest; if (!r) return;
  const late = Date.now() - r.end;
  if (late >= 0 && !r.rang) { r.rang = true; if (late < 3000 && document.visibilityState === 'visible') beep(); saveActive(); }
  if (late > 120e3) { active.rest = null; saveActive(); }
  drawTimer();
}
setInterval(tick, 250);

// ---------- Verlauf ----------
function renderHistory() {
  const counts = {}; for (const s of sessions) for (const e of s.entries) counts[e.id] = (counts[e.id] || 0) + 1;
  const ids = Object.keys(counts).sort((a, b) => exName(a).localeCompare(exName(b), 'de'));
  if (!ids.length) { view.innerHTML = '<div class="hero"><h1>Verlauf</h1></div><div class="body"><div class="empty">Nach deinem ersten Training siehst du hier die Gewichtskurve jeder Übung.</div></div>'; return; }
  if (!counts[histEx]) histEx = ids.reduce((a, b) => (counts[b] > counts[a] ? b : a));
  const curve = L.history(sessions, histEx), newest = sessions.slice().sort((a, b) => b.start - a.start);
  document.body.dataset.d = curve.at(-1).day;
  view.innerHTML = `<div class="hero"><h1>Verlauf</h1><div class="pickex"><select data-hist aria-label="Übung wählen">${ids.map(i => `<option value="${esc(i)}" ${i === histEx ? 'selected' : ''}>${esc(exName(i))}</option>`).join('')}</select></div>
    <div class="chart"><div class="read num"></div><div class="plot"></div></div></div><div class="body"><p class="mut small">Höchstes Gewicht pro Training${isBodyweight(histEx) ? ', nur das Zusatzgewicht' : ''}. Tippe auf einen Punkt für Details.</p>
    <h2>Alle Trainings</h2>${newest.map(s => `<details data-d="${s.day}"><summary><b>${s.day}</b><span>${dateLong(s.start)}</span></summary><div class="log">${s.entries.map(e => `<div>${esc(exName(e.id))}<span class="num">${setText(L.doneSets(e))}</span></div>`).join('')}<button class="danger" data-act="askdel" data-v="${esc(s.id)}">Training löschen</button></div></details>`).join('')}</div>`;
  drawChart(curve);
}
function drawChart(h) {
  const plot = view.querySelector('.plot'), read = view.querySelector('.read'), W = plot.clientWidth || 340, H = 200, l = 40, r = 14, t = 12, b = 28;
  let lo = Math.min(...h.map(p => p.kg)), hi = Math.max(...h.map(p => p.kg));
  const raw = Math.max((hi - lo) / 3, 1), mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(x => x * mag).find(x => x >= raw);
  lo = Math.max(0, Math.floor(lo / step) * step); hi = Math.ceil(hi / step) * step; if (hi === lo) { hi += step; if (lo >= step) lo -= step; }
  const t0 = h[0].date, t1 = h[h.length - 1].date, X = d => (t1 === t0 ? (l + W - r) / 2 : l + 6 + ((d - t0) / (t1 - t0)) * (W - l - r - 12)), Y = k => t + (1 - (k - lo) / (hi - lo)) * (H - t - b);
  const ticks = []; for (let k = lo; k <= hi + 1e-9; k += step) ticks.push(k);
  const pts = h.map(p => [X(p.date), Y(p.kg)]);
  plot.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gewichtskurve ${esc(exName(histEx))}: von ${nf(h[0].kg)} auf ${nf(h[h.length - 1].kg)} kg in ${h.length} Trainings">
    ${ticks.map(k => `<line class="grid" x1="${l}" x2="${W - r}" y1="${Y(k)}" y2="${Y(k)}"/><text x="${l - 8}" y="${Y(k) + 4.5}" text-anchor="end">${nf(k)}</text>`).join('')}
    ${t1 === t0 ? `<text x="${pts[0][0]}" y="${H - 6}" text-anchor="middle">${dateShort(t0)}</text>` : `<text x="${l}" y="${H - 6}">${dateShort(t0)}</text><text x="${W - r}" y="${H - 6}" text-anchor="end">${dateShort(t1)}</text>`}
    <line class="cur" y1="${t}" y2="${H - b}"/><path class="ln" d="M${pts.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')}"/>${pts.length <= 40 ? pts.map(p => `<circle class="pt" r="5" cx="${p[0]}" cy="${p[1]}"/>`).join('') : ''}<circle class="pt on" r="6"/></svg>`;
  const show = i => { const p = h[i], on = plot.querySelector('.on'), c = plot.querySelector('.cur'); on.setAttribute('cx', pts[i][0]); on.setAttribute('cy', pts[i][1]); c.setAttribute('x1', pts[i][0]); c.setAttribute('x2', pts[i][0]);
    read.innerHTML = `<b>${nf(p.kg)} kg</b><span>${dateLong(p.date)}<br>${setText(p.sets)}</span>`; };
  show(h.length - 1);
  const near = e => { const x = ((e.clientX - plot.getBoundingClientRect().left) / plot.clientWidth) * W; show(pts.reduce((a, p, i) => (Math.abs(p[0] - x) < Math.abs(pts[a][0] - x) ? i : a), 0)); };
  plot.onpointerdown = near; plot.onpointermove = near;
}

// ---------- Mehr ----------
function renderMore() {
  view.innerHTML = `<div class="hero"><h1>Mehr</h1></div><div class="body"><h2>Sicherung</h2>
    <p class="mut">Deine Daten liegen nur auf diesem Gerät. Wenn du die App vom Home-Bildschirm löschst, sind sie weg. Sichere sie ab und zu, zum Beispiel in „Dateien“.</p>
    <div class="row"><button data-act="export">Sichern</button><button data-act="import">Wiederherstellen</button></div>
    <p class="mut small" style="margin-top:10px">${count(sessions.length, 'Training', 'Trainings')} gespeichert. ${cfg.lastBackup ? `Letzte Sicherung ${ago(cfg.lastBackup)}.` : 'Noch keine Sicherung.'}</p>
    <h2>Pausentimer</h2><label class="switch" style="margin:-8px 0 14px"><span>Ton am Ende der Pause<small>Nur wenn die App offen ist</small></span><input type="checkbox" role="switch" data-cfg="sound" ${cfg.sound ? 'checked' : ''}></label>
    <button style="width:100%" data-act="testbeep">Ton testen</button>
    <p class="mut small" style="margin-top:28px">Version ${APP_VERSION}</p><input type="file" id="file" accept=".json,application/json" hidden></div>`;
}
async function exportData() {
  const stamp = new Date(), name = `training-${stamp.getFullYear()}-${String(stamp.getMonth() + 1).padStart(2, '0')}-${String(stamp.getDate()).padStart(2, '0')}.json`;
  const file = new File([JSON.stringify({ app: 'trainings-app', version: 1, exported: stamp.toISOString(), settings: { intro: cfg.intro, sound: cfg.sound }, sessions }, null, 1)], name, { type: 'application/json' });
  if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') toast('Teilen hat nicht geklappt'); return; }
  } else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  cfg.lastBackup = Date.now(); saveCfg(); toast('Sicherung erstellt'); if (tab !== 'train') render();
}
let incoming = null;
async function importFile(file) {
  try { const data = JSON.parse(await file.text()); incoming = { list: L.checkBackup(data), settings: data.settings };
    ask('Sicherung wiederherstellen?', `In der Datei: ${count(incoming.list.length, 'Training', 'Trainings')}. Auf diesem Gerät: ${count(sessions.length, 'Training', 'Trainings')}. Die Daten auf dem Gerät werden ersetzt.`, 'Ersetzen', 'doimport');
  } catch (e) { toast(e instanceof SyntaxError ? 'Das ist keine gültige Sicherung.' : e.message); }
}

// ---------- Aktionen ----------
function go(pos) { active.pos = pos; saveActive(); tab = 'train'; render(); }
function nextPos() { const n = active.entries.length; for (let k = 1; k < n; k++) { const i = (active.pos + k) % n; if (!L.entryDone(active.entries[i])) return i; } return Math.min(active.pos + 1, n - 1); }
const act = {
  tab: v => { tab = v; render(); },
  pick: v => { pick = v; const y = view.scrollTop; renderHome(); renderDock(); view.scrollTop = y; },
  start() { unlockAudio(); active = L.newSession(pick, sessions, cfg.intro); saveActive(); tab = 'train'; render(); },
  resume() { unlockAudio(); tab = 'train'; render(); },
  home() { tab = 'home'; pick = active.day; render(); },
  prev() { if (active.pos) go(active.pos - 1); },
  next() { const e = active.entries[active.pos]; if (!L.entryDone(e) || active.entries.every(L.entryDone)) return active.pos + 1 < active.entries.length ? go(active.pos + 1) : act.overview(); go(nextPos()); },
  goto: v => { closeSheet(); go(+v); },
  check(_, b) {
    const i = +b.dataset.i, e = active.entries[active.pos], s = e.sets[i];
    if (!s.done && (s.kg == null || !s.reps)) { const f = s.kg == null ? 'kg' : 'reps'; toast(f === 'kg' ? 'Trag zuerst das Gewicht ein' : 'Trag zuerst die Wiederholungen ein'); view.querySelector(`input[data-i="${i}"][data-f="${f}"]`).focus(); return; }
    unlockAudio(); s.done = !s.done;
    if (s.done && !active.entries.every(L.entryDone)) startRest(); else if (s.done) active.rest = null;
    saveActive(); renderSets(); renderDock();
    view.querySelector('.set:not(.done)')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });   // nächster Satz bleibt über dem Timer sichtbar
  },
  inc: (_, b) => bump(b, 1), dec: (_, b) => bump(b, -1),
  raise() { const e = active.entries[active.pos]; for (const s of e.sets) if (!s.done) { s.kg = e.raiseTo; s.reps = e.min; } saveActive(); renderSets(); },
  skip() { active.entries[active.pos].skipped = true; saveActive(); if (active.entries.every(L.entryDone)) { renderSets(); renderDock(); } else go(nextPos()); },
  unskip() { active.entries[active.pos].skipped = false; saveActive(); renderSets(); renderDock(); },
  swap() {
    const e = active.entries[active.pos], used = new Set(active.entries.filter(x => x !== e).map(x => x.id)), ids = [...new Set([e.from, ...alternatives(e.id), ...(e.from ? alternatives(e.from) : [])])].filter(i => i && i !== e.id && !used.has(i));
    openSheet(`<h3>Übung tauschen</h3><p class="mut">${ids.length ? 'Gleiche Muskelgruppe, gleiches Ziel. Schon abgehakte Sätze bleiben gespeichert.' : 'Alle passenden Alternativen kommen heute schon vor. Du kannst die Übung überspringen oder später machen.'}</p><div class="stack"></div><button data-act="close">Abbrechen</button>`);
    for (const id of ids) { const b = document.createElement('button'); b.className = 'alt'; b.dataset.act = 'doswap'; b.dataset.v = id; b.innerHTML = `<span>${exName(id)}<small>${EXERCISES[id].target}</small></span>`; b.prepend(thumb(id)); sheet.querySelector('.stack').append(b); }
  },
  doswap: v => { closeSheet(); go(L.swap(active, active.pos, v, sessions)); },
  overview() {
    openSheet(`<h3>Training ${active.day}</h3><div class="list">${active.entries.map((e, i) => { const d = L.doneSets(e).length; return `<button class="item ${L.entryDone(e) ? 'done' : ''}" data-act="goto" data-v="${i}"><span class="nm">${exName(e.id)}</span><span class="r num ${!e.skipped && L.entryDone(e) ? 'tick' : ''}">${e.skipped ? 'Übersprungen' : L.entryDone(e) ? '✓' : `${d}/${e.sets.length}`}</span></button>`; }).join('')}</div>
      <button class="cta" data-act="finish">Training beenden</button><button class="danger" data-act="askdiscard">Training verwerfen</button><button data-act="close">Zurück</button>`);
  },
  askdiscard: () => ask('Training verwerfen?', 'Alle Eintragungen von heute gehen verloren.', 'Verwerfen', 'discard', 'danger'),
  discard() { closeSheet(); active = null; saveActive(); tab = 'home'; pick = null; render(); },
  finish() {
    const open = active.entries.reduce((n, e) => n + (e.skipped ? 0 : e.sets.filter(s => !s.done).length), 0), any = active.entries.some(e => L.doneSets(e).length);
    if (!any) return ask('Noch kein Satz abgehakt', 'Du kannst weitermachen oder das Training verwerfen.', 'Training verwerfen', 'discard', 'danger');
    if (open) return ask('Schon fertig?', `${open} ${open === 1 ? 'Satz ist' : 'Sätze sind'} noch offen und ${open === 1 ? 'wird' : 'werden'} nicht gespeichert.`, 'Training beenden', 'dofinish');
    act.dofinish();
  },
  async dofinish() {
    const s = L.finish(active); try { await db.saveFinished(s); } catch (e) { console.error(e); return toast('Speichern hat nicht geklappt. Versuch es noch einmal.'); }
    sessions.push(s); active = null; tab = 'home'; pick = null; render();
    const up = s.entries.filter(L.readyForMore), n = s.entries.reduce((a, e) => a + e.sets.length, 0);
    openSheet(`<h3>Training ${s.day} gespeichert</h3><p class="mut num">${count(Math.max(1, Math.round((s.end - s.start) / 6e4)), 'Minute', 'Minuten')}, ${count(n, 'Satz', 'Sätze')}</p>${up.length ? `<p>Nächstes Mal mehr Gewicht:</p><div class="list">${up.map(e => `<div class="item"><span class="nm">${exName(e.id)}</span><span class="r num">${nf(Math.max(...e.sets.map(x => x.kg)) + stepFor(e.id))} kg</span></div>`).join('')}</div>` : ''}<button class="cta" data-act="close">Fertig</button>`);
  },
  rest(v) { const r = active.rest; if (!r) return; r.end = Math.max(Date.now(), r.end + v * 1000); r.total = Math.max(r.total, (r.end - Date.now()) / 1000); saveActive(); drawTimer(); },
  restoff() { active.rest = null; saveActive(); drawTimer(); },
  info(v) { const ex = EXERCISES[v]; openSheet(`<div class="info"><h3>${ex.name}</h3><p class="t">${ex.target}</p><div class="a"></div><ul class="tips">${ex.tips.map(t => `<li>${t}</li>`).join('')}</ul></div><button data-act="close">Schließen</button>`); sheetPlayer = play(sheet.querySelector('.a'), ex); },
  close: closeSheet, export: exportData, import: () => $('#file').click(),
  async doimport() { try { await db.replaceAll(incoming.list); sessions = incoming.list; if (incoming.settings) { cfg.intro = !!incoming.settings.intro; cfg.sound = incoming.settings.sound !== false; } cfg.lastBackup = Date.now(); saveCfg(); closeSheet(); pick = null; render(); toast('Sicherung wiederhergestellt'); } catch (e) { console.error(e); toast('Wiederherstellen hat nicht geklappt'); } },
  askdel: v => { const s = sessions.find(x => x.id === v); ask('Training löschen?', `Training ${s.day} vom ${dateLong(s.start)} wird endgültig gelöscht.`, 'Löschen', 'dodel', 'danger'); sheet.dataset.id = v; },
  async dodel() { const id = sheet.dataset.id; await guard(db.deleteSession(id)); sessions = sessions.filter(s => s.id !== id); closeSheet(); render(); },
  testbeep() { if (!cfg.sound) return toast('Der Ton ist ausgeschaltet'); unlockAudio(); setTimeout(beep, 60); },
  update() { update?.postMessage('jetzt'); },
};
function bump(b, dir) {
  const i = +b.dataset.i, f = b.dataset.f, e = active.entries[active.pos], v = e.sets[i][f], st = f === 'kg' ? stepFor(e.id) : 1;
  setValue(i, f, v == null ? (dir > 0 ? st : 0) : Math.max(f === 'kg' ? 0 : 1, Math.round((v + dir * st) * 100) / 100)); renderSets();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) act[b.dataset.act](b.dataset.v, b); });
document.addEventListener('focusin', e => { if (e.target.matches('.step input')) setTimeout(() => e.target.select(), 0); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.step input')) e.target.blur(); });
document.addEventListener('input', e => {                  // sofort übernehmen: iOS löst beim Tipp auf einen Knopf kein Verlassen des Felds aus
  const t = e.target; if (!t.matches('.step input')) return;
  const v = parse(t.dataset.f, t.value), s = active.entries[active.pos].sets[+t.dataset.i];
  if (v == null && s.done) return;
  setValue(+t.dataset.i, t.dataset.f, v); syncInputs();
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.matches('.step input')) syncInputs(true);
  else if (t.dataset.cfg) { cfg[t.dataset.cfg] = t.checked; saveCfg(); if (tab === 'home') act.pick(pick); }
  else if (t.matches('[data-hist]')) { histEx = t.value; const y = view.scrollTop; renderHistory(); view.scrollTop = y; }
  else if (t.id === 'file' && t.files[0]) { importFile(t.files[0]); t.value = ''; }
});

// ---------- Start ----------
const hasSW = 'serviceWorker' in navigator && (location.hostname !== 'localhost' || location.search.includes('sw')), had = hasSW && !!navigator.serviceWorker.controller;
if (had && navigator.onLine) { hush(true); setTimeout(() => hush(false), 3000); }      // Animation wartet kurz auf die Suche nach Updates
try {
  [sessions, active] = await Promise.all([db.allSessions(), db.getKV('active')]); active ??= null;
  cfg = { ...cfg, ...(await db.getKV('cfg')) }; if (active) tab = 'train'; render();
  navigator.storage?.persist?.();
} catch (e) { console.error(e); view.innerHTML = '<div class="hero"><h1>Training</h1></div><div class="body"><div class="empty">Der Speicher ist gerade nicht erreichbar. Schließ die App ganz und öffne sie neu. Im privaten Modus funktioniert sie nicht.</div></div>'; }

if (hasSW) {
  let once = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !once) { once = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').then(reg => {
    const ready = w => { if (w && navigator.serviceWorker.controller) { update = w; if (tab === 'home') act.pick(pick); } };
    ready(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed') ready(w); }); });
    const look = async () => { if (!navigator.onLine) return; hush(true); await Promise.race([reg.update().catch(() => {}), new Promise(r => setTimeout(r, 2000))]); hush(false); };
    if (had) look();                                       // selbst nachfragen, der Browser prüft sonst manchmal erst viel später
    window.addEventListener('online', () => { if (tab !== 'train') look(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && tab !== 'train') look(); });
  }).catch(e => { hush(false); console.error(e); });
}

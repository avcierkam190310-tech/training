// Reine Trainingslogik ohne Oberfläche (dadurch einzeln testbar).
import { DAYS, ROTATION, stepFor, isBodyweight } from './plan.js';

const byNewest = sessions => sessions.slice().sort((a, b) => b.start - a.start);
export const doneSets = e => e.sets.filter(s => s.done);

export function lastTrained(sessions) {                    // { A: Zeitstempel, … }
  const out = {};
  for (const s of byNewest(sessions)) out[s.day] ??= s.start;
  return out;
}
export function suggestDay(sessions) {                     // A→B→C→A; Tag D ändert die Reihenfolge nicht
  const last = byNewest(sessions).find(s => ROTATION.includes(s.day));
  return last ? ROTATION[(ROTATION.indexOf(last.day) + 1) % ROTATION.length] : ROTATION[0];
}

// Letztes Mal für diese Übung: bevorzugt mit demselben Wiederholungsziel, sonst das jüngste überhaupt
export function lastEntry(sessions, id, target) {
  let any = null;
  for (const s of byNewest(sessions)) for (const e of s.entries) {
    if (e.id !== id || !doneSets(e).length) continue;
    const hit = { date: s.start, day: s.day, entry: e, same: !target || (e.min === target.min && e.max === target.max) };
    if (hit.same) return hit;
    any ??= hit;
  }
  return any;
}

// Alle vorgesehenen Sätze gemacht und überall die obere Wiederholungszahl erreicht?
export const readyForMore = e => { const d = doneSets(e); return d.length > 0 && d.length >= e.planned && d.every(s => s.reps >= e.max); };

export function makeEntry(slot, sessions, intro) {
  const planned = intro ? Math.min(2, slot.sets) : slot.sets;
  const last = lastEntry(sessions, slot.id, slot), old = last ? doneSets(last.entry) : [];
  const raise = !!last && last.same && readyForMore(last.entry);
  const sets = Array.from({ length: planned }, (_, i) => {
    const o = old[i] || old[old.length - 1];
    if (!o) return { kg: isBodyweight(slot.id) ? 0 : null, reps: slot.min, done: false };
    return { kg: o.kg, reps: last.same ? o.reps : slot.min, done: false };
  });
  return { id: slot.id, min: slot.min, max: slot.max, planned, sets, skipped: false,
    last: last && { date: last.date, same: last.same, min: last.entry.min, max: last.entry.max, sets: old.map(({ kg, reps }) => ({ kg, reps })) },
    raiseTo: raise ? Math.max(...old.map(s => s.kg)) + stepFor(slot.id) : null };
}
export const newSession = (day, sessions, intro, now = Date.now()) =>
  ({ id: String(now), day, start: now, intro, pos: 0, entries: DAYS[day].items.map(s => makeEntry(s, sessions, intro)) });

export function swap(session, index, id, sessions) {       // schon gemachte Sätze der alten Übung bleiben erhalten
  const e = session.entries[index], done = doneSets(e), rest = e.planned - done.length;
  const neu = makeEntry({ id, sets: rest > 0 ? rest : e.planned, min: e.min, max: e.max }, sessions, false);
  neu.from = e.from || e.id;
  if (!done.length) { session.entries[index] = neu; return index; }
  e.sets = done; session.entries.splice(index + 1, 0, neu); return index + 1;
}
export const entryDone = e => e.skipped || e.sets.every(s => s.done);

export function finish(session, now = Date.now()) {        // nur abgehakte Sätze speichern; null = nichts gemacht
  const entries = session.entries.filter(e => !e.skipped || doneSets(e).length).filter(e => doneSets(e).length)
    .map(e => ({ id: e.id, min: e.min, max: e.max, planned: e.planned, sets: doneSets(e).map(({ kg, reps }) => ({ kg, reps, done: true })) }));
  return entries.length ? { id: session.id, day: session.day, start: session.start, end: now, intro: session.intro, entries } : null;
}

export function history(sessions, id) {                    // Verlauf einer Übung, älteste zuerst
  return byNewest(sessions).reverse().flatMap(s => s.entries.filter(e => e.id === id && doneSets(e).length)
    .map(e => { const d = doneSets(e); return { date: s.start, day: s.day, kg: Math.max(...d.map(x => x.kg)), sets: d }; }));
}

export function checkBackup(data) {                        // wirft bei unbrauchbarer Datei, liefert saubere Trainings
  if (!data || data.app !== 'trainings-app' || !Array.isArray(data.sessions)) throw new Error('Das ist keine Sicherung dieser App.');
  const num = n => typeof n === 'number' && isFinite(n);
  for (const s of data.sessions) if (!s || typeof s.id !== 'string' || !DAYS[s.day] || !num(s.start) || !Array.isArray(s.entries) || s.entries.some(e => !e || typeof e.id !== 'string' || !Array.isArray(e.sets) || e.sets.some(x => !x || !num(x.kg) || !num(x.reps)))) throw new Error('Die Sicherung ist beschädigt.');
  return data.sessions;
}

// IndexedDB: Speicher "sessions" (abgeschlossene Trainings) und "kv" (Einstellungen, laufendes Training)
let db;
const wrap = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const finished = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error); });
async function open() {
  if (db) return db;
  const r = indexedDB.open('trainings-app', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('sessions', { keyPath: 'id' }); r.result.createObjectStore('kv'); };
  db = await wrap(r);
  db.onclose = db.onversionchange = () => { db?.close(); db = null; };   // iOS trennt die Verbindung manchmal im Hintergrund
  return db;
}
async function write(stores, fn) {
  for (let tryNo = 0; ; tryNo++) {
    try { const tx = (await open()).transaction(stores, 'readwrite'); fn(...stores.map(s => tx.objectStore(s))); return await finished(tx); }
    catch (e) { db = null; if (tryNo) throw e; }
  }
}
export const allSessions = async () => wrap((await open()).transaction('sessions').objectStore('sessions').getAll());
export const getKV = async k => wrap((await open()).transaction('kv').objectStore('kv').get(k));
export const setKV = (k, v) => write(['kv'], s => s.put(v, k));
export const saveFinished = session => write(['sessions', 'kv'], (s, kv) => { s.put(session); kv.delete('active'); });
export const deleteSession = id => write(['sessions'], s => s.delete(id));
export const replaceAll = sessions => write(['sessions'], s => { s.clear(); sessions.forEach(x => s.put(x)); });

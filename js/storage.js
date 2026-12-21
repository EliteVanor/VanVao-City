// Everything stays on this device: settings in localStorage, images and sounds in IndexedDB.

const PREFIX = 'punch-face:';

export function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function saveJSON(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch (err) {
    console.warn('Could not save settings', err);
  }
}

const DB_NAME = 'punch-face';
const STORE = 'blobs';
let dbPromise = null;

function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      // V_62: forget a failed open so the next call can try again (it stayed broken all session).
      req.onerror = () => { dbPromise = null; reject(req.error); };
    });
  }
  return dbPromise;
}

function tx(mode, fn) {
  return db().then(
    (d) =>
      new Promise((resolve, reject) => {
        const t = d.transaction(STORE, mode);
        const req = fn(t.objectStore(STORE));
        t.oncomplete = () => resolve(req?.result);
        t.onerror = () => reject(t.error);
      }),
  );
}

export async function putBlob(blob) {
  const key = `b_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  await tx('readwrite', (s) => s.put(blob, key));
  return key;
}

/** V_73: keep a blob under a key of your own (it replaces the one there). */
export function putBlobAt(key, blob) {
  return tx('readwrite', (s) => s.put(blob, key));
}

export function getBlob(key) {
  if (!key) return Promise.resolve(null);
  return tx('readonly', (s) => s.get(key)).catch(() => null);
}

export function deleteBlob(key) {
  if (!key) return Promise.resolve();
  return tx('readwrite', (s) => s.delete(key)).catch(() => {});
}

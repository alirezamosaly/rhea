export const PROTOCOL_RETENTION_MS = 24 * 60 * 60 * 1000;
export const PROTOCOL_PAGE_SIZE = 500;
const DATABASE_NAME = 'rhea-ble-protocol-log';
const DATABASE_VERSION = 1;
const STORE_NAME = 'entries';
const INDEX_NAME = 'timestampMs';

function requestFailure(request, fallback) {
  return request.error || new Error(fallback);
}

export function isProtocolEntryRecent(timestampMs, now = Date.now()) {
  return Number.isFinite(timestampMs) && timestampMs >= now - PROTOCOL_RETENTION_MS;
}

export function createProtocolLogStore(factory = globalThis.indexedDB, keyRange = globalThis.IDBKeyRange, now = Date.now) {
  let databasePromise;
  function database() {
    if (!factory || !keyRange) return Promise.reject(new Error('Dieser Browser unterstützt keine IndexedDB-Protokollspeicherung.'));
    if (!databasePromise) {
      databasePromise = new Promise((resolve, reject) => {
        const request = factory.open(DATABASE_NAME, DATABASE_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            const store = db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
            store.createIndex(INDEX_NAME, INDEX_NAME);
          }
        };
        request.onsuccess = () => {
          request.result.onversionchange = () => request.result.close();
          resolve(request.result);
        };
        request.onerror = () => reject(requestFailure(request, 'IndexedDB konnte nicht geöffnet werden.'));
        request.onblocked = () => reject(new Error('IndexedDB ist durch einen anderen Tab blockiert. Bitte andere Rhea-Tabs schließen.'));
      }).catch(error => {
        databasePromise = null;
        throw error;
      });
    }
    return databasePromise;
  }

  function cursorPage(range, direction, limit, boundary, mode) {
    return database().then(db => new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const entries = [];
      const request = transaction.objectStore(STORE_NAME).index(INDEX_NAME).openCursor(range, direction);
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor || entries.length >= limit) return;
        const entry = cursor.value;
        const sameTimestamp = boundary && entry.timestampMs === boundary.timestampMs;
        const skip = sameTimestamp && (
          mode === 'before' ? cursor.primaryKey >= boundary.id : cursor.primaryKey <= boundary.id
        );
        if (!skip) entries.push(entry);
        cursor.continue();
      };
      transaction.oncomplete = () => resolve(entries);
      transaction.onerror = () => reject(requestFailure(transaction, 'Protokolleinträge konnten nicht gelesen werden.'));
      transaction.onabort = () => reject(requestFailure(transaction, 'Lesen des Protokolls wurde abgebrochen.'));
    }));
  }

  async function loadLatest(limit = PROTOCOL_PAGE_SIZE) {
    const cutoff = now() - PROTOCOL_RETENTION_MS;
    return cursorPage(keyRange.lowerBound(cutoff), 'prev', limit, null, null);
  }

  async function loadBefore(boundary, limit = PROTOCOL_PAGE_SIZE) {
    if (!boundary || !Number.isSafeInteger(boundary.id) || !Number.isFinite(boundary.timestampMs)) {
      throw new Error('Ungültige Protokollposition.');
    }
    const cutoff = now() - PROTOCOL_RETENTION_MS;
    if (boundary.timestampMs < cutoff) return [];
    return cursorPage(keyRange.bound(cutoff, boundary.timestampMs), 'prev', limit, boundary, 'before');
  }

  async function loadAllRecent() {
    const db = await database();
    const cutoff = now() - PROTOCOL_RETENTION_MS;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const request = transaction.objectStore(STORE_NAME).index(INDEX_NAME).getAll(keyRange.lowerBound(cutoff));
      let entries = [];
      request.onsuccess = () => { entries = request.result.filter(entry => isProtocolEntryRecent(entry.timestampMs, now())); };
      transaction.oncomplete = () => resolve(entries);
      transaction.onerror = () => reject(requestFailure(transaction, 'Protokoll konnte nicht exportiert werden.'));
      transaction.onabort = () => reject(requestFailure(transaction, 'Protokollexport wurde abgebrochen.'));
    });
  }

  async function append(entry) {
    if (!entry || typeof entry.timestamp !== 'string' || !Number.isFinite(Date.parse(entry.timestamp)) ||
        typeof entry.time !== 'string' || typeof entry.source !== 'string' ||
        typeof entry.message !== 'string' || typeof entry.tone !== 'string') {
      throw new Error('Ungültiger Protokolleintrag.');
    }
    const db = await database();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const request = transaction.objectStore(STORE_NAME).add({ ...entry, timestampMs: Date.parse(entry.timestamp) });
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(requestFailure(transaction, 'Protokolleintrag konnte nicht gespeichert werden.'));
      transaction.onabort = () => reject(requestFailure(transaction, 'Speichern des Protokolls wurde abgebrochen.'));
    });
  }

  async function pruneExpired() {
    const db = await database();
    const cutoff = now() - PROTOCOL_RETENTION_MS;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const request = transaction.objectStore(STORE_NAME).index(INDEX_NAME).openCursor(keyRange.upperBound(cutoff, true));
      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor) { cursor.delete(); cursor.continue(); }
      };
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(requestFailure(transaction, 'Abgelaufene Protokolleinträge konnten nicht gelöscht werden.'));
      transaction.onabort = () => reject(requestFailure(transaction, 'Protokollbereinigung wurde abgebrochen.'));
    });
  }

  return { append, loadLatest, loadBefore, loadAllRecent, pruneExpired };
}

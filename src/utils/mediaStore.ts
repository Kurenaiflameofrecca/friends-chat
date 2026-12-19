const DB_NAME = 'friends_chat_media';
const DB_VERSION = 1;
const STORE_NAME = 'blobs';
export const IDB_PREFIX = 'idb://';

const objectUrlCache = new Map<string, string>();
let dbPromise: Promise<IDBDatabase> | null = null;

function openMediaDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error('Failed to open local media storage.'));
    };
  });

  return dbPromise;
}

export function isIdbUrl(url?: string): boolean {
  return Boolean(url && url.startsWith(IDB_PREFIX));
}

export async function saveMediaBlob(blob: Blob, id?: string): Promise<string> {
  const database = await openMediaDB();
  const key = id || `media_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(blob, key);

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Could not save media file locally.'));
    tx.onabort = () => reject(tx.error || new Error('Media save was aborted.'));
  });

  const url = `${IDB_PREFIX}${key}`;
  // Pre-warm cache so playback is instant right after attaching/sending
  if (!objectUrlCache.has(url)) {
    objectUrlCache.set(url, URL.createObjectURL(blob));
  }
  return url;
}

export async function getMediaBlob(idbUrl: string): Promise<Blob | null> {
  if (!isIdbUrl(idbUrl)) return null;
  const key = idbUrl.slice(IDB_PREFIX.length);
  const database = await openMediaDB();

  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(key);

    req.onsuccess = () => {
      const result = req.result;
      resolve(result instanceof Blob ? result : null);
    };
    req.onerror = () => reject(req.error || new Error('Could not load local media file.'));
  });
}

export async function getMediaObjectUrl(url: string): Promise<string> {
  if (!isIdbUrl(url)) return url;

  const cached = objectUrlCache.get(url);
  if (cached) return cached;

  const blob = await getMediaBlob(url);
  if (!blob) return '';

  const objectUrl = URL.createObjectURL(blob);
  objectUrlCache.set(url, objectUrl);
  return objectUrl;
}

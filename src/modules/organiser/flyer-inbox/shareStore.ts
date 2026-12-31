/** The shares waiting on this phone. public/share-sw.js writes them; they go once the server has the card. */
import type { EncodedFlyer } from '../shared/flyerModel';

const DB = 'flyer-inbox-shares';
const STORE = 'shares';
export const INBOX_PATH = '/account/flyer-inbox';

/** As it was shared, or (with `sha256`) as it is uploaded: made once, so a retry sends the same bytes. */
export interface SharedPicture { type: string; bytes: ArrayBuffer; sha256?: string; ext?: EncodedFlyer['ext'] }
export interface Share {
  /** Made when the share was stored and never changed: the card's client_key. */
  key: string;
  at: number;
  words: string;
  pictures: SharedPicture[];
}

/** One job on a connection of its own. Rejects when the phone refuses. */
function job<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore, answer: (v: T) => void) => void): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => { open.result.createObjectStore(STORE, { keyPath: 'key' }); };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      let value: T | undefined;
      try {
        const tx = db.transaction(STORE, mode);
        tx.oncomplete = () => { db.close(); resolve(value); };
        tx.onabort = () => { db.close(); reject(tx.error); };
        work(tx.objectStore(STORE), (v) => { value = v; });
      } catch (e) { db.close(); reject(e); }
    };
  });
}

/** Oldest first. */
export async function loadShares(): Promise<Share[]> {
  const all = await job<Share[]>('readonly', (store, answer) => {
    const req = store.getAll();
    req.onsuccess = () => answer(req.result as Share[]);
  });
  return (all ?? []).sort((a, b) => a.at - b.at);
}

/** Swaps in the pictures as they will be uploaded. A share that has gone meanwhile stays gone. */
export async function keepEncoded(key: string, pictures: SharedPicture[]): Promise<void> {
  await job<void>('readwrite', (store) => {
    const req = store.get(key);
    req.onsuccess = () => { if (req.result) store.put({ ...(req.result as Share), pictures }); };
  });
}

export async function removeShare(key: string): Promise<void> {
  await job<void>('readwrite', (store) => { store.delete(key); });
}

/** Only for a confirmed admin, and only over the inbox: every other page of the site stays without a worker. */
export function registerShareWorker(): void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('/share-sw.js', { scope: INBOX_PATH }).catch(() => { /* sharing is not offered; the inbox still works */ });
}

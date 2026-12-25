import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useAuth } from '@/hooks/useAuth';
import { DRAFT_STORE_KEY } from './model';

/**
 * The picked flyer, kept on this phone beside the typed create draft so a reload brings it back (all three create screens).
 * One record per person AND draft. It goes when the cover upload is confirmed, when the draft is thrown away or replaced,
 * and at a chosen sign-out (lib/personScopedStorage deletes the whole database). An expired session keeps it.
 * Storage that is off, full or slow: every call here settles quietly and the screen works from memory, as before.
 */
const FLYER_DB = 'p3-create-flyer';
const STORE = 'flyers';
/** A record of another draft this old has no tab left: the typed draft lives in one tab only (sessionStorage). */
const ORPHAN_MS = 24 * 60 * 60 * 1000;

interface Kept { userId: string; seriesId: string; at: number; name: string; type: string; bytes: ArrayBuffer; url: string | null }

/** The draft a File is stored for, and the address it already uploaded to (a retry never uploads the same file twice). */
const storedFor = new WeakMap<File, string>();
const uploaded = new WeakMap<File, { seriesId: string; url: string }>();
export const isFlyerKept = (file: File, seriesId: string): boolean => storedFor.get(file) === seriesId;
export const uploadedUrl = (file: File, seriesId: string): string | null => {
  const u = uploaded.get(file);
  return u?.seriesId === seriesId ? u.url : null;
};

/** The read a screen is waiting on, by draft; never longer than READ_WAIT_MS, so storage that hangs cannot hold a Save. */
const READ_WAIT_MS = 3000;
const reads = new Map<string, Promise<void>>();
export const flyerLoading = (seriesId: string): Promise<void> | undefined => reads.get(seriesId);
/** Settles once every storage job asked for so far has. */
export const flyerJobsDone = (): Promise<unknown> => queue;

/** One storage job at a time, in the order asked for, each on its own short-lived connection (an open one would block sign-out's delete). */
let queue: Promise<unknown> = Promise.resolve();
function job<T>(work: (store: IDBObjectStore, answer: (v: T) => void) => void, before?: () => Promise<void>): Promise<T | null> {
  const next = queue.then(async () => {
    if (typeof indexedDB === 'undefined') return null;
    await before?.();
    return new Promise<T | null>((resolve, reject) => {
      const open = indexedDB.open(FLYER_DB, 1);
      open.onupgradeneeded = () => { open.result.createObjectStore(STORE); };
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        let value: T | null = null;
        try {
          const tx = db.transaction(STORE, 'readwrite');
          tx.oncomplete = () => { db.close(); resolve(value); };
          tx.onabort = () => { db.close(); reject(tx.error); };
          work(tx.objectStore(STORE), (v) => { value = v; });
        } catch (e) { db.close(); reject(e); }
      };
    });
  }).catch(() => null);
  queue = next;
  return next;
}

/** Runs `change` on every record: a record back = written, null = deleted, undefined = left alone. */
function eachRecord(store: IDBObjectStore, change: (r: Kept) => Kept | null | undefined) {
  const req = store.openCursor();
  req.onsuccess = () => {
    const c = req.result;
    if (!c) return;
    const to = change(c.value as Kept);
    if (to) c.update(to); else if (to === null) c.delete();
    c.continue();
  };
}

function keepFlyer(userId: string, seriesId: string, file: File): void {
  dropFlyer(seriesId); // first: if the new one does not fit, the old one must not come back in its place
  let bytes: ArrayBuffer;
  void job<true>((store, answer) => {
    store.put({ userId, seriesId, at: Date.now(), name: file.name, type: file.type, bytes, url: uploadedUrl(file, seriesId) } satisfies Kept, `${userId}|${seriesId}`);
    answer(true);
  }, async () => { bytes = await file.arrayBuffer(); }).then((ok) => { if (ok) storedFor.set(file, seriesId); });
}

/** This person's flyer for this draft, or null. Also drops the orphans. */
async function loadFlyer(userId: string, seriesId: string): Promise<File | null> {
  const r = await job<Kept>((store, answer) => eachRecord(store, (x) => {
    if (x.seriesId !== seriesId) return Date.now() - x.at > ORPHAN_MS ? null : undefined;
    if (x.userId !== userId) return undefined;
    answer(x);
    return { ...x, at: Date.now() };
  }));
  if (!r) return null;
  const file = new File([r.bytes], r.name, { type: r.type });
  storedFor.set(file, seriesId);
  if (r.url) uploaded.set(file, { seriesId, url: r.url });
  return file;
}

export function dropFlyer(seriesId: string): void {
  void job<true>((store) => eachRecord(store, (x) => (x.seriesId === seriesId ? null : undefined)));
}

/** The file is uploaded but not yet confirmed on the event: a retry, also after a reload, uses this address. */
export function noteUploaded(file: File, seriesId: string, url: string): void {
  uploaded.set(file, { seriesId, url });
  if (isFlyerKept(file, seriesId)) void job<true>((store) => eachRecord(store, (x) => (x.seriesId === seriesId ? { ...x, url } : undefined)));
}

/** The draft id in this tab's storage, whatever state that draft is in. */
export function storedSeriesId(): string | null {
  try {
    const id = (JSON.parse(window.sessionStorage.getItem(DRAFT_STORE_KEY) ?? 'null') as { seriesId?: unknown } | null)?.seriesId;
    return typeof id === 'string' ? id : null;
  } catch { return null; }
}

/** Keeps the screen's cover in storage and hands a kept one back through `setCover` after a reload. Call it before the effect that writes the draft. */
export function useKeptFlyer({ seriesId, cover, setCover, off = false }: { seriesId: string; cover: File | null; setCover: (f: File | null) => void; off?: boolean }): void {
  const userId = useAuth().user?.id ?? null;
  const [replaced] = useState(storedSeriesId); // read before this screen writes its own draft over it
  const now = useRef({ cover, setCover });
  useEffect(() => { now.current = { cover, setCover }; }); // first, so the effects below read the latest
  const touched = useRef(false);
  const last = useRef<File | null>(null);
  const owner = useRef<string | null>(null);

  useEffect(() => { if (!off && replaced && replaced !== seriesId) dropFlyer(replaced); }, [off, replaced, seriesId]);
  useEffect(() => {
    if (off || !userId) return;
    // another person took over this open screen: the first one's flyer leaves it
    if (owner.current && owner.current !== userId && now.current.cover) now.current.setCover(null);
    let live = true;
    const read = loadFlyer(userId, seriesId).then((f) => {
      if (!f || !live || touched.current || now.current.cover) return;
      last.current = f;
      flushSync(() => now.current.setCover(f)); // on screen before a waiting Save goes on
    });
    const wait: Promise<void> = Promise.race([read, new Promise<void>((r) => setTimeout(r, READ_WAIT_MS))]).then(() => { if (reads.get(seriesId) === wait) reads.delete(seriesId); });
    reads.set(seriesId, wait);
    return () => { live = false; };
  }, [off, userId, seriesId]);
  useEffect(() => {
    if (off) return;
    const swapped = !!owner.current && !!userId && owner.current !== userId;
    if (userId) owner.current = userId;
    if (cover) {
      touched.current = true;
      if (!userId || swapped || cover === last.current) return;
      last.current = cover;
      keepFlyer(userId, seriesId, cover);
    } else if (touched.current) { // taken off by the person
      last.current = null;
      dropFlyer(seriesId);
    }
  }, [off, cover, userId, seriesId]);
}

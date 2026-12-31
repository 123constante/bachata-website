import { BLANK, type Answers } from './answers';
import { SCREEN_IDS, isEmpty, newDraft, type CourseDraft } from './step';

/**
 * The course being added, kept on this phone: the answers and the open screen as text, the pictures beside them. It has
 * no owner, so the email step changes nothing. A chosen sign-out clears both (lib/personScopedStorage). Storage that is
 * off or full: every call answers false and the screens say so; nothing here throws.
 */
export const COURSE_DRAFT_KEY = 'course-everyone-draft';
export const COURSE_PHOTO_DB = 'course-everyone-photo';
const STORE = 'photos';
export type Slot = 'flyer' | 'own';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const STOPS = ['', 'refused', 'limit', 'notcourse', 'blurry', 'nothing', 'err'];

/** Stored text -> a draft. An answer of the wrong shape starts empty; anything else unreadable is no draft. */
export function readDraft(text: string | null): CourseDraft | null {
  let r: unknown;
  try { r = JSON.parse(text ?? ''); } catch { return null; }
  if (!isObj(r) || r.v !== 1 || typeof r.key !== 'string' || !isObj(r.a)) return null;
  const kept = r.a;
  const same = (k: keyof Answers) => {
    const [x, y] = [kept[k], BLANK[k]];
    if (Array.isArray(y)) return Array.isArray(x) && x.every((i) => typeof i === (['days', 'days2', 'skips'].includes(k) ? 'number' : 'string'));
    return isObj(y) ? isObj(x) && Object.values(x).every(isObj) : typeof x === typeof y;
  };
  const a = Object.fromEntries((Object.keys(BLANK) as (keyof Answers)[]).map((k) => [k, same(k) ? kept[k] : BLANK[k]])) as unknown as Answers;
  const s = typeof r.s === 'string' && SCREEN_IDS.includes(r.s) ? r.s : 'type';
  return {
    ...newDraft(), key: r.key, a, s, chain: r.chain === true, oldDates: r.oldDates === true,
    hist: Array.isArray(r.hist) ? r.hist.filter((x): x is string => SCREEN_IDS.includes(x as string)) : [],
    from: r.from === 'flyer' || r.from === 'link' ? r.from : '', filled: isObj(r.filled) ? (r.filled as Partial<Answers>) : {},
    stop: STOPS.includes(r.stop as string) ? (r.stop as CourseDraft['stop']) : '', sentTo: typeof r.sentTo === 'string' ? r.sentTo : '',
    photoFrom: r.photoFrom === 'flyer' || r.photoFrom === 'own' ? r.photoFrom : '',
  };
}

/** The stored text as it is now: another tab may have written it. */
export const storedDraft = (): string | null => { try { return window.localStorage.getItem(COURSE_DRAFT_KEY); } catch { return null; } };

export function loadDraft(): CourseDraft | null {
  return readDraft(storedDraft());
}

/** True once it is on the phone. The sign-in code is never kept; an untouched start leaves nothing behind. */
export function saveDraft(d: CourseDraft): boolean {
  try {
    if (isEmpty(d) && d.s === 'type') window.localStorage.removeItem(COURSE_DRAFT_KEY);
    else window.localStorage.setItem(COURSE_DRAFT_KEY, JSON.stringify({ ...d, a: { ...d.a, code: '' } }));
    return true;
  } catch { return false; }
}

/** One piece of work on the pictures, on its own short connection (an open one would block sign-out's delete). null = storage off, full or too slow. */
function job<T>(work: (store: IDBObjectStore) => IDBRequest<T>): Promise<{ value: T } | null> {
  return new Promise((resolve) => {
    const stop = setTimeout(() => resolve(null), 5000);
    const end = (v: { value: T } | null) => { clearTimeout(stop); resolve(v); };
    try {
      const open = window.indexedDB.open(COURSE_PHOTO_DB, 1);
      open.onupgradeneeded = () => { open.result.createObjectStore(STORE); };
      open.onerror = () => end(null);
      open.onsuccess = () => {
        const db = open.result;
        try {
          const tx = db.transaction(STORE, 'readwrite');
          const req = work(tx.objectStore(STORE));
          tx.oncomplete = () => { db.close(); end({ value: req.result }); };
          tx.onabort = () => { db.close(); end(null); };
        } catch { db.close(); end(null); }
      };
    } catch { end(null); }
  });
}

interface Kept { type: string; bytes: ArrayBuffer }
/** Bytes, not a Blob: older iPhones lose stored Blobs. */
export async function keepPhoto(slot: Slot, photo: Blob): Promise<boolean> {
  const bytes = await photo.arrayBuffer().catch(() => null);
  return !!bytes && !!(await job((s) => s.put({ type: photo.type, bytes } satisfies Kept, slot)));
}
/** null = there is none; undefined = the phone did not answer, so it may still be there. */
export async function keptPhoto(slot: Slot): Promise<Blob | null | undefined> {
  const got = await job<unknown>((s) => s.get(slot));
  if (!got) return undefined;
  const k = got.value as Kept | undefined;
  return k?.bytes ? new Blob([k.bytes], { type: k.type }) : null;
}
export const dropPhoto = async (slot: Slot): Promise<void> => { await job((s) => s.delete(slot)); };
export const dropPhotos = async (): Promise<void> => { await job((s) => s.clear()); };

/* eslint-disable @typescript-eslint/no-explicit-any -- hand-made IndexedDB and worker events */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INBOX_PATH, keepEncoded, loadShares, registerShareWorker, removeShare } from '../shareStore';

/* The real public/share-sw.js and the page's shareStore.ts on one small database, so the two cannot drift apart. */

type Rec = { key: string };
let disk: Map<string, Map<string, Rec>>;
let refuse: 'open' | 'full' | null;
const fakeIdb = {
  open(name: string) {
    const req: Record<string, any> = {};
    setTimeout(() => {
      if (refuse === 'open') { req.error = new Error('refused'); req.onerror(); return; }
      const fresh = !disk.has(name);
      req.result = {
        createObjectStore: (_: string, o: { keyPath: string }) => { expect(o.keyPath).toBe('key'); disk.set(name, new Map()); },
        close: () => undefined,
        transaction: () => {
          const s = disk.get(name)!;
          const tx: Record<string, any> = {};
          const ask = (result: unknown) => { const r: Record<string, any> = { result }; queueMicrotask(() => r.onsuccess?.()); return r; };
          tx.objectStore = () => ({
            add: (v: Rec) => { if (refuse !== 'full') { expect(s.has(v.key)).toBe(false); s.set(v.key, structuredClone(v)); } },
            put: (v: Rec) => { s.set(v.key, structuredClone(v)); },
            get: (k: string) => ask(s.get(k)),
            getAll: () => ask([...s.values()]),
            delete: (k: string) => { s.delete(k); },
          });
          setTimeout(() => { if (refuse === 'full') { tx.error = new Error('QuotaExceededError'); tx.onabort(); } else tx.oncomplete(); }, 5);
          return tx;
        },
      };
      if (fresh) req.onupgradeneeded();
      req.onsuccess();
    }, 0);
    return req;
  },
};

const source = readFileSync('public/share-sw.js', 'utf8');
const manifest = JSON.parse(readFileSync('public/flyer-inbox.webmanifest', 'utf8'));
let onLine = true;
function worker() {
  const on: Record<string, (e: any) => void> = {};
  const self = { addEventListener: (k: string, f: (e: any) => void) => { on[k] = f; }, skipWaiting: vi.fn(), clients: { claim: vi.fn() }, navigator: { get onLine() { return onLine; } } };
  const Resp = Object.assign(function (body: string, init: ResponseInit) { return new Response(body, init); }, {
    redirect: (to: string, status: number) => ({ status, location: to }),
  });
  new Function('self', 'indexedDB', 'Response', source)(self, fakeIdb, Resp);
  return (request: unknown): Promise<any> | null => {
    let answer: Promise<any> | null = null;
    on.fetch({ request, respondWith: (p: Promise<any>) => { answer = p; } });
    return answer;
  };
}
const post = (fields: [string, string | File][], path = manifest.share_target.action) => {
  const body = new FormData();
  for (const [k, v] of fields) body.append(k, v);
  return new Request(`https://x.test${path}`, { method: 'POST', body });
};
const jpg = (n: number) => new File([new Uint8Array([0xff, 0xd8, 0xff, n])], `${n}.jpg`, { type: 'image/jpeg' });
const keyOf = (r: { location: string }) => new URL(r.location, 'https://x.test').searchParams.get('share');

beforeEach(() => { disk = new Map(); refuse = null; onLine = true; vi.stubGlobal('indexedDB', fakeIdb); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('the share worker', () => {
  it('keeps the pictures and words, then opens the inbox with that share', async () => {
    const res = await worker()(post([['title', 'Friday'], ['text', 'https://a.test/x'], ['url', 'https://a.test/x'], ['pictures', jpg(1)], ['pictures', jpg(2)]]));
    expect(res.status).toBe(303);
    expect(res.location.startsWith(`${INBOX_PATH}?share=`)).toBe(true);
    const [share] = await loadShares();
    expect(share.key).toBe(keyOf(res));
    expect(share.key).toMatch(/^[A-Za-z0-9._-]+$/); // it is also the file name in the bucket
    expect(share.words).toBe('Friday\nhttps://a.test/x');
    expect(share.pictures.map((p) => [p.type, new Uint8Array(p.bytes)[3]])).toEqual([['image/jpeg', 1], ['image/jpeg', 2]]);
  });
  it('a second share does not overwrite one still waiting', async () => {
    const send = worker();
    const [a, b] = await Promise.all([send(post([['pictures', jpg(1)]])), send(post([['pictures', jpg(1)]]))]);
    expect(keyOf(a)).not.toBe(keyOf(b));
    expect(await loadShares()).toHaveLength(2);
  });
  it.each(['open', 'full'] as const)('storage refused (%s): the page is told, no share is claimed', async (how) => {
    refuse = how;
    expect((await worker()(post([['text', 'hi']]))).location).toBe(`${INBOX_PATH}?share=failed`);
  });
  it('no signal: says it is kept and will send, or that it could not be kept', async () => {
    onLine = false;
    const kept = await (await worker()(post([['text', 'hi']]))).text();
    expect(kept).toContain('Got it');
    expect(kept).toContain('kept on this phone');
    expect(await loadShares()).toHaveLength(1);
    refuse = 'full';
    const lost = await (await worker()(post([['text', 'hi']]))).text();
    expect(lost).not.toContain('Got it');
    expect(lost).toContain('Nothing was added');
  });
  it('touches no other request, and caches nothing', () => {
    const send = worker();
    for (const r of [new Request(`https://x.test${INBOX_PATH}`), new Request(`https://x.test${INBOX_PATH}/receive`), post([], INBOX_PATH), post([], '/account'), post([], `${INBOX_PATH}/receive/x`)]) expect(send(r)).toBeNull();
    expect(source).not.toMatch(/\bcaches\s*\./);
  });
});

describe('the page side of the store', () => {
  it('swaps in encoded pictures, but never brings back a share that has gone', async () => {
    const key = keyOf(await worker()(post([['pictures', jpg(1)]])))!;
    const done = [{ type: 'image/webp', ext: 'webp' as const, sha256: 'a'.repeat(64), bytes: new ArrayBuffer(3) }];
    await keepEncoded(key, done);
    expect((await loadShares())[0]).toMatchObject({ key, pictures: [{ sha256: 'a'.repeat(64) }] });
    await removeShare(key);
    await keepEncoded(key, done);
    expect(await loadShares()).toEqual([]);
  });
  it('the worker is registered over the inbox only, inside the manifest scope', () => {
    const register = vi.fn(async (_url: string, _o: { scope: string }) => undefined);
    vi.stubGlobal('navigator', { serviceWorker: { register } });
    registerShareWorker();
    expect(register.mock.calls).toEqual([['/share-sw.js', { scope: '/account/flyer-inbox' }]]);
    for (const k of ['id', 'scope', 'start_url']) expect(manifest[k]).toBe(INBOX_PATH);
    expect(manifest.share_target).toMatchObject({ method: 'POST', enctype: 'multipart/form-data', params: { files: [{ name: 'pictures', accept: ['image/*'] }] } });
  });
  it('only the inbox pages link the inbox manifest', () => {
    const rule = /href=\{\/(.+?)\/\.test\(pathname\) \? "\/flyer-inbox\.webmanifest" : "\/site\.webmanifest"\}/.exec(readFileSync('app/root.tsx', 'utf8'));
    const re = new RegExp(rule![1].replaceAll('\\/', '/'));
    expect(['/account/flyer-inbox', '/account/flyer-inbox/'].every((p) => re.test(p))).toBe(true);
    expect(['/', '/account', '/account/flyer-inbox-2', '/x/account/flyer-inbox'].some((p) => re.test(p))).toBe(false);
  });
});

// @vitest-environment jsdom
/* eslint-disable @typescript-eslint/no-explicit-any -- hand-made server answers */
import { createElement } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Share } from '../shareStore';

const h = vi.hoisted(() => ({
  disk: new Map<string, unknown>(), refuse: false, rpc: vi.fn(), upload: vi.fn(), invoke: vi.fn(), register: vi.fn(), encode: vi.fn(),
  user: { id: 'u1' } as { id: string } | null, admin: { isAdmin: true, isPending: false, isError: false, refetch: vi.fn() },
}));
vi.mock('../shareStore', () => ({
  loadShares: async () => { if (h.refuse) throw new Error('refused'); return [...h.disk.values()].sort((a: any, b: any) => a.at - b.at); },
  keepEncoded: async (key: string, pictures: unknown) => { const s = h.disk.get(key) as object | undefined; if (s) h.disk.set(key, { ...s, pictures }); },
  removeShare: async (key: string) => { h.disk.delete(key); },
  registerShareWorker: h.register,
}));
vi.mock('../../shared/flyerModel', async (real) => ({ ...(await real<object>()), reencodeFlyer: h.encode }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: h.rpc, functions: { invoke: h.invoke }, storage: { from: (bucket: string) => ({ upload: (...a: unknown[]) => h.upload(bucket, ...a), createSignedUrls: async () => ({ data: [], error: null }) }) } },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user }) }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => h.admin }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: unknown }) => (h.user ? children : null) }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: unknown }) => children }));

import InboxPage from '../InboxPage';
import { onlyInstagram, sendShare } from '../useShareUpload';

const JPG = new Uint8Array([0xff, 0xd8, 0xff, 1]);
const picture = (type = 'image/jpeg', bytes = JPG) => ({ type, bytes: bytes.slice().buffer as ArrayBuffer });
const share = (over: Partial<Share> = {}): Share => ({ key: 'k1', at: 1, words: 'Friday social', pictures: [picture()], ...over });
const put = (...all: Share[]) => { for (const s of all) h.disk.set(s.key, s); };
const adds = () => h.rpc.mock.calls.filter(([fn]) => fn === 'flyer_inbox_add_v1').map(([, a]) => a);
const card = { id: 'c1', status: 'reading' };
let add: (a: any) => unknown;
const signal = (on: boolean) => Object.defineProperty(navigator, 'onLine', { configurable: true, value: on });
const show = (at = '/account/flyer-inbox') => render(createElement(QueryClientProvider, { client: new QueryClient() },
  createElement(MemoryRouter, { initialEntries: [at] }, createElement(InboxPage))));

beforeEach(() => {
  h.disk.clear(); h.refuse = false; h.user = { id: 'u1' }; h.admin.isAdmin = true; signal(true);
  URL.createObjectURL = () => 'blob:x'; URL.revokeObjectURL = () => undefined; window.scrollTo = vi.fn() as never;
  add = () => ({ data: { ok: true, already_here: false, card }, error: null });
  h.rpc.mockImplementation(async (fn: string, a: unknown) => (fn === 'flyer_inbox_add_v1' ? add(a)
    : { data: fn === 'flyer_inbox_list_v1' ? { ok: true, to_check: 0, cards: [] } : { ok: true, series: [] }, error: null }));
  h.upload.mockResolvedValue({ error: null });
  h.invoke.mockResolvedValue({ data: { ok: true }, error: null });
  h.encode.mockImplementation(async (b: Blob) => ({ blob: new Blob([await b.arrayBuffer(), 'w'], { type: 'image/webp' }), mime: 'image/webp', ext: 'webp' }));
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('sendShare', () => {
  it('uploads, adds one card with the hash of the uploaded bytes, starts the reader, then forgets the share', async () => {
    const s = share({ pictures: [picture(), picture()] });
    put(s);
    expect(await sendShare(s, 'u1')).toEqual({ s: 'sent', already: false });
    expect(h.upload.mock.calls.map((c) => c.slice(0, 2))).toEqual([['flyer-inbox', 'u1/k1-1.webp'], ['flyer-inbox', 'u1/k1-2.webp']]);
    const sent = await (h.upload.mock.calls[0][2] as Blob).arrayBuffer();
    const sha = Buffer.from(await crypto.subtle.digest('SHA-256', sent)).toString('hex');
    expect(adds()).toEqual([{ p_client_key: 'k1', p_image_paths: ['u1/k1-1.webp', 'u1/k1-2.webp'], p_image_sha256: [sha, sha], p_words: 'Friday social' }]);
    // the live function's own rule for a path
    for (const p of adds()[0].p_image_paths) expect(p).toMatch(/^u1\/[A-Za-z0-9._-]+$/);
    expect(h.invoke).toHaveBeenCalledWith('flyer-inbox-read', { body: { card_id: 'c1', today: expect.stringMatching(/^\d{4}-\d\d-\d\d$/) } });
    expect(h.disk.size).toBe(0);
  });
  it.each([
    ['11 pictures', { pictures: Array.from({ length: 11 }, () => picture()) }, /10 pictures at a time/],
    ['a file that is not a picture', { pictures: [picture('application/pdf')] }, /not a picture/],
    ['a picture in name only', { pictures: [picture('image/jpeg', new TextEncoder().encode('<svg></svg>'))] }, /not a picture/],
    ['an empty picture', { pictures: [picture('image/jpeg', new Uint8Array())] }, /empty/],
    ['4001 characters', { words: 'x'.repeat(4001) }, /too long/],
    ['nothing at all', { pictures: [], words: ' ' }, /no picture and no words/],
  ] as [string, Partial<Share>, RegExp][])('%s: never sent, said plainly, kept until removed', async (_n, over, why) => {
    const s = share(over);
    put(s);
    expect(await sendShare(s, 'u1')).toEqual({ s: 'stuck', why: expect.stringMatching(why) });
    expect(h.upload).not.toHaveBeenCalled();
    expect(adds()).toEqual([]);
    expect(h.disk.size).toBe(1);
  });
  it.each(['413', '415'])('storage refuses the file (%s): stuck, not a signal problem', async (statusCode) => {
    h.upload.mockResolvedValue({ error: { statusCode, message: 'x' } });
    expect(await sendShare(share(), 'u1')).toMatchObject({ s: 'stuck' });
  });
  it('4000 characters, counted as the server counts them, is fine', async () => {
    expect(await sendShare(share({ pictures: [], words: '\u{1F483}'.repeat(4000) }), 'u1')).toMatchObject({ s: 'sent' });
  });
  it.each(['bad_client_key', 'too_many_pictures', 'bad_pictures', 'words_too_long', 'nothing_to_add'])('server refusal %s: stuck, kept, not read', async (reason) => {
    add = () => ({ data: { ok: false, reason }, error: null });
    put(share());
    expect(await sendShare(share(), 'u1')).toMatchObject({ s: 'stuck' });
    expect(h.disk.size).toBe(1);
    expect(h.invoke).not.toHaveBeenCalled();
  });
  it.each([
    ['upload fails', () => h.upload.mockResolvedValue({ error: { statusCode: '500', message: 'x' } }), /still on this phone/],
    ['storage says not allowed', () => h.upload.mockResolvedValue({ error: { statusCode: '403', message: 'row-level security' } }), /Only admins/],
    ['add fails', () => { add = () => ({ data: null, error: { message: 'Failed to fetch' } }); }, /still on this phone/],
    ['an unknown refusal', () => { add = () => ({ data: { ok: false, reason: 'new_one' }, error: null }); }, /still on this phone/],
    ['no longer an admin', () => { add = () => ({ data: null, error: { code: '42501' } }); }, /Only admins/],
  ] as [string, () => void, RegExp][])('%s: kept, can be tried again', async (_n, arrange, why) => {
    arrange();
    put(share());
    expect(await sendShare(share(), 'u1')).toEqual({ s: 'retry', why: expect.stringMatching(why) });
    expect(h.disk.size).toBe(1);
  });
  it('closed after the upload: the next try sends the same bytes, key and hash, and "already exists" is fine', async () => {
    put(share());
    add = () => ({ data: null, error: { message: 'Failed to fetch' } });
    await sendShare(share(), 'u1');
    h.upload.mockResolvedValue({ error: { statusCode: '409', message: 'The resource already exists' } });
    add = () => ({ data: { ok: true, already_here: false, card }, error: null });
    expect(await sendShare(h.disk.get('k1') as Share, 'u1')).toMatchObject({ s: 'sent' });
    expect(h.encode).toHaveBeenCalledTimes(1);
    expect(adds()[1]).toEqual(adds()[0]);
  });
  it('the reader failing still leaves the card; a card already here is not read twice', async () => {
    h.invoke.mockResolvedValue({ data: null, error: new Error('503') });
    expect(await sendShare(share(), 'u1')).toEqual({ s: 'sent', already: false });
    // the live answer carries what the card holds
    add = (a) => ({ data: { ok: true, already_here: true, card: { ...card, image_sha256: a.p_image_sha256, words: a.p_words } }, error: null });
    expect(await sendShare(share({ key: 'k2' }), 'u1')).toEqual({ s: 'sent', already: true });
    expect(h.invoke).toHaveBeenCalledTimes(1);
  });
  it('signed out half way: stops before the card', async () => {
    let live = true;
    h.upload.mockImplementation(async () => { live = false; return { error: null }; });
    put(share());
    expect(await sendShare(share(), 'u1', () => live)).toBeNull();
    expect(adds()).toEqual([]);
    expect(h.disk.size).toBe(1);
  });
  it.each([
    ['https://www.instagram.com/p/abc/?igsh=1', true], ['https://instagr.am/p/x\nhttps://www.instagram.com/p/x', true],
    ['https://notinstagram.com/p/x', false], ['https://fatsoma.com/e/1', false], ['Tonight! https://www.instagram.com/p/x', false], ['', false],
  ])('only a link to Instagram: %s -> %s', (words, yes) => {
    expect(onlyInstagram(share({ pictures: [], words }))).toBe(yes);
    expect(onlyInstagram(share({ words }))).toBe(false); // with a picture there is something to read
  });
});

describe('part of the share waits already', () => {
  type Row = { id: string; client_key: string; status: string; image_sha256: string[]; words: string | null };
  let rows: Row[];
  /** The live flyer_inbox_add_v1: the same key first, then the newest waiting card with any one of the pictures, else a new card. */
  const server = (a: any) => {
    const same = rows.find((r) => r.client_key === a.p_client_key);
    const hit = same ?? [...rows].reverse().find((r) => ['reading', 'ready', 'failed'].includes(r.status) && r.image_sha256.some((x) => a.p_image_sha256.includes(x)));
    if (!hit && !a.p_image_paths.length && !a.p_words) return { data: { ok: false, reason: 'nothing_to_add' }, error: null };
    const row = hit ?? { id: `c${rows.length + 1}`, client_key: a.p_client_key, status: 'reading', image_sha256: a.p_image_sha256, words: a.p_words || null };
    if (!hit) rows.push(row);
    return { data: { ok: true, already_here: !!hit && !same, card: { ...row } }, error: null };
  };
  const pic = (n: number) => picture('image/jpeg', new Uint8Array([0xff, 0xd8, 0xff, n]));
  const sha = async (n: number) => Buffer.from(await crypto.subtle.digest('SHA-256', new Uint8Array([0xff, 0xd8, 0xff, n, 119]))).toString('hex');
  const waits = async (pics: number[], words: string | null, status = 'ready') => {
    rows.push({ id: `c${rows.length + 1}`, client_key: `old${rows.length}`, status, image_sha256: await Promise.all(pics.map(sha)), words });
  };
  const readCards = () => h.invoke.mock.calls.map(([, o]) => o.body.card_id);
  beforeEach(() => { rows = []; add = server; });

  // waiting cards, what is shared, the cards that must be new
  it.each([
    ['A+B while A waits', [[[1], 'W']], [1, 2], 'W', [[[2], null]]],
    ['A+B with new words while A waits', [[[1], 'old']], [1, 2], 'new', [[[2], 'new']]],
    ['the same picture with new words', [[[1], 'W']], [1], 'cancelled tonight', [[[], 'cancelled tonight']]],
    ['the same picture, the card has no words', [[[1], null]], [1], 'W', [[[], 'W']]],
    ['new words that are part of the old ones', [[[1], 'not cancelled']], [1], 'cancelled', [[[], 'cancelled']]],
    ['the same picture with the same words', [[[1], 'W']], [1], 'W', []],
    ['the same picture with no words', [[[1], 'W']], [1], '', []],
    ['all pictures on two cards, words on one', [[[1], 'W'], [[2], null]], [1, 2], 'W', []],
    ['all pictures on two cards, new words', [[[1], 'x'], [[2], 'y']], [1, 2], 'W', [[[], 'W']]],
    ['two cards and a new picture', [[[1], 'W'], [[2], null]], [1, 2, 3], 'W', [[[3], null]]],
    ['the same new picture twice', [[[1], 'W']], [1, 2, 2], 'W', [[[2, 2], null]]],
    ['nothing waits', [], [1, 2], 'W', [[[1, 2], 'W']]],
  ] as [string, [number[], string | null][], number[], string, [number[], string | null][]][])('%s: nothing lost, nothing twice', async (_n, old, pics, words, fresh) => {
    for (const [p, w] of old) await waits(p, w);
    const s = share({ words, pictures: pics.map(pic) });
    put(s);
    expect(await sendShare(s, 'u1')).toEqual({ s: 'sent', already: fresh.length === 0 });
    const made = rows.slice(old.length);
    expect(made.map((r) => [r.image_sha256, r.words])).toEqual(await Promise.all(fresh.map(async ([p, w]) => [await Promise.all(p.map(sha)), w])));
    expect(readCards()).toEqual(made.map((r) => r.id)); // new cards are read, cards already here are not
    for (const a of adds()) expect(a.p_image_paths).toHaveLength(a.p_image_sha256.length);
    expect(h.disk.size).toBe(0);
  });
  it.each([
    ['a picture is missing', [1, 2], 'W'], ['only words are missing', [1], 'new'], ['both are missing', [1, 2], 'new'],
  ] as [string, number[], string][])('%s and the second call fails or its answer is lost: kept, and the retry makes one card', async (_n, pics, words) => {
    for (const stored of [false, true]) {
      rows = []; h.rpc.mockClear(); h.invoke.mockClear();
      await waits([1], 'W');
      const s = share({ words, pictures: pics.map(pic) });
      put(s);
      add = (a) => { if (adds().length === 1) return server(a); if (stored) server(a); return { data: null, error: { message: 'Failed to fetch' } }; };
      expect(await sendShare(s, 'u1')).toMatchObject({ s: 'retry' });
      expect(h.disk.size).toBe(1);
      expect(rows).toHaveLength(stored ? 2 : 1);
      add = server;
      expect(await sendShare(h.disk.get('k1') as Share, 'u1')).toEqual({ s: 'sent', already: false });
      expect(rows).toHaveLength(2);
      expect(readCards()).toEqual(['c2']);
      expect(h.disk.size).toBe(0);
    }
  });
  it('the lost answer made one card, the older card was binned since: the retry makes the other, and both are read', async () => {
    await waits([1], 'W');
    const s = share({ words: 'W', pictures: [pic(1), pic(2)] });
    put(s);
    add = (a) => { const out = server(a); return adds().length === 1 ? out : { data: null, error: { message: 'Failed to fetch' } }; };
    expect(await sendShare(s, 'u1')).toMatchObject({ s: 'retry' });
    rows[0].status = 'binned';
    add = server;
    expect(await sendShare(s, 'u1')).toEqual({ s: 'sent', already: false });
    expect(rows.slice(1).map((r) => r.image_sha256)).toEqual([[await sha(2)], [await sha(1)]]);
    expect(readCards()).toEqual(['c2', 'c3']);
  });
  it('no signal, or signed out, between the two calls: the share stays', async () => {
    await waits([1], 'W');
    const s = share({ words: 'W', pictures: [pic(1), pic(2)] });
    put(s);
    add = (a) => { if (adds().length === 1) return server(a); signal(false); return { data: null, error: { message: 'Failed to fetch' } }; };
    expect(await sendShare(s, 'u1')).toEqual({ s: 'offline' });
    signal(true); h.rpc.mockClear();
    let live = true;
    add = (a) => { live = false; return server(a); };
    expect(await sendShare(s, 'u1', () => live)).toBeNull();
    expect(adds()).toHaveLength(1);
    expect(h.disk.size).toBe(1);
  });
  it('"already here" with a card that holds none of it: kept, and it does not ask for ever', async () => {
    add = () => ({ data: { ok: true, already_here: true, card }, error: null });
    put(share());
    expect(await sendShare(share(), 'u1')).toMatchObject({ s: 'retry' });
    expect(adds()).toHaveLength(1);
    expect(h.disk.size).toBe(1);
  });
});

describe('the page', () => {
  it.each(['the inbox is opened', 'the page is left and opened again'])('%s while the card is being added: one card, one read', async (how) => {
    const answers: ((v: unknown) => void)[] = [];
    add = () => new Promise((r) => { answers.push(r); });
    h.invoke.mockReturnValue(new Promise(() => undefined)); // a read takes about a minute
    put(share());
    show('/account/flyer-inbox?share=k1');
    await waitFor(() => expect(answers).toHaveLength(1));
    const opened = how === 'the inbox is opened';
    if (opened) fireEvent.click(await screen.findByRole('button', { name: 'Open the inbox' }));
    else { cleanup(); show(); }
    expect(await screen.findByTestId('share-sending')).toBeTruthy();
    if (!opened) await waitFor(() => expect(answers).toHaveLength(2));
    await act(async () => { for (const answer of answers) answer({ data: { ok: true, already_here: false, card: { ...card, id: how } }, error: null }); });
    await waitFor(() => expect(h.disk.size).toBe(0));
    await waitFor(() => expect(screen.queryByTestId('share-sending')).toBeNull());
    expect(adds()).toHaveLength(opened ? 1 : 2);
    expect(new Set(adds().map((a) => a.p_client_key)).size).toBe(1);
    expect(h.invoke).toHaveBeenCalledTimes(1);
  });
  it('a share lands: sending, then Got it, then the inbox; a reload makes no second card', async () => {
    let answer!: (v: unknown) => void;
    add = () => new Promise((r) => { answer = r; });
    put(share());
    show('/account/flyer-inbox?share=k1');
    expect((await screen.findByTestId('share-got')).textContent).toContain('Sending it now.');
    await waitFor(() => expect(adds()).toHaveLength(1));
    act(() => { document.dispatchEvent(new Event('visibilitychange')); }); // back from another app mid upload
    await act(async () => answer({ data: { ok: true, already_here: false, card }, error: null }));
    expect(await screen.findByText('Reading it now.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open the inbox' }));
    expect(await screen.findByTestId('inbox-empty')).toBeTruthy();
    cleanup();
    show('/account/flyer-inbox?share=k1');
    expect(await screen.findByTestId('inbox-empty')).toBeTruthy();
    expect(adds()).toHaveLength(1);
  });
  it('no signal: held and said, sent when the signal is back', async () => {
    signal(false);
    put(share());
    show('/account/flyer-inbox?share=k1');
    expect(await screen.findByText('No signal.')).toBeTruthy();
    expect(h.upload).not.toHaveBeenCalled();
    signal(true);
    act(() => { window.dispatchEvent(new Event('online')); });
    expect(await screen.findByText('Reading it now.')).toBeTruthy();
    expect(adds()).toHaveLength(1);
  });
  it('two waiting shares both go, oldest first, also when sign-in lost the address', async () => {
    put(share({ key: 'k2', at: 2 }), share());
    show();
    await waitFor(() => expect(adds().map((a) => a.p_client_key)).toEqual(['k1', 'k2']));
    expect(await screen.findByTestId('inbox-empty')).toBeTruthy();
    expect(screen.queryByTestId('share-got')).toBeNull();
  });
  it('signed out, or not an admin: nothing is sent, no worker, the share stays', async () => {
    put(share());
    h.user = null;
    show('/account/flyer-inbox?share=k1');
    cleanup();
    h.user = { id: 'u1' };
    h.admin.isAdmin = false;
    show('/account/flyer-inbox?share=k1');
    expect(screen.getByTestId('inbox-no-access')).toBeTruthy();
    expect(h.upload).not.toHaveBeenCalled();
    expect(h.rpc).not.toHaveBeenCalled();
    expect(h.register).not.toHaveBeenCalled();
    expect(h.disk.size).toBe(1);
    cleanup();
    h.admin.isAdmin = true;
    show('/account/flyer-inbox?share=k1');
    expect(await screen.findByText('Reading it now.')).toBeTruthy();
    expect(h.register).toHaveBeenCalledTimes(1);
  });
  it('storage refused: says so, never Got it', async () => {
    show('/account/flyer-inbox?share=failed');
    expect(screen.getByRole('alert').textContent).toContain('Could not keep that share');
    cleanup();
    h.refuse = true;
    show('/account/flyer-inbox?share=k1');
    expect((await screen.findByRole('alert')).textContent).toContain('Could not open that share');
    expect(screen.queryByText('Got it')).toBeNull();
  });
  it('a link to Instagram: its own screen, no card, gone once the inbox is opened', async () => {
    put(share({ pictures: [], words: 'https://www.instagram.com/p/x' }));
    show();
    expect((await screen.findByTestId('share-instagram')).textContent).toContain('Nothing was added to your inbox.');
    fireEvent.click(screen.getByRole('button', { name: 'Open the inbox' }));
    expect(await screen.findByTestId('inbox-empty')).toBeTruthy();
    expect(adds()).toEqual([]);
    expect(h.disk.size).toBe(0);
  });
  it('a link waiting behind another share keeps its own screen, and leaves it even when the phone will not delete', async () => {
    put(share({ key: 'ig', pictures: [], words: 'https://www.instagram.com/p/x' }), share({ at: 2 }));
    show('/account/flyer-inbox?share=k1');
    await screen.findByText('Reading it now.');
    h.disk.delete = () => { throw new Error('refused'); };
    try {
      fireEvent.click(screen.getByRole('button', { name: 'Open the inbox' }));
      await screen.findByTestId('share-instagram');
      fireEvent.click(screen.getByRole('button', { name: 'Open the inbox' }));
      expect(await screen.findByTestId('inbox-empty')).toBeTruthy();
    } finally { delete (h.disk as { delete?: unknown }).delete; }
  });
  it('a share that can never be sent waits above the list until Remove; one that failed goes with Try again', async () => {
    put(share({ words: 'x'.repeat(4001) }), share({ key: 'k2', at: 2 }));
    add = () => ({ data: null, error: { message: 'Failed to fetch' } });
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(screen.queryByTestId('share-stuck')).toBeNull());
    expect([...h.disk.keys()]).toEqual(['k2']);
    // k2 may still be sending: wait for its failure to show before the server starts saying yes (P1051).
    const retry = await screen.findByRole('button', { name: 'Try again' });
    add = () => ({ data: { ok: true, already_here: false, card }, error: null });
    fireEvent.click(retry);
    await waitFor(() => expect(h.disk.size).toBe(0));
    expect(screen.queryByTestId('share-retry')).toBeNull();
  });
});

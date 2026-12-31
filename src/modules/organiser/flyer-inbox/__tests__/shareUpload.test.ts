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
    add = () => ({ data: { ok: true, already_here: true, card }, error: null });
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

describe('the page', () => {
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
    add = () => ({ data: { ok: true, already_here: false, card }, error: null });
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(h.disk.size).toBe(0));
    expect(screen.queryByTestId('share-retry')).toBeNull();
  });
});

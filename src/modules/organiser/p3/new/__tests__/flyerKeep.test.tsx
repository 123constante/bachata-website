// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/*
 * The picked flyer survives a reload on all three create screens (brief editor-flyer-keep).
 * "Reload" = unmount without the leave handlers' effect on storage, and memory gone (the held file, the handoff).
 */
const rpc = vi.hoisted(() => vi.fn());
const upload = vi.hoisted(() => vi.fn());
const who = vi.hoisted(() => ({ id: 'u1' as string | null }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false, isPending: false, isError: false }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: who.id ? { id: who.id } : null }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-11-08' }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: upload }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async () => 'c1' }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));

import CreateFlow from '../CreateFlow';
import { flags } from '@/lib/featureFlags';
import { clearPersonScopedStorage, clearPreviousPersonStorage } from '@/lib/personScopedStorage';
import { P3_BASE, P3_PATHS } from '../../shell/paths';
import { rawWorkspace } from '../../../events/__tests__/fixtures';
import { DRAFT_STORE_KEY, blankCreate } from '../model';
import { forgetFlyerHandoff } from '../useFlyerRead';
import { forgetStoredDraft } from '../useCreateSave';
import { setHeldCover } from '../sheetsD';

/** Just enough IndexedDB: databases of one store; a transaction completes once its requests are answered. */
type Rec = { userId: string; seriesId: string; at: number; url: string | null; name: string };
let disk = new Map<string, Map<string, Rec>>();
const all = (): Rec[] => [...disk.values()].flatMap((s) => [...s.values()]);
const later = (f: () => void) => { setTimeout(f, 0); };
type Req = { result?: unknown; error?: unknown; onsuccess?: () => void; onerror?: () => void; onupgradeneeded?: () => void };
const fakeIdb = (full = false) => ({
  open(name: string) {
    const req: Req = {};
    later(() => {
      if (full) { req.error = new Error('QuotaExceededError'); req.onerror?.(); return; }
      const fresh = !disk.has(name);
      const transaction = () => {
        const s = disk.get(name)!;
        const tx: { oncomplete?: () => void; objectStore: () => unknown } = {
          objectStore: () => ({
            put: (v: Rec, k: string) => { s.set(k, { ...v }); },
            openCursor: () => {
              const keys = [...s.keys()];
              const r: Req = {};
              const step = () => {
                const k = keys.shift();
                r.result = k === undefined ? null : { value: { ...s.get(k)! }, update: (v: Rec) => { s.set(k, v); }, delete: () => { s.delete(k); }, continue: () => step() };
                r.onsuccess?.();
              };
              queueMicrotask(step);
              return r;
            },
          }),
        };
        later(() => tx.oncomplete?.());
        return tx;
      };
      req.result = { createObjectStore: () => { disk.set(name, new Map()); }, transaction, close: () => undefined };
      if (fresh) req.onupgradeneeded?.();
      req.onsuccess?.();
    });
    return req;
  },
  deleteDatabase(name: string) { disk.delete(name); return {}; },
});

const page = { id: 'org1', name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] };
type Env = { target_id: string; command: { kind: string; payload: Record<string, unknown> } };
let sent: Env[] = [];
let refuseCover = false;
const was = { ...flags };
const SCREENS = [
  ['form', { organiserMatchCreate: false, organiserLookCreate: false }],
  ['steps', { organiserMatchCreate: false, organiserLookCreate: true }],
  ['night', { organiserMatchCreate: true, organiserLookCreate: false }],
] as const;
type Screen = (typeof SCREENS)[number][0];
const setScreen = (s: Screen) => Object.assign(flags, { organiserP3: true, organiserSelfServe: true, organiserFlyerReader: false, organiserDraftV2: false }, SCREENS.find(([n]) => n === s)![1]);

beforeEach(() => {
  disk = new Map(); sent = []; refuseCover = false; who.id = 'u1';
  vi.stubGlobal('indexedDB', fakeIdb());
  window.sessionStorage.clear();
  setHeldCover(null, 'x'); forgetFlyerHandoff();
  upload.mockReset(); upload.mockResolvedValue('https://img.example/f.webp');
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, args: { p_envelope?: Env; p_series_id?: string }) => {
    if (fn === 'organiser_home_v1') return { data: { today: '2026-11-08', organisers: [page] }, error: null };
    if (fn === 'get_organiser_venue_options_v1') return { data: [], error: null };
    if (fn === 'admin_event_workspace_p5') return { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version: 3 }, []), error: null };
    if (fn !== 'series_command_p5') return { data: null, error: { message: 'unexpected ' + fn } };
    sent.push(args.p_envelope!);
    if (refuseCover && 'default_cover_image_url' in args.p_envelope!.command.payload) return { data: null, error: { message: 'Failed to fetch' } };
    return { data: { ok: true, new_version: sent.length }, error: null };
  });
});
afterEach(() => { cleanup(); Object.assign(flags, was); vi.unstubAllGlobals(); });

// several short acts: React runs effects as each one ends, and a storage job takes a few timer turns
const settle = async () => { for (let i = 0; i < 6; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 12)); }); };
function Where() { const l = useLocation(); return <output data-testid="where">{l.pathname + l.search}</output>; }
const where = () => screen.getByTestId('where').textContent!;
async function open(url: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}><MemoryRouter initialEntries={[url]}>
      <Routes><Route path={`${P3_BASE}/create`} element={<CreateFlow />} /><Route path="*" element={<span data-testid="elsewhere" />} /></Routes><Where />
    </MemoryRouter></QueryClientProvider>,
  );
  await settle();
}
async function reload(url = where()) {
  const kept = Object.entries({ ...window.sessionStorage }) as [string, string][];
  const files = new Map([...disk].map(([k, v]) => [k, new Map(v)]));
  cleanup();
  await settle();
  disk = files;
  window.sessionStorage.clear();
  kept.forEach(([k, v]) => window.sessionStorage.setItem(k, v)); // a reload runs no unmount
  setHeldCover(null, 'x'); forgetFlyerHandoff();
  await open(url);
}
const SID = '11111111-1111-4111-8111-111111111111';
const typed = (id = SID) => window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify({ ...blankCreate('one_date', id), name: 'Salsa Sunday' }));
const url = (s: Screen) => `${P3_PATHS.createStep('form', 'one_date', null)}${s === 'steps' ? '&step=2' : ''}`;
const flyer = (name = 'flyer.jpg') => new File(['picture of ' + name], name, { type: 'image/jpeg' });
async function pick(s: Screen, f = flyer()) {
  if (s === 'night') fireEvent.click(screen.getByText('Flyer'));
  fireEvent.change(screen.getByTestId(s === 'night' ? 'nnd-cover-input' : 'p3-new-cover-input'), { target: { files: [f] } });
  if (s === 'night') fireEvent.click(screen.getByTestId('nnd-done'));
  await settle();
}
/** The file name on screen, or null when no flyer is there. */
function shown(s: Screen): string | null {
  if (s !== 'night') return screen.queryByTestId('p3-new-cover-picked')?.textContent?.replace('Photo picked: ', '') ?? null;
  fireEvent.click(screen.getByText('Flyer'));
  const name = screen.queryByTestId('nnd-cover')?.querySelector('span')?.textContent ?? null;
  fireEvent.click(screen.getByTestId('nns-close'));
  return name;
}
const saveDraft = async () => { fireEvent.click(screen.getByTestId('p3-new-save-draft')); await settle(); };
const retry = async () => { fireEvent.click(screen.getByTestId('p3-new-retry')); await settle(); };
const covers = () => sent.filter((e) => 'default_cover_image_url' in e.command.payload);

describe.each(SCREENS)('%s screen', (s) => {
  beforeEach(() => { setScreen(s); typed(); });

  it('a flyer pasted from the admin app becomes the flyer of this form', async () => {
    const opener = { postMessage: vi.fn() };
    Object.defineProperty(window, 'opener', { value: opener, configurable: true, writable: true });
    try {
      await open(`${url(s)}&pasted=1`);
      const e = new MessageEvent('message', { data: { type: 'bc-flyer', file: flyer('pasted.jpg') }, origin: 'http://localhost:5173' });
      Object.defineProperty(e, 'source', { value: opener });
      await act(async () => { window.dispatchEvent(e); });
      await settle();
      expect(shown(s)).toBe('pasted.jpg');
    } finally {
      Object.defineProperty(window, 'opener', { value: null, configurable: true, writable: true });
    }
  });

  it('a picked flyer comes back with the draft after a reload', async () => {
    await open(url(s));
    await pick(s);
    expect(shown(s)).toBe('flyer.jpg');
    await reload();
    expect(shown(s)).toBe('flyer.jpg');
  });

  it('a flyer taken off stays off, a changed one comes back as the new one', async () => {
    await open(url(s));
    await pick(s);
    await pick(s, flyer('second.jpg'));
    await reload();
    expect(shown(s)).toBe('second.jpg');
    if (s === 'night') { fireEvent.click(screen.getByText('Flyer')); fireEvent.click(screen.getByTestId('nnd-cover-remove')); fireEvent.click(screen.getByTestId('nnd-done')); }
    else fireEvent.click(screen.getByTestId('p3-new-cover-remove'));
    await settle();
    expect(all()).toEqual([]);
    await reload();
    expect(shown(s)).toBeNull();
  });

  it('another draft, and another person on the same phone, never get it', async () => {
    await open(url(s));
    await pick(s);
    typed('22222222-2222-4222-8222-222222222222');
    await reload();
    expect(shown(s)).toBeNull();
    typed();
    await reload();
    expect(shown(s)).toBe('flyer.jpg');
    who.id = 'u2'; // u1's session expired, u2 signs in on this tab: neither the typing nor the flyer
    await reload();
    expect(shown(s)).toBeNull();
    expect(JSON.parse(window.sessionStorage.getItem(DRAFT_STORE_KEY)!).name).toBe('');
    expect(all()).toEqual([]);
  });

  it('a new flyer that does not fit never lets the old one come back', async () => {
    await open(url(s));
    await pick(s);
    const big = flyer('big.jpg');
    big.arrayBuffer = () => Promise.reject(new Error('too big'));
    await pick(s, big);
    expect(shown(s)).toBe('big.jpg');
    await reload();
    expect(shown(s)).toBeNull();
  });

  it.each([['off', undefined], ['full', fakeIdb(true)]])('storage %s: picking still works', async (_n, idb) => {
    vi.stubGlobal('indexedDB', idb);
    await open(url(s));
    await pick(s);
    expect(shown(s)).toBe('flyer.jpg');
  });
});

describe('the created draft whose flyer did not upload', () => {
  beforeEach(() => { setScreen('form'); typed(); });

  it('reload: the form reopens with the flyer, and Save finishes the same event', async () => {
    upload.mockRejectedValue(new Error('no signal'));
    await open(url('form'));
    await pick('form');
    await saveDraft();
    expect(screen.getByTestId('p3-new-partial-error')).toBeTruthy();
    expect(all()).toHaveLength(1);
    await reload();
    // the same card as before the reload: it says what is left and offers every way out
    expect(screen.getByTestId('p3-new-partial-left').textContent).toBe('Not saved yet: the photo and the sessions.');
    expect(screen.getByTestId('p3-new-discard')).toBeTruthy();
    upload.mockReset(); upload.mockResolvedValue('https://img.example/f.webp');
    await retry();
    expect(upload.mock.calls.map((c) => [c[0], (c[1] as File).name])).toEqual([[SID, 'flyer.jpg']]);
    expect(new Set(sent.map((e) => e.target_id))).toEqual(new Set([SID]));
    expect(covers()).toHaveLength(1);
    expect(where()).toBe(P3_PATHS.event(SID));
    expect(all()).toEqual([]);
  });

  it('a lost reply keeps the flyer; the retry after a reload does not upload it twice', async () => {
    refuseCover = true;
    await open(url('form'));
    await pick('form');
    await saveDraft();
    expect(all().map((r) => r.url)).toEqual(['https://img.example/f.webp']);
    await reload();
    refuseCover = false;
    const again = screen.getByTestId('p3-new-retry');
    act(() => { again.click(); again.click(); }); // double tap
    await settle();
    expect(upload).toHaveBeenCalledTimes(1);
    expect(covers()).toHaveLength(2);
    expect(all()).toEqual([]);
  });

  it('Save tapped right after a pick, and right after a reload: the flyer is never left out', async () => {
    let write: () => void = () => {};
    const slow = flyer();
    const bytes = await slow.arrayBuffer();
    slow.arrayBuffer = () => new Promise((r) => { write = () => r(bytes); }); // still going into storage when the create lands
    upload.mockImplementation(async () => { write(); await new Promise((r) => setTimeout(r, 30)); throw new Error('no signal'); });
    await open(url('form'));
    await pick('form', slow);
    await saveDraft();
    let read: () => void = () => {};
    const idb = fakeIdb();
    vi.stubGlobal('indexedDB', { ...idb, open: (n: string) => { const req: Req = {}; read = () => { const r = idb.open(n) as Req; r.onupgradeneeded = req.onupgradeneeded; r.onsuccess = () => { req.result = r.result; req.onsuccess?.(); }; }; return req; } });
    upload.mockReset(); upload.mockResolvedValue('https://img.example/f.webp');
    window.setTimeout(() => read(), 0);
    await reload();
    fireEvent.click(screen.getByTestId('p3-new-retry')); // the kept flyer is still being read
    await settle();
    expect(upload).not.toHaveBeenCalled();
    vi.stubGlobal('indexedDB', idb);
    read();
    await settle();
    expect(upload).toHaveBeenCalledTimes(1);
    expect(covers()).toHaveLength(1);
  });

  it('one-page screen: a flyer changed after a lost reply and a reload: only the new one goes, and it goes live', async () => {
    setScreen('night');
    const live = { ...blankCreate('one_date', SID), name: 'Salsa Sunday', firstDate: '2026-12-20', pay: ['door'], venue: { id: 'v1', name: 'Hall', place: null, cityName: 'London' }, sessions: [{ type: 'party', title: 'Party', start: '21:00', end: '23:00', levels: [], roomId: null }] };
    window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify(live));
    refuseCover = true;
    await open(url('night'));
    await pick('night');
    fireEvent.click(screen.getByTestId('nn-golive'));
    await settle();
    await reload();
    expect(shown('night')).toBe('flyer.jpg');
    refuseCover = false;
    fireEvent.click(screen.getByText('Flyer')); fireEvent.click(screen.getByTestId('nnd-cover-remove')); fireEvent.click(screen.getByTestId('nnd-done'));
    await settle();
    await pick('night', flyer('second.jpg'));
    fireEvent.click(screen.getByTestId('nn-golive'));
    await settle();
    expect(upload.mock.calls.map((c) => (c[1] as File).name)).toEqual(['flyer.jpg', 'second.jpg']);
    expect(sent.at(-1)!.command.kind).toBe('series.set_lifecycle');
    expect(all()).toEqual([]);
  });

  it('one-page screen: a reload after a failed upload still says so, and Try again finishes it', async () => {
    setScreen('night');
    const live = { ...blankCreate('one_date', SID), name: 'Salsa Sunday', firstDate: '2026-12-20', pay: ['door'], venue: { id: 'v1', name: 'Hall', place: null, cityName: 'London' }, sessions: [{ type: 'party', title: 'Party', start: '21:00', end: '23:00', levels: [], roomId: null }] };
    window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify(live));
    upload.mockRejectedValue(new Error('no signal'));
    await open(url('night'));
    await pick('night');
    fireEvent.click(screen.getByTestId('nn-golive'));
    await settle();
    await reload();
    expect(screen.getByTestId('nn-golive-left').textContent).toContain('the photo');
    upload.mockReset(); upload.mockResolvedValue('https://img.example/f.webp');
    fireEvent.click(within(screen.getByTestId('nn-golive-failed')).getByText('Try again'));
    await settle();
    expect(covers()).toHaveLength(1);
    expect(all()).toEqual([]);
  });

  it('storage off: a reload opens the draft on its page, as before', async () => {
    vi.stubGlobal('indexedDB', undefined);
    upload.mockRejectedValue(new Error('no signal'));
    await open(url('form'));
    await pick('form');
    await saveDraft();
    await reload();
    expect(where()).toBe(P3_PATHS.event(SID));
  });
});

describe('when the kept flyer goes', () => {
  beforeEach(async () => { setScreen('form'); typed(); await open(url('form')); await pick('form'); expect(all()).toHaveLength(1); });
  const keys = () => Object.keys({ ...window.sessionStorage }).filter((k) => k.startsWith(DRAFT_STORE_KEY));

  it('expired session: flyer and typed draft stay; chosen sign-out: both go', () => {
    for (const k of ['early', 'sent']) window.sessionStorage.setItem(`${DRAFT_STORE_KEY}:${k}`, '{}');
    clearPreviousPersonStorage(false);
    expect([all().length, keys().length >= 3]).toEqual([1, true]);
    clearPersonScopedStorage();
    expect([all(), keys()]).toEqual([[], []]);
  });

  it('someone else signed in: both go', () => {
    clearPreviousPersonStorage(true);
    expect([all(), keys()]).toEqual([[], []]);
  });

  it('draft thrown away: it goes; a finished older save never takes a newer draft with it', async () => {
    forgetStoredDraft('an-older-draft');
    await settle();
    expect([all().length, keys().length > 0]).toEqual([1, true]);
    forgetStoredDraft();
    await settle();
    expect(all()).toEqual([]);
  });

  it('orphans: a day-old record of another draft goes, a fresh one (another tab) stays', async () => {
    const store = [...disk.values()][0];
    const [mine] = all();
    store.set('u1|old', { ...mine, seriesId: 'old', at: Date.now() - 25 * 3600_000 });
    store.set('u1|tab', { ...mine, seriesId: 'tab' });
    await reload();
    await waitFor(() => expect(all().map((r) => r.seriesId).sort()).toEqual([SID, 'tab']));
  });
});

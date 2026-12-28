// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// S2.7 (review 2974-r1 A1, A2, N1, N3): the holes left in the early draft sync and in Save's own create, on the real CreateFlow.
const rpc = vi.hoisted(() => vi.fn());
const sw = vi.hoisted(() => ({ on: true }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false, isPending: false, isError: false }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  return { flags: new Proxy(real.flags, { get: (t, k) => (k === 'organiserDraftV2' ? sw.on : t[k as string]) }) };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-11-02' }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: vi.fn() }));
// the real resolver's fallback: a venue city name resolves to cv; with none, the organiser page's city (c1)
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async (i: { venueCityName: string | null; organiserCityId: string | null }) => (i.venueCityName ? 'cv' : i.organiserCityId) }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));

import CreateFlow from '../CreateFlow';
import { P3_BASE, P3_PATHS } from '../../shell/paths';
import { blankCreate } from '../model';
import { rawWorkspace } from '../../../events/__tests__/fixtures';

type Env = { target_id: string; idempotency_key: string; expected_version?: number; command: { kind: string; payload: Record<string, unknown> } };
let landed = 0;
let readFails = false;
let sent: Env[] = [];
let reply: (n: number) => { message: string } | 'lost' | null = () => null;
let skew = 0;
const realNow = Date.now.bind(Date);

beforeEach(() => {
  sw.on = true; landed = 0; readFails = false; sent = []; reply = () => null; skew = 0;
  vi.spyOn(Date, 'now').mockImplementation(() => realNow() + skew);
  try { window.sessionStorage.clear(); } catch { /* none */ }
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, args: { p_envelope?: Env; p_series_id?: string }) => {
    if (fn === 'organiser_home_v1') return { data: { today: '2026-11-02', organisers: [{ id: 'org1', name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] }] }, error: null };
    if (fn === 'admin_event_workspace_p5') {
      if (readFails) throw new TypeError('Failed to fetch');
      return landed ? { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version: landed }, []), error: null } : { data: null, error: { message: 'not found' } };
    }
    if (fn !== 'series_command_p5') return { data: [], error: null };
    sent.push(args.p_envelope!);
    const r = reply(sent.length);
    if (r === 'lost') { landed += 1; throw new TypeError('Failed to fetch'); }
    if (r) return { data: null, error: { code: 'P0001', ...r } };
    return { data: { ok: true, new_version: (landed += 1) }, error: null };
  });
});
afterEach(() => { cleanup(); vi.mocked(Date.now).mockRestore(); });

function Where() { const { pathname, search } = useLocation(); return <output data-testid="where">{pathname + search}</output>; }
const at = (path: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}>
      <Routes><Route path={`${P3_BASE}/create`} element={<CreateFlow />} /><Route path="*" element={<span />} /></Routes>
      <Where />
    </MemoryRouter>
  </QueryClientProvider>,
);
const FORM = P3_PATHS.createStep('form', 'one_date', null);
const SID = '0b0b0b0b-1111-4222-8333-444455556666';
const VENUE = { id: 'v1', name: 'The Hall', place: 'Soho', cityName: 'London' };
const where = () => screen.getByTestId('where').textContent ?? '';
const isCreate = (e: Env) => Array.isArray(e.command.payload[['organiser', 'ids'].join('_')]);
const creates = () => sent.filter(isCreate);
const upserts = () => sent.filter((e) => e.command.kind === 'series.upsert' && !isCreate(e));
const type = async (v: string) => fireEvent.change(await screen.findByTestId('p3-new-name'), { target: { value: v } });
const pause = (ms: number) => act(() => new Promise((r) => setTimeout(r, ms)));
const name = () => (screen.getByTestId('p3-new-name') as HTMLInputElement).value;
const vis = (value: string) => Object.defineProperty(document, 'visibilityState', { value, configurable: true });
const hide = () => act(() => { vis('hidden'); document.dispatchEvent(new Event('visibilitychange')); vis('visible'); });
const save = () => fireEvent.click(screen.getByTestId('p3-new-save-draft'));
const saved = () => waitFor(() => expect(where()).toMatch(/^\/account\/p3\/events\//));
const sid = () => waitFor(() => expect(where()).toContain('sid='), { timeout: 2000 });
const created = async () => { const r = at(FORM); await type('Salsa Sunday'); await sid(); return r; };
/** A form kept in this tab whose create has not gone (Save's own create step runs). */
const kept = (venue: typeof VENUE | null) => window.sessionStorage.setItem('p3-create-draft', JSON.stringify({ ...blankCreate('one_date', SID), name: 'Salsa Sunday', venue }));

describe('S2.7 (review 2974-r1): A1, A2, N1, N3, refusals', () => {
  it('A1 lost reply then reload then value put back still sends', async () => {
    reply = (n) => (n === 2 ? 'lost' : null);
    const first = await created();
    await type('Salsa B');
    skew += 10_000;
    await hide();
    await waitFor(() => expect(upserts()).toHaveLength(1));
    await pause(50);
    // the stored marker no longer names "Salsa Sunday" as what the server has
    expect(JSON.parse(window.sessionStorage.getItem('p3-create-draft:early')!).sent).toBeNull();
    const link = where();
    first.unmount();
    sent = [];
    reply = () => null;
    at(link);
    await type('Salsa Sunday');
    save(); await saved();
    expect(upserts().at(-1)?.command.payload.name).toBe('Salsa Sunday');
  });
  it('A2 lost create reply then changed name still writes the name on Save', async () => {
    // the first create lands with its reply lost and the read-back fails too: nothing is marked created
    reply = (n) => (n === 1 ? 'lost' : n === 2 ? { message: 'permission_denied: series.upsert keys are admin-only' } : null);
    readFails = true;
    at(FORM);
    await type('Salsa');
    await waitFor(() => expect(creates()).toHaveLength(1), { timeout: 2000 });
    await pause(50);
    readFails = false;
    // the next name sends a second create: refused (the row exists), read back, marked landed
    await type('Salsa Sunday');
    await sid();
    expect(creates()).toHaveLength(2);
    save(); await saved();
    expect(upserts().at(-1)?.command.payload.name).toBe('Salsa Sunday');
  });
  for (const on of [true, false]) for (const venue of [null, VENUE]) {
    const label = `N1 ${on ? 'switch ON (early create not landed)' : 'switch OFF'}: Save ${venue ? "with a Venue sends that Venue's city" : 'with page city and no Venue leaves the city out'}`;
    it(label, async () => {
      sw.on = on; kept(venue);
      at(FORM); await screen.findByTestId('p3-new-name'); save(); await saved();
      expect(creates()).toHaveLength(1);
      if (venue) expect(creates()[0].command.payload).toMatchObject({ default_venue_id: 'v1', default_city_id: 'cv' });
      else expect('default_city_id' in creates()[0].command.payload).toBe(false);
    });
  }
  it('N3 five hides in 10 s send once', async () => {
    await created();
    skew += 10_000;
    for (const v of ['Salsa 1', 'Salsa 2', 'Salsa 3', 'Salsa 4', 'Salsa 5']) {
      await type(v);
      await hide();
      act(() => { window.dispatchEvent(new Event('pagehide')); });
      await pause(100);
    }
    expect(upserts()).toHaveLength(1);
    expect(upserts()[0].command.payload.name).toBe('Salsa 1');
  });
  it('N3 Save inside 10 s still sends', async () => {
    await created();
    skew += 10_000;
    await type('Salsa 1');
    await hide();
    await waitFor(() => expect(upserts()).toHaveLength(1));
    await type('Salsa 2');
    await hide();
    save(); await saved();
    expect(upserts()).toHaveLength(2);
    expect(upserts()[1].command.payload.name).toBe('Salsa 2');
  });
  it('N3 leaving inside 10 s still sends', async () => {
    const r = await created();
    await type('Salsa 1');
    // S2.8 B2: the first hide sends (the gap counts from hidden-tab sends only); the next one inside 10 s is held back
    await hide();
    await waitFor(() => expect(upserts()).toHaveLength(1), { timeout: 500 });
    await type('Salsa 2');
    await hide();
    await pause(100);
    expect(upserts()).toHaveLength(1);
    r.unmount();
    await waitFor(() => expect(upserts()).toHaveLength(2));
    expect(upserts()[1].command.payload.name).toBe('Salsa 2');
  });
  it('N3 page unload (pagehide, not kept in cache) inside 10 s still sends', async () => {
    await created();
    await type('Salsa 1');
    act(() => { window.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: false })); });
    await waitFor(() => expect(upserts()).toHaveLength(1), { timeout: 300 });
    expect(upserts()[0].command.payload.name).toBe('Salsa 1');
  });
  it('typed input kept on every refusal: early create, hidden-tab sync, Save', async () => {
    reply = (n) => (n === 1 || n === 3 ? { message: 'permission_denied: daily edit cap reached' } : null);
    at(FORM);
    await type('Salsa Sunday');
    await screen.findByTestId('p3-new-early-refused');
    expect(name()).toBe('Salsa Sunday');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await sid();
    await type('Salsa Sunday Social');
    skew += 10_000;
    await hide();
    await screen.findByTestId('p3-new-early-refused');
    expect(name()).toBe('Salsa Sunday Social');
    reply = () => ({ message: 'permission_denied: daily edit cap reached' });
    save();
    await screen.findByTestId('p3-new-partial-left');
    // the draft exists: the partial card offers Try again; the typing is still kept in this tab
    expect(window.sessionStorage.getItem('p3-create-draft')).toContain('Salsa Sunday Social');
  });
});

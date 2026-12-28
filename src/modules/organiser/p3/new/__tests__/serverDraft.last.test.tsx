// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

// S2.8 (review 2975-r1 B1, B2, N1, N3): the last holes before organiserDraftV2 goes ON, on the real CreateFlow and on the hook.
const rpc = vi.hoisted(() => vi.fn());
const sw = vi.hoisted(() => ({ on: true }));
const city = vi.hoisted(() => ({ fails: false }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false, isPending: false, isError: false }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  return { flags: new Proxy(real.flags, { get: (t, k) => (k === 'organiserDraftV2' ? sw.on : t[k as string]) }) };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-11-02' }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: async () => 'https://img.example/cover.jpg' }));
// a venue city name resolves to cv; `city.fails`: the lookup fails (the real resolver then gives null)
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async (i: { venueCityName: string | null }) => (i.venueCityName && !city.fails ? 'cv' : null) }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));

import CreateFlow from '../CreateFlow';
import { P3_BASE, P3_PATHS } from '../../shell/paths';
import { blankCreate, withFirstDate } from '../model';
import { useCreateSave } from '../useCreateSave';
import { rawWorkspace } from '../../../events/__tests__/fixtures';

type Env = { target_id: string; idempotency_key: string; expected_version?: number; command: { kind: string; payload: Record<string, unknown> } };
let landed = 0;
let readFails = false;
let sent: Env[] = [];
let reply: (n: number) => { message: string } | 'lost' | null = () => null;
let skew = 0;
const realNow = Date.now.bind(Date);

beforeEach(() => {
  sw.on = true; city.fails = false; landed = 0; readFails = false; sent = []; reply = () => null; skew = 0;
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

const stored = () => JSON.parse(window.sessionStorage.getItem('p3-create-draft')!);
const restore = (patch: Record<string, unknown>) => window.sessionStorage.setItem('p3-create-draft', JSON.stringify({ ...stored(), ...patch }));
const live = (e: Env) => e.command.kind === 'series.set_lifecycle';

describe('S2.8 (review 2975-r1): B1, B2, N1, N3, refusals', () => {
  it('B1 lost create reply then Save then Try again writes the fields', async () => {
    sw.on = false; kept(null);
    // Save's create lands with its reply lost and the read-back fails: nothing is marked created
    reply = (n) => (n === 1 ? 'lost' : n === 2 ? { message: 'permission_denied: series.upsert keys are admin-only' } : null);
    readFails = true;
    at(FORM); await screen.findByTestId('p3-new-name');
    save();
    await screen.findByTestId('p3-new-failed-wrap');
    readFails = false;
    await type('Salsa Sunday Social');
    // the second create is refused (the row exists): read back, the draft exists, its fields are not saved yet
    save();
    await screen.findByTestId('p3-new-partial-left');
    // the partial card stands in for the form; the typing is kept in this tab
    expect(stored().name).toBe('Salsa Sunday Social');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await saved();
    expect(creates()).toHaveLength(2);
    expect(upserts().at(-1)?.command.payload.name).toBe('Salsa Sunday Social');
  });
  it('B2 a change and a hide inside 10 s of the early create sends once', async () => {
    await created();
    await type('Salsa 1');
    await hide();
    await waitFor(() => expect(upserts()).toHaveLength(1), { timeout: 500 });
    expect(upserts()[0].command.payload.name).toBe('Salsa 1');
  });
  it('B2 five hides in 10 s send once', async () => {
    await created();
    for (const v of ['Salsa 1', 'Salsa 2', 'Salsa 3', 'Salsa 4', 'Salsa 5']) { await type(v); await hide(); await pause(100); }
    expect(upserts()).toHaveLength(1);
    expect(upserts()[0].command.payload.name).toBe('Salsa 1');
  });
  it('N1 the Venue city lookup fails, then recovers on the next send', async () => {
    city.fails = true; kept(VENUE);
    at(FORM); await sid();
    expect('default_city_id' in creates()[0].command.payload).toBe(false);
    city.fails = false;
    await type('Salsa B');
    await hide();
    await waitFor(() => expect(upserts()).toHaveLength(1), { timeout: 500 });
    expect(upserts()[0].command.payload).toMatchObject({ default_venue_id: 'v1', default_city_id: 'cv' });
  });
  it('N1 Save with Go live and no city for the Venue stops before go live with the card; Try again writes the city then goes live', async () => {
    sw.on = false;
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[FORM]}>{children}<Where /></MemoryRouter></QueryClientProvider>
    );
    const org = { id: 'org1', name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] };
    // ready to go live: name, Venue, first date, timed sessions, how to pay, a flyer
    const d = withFirstDate({ ...blankCreate('one_date', SID), name: 'Salsa Sunday', venue: VENUE }, '2026-11-07');
    const draft = { ...d, sessions: d.sessions.map((s) => ({ ...s, start: '21:00', end: '23:00' })), pay: ['door'] as typeof d.pay };
    const flyer = new File(['x'], 'f.jpg', { type: 'image/jpeg' });
    const { result } = renderHook(() => useCreateSave({ draft, cover: flyer, organiser: org as never, today: '2026-11-02' }), { wrapper });
    city.fails = true;
    await act(async () => { await result.current.run(true); });
    expect(result.current.state).toMatchObject({ s: 'partial', left: ['live'] });
    expect(sent.filter(live)).toHaveLength(0);
    city.fails = false;
    await act(async () => { await result.current.retry(); });
    expect(where()).toMatch(/^\/account\/p3\/events\//);
    expect(upserts().at(-1)?.command.payload).toMatchObject({ default_venue_id: 'v1', default_city_id: 'cv' });
    expect(sent.at(-1) && live(sent.at(-1)!)).toBe(true);
  });
  it('N3 lost reply then field emptied then the next send carries the empty key', async () => {
    const first = await created();
    const link = where();
    first.unmount();
    // a description added; its send (and the leave flush) lands with the reply lost
    restore({ description: 'Bring shoes' });
    reply = () => 'lost';
    const second = at(link);
    await waitFor(() => expect(upserts()).toHaveLength(1), { timeout: 2000 });
    expect(upserts()[0].command.payload.default_description).toBe('Bring shoes');
    await pause(50);
    second.unmount();
    await pause(50);
    reply = () => null;
    restore({ description: '' });
    const n = upserts().length;
    at(link);
    await waitFor(() => expect(upserts().length).toBeGreaterThan(n), { timeout: 2000 });
    expect(upserts().at(-1)?.command.payload).toHaveProperty('default_description', null);
  });
  it('typed input kept on every refusal: Save create, hidden-tab sync, Try again', async () => {
    reply = (n) => (n >= 2 ? { message: 'permission_denied: daily edit cap reached' } : null);
    await created();
    await type('Salsa Sunday Social');
    await hide();
    await screen.findByTestId('p3-new-early-refused');
    expect(name()).toBe('Salsa Sunday Social');
    save();
    await screen.findByTestId('p3-new-partial-left');
    // the partial card stands in for the form; the typing is kept in this tab
    expect(stored().name).toBe('Salsa Sunday Social');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await pause(100);
    expect(stored().name).toBe('Salsa Sunday Social');
  });
});

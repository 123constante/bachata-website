// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// S2.6 (review 2964-r1 B3, N1, S1-S4): the early draft's sync timing and payload on the real CreateFlow; one test per failure-list line.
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
// the venue's city name resolves to cv; with no venue name, the organiser page's city (the real fallback)
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async (i: { venueCityName: string | null; organiserCityId: string | null }) => (i.venueCityName ? 'cv' : i.organiserCityId) }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));

import CreateFlow from '../CreateFlow';
import { P3_BASE, P3_PATHS } from '../../shell/paths';
import { blankCreate, type CreateDraft } from '../model';
import { rawWorkspace } from '../../../events/__tests__/fixtures';

type Env = { target_id: string; idempotency_key: string; expected_version?: number; command: { kind: string; payload: Record<string, unknown> } };
let landed = 0;
let sent: Env[] = [];
let hold: Promise<void> | null = null;
let reply: (n: number) => { message: string } | 'lost' | null = () => null;

beforeEach(() => {
  sw.on = true; hold = null; landed = 0; sent = []; reply = () => null;
  try { window.sessionStorage.clear(); } catch { /* none */ }
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, args: { p_envelope?: Env; p_series_id?: string }) => {
    if (fn === 'organiser_home_v1') return { data: { today: '2026-11-02', organisers: [{ id: 'org1', name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] }] }, error: null };
    if (fn === 'admin_event_workspace_p5') return landed ? { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version: landed }, []), error: null } : { data: null, error: { message: 'not found' } };
    if (fn !== 'series_command_p5') return { data: [], error: null };
    if (hold) await hold;
    sent.push(args.p_envelope!);
    const r = reply(sent.length);
    if (r === 'lost') { landed += 1; throw new TypeError('Failed to fetch'); }
    if (r) return { data: null, error: { code: 'P0001', ...r } };
    return { data: { ok: true, new_version: (landed += 1) }, error: null };
  });
});
// S2.7 N3: a hidden-tab send waits 10 s after the last send, so each simulated hide (and page hide) is 10 s later
let skew = 0;
const realNow = Date.now.bind(Date);
beforeEach(() => { skew = 0; vi.spyOn(Date, 'now').mockImplementation(() => realNow() + skew); });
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
const where = () => screen.getByTestId('where').textContent ?? '';
const isCreate = (e: Env) => Array.isArray(e.command.payload[['organiser', 'ids'].join('_')]);
const upserts = () => sent.filter((e) => e.command.kind === 'series.upsert' && !isCreate(e));
const type = async (v: string) => fireEvent.change(await screen.findByTestId('p3-new-name'), { target: { value: v } });
const pause = (ms: number) => act(() => new Promise((r) => setTimeout(r, ms)));
const name = () => (screen.getByTestId('p3-new-name') as HTMLInputElement).value;
const vis = (value: string) => Object.defineProperty(document, 'visibilityState', { value, configurable: true });
const hide = () => act(() => { skew += 10_000; vis('hidden'); document.dispatchEvent(new Event('visibilitychange')); vis('visible'); });
const created = async () => {
  const r = at(FORM);
  await type('Salsa Sunday');
  await waitFor(() => expect(where()).toContain('sid='), { timeout: 2000 });
  return r;
};
/** A reload after the early create (S2.2b resume): the first sync goes about 800 ms after the form opens. */
const seed = (over: Partial<CreateDraft>, keys: string[]) => {
  landed = 1;
  window.sessionStorage.setItem('p3-create-draft', JSON.stringify({ ...blankCreate('one_date', SID), name: 'Salsa Sunday', created: true, ...over }));
  window.sessionStorage.setItem('p3-create-draft:early', JSON.stringify({ seriesId: SID, keys: ['name', 'format', 'timezone', ...keys], sent: 'old' }));
  return at(`${FORM}&sid=${SID}`);
};
const VENUE = { id: 'v1', name: 'The Hall', place: 'Soho', cityName: 'London' };

describe('S2.6 B3 / N1: when the sync goes', () => {
  it('sync fires on hidden tab (and on pagehide)', async () => {
    await created();
    await type('Salsa Sunday Social');
    await hide();
    // well before the old 800 ms timer: it is the hidden tab that sends
    await waitFor(() => expect(upserts()).toHaveLength(1), { timeout: 300 });
    expect(upserts()[0].command.payload.name).toBe('Salsa Sunday Social');
    await type('Salsa Sunday Socials');
    act(() => { skew += 10_000; window.dispatchEvent(new Event('pagehide')); });
    await waitFor(() => expect(upserts()).toHaveLength(2), { timeout: 300 });
  });

  it('sync fires on unmount, once (Back within the old 0.8 s)', async () => {
    const r = await created();
    await type('Salsa Sunday Social');
    r.unmount();
    await waitFor(() => expect(upserts()).toHaveLength(1));
    await pause(1200);
    expect(upserts()).toHaveLength(1);
    expect(upserts()[0].command.payload.name).toBe('Salsa Sunday Social');
  });

  it('no second sync inside 60 s while typing', async () => {
    await created();
    for (const v of ['Salsa S', 'Salsa So', 'Salsa Soc']) { await type(v); await pause(1000); }
    expect(upserts()).toHaveLength(0);
    await hide();
    await waitFor(() => expect(upserts()).toHaveLength(1));
    await type('Salsa Social');
    await pause(1500);
    expect(upserts()).toHaveLength(1);
  });

  it('Save sends even inside the 60 s', async () => {
    await created();
    await type('Salsa Sunday Social');
    fireEvent.click(screen.getByTestId('p3-new-save-draft'));
    await waitFor(() => expect(where()).toMatch(/^\/account\/p3\/events\//));
    expect(upserts()).toHaveLength(1);
    expect(upserts()[0].command.payload.name).toBe('Salsa Sunday Social');
  });

  it('B82 Cancel on a saved draft: no "not saved" sheet, all of it is sent, back to My events', async () => {
    await created();
    await type('Salsa Monday');
    fireEvent.click(screen.getByTestId('p3-new-cancel'));
    expect(screen.queryByTestId('p3-new-leave-discard')).toBeNull();
    await waitFor(() => expect(where()).toBe(P3_PATHS.events));
    expect(sent.some((e) => e.command.payload.name === 'Salsa Monday')).toBe(true);
    expect(sent.some((e) => e.command.kind === 'series.set_program')).toBe(true);
  });

  it('switch OFF sends nothing before Save (unchanged), hidden or left', async () => {
    sw.on = false;
    const r = at(FORM);
    await type('Salsa Sunday');
    await pause(1200);
    await hide();
    r.unmount();
    await pause(300);
    expect(sent).toHaveLength(0);
  });

  it('row problem blocks the sync: hidden and left send nothing', async () => {
    const r = seed({ firstDate: '2026-01-01', description: 'Bring shoes' }, []);
    await screen.findByTestId('p3-new-name');
    await pause(1200);
    await hide();
    r.unmount();
    await pause(300);
    expect(sent).toHaveLength(0);
  });
});

describe('S2.6 S1-S4: what the sync sends', () => {
  it('S1 lost reply then value put back still sends', async () => {
    reply = (n) => (n === 2 ? 'lost' : null);
    await created();
    await type('Salsa B');
    await hide();
    await waitFor(() => expect(upserts()).toHaveLength(1));
    await type('Salsa Sunday');
    fireEvent.click(await screen.findByTestId('p3-new-save-draft'));
    await waitFor(() => expect(where()).toMatch(/^\/account\/p3\/events\//));
    expect(upserts().at(-1)?.command.payload.name).toBe('Salsa Sunday');
  });

  it('S2 change during a send then Save: sends once, the same payload never twice', async () => {
    await created();
    let release = () => {};
    hold = new Promise((res) => (release = res));
    // a sync in flight (held), then a change queues another (hidden tab now; the 800 ms timer before the fix)
    await type('Salsa X');
    await hide();
    await pause(900);
    await type('Salsa Y');
    await hide();
    await pause(900);
    fireEvent.click(screen.getByTestId('p3-new-save-draft'));
    await pause(50);
    hold = null;
    release();
    await waitFor(() => expect(where()).toMatch(/^\/account\/p3\/events\//));
    const sigs = upserts().map((e) => JSON.stringify([e.command.payload, e.expected_version]));
    expect(new Set(sigs).size).toBe(sigs.length);
    expect(upserts().filter((e) => e.command.payload.name === 'Salsa Y')).toHaveLength(1);
    expect(screen.queryByTestId('p3-new-partial-left')).toBeNull();
  });

  it('S3 city emptied leaves the key out, never null', async () => {
    seed({ venue: null }, ['default_venue_id', 'default_city_id']);
    await waitFor(() => expect(upserts()).toHaveLength(1), { timeout: 2000 });
    const p = upserts()[0].command.payload;
    expect(p.default_venue_id).toBeNull();
    expect('default_city_id' in p).toBe(false);
  });

  it('S4 page city and no venue: the early create leaves the city out', async () => {
    await created();
    const c = sent.find(isCreate)!;
    expect('default_city_id' in c.command.payload).toBe(false);
    expect('default_venue_id' in c.command.payload).toBe(false);
  });

  it('S4 with a venue: the city goes with it, and it is the venue\'s city', async () => {
    seed({ venue: VENUE }, []);
    await waitFor(() => expect(upserts()).toHaveLength(1), { timeout: 2000 });
    expect(upserts()[0].command.payload).toMatchObject({ default_venue_id: 'v1', default_city_id: 'cv' });
  });

  it('typed input is kept on every refusal (hidden-tab sync refused)', async () => {
    reply = (n) => (n === 2 ? { message: 'permission_denied: daily edit cap reached' } : null);
    await created();
    await type('Salsa Sunday Social');
    await hide();
    await screen.findByTestId('p3-new-early-refused');
    expect(name()).toBe('Salsa Sunday Social');
  });
});

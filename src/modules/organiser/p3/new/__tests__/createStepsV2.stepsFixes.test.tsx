// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// S2.12: the holes the S2.11 review found on the 4-step create (F1 Back keeps sid, F2 landed keeps the step, F3 early card, F4 pins).
const rpc = vi.hoisted(() => vi.fn());
const sw = vi.hoisted(() => ({ on: true }));
const srv = vi.hoisted(() => ({ delay: 0, refuse: 0, offline: 0 }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false, isPending: false, isError: false }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  return { flags: new Proxy(real.flags, { get: (t, k) => (k === 'organiserDraftV2' ? sw.on : k === 'organiserLookCreate' ? true : t[k as string]) }) };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-11-02' }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: vi.fn() }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async () => 'c1' }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));

import CreateFlow from '../CreateFlow';
import { P3_BASE, P3_PATHS } from '../../shell/paths';
import { rawWorkspace } from '../../../events/__tests__/fixtures';
import { blankCreate, DRAFT_STORE_KEY } from '../model';
import { EARLY_STORE_KEY } from '../useCreateSave';

type Env = { target_id: string; command: { kind: string; payload: Record<string, unknown> } };
let landed = 0;
let sent: Env[] = [];
const isCreate = (e: Env) => Array.isArray(e.command.payload[['organiser', 'ids'].join('_')]);

beforeEach(() => {
  sw.on = true; landed = 0; sent = []; srv.delay = 0; srv.refuse = 0; srv.offline = 0;
  try { window.sessionStorage.clear(); } catch { /* none */ }
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, args: { p_envelope?: Env; p_series_id?: string }) => {
    if (fn === 'organiser_home_v1') return { data: { today: '2026-11-02', organisers: [{ id: 'org1', name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] }] }, error: null };
    if (fn === 'admin_event_workspace_p5') return landed ? { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version: landed }, []), error: null } : { data: null, error: { message: 'not found' } };
    if (fn !== 'series_command_p5') return { data: [], error: null };
    const env = args.p_envelope!;
    sent.push(env);
    if (isCreate(env) && srv.offline > 0) { srv.offline -= 1; throw new TypeError('Failed to fetch'); }
    if (isCreate(env) && srv.refuse > 0) { srv.refuse -= 1; return { data: null, error: { message: 'You have too many open events.' } }; }
    if (srv.delay) await new Promise((r) => setTimeout(r, srv.delay));
    return { data: { ok: true, new_version: (landed += 1) }, error: null };
  });
});
afterEach(() => { cleanup(); });

function Where() { const { pathname, search } = useLocation(); return <output data-testid="where">{pathname + search}</output>; }
const at = (path: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}>
      <Routes><Route path={`${P3_BASE}/create`} element={<CreateFlow />} /><Route path="*" element={<span />} /></Routes>
      <Where />
    </MemoryRouter>
  </QueryClientProvider>,
);
const FORM = `${P3_PATHS.createStep('form', 'one_date', null)}&step=2`;
const where = () => screen.getByTestId('where').textContent ?? '';
const creates = () => sent.filter(isCreate);
const upserts = () => sent.filter((e) => !isCreate(e));
const type = async (v: string) => fireEvent.change(await screen.findByTestId('p3-new-name'), { target: { value: v } });
const date = async (v: string) => fireEvent.change(await screen.findByTestId('p3-new-first'), { target: { value: v } });
const pause = (ms: number) => act(() => new Promise((r) => setTimeout(r, ms)));
const name = () => (screen.getByTestId('p3-new-name') as HTMLInputElement).value;
const next = () => fireEvent.click(screen.getByTestId('p3-steps-next'));

describe('S2.12 F1: Back between steps keeps the draft id', () => {
  it('switch ON: Next, Back, reload keeps the name and makes one create', async () => {
    const first = at(FORM);
    await type('Salsa Sunday');
    await date('2026-12-05');
    await waitFor(() => expect(where()).toContain('sid='), { timeout: 2000 });
    next();
    await screen.findByTestId('p3-steps-tickets');
    expect(screen.getByTestId('org-back').getAttribute('href')).toContain('sid=');
    fireEvent.click(screen.getByTestId('org-back'));
    await screen.findByTestId('p3-steps-details');
    expect(where()).toContain('step=2');
    expect(where()).toContain('sid=');
    const link = where();
    first.unmount();
    at(link);
    await screen.findByTestId('p3-steps-details');
    expect(name()).toBe('Salsa Sunday');
    await type('Salsa Sunday');
    await pause(1200);
    expect(creates()).toHaveLength(1);
  });

  it('switch OFF: the Back link is as on main (no sid, nothing sent)', async () => {
    sw.on = false;
    at(FORM);
    await type('Salsa Sunday');
    await date('2026-12-05');
    next();
    await screen.findByTestId('p3-steps-tickets');
    expect(screen.getByTestId('org-back').getAttribute('href')).toBe(`${P3_PATHS.createStep('form', 'one_date', null)}&step=2`);
    await pause(1000);
    expect(sent).toHaveLength(0);
  });
});

describe('S2.12 F2: Next tapped before the create reply arrives', () => {
  it('the link stays on step 3 and gains sid', async () => {
    srv.delay = 600;
    at(FORM);
    await date('2026-12-05');
    await type('Salsa Sunday');
    await pause(900);
    next();
    await screen.findByTestId('p3-steps-tickets');
    await waitFor(() => expect(where()).toContain('sid='), { timeout: 2000 });
    expect(where()).toContain('step=3');
    expect(screen.getByTestId('p3-steps-tickets')).toBeTruthy();
    expect(creates()).toHaveLength(1);
  });
});

describe('S2.12 F3: the early-refused card on the 4-step screen', () => {
  it('a refused early create shows the card; Try again sends the create again and clears it', async () => {
    srv.refuse = 1;
    at(FORM);
    await type('Salsa Sunday');
    await screen.findByTestId('p3-new-early-error', {}, { timeout: 2000 });
    expect(screen.getByTestId('p3-new-early-text').textContent).toBeTruthy();
    expect(name()).toBe('Salsa Sunday');
    expect(creates()).toHaveLength(1);
    fireEvent.click(within(screen.getByTestId('p3-new-early-refused')).getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.queryByTestId('p3-new-early-refused')).toBeNull(), { timeout: 2000 });
    expect(creates()).toHaveLength(2);
    await waitFor(() => expect(where()).toContain('sid='));
    expect(name()).toBe('Salsa Sunday');
  });

  it('no signal shows the no-signal banner with Try again', async () => {
    srv.offline = 1;
    at(FORM);
    await type('Salsa Sunday');
    await screen.findByTestId('p3-new-early-offline', {}, { timeout: 2000 });
    expect(within(screen.getByTestId('p3-new-early-refused')).getByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(name()).toBe('Salsa Sunday');
  });
});

describe('S2.12 F4: resume reaches the save hook; the landed-id rule', () => {
  it('after a reload a changed field goes as an upsert and Save sends no second create', async () => {
    const first = at(FORM);
    await type('Salsa Sunday');
    await date('2026-12-05');
    await waitFor(() => expect(where()).toContain('sid='), { timeout: 2000 });
    const link = where();
    first.unmount();
    sent = [];
    at(link);
    await screen.findByTestId('p3-steps-details');
    await type('Salsa Sunday Late');
    await waitFor(() => expect(upserts().length).toBeGreaterThan(0), { timeout: 3000 });
    expect(creates()).toHaveLength(0);
    next();
    await screen.findByTestId('p3-steps-tickets');
    next();
    fireEvent.click(await screen.findByTestId('p3-new-save-draft'));
    await waitFor(() => expect(where()).not.toContain('/create'), { timeout: 3000 });
    expect(creates()).toHaveLength(0);
  });

  it('a stored created draft whose id differs from the link starts blank', async () => {
    const stored = { ...blankCreate('one_date'), name: 'Old Night', created: true };
    window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify(stored));
    window.sessionStorage.setItem(EARLY_STORE_KEY, JSON.stringify({ seriesId: stored.seriesId, keys: ['name'], sent: null }));
    at(`${FORM}&sid=someone-else`);
    await screen.findByTestId('p3-steps-details');
    expect(name()).toBe('');
  });
});

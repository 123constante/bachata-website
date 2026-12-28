// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// S2.13: text typed just before the page closes reaches the server (keepalive send), and sid stays on the link on two
// more routes (R1 re-tap the same kind at step 1, R2 the second phone back at step 2).
const rpc = vi.hoisted(() => vi.fn());
const sw = vi.hoisted(() => ({ on: true, expIn: 3600 }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false, isPending: false, isError: false }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  return { flags: new Proxy(real.flags, { get: (t, k) => (k === 'organiserDraftV2' ? sw.on : k === 'organiserLookCreate' ? true : t[k as string]) }) };
});
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc, from: vi.fn(), storage: { from: vi.fn() },
    auth: { onAuthStateChange: (cb: (e: string, s: { access_token: string; expires_at: number } | null) => void) => { cb('INITIAL_SESSION', { access_token: 'tok', expires_at: Math.floor(Date.now() / 1000) + sw.expIn }); return { data: { subscription: { unsubscribe: () => undefined } } }; } },
  },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-11-02' }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: vi.fn() }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async () => 'c1' }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));

import CreateFlow from '../CreateFlow';
import { P3_BASE, P3_PATHS } from '../../shell/paths';
import { rawWorkspace } from '../../../events/__tests__/fixtures';

type Env = { target_id: string; command: { kind: string; payload: Record<string, unknown> } };
let landed = 0;
let sent: Env[] = [];
/** The sends that went with fetch keepalive (the closing-page path). */
let kept: { env: Env; init: RequestInit }[] = [];
const isCreate = (e: Env) => Array.isArray(e.command.payload[['organiser', 'ids'].join('_')]);
const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
  kept.push({ env: (JSON.parse(String(init.body)) as { p_envelope: Env }).p_envelope, init });
  return { ok: true, status: 200, json: async () => ({ ok: true, new_version: (landed += 1) }) };
});

beforeEach(() => {
  sw.on = true; sw.expIn = 3600; landed = 0; sent = []; kept = [];
  try { window.sessionStorage.clear(); } catch { /* none */ }
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockClear();
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, args: { p_envelope?: Env; p_series_id?: string }) => {
    if (fn === 'organiser_home_v1') return { data: { today: '2026-11-02', organisers: [{ id: 'org1', name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] }] }, error: null };
    if (fn === 'admin_event_workspace_p5') return landed ? { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version: landed }, []), error: null } : { data: null, error: { message: 'not found' } };
    if (fn !== 'series_command_p5') return { data: [], error: null };
    sent.push(args.p_envelope!);
    return { data: { ok: true, new_version: (landed += 1) }, error: null };
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

function Where() { const { pathname, search } = useLocation(); return <output data-testid="where">{pathname + search}</output>; }
const tree = (body: JSX.Element) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{body}</QueryClientProvider>
);
const routes = <><Routes><Route path={`${P3_BASE}/create`} element={<CreateFlow />} /><Route path="*" element={<span />} /></Routes><Where /></>;
const at = (path: string) => render(tree(<MemoryRouter initialEntries={[path]}>{routes}</MemoryRouter>));
const FORM = `${P3_PATHS.createStep('form', 'one_date', null)}&step=2`;
const where = () => screen.getByTestId('where').textContent ?? '';
const creates = () => sent.filter(isCreate);
const upserts = () => sent.filter((e) => !isCreate(e));
const type = async (v: string) => fireEvent.change(await screen.findByTestId('p3-new-name'), { target: { value: v } });
const date = async (v: string) => fireEvent.change(await screen.findByTestId('p3-new-first'), { target: { value: v } });
const pause = (ms: number) => act(() => new Promise((r) => setTimeout(r, ms)));
/** Only the microtasks of the event's own turn run: a page that is closing gives no later task. */
const sameTurn = () => act(async () => { for (let i = 0; i < 20; i += 1) await Promise.resolve(); });
const name = () => (screen.getByTestId('p3-new-name') as HTMLInputElement).value;
const nameIn = (e: Env) => e.command.payload.name;

async function landedDraft() {
  await type('Salsa Sunday');
  await date('2026-12-05');
  await waitFor(() => expect(where()).toContain('sid='), { timeout: 2000 });
  sent = [];
}

describe('S2.13 Problem 1: text typed just before the page closes', () => {
  it('pagehide (not kept) before the debounce ends: one keepalive sync carrying the new text, in the same turn', async () => {
    at(FORM);
    await landedDraft();
    await type('Salsa Sunday WALK close two');
    act(() => { window.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: false })); });
    await sameTurn();
    expect(kept).toHaveLength(1);
    expect(kept[0].init.keepalive).toBe(true);
    expect(String((kept[0].init.headers as Record<string, string>).Authorization)).toBe('Bearer tok');
    expect(nameIn(kept[0].env)).toBe('Salsa Sunday WALK close two');
    expect(isCreate(kept[0].env)).toBe(false);
    await pause(1200);
    expect(kept.length + upserts().length).toBe(1);
  });

  it('tab hidden before the debounce ends: the same one keepalive sync', async () => {
    at(FORM);
    await landedDraft();
    await type('Salsa Sunday hidden');
    const vis = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    await sameTurn();
    vis.mockRestore();
    expect(kept).toHaveLength(1);
    expect(kept[0].init.keepalive).toBe(true);
    expect(nameIn(kept[0].env)).toBe('Salsa Sunday hidden');
    await pause(1200);
    expect(kept.length + upserts().length).toBe(1);
  });

  it('a token about to expire takes the normal send (it refreshes the token first), still one sync', async () => {
    sw.expIn = 30;
    at(FORM);
    await landedDraft();
    await type('Salsa Sunday late token');
    act(() => { window.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: false })); });
    await pause(1200);
    expect(kept).toHaveLength(0);
    expect(upserts()).toHaveLength(1);
    expect(nameIn(upserts()[0])).toBe('Salsa Sunday late token');
  });

  it('switch OFF: pagehide sends nothing, as on main', async () => {
    sw.on = false;
    at(FORM);
    await type('Salsa Sunday');
    await date('2026-12-05');
    act(() => { window.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: false })); });
    await pause(1000);
    expect(sent).toHaveLength(0);
    expect(kept).toHaveLength(0);
    expect(where()).not.toContain('sid=');
  });
});

describe('S2.13 R1: Back to step 1, then the same kind again', () => {
  it('keeps sid; a reload keeps the name and there is one create in total', async () => {
    const first = at(FORM);
    await type('Salsa Sunday');
    await date('2026-12-05');
    await waitFor(() => expect(where()).toContain('sid='), { timeout: 2000 });
    fireEvent.click(screen.getByTestId('org-back'));
    await screen.findByTestId('p3-new-kind-one_date');
    expect(where()).toContain('sid=');
    fireEvent.click(screen.getByTestId('p3-new-kind-one_date'));
    await screen.findByTestId('p3-steps-details');
    await waitFor(() => expect(where()).toContain('sid='));
    expect(where()).toContain('step=2');
    const link = where();
    first.unmount();
    at(link);
    await screen.findByTestId('p3-steps-details');
    expect(name()).toBe('Salsa Sunday');
    await type('Salsa Sunday');
    await pause(1200);
    expect(creates()).toHaveLength(1);
  });

  it('B80: a DIFFERENT kind keeps what was typed and the same server draft', async () => {
    at(FORM);
    await type('Salsa Sunday');
    await date('2026-12-05');
    await waitFor(() => expect(where()).toContain('sid='), { timeout: 2000 });
    fireEvent.click(screen.getByTestId('org-back'));
    fireEvent.click(await screen.findByTestId('p3-new-kind-weekly'));
    await waitFor(() => expect(where()).toContain('kind=weekly'));
    await screen.findByTestId('p3-steps-details');
    expect(where()).toContain('sid=');
    expect(name()).toBe('Salsa Sunday');
    await waitFor(() => expect(upserts().some((e) => e.command.payload.format === 'recurring')).toBe(true), { timeout: 3000 });
    expect(creates()).toHaveLength(1);
    expect(new Set(sent.map((e) => e.target_id)).size).toBe(1);
  });

  it('switch OFF: re-tapping the kind gives the link as on main (no sid, nothing sent)', async () => {
    sw.on = false;
    at(FORM);
    await type('Salsa Sunday');
    fireEvent.click(screen.getByTestId('org-back'));
    fireEvent.click(await screen.findByTestId('p3-new-kind-one_date'));
    await screen.findByTestId('p3-steps-details');
    expect(where()).toContain('step=2');
    expect(where()).not.toContain('sid=');
    await pause(1000);
    expect(sent).toHaveLength(0);
  });
});

describe('S2.13 R2: the second phone back at step 2 (create look on, real history)', () => {
  it('goes on to step 1 with sid kept, and a reload keeps the name', async () => {
    vi.stubEnv('VITE_ENABLE_ORGANISER_CREATE_LOOK', 'true');
    window.history.replaceState(null, '', FORM);
    const first = render(tree(<BrowserRouter>{routes}</BrowserRouter>));
    await type('Salsa Sunday');
    await date('2026-12-05');
    await waitFor(() => expect(where()).toContain('sid='), { timeout: 2000 });
    fireEvent.click(screen.getByTestId('p3-steps-next'));
    await screen.findByTestId('p3-steps-tickets');
    act(() => { window.history.back(); });
    await screen.findByTestId('p3-steps-details');
    await waitFor(() => expect(where()).toContain('sid='));
    act(() => { window.history.back(); });
    // P761: a saved draft is guarded on every step, so this press is step 2's previous step, never a dead one or a way out.
    await screen.findByTestId('p3-new-kind-one_date');
    await waitFor(() => expect(window.location.search).toContain('sid='));
    expect(where()).toContain('step=1');
    const link = where();
    first.unmount();
    at(link);
    fireEvent.click(await screen.findByTestId('p3-new-kind-one_date'));
    await screen.findByTestId('p3-steps-details');
    expect(name()).toBe('Salsa Sunday');
    await type('Salsa Sunday');
    await pause(1200);
    expect(creates()).toHaveLength(1);
  });
});

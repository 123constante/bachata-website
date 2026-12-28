// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// S2.11: the 4-step create (organiserLookCreate ON, as in production) turns the early create on with organiserDraftV2, like FormStep.
const rpc = vi.hoisted(() => vi.fn());
const sw = vi.hoisted(() => ({ on: true }));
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

type Env = { target_id: string; command: { kind: string; payload: Record<string, unknown> } };
let landed = 0;
let sent: Env[] = [];

beforeEach(() => {
  sw.on = true; landed = 0; sent = [];
  try { window.sessionStorage.clear(); } catch { /* none */ }
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, args: { p_envelope?: Env; p_series_id?: string }) => {
    if (fn === 'organiser_home_v1') return { data: { today: '2026-11-02', organisers: [{ id: 'org1', name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] }] }, error: null };
    if (fn === 'admin_event_workspace_p5') return landed ? { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version: landed }, []), error: null } : { data: null, error: { message: 'not found' } };
    if (fn !== 'series_command_p5') return { data: [], error: null };
    sent.push(args.p_envelope!);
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
const isCreate = (e: Env) => Array.isArray(e.command.payload[['organiser', 'ids'].join('_')]);
const creates = () => sent.filter(isCreate);
const type = async (v: string) => fireEvent.change(await screen.findByTestId('p3-new-name'), { target: { value: v } });
const pause = (ms: number) => act(() => new Promise((r) => setTimeout(r, ms)));
const name = () => (screen.getByTestId('p3-new-name') as HTMLInputElement).value;

describe('S2.11 the 4-step create and the early draft', () => {
  it('switch ON: one create goes before any Save tap, the step stays in the link', async () => {
    at(FORM);
    await screen.findByTestId('p3-steps-details');
    await type('Salsa Sunday');
    await waitFor(() => expect(creates()).toHaveLength(1), { timeout: 2000 });
    await waitFor(() => expect(where()).toContain('sid='));
    expect(where()).toContain('step=2');
    expect(screen.getByTestId('p3-steps-details')).toBeTruthy();
    await pause(1000);
    expect(creates()).toHaveLength(1);
  });

  it('switch ON: a reload resumes the early draft (no second create, typed text kept)', async () => {
    const first = at(FORM);
    await type('Salsa Sunday');
    await waitFor(() => expect(where()).toContain('sid='), { timeout: 2000 });
    const link = where();
    first.unmount();
    expect(creates()).toHaveLength(1);
    at(link);
    await pause(1200);
    expect(screen.getByTestId('p3-steps-details')).toBeTruthy();
    expect(name()).toBe('Salsa Sunday');
    expect(creates()).toHaveLength(1);
  });

  it('switch OFF: nothing is sent before Save (as today)', async () => {
    sw.on = false;
    at(FORM);
    await type('Salsa Sunday');
    await pause(1500);
    expect(sent).toHaveLength(0);
    expect(where()).not.toContain('sid=');
  });
});

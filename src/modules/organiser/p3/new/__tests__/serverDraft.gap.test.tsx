// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

// S2.9 (review 2976-r1 F1, F2): a hide that sends nothing starts no gap; a lost create's keys are cleared on Try again.
const rpc = vi.hoisted(() => vi.fn());
const sw = vi.hoisted(() => ({ on: true }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  return { flags: new Proxy(real.flags, { get: (t, k) => (k === 'organiserDraftV2' ? sw.on : t[k as string]) }) };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-11-02' }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: async () => 'https://img.example/cover.jpg' }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async (i: { venueCityName: string | null }) => (i.venueCityName ? 'cv' : null) }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));

import CreateFlow from '../CreateFlow';
import { P3_BASE, P3_PATHS } from '../../shell/paths';
import { blankCreate } from '../model';
import { useCreateSave } from '../useCreateSave';
import { rawWorkspace } from '../../../events/__tests__/fixtures';

type Env = { target_id: string; idempotency_key: string; expected_version?: number; command: { kind: string; payload: Record<string, unknown> } };
let landed = 0;
let readFails = false;
let sent: Env[] = [];
let reply: (n: number) => { message: string } | 'lost' | null = () => null;

beforeEach(() => {
  sw.on = true; landed = 0; readFails = false; sent = []; reply = () => null;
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
afterEach(() => { cleanup(); });

function Where() { const { pathname, search } = useLocation(); return <output data-testid="where">{pathname + search}</output>; }
const FORM = P3_PATHS.createStep('form', 'one_date', null);
const SID = '0b0b0b0b-1111-4222-8333-444455556666';
const where = () => screen.getByTestId('where').textContent ?? '';
const isCreate = (e: Env) => Array.isArray(e.command.payload[['organiser', 'ids'].join('_')]);
const creates = () => sent.filter(isCreate);
const upserts = () => sent.filter((e) => e.command.kind === 'series.upsert' && !isCreate(e));
const type = async (v: string) => fireEvent.change(await screen.findByTestId('p3-new-name'), { target: { value: v } });
const pause = (ms: number) => act(() => new Promise((r) => setTimeout(r, ms)));
const vis = (value: string) => Object.defineProperty(document, 'visibilityState', { value, configurable: true });
const hide = () => act(() => { vis('hidden'); document.dispatchEvent(new Event('visibilitychange')); vis('visible'); });
const created = async () => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[FORM]}>
        <Routes><Route path={`${P3_BASE}/create`} element={<CreateFlow />} /><Route path="*" element={<span />} /></Routes>
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await type('Salsa Sunday');
  await waitFor(() => expect(where()).toContain('sid='), { timeout: 2000 });
};

describe('S2.9 (review 2976-r1): F1 hide gap, F2 lost create keys', () => {
  it('F1 a hide that sent nothing starts no gap: the next hide inside 10 s sends', async () => {
    await created();
    await hide();
    await pause(50);
    expect(upserts()).toHaveLength(0);
    await type('Salsa 1');
    await hide();
    await waitFor(() => expect(upserts()).toHaveLength(1), { timeout: 500 });
    expect(upserts()[0].command.payload.name).toBe('Salsa 1');
  });
  it('F1 a hide that sent still holds back the next hide for 10 s', async () => {
    await created();
    await type('Salsa 1');
    await hide();
    await waitFor(() => expect(upserts()).toHaveLength(1), { timeout: 500 });
    await type('Salsa 2');
    await hide();
    await pause(100);
    expect(upserts()).toHaveLength(1);
  });
  it('F2 lost create reply, description emptied, Try again sends the description as emptied', async () => {
    sw.on = false;
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[FORM]}>{children}<Where /></MemoryRouter></QueryClientProvider>
    );
    const org = { id: 'org1', name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] };
    const first = { ...blankCreate('one_date', SID), name: 'Salsa Sunday', description: 'Bring shoes' };
    // the create lands with its reply lost and the read-back fails; the second create is refused (the row exists)
    reply = (n) => (n === 1 ? 'lost' : n === 2 ? { message: 'permission_denied: series.upsert keys are admin-only' } : null);
    readFails = true;
    const { result, rerender } = renderHook(({ draft }) => useCreateSave({ draft, cover: null, organiser: org as never, today: '2026-11-02' }), { wrapper, initialProps: { draft: first } });
    await act(async () => { await result.current.run(false); });
    expect(result.current.state).toMatchObject({ s: 'failed' });
    expect(creates()[0].command.payload.default_description).toBe('Bring shoes');
    readFails = false;
    rerender({ draft: { ...first, description: '' } });
    await act(async () => { await result.current.run(false); });
    expect(result.current.state).toMatchObject({ s: 'partial' });
    await act(async () => { await result.current.retry(); });
    expect(where()).toMatch(/^\/account\/p3\/events\//);
    expect(creates()).toHaveLength(2);
    expect(upserts().at(-1)?.command.payload).toHaveProperty('default_description', null);
  });
});

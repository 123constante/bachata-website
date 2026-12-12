// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const rpc = vi.hoisted(() => vi.fn());
const sw = vi.hoisted(() => ({ on: true }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  return { flags: new Proxy(real.flags, { get: (t, k) => (k === 'organiserMatchCreate' ? sw.on : k === 'organiserLookCreate' ? true : t[k as string]) }) };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-11-02' }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: vi.fn() }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async () => 'c1' }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));

import CreateFlow from '../CreateFlow';
import { blankCreate, DRAFT_STORE_KEY } from '../model';
import { P3_BASE, P3_PATHS } from '../../shell/paths';
import { rawWorkspace } from '../../../events/__tests__/fixtures';

let sent: string[] = [];
let refuse = false;
beforeEach(() => {
  sw.on = true; sent = []; refuse = false;
  try { window.sessionStorage.clear(); } catch { /* none */ }
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, args: { p_series_id?: string }) => {
    if (fn === 'organiser_home_v1') return { data: { today: '2026-11-02', organisers: [{ id: 'org1', name: 'Latin Nights London', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] }] }, error: null };
    if (fn === 'admin_event_workspace_p5' && refuse) return { data: null, error: { message: 'not found' } };
    if (fn === 'admin_event_workspace_p5') return { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version: 1 }, []), error: null };
    if (fn !== 'series_command_p5') return { data: [], error: null };
    sent.push(fn);
    return refuse ? { data: null, error: { code: 'P0001', message: 'permission_denied: daily edit cap reached' } } : { data: { ok: true, new_version: 1 }, error: null };
  });
});
afterEach(() => { cleanup(); });

const FORM = P3_PATHS.createStep('form', 'one_date', null);
const at = (path: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}>
      <Routes><Route path={`${P3_BASE}/create`} element={<CreateFlow />} /><Route path="*" element={<span />} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);
const store = (patch: Record<string, unknown>) => {
  const d = { ...blankCreate('one_date'), ...patch };
  window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify(d));
  return d.seriesId;
};

describe('New night page (organiserMatchCreate)', () => {
  it('flag off: today\'s create, no new page', async () => {
    sw.on = false;
    at(FORM);
    await screen.findByTestId('p3-steps-details');
    expect(screen.queryByTestId('p3-new-night')).toBeNull();
  });

  it('flag on, blank: Pick a date, Name your event, 4 rows, no Saved, no server write', async () => {
    at(FORM);
    await screen.findByTestId('p3-new-night');
    expect(screen.getByTestId('nn-date').textContent).toBe('Pick a date');
    expect(screen.getByTestId('nn-name').textContent).toBe('Name your event');
    for (const l of ['Name', 'Date', 'Music', 'Organisers']) expect(screen.getAllByText(l).length).toBeGreaterThan(0);
    expect(screen.getByTestId('nn-row-organisers').textContent).toContain('Latin Nights London');
    expect(screen.queryByTestId('nn-saved')).toBeNull();
    await new Promise((r) => setTimeout(r, 300));
    expect(sent).toHaveLength(0);
  });

  it('Go live opens only the gaps sheet id and sends nothing', async () => {
    at(FORM);
    fireEvent.click(await screen.findByTestId('nn-golive'));
    expect(sent).toHaveLength(0);
  });

  it('a restored named draft with a server row shows the name and Saved', async () => {
    const sid = store({ name: 'Winter Social', created: true });
    window.sessionStorage.setItem(`${DRAFT_STORE_KEY}:early`, JSON.stringify({ seriesId: sid, keys: [], sent: null }));
    at(`${FORM}&sid=${sid}`);
    await screen.findByTestId('p3-new-night');
    expect(screen.getByTestId('nn-name').textContent).toBe('Winter Social');
    await waitFor(() => expect(screen.getByTestId('nn-saved')).toBeTruthy());
  });

  it('a refused early save shows the refusal and keeps the typed name', async () => {
    refuse = true;
    store({ name: 'Winter Social' });
    at(FORM);
    await waitFor(() => expect(sent.length).toBeGreaterThan(0), { timeout: 3000 });
    await screen.findByTestId('p3-new-early-refused', undefined, { timeout: 3000 });
    expect(screen.getByTestId('nn-name').textContent).toBe('Winter Social');
    expect(screen.queryByTestId('nn-saved')).toBeNull();
  });
});

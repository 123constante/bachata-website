// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Env = { target_id: string; expected_version?: number; idempotency_key: string; command: { kind: string; payload: Record<string, unknown> } };
const h = vi.hoisted(() => ({ admin: true, sent: [] as { fn: string; env: Env }[], answer: (_fn: string, _env: Env): { data?: unknown; error?: unknown } | Promise<{ data?: unknown; error?: unknown }> => ({ data: { ok: true, new_version: 8 } }), raw: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc: async (fn: string, args: { p_envelope?: Env }) => {
    if (fn === 'admin_event_workspace_p5') return { data: h.raw, error: null };
    if (fn === 'series_go_live_check_v1') return { data: null, error: { message: 'x' } };
    if (!args?.p_envelope) return { data: [], error: null };
    h.sent.push({ fn, env: args.p_envelope });
    return h.answer(fn, args.p_envelope);
  },
  from: () => ({ select: () => ({ in: async () => ({ data: [], error: null }) }) }),
} }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: h.admin, isPending: false, isError: false }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2027-01-02' }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' }, authStatus: 'ready' }) }));
vi.mock('../../new/adminPicker', async (o) => ({ ...(await o<object>()), fetchPickerRows: async () => [{ id: 'org1', name: 'Demo Crew', lifecycle_status: 'live', is_active: true, avatar_url: null, city_id: null, town: null }] }));
vi.mock('../../../shared/publicVenues', async (o) => ({ ...(await o<object>()), useVenueOptions: () => ({ data: [] }) }));
vi.mock('../../r4/R4FestivalTop', () => ({ R4FestivalTop: () => <p>top</p> }));
vi.mock('../../v2/EditorV2', () => ({ EditorV2: () => <p>old editor</p> }));
vi.mock('../../screens/EventPage', async () => {
  const { useEventWorkspace } = await import('../../../shared/runCommands');
  return { WorkspaceGate: ({ children }: { children: (ws: unknown) => React.ReactNode }) => { const q = useEventWorkspace('s1'); return q.data ? <>{children(q.data)}</> : null; } };
});
import { createSeriesCommand } from '../../../shared/selfServeApi';
import { R4EditorGate } from '../../v2/EditorGate';
import { FestivalNewScreen } from '../FestivalNewScreen';

const PASS = { id: 'a', name: 'Full pass', price: 95, currency: 'GBP', tier: 'Friday', covers_days: ['2027-01-29'] };
const raw = (over: Record<string, unknown> = {}, version = 7) => ({
  series: { series: { id: 's1', name: 'Fest', format: 'festival', lifecycle_status: 'live', version, default_start_date: '2027-01-29', passes: [PASS], ...createSeriesCommand({}, 'org1').payload, gallery: ['g1'], default_ticket_url: 'https://example.com/t', ...over },
    program: [0, 1].map((n) => ({ day: { id: `d${n}`, day_index: n, date_offset_days: n, sort_order: n }, sections: n ? [] : [{ section: { id: 'x', kind: 'classes', sort_order: 0 }, items: [{ item: { id: 'i1', title: 'Footwork', type: 'class', start_time: '11:00:00', end_time: '12:00:00', level_keys: [], room: 'Main', sort_order: 0 }, people: [] }] }] })) },
  occurrences: [{ id: 'o1', occurrence_date: '2027-01-29', lifecycle_status: 'scheduled', version: 1 }], meta: {},
});
const NET = { error: { message: 'TypeError: Failed to fetch', code: '' } };
const CONFLICT = { error: { message: 'version_conflict: expected 7, got 8', code: 'P0001' } };
const show = (at: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[at]}>
      <Routes>
        <Route path="/account/p3/create/festival" element={<FestivalNewScreen />} />
        <Route path="/account/p3/create" element={<p>new event</p>} />
        <Route path="/account/p3/events/:seriesId" element={<R4EditorGate fallback={<p>fallback</p>} />} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>);
const page = (part = '') => show(`/account/p3/events/s1${part ? `?part=${part}` : ''}`);
const tap = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }));
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const kinds = () => h.sent.map((s) => s.env.command.kind);

beforeEach(() => { h.admin = true; h.sent = []; h.raw = raw(); h.answer = () => ({ data: { ok: true, new_version: 8 } }); window.sessionStorage.clear(); });
afterEach(cleanup);

describe('who sees it', () => {
  it('an organiser keeps the old editor and cannot open the new form', async () => {
    h.admin = false;
    page();
    expect(await screen.findByText('old editor')).toBeTruthy();
    expect(screen.queryByText('Programme')).toBeNull();
    cleanup();
    show('/account/p3/create/festival');
    expect(await screen.findByText('new event')).toBeTruthy();
  });
  it('an admin gets the festival page, with its days from the workspace', async () => {
    page();
    expect(await screen.findByText(/Day 2 .* Sat 30 Jan/, {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByText('old editor')).toBeNull();
  });
});

describe('create', () => {
  const fill = async () => {
    await screen.findByRole('option', { name: 'Demo Crew' });
    type('Name', 'Winter Fest'); type('Organiser', 'org1'); type('First day', '2027-01-29'); type('Last day', '2027-01-31');
  };
  it('a double tap makes one festival: a draft and its 3 empty days', async () => {
    show('/account/p3/create/festival');
    await fill();
    const go = screen.getByRole('button', { name: 'Create draft' });
    fireEvent.click(go); fireEvent.click(go);
    await screen.findByText('Programme');
    expect(kinds()).toEqual(['series.upsert', 'series.set_program']);
    expect(h.sent[0].env.command.payload).toMatchObject({ format: 'festival', default_start_date: '2027-01-29', ...createSeriesCommand({}, 'org1').payload });
    expect(h.sent[1].env.expected_version).toBe(8);
    expect(h.sent[1].env.command.payload.days).toHaveLength(3);
  });
  it('no signal: the typing stays, also after a reload, and a retry uses the same id and key', async () => {
    h.answer = () => NET;
    show('/account/p3/create/festival');
    await fill();
    await tap('Create draft');
    expect((await screen.findByRole('alert')).textContent).toMatch(/^Not saved/);
    cleanup();
    h.answer = () => ({ data: { ok: true, new_version: 1 } });
    show('/account/p3/create/festival');
    await screen.findByRole('option', { name: 'Demo Crew' });
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Winter Fest');
    await tap('Try again');
    await screen.findByText('Programme');
    expect([h.sent[1].env.target_id, h.sent[1].env.idempotency_key]).toEqual([h.sent[0].env.target_id, h.sent[0].env.idempotency_key]);
  });
  it('an unsafe ticket link cannot be sent', async () => {
    show('/account/p3/create/festival');
    await fill();
    type(/Ticket link/, 'javascript:alert(1)');
    expect((screen.getByRole('button', { name: 'Create draft' }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('edits', () => {
  it.each([['live', 'occurrence.bulk_shift', { occurrence_ids: ['o1'], shift_days: 7 }], ['draft', 'series.upsert', { name: 'Fest', default_start_date: '2027-02-05' }]])(
    'moving a %s festival sends only the move, never a pass day', async (lifecycle_status, kind, payload) => {
      h.raw = raw({ lifecycle_status });
      page();
      await tap(/Move the first day/);
      type('New first day', '2027-02-05');
      await tap('Move it');
      await waitFor(() => expect(h.sent).toHaveLength(1));
      expect(h.sent[0].env.command).toEqual({ kind, payload });
      expect(JSON.stringify(h.sent)).not.toContain('covers_days');
    });
  it('someone else saved first: what was typed comes back on top of their programme', async () => {
    page('day-0');
    await tap(/Footwork/);
    type(/name|title/i, 'Turns');
    h.answer = () => { h.raw = raw({}, 9); return CONFLICT; };
    await tap(/^Done/);
    await screen.findByText('Not saved. Someone else changed this programme.');
    h.answer = () => ({ data: { ok: true, new_version: 10 } });
    await tap('Load their changes');
    await tap(/^Done/);
    await waitFor(() => expect(h.sent).toHaveLength(2));
    expect(h.sent[1].env.expected_version).toBe(9);
    expect(JSON.stringify(h.sent[1].env.command.payload)).toContain('Turns');
    expect(h.sent[1].env.command.payload.days).toHaveLength(2);
  });
  it('a pass that did not save keeps its typing; Try again is the same command, and every other key stays', async () => {
    page('passes');
    await tap(/Full pass/);
    type('Price', '99');
    h.answer = () => NET;
    await tap('Save');
    await screen.findByText(/^Not saved/);
    expect((screen.getByLabelText('Price') as HTMLInputElement).value).toBe('99');
    h.answer = () => ({ data: { ok: true } });
    await tap('Try again');
    await waitFor(() => expect(h.sent).toHaveLength(2));
    expect(h.sent[1]).toEqual(h.sent[0]);
    expect(h.sent[1].env.command.payload.default_passes).toEqual([{ ...PASS, price: 99 }]);
  });
  it('a copy is one copy, also after a lost answer, and carries the pictures the server leaves out', async () => {
    page();
    await tap(/Copy this festival/);
    type('First day of the new festival', '2028-01-28');
    h.answer = () => NET;
    await tap('Make the copy');
    const again = await screen.findByRole('button', { name: 'Try again' });
    expect((screen.getByLabelText('First day of the new festival') as HTMLInputElement).disabled).toBe(true);
    h.answer = (fn) => ({ data: fn === 'admin_duplicate_event_p5' ? { data: { new_series_id: 'c1' } } : { ok: true } });
    fireEvent.click(again); fireEvent.click(again);
    await screen.findByText(/Copy made/);
    expect(kinds()).toEqual(['series.duplicate', 'series.duplicate', 'series.upsert']);
    expect(h.sent[1]).toEqual(h.sent[0]);
    expect(h.sent[1].env.command.payload).toEqual({ copy_dates: true, shift_days: 364 });
    expect(h.sent[2].env).toMatchObject({ target_id: 'c1', command: { payload: { default_gallery: ['g1'] } } });
  });
  it('an empty ticket link takes it off; the first day cannot be removed and says why', async () => {
    page();
    await tap(/Ticket link/);
    type('Where dancers buy tickets', '');
    await tap('Save');
    await waitFor(() => expect(h.sent[0]?.env.command.payload).toEqual({ name: 'Fest', default_ticket_url: '' }));
    cleanup();
    page('day-0');
    expect((await screen.findByRole('button', { name: 'Remove this day' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/first day cannot be removed/)).toBeTruthy();
  });
});

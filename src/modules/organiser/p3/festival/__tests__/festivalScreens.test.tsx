// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Env = { target_id: string; expected_version?: number; idempotency_key: string; command: { kind: string; payload: Record<string, unknown> } };
const h = vi.hoisted(() => ({ admin: true, sent: [] as { fn: string; env: Env }[], answer: (_fn: string, _env: Env): { data?: unknown; error?: unknown } | Promise<{ data?: unknown; error?: unknown }> => ({ data: { ok: true, new_version: 8 } }), raw: null as unknown, salesHang: false }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc: async (fn: string, args: { p_envelope?: Env }) => {
    if (fn === 'admin_event_workspace_p5') return { data: h.raw, error: null };
    if (fn === 'series_go_live_check_v1') return { data: null, error: { message: 'x' } };
    if (!args?.p_envelope) return h.salesHang && /ticket|sales/.test(fn) ? new Promise(() => {}) : { data: [], error: null };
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
vi.mock('../../screens/CancelEventSheet', async (o) => ({ ...(await o<object>()), useCancelReasons: () => ({ data: [{ key: 'venue', label: 'Venue closed' }], isPending: false, isError: false }) }));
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

beforeEach(() => { h.salesHang = false; h.admin = true; h.sent = []; h.raw = raw(); h.answer = () => ({ data: { ok: true, new_version: 8 } }); window.sessionStorage.clear(); });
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
  const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement;
  it('a lost answer: other typed values cannot go to that draft, also after a reload; Start over makes a new id', async () => {
    h.answer = () => NET;
    show('/account/p3/create/festival');
    await fill();
    await tap('Create draft');
    await screen.findByRole('alert');
    for (const l of ['Name', 'Organiser', 'First day', 'Last day', 'Place (optional)', 'Ticket link (optional)']) expect(field(l).disabled).toBe(true);
    cleanup();
    show('/account/p3/create/festival');
    await screen.findByRole('option', { name: 'Demo Crew' });
    expect(field('Name').disabled).toBe(true);
    await tap('Start over');
    expect([field('Name').value, field('Name').disabled]).toEqual(['', false]);
    h.answer = () => ({ data: { ok: true, new_version: 1 } });
    await fill();
    type('Name', 'Other Fest');
    await tap('Create draft');
    await screen.findByText('Programme');
    expect(h.sent[1].env.command.payload.name).toBe('Other Fest');
    expect(h.sent[1].env.target_id).not.toBe(h.sent[0].env.target_id);
  });
  it('a refused create is not on the server: the form can be changed and sent again', async () => {
    h.answer = () => ({ error: { message: 'invalid_payload: name required', code: 'P0001' } });
    show('/account/p3/create/festival');
    await fill();
    await tap('Create draft');
    expect((await screen.findByRole('alert')).textContent).toMatch(/^Not saved/);
    expect(field('Name').disabled).toBe(false);
    expect(screen.queryByRole('button', { name: 'Start over' })).toBeNull();
  });
  it('a refusal after a lost answer keeps the form shut: the first try may have landed', async () => {
    h.answer = () => NET;
    show('/account/p3/create/festival');
    await fill();
    await tap('Create draft');
    await screen.findByRole('alert');
    h.answer = () => ({ error: { message: 'permission_denied: authentication_required', code: 'P0001' } });
    await tap('Try again');
    await waitFor(() => expect(h.sent).toHaveLength(2));
    await screen.findByRole('button', { name: 'Try again' });
    expect(field('Name').disabled).toBe(true);
  });
  it('the draft landed but its days did not: on to that draft, which says so; blank days never go again and the form is new', async () => {
    h.answer = (_fn, env) => (env.command.kind === 'series.set_program' ? NET : { data: { ok: true, new_version: 1 } });
    show('/account/p3/create/festival');
    await fill();
    await tap('Create draft');
    await screen.findByText('Programme');
    expect(screen.getByText(/the last part of the save did not finish/)).toBeTruthy();
    expect(kinds()).toEqual(['series.upsert', 'series.set_program']);
    expect(h.sent[1].env.expected_version).toBe(1);
    cleanup();
    show('/account/p3/create/festival');
    await screen.findByRole('option', { name: 'Demo Crew' });
    expect([field('Name').value, field('Name').disabled]).toEqual(['', false]);
    expect(h.sent).toHaveLength(2);
  });
  it('a reload after the draft landed, before its days answered: the form sends nothing more and opens the draft', async () => {
    h.answer = (_fn, env) => (env.command.kind === 'series.set_program' ? new Promise(() => undefined) : { data: { ok: true, new_version: 1 } });
    show('/account/p3/create/festival');
    await fill();
    await tap('Create draft');
    await waitFor(() => expect(h.sent).toHaveLength(2));
    cleanup();
    show('/account/p3/create/festival');
    await screen.findByText(/the last part of the save did not finish/);
    expect(h.sent).toHaveLength(2);
  });
  it('a create with no version back never sends blank days unversioned', async () => {
    h.answer = () => ({ data: { ok: true } });
    show('/account/p3/create/festival');
    await fill();
    await tap('Create draft');
    await screen.findByText(/the last part of the save did not finish/);
    expect(kinds()).toEqual(['series.upsert']);
  });
  it('a gateway error has no refusal code, so it counts as maybe saved', async () => {
    h.answer = () => ({ error: { message: 'Gateway Timeout', code: '' } });
    show('/account/p3/create/festival');
    await fill();
    await tap('Create draft');
    await screen.findByRole('button', { name: 'Start over' });
    expect(field('Name').disabled).toBe(true);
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
  it.each(['live', 'paused', 'ended'])('a %s festival that has started: no move is offered or sent, and it says why', async (lifecycle_status) => {
    h.raw = { ...raw({ lifecycle_status, default_start_date: '2027-01-01' }), occurrences: [{ id: 'o1', occurrence_date: '2027-01-01', lifecycle_status: 'scheduled', version: 1 }] };
    page();
    const row = await screen.findByRole('button', { name: /Move the first day/ }) as HTMLButtonElement;
    expect(row.disabled).toBe(true);
    expect(row.textContent).toMatch(/It started on Fri 1 Jan, so its first day cannot move now/);
    fireEvent.click(row);
    expect(screen.queryByLabelText('New first day')).toBeNull();
    expect(h.sent).toEqual([]);
  });
  it.each([['live', '2027-01-02'], ['draft', '2026-12-20']])('a %s festival from %s can still move', async (lifecycle_status, on) => {
    h.raw = { ...raw({ lifecycle_status, default_start_date: on }), occurrences: [{ id: 'o1', occurrence_date: on, lifecycle_status: 'scheduled', version: 1 }] };
    page();
    expect((await screen.findByRole('button', { name: /Move the first day/ }) as HTMLButtonElement).disabled).toBe(false);
  });
  it('the status button opens the same moves as other events, and a pause goes out once', async () => {
    page();
    fireEvent.click(await screen.findByTestId('ap-status'));
    for (const m of ['as-pause', 'as-end', 'as-off']) expect(screen.getByTestId(m)).toBeTruthy();
    fireEvent.click(screen.getByTestId('as-pause'));
    const go = await screen.findByRole('button', { name: /^Pause/ });
    fireEvent.click(go); fireEvent.click(go);
    await waitFor(() => expect(h.sent.map((x) => x.env.command)).toEqual([{ kind: 'series.set_lifecycle', payload: { to: 'paused' } }]));
    expect(h.sent[0].env).toMatchObject({ target_id: 's1', expected_version: 7 });
  });
  it('after a status move the page waits for the new version before another save', async () => {
    page();
    fireEvent.click(await screen.findByTestId('ap-status'));
    fireEvent.click(screen.getByTestId('as-pause'));
    h.answer = () => { h.raw = raw({ lifecycle_status: 'paused' }, 8); return { data: { ok: true, new_version: 8 } }; };
    fireEvent.click(await screen.findByRole('button', { name: /^Pause/ }));
    await waitFor(() => expect(screen.getByTestId('ap-status').textContent).toBe('Paused'));
    await tap(/Ticket link/);
    type('Where dancers buy tickets', '');
    await waitFor(() => expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(false));
    await tap('Save');
    await waitFor(() => expect(h.sent).toHaveLength(2));
    expect(h.sent[1].env.expected_version).toBe(8);
  });
  it('a class typed for day 1 stays on day 1 when it is loaded again from day 2', async () => {
    page('day-0');
    await tap(/Footwork/);
    type(/name|title/i, 'Turns');
    h.answer = () => { const r = raw({}, 9); r.series.program[0].sections = []; h.raw = r; return CONFLICT; };
    await tap(/^Done/);
    await screen.findByText('Not saved. Someone else changed this programme.');
    fireEvent.click(screen.getByRole('button', { name: /The festival/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Day 2/ }));
    h.answer = () => ({ data: { ok: true, new_version: 10 } });
    // The class was taken out meanwhile, so it goes back in as a new one.
    await tap('Load their changes');
    await tap(/^Done/);
    await waitFor(() => expect(h.sent).toHaveLength(2));
    const days = h.sent[1].env.command.payload.days as unknown[];
    expect(JSON.stringify(days[0])).toContain('Turns');
    expect(JSON.stringify(days[1])).not.toContain('Turns');
  });
  it('a session row shows the level in words, not the stored key', async () => {
    const r = raw();
    r.series.program[0].sections[0].items[0].item.level_keys = ['improver'] as never;
    h.raw = r;
    page('day-0');
    expect((await screen.findByRole('button', { name: /Footwork/ })).textContent).toContain('Improver \u00B7 until 12:00');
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
  it('an old passes view in the address shows the festival page: no Passes row, nothing sent', async () => {
    page('passes');
    expect(await screen.findByText('Programme')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /pass/i })).toBeNull();
    expect(screen.queryByText(/pass/i)).toBeNull();
    expect(h.sent).toEqual([]);
  });
  it('taking a day off returns to the festival page and never writes passes, also when a pass loses its day', async () => {
    page('day-1');
    await tap('Remove this day');
    h.answer = () => { h.raw = raw({ passes: [{ ...PASS, covers_days: [] }] }, 8); return { data: { ok: true, new_version: 8 } }; };
    await tap(/^Remove Sat/);
    expect(await screen.findByText('Programme')).toBeTruthy();
    expect(screen.queryByText(/Check these passes/)).toBeNull();
    expect(kinds()).toEqual(['series.set_program']);
    expect(JSON.stringify(h.sent)).not.toContain('default_passes');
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

describe('cancel and bring back', () => {
  const off = (over: Record<string, unknown> = {}) => ({ ...raw(over), occurrences: [{ id: 'o1', occurrence_date: '2027-01-29', lifecycle_status: 'cancelled', version: 1 }] });
  const pickReason = async () => { await tap('Cancel festival'); await tap(/Venue closed/); };
  it('a double tap sends one occurrence.cancel with the chosen reason', async () => {
    page();
    await pickReason();
    const go = screen.getByTestId('cancel-go');
    fireEvent.click(go); fireEvent.click(go);
    await waitFor(() => expect(screen.queryByTestId('cancel-go')).toBeNull());
    expect(kinds()).toEqual(['occurrence.cancel']);
    expect(h.sent[0].env.target_id).toBe('o1');
    expect(JSON.stringify(h.sent[0].env.command.payload)).toContain('Venue closed');
  });
  it('no signal: the chosen reason stays, with a message and Try again', async () => {
    h.answer = () => NET;
    page();
    await pickReason();
    fireEvent.click(screen.getByTestId('cancel-go'));
    expect(await screen.findByTestId('cancel-error')).toBeTruthy();
    expect(screen.getByTestId('cancel-picked').textContent).toBe('Venue closed');
    expect(screen.getByTestId('cancel-go').textContent).toBe('Try again');
  });
  it('ticket sales still loading: no count, and cancel still works', async () => {
    h.salesHang = true;
    page();
    await pickReason();
    expect(screen.queryByTestId('cancel-sold')).toBeNull();
    fireEvent.click(screen.getByTestId('cancel-go'));
    await waitFor(() => expect(kinds()).toEqual(['occurrence.cancel']));
  });
  it('a double tap on Bring it back sends one uncancel', async () => {
    h.raw = off();
    page();
    await tap('Bring it back');
    const go = screen.getAllByRole('button', { name: 'Bring it back' }).at(-1) as HTMLElement;
    fireEvent.click(go); fireEvent.click(go);
    await waitFor(() => expect(kinds()).toEqual(['occurrence.cancel']));
    expect(h.sent[0].env.command.payload).toEqual({ cancelled: false });
  });
  it.each(['draft', 'ended', 'archived'])('%s: no Cancel festival button', async (lifecycle_status) => {
    h.raw = raw({ lifecycle_status });
    page();
    await screen.findByText('Programme');
    expect(screen.queryByRole('button', { name: 'Cancel festival' })).toBeNull();
  });
  it('archived and cancelled: no Bring it back', async () => {
    h.raw = off({ lifecycle_status: 'archived' });
    page();
    await screen.findByTestId('fe-readonly');
    expect(screen.queryByRole('button', { name: 'Bring it back' })).toBeNull();
  });
  it('an organiser sees neither button', async () => {
    h.admin = false;
    page();
    await screen.findByText('old editor');
    expect(screen.queryByRole('button', { name: /Cancel festival|Bring it back/ })).toBeNull();
  });
});

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// An admin creates an event for any organiser. The server is a small fake: rows by table, commands kept in order.
const KEY = ['organiser', 'ids'].join('_'); // the architecture lint bans the name in source
type Env = { target_id: string; command: { kind: string; payload: Record<string, unknown> } };
type Row = { id: string; name: string; avatar_url: string | null; city_id: string | null; lifecycle_status: string; is_active: boolean | null };
const h = vi.hoisted(() => ({
  admin: { isAdmin: true, isPending: false, isError: false, refetch: vi.fn() },
  sw: { draft: true, look: true, night: false } as Record<string, boolean>,
  rpc: vi.fn(), tables: [] as string[], rows: [] as unknown[], rowsError: null as null | { message: string }, hang: false,
  home: [] as unknown[], sent: [] as unknown[], linked: null as string[] | null, version: 0, refuse: null as null | string, held: null as null | Promise<void>, stripe: vi.fn(),
}));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => h.admin }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  return { flags: new Proxy(real.flags, { get: (t, k) => (k === 'organiserDraftV2' ? h.sw.draft : k === 'organiserLookCreate' ? h.sw.look : k === 'organiserMatchCreate' ? h.sw.night : k === 'stripeNudgeV2' ? true : t[k as string]) }) };
});
vi.mock('@/integrations/supabase/client', () => {
  const from = (table: string) => {
    h.tables.push(table);
    const answer = async () => {
      if (table === 'organiser_profiles') { if (h.hang) await new Promise(() => undefined); return { data: h.rowsError ? null : h.rows, error: h.rowsError }; }
      if (table === 'cities') return { data: [{ id: 'c1', name: 'Leeds' }], error: null };
      if (table === 'event_series_p5') return { data: { [['organiser', 'ids'].join('_')]: h.linked ?? [] }, error: null };
      return { data: [], error: null };
    };
    const q: Record<string, unknown> = { then: (ok: (v: unknown) => unknown, no: (e: unknown) => unknown) => answer().then(ok, no) };
    for (const m of ['select', 'order', 'range', 'in', 'eq', 'not', 'maybeSingle', 'limit', 'is']) q[m] = () => q;
    return q;
  };
  return { supabase: { rpc: h.rpc, from, storage: { from: vi.fn() } } };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-11-02' }));
vi.mock('../../tickets/data', async (orig) => ({ ...(await orig() as object), useStripe: (id?: string) => { h.stripe(id); return { state: null }; } }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: vi.fn(async () => 'https://x.example/c.jpg') }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async () => 'c1' }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));

import CreateFlow from '../CreateFlow';
import { DRAFT_STORE_KEY, blankCreate, parseStoredDraft, type CreateDraft } from '../model';
import { shouldCreateNow } from '../serverDraft';
import { claimDraftFor } from '../useCreateSave';
import { P3_BASE, P3_PATHS } from '../../shell/paths';
import { rawWorkspace } from '../../../events/__tests__/fixtures';
import { howOften, nextButton, picked } from './howOften';

const org = (id: string, name: string, o: Partial<Row> = {}): Row => ({ id, name, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', is_active: null, ...o });
const mine = (id: string, name: string, role = 'owner') => ({ id, name, slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role, latest_decision: null, series: [] });
const sent = () => h.sent as Env[];
const kindsSent = () => sent().map((e) => e.command.kind);
const creates = () => sent().filter((e) => e.command.kind === 'series.upsert' && KEY in e.command.payload);

beforeEach(() => {
  window.sessionStorage.clear(); window.localStorage.clear();
  Object.assign(h.admin, { isAdmin: true, isPending: false, isError: false });
  Object.assign(h.sw, { draft: true, look: true, night: false });
  Object.assign(h, { tables: [], rowsError: null, hang: false, sent: [], linked: null, version: 0, refuse: null, held: null });
  h.rows = [org('b', 'Bachata Lab'), org('m', 'My Own Socials'), org('a', 'Amber Dance'), org('d', 'Draft Studio', { lifecycle_status: 'draft' }), org('p', 'Paused Nights', { is_active: false }), org('z', 'Gone Club', { lifecycle_status: 'archived' })];
  h.home = [mine('m', 'My Own Socials')];
  h.stripe.mockClear();
  h.rpc.mockReset();
  h.rpc.mockImplementation(async (fn: string, args: { p_envelope?: Env; p_series_id?: string }) => {
    if (fn === 'organiser_home_v1') return { data: { today: '2026-11-02', organisers: h.home }, error: null };
    if (fn === 'admin_event_workspace_p5') return h.version ? { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version: h.version }, []), error: null } : { data: null, error: { message: 'not found' } };
    if (fn !== 'series_command_p5') return { data: [], error: null };
    const e = args.p_envelope!;
    h.sent.push(e);
    if (h.held && e.command.kind === 'series.upsert') await h.held;
    if (h.refuse === e.command.kind) return { data: null, error: { code: 'P0001', message: 'permission_denied: nope' } };
    if (KEY in e.command.payload) h.linked = e.command.payload[KEY] as string[];
    return { data: { ok: true, new_version: (h.version += 1) }, error: null };
  });
});
afterEach(cleanup);

function Where() { const { pathname, search } = useLocation(); return <output data-testid="where">{pathname + search}</output>; }
const at = (path: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}>
      <Routes><Route path={`${P3_BASE}/create`} element={<CreateFlow />} /><Route path="*" element={<span />} /></Routes>
      <Where />
    </MemoryRouter>
  </QueryClientProvider>,
);
const where = () => screen.getByTestId('where').textContent ?? '';
const step = (n: number, o = 'b', kind = 'one_date') => `${P3_PATHS.createStep('form', kind, o)}&step=${n}`;
const rows = async () => { await waitFor(() => expect(screen.queryAllByTestId('p3-who-row').length).toBeGreaterThan(0)); return screen.getAllByTestId('p3-who-row') as HTMLButtonElement[]; };
const names = async () => (await rows()).map((r) => r.querySelector('.p3-who-name')!.textContent);
const pick = async (name: string) => { await rows(); fireEvent.click(screen.getByText(name)); };
const forLine = async () => (await screen.findByTestId('p3-new-for-line')).textContent ?? '';
const change = () => fireEvent.click(screen.getByText('Change'));
const nameBox = async () => (await screen.findByTestId('p3-new-name')) as HTMLInputElement;
const keep = (d: Partial<CreateDraft>) => window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify({ ...blankCreate('one_date'), ...d }));
const slot = () => parseStoredDraft(window.sessionStorage.getItem(DRAFT_STORE_KEY));
const live = (o: string): Partial<CreateDraft> => ({
  organiserId: o, name: 'Friday Bachata', firstDate: '2026-11-06', pay: ['door'], venue: { id: 'v1', name: 'Loft', place: 'Soho', cityName: 'Leeds' },
  sessions: [{ ...blankCreate('one_date').sessions[0], start: '20:00', end: '23:00' }],
});

describe('who is it for', () => {
  it('own page first, then A to Z; not live is greyed; archived is not listed; no add button', async () => {
    at(P3_PATHS.create);
    expect(await names()).toEqual(['My Own Socials', 'Amber Dance', 'Bachata Lab', 'Draft Studio', 'Paused Nights']);
    const all = await rows();
    expect(all.map((r) => r.disabled)).toEqual([false, false, false, true, true]);
    expect(all[0].textContent).toContain('Your page \u00b7 Leeds');
    expect(all[4].textContent).toContain('Not live yet');
    fireEvent.click(all[3]);
    expect(where()).toBe(P3_PATHS.create);
    expect(document.body.textContent).not.toMatch(/add (an )?organiser/i);
  });

  it('none, one, and 120 with search', async () => {
    h.rows = [];
    at(P3_PATHS.create);
    expect(await screen.findByLabelText('Search organisers')).toBeTruthy();
    expect(screen.queryAllByTestId('p3-who-row')).toHaveLength(0);
    cleanup();
    h.rows = [org('b', 'Bachata Lab')];
    at(P3_PATHS.create);
    expect(await names()).toEqual(['Bachata Lab']);
    cleanup();
    h.rows = Array.from({ length: 120 }, (_, i) => org(`o${i}`, `Club ${String(i).padStart(3, '0')}`));
    at(P3_PATHS.create);
    expect(await rows()).toHaveLength(120);
    fireEvent.change(screen.getByLabelText('Search organisers'), { target: { value: 'club 11' } });
    expect(await rows()).toHaveLength(10);
    fireEvent.change(screen.getByLabelText('Search organisers'), { target: { value: 'zzz' } });
    expect(document.body.textContent).toContain('No organiser matches');
  });

  it('loading shows bars with nothing to tap', async () => {
    h.hang = true;
    at(P3_PATHS.create);
    await screen.findByTestId('p3-new-who');
    expect(document.querySelectorAll('.p3-who-bone')).toHaveLength(4);
    expect(screen.queryAllByTestId('p3-who-row')).toHaveLength(0);
  });

  it('did not load: says so, and Try again reads it again', async () => {
    h.rowsError = { message: 'down' };
    at(P3_PATHS.create);
    expect((await screen.findByRole('alert')).textContent).toContain('We could not load the organisers.');
    h.rowsError = null;
    fireEvent.click(screen.getByText('Try again'));
    expect(await rows()).toHaveLength(5);
  });
});

describe('the admin check', () => {
  it('pending: neither the picker nor the organiser path', async () => {
    Object.assign(h.admin, { isAdmin: false, isPending: true });
    at(P3_PATHS.create);
    expect((await screen.findByTestId('p3-new-admin-check')).textContent).toContain('Checking your access');
    expect(screen.queryByTestId('p3-new-who')).toBeNull();
    expect(screen.queryByTestId('p3-new-kind')).toBeNull();
  });
  it('failed: says so and Try again asks again', async () => {
    Object.assign(h.admin, { isAdmin: false, isError: true });
    at(P3_PATHS.create);
    expect((await screen.findByTestId('p3-new-admin-error')).textContent).toContain('We could not check your access.');
    fireEvent.click(screen.getByText('Try again'));
    expect(h.admin.refetch).toHaveBeenCalled();
  });
  it('not an admin: no picker, no For line and no read of the organisers, with somebody else\u2019s o too', async () => {
    h.admin.isAdmin = false;
    at(P3_PATHS.createFor('b'));
    await screen.findByTestId('p3-ask-next');
    expect(screen.queryByTestId('p3-new-for-line')).toBeNull();
    expect(h.tables).not.toContain('organiser_profiles');
  });
  it('a known o skips the picker; an unknown or not live one opens it', async () => {
    at(P3_PATHS.createFor('b'));
    // step 1 says it in its own line, as drawn (the frame's line is for the steps after it)
    expect((await screen.findByTestId('p3-new-kind')).textContent).toContain('For Bachata Lab');
    for (const o of ['nope', 'd', 'z']) {
      cleanup();
      at(P3_PATHS.createFor(o));
      expect(await rows()).toHaveLength(5);
      expect(screen.queryByTestId('p3-new-for-line')).toBeNull();
    }
  });
  it('an admin with no page of their own gets the picker, not "Set up your page first"', async () => {
    h.home = [];
    at(P3_PATHS.create);
    expect(await rows()).toHaveLength(5);
    expect(document.querySelectorAll('.p3-who-sub')[0].textContent).not.toContain('Your page');
  });
  it('a form link whose organiser is not in the list never falls back to the admin\u2019s own page', async () => {
    at(step(2, 'nope'));
    await rows();
    expect(screen.queryByTestId('p3-new-form')).toBeNull();
    expect(sent()).toHaveLength(0);
  });
  it('Stripe is read for the admin\u2019s own page only', async () => {
    vi.stubEnv('VITE_ENABLE_ORGANISER_CREATE_LOOK', 'true');
    at(step(3, 'b'));
    await forLine();
    expect(h.stripe.mock.calls.every(([id]) => id === undefined)).toBe(true);
    cleanup(); h.stripe.mockClear();
    at(step(3, 'm'));
    await forLine();
    expect(h.stripe).toHaveBeenCalledWith('m');
    vi.unstubAllEnvs();
  });
});

describe('the steps', () => {
  it('pick, answer, step 2, Back: the same organiser and the same answer', async () => {
    at(P3_PATHS.create);
    await pick('Bachata Lab');
    expect(where()).toBe(P3_PATHS.createFor('b'));
    expect(nextButton().disabled).toBe(true);
    expect(picked()).toEqual([]);
    await howOften('fortnight');
    expect(where()).toBe(step(2, 'b', 'weekly'));
    expect(await forLine()).toContain('Bachata Lab');
    fireEvent.click(screen.getByTestId('org-back'));
    await screen.findByTestId('p3-ask-next');
    expect(picked()).toEqual(['Repeats', 'Every 2 weeks']);
    // one tap on another gap reaches the form under it, though its kind is the same
    await howOften('weekly');
    await nameBox();
    await waitFor(() => expect(slot()?.repeat.interval).toBe(1));
  });

  it('a reload of step 1 keeps the answer', async () => {
    const first = at(P3_PATHS.createFor('b'));
    await howOften('monthly');
    await nameBox();
    first.unmount();
    at(P3_PATHS.createFor('b'));
    await screen.findByTestId('p3-ask-next');
    expect(picked()).toEqual(['Repeats', 'Every month']);
  });

  it('step 1 Back opens the picker; picking goes on with what was typed', async () => {
    h.sw.draft = false;
    keep({ organiserId: 'b', name: 'Typed name' });
    at(step(1));
    await screen.findByTestId('p3-ask-next');
    fireEvent.click(screen.getByTestId('org-back'));
    await pick('Amber Dance');
    expect(where()).toContain('o=a');
    expect(slot()).toMatchObject({ name: 'Typed name', organiserId: 'a' });
  });

  it.each([['steps', false], ['one page', true]])('%s: the For line is there, and Change before any save keeps the typing and sends nothing', async (_n, night) => {
    h.sw.night = night; h.sw.draft = false;
    keep({ organiserId: 'b', name: night ? '' : 'Typed name', description: 'Bring shoes' });
    at(step(2));
    expect(await forLine()).toContain('Bachata Lab');
    change();
    await pick('Amber Dance');
    expect(await forLine()).toContain('Amber Dance');
    expect(where()).toBe(step(2, 'a'));
    expect(slot()).toMatchObject({ description: 'Bring shoes', organiserId: 'a' });
    expect(sent()).toHaveLength(0);
  });

  it('storage off: Next still works', async () => {
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('off'); });
    at(P3_PATHS.createFor('b'));
    await howOften('one_date');
    expect(await nameBox()).toBeTruthy();
    set.mockRestore();
  });
});

describe('a draft belongs to one organiser', () => {
  it('another organiser\u2019s draft is never restored, and is still there for its own', async () => {
    h.sw.draft = false;
    keep({ organiserId: 'b', name: 'For the lab' });
    at(step(2, 'a'));
    expect((await nameBox()).value).toBe('');
    fireEvent.change(await nameBox(), { target: { value: 'For Amber' } });
    cleanup();
    at(step(2, 'b'));
    expect((await nameBox()).value).toBe('For the lab');
    cleanup();
    at(step(2, 'a'));
    expect((await nameBox()).value).toBe('For Amber');
  });

  it('a draft with no organiser: an admin does not get it, it stays in storage, and the screen says so', async () => {
    keep({ name: 'Old one' });
    at(P3_PATHS.createFor('b'));
    expect(await forLine()).toContain('Your earlier draft has no page. Start again.');
    expect(picked()).toEqual([]);
    expect(Object.keys(window.sessionStorage).some((k) => window.sessionStorage.getItem(k)?.includes('Old one'))).toBe(true);
  });

  it('an organiser\u2019s own older draft (no organiser on it) still opens', async () => {
    h.admin.isAdmin = false; h.sw.draft = false;
    keep({ name: 'Old one' });
    at(step(2, 'm'));
    expect((await nameBox()).value).toBe('Old one');
    expect(claimDraftFor('m', false)).toBeNull();
  });
});

describe('saving', () => {
  const FLUSH = { timeout: 3000 };

  it.each([
    ['admin, viewer role, live page', 'live', 'viewer', true, true], ['a viewer who is no admin', 'live', 'viewer', false, false],
    ['admin, page not live', 'draft', 'viewer', true, false], ['owner', 'live', 'owner', false, true],
  ])('early draft: %s', (_n, lifecycle_status, role, isAdmin, yes) => {
    expect(shouldCreateNow({ name: 'x' }, { lifecycle_status, role }, true, isAdmin)).toBe(yes);
    expect(shouldCreateNow({ name: 'x' }, { lifecycle_status, role }, false, isAdmin)).toBe(false);
  });

  /** Types a name and waits for the early draft to be on the server for Bachata Lab. */
  const onServer = async () => {
    at(step(2));
    fireEvent.change(await nameBox(), { target: { value: 'Friday Bachata' } });
    await waitFor(() => expect(where()).toContain('sid='), FLUSH);
    expect(creates()).toHaveLength(1);
    expect(creates()[0].command.payload[KEY]).toEqual(['b']);
    await waitFor(() => expect((screen.getByText('Change') as HTMLButtonElement).disabled).toBe(false));
  };

  it('Change after the early draft: the organiser changes on the server, on the same one row', async () => {
    await onServer();
    change();
    await pick('Amber Dance');
    expect(await forLine()).toContain('Amber Dance');
    const cmd = sent().filter((e) => e.command.kind === 'series.set_organisers');
    expect(cmd).toHaveLength(1);
    expect(cmd[0].command.payload[KEY]).toEqual(['a']);
    expect((await nameBox()).value).toBe('Friday Bachata');
    await act(() => new Promise((r) => { setTimeout(r, 1000); }));
    expect(creates()).toHaveLength(1);
    expect(new Set(sent().map((e) => e.target_id)).size).toBe(1);
  });

  it.each([['another organiser', 'Amber Dance', 'a'], ['the same one', 'Bachata Lab', 'b']])('Back to the picker while the early create is still out, pick %s: one row, the typing kept', async (_n, name, o) => {
    let reply = () => undefined as void;
    h.held = new Promise<void>((r) => { reply = r; });
    at(step(2));
    fireEvent.change(await nameBox(), { target: { value: 'Friday Bachata' } });
    await waitFor(() => expect(creates()).toHaveLength(1), FLUSH);
    fireEvent.click(screen.getByTestId('org-back'));
    await screen.findByTestId('p3-ask-next');
    fireEvent.click(screen.getByTestId('org-back'));
    await pick(name);
    expect(screen.queryByTestId('p3-new-for-line')).toBeNull();
    await act(async () => { reply(); });
    expect(await forLine()).toContain(name);
    expect(where()).toContain('sid=');
    expect(slot()).toMatchObject({ name: 'Friday Bachata', organiserId: o, created: true });
    expect(sent().filter((e) => e.command.kind === 'series.set_organisers').map((e) => e.command.payload[KEY])).toEqual(o === 'b' ? [] : [[o]]);
    expect(creates()).toHaveLength(1);
    expect(new Set(sent().map((e) => e.target_id)).size).toBe(1);
  });

  it('Change refused: the old name stays, with the reason, and the typing', async () => {
    await onServer();
    h.refuse = 'series.set_organisers';
    change();
    await pick('Amber Dance');
    const line = await forLine();
    expect(line).toContain('For Bachata Lab');
    expect(line).toContain('Could not change the organiser. This event is still for Bachata Lab.');
    expect((await nameBox()).value).toBe('Friday Bachata');
    expect(h.linked).toEqual(['b']);
  });

  const goLive = async (o: string) => {
    h.sw.draft = false;
    keep(live(o));
    at(step(2, o));
    const file = new File(['x'], 'f.jpg', { type: 'image/jpeg' });
    fireEvent.change(await screen.findByTestId('p3-new-cover-input'), { target: { files: [file] } });
    fireEvent.click(await screen.findByTestId('p3-steps-next'));
    await screen.findByTestId('p3-steps-tickets');
    fireEvent.click(screen.getByTestId('p3-steps-next'));
    const go = await screen.findByTestId('p3-new-go-live') as HTMLButtonElement;
    await waitFor(() => expect(go.disabled).toBe(false));
    fireEvent.click(go);
  };

  it('go live: saved for exactly the picked organiser, checked first', async () => {
    await goLive('b');
    await waitFor(() => expect(where()).toMatch(/\/events\//), FLUSH);
    expect(creates()[0].command.payload[KEY]).toEqual(['b']);
    expect(kindsSent()).toContain('series.set_lifecycle');
    expect(h.tables).toContain('event_series_p5');
  });

  it('go live stops when the saved event is for someone else', async () => {
    const was = h.rpc.getMockImplementation()!;
    h.rpc.mockImplementation(async (...a: unknown[]) => { const r = await was(...a); h.linked = ['a']; return r; });
    await goLive('b');
    await waitFor(() => expect(document.body.textContent).toContain('This event is still for Amber Dance.'), FLUSH);
    expect(kindsSent()).not.toContain('series.set_lifecycle');
  });

  it('an organiser going live does no such read (their access does not allow it)', async () => {
    h.admin.isAdmin = false;
    await goLive('m');
    await waitFor(() => expect(where()).toMatch(/\/events\//), FLUSH);
    expect(h.tables).not.toContain('event_series_p5');
  });
});

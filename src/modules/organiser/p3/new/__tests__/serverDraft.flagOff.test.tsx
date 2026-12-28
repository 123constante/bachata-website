// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/*
 * S2.2 server draft (switch organiserDraftV2), rendered on the real CreateFlow. Switch OFF: nothing is sent before
 * Save (today). Switch ON: one create about 800 ms after the name, and every refusal keeps the typing.
 * Failure list (brief): quota open, quota daily, offline, page not live, version clash, reply lost then retry,
 * name cleared after create, two quick edits, tab closed after create, off again; and roles.
 */
const rpc = vi.hoisted(() => vi.fn());
const sw = vi.hoisted(() => ({ on: false }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false, isPending: false, isError: false }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  return { flags: new Proxy(real.flags, { get: (t, k) => (k === 'organiserDraftV2' ? sw.on : t[k as string]) }) };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-11-02' }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: vi.fn() }));
const city = vi.hoisted(() => ({ id: 'c1' as string | null }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async () => city.id }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));

import CreateFlow from '../CreateFlow';
import { P3_BASE, P3_PATHS } from '../../shell/paths';
import { QUOTA_COPY } from '../serverDraft';
import { EMPTIED_VALUE } from '../useCreateSave';
import { RESULT_COPY, blankCreate, type CreateDraft } from '../model';
import { rawWorkspace } from '../../../events/__tests__/fixtures';

const OPEN = 'permission_denied: quota_exceeded: organiser already has 25 open series (cap 25); archive one before creating another';
const DAILY = 'permission_denied: quota_exceeded: organiser created 20 series in the last 24 hours (cap 20); try again later';
const NOT_LIVE = 'permission_denied: series.upsert (create) needs a live organiser';

let role = 'owner';
let landed = 0;
let sent: Array<{ target_id: string; idempotency_key: string; expected_version?: number; command: { kind: string; payload: Record<string, unknown> } }> = [];
/** Per command: a server refusal, a lost reply after it landed ('lost'), a failed fetch before it landed ('offline'), or null. */
let hold: Promise<void> | null = null;
let reply: (n: number) => { message: string; code?: string } | 'lost' | 'offline' | null = () => null;

beforeEach(() => {
  sw.on = false; hold = null; city.id = 'c1'; role = 'owner'; landed = 0; sent = []; reply = () => null;
  try { window.sessionStorage.clear(); } catch { /* none */ }
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, args: { p_envelope?: (typeof sent)[number]; p_series_id?: string }) => {
    if (fn === 'organiser_home_v1') return { data: { today: '2026-11-02', organisers: [{ id: 'org1', name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role, latest_decision: null, series: [] }] }, error: null };
    if (fn === 'admin_event_workspace_p5') return landed ? { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version: landed }, []), error: null } : { data: null, error: { message: 'not found' } };
    if (fn === 'series_command_p5') {
      if (hold) await hold;
      sent.push(args.p_envelope!);
      const r = reply(sent.length);
      if (r === 'offline') throw new TypeError('Failed to fetch');
      if (r === 'lost') { landed += 1; throw new TypeError('Failed to fetch'); }
      if (r) return { data: null, error: { code: 'P0001', ...r } };
      landed += 1;
      return { data: { ok: true, new_version: landed }, error: null };
    }
    return { data: [], error: null };
  });
});
// S2.7 N3: a hidden-tab send waits 10 s after the last send, so each simulated hide (and page hide) is 10 s later
let skew = 0;
const realNow = Date.now.bind(Date);
beforeEach(() => { skew = 0; vi.spyOn(Date, 'now').mockImplementation(() => realNow() + skew); });
afterEach(() => { cleanup(); vi.mocked(Date.now).mockRestore(); });

function Where() {
  const { pathname, search } = useLocation();
  return <output data-testid="where">{pathname + search}</output>;
}
function at(path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={`${P3_BASE}/create`} element={<CreateFlow />} />
          <Route path="*" element={<span data-testid="elsewhere" />} />
        </Routes>
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const FORM = P3_PATHS.createStep('form', 'one_date', null);
const where = () => screen.getByTestId('where').textContent ?? '';
const creates = () => sent.filter((e) => e.command.kind === 'series.upsert' && Array.isArray(e.command.payload[['organiser', 'ids'].join('_')]));
const type = async (v: string) => fireEvent.change(await screen.findByTestId('p3-new-name'), { target: { value: v } });
const pause = (ms: number) => act(() => new Promise((r) => setTimeout(r, ms)));
const name = () => (screen.getByTestId('p3-new-name') as HTMLInputElement).value;
/** S2.6 B3: the sync no longer goes on each pause; hiding the tab sends it now. */
const hide = () => act(() => {
  skew += 10_000;
  Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
});

describe('switch OFF: today exactly', () => {
  it('no create before Save; Save sends the create then', async () => {
    at(FORM);
    await type('Salsa Sunday');
    await pause(1200);
    expect(sent).toHaveLength(0);
    expect(window.sessionStorage.getItem('p3-create-draft')).toContain('Salsa Sunday');
    fireEvent.click(screen.getByTestId('p3-new-save-draft'));
    await waitFor(() => expect(where()).toMatch(/^\/account\/p3\/events\//));
    expect(creates()).toHaveLength(1);
  });
  it('off again: a draft created while ON opens from its link with the switch OFF', async () => {
    sw.on = true;
    const first = at(FORM);
    await type('Salsa Sunday');
    await waitFor(() => expect(creates()).toHaveLength(1), { timeout: 2000 });
    await waitFor(() => expect(where()).toContain('sid='));
    const link = where();
    first.unmount();
    sw.on = false;
    at(link);
    await waitFor(() => expect(where()).toBe(P3_PATHS.event(creates()[0].target_id)));
  });
});

describe('switch ON', () => {
  beforeEach(() => { sw.on = true; });

  it('exactly one create after a name is typed; Save then sends only what changed', async () => {
    at(FORM);
    await type('Salsa Sunday');
    await waitFor(() => expect(creates()).toHaveLength(1), { timeout: 2000 });
    expect(creates()[0].command.payload).toMatchObject({ name: 'Salsa Sunday', format: 'one_off' });
    expect(creates()[0].expected_version).toBeUndefined();
    await waitFor(() => expect(where()).toContain('sid='));
    fireEvent.click(screen.getByTestId('p3-new-save-draft'));
    await waitFor(() => expect(where()).toMatch(/^\/account\/p3\/events\//));
    expect(creates()).toHaveLength(1);
    expect(new Set(sent.map((e) => e.target_id)).size).toBe(1);
  });

  it('two quick edits: one create, with the last name', async () => {
    at(FORM);
    await type('Sal');
    await pause(300);
    await type('Salsa');
    await waitFor(() => expect(creates()).toHaveLength(1), { timeout: 2000 });
    await pause(1000);
    expect(creates()).toHaveLength(1);
    expect(creates()[0].command.payload.name).toBe('Salsa');
  });

  it('name cleared after create: the row is kept, no second create', async () => {
    at(FORM);
    await type('Salsa Sunday');
    await waitFor(() => expect(creates()).toHaveLength(1), { timeout: 2000 });
    await type('');
    await pause(1000);
    await type('Bachata');
    await pause(1000);
    expect(creates()).toHaveLength(1);
    expect(sent.some((e) => e.command.kind === 'series.set_lifecycle')).toBe(false);
  });

  it.each([
    ['quota open', { message: OPEN }, QUOTA_COPY.open, true],
    ['quota daily', { message: DAILY }, QUOTA_COPY.daily, false],
    ['page not live', { message: NOT_LIVE }, 'Your page is not live yet', false],
    ['version clash', { message: 'version_conflict: expected 0' }, '', false],
  ])('create refused, %s: the typing is kept, the message shows, Try again resends', async (_l, err, text, link) => {
    reply = (n) => (n === 1 ? err : null);
    at(FORM);
    await type('Salsa Sunday');
    await screen.findByTestId('p3-new-early-refused', {}, { timeout: 2000 });
    expect(name()).toBe('Salsa Sunday');
    if (text) expect(screen.getByTestId('p3-new-early-text').textContent).toContain(text);
    expect(screen.queryByTestId('p3-new-early-delete') !== null).toBe(link);
    if (link) expect(screen.getByTestId('p3-new-early-delete').getAttribute('href')).toBe(P3_PATHS.events);
    // refused: no auto create on later typing
    await type('Salsa Sunday!');
    await pause(1000);
    expect(creates()).toHaveLength(1);
    fireEvent.click(screen.getByText('Try again'));
    await waitFor(() => expect(creates()).toHaveLength(2));
    await waitFor(() => expect(screen.queryByTestId('p3-new-early-refused')).toBeNull());
    expect(name()).toBe('Salsa Sunday!');
  });

  it('offline: No signal banner, the typing kept; Try again with the same name replays the same key (one row)', async () => {
    reply = (n) => (n === 1 ? 'offline' : null);
    at(FORM);
    await type('Salsa Sunday');
    await screen.findByTestId('p3-new-early-offline', {}, { timeout: 2000 });
    expect(screen.getByTestId('p3-new-early-offline').textContent).toBe('No signal. Your text is kept.');
    expect(name()).toBe('Salsa Sunday');
    fireEvent.click(screen.getByText('Try again'));
    await waitFor(() => expect(creates()).toHaveLength(2));
    expect(creates()[1].idempotency_key).toBe(creates()[0].idempotency_key);
    expect(landed).toBe(1);
  });

  it('offline, then the name changes: it tries again by itself (no Try again needed)', async () => {
    reply = (n) => (n === 1 ? 'offline' : null);
    at(FORM);
    await type('Salsa Sunday');
    await screen.findByTestId('p3-new-early-offline', {}, { timeout: 2000 });
    await type('Salsa Sunday!');
    await waitFor(() => expect(where()).toContain('sid='), { timeout: 2000 });
    expect(landed).toBe(1);
  });

  it('review: a field typed after the early create goes on Save, as one upsert at the draft version', async () => {
    at(FORM);
    await type('Salsa Sunday');
    await waitFor(() => expect(where()).toContain('sid='), { timeout: 2000 });
    const before = sent.length;
    fireEvent.change(await screen.findByTestId('p3-new-name'), { target: { value: 'Salsa Sunday Social' } });
    fireEvent.click(screen.getByTestId('p3-new-save-draft'));
    await waitFor(() => expect(where()).toMatch(/^\/account\/p3\/events\//));
    const fields = sent.slice(before).find((e) => e.command.kind === 'series.upsert');
    expect(fields?.command.payload).toMatchObject({ name: 'Salsa Sunday Social' });
    expect(fields?.expected_version).toBe(1);
    expect(creates()).toHaveLength(1);
  });

  it('reply lost: the row is read back, it counts as created, no second create', async () => {
    reply = (n) => (n === 1 ? 'lost' : null);
    at(FORM);
    await type('Salsa Sunday');
    await waitFor(() => expect(where()).toContain('sid='), { timeout: 2000 });
    expect(screen.queryByTestId('p3-new-early-refused')).toBeNull();
    await type('Salsa Sunday 2');
    await hide();
    await pause(300);
    expect(creates()).toHaveLength(1);
    // S2.2b: the create, then one fields sync with the new name
    expect(landed).toBe(2);
  });

  it('S2.2b reload after create: the link keeps the form with the typed name (was: the event page)', async () => {
    const first = at(FORM);
    await type('Salsa Sunday');
    await waitFor(() => expect(where()).toContain('sid='), { timeout: 2000 });
    const link = where();
    const id = creates()[0].target_id;
    first.unmount();
    expect(landed).toBe(1);
    at(link);
    await pause(1000);
    expect(name()).toBe('Salsa Sunday');
    expect(where()).toContain(`sid=${id}`);
    expect(sent).toHaveLength(1);
  });

  it.each([['owner', 1], ['manager', 1], ['contributor', 0], ['interim_manager', 0]])('role %s: %i create before Save', async (r, n) => {
    role = r;
    at(FORM);
    await type('Salsa Sunday');
    await pause(1200);
    expect(creates()).toHaveLength(n);
  });
});

// S2.2b (review 2963-r1 B1, B2): the brief's failure list, one test each
describe('S2.2b draft fixes', () => {
  const SID = '0b0b0b0b-1111-4222-8333-444455556666';
  const link = (sid = SID) => `${FORM}&sid=${sid}`;
  const BASE = ['name', 'format', 'timezone'];
  const seed = (over: Partial<CreateDraft>, keys: string[], marker = true) => {
    window.sessionStorage.setItem('p3-create-draft', JSON.stringify({ ...blankCreate('one_date', SID), name: 'Salsa Sunday', created: true, ...over }));
    if (marker) window.sessionStorage.setItem('p3-create-draft:early', JSON.stringify({ seriesId: SID, keys: [...BASE, ...keys], sent: 'old' }));
  };
  const upserts = () => sent.filter((e) => e.command.kind === 'series.upsert' && !creates().includes(e));
  beforeEach(() => { sw.on = true; landed = 1; });

  it.each([
    ['default_passes', []], ['default_venue_id', null], ['default_start_date', null],
    ['default_ticket_url', null], ['default_description', null], ['payment_methods', null],
  ])('B1 emptied %s is sent as %j; keys never carried stay out', async (key, want) => {
    if (key === 'default_city_id') city.id = null;
    seed({}, [key]);
    at(link());
    await waitFor(() => expect(upserts()).toHaveLength(1), { timeout: 2000 });
    const p = upserts()[0].command.payload;
    expect(p[key]).toStrictEqual(want);
    expect(EMPTIED_VALUE[key]).toStrictEqual(want);
    for (const k of Object.keys(EMPTIED_VALUE)) if (k !== key && !(k === 'default_city_id' && city.id)) expect(k in p).toBe(false);
  });

  it('B1 Free ticked after prices: default_passes goes as [] (never null)', async () => {
    seed({ pay: ['free'], prices: [{ id: 'p1', name: 'Entry', price: '10', currency: 'GBP' }] as CreateDraft['prices'] }, ['default_passes', 'payment_methods']);
    at(link());
    await waitFor(() => expect(upserts()).toHaveLength(1), { timeout: 2000 });
    expect(upserts()[0].command.payload).toMatchObject({ default_passes: [], payment_methods: 'free' });
  });

  it('B2 reload mid-typing after create: the form stays, typed fields go once at the read version', async () => {
    seed({ description: 'Bring shoes' }, []);
    at(link());
    expect((await screen.findByTestId('p3-new-name') as HTMLInputElement).value).toBe('Salsa Sunday');
    await waitFor(() => expect(upserts()).toHaveLength(1), { timeout: 2000 });
    expect(upserts()[0]).toMatchObject({ target_id: SID, expected_version: 1, command: { payload: { default_description: 'Bring shoes' } } });
    await pause(1200);
    expect(sent).toHaveLength(1);
  });

  it('B2 reload after the sync landed: no second send', async () => {
    landed = 0;
    const first = at(FORM);
    await type('Salsa Sunday');
    await waitFor(() => expect(where()).toContain('sid='), { timeout: 2000 });
    await type('Salsa Sunday Social');
    await hide();
    await waitFor(() => expect(upserts()).toHaveLength(1), { timeout: 2000 });
    const l = where();
    first.unmount();
    at(l);
    await pause(1200);
    expect(name()).toBe('Salsa Sunday Social');
    expect(sent).toHaveLength(2);
  });

  it('two tabs: a tab without this storage opening the link starts blank and sends nothing', async () => {
    at(link());
    await pause(1000);
    expect(name()).toBe('');
    expect(sent).toHaveLength(0);
  });

  it('sid that does not match: blank form as on main; a Save-path draft (no marker) still opens its page', async () => {
    seed({}, []);
    const a = at(link('ffffffff-1111-4222-8333-444455556666'));
    await pause(1000);
    expect(name()).toBe('');
    expect(sent).toHaveLength(0);
    a.unmount();
    seed({}, [], false);
    at(link());
    await waitFor(() => expect(where()).toBe(P3_PATHS.event(SID)));
  });

  it('switch OFF: the same reload opens the event page, nothing sent (main)', async () => {
    sw.on = false;
    seed({ description: 'Bring shoes' }, []);
    at(link());
    await waitFor(() => expect(where()).toBe(P3_PATHS.event(SID)));
    await pause(1000);
    expect(sent).toHaveLength(0);
  });

  it.each([
    ['version clash', { message: 'version_conflict: expected 1' }],
    ['offline', 'offline' as const],
  ])('sync refused (%s): typing kept, message shows, Try again reads the version and resends', async (l, r) => {
    reply = (n) => (n === 1 ? r : null);
    seed({ description: 'Bring shoes' }, []);
    at(link());
    await screen.findByTestId('p3-new-early-refused', {}, { timeout: 2000 });
    if (l === 'offline') screen.getByTestId('p3-new-early-offline');
    else expect(screen.getByTestId('p3-new-early-error').textContent).toContain(RESULT_COPY.partTitle);
    expect(name()).toBe('Salsa Sunday');
    fireEvent.click(screen.getByText('Try again'));
    await waitFor(() => expect(upserts()).toHaveLength(2));
    // never reached the server: the same key; answered (refused): a new key at the version read again
    expect(upserts()[1].idempotency_key === upserts()[0].idempotency_key).toBe(l === 'offline');
    await waitFor(() => expect(screen.queryByTestId('p3-new-early-refused')).toBeNull());
  });

  it('review: a value undone and typed again is written again; a field added then emptied is cleared', async () => {
    seed({}, []);
    at(link());
    await screen.findByTestId('p3-new-name');
    for (const v of ['Salsa!', 'Salsa', 'Salsa!']) { await type(v); await hide(); await waitFor(() => expect(upserts().at(-1)?.command.payload.name).toBe(v), { timeout: 2000 }); }
    const keys = upserts().map((e) => e.idempotency_key);
    expect(new Set(keys).size).toBe(3);
  });

  it('review: a field sent after the create and emptied later (after a reload) is cleared', async () => {
    seed({ description: 'Bring shoes' }, []);
    const first = at(link());
    await waitFor(() => expect(upserts()).toHaveLength(1), { timeout: 2000 });
    first.unmount();
    const kept = JSON.parse(window.sessionStorage.getItem('p3-create-draft')!);
    window.sessionStorage.setItem('p3-create-draft', JSON.stringify({ ...kept, description: '' }));
    at(link());
    await waitFor(() => expect(upserts()).toHaveLength(2), { timeout: 2000 });
    expect(upserts()[1].command.payload.default_description).toBeNull();
  });

  it('sync while Save is pressed: one fields write, then the save goes on', async () => {
    landed = 0;
    at(FORM);
    await type('Salsa Sunday');
    await waitFor(() => expect(where()).toContain('sid='), { timeout: 2000 });
    let release = () => {};
    hold = new Promise((res) => { release = res; });
    await type('Salsa Sunday Social');
    await pause(900);
    fireEvent.click(screen.getByTestId('p3-new-save-draft'));
    release();
    await waitFor(() => expect(where()).toMatch(/^\/account\/p3\/events\//));
    expect(upserts().filter((e) => e.command.payload.name === 'Salsa Sunday Social')).toHaveLength(1);
  });
});

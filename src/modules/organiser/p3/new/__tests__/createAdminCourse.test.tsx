// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/** An admin makes a course for the organiser they picked, and a link fills the form. The server is a small fake. */
const h = vi.hoisted(() => ({
  admin: true, home: [] as unknown[], rpc: vi.fn(), invoke: vi.fn(), token: 't1' as string | null, editor: true, saves: [] as Record<string, unknown>[],
  answer: (async () => ({ data: { ok: true }, error: null })) as () => Promise<unknown>,
}));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: h.admin, isPending: false, isError: false, refetch: vi.fn() }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  const on = ['organiserDraftV2', 'organiserLookCreate', 'organiserMatchCreate'];
  return { flags: new Proxy(real.flags, { get: (t, k) => (on.includes(k as string) ? true : k === 'organiserEditorV2' ? h.editor : t[k as string]) }) };
});
vi.mock('@/integrations/supabase/client', () => {
  const from = (table: string) => {
    const data = table === 'organiser_profiles' ? ['a:Amber Dance', 'b:Bachata Lab', 'm:My Own Socials'].map((x) => ({ id: x[0], name: x.slice(2), avatar_url: null, city_id: 'c1', lifecycle_status: 'live', is_active: null })) : [];
    const q: Record<string, unknown> = { then: (ok: (v: unknown) => unknown) => Promise.resolve({ data, error: null }).then(ok) };
    for (const m of ['select', 'order', 'range', 'in', 'eq', 'not', 'maybeSingle', 'limit', 'is']) q[m] = () => q;
    return q;
  };
  return { supabase: { rpc: h.rpc, from, storage: { from: vi.fn() }, functions: { invoke: h.invoke }, auth: { getSession: async () => ({ data: { session: h.token ? { access_token: h.token } : null } }) } } };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2027-01-05' }));
vi.mock('@/modules/organiser/shared/createCity', () => ({ resolveCreateCityId: async () => 'c1' }));

import CreateFlow from '../CreateFlow';
import '../course/CourseJourney';
import { DRAFT_STORE_KEY, parseStoredDraft } from '../model';
import { keepCourse, keptCourses, newCourse } from '../course/useCourseSave';
import { blankCourse } from '../course/courseMake';
import { P3_BASE, P3_PATHS } from '../../shell/paths';

const mine = (id: string, name: string) => ({ id, name, slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] });
const online = (on: boolean) => Object.defineProperty(navigator, 'onLine', { value: on, configurable: true });
beforeEach(() => {
  sessionStorage.clear(); localStorage.clear(); online(true);
  window.scrollTo = vi.fn() as never; Element.prototype.scrollIntoView = vi.fn();
  Object.assign(h, { admin: true, home: [mine('m', 'My Own Socials')], token: 't1', editor: true, saves: [], answer: async () => ({ data: { ok: true }, error: null }) });
  h.invoke.mockReset();
  h.rpc.mockReset().mockImplementation(async (fn: string, a: Record<string, unknown>) => {
    if (fn === 'organiser_home_v1') return { data: { today: '2027-01-05', organisers: h.home }, error: null };
    if (fn === 'organiser_save_course_v1') { h.saves.push(a); return h.answer(); }
    return { data: [], error: null };
  });
});
afterEach(cleanup);

function Where() { const { pathname, search } = useLocation(); return <output data-testid="where">{pathname + search}</output>; }
const at = (path: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}><Routes><Route path={`${P3_BASE}/create`} element={<CreateFlow />} /><Route path="*" element={<span />} /></Routes><Where /></MemoryRouter>
  </QueryClientProvider>,
);
const where = () => screen.getByTestId('where').textContent ?? '';
const tap = (word: string) => fireEvent.click(screen.getByText(word).closest('button') as HTMLButtonElement);
const step1 = () => screen.findByTestId('p3-new-kind');
const kept = (org: string) => keptCourses('u1', org);
const typed = (org: string, name: string) => { const k = newCourse(org, undefined, { course: { ...blankCourse(), name, pattern: 'week', first: '2027-03-16', count: 6, start: '19:30', end: '20:30' }, typed: true, touched: 1 }); keepCourse('u1', k); return k; };

describe('step 1 for an admin', () => {
  it('offers a course for the picked organiser, once "For X", and the festival as before', async () => {
    at(P3_PATHS.createFor('b'));
    const page = await step1();
    expect(page.textContent?.match(/For Bachata Lab/g)).toHaveLength(1);
    expect(screen.getByText('A course')).toBeTruthy();
    expect(page.textContent).not.toContain('Coming soon');
    tap('Festival over several days');
    expect(where()).toBe(`${P3_PATHS.create}/festival`);
  });
  it('the new editor off: the festival is still coming soon', async () => {
    h.editor = false;
    at(P3_PATHS.createFor('b'));
    expect((await step1()).textContent).toContain('Festival over several days? Coming soon.');
  });
  it('a course opens for the picked organiser, never the admin\u2019s own page', async () => {
    at(P3_PATHS.createFor('b'));
    await step1(); tap('A course'); tap('Next');
    await waitFor(() => expect(where()).toContain('at=course&o=b'));
    expect(await screen.findByText('Bachata Lab')).toBeTruthy();
  });
  it('Change goes to the picker', async () => {
    at(P3_PATHS.createFor('b'));
    await step1(); tap('Change');
    expect(where()).toBe(P3_PATHS.create);
  });
  it('an unfinished course is listed only under its own organiser, and opens with what was typed', async () => {
    typed('b', 'Bachata Basics');
    at(P3_PATHS.createFor('a'));
    expect((await step1()).textContent).not.toContain('Bachata Basics');
    cleanup();
    at(P3_PATHS.createFor('b'));
    expect((await step1()).textContent).toContain('Bachata Basics'); tap('Carry on');
    expect(await screen.findByDisplayValue('Bachata Basics')).toBeTruthy();
  });
  it('a course link under another organiser never shows it', async () => {
    const k = typed('b', 'Bachata Basics');
    at(P3_PATHS.createCourse('a', k.id));
    await screen.findByText('Amber Dance');
    expect(screen.queryByDisplayValue('Bachata Basics')).toBeNull();
    expect(kept('b')).toHaveLength(1);
  });
});

describe('saving the course', () => {
  const open = async () => { const k = typed('b', 'Bachata Basics'); at(P3_PATHS.createCourse('b', k.id)); await screen.findByDisplayValue('Bachata Basics'); return k; };
  const later = () => screen.getByText('Finish later').closest('button') as HTMLButtonElement;
  it('goes to the picked organiser, once for two taps', async () => {
    let done: (v: unknown) => void = () => undefined;
    h.answer = () => new Promise((r) => { done = r; });
    await open();
    const b = later();
    fireEvent.click(b); fireEvent.click(b);
    await waitFor(() => expect(h.saves).toHaveLength(1));
    expect(JSON.stringify(h.saves[0].p_payload)).toContain('_id":"b"');
    await act(async () => { done({ data: { ok: true }, error: null }); });
    await waitFor(() => expect(kept('b')[0].server).toBe(true));
    expect(h.saves).toHaveLength(1);
  });
  it.each([
    ['refused', async () => ({ data: null, error: { code: 'P0001', message: 'permission_denied: series.upsert (create) needs a live organiser' } })],
    ['no signal', async () => { throw new TypeError('Failed to fetch'); }],
  ])('%s: what was typed is still here', async (_, answer) => {
    h.answer = answer;
    await open();
    fireEvent.click(later());
    await waitFor(() => expect(h.saves).toHaveLength(1));
    await waitFor(() => expect((screen.getByText(/Finish later|Try again/).closest('button') as HTMLButtonElement).disabled).toBe(false));
    expect(screen.getByDisplayValue('Bachata Basics')).toBeTruthy();
    expect(kept('b')[0]).toMatchObject({ server: false, course: { name: 'Bachata Basics' } });
  });
});

describe('paste a link', () => {
  const LINK = 'https://www.facebook.com/events/1';
  const PARSED = { title: 'Bachata Friday Social', category: 'party', format: 'one_off', date_iso: '2027-01-15', start_time_hhmm: '20:00', end_time_hhmm: '23:00', venue_name: 'The Crypt', recurrence: null };
  const box = () => screen.getByLabelText('Event link') as HTMLInputElement;
  const start = async (link = LINK) => {
    at(P3_PATHS.createFor(h.admin ? 'b' : 'm'));
    await step1(); tap('Paste a link');
    fireEvent.change(box(), { target: { value: link } });
  };
  const refuse = (status: number, body: unknown) => h.invoke.mockResolvedValue({ data: null, error: { context: new Response(JSON.stringify(body), { status }) } });

  it.each([[true, 'b'], [false, 'm']])('fills the usual form (admin %s), sent once for two taps with the person\u2019s own token', async (admin, org) => {
    h.admin = admin;
    h.invoke.mockResolvedValue({ data: { ok: true, parsed: PARSED }, error: null });
    await start();
    const go = screen.getByText('Fill the form');
    fireEvent.click(go); fireEvent.click(go);
    expect(await screen.findByText('Read from your link. Please check.')).toBeTruthy();
    expect(h.invoke).toHaveBeenCalledTimes(1);
    expect(h.invoke.mock.calls[0]).toMatchObject(['event-smart-import', { body: { event_link: LINK }, headers: { Authorization: 'Bearer t1' } }]);
    expect(screen.getByTestId('nn-name').textContent).toBe('Bachata Friday Social');
    expect(screen.getByText('The link says: The Crypt')).toBeTruthy();
    expect(parseStoredDraft(sessionStorage.getItem(DRAFT_STORE_KEY))?.organiserId).toBe(org);
    expect(h.rpc.mock.calls.some(([fn]) => fn === 'organiser_save_course_v1')).toBe(false);
  });
  it.each([
    ['could not read', 200, { ok: false, error: 'no_fields_extracted' }, 'We could not read that link. Check it, or type the event in.'],
    ['used up', 429, { ok: false, error: 'daily_limit' }, 'Link reading is used up for this month. Type the event in.'],
    ['signed out', 401, { ok: false, error: 'unauthenticated' }, 'Your sign-in ended. Sign in again.'],
  ])('%s: says so and keeps the link', async (_, status, body, words) => {
    if (status === 200) h.invoke.mockResolvedValue({ data: body, error: null }); else refuse(status, body);
    await start(); tap('Fill the form');
    expect(await screen.findByText(words)).toBeTruthy();
    expect(box().value).toBe(LINK);
  });
  it('not a web link: nothing is sent', async () => {
    await start('bachata friday'); tap('Fill the form');
    expect(await screen.findByText('That is not a web link. A link starts with https://')).toBeTruthy();
    expect(h.invoke).not.toHaveBeenCalled();
  });
  it('no signal: nothing is sent, the link stays, and it works when the signal is back', async () => {
    h.invoke.mockResolvedValue({ data: { ok: true, parsed: PARSED }, error: null });
    await start();
    act(() => { online(false); window.dispatchEvent(new Event('offline')); });
    expect((screen.getByText('Fill the form') as HTMLButtonElement).disabled).toBe(true);
    act(() => { online(true); window.dispatchEvent(new Event('online')); });
    expect(box().value).toBe(LINK);
    tap('Fill the form');
    expect(await screen.findByText('Read from your link. Please check.')).toBeTruthy();
  });
  it('Back while reading: the late answer changes nothing', async () => {
    let done: (v: unknown) => void = () => undefined;
    h.invoke.mockImplementation(() => new Promise((r) => { done = r; }));
    await start(); tap('Fill the form');
    await waitFor(() => expect(h.invoke).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByTestId('org-back'));
    await step1();
    const before = where();
    await act(async () => { done({ data: { ok: true, parsed: PARSED }, error: null }); });
    expect(where()).toBe(before);
    expect(sessionStorage.getItem(DRAFT_STORE_KEY)).toBeNull();
  });
  it('signing in comes back to the link', async () => {
    h.token = null;
    await start(); tap('Fill the form');
    fireEvent.click(await screen.findByText('Sign in'));
    expect(h.invoke).not.toHaveBeenCalled();
    cleanup();
    at(P3_PATHS.createFor('b'));
    await screen.findByTestId('p3-link-screen');
    expect(box().value).toBe(LINK);
  });
  it('somebody with no organiser page sees neither', async () => {
    Object.assign(h, { admin: false, home: [] });
    at(P3_PATHS.create);
    await waitFor(() => expect(h.rpc).toHaveBeenCalled());
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(screen.queryByText('Paste a link')).toBeNull();
    expect(screen.queryByText('A course')).toBeNull();
  });
});

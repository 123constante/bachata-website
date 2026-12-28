// @vitest-environment jsdom
/** Teacher and DJ home on (made-up) server answers: every state of the drawn screen, in both roles, and the six situations. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const h = vi.hoisted(() => ({ rpc: vi.fn(), error: vi.fn(), success: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc: (...a: unknown[]) => h.rpc(...a), from: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: h.success, error: h.error } }));

import TeacherAreaPage from '../teacher/TeacherAreaPage';
import DjAreaPage from '../dj/DjAreaPage';
import { WORDS } from '../shared/look/words';
import type { Role } from '../shared/fieldRegistry';

type Answer = { data: unknown; error: { message: string } | null } | 'hang';
const ok = (data: unknown): Answer => ({ data, error: null });
const fail = (message = 'boom'): Answer => ({ data: null, error: { message } });
const DETAILS: Record<Role, Record<string, unknown>> = {
  teacher: { years_teaching: 6, teaching_styles: ['Sensual'], offers_private: null, private_lesson_types: [], private_lesson_locations: [], private_travel_distance: null, partner_role: null },
  dj: { dj_name: 'DJ Luna', genres: ['Bachata'], soundcloud: null, mixcloud: null, pricing: null },
};
const DANCER = { profile_id: 'p1', display_name: 'Ana', avatar_url: 'https://x.example/a.jpg', based_city_id: 'c1' };
const gig = (id: string, slug: string | null = `night-${id}`, date = '2026-12-06', session: string | null = null) =>
  ({ series_id: id, event_name: `Event ${id}`, slug, date, session_title: session });
const rolesHeld = (...held: string[]) => ok(['dancer', 'organiser', 'teacher', 'dj'].map((role) => ({ role, active: held.includes(role), complete: false })));
const progress = (declined: string[] = []) => ok({ percent: 50, required_left: 0, publish_ready: true, steps: [], declined });

let answers: Record<string, Answer>;
const calls = (fn: string) => h.rpc.mock.calls.filter((c) => c[0] === fn).length;
const setShare = (fn: unknown) => Object.defineProperty(navigator, 'share', { value: fn, configurable: true, writable: true });

beforeEach(() => {
  h.error.mockReset();
  h.success.mockReset();
  answers = { my_roles_v1: rolesHeld('dancer', 'teacher', 'dj'), my_profile_progress_v1: progress(), my_lineup_appearances_v1: ok([]), my_dancer_edit_v1: ok(DANCER) };
  h.rpc.mockReset().mockImplementation((fn: string, args: { p_role: Role }) => {
    const a = answers[fn] ?? (fn === 'my_role_details_v1' ? ok({ role: args.p_role, person_id: 'p1', details: DETAILS[args.p_role] }) : fail(`unexpected ${fn}`));
    return a === 'hang' ? new Promise(() => {}) : Promise.resolve(a);
  });
});
afterEach(() => {
  cleanup();
  onlineManager.setOnline(true);
  delete (navigator as unknown as Record<string, unknown>).share;
  vi.unstubAllGlobals();
});

const Where = () => { const l = useLocation(); return <p data-testid="where">{l.pathname + l.search}</p>; };
const ROLES = [
  ['teacher', TeacherAreaPage, '/account/t', '/teachers/p1', '4 of 9 details added', 'Ana'],
  ['dj', DjAreaPage, '/account/dj', '/djs/p1', '4 of 7 details added', 'DJ Luna'],
] as const;

describe.each(ROLES)('%s home', (role, Page, at, publicPage, line, name) => {
  const w = WORDS[role];
  const label = role === 'dj' ? 'DJ' : 'Teacher';
  const mount = () => render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[at]}>
        <Routes>
          <Route path={at} element={<Page />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  const main = () => screen.findByTestId('main');

  it('live page and an event: number, next event, one orange button, page row', async () => {
    answers.my_lineup_appearances_v1 = ok([gig('a', 'night-a', '2026-12-06', 'Improvers'), gig('a', 'night-a', '2026-12-13'), gig('b', null, '2026-12-20')]);
    mount();
    await waitFor(() => expect(screen.getByTestId('count').textContent).toBe('3'));
    expect(screen.getByText(w.many)).toBeTruthy();
    expect(screen.getByTestId('hero-line').textContent).toBe('Next: Event a, Sun 6 Dec');
    expect((await main()).textContent).toBe(w.tell);
    expect(screen.getByTestId('measure').textContent).toBe(line);
    const card = screen.getByTestId('page-card');
    expect(card.textContent).toContain(name);
    expect(within(card).getByText('Live')).toBeTruthy();
    const [a, b] = screen.getAllByTestId('gig');
    expect(a.textContent).toContain('Sun 6 Dec, Improvers');
    expect(a.textContent).toContain('and 1 more date');
    expect(b.textContent).toContain('No page yet');
    expect(within(b).queryAllByRole('button')).toHaveLength(0);
    // Nothing to share: the space is kept, no empty raised circle.
    expect(b.querySelector('.th-icon-btn')).toBeNull();
    expect((b.lastElementChild as HTMLElement).style.width).toBe('44px');
    // The kept place for "Add your class" has no button.
    expect(within(screen.getByTestId('soon')).queryAllByRole('button')).toHaveLength(0);
  });

  it('one date reads as one', async () => {
    answers.my_lineup_appearances_v1 = ok([gig('a')]);
    mount();
    expect(await screen.findByText(w.one)).toBeTruthy();
  });

  it('nothing coming up: says what happens next, and the button shares the page', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setShare(share);
    mount();
    expect((await screen.findByTestId('lineup-empty')).textContent).toBe(`${w.emptyHead}${w.emptyDo} ${w.emptySend}`);
    expect(screen.getByTestId('count').textContent).toBe('0');
    expect((await main()).textContent).toBe('Share my page');
    fireEvent.click(await main());
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(share.mock.calls[0][0].url).toBe(window.location.origin + publicPage);
    expect(share.mock.calls[0][0].text).toContain(name);
  });

  it('a go-live detail is missing: the button names it and opens the details', async () => {
    answers.my_role_details_v1 = ok({ role, person_id: 'p1', details: role === 'dj' ? { ...DETAILS.dj, genres: [] } : { ...DETAILS.teacher, teaching_styles: [] } });
    mount();
    expect((await main()).textContent).toBe(w.neededFirst);
    // No share button on the screen: the empty card never says to send the page.
    expect(screen.getByTestId('lineup-empty').textContent).toBe('No line-ups yetWhen an organiser adds you to a line-up, it shows here.');
    fireEvent.click(await main());
    expect((await screen.findByTestId('where')).textContent).toBe(`${at}/details`);
  });

  it('hidden page: says why, Finish your page first, the share is the quiet one', async () => {
    // Teacher: no photo. DJ: chosen, not saved yet (a saved DJ page is open without photo or city).
    if (role === 'teacher') answers.my_dancer_edit_v1 = ok({ ...DANCER, avatar_url: null });
    else {
      answers.my_roles_v1 = rolesHeld('dancer');
      answers.my_profile_progress_v1 = ok({ percent: 50, required_left: 0, publish_ready: true, declined: [], steps: [{ area: 'dj', field: 'genres', required: false, done: false }] });
    }
    answers.my_lineup_appearances_v1 = ok([gig('a')]);
    mount();
    expect((await main()).textContent).toBe('Finish your page');
    expect(screen.getByTestId('hidden-line').textContent).toBe(role === 'dj'
      ? 'Your page is hidden. Save your DJ details so dancers can find you.'
      : 'Your page is hidden. Add a photo and city so students can find you.');
    expect(screen.getByTestId('tell-quiet').textContent).toBe(w.tell);
    expect(screen.getByText('Hidden')).toBeTruthy();
    expect(screen.queryByTestId('see-page')).toBeNull();
  });

  // Chosen at sign-up, not saved yet: the page is hidden for that reason, not for a photo the person already has.
  it.each([
    ['photo and city there', DANCER, false],
    ['no photo', { ...DANCER, avatar_url: null }, true],
    ['no city', { ...DANCER, based_city_id: null }, true],
  ] as const)('role chosen, not saved, %s: the line says to save the details', async (_n, dancer, missing) => {
    answers.my_roles_v1 = rolesHeld('dancer');
    answers.my_profile_progress_v1 = ok({ percent: 50, required_left: 0, publish_ready: true, declined: [], steps: [{ area: role, field: 'x', required: false, done: false }] });
    answers.my_dancer_edit_v1 = ok(dancer);
    mount();
    const save = `Save your ${role === 'dj' ? 'DJ' : 'teacher'} details`;
    // A DJ page never needs the photo or city.
    const todo = missing && role === 'teacher' ? `${save} and add a photo and city` : save;
    expect((await screen.findByTestId('hidden-line')).textContent).toBe(`Your page is hidden. ${todo} so ${w.people} can find you.`);
    fireEvent.click(await main());
    expect((await screen.findByTestId('where')).textContent).toBe(`${at}/details`);
  });

  it('Edit details, See my page and a row go where they say', async () => {
    answers.my_lineup_appearances_v1 = ok([gig('a')]);
    mount();
    fireEvent.click(await screen.findByTestId('edit'));
    expect((await screen.findByTestId('where')).textContent).toBe(`${at}/details`);
    cleanup();
    mount();
    fireEvent.click(await screen.findByTestId('see-page'));
    expect((await screen.findByTestId('where')).textContent).toBe(publicPage);
    cleanup();
    mount();
    fireEvent.click(within(await screen.findByTestId('gig')).getAllByRole('button')[0]);
    expect((await screen.findByTestId('where')).textContent).toBe('/event/night-a');
  });

  it.each([[10, 10, false], [11, 10, true], [130, 10, true]] as const)('%i events: %i rows first', async (n, first, more) => {
    answers.my_lineup_appearances_v1 = ok(Array.from({ length: n }, (_, i) => gig(String(i))));
    mount();
    expect(await screen.findAllByTestId('gig')).toHaveLength(first);
    expect(screen.queryByTestId('show-all') !== null).toBe(more);
    if (!more) return;
    expect(screen.getByTestId('show-all').textContent).toBe(`Show all ${n}`);
    fireEvent.click(screen.getByTestId('show-all'));
    expect(screen.getAllByTestId('gig')).toHaveLength(n);
    // Reload or back: starts at ten again and works.
    cleanup();
    mount();
    expect(await screen.findAllByTestId('gig')).toHaveLength(first);
  });

  // ---- situations ----
  it('signed out: one action, back to this screen after', async () => {
    answers.my_role_details_v1 = fail('not_signed_in');
    mount();
    const card = await screen.findByTestId('blocked');
    expect(card.textContent).toContain('You are signed out');
    expect(screen.queryByTestId('page-card')).toBeNull();
    fireEvent.click(within(card).getByRole('button', { name: 'Sign in' }));
    const to = new URL((await screen.findByTestId('where')).textContent!, 'https://x.example');
    expect(to.pathname).toBe('/auth');
    expect(to.searchParams.get('returnTo')).toBe(at);
  });

  it('no dancer profile: one action to finish it', async () => {
    answers.my_role_details_v1 = fail('no_profile');
    mount();
    fireEvent.click(within(await screen.findByTestId('blocked')).getByRole('button', { name: 'Finish your dancer profile' }));
    expect((await screen.findByTestId('where')).textContent).toBe('/finish-profile');
  });

  it.each([['dancer only', [], 'Not added'], ['said no', [role], 'You said no']] as const)('%s: one Add button, no counts', async (_n, declined, tag) => {
    answers.my_roles_v1 = rolesHeld('dancer');
    answers.my_profile_progress_v1 = progress([...declined]);
    mount();
    const card = await screen.findByTestId('not-added');
    expect(card.textContent).toContain(tag);
    expect(screen.queryByTestId('measure')).toBeNull();
    expect(screen.queryByTestId('count')).toBeNull();
    fireEvent.click(screen.getByTestId('add-area'));
    expect(await screen.findByTestId(`do-you-${role}-skip`)).toBeTruthy();
  });

  it('holds only the other role: this one is not added', async () => {
    answers.my_roles_v1 = rolesHeld('dancer', role === 'dj' ? 'teacher' : 'dj');
    mount();
    expect(await screen.findByTestId('not-added')).toBeTruthy();
  });

  it('nothing loaded: a plain error, and Try again asks again and recovers', async () => {
    answers.my_roles_v1 = fail();
    mount();
    const card = await screen.findByTestId('error');
    expect(screen.queryByTestId('not-added')).toBeNull();
    const before = calls('my_roles_v1');
    answers.my_roles_v1 = rolesHeld('dancer', role);
    fireEvent.click(within(card).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('page-card')).toBeTruthy();
    expect(calls('my_roles_v1')).toBeGreaterThan(before);
  });

  it('no signal from the start: the error, not a loading screen for ever', async () => {
    onlineManager.setOnline(false);
    mount();
    expect(await screen.findByTestId('error')).toBeTruthy();
    expect(screen.queryByTestId('count')).toBeNull();
  });

  it('line-ups failed: no number, the page row stays, Try again brings them', async () => {
    answers.my_lineup_appearances_v1 = fail();
    mount();
    const err = await screen.findByTestId('lineup-error');
    expect(screen.getByTestId('count').textContent).not.toMatch(/\d/);
    expect(screen.queryByTestId('lineup-empty')).toBeNull();
    expect(screen.getByTestId('measure').textContent).toBe(line);
    answers.my_lineup_appearances_v1 = ok([gig('a')]);
    fireEvent.click(within(err).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('gig')).toBeTruthy();
  });

  it.each(['my_role_details_v1', 'my_dancer_edit_v1'])('%s failed: no count, never called hidden, the line-up stays, Try again recovers', async (fn) => {
    answers.my_lineup_appearances_v1 = ok([gig('a')]);
    answers[fn] = fail();
    mount();
    expect((await screen.findByTestId('details-error')).textContent).toBe('Your page details did not load.');
    expect(screen.queryByTestId('measure')).toBeNull();
    expect(screen.queryByText('Hidden')).toBeNull();
    expect(await screen.findByTestId('gig')).toBeTruthy();
    expect((await main()).textContent).toBe(w.tell);
    if (fn === 'my_dancer_edit_v1') answers[fn] = ok(DANCER);
    else delete answers[fn];
    fireEvent.click(within(screen.getByTestId('page-card')).getByRole('button', { name: 'Try again' }));
    expect((await screen.findByTestId('measure')).textContent).toBe(line);
  });

  it.each(['my_roles_v1', 'my_profile_progress_v1', 'my_role_details_v1', 'my_dancer_edit_v1'])('%s on its way: loading, no facts', async (fn) => {
    answers[fn] = 'hang';
    mount();
    expect(await screen.findByLabelText(`Loading your ${label} details`)).toBeTruthy();
    await new Promise((r) => setTimeout(r, 20));
    for (const id of ['page-card', 'count', 'not-added', 'error', 'blocked']) expect(screen.queryByTestId(id)).toBeNull();
  });

  it('line-ups on their way: no number, no "No line-ups yet", no button; then the right ones', async () => {
    let arrive: (a: unknown) => void = () => undefined;
    const base = h.rpc.getMockImplementation()!;
    h.rpc.mockImplementation((fn: string, args: { p_role: Role }) => (fn === 'my_lineup_appearances_v1' ? new Promise((r) => { arrive = r; }) : base(fn, args)));
    mount();
    await screen.findByTestId('page-card');
    expect(screen.getByTestId('hero').textContent).toBe('');
    expect(screen.queryByText(/No line-ups yet/)).toBeNull();
    expect(screen.queryByText('Share my page')).toBeNull();
    expect(screen.queryByTestId('main')).toBeNull();
    // The same space as the button that follows, so nothing jumps.
    expect(screen.getByTestId('main-loading').style.height).toBe('56px');
    expect(screen.getAllByLabelText('Loading your line-ups').length).toBeGreaterThan(0);
    expect(screen.queryByTestId('count')).toBeNull();
    expect(screen.queryByTestId('lineup-empty')).toBeNull();
    arrive(ok([gig('a')]));
    expect((await main()).textContent).toBe(w.tell);
    expect(screen.getByTestId('hero-line').textContent).toBe('Next: Event a, Sun 6 Dec');
    expect(screen.queryByTestId('main-loading')).toBeNull();
  });

  it('hidden page: Finish your page shows at once, before the line-ups; the empty card does not say to send the page', async () => {
    answers.my_roles_v1 = rolesHeld('dancer');
    answers.my_profile_progress_v1 = ok({ percent: 50, required_left: 0, publish_ready: true, declined: [], steps: [{ area: role, field: 'x', required: false, done: false }] });
    answers.my_lineup_appearances_v1 = 'hang';
    mount();
    expect((await main()).textContent).toBe('Finish your page');
    expect(screen.getByTestId('hidden-line')).toBeTruthy();
    cleanup();
    answers.my_lineup_appearances_v1 = ok([]);
    mount();
    expect((await screen.findByTestId('lineup-empty')).textContent).toBe('No line-ups yetWhen an organiser adds you to a line-up, it shows here.');
  });

  it('a second tap on share does not open a second sheet; cancelling says nothing; then it works again', async () => {
    let cancel: (e: Error) => void = () => undefined;
    const share = vi.fn(() => new Promise((_r, reject) => { cancel = reject; }));
    setShare(share);
    answers.my_lineup_appearances_v1 = ok([gig('a')]);
    mount();
    await waitFor(() => expect(screen.getByTestId('main').textContent).toBe(w.tell));
    fireEvent.click(screen.getByTestId('main'));
    fireEvent.click(screen.getByTestId('main'));
    fireEvent.click(screen.getByTestId('gig-share'));
    expect(share).toHaveBeenCalledTimes(1);
    cancel(Object.assign(new Error('x'), { name: 'AbortError' }));
    await new Promise((r) => setTimeout(r, 20));
    expect(h.error).not.toHaveBeenCalled();
    expect(h.success).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('gig-share'));
    expect(share).toHaveBeenCalledTimes(2);
    cancel(Object.assign(new Error('x'), { name: 'AbortError' }));
    await new Promise((r) => setTimeout(r, 0));
  });
});

it('teacher, page not known and nothing to share: the button does not send a link that may not open', async () => {
  const share = vi.fn().mockResolvedValue(undefined);
  setShare(share);
  answers.my_dancer_edit_v1 = fail();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><TeacherAreaPage /></MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByTestId('details-error');
  const before = calls('my_dancer_edit_v1');
  fireEvent.click(screen.getByTestId('main'));
  expect(share).not.toHaveBeenCalled();
  expect(h.error).toHaveBeenCalledWith('Your page details did not load.');
  await waitFor(() => expect(calls('my_dancer_edit_v1')).toBe(before + 1));
});

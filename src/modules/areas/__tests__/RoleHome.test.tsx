// @vitest-environment jsdom
/** Teacher and DJ home, My classes and Share my page on (made-up) server answers: every state of the drawn screens
 *  ("three doors", docs/design/teacher-area-redraw), in both roles, and the six situations. */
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
import { RoleSubPage } from '../shared/RoleAreaPage';
import { DEFAULT_AREA_PATHS } from '../shared/paths';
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
  ['teacher', TeacherAreaPage, '/account/t', '/teachers/p1', '5 left', 'Ana'],
  ['dj', DjAreaPage, '/account/dj', '/djs/p1', '3 left', 'DJ Luna'],
] as const;
const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const blocked = { dancerProfile: '/finish-profile', signIn: '/auth' };

describe.each(ROLES)('%s home', (role, Page, at, publicPage, left, name) => {
  const w = WORDS[role];
  const label = role === 'dj' ? 'DJ' : 'teacher';
  const mount = (path: string = at) => render(
    <QueryClientProvider client={client()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={at} element={<Page />} />
          {(['classes', 'share'] as const).map((s) => <Route key={s} path={`${at}/${s}`} element={<RoleSubPage role={role} screen={s} paths={{ ...DEFAULT_AREA_PATHS[role], blocked }} />} />)}
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  const main = () => screen.findByTestId('main');
  const where = async () => (await screen.findByTestId('where')).textContent;
  const chosenNotSaved = () => {
    answers.my_roles_v1 = rolesHeld('dancer');
    answers.my_profile_progress_v1 = ok({ percent: 50, required_left: 0, publish_ready: true, declined: [], steps: [{ area: role, field: 'x', required: false, done: false }] });
  };

  it('live page and an event: the next date, one orange button, three doors', async () => {
    answers.my_lineup_appearances_v1 = ok([gig('a', 'night-a', '2026-12-06'), gig('a', 'night-a', '2026-12-13'), gig('b', null, '2026-12-20')]);
    mount();
    expect((await main()).textContent).toBe(w.tell);
    expect(screen.getByTestId('hero').textContent).toContain('Sun 6 Dec');
    expect(screen.getByTestId('next-event').textContent).toContain('Event a');
    expect(screen.getByTestId('count').textContent).toBe('3');
    expect(screen.getByTestId('door-classes').textContent).toBe(`3${role === 'dj' ? 'My events' : 'My classes'}dates coming up`);
    expect(screen.getByTestId('door-share').textContent).toBe('Share my pageLive');
    expect(screen.getByTestId('measure').textContent).toBe(left);
  });

  it('the doors, the event and the button go where they say', async () => {
    answers.my_lineup_appearances_v1 = ok([gig('a')]);
    for (const [id, to] of [['edit', `${at}/details`], ['next-event', '/event/night-a']] as const) {
      mount();
      fireEvent.click(await screen.findByTestId(id));
      expect(await where()).toBe(to);
      cleanup();
    }
    mount();
    fireEvent.click(await screen.findByTestId('door-classes'));
    expect(await screen.findByTestId('my-classes')).toBeTruthy();
    fireEvent.click(screen.getByTestId('area-back'));
    fireEvent.click(await screen.findByTestId('door-share'));
    expect(await screen.findByTestId('share-page')).toBeTruthy();
  });

  it('Tell shares the next event', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setShare(share);
    answers.my_lineup_appearances_v1 = ok([gig('a')]);
    mount();
    fireEvent.click(await main());
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(share.mock.calls[0][0].url).toContain('night-a');
  });

  it('the next event has no page: Tell shares the later one and names it', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setShare(share);
    answers.my_lineup_appearances_v1 = ok([gig('a', null, '2026-12-06'), gig('b', 'night-b', '2026-12-13')]);
    mount();
    expect((await main()).textContent).toBe('Share Sun 13 Dec: Event b');
    expect(screen.getByTestId('hero').textContent).toContain('No page to share for this one yet.');
    expect(screen.queryByTestId('next-event')).toBeNull();
    expect(screen.queryByTestId('door-share')).toBeNull();
    fireEvent.click(await main());
    await waitFor(() => expect(share.mock.calls[0][0].url).toContain('night-b'));
    fireEvent.click(screen.getByTestId('share-quiet'));
    expect(await screen.findByTestId('share-page')).toBeTruthy();
  });

  it('no event has a page: the button is Share my page', async () => {
    answers.my_lineup_appearances_v1 = ok([gig('a', null)]);
    mount();
    expect((await main()).textContent).toBe('Share my page');
    expect(screen.queryByTestId('share-quiet')).toBeNull();
  });

  it('nothing coming up: send your page, classes door not tappable', async () => {
    mount();
    expect((await main()).textContent).toBe('Share my page');
    expect(screen.getByText('Send your page to organisers')).toBeTruthy();
    expect(screen.getByText('Your page is live')).toBeTruthy();
    expect(screen.getByTestId('door-classes').tagName).toBe('DIV');
    expect(screen.getByTestId('door-classes').textContent).toContain('None yet');
    fireEvent.click(await main());
    expect(await screen.findByTestId('share-page')).toBeTruthy();
  });

  it('a go-live detail is missing and nothing coming up: the button names it and opens that row', async () => {
    answers.my_role_details_v1 = ok({ role, person_id: 'p1', details: role === 'dj' ? { ...DETAILS.dj, genres: [] } : { ...DETAILS.teacher, teaching_styles: [] } });
    mount();
    expect((await main()).textContent).toBe(role === 'dj' ? 'Add my music' : 'Add my styles');
    fireEvent.click(await main());
    expect(await where()).toBe(`${at}/details/${role === 'dj' ? 'music' : 'styles'}`);
  });

  if (role === 'dj') it('no DJ name yet: the button opens the DJ name', async () => {
    answers.my_role_details_v1 = ok({ role, person_id: 'p1', details: { ...DETAILS.dj, dj_name: null, genres: [] } });
    mount();
    expect((await main()).textContent).toBe('Add my DJ name');
    fireEvent.click(await main());
    expect(await where()).toBe(`${at}/details/dj-name`);
  });

  it('a next date beats a missing detail', async () => {
    answers.my_role_details_v1 = ok({ role, person_id: 'p1', details: role === 'dj' ? { ...DETAILS.dj, genres: [] } : { ...DETAILS.teacher, teaching_styles: [] } });
    answers.my_lineup_appearances_v1 = ok([gig('a')]);
    mount();
    expect((await main()).textContent).toBe(w.tell);
  });

  it.each([
    ['photo and city there', DANCER],
    ['no photo', { ...DANCER, avatar_url: null }],
    ['no city', { ...DANCER, based_city_id: null }],
  ] as const)('role chosen, not saved, %s: hidden, one step, nothing called live', async (_n, dancer) => {
    chosenNotSaved();
    answers.my_dancer_edit_v1 = ok(dancer);
    answers.my_lineup_appearances_v1 = ok([gig('a')]);
    const needsPhoto = role === 'teacher' && (!dancer.avatar_url || !dancer.based_city_id);
    // The server switches a DJ page on when a DJ detail is saved (save_my_role_v1): the city never does.
    if (role === 'dj') answers.my_role_details_v1 = ok({ role, person_id: 'p1', details: { ...DETAILS.dj, dj_name: null, genres: [] } });
    mount();
    expect((await main()).textContent).toBe(role === 'dj' ? 'Add my DJ name' : needsPhoto ? 'All my details' : 'Finish your page');
    await screen.findByTestId('tell-quiet');
    expect(screen.getByTestId('hidden-line').textContent).toBe(needsPhoto
      ? `Your page is hidden.Add your photo and city, so ${w.people} can find you.`
      : `Your page is hidden.${role === 'dj' ? 'Add your DJ name' : 'Check your city and save it again'}, so ${w.people} can find you.`);
    expect(screen.queryByTestId('door-share')).toBeNull();
    expect(screen.queryByTestId('edit')).toBeNull();
    expect(screen.queryByTestId('door-classes') !== null).toBe(needsPhoto);
    fireEvent.click(await main());
    // Saving the city again shows a teacher page; a DJ page needs a DJ detail.
    expect(await where()).toBe(role === 'dj' ? `${at}/details/dj-name` : needsPhoto ? `${at}/details` : `${at}/details/city`);
  });

  if (role === 'dj') it.each([
    ['no DJ name', { dj_name: ' ', genres: ['Bachata'] }, 'Add your DJ name, so', 'Add my DJ name', 'details/dj-name', 'Add your DJ name first.'],
    ['no music', { genres: [] }, 'Add the music you play, so', 'Add my music', 'details/music', 'Add the music you play first.'],
    ['both there', {}, 'Change one DJ detail and save it. Still hidden? Message us.', 'Finish your page', 'details', 'Save your DJ details first.'],
  ] as const)('hidden DJ page, %s: the words and the button name what is missing, never the city', async (_n, over, line, button, to, shareLine) => {
    chosenNotSaved();
    answers.my_role_details_v1 = ok({ role, person_id: 'p1', details: { ...DETAILS.dj, ...over } });
    mount(`${at}/share`);
    expect((await screen.findByTestId('hidden-line')).textContent).toBe(`Your page is hidden. ${shareLine}`);
    cleanup();
    mount();
    expect((await screen.findByTestId('hidden-line')).textContent).toContain(line);
    expect(screen.getByTestId('hidden-line').textContent).not.toMatch(/city|students/);
    expect((await main()).textContent).toBe(button);
    fireEvent.click(await main());
    expect(await where()).toBe(`${at}/${to}`);
  });
  if (role === 'dj') it('hidden DJ page whose details did not load: Try again, no advice', async () => {
    chosenNotSaved();
    answers.my_role_details_v1 = fail();
    mount();
    expect((await main()).textContent).toBe('Try again');
    expect(screen.queryByTestId('hidden-line')).toBeNull();
  });

  it('hidden page: the step shows at once, before the line-ups', async () => {
    chosenNotSaved();
    answers.my_lineup_appearances_v1 = 'hang';
    mount();
    expect((await main()).textContent).toBe('Finish your page');
    expect(screen.getByTestId('hidden-line')).toBeTruthy();
  });

  it.each([[10, false], [11, true], [130, true]] as const)('My classes, %i events: ten first, then Show all', async (n, more) => {
    answers.my_lineup_appearances_v1 = ok(Array.from({ length: n }, (_, i) => gig(String(i))));
    mount(`${at}/classes`);
    expect(await screen.findAllByTestId('gig')).toHaveLength(10);
    expect(screen.queryByTestId('show-all') !== null).toBe(more);
    if (!more) return;
    expect(screen.getByTestId('show-all').textContent).toBe(`Show all ${n}`);
    fireEvent.click(screen.getByTestId('show-all'));
    expect(screen.getAllByTestId('gig')).toHaveLength(n);
    cleanup();
    mount(`${at}/classes`);
    expect(await screen.findAllByTestId('gig')).toHaveLength(10);
  });

  it('My classes rows: dates, no page yet, open and share', async () => {
    answers.my_lineup_appearances_v1 = ok([gig('a', 'night-a', '2026-12-06', 'Improvers'), gig('a', 'night-a', '2026-12-13'), gig('b', null, '2026-12-20')]);
    mount(`${at}/classes`);
    const [a, b] = await screen.findAllByTestId('gig');
    expect(a.textContent).toContain('Sun 6 Dec, Improvers \u00b7 and 1 more date');
    expect(b.textContent).toContain('No page yet');
    expect(within(b).queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByText(/have no page to share yet/)).toBeTruthy();
    expect(within(screen.getByTestId('soon')).queryAllByRole('button')).toHaveLength(0);
    fireEvent.click(within(a).getAllByRole('button')[0]);
    expect(await where()).toBe('/event/night-a');
  });

  it('My classes with nothing to show goes to the home', async () => {
    mount(`${at}/classes`);
    expect(await screen.findByText('Send your page to organisers')).toBeTruthy();
  });

  it('My classes: line-ups failed, Try again brings them', async () => {
    answers.my_lineup_appearances_v1 = fail();
    mount(`${at}/classes`);
    const err = await screen.findByTestId('lineup-error');
    answers.my_lineup_appearances_v1 = ok([gig('a')]);
    fireEvent.click(within(err).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('gig')).toBeTruthy();
  });

  it('Share my page, live: Share sends the public page, See my page opens it', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setShare(share);
    mount(`${at}/share`);
    expect((await screen.findByTestId('page-address')).textContent).toBe(`${window.location.host}${publicPage}`);
    expect(screen.getByTestId('share-page').textContent).toContain(name);
    fireEvent.click(await main());
    await waitFor(() => expect(share.mock.calls[0][0].url).toBe(window.location.origin + publicPage));
    fireEvent.click(screen.getByTestId('see-page'));
    expect(await where()).toBe(publicPage);
  });

  it('Share my page, hidden: names what is missing, no Share and no See my page', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setShare(share);
    if (role === 'teacher') answers.my_dancer_edit_v1 = ok({ ...DANCER, avatar_url: null });
    else chosenNotSaved();
    mount(`${at}/share`);
    expect((await screen.findByTestId('hidden-line')).textContent).toBe(role === 'dj' ? 'Your page is hidden. Save your DJ details first.' : 'Your page is hidden. Add a photo first.');
    expect(screen.queryByTestId('see-page')).toBeNull();
    fireEvent.click(await main());
    expect(await where()).toBe(role === 'dj' ? `${at}/details` : `${at}/details/photo`);
    expect(share).not.toHaveBeenCalled();
  });

  if (role === 'teacher') it.each([
    ['no city', { ...DANCER, based_city_id: null }, 'Add my city', 'city'],
    ['no photo', { ...DANCER, avatar_url: null }, 'Add my photo', 'photo'],
    ['neither', { ...DANCER, avatar_url: null, based_city_id: null }, 'Add my photo', 'photo'],
    ['both there, role not saved', DANCER, 'Finish your teacher page', 'city'],
  ] as const)('Share my page, hidden, %s: the button opens that row', async (_n, dancer, words, row) => {
    answers.my_dancer_edit_v1 = ok(dancer);
    if (dancer === DANCER) chosenNotSaved();
    mount(`${at}/share`);
    expect((await main()).textContent).toBe(words);
    fireEvent.click(await main());
    expect(await where()).toBe(`${at}/details/${row}`);
  });

  it('Share my page: the link could not be copied, and says how to do it by hand', async () => {
    setShare(vi.fn().mockRejectedValue(new Error('no')));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('no')) }, configurable: true });
    mount(`${at}/share`);
    fireEvent.click(await main());
    expect((await screen.findByRole('alert')).textContent).toBe('Copy did not work. Press and hold the link above to copy it.');
    expect(h.error).not.toHaveBeenCalled();
  });

  it('page not known: nothing is sent, Try again asks again', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setShare(share);
    answers.my_dancer_edit_v1 = fail();
    mount(`${at}/share`);
    const err = await screen.findByTestId('details-error');
    expect(screen.queryByTestId('main')).toBeNull();
    const before = calls('my_dancer_edit_v1');
    fireEvent.click(within(err).getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(calls('my_dancer_edit_v1')).toBe(before + 1));
    expect(share).not.toHaveBeenCalled();
  });

  // ---- situations ----
  it.each(['', '/classes', '/share'])('signed out%s: one action, back to this screen after', async (sub) => {
    answers.my_role_details_v1 = fail('not_signed_in');
    mount(at + sub);
    fireEvent.click(within(await screen.findByTestId('blocked')).getByRole('button', { name: 'Sign in' }));
    const to = new URL((await where())!, 'https://x.example');
    expect(to.pathname).toBe('/auth');
    expect(to.searchParams.get('returnTo')).toBe(at + sub);
  });

  it('no dancer profile: one action to finish it', async () => {
    answers.my_role_details_v1 = fail('no_profile');
    mount();
    fireEvent.click(within(await screen.findByTestId('blocked')).getByRole('button', { name: 'Finish your dancer profile' }));
    expect(await where()).toBe('/finish-profile');
  });
  it('no dancer profile: Message us opens a chat with the right words', async () => {
    answers.my_role_details_v1 = fail('no_profile');
    const opened = vi.fn();
    vi.stubGlobal('open', opened);
    mount();
    fireEvent.click(within(await screen.findByTestId('blocked')).getByRole('button', { name: 'Message us' }));
    expect(opened).toHaveBeenCalledTimes(1);
    expect(decodeURIComponent(String(opened.mock.calls[0][0]))).toContain(role === 'dj' ? 'need help with my DJ page' : 'teacher');
  });

  it.each(['/classes', '/share'])('dancer only on %s: goes to the add-area screen', async (sub) => {
    answers.my_roles_v1 = rolesHeld('dancer');
    mount(at + sub);
    expect(await screen.findByTestId('not-added')).toBeTruthy();
  });

  it('dancer only: one Add button and Skip, no counts; Add asks first', async () => {
    answers.my_roles_v1 = rolesHeld('dancer');
    mount();
    const card = await screen.findByTestId('not-added');
    expect(card.textContent).toContain(`You have no ${label} area yet`);
    expect(screen.queryByTestId('measure')).toBeNull();
    expect(screen.queryByTestId('count')).toBeNull();
    expect(screen.getByTestId('skip-area').textContent).toBe('Skip for now');
    fireEvent.click(screen.getByTestId('add-area'));
    expect(await screen.findByTestId(`do-you-${role}-skip`)).toBeTruthy();
  });

  it('Skip for now: two taps, one write, button off while saving', async () => {
    answers.my_roles_v1 = rolesHeld('dancer');
    answers.my_role_intent_v1 = ok({ roles: [], declined: [] });
    answers.set_my_role_declined_v1 = 'hang';
    mount();
    const skip = await screen.findByTestId('skip-area');
    fireEvent.click(skip);
    fireEvent.click(skip);
    await waitFor(() => expect((screen.getByTestId('skip-area') as HTMLButtonElement).disabled).toBe(true));
    await waitFor(() => expect(calls('set_my_role_declined_v1')).toBe(1));
  });

  it('said no: says so, one Add button', async () => {
    answers.my_roles_v1 = rolesHeld('dancer');
    answers.my_profile_progress_v1 = progress([role]);
    mount();
    expect((await screen.findByTestId('not-added')).textContent).toContain('You said no');
    expect(screen.queryByTestId('skip-area')).toBeNull();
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
    expect(await screen.findByText('Send your page to organisers')).toBeTruthy();
    expect(calls('my_roles_v1')).toBeGreaterThan(before);
  });

  it('no signal from the start: the error, not a loading screen for ever', async () => {
    onlineManager.setOnline(false);
    mount();
    expect(await screen.findByTestId('error')).toBeTruthy();
    expect(screen.queryByTestId('count')).toBeNull();
  });

  it('line-ups failed: no number, share and profile stay, Try again brings them', async () => {
    answers.my_lineup_appearances_v1 = fail();
    mount();
    await screen.findByTestId('lineup-error');
    expect(screen.queryByTestId('door-classes')).toBeNull();
    expect(screen.queryByText('Send your page to organisers')).toBeNull();
    expect(screen.getByTestId('door-share')).toBeTruthy();
    expect(screen.getByTestId('measure').textContent).toBe(left);
    answers.my_lineup_appearances_v1 = ok([gig('a')]);
    fireEvent.click(await main());
    expect(await screen.findByTestId('next-event')).toBeTruthy();
  });

  it.each(['my_role_details_v1', 'my_dancer_edit_v1'])('%s failed: no profile door, never called hidden or live, classes stay, Try again recovers', async (fn) => {
    answers.my_lineup_appearances_v1 = ok([gig('a')]);
    answers[fn] = fail();
    mount();
    expect((await screen.findByTestId('details-error')).textContent).toBe('Your page details did not load.');
    expect(screen.queryByTestId('measure')).toBeNull();
    expect(screen.queryByText('Hidden')).toBeNull();
    expect(screen.queryByText('Live')).toBeNull();
    expect(await screen.findByTestId('door-classes')).toBeTruthy();
    if (fn === 'my_dancer_edit_v1') answers[fn] = ok(DANCER);
    else delete answers[fn];
    fireEvent.click(await main());
    expect((await screen.findByTestId('measure')).textContent).toBe(left);
  });

  it.each(['my_roles_v1', 'my_profile_progress_v1', 'my_role_details_v1', 'my_dancer_edit_v1'])('%s on its way: loading, no facts', async (fn) => {
    answers[fn] = 'hang';
    mount();
    expect(await screen.findByLabelText(`Loading your ${label} area`)).toBeTruthy();
    await new Promise((r) => setTimeout(r, 20));
    for (const id of ['door-share', 'count', 'not-added', 'error', 'blocked']) expect(screen.queryByTestId(id)).toBeNull();
  });

  it('line-ups on their way: no number, no button; then the right ones', async () => {
    let arrive: (a: unknown) => void = () => undefined;
    const base = h.rpc.getMockImplementation()!;
    h.rpc.mockImplementation((fn: string, args: { p_role: Role }) => (fn === 'my_lineup_appearances_v1' ? new Promise((r) => { arrive = r; }) : base(fn, args)));
    mount();
    await screen.findByTestId('door-share');
    expect(screen.queryByTestId('main')).toBeNull();
    expect(screen.queryByTestId('count')).toBeNull();
    expect(screen.queryByText('Send your page to organisers')).toBeNull();
    expect(screen.getByTestId('main-loading').style.height).toBe('56px');
    arrive(ok([gig('a')]));
    expect((await main()).textContent).toBe(w.tell);
    expect(screen.queryByTestId('main-loading')).toBeNull();
  });

  it('a second tap on share does not open a second sheet; cancelling says nothing; then it works again', async () => {
    let cancel: (e: Error) => void = () => undefined;
    const share = vi.fn(() => new Promise((_r, reject) => { cancel = reject; }));
    setShare(share);
    answers.my_lineup_appearances_v1 = ok([gig('a')]);
    mount();
    const btn = await main();
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(share).toHaveBeenCalledTimes(1);
    cancel(Object.assign(new Error('x'), { name: 'AbortError' }));
    await new Promise((r) => setTimeout(r, 20));
    expect(h.error).not.toHaveBeenCalled();
    expect(h.success).not.toHaveBeenCalled();
    fireEvent.click(btn);
    expect(share).toHaveBeenCalledTimes(2);
    cancel(Object.assign(new Error('x'), { name: 'AbortError' }));
    await new Promise((r) => setTimeout(r, 0));
  });
});

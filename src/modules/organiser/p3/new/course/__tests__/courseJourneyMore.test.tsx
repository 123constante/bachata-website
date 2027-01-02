// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { HomeOrganiser } from '@/modules/organiser/shared/selfServeApi';
import { rawWorkspace } from '@/modules/organiser/events/__tests__/fixtures';
import { blankCourse, type CourseMake } from '../courseMake';

/** What courseJourney.test.tsx leaves out: no signal, a photo, a reload, a flyer, and the real page inside the look. */
type Args = Record<string, unknown>;
const { rpc, from, channel, user, uploadEventPicture, isAdmin } = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), channel: vi.fn(), user: { id: 'u1' }, uploadEventPicture: vi.fn(), isAdmin: { on: false } }));
vi.hoisted(() => { vi.stubEnv('VITE_ENABLE_RAFFLE_V2', 'true'); }); // on in production since 21 Nov
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc, from, channel, removeChannel: vi.fn(), storage: { from: vi.fn() }, functions: { invoke: vi.fn() },
  auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
} }));
vi.mock('@/hooks/useAuth', async (real) => ({ ...(await real<object>()), useAuth: () => ({ user, isLoading: false }) }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: null, city: null, setCitySlug() {} }) }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: isAdmin.on, isLoading: false }) }));
vi.mock('@/modules/organiser/shared/createCity', () => ({ resolveCreateCityId: async () => 'c1' }));
vi.mock('@/modules/organiser/home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));
vi.mock('@/modules/organiser/events/media', async (real) => ({ ...(await real<object>()), uploadEventPicture }));
vi.mock('@/modules/organiser/shared/flyerModel', async (real) => ({
  ...(await real<object>()), checkFlyerBytes: async () => null, reencodeFlyer: async (blob: Blob) => ({ blob, mime: 'image/jpeg', ext: 'jpg', width: 8, height: 8 }),
}));
const { CourseNew, CourseOpen, PhoneCourses } = await import('../CourseJourney');
const { keepCourse, keptCourses, newCourse, readCourse } = await import('../useCourseSave');
const { fetchSeriesWorkspace } = await import('@/modules/organiser/shared/selfServeApi');
const { HowOftenStep } = await import('../../CreateStepsV2.parts');
const { ForContext } = await import('../../forStore');
const flyer = await import('../../useFlyerRead');
const { default: CreateFlow } = await import('../../CreateFlow');
await import('../coursePreview'); // the real page is big: load it before a test waits for it

const ORG = { id: 'org-1', name: 'Example Bachata', role: 'owner', city_id: 'c1', lifecycle_status: 'live', avatar_url: null, series: [] } as unknown as HomeOrganiser;
const full: CourseMake = {
  ...blankCourse(), rule: 'sign_up_first', name: 'Example course', venue: { id: 'v1', name: 'Example Hall', place: null, cityName: 'London' }, cover: 'https://example.com/a.jpg',
  pattern: 'week', first: '2027-03-16', count: 4, start: '19:30', end: '20:30', price: '80', pay: ['cash'], link: 'https://example.com/book',
  level: 'beginner', teachers: [{ id: 't1', name: 'Ana Example' }],
};
const VENUE = { id: 'v1', name: 'Example Hall', neighbourhood: null, city_name: 'London', address: '1 Example Street', postcode: 'NW1 0AA' };
const OK = { data: { ok: true }, error: null };

let site: { status: string; raffle: boolean; raffleSent: boolean[]; refuse: boolean; saves: Args[]; dates: unknown[]; venues: Promise<unknown> };
const online = (on: boolean) => Object.defineProperty(navigator, 'onLine', { value: on, configurable: true });
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  online(true);
  isAdmin.on = false;
  window.scrollTo = vi.fn() as never;
  Element.prototype.scrollIntoView = vi.fn();
  window.matchMedia = vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  rpc.mockReset();
  from.mockReset();
  channel.mockReset().mockImplementation(() => { const c = { on: () => c, subscribe: () => c, unsubscribe() {} }; return c; });
  uploadEventPicture.mockReset().mockResolvedValue('https://example.com/up.jpg');
  site = { status: 'draft', raffle: false, raffleSent: [], refuse: false, saves: [], dates: [], venues: Promise.resolve([VENUE]) };
  rpc.mockImplementation(async (fn: string, a: Args) => {
    switch (fn) {
      case 'organiser_home_v1': return { data: { today: '2027-01-05', organisers: [ORG] }, error: null };
      case 'get_organiser_venue_options_v1': return { data: await site.venues, error: null };
      case 'organiser_save_course_v1': site.saves.push(a); return OK;
      case 'organiser_raffle_nights_v1': return { data: { ok: true, series_raffle_enabled: site.raffle, nights: [] }, error: null };
      case 'organiser_raffle_series_set_v1':
        site.raffleSent.push(a.p_enabled as boolean);
        if (site.refuse) return { data: { ok: false, reason: 'raffle_locked' }, error: null };
        site.raffle = a.p_enabled as boolean;
        return OK;
      case 'admin_event_workspace_p5':
        return { data: rawWorkspace({ id: a.p_series_id, name: 'Example course', format: 'course', lifecycle_status: site.status, recurrence_rule: null, default_start_date: null }, site.dates), error: null };
      case 'series_command_p5': site.status = 'live'; return { data: { ok: true, new_version: 4 }, error: null };
      default: return { data: [], error: null };
    }
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); online(true); });

const Where = () => { const l = useLocation(); return <output data-testid="where">{l.pathname + l.search}</output>; };
const where = () => screen.getByTestId('where').textContent ?? '';
const page = (at: string, path: string, element: ReactNode) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[at]}><Routes><Route path={path} element={element} /><Route path="*" element={null} /></Routes><Where /></MemoryRouter>
  </QueryClientProvider>,
);
const show = (id: string) => page(`/create?at=course&o=org-1&c=${id}`, '/create', <CourseNew organiser={ORG} many={false} />);
function open(course: Partial<CourseMake> = {}, more: Parameters<typeof newCourse>[2] = {}) {
  const k = newCourse(ORG.id, undefined, { course: { ...full, ...course }, touched: 1, ...more });
  keepCourse('u1', k);
  return { id: k.id, ...show(k.id) };
}
const tap = async (name: string) => { const b = await screen.findByRole('button', { name }); await act(async () => { fireEvent.click(b); }); };
const field = (id: string) => (document.getElementById(id) as HTMLInputElement).value;
const calls = () => rpc.mock.calls.map(([fn]) => fn as string);
const pick = async (file: File) => { await act(async () => { fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [file] } }); }); };
const PHOTO = new File(['x'], 'a.jpg', { type: 'image/jpeg' });

describe('no signal', () => {
  it('Next goes from screen to screen, and nothing is sent', async () => {
    online(false);
    const { id } = open();
    for (const next of ['dates', 'teacher', 'price']) {
      await tap('Next');
      expect(readCourse('u1', id)?.at).toBe(next);
    }
    await tap('See the page'); // the look needs the site to have the newest
    expect(readCourse('u1', id)?.at).toBe('price');
    await tap('Keep it on this phone');
    await screen.findByText('Saved on this phone');
    expect(site.saves).toEqual([]);
    expect(readCourse('u1', id)?.course).toEqual(full);
  });
  it.each(['dates', 'teacher'] as const)('Finish later on %s says it is safe on this phone', async (at) => {
    online(false);
    open({}, { at });
    await tap('Finish later');
    expect(document.body.textContent).toMatch(/on this phone/);
    await tap('Keep it on this phone');
    await screen.findByText('Saved on this phone');
    expect(site.saves).toEqual([]);
  });
  it('Publish on the look says it is not live and safe', async () => {
    online(false);
    open({}, { at: 'look' });
    await tap('Publish');
    await screen.findByText(/your course is not live yet. It is safe on this phone/);
    expect(site.saves).toEqual([]);
  });
});

describe('the raffle, Off', () => {
  it('On, then Off before Publish: the site ends with Off', async () => {
    const { id } = open({ raffle: true }, { at: 'price' });
    await tap('See the page');
    await screen.findByText('Check your page');
    expect(site.raffle).toBe(true);
    await tap('\u2039 Back');
    await act(async () => { fireEvent.click(screen.getByTestId('p3-new-raffle-switch')); });
    await tap('See the page');
    await tap('Publish');
    await screen.findByText('Your course is live');
    expect(site.raffleSent).toEqual([true, false]);
    expect(site.raffle).toBe(false);
    expect(readCourse('u1', id)).toBeNull();
  });
  it.each([['live', 'look', 'Publish', 'Your course is live'], ['draft', 'price', 'Save as draft', 'Saved as a draft']] as const)('refused (%s): it says the raffle is still on, and Try again switches it off', async (_, at, button, title) => {
    site.raffle = true; site.refuse = true;
    const { id } = open({ raffle: false }, { at, server: true, raffleOn: true });
    await tap(button);
    await screen.findByText(title);
    expect(screen.getByRole('alert').textContent).toContain('The raffle could not be switched off, so it is still on.');
    await tap('Try again'); // refused again: still said
    await waitFor(() => expect((screen.getByRole('button', { name: 'Try again' }) as HTMLButtonElement).disabled).toBe(false));
    site.refuse = false;
    await tap('Try again');
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(site.raffle).toBe(false);
    // A published course must not come back as an unfinished one.
    expect(readCourse('u1', id)?.raffleOn ?? null).toBe(title === 'Your course is live' ? null : false);
  });
  it('a raffle nobody saw on is never said to be on', async () => {
    const plain = rpc.getMockImplementation()!;
    rpc.mockImplementation(async (fn: string, a: Args) => (fn.startsWith('organiser_raffle') ? { data: null, error: { message: 'boom' } } : plain(fn, a)));
    open({}, { at: 'look' });
    await tap('Publish');
    await screen.findByText('Your course is live');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('the look, with the real page', () => {
  it('asks the site nothing about the draft and counts no view', async () => {
    const { id } = open({ raffle: true }, { at: 'look' });
    await screen.findByText(/^Starts Tue 16 Mar/);
    expect(document.body.textContent).toContain('London');
    await screen.findByText(/1 Example Street/); // the venue list answers after the page is drawn
    await act(async () => { await new Promise((r) => { setTimeout(r, 50); }); });
    const allowed = ['get_organiser_venue_options_v1', 'organiser_home_v1'];
    expect(calls().filter((fn) => !allowed.includes(fn))).toEqual([]);
    expect(JSON.stringify(rpc.mock.calls)).not.toContain(id);
    expect(from).not.toHaveBeenCalled();
    expect(JSON.stringify(channel.mock.calls)).not.toContain(id);
  });
});

describe('carrying on', () => {
  it.each(['teacher', 'look'] as const)('a reload on %s opens it again with everything typed', async (at) => {
    const { id, unmount } = open({}, { at });
    unmount();
    show(id);
    if (at === 'teacher') await screen.findByText('Ana Example');
    else await screen.findByText('Check your page');
    expect(readCourse('u1', id)?.course).toEqual(full);
  });
  it('two unfinished courses: My events lists both, and each opens its own', async () => {
    const [a, b] = ['First course', 'Second course'].map((name, i) => { const k = newCourse('org-1', undefined, { course: { ...full, name }, touched: i + 1 }); keepCourse('u1', k); return k; });
    const first = page('/events', '/events', <PhoneCourses org="org-1" />);
    const rows = screen.getByTestId('course-phone-rows').textContent ?? '';
    expect(rows.indexOf('Second course')).toBeGreaterThan(-1);
    expect(rows.indexOf('Second course')).toBeLessThan(rows.indexOf('First course'));
    await act(async () => { fireEvent.click(screen.getAllByRole('button', { name: 'Carry on' })[1]); });
    expect(where()).toContain(`c=${a.id}`);
    first.unmount();
    show(b.id);
    expect(field('cm-name')).toBe('Second course');
  });
  it('My events: a course the site has is not a phone row, and Throw it away asks first', async () => {
    keepCourse('u1', newCourse('org-1', undefined, { course: { ...full, name: 'On the site' }, server: true, touched: 2 }));
    keepCourse('u1', newCourse('org-1', undefined, { course: { ...full, name: 'Phone only' }, touched: 1 }));
    page('/events', '/events', <PhoneCourses org="org-1" />);
    expect(screen.queryByText('On the site')).toBeNull();
    await tap('Throw it away');
    expect(keptCourses('u1')).toHaveLength(2);
    await tap('Yes, throw it away');
    expect(keptCourses('u1').map((k) => k.course.name)).toEqual(['On the site']);
    expect(screen.queryByText('Phone only')).toBeNull();
  });
  it('a draft with no copy on this phone opens with the dates of the site', async () => {
    site.dates = ['2027-03-16', '2027-03-23', '2027-03-30'].map((occurrence_date, i) => ({ id: `o${i}`, occurrence_date, lifecycle_status: 'scheduled', version: 1 }));
    const ws = { ...(await fetchSeriesWorkspace('s9')), organiserIds: ['org-1'] };
    page('/events/s9', '/events/:id', <CourseOpen ws={ws as never} other={<p>the editor</p>} />);
    await waitFor(() => expect(readCourse('u1', 's9')).not.toBeNull());
    expect(readCourse('u1', 's9')).toMatchObject({ server: true, typed: false, course: { name: 'Example course', pattern: 'week', first: '2027-03-16', count: 3, skipped: [] } });
    expect(screen.queryByText('the editor')).toBeNull();
  });
  it('storage off: the course is still made and published', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('off'); });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('off'); });
    open({}, { at: 'price' });
    fireEvent.change(document.getElementById('cm-price')!, { target: { value: '90' } });
    await tap('See the page');
    await tap('Publish');
    await screen.findByText('Your course is live');
    expect(JSON.stringify(site.saves[site.saves.length - 1])).toContain('90');
  });
});

describe('a photo', () => {
  it('is kept across a reload, and goes up with the course', async () => {
    const { id, unmount } = open({ cover: null }, { at: 'name' });
    await pick(PHOTO);
    await waitFor(() => expect(readCourse('u1', id)?.course.cover).toMatch(/^data:image\/jpeg/));
    unmount();
    show(id);
    expect(readCourse('u1', id)?.course.cover).toMatch(/^data:image\/jpeg/);
    await tap('Next');
    await waitFor(() => expect(readCourse('u1', id)?.course.cover).toBe('https://example.com/up.jpg'));
    expect(uploadEventPicture).toHaveBeenCalledWith(id, expect.any(File));
    expect(JSON.stringify(site.saves[site.saves.length - 1])).toContain('https://example.com/up.jpg');
  });
  it('over 10 MB is refused with the words of the drawing', async () => {
    const { id } = open({ cover: null }, { at: 'name' });
    await pick(Object.defineProperty(new File(['x'], 'big.jpg', { type: 'image/jpeg' }), 'size', { value: 11 * 1024 * 1024 }));
    await screen.findByText('That photo is over 10 MB. Pick a smaller one. JPEG, PNG or WebP.');
    expect(readCourse('u1', id)?.course.cover).toBeNull();
  });
  it('too big for this phone to keep: it says so', async () => {
    const real = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) { if (k.endsWith(':photo')) throw new Error('full'); real.call(this, k, v); });
    open({ cover: null }, { at: 'name' });
    await pick(PHOTO);
    await screen.findByText(/This photo is too big to keep on this phone/);
  });
  it('that does not go up: everything else is saved, and it says so', async () => {
    uploadEventPicture.mockRejectedValue(new Error('The picture did not upload.'));
    const { id } = open({ cover: 'data:image/jpeg;base64,eA==' }, { at: 'name', typed: true });
    await tap('Next');
    await screen.findByText('Your photo is not saved yet.');
    expect(readCourse('u1', id)).toMatchObject({ server: true, typed: true, course: { cover: 'data:image/jpeg;base64,eA==' } });
    await tap('Pick another photo');
    expect(field('cm-name')).toBe('Example course');
  });
});

describe('nothing is lost without a word', () => {
  const last = () => (site.saves[site.saves.length - 1] as { p_payload: Args }).p_payload;
  it('Back does nothing while a save is running, and the course stays saved', async () => {
    let answer = () => undefined as void;
    const plain = rpc.getMockImplementation()!;
    rpc.mockImplementation(async (fn: string, a: Args) => { if (fn === 'organiser_save_course_v1') await new Promise<void>((r) => { answer = r; }); return plain(fn, a); });
    const { id } = open({}, { at: 'teacher', typed: true });
    await tap('Next');
    await tap('\u2039 Back');
    expect(readCourse('u1', id)?.at).toBe('teacher');
    await act(async () => { answer(); });
    await waitFor(() => expect(readCourse('u1', id)).toMatchObject({ at: 'price', typed: false }));
  });
  it('a price typed wrong stops Finish later and Publish, whatever screen they are on', async () => {
    open({ price: '1,000' }, { at: 'teacher' }); // '80,50' reads as 80.50 now
    await tap('Finish later');
    expect(field('cm-price')).toBe('1,000');
    cleanup();
    open({ link: 'example book' }, { at: 'look' });
    await tap('Publish');
    expect(field('cm-link')).toBe('example book');
    expect(site.saves).toEqual([]);
  });
  it('put live elsewhere meanwhile: it says the newest changes were not saved', async () => {
    const plain = rpc.getMockImplementation()!;
    rpc.mockImplementation(async (fn: string, a: Args) => (fn === 'organiser_save_course_v1' ? { data: null, error: { message: 'invalid_transition: course_is_live: already' } } : plain(fn, a)));
    open({ price: '95' }, { at: 'look', server: true, typed: true });
    await tap('Publish');
    expect((await screen.findByRole('alert')).textContent).toContain('your last changes were not saved');
    expect(screen.queryByText(/one course, not two/)).toBeNull();
  });
  it('storage off: it says to keep the page open, never "Saved on this phone"', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('off'); });
    open({ first: '' }, { at: 'name' });
    await screen.findByText('This phone cannot keep your course.');
    await tap('Finish later');
    expect(screen.queryByText('Your course is safe on this phone.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Finish later' })).toBeTruthy();
  });
  it('a photo this phone lost, or a venue whose city is not known, leaves the answers of the site alone', async () => {
    open({ cover: null, venue: { ...full.venue!, cityName: null } }, { at: 'teacher', server: true, coverGone: true });
    await tap('Next');
    await screen.findByText('Whole course');
    expect(Object.keys(last())).not.toContain('default_cover_image_url');
    expect(Object.keys(last())).not.toContain('default_city_id');
    cleanup();
    open({ cover: null }, { at: 'teacher', server: true }); // taken off by the person
    await tap('Next');
    await screen.findByText('Whole course');
    expect(last()).toMatchObject({ default_cover_image_url: null, default_city_id: 'c1' });
  });
  it('fewer classes: the last class to join at stays one of them', async () => {
    const { id } = open({ late: 'upto', upTo: 3 }, { at: 'dates' });
    await tap('One class fewer');
    expect(readCourse('u1', id)?.course).toMatchObject({ count: 3, late: 'upto', upTo: 2 });
    await tap('One class fewer');
    expect(readCourse('u1', id)?.course).toMatchObject({ count: 2, late: 'any' }); // no class in between is left
  });
});

describe('the ways in', () => {
  it('a draft with more than one class in its programme stays in the editor', async () => {
    const ws = { ...(await fetchSeriesWorkspace('s9')), organiserIds: ['org-1'] };
    const item = (id: string, type: string) => ({ id, type, title: type, start_time: '19:30', end_time: '20:30', levels: [], people: [], sort_order: 0 });
    const program = [{ id: 'd1', day_offset: 0, sections: [{ id: 'x1', items: [item('i1', 'class'), item('i2', 'party')] }] }];
    page('/events/s9', '/events/:id', <CourseOpen ws={{ ...ws, program } as never} other={<p>the editor</p>} />);
    await screen.findByText('the editor');
  });
  it('a flyer read as a course stays on the course, at its own address', async () => {
    const read = { course: { ...full, name: 'From the flyer', cover: null }, notes: { name: ['Name: From the flyer'] }, checkTimes: false };
    flyer.keepFlyerHandoff({ course: read, file: PHOTO } as never);
    page('/account/p3/create?at=form&kind=course&o=org-1', '/account/p3/create', <CreateFlow />);
    await screen.findByText('From your flyer');
    await waitFor(() => expect(where()).toMatch(/at=course/));
    expect(field('cm-name')).toBe('From the flyer');
    expect(where()).toContain(`c=${keptCourses('u1')[0].id}`);
    expect(flyer.flyerCourse()).toBeNull();
  });
  it('step 1 offers a course, and the admin "for another page" way in does not', async () => {
    const own = page('/create', '/create', <HowOftenStep organiserId="org-1" pageCount={1} />);
    await screen.findByRole('button', { name: /A course/ });
    own.unmount();
    page('/create', '/create', <ForContext.Provider value={{} as never}><HowOftenStep organiserId="org-1" pageCount={1} /></ForContext.Provider>);
    await screen.findByRole('button', { name: 'Repeats' });
    expect(screen.queryByRole('button', { name: /A course/ })).toBeNull();
  });
});

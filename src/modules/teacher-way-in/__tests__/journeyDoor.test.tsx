// @vitest-environment jsdom
/** Every way into the teacher journey goes through journeyDoor: who is asked, who never is, and once per visit. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';

const h = vi.hoisted(() => ({
  flags: { teacherDancer: true, teacherWayIn: true },
  roles: vi.fn(), intent: vi.fn(), admin: vi.fn(), missing: vi.fn(),
  user: { id: 'u1' } as { id: string } | null,
  host: 'www.bachatacalendar.co.uk',
}));
vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));
vi.mock('@/lib/signedInHint', async (real) => ({ ...(await real<object>()), currentHost: () => h.host }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user }) }));
vi.mock('@/modules/areas/home/rolesApi', () => ({ fetchMyRoles: h.roles, fetchMyRoleIntent: h.intent }));
vi.mock('@/modules/admin-organisers/adminApi', () => ({ fetchIsAdmin: h.admin }));
vi.mock('../teacherDancerApi', async (real) => ({ ...(await real<object>()), readMissingV3: h.missing }));

type Door = typeof import('../journeyDoor');
let door: Door;
const row = (role: string, active: boolean, complete = false) => ({ role, active, complete });
const teacher = [row('dancer', true, true), row('organiser', false), row('teacher', true), row('dj', false)];
const dancer = [row('dancer', true, true), row('organiser', false), row('teacher', false), row('dj', false)];
const draft = () => JSON.parse(sessionStorage.getItem('teach.draft') ?? 'null');

beforeEach(async () => {
  vi.resetModules();
  sessionStorage.clear();
  localStorage.clear();
  Object.assign(h.flags, { teacherDancer: true, teacherWayIn: true });
  h.user = { id: 'u1' };
  h.host = 'www.bachatacalendar.co.uk';
  h.roles.mockReset().mockResolvedValue(teacher);
  h.intent.mockReset().mockResolvedValue({ roles: ['teacher'], declined: [] });
  h.admin.mockReset().mockResolvedValue(false);
  h.missing.mockReset().mockResolvedValue(['whatsapp']);
  door = await import('../journeyDoor');
});
afterEach(cleanup);

describe('who is asked', () => {
  type Row = { name: string; way: 'add' | 'link' | 'visit'; set?: () => void; asked: boolean };
  const rows: Row[] = [
    { name: 'teacher with a blank, next visit', way: 'visit', asked: true },
    { name: 'teacher with a blank, claim link', way: 'link', asked: true },
    { name: 'teacher with nothing missing', way: 'visit', set: () => h.missing.mockResolvedValue([]), asked: false },
    { name: 'teacher with nothing missing says "I teach" again', way: 'add', set: () => h.missing.mockResolvedValue([]), asked: false },
    { name: 'only keys this site does not know', way: 'visit', set: () => h.missing.mockResolvedValue(['brand_new_key']), asked: false },
    { name: 'dancer, next visit', way: 'visit', set: () => h.roles.mockResolvedValue(dancer), asked: false },
    { name: 'dancer (or role switched off), claim link', way: 'link', set: () => h.roles.mockResolvedValue(dancer), asked: false },
    { name: 'dancer adds teaching, nothing else missing', way: 'add', set: () => { h.roles.mockResolvedValue(dancer); h.missing.mockResolvedValue([]); }, asked: true },
    { name: 'closed halfway on this phone, no role yet', way: 'visit', set: () => { h.roles.mockResolvedValue(dancer); door.markPending('u1'); }, asked: true },
    { name: 'another person closed halfway on this phone', way: 'visit', set: () => { h.roles.mockResolvedValue(dancer); door.markPending('u2'); }, asked: false },
    { name: 'closed halfway, then said "I do not teach"', way: 'visit', set: () => { h.roles.mockResolvedValue(dancer); door.markPending('u1'); h.intent.mockResolvedValue({ roles: [], declined: ['teacher'] }); }, asked: false },
    { name: 'organiser setup not finished', way: 'visit', set: () => h.roles.mockResolvedValue([row('organiser', true, false), row('teacher', true)]), asked: false },
    { name: 'organiser setup finished', way: 'visit', set: () => h.roles.mockResolvedValue([row('organiser', true, true), row('teacher', true)]), asked: true },
    { name: 'admin account, next visit', way: 'visit', set: () => h.admin.mockResolvedValue(true), asked: false },
    { name: 'admin account, claim link', way: 'link', set: () => h.admin.mockResolvedValue(true), asked: false },
    { name: 'database functions absent, next visit', way: 'visit', set: () => h.missing.mockResolvedValue('absent'), asked: false },
    { name: 'database functions absent, "I teach"', way: 'add', set: () => h.missing.mockResolvedValue('absent'), asked: false },
    { name: 'the missing list fails', way: 'visit', set: () => h.missing.mockRejectedValue(new Error('Failed to fetch')), asked: false },
    { name: 'the roles read fails', way: 'add', set: () => h.roles.mockRejectedValue(new Error('Failed to fetch')), asked: false },
    { name: 'the admin check fails', way: 'visit', set: () => h.admin.mockRejectedValue(new Error('Failed to fetch')), asked: false },
    { name: 'journey switch off', way: 'add', set: () => { h.flags.teacherDancer = false; }, asked: false },
    { name: 'way-in switch off (no /teach/questions page)', way: 'add', set: () => { h.flags.teacherWayIn = false; }, asked: false },
  ];
  it.each(rows)('$name: $asked', async ({ way, set, asked }) => {
    set?.();
    expect(await door.openJourney({ uid: 'u1', way, back: '/app' })).toBe(asked ? '/teach/questions' : null);
    expect(draft() !== null).toBe(asked);
  });
  it('the role came on, then an admin switched it off: the old "not finished" note does not bring the questions back', async () => {
    door.markPending('u1');
    h.missing.mockResolvedValue([]);
    expect(await door.openJourney({ uid: 'u1', way: 'visit', back: '/' })).toBeNull();
    h.roles.mockResolvedValue(dancer);
    h.missing.mockResolvedValue(['whatsapp']);
    expect(await door.openJourney({ uid: 'u1', way: 'visit', back: '/' })).toBeNull();
  });
  it('no answer within 8 seconds: goes on as today', async () => {
    await import('../journeyDue');
    vi.useFakeTimers();
    try {
      h.roles.mockReturnValue(new Promise(() => undefined));
      const got = vi.fn();
      void door.journeyDue('u1', 'visit').then(got);
      await vi.advanceTimersByTimeAsync(7_900);
      expect(got).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(200);
      expect(got).toHaveBeenCalledWith(null);
    } finally {
      vi.useRealTimers();
    }
  });
  it('switch off: nothing is read', async () => {
    h.flags.teacherDancer = false;
    await door.openJourney({ uid: 'u1', way: 'visit', back: '/' });
    expect(h.roles).not.toHaveBeenCalled();
    expect(h.missing).not.toHaveBeenCalled();
  });
});

describe('the hand-off', () => {
  const kept = { v: 1, role: 'teaching', listed: true, profileId: 'p1', claimId: 'c1', name: 'Ana', city: '', uid: 'u1', j: { plan: ['wa'], far: 'wa', name: 'Ana', wa: '+447700900000' } };
  it('says whose it is, where Back goes and whether the role is on', async () => {
    await door.openJourney({ uid: 'u1', way: 'add', back: '/account/areas' });
    expect(draft()).toMatchObject({ uid: 'u1', back: '/account/areas', hasRole: true, listed: false, profileId: null });
  });
  it('keeps what this person typed', async () => {
    sessionStorage.setItem('teach.draft', JSON.stringify(kept));
    await door.openJourney({ uid: 'u1', way: 'visit', back: '/app' });
    expect(draft()).toMatchObject({ listed: true, profileId: 'p1', back: '/app', j: { wa: '+447700900000', plan: ['wa'] } });
  });
  it.each([
    ['a door', () => door.openJourney({ uid: 'u1', way: 'add', back: '/teachers' })],
    ['/teach', async () => door.startFromTeach('u1', 'teaching', { listed: true, profileId: 'p1', claimId: 'c1', name: 'Ana', city: '' })],
  ])('through %s again: the answers stay, the old place in the phone history does not', async (_n, enter) => {
    sessionStorage.setItem('teach.draft', JSON.stringify({ ...kept, q: { steps: null, at: 0, done: null, dup: null, notMe: true, from: 2 } }));
    await enter();
    expect(draft()).toMatchObject({ j: { wa: '+447700900000' }, q: { notMe: true } });
    expect(draft().q).not.toHaveProperty('from');
  });
  it('never hands over another person’s answers', async () => {
    sessionStorage.setItem('teach.draft', JSON.stringify({ ...kept, uid: 'u2' }));
    await door.openJourney({ uid: 'u1', way: 'visit', back: '/app' });
    expect(draft().j).toBeUndefined();
    expect(draft().uid).toBe('u1');
  });
  const sameDoor = (uid: string | null) => door.startFromTeach(uid, 'teaching', { listed: true, profileId: 'p1', claimId: 'c1', name: 'Ana', city: '' });
  it.each([['another person', { uid: 'u2' }], ['nobody it can prove', { uid: undefined }]])('/teach never hands over the answers of %s', async (_n, whose) => {
    sessionStorage.setItem('teach.draft', JSON.stringify({ ...kept, ...whose, q: { steps: null, at: 0, done: null, dup: null, notMe: true, years: '9' } }));
    (await import('@/lib/personScopedStorage')).notePerson('u1');
    sameDoor('u1');
    expect(draft()).toMatchObject({ uid: 'u1', listed: true });
    expect(draft().j).toBeUndefined();
    expect(draft().q).toBeUndefined();
  });
  it('/teach just after the email code: the draft says whose it is before the page knows', async () => {
    (await import('@/lib/personScopedStorage')).notePerson('u1');
    sameDoor(null);
    expect(draft().uid).toBe('u1');
  });
  it('claim link: a new page, the typed answers without the old name and plan, then the teacher area', async () => {
    sessionStorage.setItem('teach.draft', JSON.stringify(kept));
    await door.openJourney({ uid: 'u1', way: 'link', back: '/account/t', next: '/account/t' });
    expect(draft()).toMatchObject({ listed: false, profileId: null, claimId: null, next: '/account/t', j: { wa: '+447700900000' } });
    expect(draft().j.plan).toBeUndefined();
    expect(draft().j.name).toBeUndefined();
  });
});

describe('where the next visit may ask', () => {
  it.each(['/', '/city/london', '/city/london/', '/app', '/app/home', '/account', '/account/areas'])('%s: yes', (p) => expect(door.mayAskOn(p)).toBe(true));
  it.each(['/account/my-tickets', '/account/tickets/1', '/account/p3/start', '/account/o/x', '/account/deleted', '/door/x', '/invite/x', '/claim/x', '/claim/teacher-link/x',
    '/claim/teacher/x', '/join/class/x', '/join/a/x', '/event/1', '/app/welcome', '/teach', '/teach/questions', '/city/london/teachers', '/finish-profile', '/auth'])('%s: no', (p) => expect(door.mayAskOn(p)).toBe(false));
  it('not while a claim is in the address', () => expect(door.mayAskOn('/account', '?claim=1')).toBe(false));
});

describe('the next visit', () => {
  let go: (to: string) => void = () => undefined;
  const Spot = () => { const nav = useNavigate(); go = (to) => nav(to); return <p data-testid="at">{useLocation().pathname}</p>; };
  const at = () => screen.getByTestId('at').textContent;
  const mount = async (path: string) => {
    const { default: Gate } = await import('../JourneyGate');
    render(<MemoryRouter initialEntries={[path]}><Gate uid="u1" /><Spot /></MemoryRouter>);
  };
  const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });

  it('opens the questions from home, once per visit', async () => {
    await mount('/city/london');
    await waitFor(() => expect(at()).toBe('/teach/questions'));
    act(() => go('/app'));
    await settle();
    expect(at()).toBe('/app');
    expect(h.missing).toHaveBeenCalledTimes(1);
  });
  it('waits on a ticket page and asks on the next account page', async () => {
    await mount('/account/my-tickets');
    await settle();
    expect(h.roles).not.toHaveBeenCalled();
    act(() => go('/account'));
    await waitFor(() => expect(at()).toBe('/teach/questions'));
  });
  it('a class invite is finished first, and the rest of that visit is left alone', async () => {
    await mount('/join/class/abc');
    act(() => go('/'));
    await settle();
    expect(at()).toBe('/');
    expect(h.roles).not.toHaveBeenCalled();
  });
  it('a person who moved on to a ticket while it was read is not pulled away', async () => {
    let answer: (v: unknown) => void = () => undefined;
    h.roles.mockReturnValue(new Promise((r) => { answer = r; }));
    await mount('/app');
    act(() => go('/account/my-tickets'));
    await act(async () => { answer(teacher); });
    await settle();
    expect(at()).toBe('/account/my-tickets');
    // Nothing was asked yet: the next account page of the same visit asks.
    act(() => go('/account/settings'));
    await waitFor(() => expect(at()).toBe('/teach/questions'));
  });
  it.each([
    ['typing on a home page', '/city/london', () => fireEvent.input(document.querySelector('input')!, { target: { value: 'Sal' } })],
    ['a tap on the settings page', '/account/settings', () => fireEvent.click(document.querySelector('input')!)],
  ])('%s while it was read: not pulled off, asked on the next account page', async (_n, path, touch) => {
    let answer: (v: unknown) => void = () => undefined;
    h.roles.mockReturnValueOnce(new Promise((r) => { answer = r; }));
    render(<input />);
    await mount(path);
    await waitFor(() => expect(h.roles).toHaveBeenCalledTimes(1));
    touch();
    await act(async () => { answer(teacher); });
    await waitFor(() => expect(h.missing).toHaveBeenCalledTimes(1));
    await settle();
    expect(at()).toBe(path);
    expect(draft()).toBeNull();
    act(() => go('/account/areas'));
    await waitFor(() => expect(at()).toBe('/teach/questions'));
  });
  it('a tap on a home page is not an edit: the questions open', async () => {
    let answer: (v: unknown) => void = () => undefined;
    h.roles.mockReturnValueOnce(new Promise((r) => { answer = r; }));
    render(<input />);
    await mount('/city/london');
    await waitFor(() => expect(h.roles).toHaveBeenCalledTimes(1));
    fireEvent.click(document.querySelector('input')!);
    await act(async () => { answer(teacher); });
    await waitFor(() => expect(at()).toBe('/teach/questions'));
  });
  it('an event’s own address: "/" is the event page there, so nobody is moved', async () => {
    h.host = 'thursday.bachatacalendar.co.uk';
    await mount('/');
    await settle();
    expect(at()).toBe('/');
    expect(h.roles).not.toHaveBeenCalled();
  });
  it('teacher + organiser on /account: left to go on to the organiser home, asked on a later page', async () => {
    h.roles.mockResolvedValue([row('organiser', true, true), row('teacher', true)]);
    await mount('/account');
    await settle();
    expect(at()).toBe('/account');
    act(() => go('/account/o/x'));
    await settle();
    expect(at()).toBe('/account/o/x');
    act(() => go('/city/london'));
    await waitFor(() => expect(at()).toBe('/teach/questions'));
  });
  it('the finish-profile hop after a first sign-in is called off, so it cannot pull them out', async () => {
    const auth = await import('@/lib/auth-otp-routing');
    auth.armPostLoginPrompt();
    await mount('/app');
    await waitFor(() => expect(at()).toBe('/teach/questions'));
    expect(auth.isPostLoginPromptArmed()).toBe(false);
  });
  it.each([['the missing list fails', () => h.missing.mockRejectedValue(new Error('x'))], ['the roles read fails', () => h.roles.mockRejectedValue(new Error('x'))], ['an admin', () => h.admin.mockResolvedValue(true)],
    ['a teacher role switched off', () => h.roles.mockResolvedValue(dancer)]])('%s: stays, and the hop is left as it was', async (_n, set) => {
    set();
    const auth = await import('@/lib/auth-otp-routing');
    auth.armPostLoginPrompt();
    await mount('/app');
    await settle();
    expect(at()).toBe('/app');
    expect(auth.isPostLoginPromptArmed()).toBe(true);
  });
});

describe('the teacher area', () => {
  const mount = async (at = '/account/t') => {
    const { JourneyFirst } = await import('../JourneyFirst');
    render(
      <MemoryRouter initialEntries={[at]}>
        <Routes>
          <Route path="/account/t/*" element={<JourneyFirst wait={<p>wait</p>}><p>teacher area</p></JourneyFirst>} />
          <Route path="*" element={<p>questions</p>} />
        </Routes>
      </MemoryRouter>,
    );
  };
  it('a compulsory blank: says so first, and "Answer" opens the questions', async () => {
    await mount();
    await screen.findByText(/^Answer .* then your teacher area opens\.$/);
    expect(screen.queryByText('teacher area')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Answer (it|them)$/ }));
    expect(await screen.findByText('questions')).toBeTruthy();
    expect(draft()).toMatchObject({ back: '/account/t', next: '/account/t' });
  });
  it('P979: the screen they asked for, with its own way back, is kept over the questions', async () => {
    const asked = '/account/t/details/styles?returnTo=%2Fevent%2Fe1#top';
    await mount(asked);
    fireEvent.click(await screen.findByRole('button', { name: /^Answer (it|them)$/ }));
    await screen.findByText('questions');
    expect(draft()).toMatchObject({ back: asked, next: asked });
  });
  it('Back on the gate goes to Your areas and starts nothing', async () => {
    await mount();
    await screen.findByRole('button', { name: /^Answer (it|them)$/ });
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await screen.findByText('questions'); // any other address
    expect(sessionStorage.getItem('teach.draft')).toBeNull();
  });
  it('asked already this visit: the area, no loop', async () => {
    door.markVisit('u1');
    await mount();
    expect(screen.getByText('teacher area')).toBeTruthy();
  });
  it.each([['nothing missing', () => h.missing.mockResolvedValue([])], ['no answer', () => h.missing.mockRejectedValue(new Error('x'))], ['switch off', () => { h.flags.teacherDancer = false; }]])('%s: the area as today', async (_n, set) => {
    set();
    await mount();
    expect(await screen.findByText('teacher area')).toBeTruthy();
  });
});

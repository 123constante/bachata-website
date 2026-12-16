// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { UnclaimedPerson } from '../claimAnyoneApi';

const api = vi.hoisted(() => ({ people: vi.fn(), teachers: vi.fn(), issue: vi.fn() }));
vi.mock('../teacherAdminClaimApi', async (orig) => ({
  ...(await orig<typeof import('../teacherAdminClaimApi')>()),
  fetchUnclaimedTeachers: api.teachers, issueTeacherClaimLink: api.issue,
}));
vi.mock('../claimAnyoneApi', async (orig) => ({
  ...(await orig<typeof import('../claimAnyoneApi')>()), fetchUnclaimedPeople: api.people,
}));
const sw = vi.hoisted(() => ({ on: true }));
vi.mock('../claimAnyoneFlag', () => ({ get CLAIM_ANYONE_ENABLED() { return sw.on; } }));
const crumbs = vi.hoisted(() => ({ ids: [] as string[] }));
vi.mock('@/lib/breadcrumbs', () => ({ buildBreadcrumbs: (id: string) => { crumbs.ids.push(id); return []; } }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
const gate = vi.hoisted(() => ({ admin: true, signedIn: true, pending: false, error: false }));
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: React.ReactNode }) => (gate.signedIn ? <>{children}</> : <p>sign-in-wall</p>) }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: gate.admin, isPending: gate.pending, isError: gate.error, refetch: vi.fn() }) }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => {} }));

import AdminTeachersUnclaimedPage from '../AdminTeachersUnclaimedPage';
import { personName, personFacts } from '../AdminPeopleWaitingPage';
import { SITE_IA } from '@/lib/breadcrumbs/siteIa';

const P = (o: Partial<UnclaimedPerson> & { profileId: string }): UnclaimedPerson => ({
  displayName: 'Jeff', djName: null, cityName: 'London', hasPhoto: true, roles: ['teaching', 'djing', 'dancing'],
  isPair: false, upcomingClasses: 106, linkStatus: 'none', ...o,
});
// Prod shapes (2026-12-16 survey): teacher+DJ+dancer, open link, expired link, pair, no city/no photo, DJ-only, DJ name set.
const LIST: UnclaimedPerson[] = [
  P({ profileId: 'jeff' }),
  P({ profileId: 'mel', displayName: 'Melita Somos', upcomingClasses: 100, linkStatus: 'open' }),
  P({ profileId: 'kim', displayName: 'Kimberly', roles: ['teaching', 'dancing'], upcomingClasses: 52, linkStatus: 'expired' }),
  P({ profileId: 'pair', displayName: 'Marchant & Davina', roles: ['teaching'], cityName: null, hasPhoto: false, isPair: true, upcomingClasses: 17 }),
  P({ profileId: 'joey', displayName: 'Joey Brooks', roles: ['djing', 'dancing'], upcomingClasses: 0 }),
  P({ profileId: 'bob', displayName: 'Bobby Blanco', roles: ['djing'], cityName: null, hasPhoto: false, upcomingClasses: 0 }),
];
const wrap = () => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><AdminTeachersUnclaimedPage /></MemoryRouter>
  </QueryClientProvider>
);
const rowOf = (name: string) => screen.getByText(name).closest('li') as HTMLElement;
const copyIn = (name: string) => fireEvent.click(rowOf(name).querySelector('button') as HTMLButtonElement);

let share: ReturnType<typeof vi.fn> | undefined;
let clip: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.clearAllMocks(); crumbs.ids = [];
  Object.assign(gate, { admin: true, signedIn: true, pending: false, error: false }); sw.on = true;
  api.people.mockResolvedValue({ total: 126, people: LIST });
  api.issue.mockResolvedValue({ token: 'tok123', displayName: 'Jeff' });
  share = undefined; clip = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'share', { configurable: true, get: () => share });
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: clip } });
});
afterEach(cleanup);

describe('switch', () => {
  it('off: today\u2019s Teachers waiting page, the people list is never asked for', async () => {
    sw.on = false; api.teachers.mockResolvedValue([]);
    render(wrap());
    expect(await screen.findByText('Teachers waiting')).toBeTruthy();
    expect(api.people).not.toHaveBeenCalled();
    expect(crumbs.ids).toEqual(['admin.teachersUnclaimed']);
  });
  it('on: People waiting with its own crumb (no path of its own); old crumb keeps the address', async () => {
    render(wrap());
    expect(await screen.findByRole('heading', { name: 'People waiting' })).toBeTruthy();
    expect(api.teachers).not.toHaveBeenCalled();
    expect(crumbs.ids).toEqual(['admin.peopleWaiting']);
    expect(SITE_IA['admin.peopleWaiting']).toMatchObject({ label: 'People waiting' });
    expect(SITE_IA['admin.peopleWaiting']).not.toHaveProperty('path');
    expect(SITE_IA['admin.teachersUnclaimed']).toMatchObject({ label: 'Teachers waiting', path: '/admin/teachers-unclaimed' });
  });
});

describe('list', () => {
  it('list: header is the total, not the rows shown; one row per person', async () => {
    render(wrap());
    expect(await screen.findAllByTestId('people-row')).toHaveLength(6);
    expect(screen.getByTestId('people-header').textContent).toBe('126 people waiting to claim their profile');
    expect(api.people).toHaveBeenCalledWith('');
  });
  it('rows: roles, city, photo, classes only for teachers, link states, pair', async () => {
    render(wrap());
    await screen.findAllByTestId('people-row');
    expect(rowOf('Jeff').textContent).toContain('Teacher, DJ, Dancer \u00b7 London \u00b7 photo \u00b7 106 upcoming classes');
    expect(rowOf('Melita Somos').textContent).toContain('Link sent \u00b7 re-make');
    expect(rowOf('Kimberly').textContent).toContain('Link expired');
    expect(rowOf('Joey Brooks').textContent).toContain('DJ, Dancer \u00b7 London \u00b7 photo');
    expect(rowOf('Joey Brooks').textContent).not.toMatch(/upcoming/);
    expect(rowOf('Bobby Blanco').textContent).toContain('DJ \u00b7 no photo');
    const pair = rowOf('Marchant & Davina');
    expect(pair.textContent).toContain('Teacher \u00b7 no photo \u00b7 17 upcoming classes');
    expect(pair.textContent).toContain('Two people on one profile. Make this one by hand.');
    expect(screen.getByRole('button', { name: 'Make by hand' })).toHaveProperty('disabled', true);
    expect(screen.getAllByRole('button', { name: 'Copy link' })).toHaveLength(5);
  });
  it('lobo: DJ name shown as "DJ name (display name)"; 1 person; search sent', async () => {
    render(wrap());
    await screen.findAllByTestId('people-row');
    api.people.mockResolvedValue({ total: 1, people: [P({ profileId: 'lobo', displayName: 'Carlos', djName: 'Dj Lobo', upcomingClasses: 0 })] });
    fireEvent.change(screen.getByLabelText('Search people'), { target: { value: 'Lobo ' } });
    expect(await screen.findByText('Dj Lobo (Carlos)')).toBeTruthy();
    expect(api.people).toHaveBeenLastCalledWith('Lobo');
    expect(screen.getByTestId('people-header').textContent).toBe('1 person waiting to claim their profile');
  });
  it('loading: Loading\u2026 and no count', () => {
    api.people.mockReturnValue(new Promise(() => {}));
    render(wrap());
    expect(screen.getByRole('status').textContent).toBe('Loading\u2026');
    expect(screen.queryByTestId('people-header')).toBeNull();
  });
  it('loaderr: load error, no count', async () => {
    api.people.mockRejectedValue(new Error('boom'));
    render(wrap());
    expect((await screen.findByRole('alert')).textContent).toBe('We could not load the list. Try again.');
    expect(screen.queryByTestId('people-header')).toBeNull();
  });
  it('empty: 0 people and what to do', async () => {
    api.people.mockResolvedValue({ total: 0, people: [] });
    render(wrap());
    expect(await screen.findByText('No one matches. Clear the search to see everyone.')).toBeTruthy();
    expect(screen.getByTestId('people-header').textContent).toBe('0 people waiting to claim their profile');
  });
});

describe('copy link', () => {
  const msg = `Hi Jeff, your profile is on Bachata Calendar. Tap to make it yours: ${window.location.origin}/claim/teacher-link/tok123`;
  it('share: opens the share sheet with the message, no Copied', async () => {
    share = vi.fn().mockResolvedValue(undefined);
    render(wrap()); await screen.findAllByTestId('people-row');
    copyIn('Jeff');
    await waitFor(() => expect(share).toHaveBeenCalledWith({ text: msg }));
    expect(api.issue).toHaveBeenCalledWith('jeff');
    expect(clip).not.toHaveBeenCalled();
    await waitFor(() => expect(rowOf('Jeff').textContent).toContain('Link sent \u00b7 re-make'));
    expect(screen.queryByText('Copied')).toBeNull();
  });
  it('copied: share cancelled falls back to the clipboard', async () => {
    share = vi.fn().mockRejectedValue(new DOMException('cancel', 'AbortError'));
    render(wrap()); await screen.findAllByTestId('people-row');
    copyIn('Jeff');
    expect(await screen.findByText('Copied')).toBeTruthy();
    expect(clip).toHaveBeenCalledWith(msg);
    expect(rowOf('Jeff').textContent).toContain('Link sent \u00b7 re-make');
  });
  it('copied: the toast is a child of document.body, outside the page (pinned to the screen)', async () => {
    render(wrap()); await screen.findAllByTestId('people-row');
    copyIn('Jeff');
    const t = await screen.findByText('Copied');
    expect(t.parentElement).toBe(document.body);
    expect(screen.getByTestId('people-waiting-page').contains(t)).toBe(false);
    expect(t.className).toContain('fixed bottom-[16px]');
  });
  it('copied: no share sheet copies straight away', async () => {
    render(wrap()); await screen.findAllByTestId('people-row');
    copyIn('Jeff');
    expect(await screen.findByText('Copied')).toBeTruthy();
    expect(clip).toHaveBeenCalledWith(msg);
  });
  it('rowerr: issue fails says the link could not be made', async () => {
    api.issue.mockRejectedValue(new Error('network'));
    render(wrap()); await screen.findAllByTestId('people-row');
    copyIn('Jeff');
    expect((await screen.findByRole('alert')).textContent).toBe('We could not make the link. Try again.');
  });
  it('made but share and clipboard both fail: link kept, next tap copies the same link, no second issue', async () => {
    share = vi.fn().mockRejectedValue(new Error('NotAllowedError'));
    clip.mockRejectedValueOnce(new Error('denied'));
    render(wrap()); await screen.findAllByTestId('people-row');
    copyIn('Jeff');
    expect((await screen.findByRole('alert')).textContent).toBe('Link made but not copied. Tap Copy link to copy it.');
    expect(screen.queryByText('Copied')).toBeNull();
    expect(rowOf('Jeff').textContent).toContain('Link sent \u00b7 re-make');
    await waitFor(() => expect(rowOf('Jeff').querySelector('button')).toHaveProperty('disabled', false));
    share = undefined;
    copyIn('Jeff');
    expect(await screen.findByText('Copied')).toBeTruthy();
    expect(clip).toHaveBeenLastCalledWith(msg);
    expect(api.issue).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
    // Delivered: the next tap re-makes (a new link).
    copyIn('Jeff');
    await waitFor(() => expect(api.issue).toHaveBeenCalledTimes(2));
  });
  it('not_unclaimed_teacher: claimed since the list loaded refetches the list, no "Try again"', async () => {
    api.issue.mockRejectedValue(new Error('not_unclaimed_teacher'));
    render(wrap()); await screen.findAllByTestId('people-row');
    expect(api.people).toHaveBeenCalledTimes(1);
    api.people.mockResolvedValue({ total: 125, people: LIST.filter((x) => x.profileId !== 'jeff') });
    copyIn('Jeff');
    await waitFor(() => expect(api.people).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText('Jeff')).toBeNull());
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('rowerr: server refuses a pair', async () => {
    api.issue.mockRejectedValue(new Error('invalid_payload: pair_profile'));
    render(wrap()); await screen.findAllByTestId('people-row');
    copyIn('Melita Somos');
    expect((await screen.findByRole('alert')).textContent).toBe('Two people share this profile. Make this link by hand.');
  });
  it('busy: button disabled while the link is made', async () => {
    let done!: (v: { token: string; displayName: string }) => void;
    api.issue.mockReturnValue(new Promise((r) => { done = r; }));
    render(wrap()); await screen.findAllByTestId('people-row');
    copyIn('Jeff');
    await waitFor(() => expect(rowOf('Jeff').querySelector('button')).toHaveProperty('disabled', true));
    await act(async () => { done({ token: 't', displayName: 'Jeff' }); });
    await waitFor(() => expect(rowOf('Jeff').querySelector('button')).toHaveProperty('disabled', false));
  });
  it('busy is per row: A finishing never frees B while B is still working; no second issue for B', async () => {
    const done: Record<string, (v: { token: string; displayName: string }) => void> = {};
    api.issue.mockImplementation((id: string) => new Promise((r) => { done[id] = r; }));
    render(wrap()); await screen.findAllByTestId('people-row');
    const btn = (n: string) => rowOf(n).querySelector('button') as HTMLButtonElement;
    copyIn('Jeff'); copyIn('Kimberly');
    await waitFor(() => expect(btn('Kimberly').disabled).toBe(true));
    expect(btn('Jeff').disabled).toBe(true);
    await act(async () => { done.jeff({ token: 'a', displayName: 'Jeff' }); });
    await waitFor(() => expect(btn('Jeff').disabled).toBe(false));
    expect(btn('Kimberly').disabled).toBe(true);
    copyIn('Kimberly');
    expect(api.issue.mock.calls.filter(([id]) => id === 'kim')).toHaveLength(1);
    await act(async () => { done.kim({ token: 'b', displayName: 'Kimberly' }); });
    await waitFor(() => expect(btn('Kimberly').disabled).toBe(false));
  });
  it('no first name: no display name greets with plain "Hi" (never the DJ name)', async () => {
    api.people.mockResolvedValue({ total: 1, people: [P({ profileId: 'd', displayName: null, djName: 'Dj Lobo' })] });
    render(wrap()); await screen.findAllByTestId('people-row');
    copyIn('Dj Lobo');
    await waitFor(() => expect(clip).toHaveBeenCalledWith(expect.stringMatching(/^Hi, your profile/)));
  });
});

describe('gate', () => {
  it('noaccess: signed in, not admin', () => {
    gate.admin = false; render(wrap());
    const p = screen.getByText('Page not found.');
    // Spec noaccess: 12px container pad, then 14px margin + 60px pad above the line.
    expect(p.className).toContain('my-[14px]'); expect(p.className).toContain('pt-[60px]');
    expect((p.parentElement as HTMLElement).className).toContain('pt-[12px]');
    expect(api.people).not.toHaveBeenCalled();
  });
  it('signed out: sign-in wall', () => {
    gate.signedIn = false; render(wrap());
    expect(screen.getByText('sign-in-wall')).toBeTruthy();
  });
  it('checking', () => {
    Object.assign(gate, { admin: false, pending: true }); render(wrap());
    const p = screen.getByText('One moment\u2026');
    // Spec checking: same place as noaccess.
    expect(p.className).toContain('my-[14px]'); expect(p.className).toContain('pt-[60px]');
    expect((p.parentElement as HTMLElement).className).toContain('pt-[12px]');
  });
  it('checkerr', () => {
    Object.assign(gate, { admin: false, error: true }); render(wrap());
    expect(screen.getByRole('alert').textContent).toBe('We could not check your access. Try again.');
  });
});

describe('name and facts', () => {
  it.each([
    [{ displayName: 'Carlos', djName: 'Dj Lobo' }, 'Dj Lobo (Carlos)'],
    [{ displayName: 'Same', djName: 'Same' }, 'Same'],
    [{ displayName: null, djName: 'Dj Lobo' }, 'Dj Lobo'],
    [{ displayName: 'Ana', djName: null }, 'Ana'],
    [{ displayName: null, djName: null }, 'This person'],
  ])('%o -> %s', (p, want) => expect(personName(p)).toBe(want));
  it('one class is singular; dancer only has no classes', () => {
    expect(personFacts(P({ profileId: 'x', roles: ['teaching'], upcomingClasses: 1 }))).toBe('Teacher \u00b7 London \u00b7 photo \u00b7 1 upcoming class');
    expect(personFacts(P({ profileId: 'y', roles: ['dancing'], upcomingClasses: 4 }))).toBe('Dancer \u00b7 London \u00b7 photo');
    expect(personFacts(P({ profileId: 't0', roles: ['teaching', 'djing', 'dancing'], upcomingClasses: 0 }))).toBe('Teacher, DJ, Dancer \u00b7 London \u00b7 photo');
    // Prod has 2 unclaimed people with no role at all: no leading separator.
    expect(personFacts(P({ profileId: 'z', roles: [], cityName: null, hasPhoto: false }))).toBe('no photo');
  });
});

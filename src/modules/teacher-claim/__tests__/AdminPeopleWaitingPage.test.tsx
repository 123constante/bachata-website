// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup, act, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { WaitingList, WaitingPerson } from '../personLinkApi';

const api = vi.hoisted(() => ({ people: vi.fn(), teachers: vi.fn(), issue: vi.fn() }));
vi.mock('../teacherAdminClaimApi', async (orig) => ({
  ...(await orig<typeof import('../teacherAdminClaimApi')>()),
  fetchUnclaimedTeachers: api.teachers,
}));
vi.mock('../personLinkApi', async (orig) => ({
  ...(await orig<typeof import('../personLinkApi')>()), fetchWaitingList: api.people, issuePersonLink: api.issue,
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
import { personFacts, startPages } from '../AdminPeopleWaitingPage';
import { SITE_IA } from '@/lib/breadcrumbs/siteIa';

const P = (o: Partial<WaitingPerson> & { profileId: string }): WaitingPerson => ({
  name: 'Jeff', city: 'London', hasPhoto: true, roles: ['teaching', 'djing', 'dancing'], own: true,
  isPair: false, upcomingClasses: 106, linkStatus: 'none', linkPageIds: [], pages: [], ...o,
});
const G = (id: string, why: 'phone' | 'email' | 'team' = 'phone') => ({ id, name: `Page ${id}`, why, ticked: why !== 'team' });
// Prod shapes (2027-01-02 survey): teacher+DJ+dancer, open link, expired link, pair, no city/no photo, DJ only, suggested pages, claimed teacher.
const PEOPLE: WaitingPerson[] = [
  P({ profileId: 'jeff' }),
  P({ profileId: 'mel', name: 'Melita Somos', upcomingClasses: 100, linkStatus: 'open', linkPageIds: ['z'], pages: [G('a'), G('t', 'team')] }),
  P({ profileId: 'kim', name: 'Kimberly', roles: ['teaching', 'dancing'], upcomingClasses: 52, linkStatus: 'expired', pages: [G('a'), G('t', 'team')] }),
  P({ profileId: 'pair', name: 'Marchant & Davina', roles: ['teaching'], city: null, hasPhoto: false, isPair: true, upcomingClasses: 17 }),
  P({ profileId: 'joey', name: 'Joey Brooks', roles: ['djing', 'dancing'], upcomingClasses: 0 }),
  P({ profileId: 'bob', name: 'Bobby Blanco', roles: ['djing'], city: null, hasPhoto: false, upcomingClasses: 0 }),
  P({ profileId: 'five', name: 'Five Pages', pages: ['a', 'b', 'c', 'd', 'e'].map((i) => G(i)) }),
  P({ profileId: 'cl', name: 'Claimed Teacher', own: false, pages: [G('a', 'email')] }),
];
const LIST: WaitingList = {
  total: 126, people: PEOPLE,
  loose: [{ id: 'z', name: 'Zouk Club', city: 'Leeds', linkStatus: 'none', linkPageIds: [] }],
  addable: ['a', 'b', 'c', 'd', 'e', 't'].map((i) => ({ id: i, name: `Page ${i}` })).concat({ id: 'z', name: 'Zouk Club' }),
};
const wrap = (at = '/admin/teachers-unclaimed') => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[at]}><AdminTeachersUnclaimedPage /></MemoryRouter>
  </QueryClientProvider>
);
const rowOf = (name: string) => screen.getByText(name).closest('li') as HTMLElement;
const btn = (name: string, label: string) => within(rowOf(name)).queryByRole('button', { name: label }) as HTMLButtonElement;
/** Opens the row and waits for its pages. */
const openRow = async (name: string) => {
  fireEvent.click(rowOf(name).querySelector('button') as HTMLButtonElement);
  await waitFor(() => expect(btn(name, 'Share link')).toBeTruthy());
};
const shareIn = async (name: string) => { await openRow(name); fireEvent.click(btn(name, 'Share link')); };
const ticked = (name: string) => [...rowOf(name).querySelectorAll<HTMLInputElement>('input[type=checkbox]')].filter((c) => c.checked).map((c) => c.dataset.page);
const box = (name: string, id: string) => rowOf(name).querySelector(`[data-page="${id}"]`) as HTMLInputElement;

let share: ReturnType<typeof vi.fn> | undefined;
let clip: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.clearAllMocks(); crumbs.ids = []; sessionStorage.clear();
  Object.assign(gate, { admin: true, signedIn: true, pending: false, error: false }); sw.on = true;
  api.people.mockResolvedValue(LIST);
  api.issue.mockResolvedValue({ token: 'tok123' });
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
  it('list: header is the total, not the rows shown; one row per person, then the pages with no owner', async () => {
    render(wrap());
    expect(await screen.findAllByTestId('people-row')).toHaveLength(9);
    expect(screen.getByTestId('people-header').textContent).toBe('126 people waiting to claim their pages');
    expect(screen.getByRole('heading', { name: 'Pages with no owner' })).toBeTruthy();
    expect(screen.getByText('Type a name to see the rest.')).toBeTruthy();
    expect(api.people).toHaveBeenCalledWith('');
  });
  it('rows: roles, city, photo, classes only for teachers, link states, pair', async () => {
    render(wrap());
    await screen.findAllByTestId('people-row');
    expect(rowOf('Jeff').textContent).toContain('Teacher, DJ, Dancer \u00b7 London \u00b7 photo \u00b7 106 upcoming classes');
    expect(rowOf('Melita Somos').textContent).toContain('Link sent');
    expect(btn('Melita Somos', 'New link')).toBeTruthy();
    expect(rowOf('Kimberly').textContent).toContain('Link expired');
    expect(rowOf('Joey Brooks').textContent).toContain('DJ, Dancer \u00b7 London \u00b7 photo');
    expect(rowOf('Joey Brooks').textContent).not.toMatch(/upcoming/);
    expect(rowOf('Bobby Blanco').textContent).toContain('DJ \u00b7 no photo');
    expect(rowOf('Zouk Club').textContent).toContain('Organiser page \u00b7 Leeds');
    const pair = rowOf('Marchant & Davina');
    expect(pair.textContent).toContain('Teacher \u00b7 no photo \u00b7 17 upcoming classes');
    expect(pair.textContent).toContain('Two people on one profile. Make this one by hand.');
    expect(screen.getByRole('button', { name: 'Make by hand' })).toHaveProperty('disabled', true);
    expect(screen.getAllByRole('button', { name: 'Choose pages' })).toHaveLength(7);
  });
  it('1 person; search sent trimmed, and kept over a reload', async () => {
    const first = render(wrap());
    await screen.findAllByTestId('people-row');
    api.people.mockResolvedValue({ ...LIST, total: 1, people: [P({ profileId: 'lobo', name: 'Dj Lobo', upcomingClasses: 0 })] });
    fireEvent.change(screen.getByLabelText('Search people and pages'), { target: { value: 'Lobo ' } });
    expect(await screen.findByText('Dj Lobo')).toBeTruthy();
    expect(api.people).toHaveBeenLastCalledWith('Lobo');
    expect(screen.getByTestId('people-header').textContent).toBe('1 person waiting to claim their pages');
    expect(screen.queryByText('Zouk Club')).toBeNull();
    first.unmount();
    render(wrap('/admin/teachers-unclaimed?q=Lobo'));
    expect(screen.getByLabelText('Search people and pages')).toHaveProperty('value', 'Lobo');
  });
  it('loading: Loading\u2026 and no count', () => {
    api.people.mockReturnValue(new Promise(() => {}));
    render(wrap());
    expect(screen.getByRole('status').textContent).toBe('Loading\u2026');
    expect(screen.queryByTestId('people-header')).toBeNull();
  });
  it('loaderr: load error, no count, and Try again loads it', async () => {
    api.people.mockRejectedValueOnce(new Error('boom'));
    render(wrap());
    expect((await screen.findByRole('alert')).textContent).toBe('We could not load the list. Try again.');
    expect(screen.queryByTestId('people-header')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findAllByTestId('people-row')).toHaveLength(9);
  });
  it('empty: 0 people and what to do', async () => {
    api.people.mockResolvedValue({ total: 0, people: [], loose: [], addable: [] });
    render(wrap());
    expect(await screen.findByText('No one matches. Clear the search to see everyone.')).toBeTruthy();
    expect(screen.getByTestId('people-header').textContent).toBe('0 people waiting to claim their pages');
  });
});

describe('ticks', () => {
  it('suggested pages are ticked, team-list pages are not and say why', async () => {
    render(wrap()); await screen.findAllByTestId('people-row');
    await openRow('Kimberly');
    expect(ticked('Kimberly')).toEqual(['own', 'a']);
    expect(rowOf('Kimberly').textContent).toContain('Uses Kimberly\u2019s phone number');
    expect(rowOf('Kimberly').textContent).toContain('On the team list only, so not ticked');
  });
  it('New link starts from the live link\u2019s pages, not from the suggestions', async () => {
    render(wrap()); await screen.findAllByTestId('people-row');
    await openRow('Melita Somos');
    expect(ticked('Melita Somos')).toEqual(['own', 'z']);
    fireEvent.click(btn('Melita Somos', 'Share link'));
    await waitFor(() => expect(api.issue).toHaveBeenCalledWith('mel', ['z']));
  });
  it('5 suggested pages: 4 in all are ticked, the rest cannot be until one is unticked', async () => {
    render(wrap()); await screen.findAllByTestId('people-row');
    await openRow('Five Pages');
    expect(ticked('Five Pages')).toEqual(['own', 'a', 'b', 'c']);
    expect(box('Five Pages', 'd').disabled).toBe(true);
    expect(rowOf('Five Pages').textContent).toContain('Four pages is the most for one link.');
    expect(btn('Five Pages', 'Add a page')).toBeNull();
    fireEvent.click(box('Five Pages', 'own'));
    fireEvent.click(box('Five Pages', 'd'));
    expect(ticked('Five Pages')).toEqual(['a', 'b', 'c', 'd']);
    fireEvent.click(btn('Five Pages', 'Share link'));
    await waitFor(() => expect(api.issue).toHaveBeenCalledWith(null, ['a', 'b', 'c', 'd']));
  });
  it('Add a page: search, add, sent with the link; ticks and added pages survive a reload', async () => {
    const first = render(wrap()); await screen.findAllByTestId('people-row');
    await openRow('Jeff');
    fireEvent.click(btn('Jeff', 'Add a page'));
    fireEvent.change(screen.getByLabelText('Search pages with no owner'), { target: { value: 'zouk' } });
    fireEvent.click(btn('Jeff', 'Add'));
    expect(ticked('Jeff')).toEqual(['own', 'z']);
    first.unmount();
    render(wrap()); await screen.findAllByTestId('people-row');
    await openRow('Jeff');
    expect(ticked('Jeff')).toEqual(['own', 'z']);
    fireEvent.click(btn('Jeff', 'Share link'));
    await waitFor(() => expect(api.issue).toHaveBeenCalledWith('jeff', ['z']));
  });
  it('nothing ticked: no link, and it says so', async () => {
    render(wrap()); await screen.findAllByTestId('people-row');
    await openRow('Jeff'); fireEvent.click(box('Jeff', 'own'));
    expect(btn('Jeff', 'Share link').disabled).toBe(true);
    expect(rowOf('Jeff').textContent).toContain('Tick a page to make a link.');
  });
  it('a claimed teacher and a page with no owner: organiser pages only', async () => {
    render(wrap()); await screen.findAllByTestId('people-row');
    await shareIn('Claimed Teacher');
    await waitFor(() => expect(api.issue).toHaveBeenLastCalledWith(null, ['a']));
    await waitFor(() => expect(clip).toHaveBeenLastCalledWith(expect.stringMatching(/^Hi Claimed, your page is/)));
    await shareIn('Zouk Club');
    await waitFor(() => expect(api.issue).toHaveBeenLastCalledWith(null, ['z']));
    await waitFor(() => expect(clip).toHaveBeenLastCalledWith(expect.stringMatching(/^Hi, your page is/)));
  });
  it('no signal on opening a row: error with Try again, nothing sent', async () => {
    render(wrap()); await screen.findAllByTestId('people-row');
    api.people.mockRejectedValueOnce(new Error('offline'));
    fireEvent.click(btn('Jeff', 'Choose pages'));
    expect((await screen.findByRole('alert')).textContent).toBe('We could not look for their pages. Nothing was sent.');
    fireEvent.click(btn('Jeff', 'Try again'));
    await waitFor(() => expect(btn('Jeff', 'Share link')).toBeTruthy());
    expect(api.issue).not.toHaveBeenCalled();
  });
  it.each([
    ['no link: suggestions up to the room', 'none', [], 1, ['a']],
    ['expired: as no link', 'expired', [], 3, ['a', 'b']],
    ['open: the link alone', 'open', ['t'], 3, ['t']],
    ['open with a page that got an owner: left out', 'open', ['gone'], 3, []],
  ] as const)('startPages %s', (_n, linkStatus, ids, room, want) => {
    const s = [{ id: 'a', name: 'A', why: '', ticked: true }, { id: 'b', name: 'B', why: '', ticked: true }, { id: 't', name: 'T', why: '', ticked: false }];
    expect(startPages(s, { linkStatus, linkPageIds: [...ids] }, [], room).filter((p) => p.ticked).map((p) => p.id)).toEqual(want);
  });
});

describe('share link', () => {
  const msg = `Hi Jeff, your profile is on Bachata Calendar. Tap to make it yours: ${window.location.origin}/claim/person/tok123`;
  const ready = async () => { render(wrap()); await screen.findAllByTestId('people-row'); };
  it('share: opens the share sheet with the message, no Copied', async () => {
    share = vi.fn().mockResolvedValue(undefined);
    await ready(); await shareIn('Jeff');
    await waitFor(() => expect(share).toHaveBeenCalledWith({ text: msg }));
    expect(api.issue).toHaveBeenCalledWith('jeff', []);
    expect(clip).not.toHaveBeenCalled();
    await waitFor(() => expect(rowOf('Jeff').textContent).toContain('Link sent'));
    expect(screen.getByText('Link ready for Jeff: 1 page')).toBeTruthy();
    expect(screen.queryByText('Copied')).toBeNull();
  });
  it('copied: share cancelled falls back to the clipboard', async () => {
    share = vi.fn().mockRejectedValue(new DOMException('cancel', 'AbortError'));
    await ready(); await shareIn('Jeff');
    expect(await screen.findByText('Copied')).toBeTruthy();
    expect(clip).toHaveBeenCalledWith(msg);
    expect(rowOf('Jeff').textContent).toContain('Link sent');
  });
  it('copied: the toast is a child of document.body, outside the page (pinned to the screen)', async () => {
    await ready(); await shareIn('Jeff');
    const t = await screen.findByText('Copied');
    expect(t.parentElement).toBe(document.body);
    expect(screen.getByTestId('people-waiting-page').contains(t)).toBe(false);
    expect(t.className).toContain('fixed bottom-[16px]');
  });
  it('copied: no share sheet copies straight away', async () => {
    await ready(); await shareIn('Jeff');
    expect(await screen.findByText('Copied')).toBeTruthy();
    expect(clip).toHaveBeenCalledWith(msg);
  });
  it('rowerr: issue fails says the link could not be made, ticks kept', async () => {
    api.issue.mockRejectedValue(new Error('network'));
    await ready(); await openRow('Kimberly');
    fireEvent.click(box('Kimberly', 't'));
    fireEvent.click(btn('Kimberly', 'Share link'));
    expect((await screen.findByRole('alert')).textContent).toBe('We could not make the link. Your ticks are kept. Try again.');
    expect(ticked('Kimberly')).toEqual(['own', 'a', 't']);
  });
  it('not copied, then a tick changes: the old link is not offered, Share link makes a new one', async () => {
    share = vi.fn().mockRejectedValue(new Error('NotAllowedError'));
    clip.mockRejectedValueOnce(new Error('denied'));
    await ready(); await shareIn('Jeff');
    await screen.findByRole('alert');
    fireEvent.click(box('Jeff', 'own'));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(rowOf('Jeff').textContent).not.toContain('Copy link');
  });
  it('a tick changes while the share sheet is open, then cancel: Share link comes back, nothing old is copied', async () => {
    let cancel!: (e: Error) => void;
    share = vi.fn().mockReturnValue(new Promise((_, no) => { cancel = no; }));
    await ready(); await shareIn('Kimberly');
    await waitFor(() => expect(share).toHaveBeenCalled());
    fireEvent.click(box('Kimberly', 'own'));
    cancel(new Error('AbortError'));
    await waitFor(() => expect(btn('Kimberly', 'Share link')?.disabled).toBe(false));
    expect(clip).not.toHaveBeenCalled();
  });
  it('a tick changes while the link is being made: the old pages are never shared, Share link makes a new one', async () => {
    share = vi.fn().mockResolvedValue(undefined);
    let done!: (v: { token: string }) => void;
    api.issue.mockReturnValueOnce(new Promise((ok) => { done = ok; }));
    await ready(); await shareIn('Kimberly');
    fireEvent.click(box('Kimberly', 'own'));
    done({ token: 'old' });
    await screen.findByText('Pages changed. Tap Share link again.');
    await waitFor(() => expect(btn('Kimberly', 'Share link')?.disabled).toBe(false));
    expect(share).not.toHaveBeenCalled();
    expect(clip).not.toHaveBeenCalled();
    fireEvent.click(btn('Kimberly', 'Share link'));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(api.issue).toHaveBeenCalledTimes(2);
    expect(api.issue.mock.calls[1][0]).toBeNull();
  });
  it('made but share and clipboard both fail: link kept, Copy link copies the same link, no second issue', async () => {
    share = vi.fn().mockRejectedValue(new Error('NotAllowedError'));
    clip.mockRejectedValueOnce(new Error('denied'));
    await ready(); await shareIn('Jeff');
    expect((await screen.findByRole('alert')).textContent).toBe('Link made but not copied. Tap Copy link to copy it.');
    expect(screen.queryByText('Copied')).toBeNull();
    expect(rowOf('Jeff').textContent).toContain('Link sent');
    // Closed and opened again: the link is still there to copy.
    fireEvent.click(btn('Jeff', 'Close')); fireEvent.click(btn('Jeff', 'New link'));
    await waitFor(() => expect(btn('Jeff', 'Copy link')).toBeTruthy());
    fireEvent.click(btn('Jeff', 'Copy link'));
    expect(await screen.findByText('Copied')).toBeTruthy();
    expect(clip).toHaveBeenLastCalledWith(msg);
    expect(api.issue).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
    // Delivered: the next share makes a new link.
    await shareIn('Jeff');
    await waitFor(() => expect(api.issue).toHaveBeenCalledTimes(2));
  });
  it('not_unclaimed_teacher: claimed since the list loaded refetches the list, no "Try again"', async () => {
    api.issue.mockRejectedValue(new Error('not_unclaimed_teacher'));
    await ready(); await openRow('Jeff');
    api.people.mockResolvedValue({ ...LIST, total: 125, people: PEOPLE.filter((x) => x.profileId !== 'jeff') });
    fireEvent.click(btn('Jeff', 'Share link'));
    await waitFor(() => expect(screen.queryByText('Jeff')).toBeNull());
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('rowerr: server refuses a pair: the fresh list shows it as by hand', async () => {
    api.issue.mockRejectedValue(new Error('invalid_payload: pair_profile'));
    await ready(); await openRow('Joey Brooks');
    api.people.mockResolvedValue({ ...LIST, people: PEOPLE.map((x) => (x.profileId === 'joey' ? { ...x, isPair: true } : x)) });
    fireEvent.click(btn('Joey Brooks', 'Share link'));
    await waitFor(() => expect(btn('Joey Brooks', 'Make by hand')).toBeTruthy());
    expect(rowOf('Joey Brooks').textContent).toContain('Two people on one profile. Make this one by hand.');
    expect(btn('Joey Brooks', 'Share link')).toBeNull();
  });
  it('busy: button disabled while the link is made; a double tap makes one link', async () => {
    let done!: (v: { token: string }) => void;
    api.issue.mockReturnValue(new Promise((r) => { done = r; }));
    await ready(); await openRow('Jeff');
    const b = btn('Jeff', 'Share link');
    act(() => { fireEvent.click(b); fireEvent.click(b); });
    await waitFor(() => expect(btn('Jeff', 'Making the link\u2026').disabled).toBe(true));
    expect(api.issue).toHaveBeenCalledTimes(1);
    await act(async () => { done({ token: 't' }); });
    await waitFor(() => expect(btn('Jeff', 'New link').disabled).toBe(false));
  });
  it('busy is per row: A finishing never frees or closes B while B is still working; no second issue for B', async () => {
    const done: Record<string, (v: { token: string }) => void> = {};
    api.issue.mockImplementation((id: string) => new Promise((r) => { done[id] = r; }));
    await ready(); await shareIn('Jeff'); await shareIn('Kimberly');
    await act(async () => { done.jeff({ token: 'a' }); });
    expect(btn('Kimberly', 'Making the link\u2026').disabled).toBe(true);
    // Closed and opened again while it works: still busy.
    fireEvent.click(btn('Kimberly', 'Close')); fireEvent.click(rowOf('Kimberly').querySelector('button')!);
    await waitFor(() => expect(btn('Kimberly', 'Making the link\u2026')).toBeTruthy());
    expect(api.issue.mock.calls.filter(([id]) => id === 'kim')).toHaveLength(1);
    await act(async () => { done.kim({ token: 'b' }); });
    await waitFor(() => expect(btn('Kimberly', 'New link')).toBeTruthy());
  });
  it('no name: greets with plain "Hi"', async () => {
    api.people.mockResolvedValue({ ...LIST, people: [P({ profileId: 'd', name: null })] });
    await ready(); await shareIn('This person');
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

describe('facts', () => {
  it('one class is singular; dancer only has no classes', () => {
    expect(personFacts(P({ profileId: 'x', roles: ['teaching'], upcomingClasses: 1 }))).toBe('Teacher \u00b7 London \u00b7 photo \u00b7 1 upcoming class');
    expect(personFacts(P({ profileId: 'y', roles: ['dancing'], upcomingClasses: 4 }))).toBe('Dancer \u00b7 London \u00b7 photo');
    expect(personFacts(P({ profileId: 't0', roles: ['teaching', 'djing', 'dancing'], upcomingClasses: 0 }))).toBe('Teacher, DJ, Dancer \u00b7 London \u00b7 photo');
    // Prod has unclaimed people with no role at all: no leading separator.
    expect(personFacts(P({ profileId: 'z', roles: [], city: null, hasPhoto: false }))).toBe('no photo');
  });
});

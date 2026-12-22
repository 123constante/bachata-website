// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { HomeOrganiser, OrganiserHome } from '@/modules/organiser/shared/selfServeApi';
import { switchBadgeOf } from '../../model/strip';
import { R4_WAIT_CAP } from '../r4Model';
import { R4_NO_JOBS, jobHeroOf, jobPathOf, r4JobsOf, type R4Job, type R4Jobs } from '../useR4Jobs';
import { R4HomeBell, R4BellPanel } from '../R4HomeBell';

vi.mock('../v2/ClassInvites', () => ({ InviteReadySheet: () => null }));

const dt = (id: string, date: string, status = 'scheduled') => ({ occurrence_id: id, occurrence_date: date, lifecycle_status: status, materialised_start_utc: `${date}T20:00:00`, has_own_changes: false });
const series = (id: string, name: string, o: { lifecycle?: string; cover?: string | null; dates?: string[]; place?: string | null; upcoming?: number; cancelledUpcoming?: number; format?: string } = {}) => ({
  id, name, slug: id, format: o.format ?? 'social', category: 'social', lifecycle_status: o.lifecycle ?? 'live', default_local_start_time: '20:00',
  default_cover_image_url: o.cover === undefined ? 'https://example.invalid/c.jpg' : o.cover, created_at: '2026-12-01T10:00:00Z',
  default_venue_name: o.place === undefined ? 'The Studio' : o.place, upcoming_count: o.upcoming ?? (o.dates ?? ['2026-12-26']).length,
  cancelled_upcoming_count: o.cancelledUpcoming ?? 0, next_dates: (o.dates ?? ['2026-12-26']).map((d, i) => dt(`${id}-${i}`, d)), latest_decision: null,
});
const org = (id: string, name: string, s: ReturnType<typeof series>[], role: 'owner' | 'manager' | 'viewer' = 'owner') =>
  ({ id, name, slug: id, avatar_url: null, city_id: null, lifecycle_status: 'live', role, latest_decision: null, series: s }) as unknown as HomeOrganiser;
const homeOf = (...o: HomeOrganiser[]): OrganiserHome => ({ today: '2026-12-20', organisers: o }) as unknown as OrganiserHome;
const invite = (id: string) => ({ invite_id: id, display_name: 'Marco', class_title: 'Beginners', event_name: 'Bachata Fridays', next_date: '2026-12-26', status: 'pending' }) as never;
const noTeacher = (occ: string) => ({ occurrence_id: occ, session_id: 's1', series_id: 'sx', class_title: 'Beginner Bachata', event_name: 'Friday Social', date: '2026-12-26', start_time: '19:30' }) as never;
const req = (id: string) => ({ requestId: id, requesterEmail: 'a@example.invalid' });

const SEVEN = [
  series('place', 'No place', { lifecycle: 'draft', place: null }),
  series('draft', 'Draft one', { lifecycle: 'draft' }),
  series('dates', 'Bachata Lounge', { dates: [], upcoming: 0, format: 'recurring' }),
  series('photo', 'Salsa Saturday', { cover: null }),
];
const all7 = (role: 'owner' | 'manager' | 'viewer' = 'owner') => r4JobsOf({ home: homeOf(org('p1', 'Main', SEVEN, role)), pageId: 'p1', requests: [req('r1')], invites: [invite('i1')], noTeachers: [noTeacher('o1')] });

describe('r4JobsOf: one jobs list (home-simple A)', () => {
  it('0 jobs: nothing on the page, no other pages', () => {
    const j = r4JobsOf({ home: homeOf(org('p1', 'Main', [series('ok', 'Fine')])), pageId: 'p1', requests: [], invites: null, noTeachers: null });
    expect(j.page).toEqual([]);
    expect(j.otherCount).toBe(0);
  });
  it('every kind but drafts, in r4WaitingOf order (A2: drafts live in the Drafts block, never a job)', () => {
    const goes = all7().page.map((x) => x.go);
    expect([...goes].sort()).toEqual(['answer', 'dates', 'photo', 'resend', 'teachers']);
    expect(goes.slice(2)).toEqual(['resend', 'teachers', 'answer']);
  });
  it('a draft (with or without a place) is never a job, so it can never be both the hero and in Drafts', () => {
    const j = r4JobsOf({ home: homeOf(org('p1', 'Main', [series('place', 'No place', { lifecycle: 'draft', place: null }), series('draft', 'Draft one', { lifecycle: 'draft', cover: null })])), pageId: 'p1', requests: [], invites: null, noTeachers: null });
    expect(j.page).toEqual([]);
  });
  it('a viewer sees every job but join requests (SD6)', () => {
    expect(all7('viewer').page.map((x) => x.go)).not.toContain('answer');
    expect(all7('manager').page.map((x) => x.go)).toContain('answer');
  });
  it('flags off (null reads) drop invite and no-teacher jobs', () => {
    const j = r4JobsOf({ home: homeOf(org('p1', 'Main', SEVEN)), pageId: 'p1', requests: [], invites: null, noTeachers: null });
    expect(j.page.map((x) => x.go).sort()).toEqual(['dates', 'photo']);
  });
  it('a cancelled event gives no job', () => {
    const j = r4JobsOf({ home: homeOf(org('p1', 'Main', [{ ...series('c', 'Gone', { cover: null }), lifecycle_status: 'cancelled' }])), pageId: 'p1', requests: [], invites: null, noTeachers: null });
    expect(j.page).toEqual([]);
  });
  it('the same event with two problems gives one job (the first that applies)', () => {
    const j = r4JobsOf({ home: homeOf(org('p1', 'Main', [series('x', 'Both', { dates: [], upcoming: 0, cover: null, format: 'recurring' })])), pageId: 'p1', requests: [], invites: null, noTeachers: null });
    expect(j.page.map((x) => x.go)).toEqual(['dates']);
  });
  it('the list is not capped (the bell caps it with other pages)', () => {
    const many = Array.from({ length: 8 }, (_, i) => series(`p${i}`, `Ev ${i}`, { cover: null }));
    expect(r4JobsOf({ home: homeOf(org('p1', 'Main', many)), pageId: 'p1', requests: [], invites: null, noTeachers: null }).page).toHaveLength(8);
  });
  it('owner with two pages: other page to-dos add up to the Switch badge (SD1)', () => {
    const home = homeOf(org('p1', 'Main', [series('a', 'A', { cover: null })]), org('p2', 'Salsa Sundays', [series('b', 'B', { cover: null }), series('c', 'C', { dates: [], upcoming: 0, format: 'recurring' })]));
    const j = r4JobsOf({ home, pageId: 'p1', requests: [], invites: null, noTeachers: null });
    expect(j.otherCount).toBe(switchBadgeOf(home, 'p1'));
    expect(j.otherCount).toBeGreaterThan(0);
    expect(j.others[0]).toMatchObject({ title: 'Salsa Sundays page', go: 'page', id: 'p2' });
  });
  it('job destinations are the old Waiting row destinations', () => {
    const j = all7().page;
    const to = (go: string) => jobPathOf(j.find((x) => x.go === go)!, [noTeacher('o1')]);
    expect(to('resend')).toBeNull();
    expect(to('dates')).toContain('dates');
    expect(to('answer')).toContain('answer=r1');
    expect(jobPathOf({ key: 'o', title: '', detail: '', action: '', go: 'page', id: 'p2' }, null)).toContain('o=p2');
  });
  it('hero words for the first job (spec 08)', () => {
    const dates = all7().page.find((x) => x.go === 'dates')!;
    expect(jobHeroOf(dates)).toEqual({ big: 'Bachata Lounge needs dates', sub: 'It is live, but no dates are coming up.', button: 'Add dates' });
  });
});

const job = (i: number, go: R4Job['go'] = 'photo'): R4Job => ({ key: `k${i}`, title: `Job ${i}`, detail: 'No photo yet.', action: go === 'resend' ? 'Resend' : 'Add photo', go, id: `id${i}` } as R4Job);
const jobsWith = (page: R4Job[], extra: Partial<R4Jobs> = {}, otherCount = 0): R4Jobs => ({
  ...R4_NO_JOBS, page, shown: page.slice(0, R4_WAIT_CAP), more: Math.max(0, page.length - R4_WAIT_CAP), count: page.length + otherCount,
  pathOf: (it) => (it.go === 'resend' ? null : `/go/${it.id}`), ...extra,
});
const bell = (j: R4Jobs) => render(
  <MemoryRouter initialEntries={['/home']}>
    <Routes>
      <Route path="/home" element={<><R4HomeBell jobs={j} /><p data-testid="outside">x</p></>} />
      <Route path="/go/:id" element={<p data-testid="job-screen">job</p>} />
    </Routes>
  </MemoryRouter>,
);

describe('R4HomeBell (specs 11-13, 27)', () => {
  beforeEach(() => cleanup());
  it('0 jobs: no pip; open shows the empty line', () => {
    bell(jobsWith([]));
    expect(screen.queryByTestId('r4-bell-pip')).toBeNull();
    fireEvent.click(screen.getByTestId('r4-bell'));
    expect(screen.getByTestId('r4-bell-empty').textContent).toBe('Nothing waiting for you.');
  });
  it('1 job: pip 1, one row', () => {
    bell(jobsWith([job(1)]));
    expect(screen.getByTestId('r4-bell-pip').textContent).toBe('1');
    fireEvent.click(screen.getByTestId('r4-bell'));
    expect(screen.getAllByTestId('r4-bell-row')).toHaveLength(1);
  });
  it('exactly 5: five rows, no "more" line', () => {
    bell(jobsWith([1, 2, 3, 4, 5].map((i) => job(i))));
    fireEvent.click(screen.getByTestId('r4-bell'));
    expect(screen.getAllByTestId('r4-bell-row')).toHaveLength(5);
    expect(screen.queryByTestId('r4-bell-more')).toBeNull();
  });
  it('8 jobs: five rows and "and 3 more"; pip 8 (spec 13)', () => {
    bell(jobsWith([1, 2, 3, 4, 5, 6, 7, 8].map((i) => job(i))));
    expect(screen.getByTestId('r4-bell-pip').textContent).toBe('8');
    fireEvent.click(screen.getByTestId('r4-bell'));
    expect(screen.getAllByTestId('r4-bell-row')).toHaveLength(5);
    expect(screen.getByTestId('r4-bell-more').textContent).toBe('and 3 more');
  });
  it('pip = this page jobs + other pages to-dos', () => {
    bell(jobsWith([job(1), job(2)], {}, 3));
    expect(screen.getByTestId('r4-bell-pip').textContent).toBe('5');
  });
  it('read error: the "!" pip (never a false count), no false empty; the error line with Try again', () => {
    const retry = vi.fn();
    bell(jobsWith([], { failed: true, retry }));
    expect(screen.getByTestId('r4-bell-pip').textContent).toBe('!');
    fireEvent.click(screen.getByTestId('r4-bell'));
    expect(screen.queryByTestId('r4-bell-empty')).toBeNull();
    fireEvent.click(screen.getByTestId('r4-bell-retry'));
    expect(retry).toHaveBeenCalled();
  });
  it('a tap on a job navigates and closes; Escape and an outside tap close and focus returns to the bell', () => {
    bell(jobsWith([job(1)]));
    const b = screen.getByTestId('r4-bell');
    fireEvent.click(b);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByTestId('r4-bell-panel')).toBeNull();
    expect(document.activeElement).toBe(b);
    fireEvent.click(b);
    fireEvent.pointerDown(screen.getByTestId('outside'));
    expect(screen.queryByTestId('r4-bell-panel')).toBeNull();
    fireEvent.click(b);
    fireEvent.click(screen.getByTestId('r4-bell-go'));
    expect(screen.getByTestId('job-screen')).toBeTruthy();
  });
  it('Resend runs in place: busy word, both Resend buttons disabled (no double send), error text on the row', () => {
    const run = vi.fn();
    const busy = jobsWith([job(1, 'resend'), job(2, 'resend')], { resend: { ...R4_NO_JOBS.resend, run, busyId: 'id1' } });
    render(<MemoryRouter><R4BellPanel jobs={busy} onGo={(it) => busy.resend.run(it.id)} /></MemoryRouter>);
    const btns = screen.getAllByTestId('r4-bell-go') as HTMLButtonElement[];
    expect(btns[0].textContent).toBe('Sending\u2026');
    expect(btns.every((x) => x.disabled)).toBe(true);
    cleanup();
    const failed = jobsWith([job(1, 'resend')], { resend: { ...R4_NO_JOBS.resend, run, error: { id: 'id1', text: 'That did not work.' } } });
    render(<MemoryRouter><R4BellPanel jobs={failed} onGo={(it) => failed.resend.run(it.id)} /></MemoryRouter>);
    expect(screen.getByTestId('r4-bell-resend-error').textContent).toBe('That did not work.');
    fireEvent.click(screen.getByTestId('r4-bell-go'));
    expect(run).toHaveBeenCalledWith('id1');
  });
});

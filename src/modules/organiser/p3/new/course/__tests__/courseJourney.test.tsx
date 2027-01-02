// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { HomeOrganiser } from '@/modules/organiser/shared/selfServeApi';
import { rawWorkspace } from '@/modules/organiser/events/__tests__/fixtures';
import { blankCourse, type CourseMake } from '../courseMake';

type Args = Record<string, unknown>;
const { rpc, user, invalidatePublicEventCaches } = vi.hoisted(() => ({ rpc: vi.fn(), user: { id: 'u1' }, invalidatePublicEventCaches: vi.fn() }));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user }) }));
vi.mock('@/modules/organiser/shared/createCity', () => ({ resolveCreateCityId: async () => 'c1' }));
vi.mock('@/modules/organiser/home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));
vi.mock('../coursePreview', () => ({ default: () => <p>the page</p> }));
const { CourseNew } = await import('../CourseJourney');
const { keepCourse, keptCourses, newCourse } = await import('../useCourseSave');

const ORG = { id: 'org-1', name: 'Example Bachata', role: 'owner', city_id: 'c1', lifecycle_status: 'live', series: [] } as unknown as HomeOrganiser;
const full: CourseMake = {
  ...blankCourse(), rule: 'sign_up_first', name: 'Example course', venue: { id: 'v1', name: 'Example Hall', place: null, cityName: 'London' }, cover: 'https://example.com/a.jpg',
  pattern: 'week', first: '2027-03-16', count: 4, skipped: ['2027-03-30'], start: '19:30', end: '20:30', price: '80', pay: ['cash'], link: 'https://example.com/book',
};

/** The made-up site. */
let site: { status: 'draft' | 'live' | null; raffle: boolean; raffleSent: boolean[]; saves: Args[]; lives: number; lose: 'none' | 'live-reply' | 'all'; };
const raffleRefused = { on: false };
beforeEach(() => {
  localStorage.clear();
  window.scrollTo = vi.fn() as never;
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  user.id = 'u1';
  raffleRefused.on = false;
  invalidatePublicEventCaches.mockClear();
  site = { status: null, raffle: false, raffleSent: [], saves: [], lives: 0, lose: 'none' };
  const LOST = { data: null, error: { message: 'TypeError: Failed to fetch' } };
  rpc.mockImplementation(async (fn: string, a: Args) => {
    if (site.lose === 'all') return LOST;
    if (fn === 'organiser_save_course_v1') {
      if (site.status === 'live') return { data: null, error: { message: 'invalid_transition: course_is_live: already' } };
      site.status = 'draft';
      site.saves.push(a);
      return { data: { ok: true }, error: null };
    }
    if (fn === 'organiser_raffle_nights_v1') return { data: { ok: true, series_raffle_enabled: site.raffle, nights: [] }, error: null };
    if (fn === 'organiser_raffle_series_set_v1') {
      site.raffleSent.push(a.p_enabled as boolean);
      if (raffleRefused.on) return { data: { ok: false, reason: 'raffle_locked' }, error: null };
      site.raffle = a.p_enabled as boolean;
      return { data: { ok: true }, error: null };
    }
    if (fn === 'admin_event_workspace_p5') return { data: rawWorkspace({ id: a.p_series_id, lifecycle_status: site.status, version: 3 }, []), error: null };
    if (fn === 'series_command_p5') {
      site.status = 'live';
      site.lives += 1;
      if (site.lose === 'live-reply') { site.lose = 'all'; return LOST; }
      return { data: { ok: true, new_version: 4 }, error: null };
    }
    return { data: [], error: null };
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const Where = () => <output data-testid="where">{useLocation().pathname}</output>;
function open(course: Partial<CourseMake> = {}, more: Parameters<typeof newCourse>[2] = {}, org = ORG) {
  const k = newCourse(org.id, undefined, { course: { ...full, ...course }, touched: 1, ...more });
  keepCourse('u1', k);
  return { id: k.id, ...show(k.id, org) };
}
const show = (id: string, org = ORG) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[`/create?at=course&o=${org.id}&c=${id}`]}>
      <Routes><Route path="/create" element={<CourseNew organiser={org} many={false} />} /><Route path="*" element={null} /></Routes>
      <Where />
    </MemoryRouter>
  </QueryClientProvider>,
);
const tap = async (name: string) => { await act(async () => { fireEvent.click(screen.getByRole('button', { name })); }); };

describe('a course from the first screen to live', () => {
  it.each([
    ['week', 'weekly', ['2027-03-30']], ['fortnight', 'fortnightly', ['2027-03-30']], ['month', 'monthly', []], ['picked', 'picked', []],
  ] as const)('%s: pattern and skip_dates go in every save, under one id', async (pattern, sent, skips) => {
    const { id } = open({ pattern, picked: pattern === 'picked' ? ['2027-03-16', '2027-03-20'] : [] });
    for (const button of ['Next', 'Next', 'Next', 'See the page']) {
      const b = await screen.findByRole('button', { name: button });
      await act(async () => { fireEvent.click(b); });
      await waitFor(() => expect(b.isConnected).toBe(false));
    }
    await screen.findByText('the page');
    await tap('Publish');
    await screen.findByText('Your course is live');
    expect(site.saves.length).toBeGreaterThan(1);
    for (const s of site.saves) {
      expect(s.p_series_id).toBe(id);
      expect(s.p_payload).toMatchObject({ pattern: sent, skip_dates: skips });
    }
    expect(site.lives).toBe(1);
    expect(invalidatePublicEventCaches).toHaveBeenCalledTimes(1); // once, when it goes live: a draft is on no public page
    expect(keptCourses('u1')).toEqual([]);
  });

  it('two fast taps on Publish make one course', async () => {
    open({}, { at: 'look' });
    const b = await screen.findByRole('button', { name: 'Publish' });
    await act(async () => { fireEvent.click(b); fireEvent.click(b); });
    await screen.findByText('Your course is live');
    expect([site.saves.length, site.lives]).toEqual([1, 1]);
  });

  it('a lost reply, then Try again: one course, and it says so', async () => {
    open({}, { at: 'look' });
    site.lose = 'live-reply';
    await tap('Publish');
    await screen.findByText(/your course may already be live/);
    site.lose = 'none';
    await tap('Try again');
    await screen.findByText(/It was already live. You have one course, not two/);
    expect(site.lives).toBe(1);
  });
});

describe('the raffle', () => {
  const publish = async () => { await tap('Publish'); await screen.findByText('Your course is live'); };
  it('Off and never touched: nothing is sent', async () => { open({}, { at: 'look' }); await publish(); expect(site.raffleSent).toEqual([]); });
  it('On: sent once', async () => { open({ raffle: true }, { at: 'look' }); await publish(); expect(site.raffleSent).toEqual([true]); });
  it('free after On: sent Off', async () => {
    site.raffle = true; site.status = 'draft';
    open({ raffle: true, pay: ['free'] }, { at: 'look', server: true });
    await publish();
    expect(site.raffleSent).toEqual([false]);
  });
  it('refused: live all the same, and it says so', async () => {
    raffleRefused.on = true;
    open({ raffle: true }, { at: 'look' });
    await publish();
    expect(screen.getByRole('alert').textContent).toContain('The raffle could not be switched on');
  });
  it('a manager never sends it', async () => { open({ raffle: true }, { at: 'look' }, { ...ORG, role: 'manager' }); await publish(); expect(site.raffleSent).toEqual([]); });
});

describe('nothing typed is lost', () => {
  it.each([['name', 'cm-name', 'Example course'], ['dates', 'cm-start', '19:30'], ['price', 'cm-price', '80']] as const)('a reload on %s gives the field back', (at, field, value) => {
    const { id, unmount } = open({}, { at });
    unmount();
    show(id);
    expect((document.getElementById(field) as HTMLInputElement).value).toBe(value);
  });
  it('another person on this phone sees nothing', () => {
    open();
    expect(keptCourses('u1')).toHaveLength(1);
    expect(keptCourses('u2')).toEqual([]);
  });
  it('signed out in the middle of a save: it says so and the course stays', async () => {
    open({}, { at: 'teacher' });
    rpc.mockImplementation(async () => ({ data: null, error: { code: '42501', message: 'permission_denied: authentication_required' } }));
    await tap('Next');
    await screen.findByText('Your sign-in ended. Sign in again.');
    expect(keptCourses('u1')[0].course.name).toBe('Example course');
  });
});

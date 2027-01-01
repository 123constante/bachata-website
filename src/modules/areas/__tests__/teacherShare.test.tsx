// @vitest-environment jsdom
/** Teacher share: the number of dates, Tell my students, per-row share icon, share my page. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({ rpc: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a) } }));
vi.mock('sonner', () => ({ toast: { success: (...a: unknown[]) => h.success(...a), error: (...a: unknown[]) => h.error(...a) } }));

import TeacherAreaPage from '../teacher/TeacherAreaPage';
import { RoleSubPage } from '../shared/RoleAreaPage';
import { DEFAULT_AREA_PATHS } from '../shared/paths';
import { shareMessage, shareRolePage } from '../shared/teacherShare';

const ok = (data: unknown) => ({ data, error: null });
let lineup: unknown;
const pad = (n: number) => String(n).padStart(2, '0');
const row = (id: string, slug: string | null, date = '2026-12-06') => ({ series_id: id, event_name: `Event ${id}`, slug, date, session_title: null });

beforeEach(() => {
  lineup = ok([]);
  h.success.mockReset(); h.error.mockReset();
  h.rpc.mockReset().mockImplementation((fn: string, args: { p_role: string }) => {
    if (fn === 'my_role_details_v1') return Promise.resolve(ok({ role: args.p_role, person_id: 'p1', details: { years_teaching: 6, teaching_styles: ['Sensual'], offers_private: null, private_lesson_types: [], private_lesson_locations: [], private_travel_distance: null, partner_role: null } }));
    if (fn === 'my_lineup_appearances_v1') return lineup === 'hang' ? new Promise(() => {}) : Promise.resolve(lineup);
    if (fn === 'my_dancer_edit_v1') return Promise.resolve(ok({ profile_id: 'p1', display_name: 'Ana', avatar_url: 'https://x.example/a.jpg', based_city_id: 'c1' }));
    if (fn === 'my_roles_v1') return Promise.resolve(ok(['dancer', 'teacher'].map((role) => ({ role, active: true, complete: false }))));
    if (fn === 'my_profile_progress_v1') return Promise.resolve(ok({ percent: 50, required_left: 0, publish_ready: true, steps: [], declined: [] }));
    return Promise.resolve({ data: null, error: { message: 'no' } });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete (navigator as unknown as Record<string, unknown>).share;
});

/** 'classes' = the My classes screen, where the line-up rows and their Share buttons now live. */
function mount(screenName: 'home' | 'classes' = 'home') {
  const page = screenName === 'home' ? <TeacherAreaPage />
    : <RoleSubPage role="teacher" screen="classes" paths={{ ...DEFAULT_AREA_PATHS.teacher, blocked: { dancerProfile: '/finish-profile', signIn: '/auth' } }} />;
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter>{page}</MemoryRouter></QueryClientProvider>);
}
const setShare = (fn: unknown) => Object.defineProperty(navigator, 'share', { value: fn, configurable: true, writable: true });

const TELL = 'Tell my students';

describe('shapes', () => {
  it('one event', async () => {
    lineup = ok([row('a', 'alpha')]);
    mount();
    expect((await screen.findByTestId('count')).textContent).toBe('1');
    expect(screen.getByText('date coming up')).toBeTruthy();
    expect(screen.getByTestId('hero').textContent).toContain('Sun 6 Dec');
    expect(screen.getByTestId('next-event').textContent).toContain('Event a');
    expect(screen.getByTestId('main').textContent).toBe(TELL);
    expect(screen.getAllByTestId('edit')).toHaveLength(1);
  });
  it('13-date single series counts 13 dates in one row', async () => {
    lineup = ok(Array.from({ length: 13 }, (_, i) => row('w', 'weekly', `2026-12-${pad(1 + i)}`)));
    mount();
    expect((await screen.findByTestId('count')).textContent).toBe('13');
    cleanup();
    mount('classes');
    expect(await screen.findAllByTestId('gig')).toHaveLength(1);
    expect(screen.getByText(/and 12 more dates/)).toBeTruthy();
  });
  it('12 series, one slug-less', async () => {
    lineup = ok(Array.from({ length: 12 }, (_, i) => row(`s${pad(i)}`, i === 3 ? null : `slug${pad(i)}`, `2026-12-${pad(1 + i)}`)));
    mount('classes');
    expect(await screen.findAllByTestId('gig')).toHaveLength(10);
    expect(screen.getAllByTestId('gig-share')).toHaveLength(9);
    fireEvent.click(screen.getByTestId('show-all'));
    expect(screen.getAllByTestId('gig-share')).toHaveLength(11);
    expect(screen.getAllByTestId('gig')[3].querySelector('button')).toBeNull();
  });
  it('none: no Tell my students, Share my page is the big button', async () => {
    mount();
    expect((await screen.findByTestId('main')).textContent).toBe('Share my page');
    expect(screen.getByTestId('door-classes').textContent).toContain('None yet');
    expect(screen.queryByText(TELL)).toBeNull();
    expect(screen.getAllByTestId('edit')).toHaveLength(1);
  });
  it('events without a slug: no-page line, no Tell my students', async () => {
    lineup = ok([row('a', null), row('b', null, '2026-12-07')]);
    mount();
    expect((await screen.findByTestId('count')).textContent).toBe('2');
    expect(screen.getByTestId('hero').textContent).toContain('No page to share for this one yet.');
    expect(screen.queryByText(/No line-ups yet/)).toBeNull();
    expect(screen.queryByText(TELL)).toBeNull();
    expect(screen.getAllByTestId('edit')).toHaveLength(1);
    expect(screen.getByTestId('main').textContent).toBe('Share my page');
  });
  it('loading: no number, no Tell my students', async () => {
    lineup = 'hang';
    mount();
    await screen.findByTestId('door-share');
    expect(screen.queryByTestId('count')).toBeNull();
    expect(screen.queryByText(TELL)).toBeNull();
    expect(screen.getAllByTestId('edit')).toHaveLength(1);
  });
  it('list error: no number, retry works', async () => {
    lineup = { data: null, error: { message: 'boom' } };
    mount();
    await screen.findByTestId('lineup-error');
    expect(screen.queryByTestId('count')).toBeNull();
    expect(screen.queryByText(TELL)).toBeNull();
    expect(screen.getAllByTestId('edit')).toHaveLength(1);
    lineup = ok([row('a', 'alpha')]);
    fireEvent.click(screen.getByRole('button', { name: /try again|retry/i }));
    await waitFor(() => expect(screen.getByTestId('count').textContent).toBe('1'));
  });
});

describe('sharing', () => {
  beforeEach(() => { lineup = ok([row('a', 'alpha')]); });
  it('shares the event url, never the dashboard', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setShare(share);
    mount();
    fireEvent.click(await screen.findByRole('button', { name: TELL }));
    await waitFor(() => expect(share).toHaveBeenCalled());
    const arg = share.mock.calls[0][0];
    expect(arg.url).toBe('https://alpha.bachatacalendar.co.uk/');
    expect(arg.url).not.toContain('/account');
    expect(arg.text).toBe('Event a\nSun 6 Dec');
    expect(arg.text).not.toContain(arg.url);
  });
  it('a My classes row Share shares too', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setShare(share);
    mount('classes');
    fireEvent.click(await screen.findByTestId('gig-share'));
    await waitFor(() => expect(share).toHaveBeenCalled());
  });
  it('AbortError: nothing', async () => {
    const share = vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' }));
    const writeText = vi.fn();
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { share, clipboard: { writeText } }));
    mount();
    fireEvent.click(await screen.findByRole('button', { name: TELL }));
    await waitFor(() => expect(share).toHaveBeenCalled());
    await new Promise((res) => setTimeout(res, 20));
    expect(writeText).not.toHaveBeenCalled();
    expect(h.success).not.toHaveBeenCalled();
    expect(h.error).not.toHaveBeenCalled();
  });
  it('other error: copies the link', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { share: vi.fn().mockRejectedValue(new Error('no')), clipboard: { writeText } }));
    mount();
    fireEvent.click(await screen.findByRole('button', { name: TELL }));
    await waitFor(() => expect(h.success).toHaveBeenCalledWith('Link copied'));
    expect(writeText).toHaveBeenCalledWith(`Event a\nSun 6 Dec\nhttps://alpha.bachatacalendar.co.uk/`);
  });
  it('no navigator.share: opens WhatsApp', async () => {
    const open = vi.fn();
    vi.stubGlobal('open', open);
    mount();
    fireEvent.click(await screen.findByRole('button', { name: TELL }));
    expect(open).toHaveBeenCalled();
    const [u, , feat] = open.mock.calls[0];
    expect(u).toContain('https://wa.me/?text=');
    expect(decodeURIComponent(u)).toContain('https://alpha.bachatacalendar.co.uk/');
    expect(feat).toBe('noopener,noreferrer');
  });
  it.each([
    ['teacher', 'Ana', 'Ana', 'Ana, bachata teacher'],
    ['dj', 'DJ Luna', 'DJ Luna', 'DJ Luna, bachata DJ'],
    ['teacher', null, 'My bachata teacher page', 'My bachata teacher page'],
  ] as const)('the page: %s %s', async (role, name, title, text) => {
    const share = vi.fn().mockResolvedValue(undefined);
    setShare(share);
    shareRolePage({ role, name, url: 'https://x/p' });
    expect(share).toHaveBeenCalledWith({ title, text, url: 'https://x/p' });
    await new Promise((res) => setTimeout(res, 0));
  });
  it('the phone already has a sheet open (InvalidStateError): nothing', async () => {
    const share = vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'InvalidStateError' }));
    setShare(share);
    mount('classes');
    fireEvent.click(await screen.findByTestId('gig-share'));
    await new Promise((res) => setTimeout(res, 20));
    expect(share).toHaveBeenCalledTimes(1);
    expect(h.success).not.toHaveBeenCalled();
    expect(h.error).not.toHaveBeenCalled();
  });
  it('message has name, date, url', () => {
    expect(shareMessage({ eventName: 'Fiesta', date: '2026-12-06', url: 'https://x/e' })).toBe('Fiesta\nSun 6 Dec\nhttps://x/e');
  });
});

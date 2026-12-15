// @vitest-environment jsdom
/** Teacher share (flag teacherShare): number, Tell my students, per-row share icon. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({ rpc: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a) } }));
vi.mock('sonner', () => ({ toast: { success: (...a: unknown[]) => h.success(...a), error: (...a: unknown[]) => h.error(...a) } }));

import TeacherAreaPage from '../teacher/TeacherAreaPage';
import { flags } from '@/lib/featureFlags';
import { shareMessage } from '../shared/teacherShare';

const setFlag = (v: boolean) => { (flags as { teacherShare: boolean }).teacherShare = v; };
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
    if (fn === 'my_roles_v1') return Promise.resolve(ok(['dancer', 'teacher'].map((role) => ({ role, active: true, complete: false }))));
    if (fn === 'my_profile_progress_v1') return Promise.resolve(ok({ percent: 50, required_left: 0, publish_ready: true, steps: [], declined: [] }));
    return Promise.resolve({ data: null, error: { message: 'no' } });
  });
});
afterEach(() => {
  cleanup();
  setFlag(false);
  vi.unstubAllGlobals();
  delete (navigator as unknown as Record<string, unknown>).share;
});

function mount() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter><TeacherAreaPage /></MemoryRouter></QueryClientProvider>);
}
const setShare = (fn: unknown) => Object.defineProperty(navigator, 'share', { value: fn, configurable: true, writable: true });

describe('flag off', () => {
  it('page is as today', async () => {
    lineup = ok([row('a', 'alpha')]);
    mount();
    await screen.findAllByTestId('lineup-row');
    expect(screen.queryByTestId('share-count')).toBeNull();
    expect(screen.queryByTestId('lineup-share')).toBeNull();
    expect(screen.queryByTestId('tell-students')).toBeNull();
    expect(screen.queryByTestId('teacher-share-card')).toBeNull();
    expect(screen.getByTestId('edit-details').className).toContain('bg-[var(--btn)]');
    expect(screen.getAllByTestId('edit-details')).toHaveLength(1);
  });
});

describe('flag on shapes', () => {
  beforeEach(() => { setFlag(true); });
  it('one event', async () => {
    lineup = ok([row('a', 'alpha')]);
    mount();
    expect((await screen.findByTestId('share-count')).textContent).toBe('1');
    expect(screen.getByText('event coming up')).toBeTruthy();
    expect(screen.getByTestId('share-next').textContent).toBe('Next: Event a, Sun 6 Dec');
    expect(screen.getByTestId('tell-students')).toBeTruthy();
    expect(screen.getByTestId('edit-details').className).toContain('underline');
  });
  it('13-date single series counts 1', async () => {
    lineup = ok(Array.from({ length: 13 }, (_, i) => row('w', 'weekly', `2026-12-${pad(1 + i)}`)));
    mount();
    expect((await screen.findByTestId('share-count')).textContent).toBe('1');
    expect(screen.getByText('and 12 more dates')).toBeTruthy();
  });
  it('12 series, one slug-less', async () => {
    lineup = ok(Array.from({ length: 12 }, (_, i) => row(`s${pad(i)}`, i === 3 ? null : `slug${pad(i)}`, `2026-12-${pad(1 + i)}`)));
    mount();
    expect((await screen.findByTestId('share-count')).textContent).toBe('12');
    expect(screen.getAllByTestId('lineup-row')).toHaveLength(10);
    expect(screen.getAllByTestId('lineup-share')).toHaveLength(9);
    fireEvent.click(screen.getByTestId('lineup-show-all'));
    expect(screen.getAllByTestId('lineup-share')).toHaveLength(11);
    expect(screen.getAllByTestId('lineup-row')[3].tagName).toBe('DIV');
  });
  it('none: 0, no Tell my students, Edit details is the big button', async () => {
    mount();
    expect((await screen.findByTestId('share-count')).textContent).toBe('0');
    expect(screen.queryByTestId('tell-students')).toBeNull();
    expect(screen.getByTestId('edit-details').className).toContain('bg-[#f0703a]');
    expect(screen.getAllByTestId('edit-details')).toHaveLength(1);
  });
  it('events without a slug: number, no-page line, no Tell my students', async () => {
    lineup = ok([row('a', null), row('b', null, '2026-12-07')]);
    mount();
    expect((await screen.findByTestId('share-count')).textContent).toBe('2');
    expect(screen.getByTestId('share-next').textContent).toBe('These events have no page to share yet.');
    expect(screen.queryByText(/No line-ups yet/)).toBeNull();
    expect(screen.queryByTestId('tell-students')).toBeNull();
    expect(screen.getAllByTestId('edit-details')).toHaveLength(1);
    expect(screen.getByTestId('edit-details').className).toContain('bg-[#f0703a]');
  });
  it('loading: no number, no button', async () => {
    lineup = 'hang';
    mount();
    await screen.findByTestId('details-card');
    expect(screen.queryByTestId('share-count')).toBeNull();
    expect(screen.queryByTestId('tell-students')).toBeNull();
    expect(screen.getAllByTestId('edit-details')).toHaveLength(1);
    expect(screen.getByTestId('edit-details').className).toContain('underline');
  });
  it('list error: no number, retry works', async () => {
    lineup = { data: null, error: { message: 'boom' } };
    mount();
    await screen.findByTestId('lineup-error');
    expect(screen.queryByTestId('share-count')).toBeNull();
    expect(screen.queryByTestId('tell-students')).toBeNull();
    expect(screen.getAllByTestId('edit-details')).toHaveLength(1);
    expect(screen.getByTestId('edit-details').className).toContain('underline');
    lineup = ok([row('a', 'alpha')]);
    fireEvent.click(screen.getByRole('button', { name: /try again|retry/i }));
    expect((await screen.findByTestId('share-count')).textContent).toBe('1');
  });
});

describe('sharing', () => {
  beforeEach(() => { setFlag(true); lineup = ok([row('a', 'alpha')]); });
  it('shares the event url, never the dashboard', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setShare(share);
    mount();
    fireEvent.click(await screen.findByTestId('tell-students'));
    await waitFor(() => expect(share).toHaveBeenCalled());
    const arg = share.mock.calls[0][0];
    expect(arg.url).toBe('https://alpha.bachatacalendar.co.uk/');
    expect(arg.url).not.toContain('/account');
    expect(arg.text).toBe('Event a\nSun 6 Dec');
    expect(arg.text).not.toContain(arg.url);
  });
  it('row icon shares too', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setShare(share);
    mount();
    fireEvent.click(await screen.findByTestId('lineup-share'));
    await waitFor(() => expect(share).toHaveBeenCalled());
  });
  it('AbortError: nothing', async () => {
    const share = vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' }));
    const writeText = vi.fn();
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { share, clipboard: { writeText } }));
    mount();
    fireEvent.click(await screen.findByTestId('tell-students'));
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
    fireEvent.click(await screen.findByTestId('tell-students'));
    await waitFor(() => expect(h.success).toHaveBeenCalledWith('Link copied'));
    expect(writeText).toHaveBeenCalledWith(`Event a\nSun 6 Dec\nhttps://alpha.bachatacalendar.co.uk/`);
  });
  it('no navigator.share: opens WhatsApp', async () => {
    const open = vi.fn();
    vi.stubGlobal('open', open);
    mount();
    fireEvent.click(await screen.findByTestId('tell-students'));
    expect(open).toHaveBeenCalled();
    const [u, , feat] = open.mock.calls[0];
    expect(u).toContain('https://wa.me/?text=');
    expect(decodeURIComponent(u)).toContain('https://alpha.bachatacalendar.co.uk/');
    expect(feat).toBe('noopener,noreferrer');
  });
  it('message has name, date, url', () => {
    expect(shareMessage({ eventName: 'Fiesta', date: '2026-12-06', url: 'https://x/e' })).toBe('Fiesta\nSun 6 Dec\nhttps://x/e');
  });
});

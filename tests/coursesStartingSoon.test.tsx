// @vitest-environment jsdom
// Classes page "Courses starting soon", and STATUS:CANCELLED in the calendar feed.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';

const net = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => net.rpc(...a) } }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/components/JoinAsk', () => ({ default: () => null }));
vi.mock('@/components/EventCalendar', () => ({ EventCalendar: () => null }));
vi.mock('@/lib/seo', () => ({ useSeo: () => undefined, buildSeoForRoute: () => ({}) }));
import Classes from '@/pages/Classes';
import { fetchCoursesStartingSoon } from '@/lib/coursesStartingSoon';
import { loader } from '../app/routes/api.ics.calendar';

const course = { id: 'c1', name: 'Beginner course', start: '2027-03-02', classes: 6, where: 'Soho' };
const page = (startingSoon?: typeof course[]) => render(<MemoryRouter><Classes startingSoon={startingSoon} /></MemoryRouter>);

beforeEach(() => net.rpc.mockReset());
afterEach(cleanup);

describe('courses starting soon', () => {
  it('a failed read is undefined, an empty one is []', async () => {
    net.rpc.mockResolvedValueOnce({ data: null, error: new Error('missing function') });
    expect(await fetchCoursesStartingSoon('london-gb')).toBeUndefined();
    net.rpc.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect(await fetchCoursesStartingSoon('london-gb')).toBeUndefined();
    net.rpc.mockResolvedValueOnce({ data: [], error: null });
    expect(await fetchCoursesStartingSoon('london-gb')).toEqual([]);
  });
  it('the server sent a list: shown, not asked again', () => {
    page([course]);
    expect(screen.getByRole('link', { name: /Beginner course/ }).getAttribute('href')).toBe('/event/c1');
    expect(screen.getByText(/Starts Tue,? 2 Mar/).textContent).toContain('6 classes \u00b7 Soho');
    expect(net.rpc).not.toHaveBeenCalled();
  });
  it('the server read failed: the browser asks again', async () => {
    net.rpc.mockResolvedValue({ data: [course], error: null });
    page(undefined);
    await waitFor(() => expect(screen.getByText('Courses starting soon')).toBeTruthy());
  });
  it('the function is missing: no block', async () => {
    net.rpc.mockResolvedValue({ data: null, error: new Error('missing function') });
    page(undefined);
    await waitFor(() => expect(net.rpc).toHaveBeenCalled());
    expect(screen.queryByText('Courses starting soon')).toBeNull();
  });
});

describe('calendar feed', () => {
  it('a cancelled date carries STATUS:CANCELLED, a live one does not', async () => {
    const row = (occurrence_id: string, is_cancelled: boolean) => ({
      occurrence_id, is_cancelled, event_id: 'e1', name: occurrence_id, type: 'class', city_timezone: 'Europe/London',
      starts_at: '2027-03-02T20:00:00+00:00', ends_at: null, occurrence_date: '2027-03-02', has_timed_session: true,
      venue_name: null, venue_address: null, organiser_name: null, city_name: 'London',
    });
    net.rpc.mockResolvedValue({ data: [row('off', true), row('on', false)], error: null });
    const res = await loader({ request: new Request('https://x.test/api/ics/calendar') } as never);
    const [, off, on] = (await res.text()).split('BEGIN:VEVENT');
    expect(off).toContain('STATUS:CANCELLED');
    expect(on).not.toContain('STATUS:CANCELLED');
  });
});

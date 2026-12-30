// @vitest-environment jsdom
/** Each list shows the course lines on a course row only; each read keeps `course`. */
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installJsdomPolyfills } from '../../../../tests/client/jsdomPolyfills';

const h = vi.hoisted(() => ({ rows: [] as unknown[], rpc: vi.fn() }));
vi.mock('@/lib/seoLandingEvents', () => ({
  SEO_LANDING_WINDOWS: { guide: 7, learn: 28, weekday: 28 },
  useSeoLandingEvents: () => ({ data: h.rows }),
}));
vi.mock('@/lib/listImpressions', () => ({ useListImpressions: () => () => () => {} }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-12-29' }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc } }));

import LiveEventsSection from '@/components/seo/LiveEventsSection';
import ClassesTwoDoors from '@/components/seo/classes/ClassesTwoDoors';
import { EventRow, TonightCard } from '@/modules/home-map/cards/cards';
import { popupHtml } from '@/modules/home-map/EventMap';
import { parseCalendarEventRow } from '@/integrations/supabase/eventRpcs';
import { fetchCoursesStartingSoon } from '@/lib/coursesStartingSoon';
import type { MapEvent } from '@/modules/home-map/mapTypes';

installJsdomPolyfills();
afterEach(cleanup);

const course = { class_no: 3, class_count: 6, first_date: '2026-12-15', join_state: 'open' };
const ONE = 'Course \u00b7 class 3 of 6';

// The three kinds that must look as before, plus the course.
const kinds = [
  { label: 'course', has_class: true, has_party: false, course, lines: true },
  { label: 'weekly class', has_class: true, has_party: false, course: null, lines: false },
  { label: 'party', has_class: false, has_party: true, course: null, lines: false },
  { label: 'class, then party', has_class: true, has_party: true, course: null, lines: false },
];

const calendar = (k: (typeof kinds)[number]) => ({
  event_id: 'e1', occurrence_id: 'o1', name: k.label, has_class: k.has_class, has_party: k.has_party, is_cancelled: false,
  instance_date: '2026-12-30', occurrence_starts_at: '2026-12-30 19:00:00+00', location: 'V', slug: null,
  meta_data: k.course ? { course: k.course } : {},
});
const map = (k: (typeof kinds)[number]) => ({
  occurrence_id: 'o1', event_id: 'e1', name: k.label, cover_image_url: null, venue_name: 'V', area: null, city_slug: 'london-gb',
  lat: 51.5, lng: -0.1, instance_date: '2026-12-29', start_time: '2026-12-29 19:00:00+00', end_time: null, type: 'standard',
  has_party: k.has_party, has_class: k.has_class, is_cancelled: false, course: k.course,
}) as unknown as MapEvent;

const noop = () => {};
const count = (el: Element) => el.querySelectorAll('[data-rowlines]').length;

describe.each(kinds)('$label', (k) => {
  it('Parties and guide lists', () => {
    h.rows = [calendar(k)];
    const { container } = render(<MemoryRouter><LiveEventsSection heading="H" /></MemoryRouter>);
    expect(count(container)).toBe(k.lines ? 1 : 0);
  });

  it('Classes page', () => {
    h.rows = [calendar(k)];
    const { container } = render(<MemoryRouter><ClassesTwoDoors serverTodayKey="2026-12-29" calendar={null} /></MemoryRouter>);
    // Next class card and its day row; a party-only row is not listed here.
    expect(count(container)).toBe(k.lines ? 2 : 0);
  });

  it('home rows and tonight cards', () => {
    const { container } = render(
      <MemoryRouter>
        <EventRow event={map(k)} selected={false} onSelect={noop} today="2026-12-29" />
        <TonightCard event={map(k)} user={null} selected={false} onSelect={noop} today="2026-12-29" />
      </MemoryRouter>,
    );
    expect(count(container)).toBe(k.lines ? 2 : 0);
  });

  it('map pin card: first line only', () => {
    const html = popupHtml(map(k));
    expect(html.includes(ONE)).toBe(k.lines);
    expect(html).not.toContain('You can still join');
  });
});

describe('reads keep `course`', () => {
  it('calendar rows keep meta_data.course', () => {
    const row = parseCalendarEventRow({ meta_data: { course } } as never);
    expect((row.meta_data as { course: unknown }).course).toBe(course);
  });

  it('courses starting soon keeps course', async () => {
    h.rpc.mockResolvedValue({ data: [{ id: 'a', name: 'A', start: '2027-01-05', classes: 6, where: null, course }], error: null });
    expect((await fetchCoursesStartingSoon('london-gb'))?.[0].course).toEqual(course);
  });
});

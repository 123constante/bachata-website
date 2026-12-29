// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NightsCard from '@/modules/profile/NightsCard';
import VenueWhatsOnList from '@/components/venue/VenueWhatsOnList';
import { TeacherWorld, teacherWorldView } from '@/modules/person-page/worlds/teacher';
import { DjWorld, djWorldView } from '@/modules/person-page/worlds/dj';
import { parsePublicEventsListRow } from '../../../../app/lib/publicEventsList';
import { ogCourseLine } from '../../../../app/lib/ogCardRender';
import { loader } from '../../../../app/routes/api.embed.calendar';

const h = vi.hoisted(() => ({ rows: [] as unknown[] }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(async () => ({ data: h.rows, error: null })) } }));
vi.mock('@/lib/listImpressions', () => ({ useListImpressions: () => () => () => {} }));
vi.mock('@/components/dj/djPageTheme', () => ({ useDjPageFonts: () => {} }));

const course = { run_no: 1, class_no: 3, class_count: 6, first_date: '2020-01-01', pattern: 'week', join_state: 'open' };
const LINE = 'Course \u00b7 class 3 of 6';
const rowLines = () => document.querySelectorAll('[data-rowlines]').length;
const inRouter = (node: React.ReactElement) => render(<MemoryRouter>{node}</MemoryRouter>);

describe('course lines on people, places, embed and share', () => {
  afterEach(cleanup);
  it('organiser next nights: course row only', () => {
    const props = { href: '#', name: 'N', posterUrl: null, weekday: 'Tuesday', time: '19:00', day: '5', month: 'Jan', chipText: null, chipSoon: false, metaLine: 'Hall', actionLabel: 'View', initials: 'SD', today: '2026-12-29' };
    inRouter(<NightsCard {...props} course={course} />);
    expect(screen.getByText(LINE)).toBeTruthy();
    cleanup();
    inRouter(<NightsCard {...props} />);
    expect(rowLines()).toBe(0);
  });

  it('venue list: course row only', () => {
    const ev = (id: string, c?: unknown) => ({ event_id: id, occurrence_id: `${id}-o`, instance_start: '2027-01-05T19:00:00', name: id, poster_url: null, type: 'standard', course: c });
    inRouter(<VenueWhatsOnList venueName="Hall" events={[ev('a', course), ev('party')]} />);
    expect(screen.getByText(LINE)).toBeTruthy();
    expect(screen.getByText('You can still join')).toBeTruthy();
    expect(rowLines()).toBe(1);
  });

  it('teacher list keeps course from the read to the row', () => {
    const view = teacherWorldView({
      row: { display_name: 'Sample' }, today: '2026-12-29', classesHref: '/', pathname: '/', viewer: null,
      classes: [
        { event_id: 'a', event_name: 'A', event_start_time: '2027-01-05T19:00:00', event_location: null, course },
        { event_id: 'b', event_name: 'Weekly class', event_start_time: '2027-01-06T19:00:00', event_location: null, course: null },
      ],
    });
    inRouter(<TeacherWorld view={view} photo={null} classes="ready" onRetry={() => {}} />);
    expect(screen.getByText(LINE)).toBeTruthy();
    expect(rowLines()).toBe(1);
  });

  it('DJ list keeps course from the gig to the row', () => {
    const gig = (eventId: string, c?: unknown) => ({ eventId, name: eventId, startTime: '2027-01-05T19:00:00', location: null, course: c });
    const view = djWorldView({
      row: { display_name: 'DJ' }, cityName: null, nationalityCode: null, past: [], pathname: '/', viewer: null,
      links: { soundcloud: null, mixcloud: null, instagram: null, website: null, facebook: null },
      upcoming: [gig('a', course), gig('party')],
    });
    inRouter(<DjWorld view={view} photo={null} bio={null} dates="ready" onRetry={() => {}} />);
    expect(screen.getByText(LINE)).toBeTruthy();
    expect(rowLines()).toBe(1);
  });

  it('the public events list parser keeps course', () => {
    const raw = { starts_at: '2027-01-05T19:00:00+00:00', ends_at: null, city_timezone: null, course };
    expect(parsePublicEventsListRow(raw as never).course).toEqual(course);
  });

  it.each(['list', 'cards'])('embed %s: one line on a course row, none on others, one-column grid', async (layout) => {
    const row = { event_id: 'a', occurrence_date: '2027-01-05', starts_at: '2027-01-05T19:00:00+00:00', ends_at: null, name: 'A', course };
    h.rows = [row, { ...row, event_id: 'b', name: 'Party', course: null }];
    const res = await loader({ request: new Request(`https://x.test/api/embed/calendar?layout=${layout}`) } as never);
    const html = await res.text();
    expect(html.match(/<div class="course">/g)).toHaveLength(1);
    expect(html).toContain(`<div class="course">${LINE}</div>`);
    expect(html).not.toContain('You can still join');
    expect(html).toContain('.events{grid-template-columns:minmax(0,1fr)}');
  });

  it('share picture line comes from the payload of the shown night', () => {
    const facts = { classes: [{ occurrence_id: 'o3', run_no: 1, class_no: 3, class_count: 6 }], runs: [{ run_no: 1, first_date: '2020-01-01' }] };
    expect(ogCourseLine(facts, 'o3', '2026-12-29')).toBe(LINE);
    expect(ogCourseLine({ ...facts, runs: [{ run_no: 1, first_date: '2027-01-05' }] }, 'o3', '2026-12-29')).toBe('Course \u00b7 starts Tue 5 Jan');
    expect(ogCourseLine(facts, 'other', '2026-12-29')).toBe('Course');
    expect(ogCourseLine(undefined, 'o3', '2026-12-29')).toBeNull();
    expect(ogCourseLine({ classes: 'x' }, 'o3', '2026-12-29')).toBeNull();
  });
});

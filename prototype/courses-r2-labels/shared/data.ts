// MADE-UP data. No real people, venues or events.
import type { RowLabel } from './labels';

export type Kind = 'course' | 'weekly' | 'unknown' | 'party' | 'classparty';
export type Ev = { id: string; name: string; date: string; venue: string; area: string; kind: Kind; cls?: [string, string]; pty?: [string, string]; label: RowLabel };

const HALL = 'The Made-Up Hall', ROOM = 'Sample Studios', BAR = 'Example Social Club';
const course = (one: string, two?: string): RowLabel => ({ one, two });

export const EVENTS: Ev[] = [
  { id: 'c0', name: 'New Year Bachata Starter', date: '2026-12-29', venue: ROOM, area: 'Camden', kind: 'course', cls: ['18:30', '19:30'], label: course('Course \u00b7 starts today', '5 classes, one a week') },
  { id: 'c2', name: 'Improvers Bachata Course', date: '2026-12-29', venue: HALL, area: 'Angel', kind: 'course', cls: ['19:00', '20:00'], label: course('Course \u00b7 class 3 of 6', 'You can still join') },
  { id: 'w1', name: 'Tuesday Bachata Class', date: '2026-12-29', venue: BAR, area: 'Brixton', kind: 'weekly', cls: ['19:30', '20:30'], label: course('Weekly class', 'Every Tuesday') },
  { id: 'u2', name: 'Bachata Workshop Room', date: '2026-12-29', venue: ROOM, area: 'Camden', kind: 'unknown', cls: ['20:00', '21:00'], label: course('Class') },
  { id: 'p2', name: 'Tuesday Late Social', date: '2026-12-29', venue: HALL, area: 'Angel', kind: 'party', pty: ['21:00', '00:00'], label: course('Party', 'Social dancing') },
  { id: 'cp2', name: 'Sample Bachata Night', date: '2026-12-29', venue: BAR, area: 'Brixton', kind: 'classparty', cls: ['19:00', '20:00'], pty: ['20:00', '23:30'], label: course('Class, then party') },
  { id: 'c4', name: 'Bachata Styling Course', date: '2026-12-30', venue: ROOM, area: 'Camden', kind: 'course', cls: ['19:00', '20:00'], label: course('Course \u00b7 class 4 of 6', 'You can still book one class') },
  { id: 'p1', name: 'Midweek Bachata Social', date: '2026-12-30', venue: BAR, area: 'Brixton', kind: 'party', pty: ['20:00', '23:00'], label: course('Party', 'Social dancing') },
  { id: 'c3', name: 'Sensual Bachata Course', date: '2026-12-31', venue: HALL, area: 'Angel', kind: 'course', cls: ['19:15', '20:15'], label: course('Course \u00b7 class 2 of 4', 'Join by Thu 7 Jan') },
  { id: 'cp1', name: 'Bachata Night at the Hall', date: '2027-01-01', venue: HALL, area: 'Angel', kind: 'classparty', cls: ['20:00', '21:00'], pty: ['21:00', '01:00'], label: course('Class, then party') },
  { id: 'c1', name: 'Bachata Beginners Course', date: '2027-01-04', venue: ROOM, area: 'Camden', kind: 'course', cls: ['19:00', '20:00'], label: course('Course \u00b7 starts Mon 4 Jan', '6 classes, one a week') },
];
export const byIds = (...ids: string[]) => ids.map((id) => EVENTS.find((e) => e.id === id)!);
export const LABELS: Record<string, RowLabel> = Object.fromEntries(EVENTS.filter((e) => e.kind === 'course').map((e) => [e.id, e.label])) // owner 2026-12-29: new words on courses only;
// Courses that have not started yet, for the "Courses starting soon" list.
export const SOON = [
  { id: 'c1', name: 'Bachata Beginners Course', start: '2027-01-04', classes: 6, where: 'Sample Studios' },
  { id: 'n2', name: 'Partnerwork Foundations', start: '2027-01-13', classes: 4, where: 'The Made-Up Hall' },
  { id: 'n3', name: 'Footwork Fundamentals', start: '2027-01-21', classes: 6, where: 'Example Social Club' },
];
LABELS.n2 = course('Course \u00b7 starts Wed 13 Jan', '4 classes, one a month');
LABELS.n3 = course('Course \u00b7 starts Thu 21 Jan', '6 classes, every 2 weeks');

export const startOf = (e: Ev) => (e.cls ?? e.pty)![0];
export const endOf = (e: Ev) => (e.pty ?? e.cls)![1];
const stamp = (d: string, t: string) => `${d} ${t}:00+00`;

// One row as the calendar read returns it.
export const calendarRow = (e: Ev) => ({
  event_id: e.id, occurrence_id: `${e.id}-o`, instance_date: e.date, name: e.name, location: e.venue, slug: null,
  start_time: stamp(e.date, startOf(e)), occurrence_starts_at: stamp(e.date, startOf(e)),
  end_time: stamp(e.date, endOf(e) < startOf(e) ? '23:59' : endOf(e)), occurrence_ends_at: stamp(e.date, endOf(e) < startOf(e) ? '23:59' : endOf(e)),
  has_class: !!e.cls, has_party: !!e.pty,
  class_start: e.cls?.[0] ?? '', class_end: e.cls?.[1] ?? '', party_start: e.pty?.[0] ?? '', party_end: e.pty?.[1] ?? '',
  original_class_start: '', original_class_end: '', original_party_start: '', original_party_end: '',
  key_times: { ...(e.cls ? { classes: { start: e.cls[0], end: e.cls[1] } } : {}), ...(e.pty ? { party: { start: e.pty[0], end: e.pty[1] } } : {}) },
  meta_data: {}, photo_url: null, cover_image_url: null, city_slug: 'london-gb', city_timezone: 'Europe/London',
  type: e.kind === 'course' ? 'course' : 'standard', format: e.kind === 'course' ? 'course' : e.kind === 'weekly' ? 'recurring' : 'one_off',
  category: e.cls ? 'class' : 'social', is_cancelled: false, cancellation_reason_label: null,
  venue_lat: null, venue_lng: null, primary_organiser_name: 'Sample Dance Co',
});

// One row as the home map uses it.
export const mapEvent = (e: Ev) => ({
  ...calendarRow(e), venue_name: e.venue, area: e.area, cover_image_url: null,
  class_start: e.cls?.[0] ?? null, class_end: e.cls?.[1] ?? null, party_start: e.pty?.[0] ?? null, party_end: e.pty?.[1] ?? null,
  start_time: stamp(e.date, startOf(e)), end_time: stamp(e.date, endOf(e)), lat: 51.53, lng: -0.1, created_at: null, updated_at: null, freshness_kind: null,
});

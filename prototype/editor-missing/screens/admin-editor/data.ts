// MOCKUP ONLY. Made-up events for the admin editor drawing. Names are invented; no organiser is real.
// Dates are YYYY-MM-DD London dates. Screen files only show these values; the rpc answers in answers.ts read them.
import { TODAY, addDays, saturdaysFrom } from '../../shared/dates';

export type SceneDate = { date: string; cancelled?: boolean; byHand?: boolean; changed?: boolean; booked?: number; guest?: number; raffle?: number; changes?: { label: string; now: string; was: string }[] };
export type Scene = {
  posts?: { id: string; channel: string; when: string; note: string }[];
  differ?: { id: string; label: string; on: boolean }[];
  id: string;
  label: string;
  seriesId: string;
  name: string;
  organisers: string[];        // names the ADMIN bar shows (made-up; the real name source is verified at build)
  status: 'live' | 'draft' | 'paused' | 'ended' | 'archived';
  dates: SceneDate[];
  course?: boolean;
  festival?: boolean;
  oneOff?: boolean;
  every?: boolean;
  picked?: boolean;            // dates were picked one by one (no weekly or monthly rule)
  night?: string;              // a date to open at once: the real night screen (?night=<date>)
  when?: Record<string, unknown>; // opens the "When is it?" sheet at once, with these choices
  raffle?: { on?: boolean; locked?: boolean; audienceByAdmin?: boolean }; // whole-event raffle switch, read by organiser_raffle_nights_v1
};

const nights = (n: number, from = TODAY): SceneDate[] => saturdaysFrom(from, n).map((date) => ({ date }));
const past = (n: number): SceneDate[] => Array.from({ length: n }, (_, i) => ({ date: addDays(TODAY, -7 * (n - i)) }));

const weekly = { ans: 'week', wd: 6, nths: [] as number[], off: [] as string[], added: [] as string[], first: TODAY, every: 1, also: [] as number[], day: null, count: null };
const CHANGES = [{ label: 'Start time', now: '21:00', was: '20:00' }, { label: 'Venue', now: 'The Demo Loft', was: 'Demo Hall' }];
/** One date open at once: the second of four, with whatever makes it special. */
const dateScene = (id: string, label: string, extra: Partial<SceneDate>, course = false): Scene => {
  const dates = nights(4).map((d, i) => (i === 1 ? { ...d, ...extra } : d));
  return { id, label, seriesId: id.replace('admin-', 'admin-series-'), name: 'Example Saturday Social', organisers: ['Ada Demo Crew'], status: 'live', dates, night: dates[1].date, ...(course ? { course: true } : {}) };
};

/** The date page's own label for a date, e.g. "Sat 16 Jan". */
const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(',', '');

const whenScene = (id: string, label: string, when: Record<string, unknown>): Scene =>
  ({ id, label, seriesId: id.replace('admin-', 'admin-series-'), name: 'Example Weekly Bachata', organisers: ['Sam Demo Crew'], status: 'live', dates: nights(8), when });

const stateScene = (status: Scene['status'], label: string, dates: SceneDate[]): Scene =>
  ({ id: `admin-state-${status}`, label, seriesId: `admin-series-state-${status}`, name: 'Example Saturday Social', organisers: ['Ada Demo Crew'], status, dates });

export const SCENES: Scene[] = [
  { ...dateScene('admin-date-raffle', 'One date: raffle set by hand', { raffle: 12 }), differ: [{ id: 'n1', label: dayLabel(nights(4)[1].date), on: false }] },
  dateScene('admin-date-changed', 'One date: changed, with people booked', { changed: true, booked: 4, guest: 7, raffle: 12, changes: CHANGES }),
  dateScene('admin-date-off', 'One date: cancelled', { cancelled: true }),
  dateScene('admin-date-hand', 'One date: added by hand', { byHand: true }),
  dateScene('admin-date-course', 'One date: a course class', {}, true),
  stateScene('draft', 'Draft event', nights(4)),
  stateScene('paused', 'Paused event', nights(4)),
  stateScene('ended', 'Ended event (bring it back)', past(5)),
  stateScene('archived', 'Off the site (bring it back)', past(5)),
  { id: 'admin-dates', label: 'Dates: find, cancel, move (picked dates)', seriesId: 'admin-series-dates', name: 'Example Picked Nights', organisers: ['Sam Demo Crew'], status: 'live', picked: true, dates: [...past(12), ...nights(6).map((d, i) => (i === 1 ? { ...d, booked: 4 } : i === 3 ? { ...d, cancelled: true } : d))] },
  { id: 'admin-dates-low', label: 'Dates: running out (weekly)', seriesId: 'admin-series-low', name: 'Example Weekly Bachata', organisers: ['Sam Demo Crew'], status: 'live', dates: [...past(30), ...nights(2)] },
  whenScene('admin-when', 'When is it? (weekly)', weekly),
  whenScene('admin-when-more', 'When is it? Every 2 weeks, two days, stops after 8', { ...weekly, every: 2, also: [5], count: 8 }),
  whenScene('admin-when-date', 'When is it? Monthly on a date number', { ...weekly, ans: 'month', day: 31 }),
  { id: 'admin-type', every: true, label: 'Type of event (weekly, one date booked)', seriesId: 'admin-series-type', name: 'Example Weekly Bachata', organisers: ['Sam Demo Crew'], status: 'live', dates: nights(5).map((d, i) => (i === 2 ? { ...d, booked: 4 } : d)) },
  { id: 'admin-course', every: true, label: 'Course: number of classes', seriesId: 'admin-series-course', name: 'Example Beginners Course', organisers: ['Sam Demo Crew'], status: 'live', course: true, dates: nights(6) },
  { id: 'admin-raffle-whole', label: 'Whole event raffle on', seriesId: 'admin-series-raffle-whole', name: 'Example Saturday Social', organisers: ['Ada Demo Crew'], status: 'live', dates: nights(3), raffle: { on: true } },
  { id: 'admin-raffle-off', label: 'Whole event raffle off', seriesId: 'admin-series-raffle-off', name: 'Example Saturday Social', organisers: ['Ada Demo Crew'], status: 'live', dates: nights(3), raffle: { on: false } },
  { id: 'admin-raffle-locked', label: 'Whole event raffle locked', seriesId: 'admin-series-raffle-locked', name: 'Example Saturday Social', organisers: ['Ada Demo Crew'], status: 'live', dates: nights(3), raffle: { on: true, locked: true } },
  { id: 'admin-raffle-audience', label: 'Whole event raffle, audience set by Bachata Calendar', seriesId: 'admin-series-raffle-audience', name: 'Example Saturday Social', organisers: ['Ada Demo Crew'], status: 'live', dates: nights(3), raffle: { on: true, audienceByAdmin: true } },
  { id: 'admin-one', label: 'One upcoming date', seriesId: 'admin-series-one', name: 'Example Saturday Social', organisers: ['Ada Demo Crew'], status: 'live', dates: nights(1) },
  { id: 'admin-many', label: 'Many dates (53, scrolls)', seriesId: 'admin-series-many', name: 'Example Weekly Bachata', organisers: ['Sam Demo Crew'], status: 'live', dates: nights(53).map((d, i) => (i === 3 ? { ...d, cancelled: true } : i === 7 ? { ...d, changed: true, booked: 4 } : d)) },
  { id: 'admin-no-organiser', label: 'No organiser on the event', seriesId: 'admin-series-none', name: 'Example Orphan Night', organisers: [], status: 'live', dates: nights(2) },
  { id: 'admin-several', label: 'Several organisers', seriesId: 'admin-series-several', name: 'Example Joint Night', organisers: ['Ana Demo', 'Ben Demo', 'Cy Demo'], status: 'live', dates: nights(4) },
  { id: 'admin-no-upcoming', label: 'No upcoming dates', seriesId: 'admin-series-past', name: 'Example Finished Run', organisers: ['Ada Demo Crew'], status: 'live', dates: past(3) },
  { id: 'admin-cancelled', label: 'Cancelled and added-by-hand dates', seriesId: 'admin-series-cancel', name: 'Example Changing Night', organisers: ['Sam Demo Crew'], status: 'live', dates: [
    ...nights(5).map((d, i) => (i === 1 ? { ...d, cancelled: true } : i === 2 ? { ...d, changed: true, booked: 2 } : d)),
    { date: addDays(TODAY, 3), byHand: true },
  ] },
  { id: 'admin-night', label: 'Opens one night (?night=)', seriesId: 'admin-series-night', name: 'Example Saturday Social', organisers: ['Ada Demo Crew'], status: 'live', dates: nights(3), night: nights(3)[1].date },
  { id: 'admin-sheet-add', label: 'Sheet: add a class or party', seriesId: 'admin-series-admin-sheet-add', name: 'Example Saturday Social', organisers: ['Ada Demo Crew'], status: 'live', dates: nights(3), night: nights(3)[0].date },
  { id: 'admin-sheet-venue', label: 'Sheet: venue', seriesId: 'admin-series-admin-sheet-venue', name: 'Example Saturday Social', organisers: ['Ada Demo Crew'], status: 'live', dates: nights(3), night: nights(3)[0].date },
  { id: 'admin-more', label: 'More and Admin only group', seriesId: 'admin-series-admin-more', name: 'Example Saturday Social', organisers: ['Ada Demo Crew'], status: 'live', dates: nights(3), posts: [{ id: '2', channel: 'Instagram', when: '28 Dec', note: 'Reel from last week' }, { id: '1', channel: 'WhatsApp', when: '21 Dec', note: '' }], differ: [{ id: 'n1', label: 'Sat 16 Jan', on: false }] },
  { id: 'admin-more-new', label: 'Admin only group, nothing logged', seriesId: 'admin-series-admin-more-new', name: 'Example Saturday Social', organisers: ['Ada Demo Crew'], status: 'live', dates: nights(3) },
  { id: 'admin-music', label: 'Music, any style', seriesId: 'admin-series-admin-music', name: 'Example Saturday Social', organisers: ['Ada Demo Crew'], status: 'live', dates: nights(3), every: true },
];

export const sceneOf = (caseId: string): Scene | undefined => SCENES.find((s) => s.id === caseId);
export const sceneBySeries = (seriesId: string | undefined): Scene => SCENES.find((s) => s.seriesId === seriesId) ?? SCENES[0];

/** The address the real router starts on: the event page, with ?night= when the case opens one night. */
export function entryOf(caseId: string): string {
  const s = sceneOf(caseId) ?? SCENES[0];
  return `/account/p3/events/${s.seriesId}${s.every ? '?tab=every' : s.night ? `?night=${encodeURIComponent(`occ-${s.night}`)}` : ''}`;
}

/** The wire shape admin_event_workspace_p5 returns (read by parseWorkspace / parseEventWorkspace). */
export function workspaceRaw(s: Scene): unknown {
  const occurrences = s.dates.map((d) => ({
    id: `occ-${d.date}`,
    occurrence_date: d.date,
    lifecycle_status: d.cancelled ? 'cancelled' : 'scheduled',
    version: 1,
    has_override: d.changed === true,
    override_keys: d.changed ? ['start_time'] : [],
    session_overrides_count: 0,
    added_sessions_count: 0,
    materialised_start_utc: null,
    added_by_hand: d.byHand === true,
    removable: true,
    tickets_sold: d.booked ?? 0,
    going: 0,
    guest_list: d.guest ?? 0,
    block_no: null,
  }));
  return {
    series: {
      series: {
        id: s.seriesId,
        name: s.name,
        format: s.festival ? 'festival' : s.course ? 'course' : s.oneOff ? 'one_off' : 'recurring',
        lifecycle_status: s.status,
        version: 1,
        default_start_date: s.dates[0]?.date ?? TODAY,
        default_local_start_time: '20:00',
        default_description: 'A made-up event for the drawing.',
        recurrence_rule: s.picked || s.oneOff || s.festival ? null : { mode: 'weekly', interval: 1, weekdays: [6], end: { kind: 'none' } },
        removed_dates: [],
        organiser_ids: s.organisers.map((_, i) => `org-${s.id}-${i}`),
        default_music_styles: ['Bachata'],
        gallery: [],
        video_urls: [],
      },
      program: null,
    },
    occurrences,
    extra_coming: s.dates.filter((d) => d.byHand).length,
    extra_cap: 10,
    meta: { has_more: false, total: occurrences.length, class_count: occurrences.length, last_class_date: s.dates[s.dates.length - 1]?.date ?? null },
  };
}

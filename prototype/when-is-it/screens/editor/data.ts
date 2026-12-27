// MOCKUP ONLY. Made-up nights for the organiser "When is it?" drawing. Values use stored formats:
// answers 'week' | 'month' | 'pick' (the sheet's three answers), dates YYYY-MM-DD in London time.
// Nothing here is a real person or a real event. Screen files only show these values.
import { TODAY, addDays, saturdaysFrom } from '../../shared/dates';

export type Answer = 'week' | 'month' | 'pick';
export type Viewer = 'organiser' | 'team' | 'admin';
export type SheetState =
  | 'closed' | 'when' | 'fresh' | 'reason' | 'suggest' | 'switch'
  | 'failed' | 'conflict' | 'signed-out' | 'offline' | 'limit' | 'readonly' | 'reason-failed';

export type Scene = {
  id: string;
  label: string;
  answer: Answer | null;     // the rule the sheet opens on; null = no answer yet
  coming: string[];          // nights still to come (picked dates or the rule's dates)
  last: string[];            // past nights, oldest first
  skipped: string[];         // nights skipped quietly for the rule
  booked: string[];          // coming nights with bookings or raffle entries
  cancelled: { date: string; reason: string }[];
  sheet: SheetState;
  viewer: Viewer;
  paused?: boolean;
  reasonDate?: string;       // the night the reason sheet is about
  switchTo?: Answer;         // an answer change being previewed before Save
  pastLink?: string;         // an old link to this past night: shown as happened, locked
  wd?: number;               // weekday for week/month, 0 Sun .. 6 Sat
  nths?: number[];           // month: 0 = 1st, 1 = 2nd, 2 = 3rd, 3 = 4th, 4 = Last
  showMonth?: [number, number]; // [year, 0-based month] the sheet calendar opens on
  suggest?: Answer;          // the rule the sheet suggests when it opens on a suggestion
  unusual?: string;          // a saved rule the sheet has no controls for, in words
};

// The nth weekday of a month (n: 1..4). Plain date maths, London calendar date.
export function nthWeekday(y: number, m: number, wd: number, n: number): string {
  const first = new Date(Date.UTC(y, m, 1));
  const off = (wd - first.getUTCDay() + 7) % 7;
  return new Date(Date.UTC(y, m, 1 + off + (n - 1) * 7)).toISOString().slice(0, 10);
}

// Third Saturday of Jan, Mar, Apr, May, Jun 2027 (Feb skipped on purpose).
const thirdSats = [0, 2, 3, 4, 5].map((m) => nthWeekday(2027, m, 6, 3));
const SAT_LAST = addDays(TODAY, -7); // Sat 26 Dec 2026
const WEEKS = saturdaysFrom(TODAY, 8); // Sat 2 Jan onwards, every week

const base = {
  answer: null as Answer | null,
  coming: [] as string[],
  last: [] as string[],
  skipped: [] as string[],
  booked: [] as string[],
  cancelled: [] as { date: string; reason: string }[],
  sheet: 'closed' as SheetState,
  viewer: 'organiser' as Viewer,
};

export const SCENES: Scene[] = [
  { ...base, id: 'weekly-many', label: 'Weekly, many dates', answer: 'week', wd: 6, coming: WEEKS, last: [SAT_LAST] },
  { ...base, id: 'monthly-skip-month', label: 'Monthly, third Saturday, Feb skipped', answer: 'month', wd: 6, nths: [2], coming: thirdSats, skipped: [nthWeekday(2027, 1, 6, 3)], last: [nthWeekday(2026, 11, 6, 3)], showMonth: [2027, 0] },
  { ...base, id: 'pick-one', label: 'Picked dates, one', answer: 'pick', coming: ['2027-01-16'], last: [SAT_LAST] },
  { ...base, id: 'pick-many', label: 'Picked dates, many', answer: 'pick', coming: ['2027-01-16', '2027-02-13', '2027-03-20'], last: [SAT_LAST], showMonth: [2027, 0] },
  { ...base, id: 'no-dates', label: 'No dates left', answer: null, coming: [], last: ['2026-12-19'], sheet: 'fresh' },
  { ...base, id: 'suggest-old-picked', label: 'Old picked dates, suggestion', answer: 'pick', coming: [], last: [8, 9, 10, 11].map((m) => nthWeekday(2026, m, 6, 3)), sheet: 'suggest', suggest: 'month', wd: 6, nths: [2] },
  { ...base, id: 'switch-preview', label: 'Switching answer, dates coming off', answer: 'week', wd: 6, coming: WEEKS, last: [SAT_LAST], sheet: 'switch', switchTo: 'month', nths: [2], booked: [WEEKS[1], WEEKS[3]] },
  { ...base, id: 'switch-save', label: 'Switching answer, saved with one reason', answer: 'week', wd: 6, coming: WEEKS, last: [SAT_LAST], sheet: 'switch', switchTo: 'month', nths: [2], booked: [WEEKS[1], WEEKS[3]] },
  { ...base, id: 'skip-week-quiet', label: 'Weekly, one week skipped (quiet)', answer: 'week', wd: 6, coming: WEEKS, skipped: [WEEKS[2]], last: [SAT_LAST], sheet: 'when' },
  { ...base, id: 'skip-month-quiet', label: 'Monthly, skip a month (quiet)', answer: 'month', wd: 6, nths: [2], coming: thirdSats, skipped: [nthWeekday(2027, 1, 6, 3)], last: [], sheet: 'when', showMonth: [2027, 1] },
  { ...base, id: 'cancel-night-reason', label: 'Cancel a night, reason asked', answer: 'week', wd: 6, coming: WEEKS, last: [SAT_LAST], sheet: 'reason', reasonDate: WEEKS[1], booked: [WEEKS[1]] },
  { ...base, id: 'remove-picked-reason', label: 'Remove a picked date, reason asked', answer: 'pick', coming: ['2027-01-16', '2027-02-13'], last: [SAT_LAST], sheet: 'reason', reasonDate: '2027-02-13', showMonth: [2027, 1] },
  { ...base, id: 'cancelled-night-restore', label: 'Cancelled night shown, restore', answer: 'week', wd: 6, coming: WEEKS, last: [SAT_LAST], cancelled: [{ date: WEEKS[0], reason: 'Venue closed' }] },
  { ...base, id: 'past-locked', label: 'Past night by old link, locked', answer: 'week', wd: 6, coming: WEEKS, last: [SAT_LAST], sheet: 'when', pastLink: SAT_LAST },
  { ...base, id: 'save-failed', label: 'Save failed, Try again', answer: 'month', wd: 6, nths: [2], coming: thirdSats, sheet: 'failed', showMonth: [2027, 0] },
  { ...base, id: 'version-conflict', label: 'Version conflict, choices stay', answer: 'week', wd: 6, coming: WEEKS, sheet: 'conflict' },
  { ...base, id: 'signed-out-roundtrip', label: 'Signed out, choices kept', answer: 'pick', coming: ['2027-01-16'], sheet: 'signed-out', showMonth: [2027, 0] },
  { ...base, id: 'no-signal', label: 'No signal, not saved', answer: 'week', wd: 6, coming: WEEKS, sheet: 'offline' },
  { ...base, id: 'team-read-only', label: 'Team member, read only', answer: 'week', wd: 6, coming: WEEKS, last: [SAT_LAST], viewer: 'team' },
  { ...base, id: 'paused-readonly', label: 'Paused event, sheet read only', answer: 'week', wd: 6, coming: WEEKS, last: [SAT_LAST], paused: true, sheet: 'readonly' },
  { ...base, id: 'limit-30', label: 'Limit hit, 30 coming', answer: 'pick', coming: Array.from({ length: 30 }, (_, i) => addDays(TODAY, i * 7)), sheet: 'limit', showMonth: [2027, 0] },
  { ...base, id: 'when-cancelled-night', label: 'Weekly, one night cancelled (red, tap to put back)', answer: 'week', wd: 6, coming: WEEKS, last: [SAT_LAST], cancelled: [{ date: WEEKS[1], reason: 'Venue closed' }], sheet: 'when' },
  { ...base, id: 'cancel-night-failed', label: 'Cancel a night, not saved, reason kept', answer: 'week', wd: 6, coming: WEEKS, last: [SAT_LAST], sheet: 'reason-failed', reasonDate: WEEKS[1], booked: [WEEKS[1]] },
  { ...base, id: 'booked-dot', label: 'Weekly, a booked night has a dot', answer: 'week', wd: 6, coming: WEEKS, last: [SAT_LAST], sheet: 'when', booked: [WEEKS[1]] },
  { ...base, id: 'close-unsaved', label: 'Close with choices not saved', answer: 'week', wd: 6, coming: WEEKS, last: [SAT_LAST], sheet: 'when' },
  { ...base, id: 'unusual-rule', label: 'A saved rule with no buttons (every other week)', answer: null, unusual: 'Every other Saturday', wd: 6, coming: WEEKS.filter((_, i) => i % 2 === 0), last: [SAT_LAST], sheet: 'when' },
  { ...base, id: 'admin-past', label: 'Admin view, past dates allowed', answer: 'pick', coming: ['2027-01-16'], last: ['2026-12-19', SAT_LAST], viewer: 'admin', sheet: 'when', showMonth: [2026, 11] },
];

// The app's cancellation_reasons list, as its own test fixture has it. Made-up stand-in for the drawing.
export const REASONS = [
  { key: 'venue_closed', label: 'Venue closed' }, { key: 'venue_not_available', label: 'Venue not available' },
  { key: 'teacher_unavailable', label: 'Teacher unavailable' }, { key: 'bank_holiday', label: 'Bank holiday' },
  { key: 'low_signups', label: 'Low signups' }, { key: 'no_reason', label: 'No reason' }, { key: 'other', label: 'Other' },
];

export const sceneOf = (id: string) => SCENES.find((s) => s.id === id);

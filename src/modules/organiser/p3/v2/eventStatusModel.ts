import { MONTH_NAMES, WEEKDAY_NAMES } from '../../shared/dateWords';
import { addDaysToKey, weekdayOfKey } from '@/lib/londonDate';
import { mapPauseError, type BlockedNight } from '../data/pauseError';
import { ownerWeeklyRule } from '../../shared/eventState';
import { isVersionConflict } from '../../shared/selfServeErrors';

/**
 * Part 2a of the new event page: the words, the next-two-dates list and which parts each status sheet shows.
 * Pure. No command is built here; part 2b wires the sheets in.
 */

export type TonightAnswer = 'ran' | 'not_running';

/** What Cancel all shows while the sold count is still being read. */
export type SoldState = { kind: 'loading' } | { kind: 'failed' } | { kind: 'known'; count: number };

export const EVS = {
  close: 'Close',
  endTitle: (name: string) => `End ${name}?`,
  endOneOffTitle: (name: string) => `Pause or end ${name}?`,
  endBody: 'Dancers will see it as finished.',
  lastNight: 'Last night',
  noMore: 'No more',
  tonightAsk: 'Did tonight happen?',
  tonightRan: 'Yes, it ran',
  tonightOff: 'No',
  endGo: 'Yes, end it',
  pauseInstead: 'Only a break? Pause it',
  cancelAllInstead: (weekday: string) => `Cancel every coming ${weekday} instead`,
  removeInstead: 'Added by mistake? Remove it',
  pauseTitle: (name: string) => `Pause ${name}?`,
  pauseBody: 'Dancers stop seeing your coming dates and cannot buy tickets. Tickets already sold are not refunded. You can start it again any time.',
  pauseGo: 'Pause it',
  pauseKeep: 'Keep it on',
  cancelAllTitle: (weekday: string) => `Cancel every coming ${weekday}?`,
  cancelAllBody: 'Dancers will see each coming date is cancelled.',
  sold: (n: number) => (n === 1 ? '1 ticket sold.' : `${n} tickets sold.`),
  seeBuyers: 'See buyers',
  cancelAllGo: 'Yes, cancel them all',
  back: 'Back',
  soldLoading: 'Checking how many tickets are sold\u2026',
  soldFailed: 'We could not check how many tickets are sold.',
  tryAgain: 'Try again',
  removeTitle: (name: string) => `Remove ${name}?`,
  removeBody: 'It leaves your events and the calendar. Only the Bachata Calendar team can bring it back.',
  removeGo: 'Yes, remove it',
  removeKeep: 'Keep it',
  blockedSold: (n: number) => `${n} ${n === 1 ? 'ticket' : 'tickets'} sold, so it cannot be removed.`,
  blockedSoldUnknown: 'Tickets are sold, so it cannot be removed.',
  blockedRefund: 'Refund the buyers first.',
  blockedFree: 'Cancel those dates first.',
} as const;


/** "Friday" from a YYYY-MM-DD key. */
export function weekdayName(key: string): string {
  return WEEKDAY_NAMES[weekdayOfKey(key)];
}

/** "Fri 11 Dec" from a YYYY-MM-DD key. */
export function shortDay(key: string): string {
  const [, m, d] = key.split('-').map(Number);
  return `${WEEKDAY_NAMES[weekdayOfKey(key)].slice(0, 3)} ${d} ${MONTH_NAMES[m - 1].slice(0, 3)}`;
}

/** Day number of a YYYY-MM-DD key (naive civil-date maths: no Date, no Intl, no time zone). */
function civilDayNumber(key: string): number {
  const [y0, m, d] = key.split('-').map(Number);
  const y = m <= 2 ? y0 - 1 : y0;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  return era * 146097 + yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
}

/**
 * pause-until W5 year rule, the ONE place it lives: "Wed 20 Jan 2027" when the key's year differs from the London
 * year of `today` OR the key is more than 183 days after `today`; else "Wed 20 Jan". Both are London YYYY-MM-DD keys.
 */
export function longDay(key: string, today: string): string {
  const withYear = key.slice(0, 4) !== today.slice(0, 4) || civilDayNumber(key) - civilDayNumber(today) > 183;
  return withYear ? `${shortDay(key)} ${key.slice(0, 4)}` : shortDay(key);
}

/**
 * The one weekday (0-6, Sunday first) a weekly series ends on: the rule's weekday, else the shown day's weekday, else Sunday.
 * The end sheet and the end command both read this, so the sheet never offers a date the command refuses.
 */
export function seriesRuleDay(series: { format: string | null; recurrence_rule: unknown }, day: string): number {
  const w = ownerWeeklyRule(series)?.weekdays[0];
  return typeof w === 'number' ? w : Math.max(0, WEEKDAY_NAMES.indexOf(day));
}

export interface StatusDate { date: string; cancelled: boolean }

/**
 * The soonest two coming dates (today included) that are not cancelled, soonest first. Fewer dates, fewer entries.
 * `ruleDay` (0-6, Sunday first): offer only dates on the series rule weekday, as the end command refuses any other.
 */
export function comingTwoDates(dates: readonly StatusDate[], today: string, ruleDay?: number): Array<{ key: string; label: string }> {
  const keys = Array.from(new Set(dates
    .filter((d) => !d.cancelled && d.date >= today && (ruleDay === undefined || weekdayOfKey(d.date) === ruleDay))
    .map((d) => d.date))).sort();
  return keys.slice(0, 2).map((key) => ({ key, label: shortDay(key) }));
}

export interface EndShape {
  weekly: boolean;
  tonight: boolean;
  paused: boolean;
  /** The picked last night: null = No more. */
  last: string | null;
  answer: TonightAnswer | null;
}

export interface EndParts {
  title: (name: string) => string;
  showLast: boolean;
  showAsk: boolean;
  showPause: boolean;
  showCancelAll: boolean;
  /** Confirm must wait for the tonight question. */
  needsAnswer: boolean;
  /** margin-top of the main button in px. */
  mainTop: number;
}

export function endParts(s: EndShape): EndParts {
  const showAsk = s.tonight && s.last === null;
  return {
    title: s.weekly ? EVS.endTitle : EVS.endOneOffTitle,
    showLast: s.weekly,
    showAsk,
    showPause: !s.paused,
    showCancelAll: s.weekly,
    needsAnswer: showAsk && s.answer === null,
    mainTop: showAsk ? 14 : 0,
  };
}

export type RemoveRefusal =
  | { kind: 'tickets'; date: string }
  | { kind: 'other' };

/** What the server said when it refused series.remove: tickets sold (the See buyers case) or anything else. */
export function refusalKind(message: string | null | undefined): RemoveRefusal {
  const m = (message ?? '').match(/series_has_sales\s+tickets\s+(\d{4}-\d{2}-\d{2})/);
  return m ? { kind: 'tickets', date: m[1] } : { kind: 'other' };
}

/** The sold-line for Remove blocked; count 0 or unknown reads as the unknown line. */
export const blockedSoldLine = (count: number | null | undefined): string =>
  count && count > 0 ? EVS.blockedSold(count) : EVS.blockedSoldUnknown;

export const blockedNextStep = (allFree: boolean): string => (allFree ? EVS.blockedFree : EVS.blockedRefund);

/** Cancel all: confirm waits for a known sold count. */
export const soldReady = (s: SoldState): boolean => s.kind === 'known';
export const soldCount = (s: SoldState): number => (s.kind === 'known' ? s.count : 0);

/** The one fact the Every pill, the night pill and the status area share: there are coming nights and every one is cancelled. */
export const allNightsCancelled = (nights: readonly { lifecycle_status?: string | null }[]): boolean =>
  nights.length > 0 && nights.every((x) => x.lifecycle_status === 'cancelled');

/** A bulk night save that stopped part-way, in plain words ("Cancelled 3 of 5 nights. 2 were not cancelled: <why>"). Null when it did not stop part-way. */
export function partialNightsWords(r: { landed?: number; total?: number; error: string | null }, done: 'cancelled' | 'brought back'): string | null {
  const { landed, total } = r;
  if (landed == null || total == null || landed <= 0 || landed >= total) return null;
  const left = total - landed;
  const head = `${done === 'cancelled' ? 'Cancelled' : 'Brought back'} ${landed} of ${total} nights. ${left} ${left === 1 ? 'was' : 'were'} not ${done}`;
  return `${head}${r.error ? `: ${r.error.replace(/\.$/, '')}.` : '.'} Tap again to do the rest.`;
}

// ---- Pause until a date (flag pauseUntil) -------------------------------------------------

export const PAUSE_UNTIL = {
  title: (name: string) => `Pause ${name}`,
  ask: 'When is it back?',
  notSure: 'Not sure yet',
  pickDate: 'Pick a date',
  pickPrompt: 'Pick when it is back',
  back: 'Back',
  backNote: 'Back goes to the event. Nothing is saved until you tap Pause.',
  go: (day: string) => `Pause until ${day}`,
  pausing: 'Pausing\u2026',
  loading: 'Loading',
  blockedTitle: "Can't pause yet",
  blockedHead: (n: number, day: string | null) => `${n} ${n === 1 ? 'date' : 'dates'}${day ? ` before ${day}` : ''} ${n === 1 ? 'has' : 'have'} people booked`,
  blockedHelp: 'Cancel those dates first so everyone is told. Then pause. Or pick an earlier return day.',
  goToDates: 'Go to those dates',
  /** W8b fix: help when every blocked row is day tickets only (no night to cancel) / a mix of nights and day tickets. */
  blockedHelpDayOnly: 'Refund those day tickets first. Then pause. Or pick an earlier return day.',
  blockedHelpMixed: 'Cancel those nights and refund the day tickets first. Then pause. Or pick an earlier return day.',
  changeBlockedHelpDayOnly: 'Refund those day tickets first. Then change the date. Or pick an earlier return day.',
  changeBlockedHelpMixed: 'Cancel those nights and refund the day tickets first. Then change the date. Or pick an earlier return day.',
  /** W8b: a blocked row with no night row (occurrence_id null): day tickets were sold for that date. Taps to the tickets screen. */
  dayTicketsOnly: 'Day tickets sold for this date',
  pickAnother: 'Pick another day',
  errTitle: 'We could not pause it',
  tryAgain: 'Try again',
  backOn: (long: string) => `Back on ${long}`,
  noSignal: 'No signal. Your date is kept.',
  conflict: 'Someone changed this event a moment ago. Your date is kept.',
  denied: 'You cannot change this event',
  badDate: 'Pick a day after today',
  notLater: 'Pick a day after the current one',
  retry: 'Try again, we could not check bookings',
  tooFar: 'Pick a day within a year',
  noDateLine: 'Paused with no date. We remind you after 30 days.',
  hiddenLine: 'Hidden from the calendar until then. It goes live by itself that morning.',
  goNoDateBtn: 'Pause',
  changeTitle: 'Change the date',
  changeGo: (day: string) => `Back on ${day}`,
  changeNoDate: 'Not sure yet',
  changeNote: 'Back goes to the event. Nothing is saved until you tap the button above.',
  changeSaving: 'Saving\u2026',
  changeErrTitle: 'We could not save the date',
  changeBlockedTitle: "Can't change the date yet",
  changeBlockedHelp: 'Cancel those dates first so everyone is told. Then change the date. Or pick an earlier return day.',
  other: 'Try again in a moment. Your date is kept.',
  noNights: 'No coming dates to pick.',
} as const;

/** W5 paused-card header line from the series' own weekly rule: "Every Wednesday · Paused", or "Paused" with none. */
export const pausedEveryLine = (series: { format: string | null; recurrence_rule: unknown }): string => {
  const w = ownerWeeklyRule(series)?.weekdays[0];
  return PAUSED_CARD.every(w === undefined ? null : WEEKDAY_NAMES[w] ?? null);
};

/** "Wed 20 Jan" -> "20 Jan" (the spec words the button and the blocked line without the weekday). */
export const dayMonth = (key: string): string => shortDay(key).slice(4);

/** W10: the words carried to the events list after a pause: "Paused until 23 Dec" (the sheet button's day format), or "Paused" for Not sure yet. */
export const pausedToast = (backOn: string | null): string => (backOn ? `Paused until ${dayMonth(backOn)}` : 'Paused');

/** Dates the picker may offer: tomorrow..today+365 (Europe/London keys). */
export const inPauseWindow = (d: string, today: string): boolean => d >= addDaysToKey(today, 1) && d <= addDaysToKey(today, 365);

/** The next real night (not cancelled) on or after `from`, or null. */
function nightOnOrAfter(nights: readonly string[], from: string): string | null {
  return [...nights].sort().find((n) => n >= from) ?? null;
}

/**
 * The event's real coming nights for the Pause picker: not cancelled, not removed (tombstoned in
 * series.removed_dates), tomorrow onward (Europe/London keys), sorted, unique. null while dates are unknown.
 */
export function pauseNights(dates: readonly { occurrence_date: string; lifecycle_status: string }[] | null | undefined, removed: readonly string[], today: string): string[] | null {
  if (!dates) return null;
  const tomorrow = addDaysToKey(today, 1);
  const gone = new Set(removed);
  return [...new Set(dates.filter((d) => d.lifecycle_status !== 'cancelled' && !gone.has(d.occurrence_date) && d.occurrence_date >= tomorrow).map((d) => d.occurrence_date))].sort();
}

/**
 * Quick picks: 1 week, 2 weeks, 1 month, each landing on the next real night on/after the count (never today or earlier).
 * `from` (W10, Push back): count from the current back-on date instead of today, never landing on or before it. The upper
 * limit stays today+365 (the server's window), so a far back-on date yields fewer picks.
 */
export function pausePicks(nights: readonly string[], today: string, from?: string | null): { label: string; date: string }[] {
  const base = from && from > today ? from : today;
  const floor = addDaysToKey(base, 1);
  const last = addDaysToKey(today, 365);
  const out: { label: string; date: string }[] = [];
  for (const [label, days] of [['1 week', 7], ['2 weeks', 14], ['1 month', 30]] as const) {
    const count = addDaysToKey(base, days);
    const d = nightOnOrAfter(nights, count < floor ? floor : count);
    if (d && d <= last && !out.some((o) => o.date === d)) out.push({ label, date: d });
  }
  return out;
}

export type PauseFailure =
  | { kind: 'blocked'; nights: BlockedNight[] }
  | { kind: 'error'; line: string; retry: boolean }
  | { kind: 'offline' };

/** Words one failed pause. Raw server text never reaches the screen. */
export function pauseFailure(raw: { text: string; network: boolean } | null | undefined): PauseFailure {
  if (!raw || raw.network) return { kind: 'offline' };
  const e = mapPauseError(raw.text);
  if (e.kind === 'blocked') return { kind: 'blocked', nights: [...(e.nights ?? [])].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)) };
  if (e.kind === 'retry') return { kind: 'error', line: PAUSE_UNTIL.retry, retry: true };
  if (/\bback_on_too_far\b/.test(raw.text)) return { kind: 'error', line: PAUSE_UNTIL.tooFar, retry: false };
  if (/\bback_on_not_after_old\b/.test(raw.text)) return { kind: 'error', line: PAUSE_UNTIL.notLater, retry: false };
  if (e.kind === 'date') return { kind: 'error', line: PAUSE_UNTIL.badDate, retry: false };
  if (isVersionConflict({ message: raw.text })) return { kind: 'error', line: PAUSE_UNTIL.conflict, retry: true };
  if (/^permission_denied/.test(raw.text)) return { kind: 'error', line: PAUSE_UNTIL.denied, retry: false };
  return { kind: 'error', line: PAUSE_UNTIL.other, retry: true };
}

/** pause-until W3: words of the paused card (spec paused.json). */
export const PAUSED_CARD = {
  head: (long: string) => `Paused, back ${long}`,
  /** W5 in-card header under the series name: "Every Wednesday · Paused", or "Paused" with no weekly rule. */
  every: (weekday: string | null) => (weekday ? `Every ${weekday} \u00b7 Paused` : 'Paused'),
  auto: 'Goes live by itself at 6am that day.',
  /** Screen G: "Paused since 10 Nov, no date." then the tappable "Add a back-on date". */
  noDate: (since: string | null) => (since ? `Paused since ${since}, no date.` : 'Paused, no date.'),
  addDate: 'Add a back-on date',
  resume: 'Resume now',
  resuming: 'Resuming\u2026',
  change: 'Change the date',
  changed: (long: string) => `Back on ${long}`,
  cleared: 'Back date cleared',
  gone: 'This event is no longer paused.',
} as const;

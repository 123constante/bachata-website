import { MONTH_NAMES, WEEKDAY_NAMES } from '../../shared/dateWords';
import { weekdayOfKey } from '@/lib/londonDate';
import { ownerWeeklyRule } from '../../shared/eventState';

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

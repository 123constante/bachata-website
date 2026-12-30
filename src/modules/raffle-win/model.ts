// Raffle v3 winner page: the pure state table (reason -> screen). No React, no network.
// RPC shapes read from admin migrations 20261121133453 (claim) and 20261121133455 (lock v2).

import { orderMissing, type ProfileField } from './profileFields';

export type WinScreen =
  | 'loading' | 'error' | 'won' | 'claim' | 'pick' | 'honest' | 'share' | 'qr' | 'none' | 'cancel' | 'other' | 'ended';

/** Switch: 60-day win expiry on the winner page (default OFF). Off = today's page. */
export const winExpiryOn = (): boolean => import.meta.env.VITE_ENABLE_RAFFLE_WIN_EXPIRY === 'true';

export type OpenNight = {
  occurrenceId: string; title: string; startLocal: string;
  venueName: string | null; posterUrl: string | null; publicEventId: string | null;
  /** Optional pick-list keys; a missing key means today's behaviour. */
  featured?: boolean; organiserName?: string | null; needsTick?: boolean; tickOrganiser?: boolean;
  /** The event's usual name, only when this date has its own title. */
  seriesTitle?: string | null;
} & CourseFact;

/** A course date: the prize is one class of it. classNo null = the number is not known (that class is cancelled). */
export type CourseFact = { isCourse?: boolean; classNo?: number | null; classCount?: number | null };

export type ClaimResult =
  | { kind: 'ok'; winId: string; state: string; qrToken: string | null; night: OpenNight | null; nights: OpenNight[]; firstName: string | null; daysLeft: number | null }
  | { kind: 'refused'; reason: string }
  | { kind: 'error' };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);

const classNumber = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : null);

/** is_course / class_no / class_count of a winner's date. Missing or odd values mean "not a course". */
export const courseFactOf = (raw: Record<string, unknown>): CourseFact =>
  (raw.is_course === true ? { isCourse: true, classNo: classNumber(raw.class_no), classCount: classNumber(raw.class_count) } : {});

/** "Class 1 of 8", or null when the number is not known (or it is no course). */
export const classOf = (n: CourseFact): string | null =>
  (n.isCourse && n.classNo ? `Class ${n.classNo}${n.classCount ? ` of ${n.classCount}` : ''}` : null);

/** What the winner has: a free class on a course, a free night everywhere else. */
export const prizeWord = (n: CourseFact): 'free class' | 'free night' => (n.isCourse ? 'free class' : 'free night');
export const NO_BOOKING = 'You do not need to book. Show this at the door.';

export function parseNight(raw: unknown): OpenNight | null {
  if (!isObj(raw)) return null;
  const occurrenceId = str(raw.occurrence_id);
  const startLocal = str(raw.start_local);
  if (!occurrenceId || !startLocal) return null;
  return { occurrenceId, title: str(raw.title) ?? 'Bachata night', startLocal,
    venueName: str(raw.venue_name), posterUrl: str(raw.poster_url), publicEventId: str(raw.public_event_id),
    featured: raw.featured === true ? true : undefined, organiserName: str(raw.organiser_name) ?? undefined,
    needsTick: raw.needs_tick === false ? false : undefined, tickOrganiser: raw.tick_organiser === true ? true : undefined,
    seriesTitle: str(raw.series_title) ?? undefined, ...courseFactOf(raw),
  };
}

export function parseClaim(data: unknown): ClaimResult {
  if (!isObj(data)) return { kind: 'error' };
  if (data.ok !== true) return { kind: 'refused', reason: str(data.reason) ?? 'unknown' };
  const win = isObj(data.win) ? data.win : null;
  const winId = win ? str(win.id) : null;
  if (!win || !winId) return { kind: 'error' };
  const nights = Array.isArray(data.open_nights)
    ? data.open_nights.map(parseNight).filter((n): n is OpenNight => n !== null)
    : [];
  const dl = win.days_left;
  const daysLeft = typeof dl === 'number' && Number.isInteger(dl) && dl >= 0 ? dl : null; // absent until admin A3
  return { kind: 'ok', winId, state: str(win.state) ?? '', qrToken: str(win.qr_token), night: parseNight(win.night), nights, firstName: str(data.first_name), daysLeft };
}

/** Days-left pill text + tone (mockup raffle-reminders 2026-12-11). `long`: the won screen wording. */
export function daysLeftLabel(n: number, long = false): { text: string; warn: boolean } {
  if (n <= 0) return { text: 'Last day: pick a night today', warn: true };
  const warn = n <= 7;
  const base = n === 1 ? '1 day left' : `${n} days left`;
  return { text: long && !warn ? `${base} to pick a night` : base, warn };
}

/** claim result -> first screen. `fromAuth`: the person just came back from sign-in. */
export function screenForClaim(r: ClaimResult, opts: { fromAuth: boolean }): WinScreen {
  if (r.kind === 'error') return 'error';
  if (r.kind === 'refused') {
    if (r.reason === 'link_expired' && winExpiryOn()) return 'ended';
    return r.reason === 'bound_to_other_account' ? 'other' : 'cancel'; // link_not_found, link_expired (switch off), unknown
  }
  if (r.state === 'locked' && r.qrToken) return 'qr';
  if (r.nights.length === 0) return 'none';
  return opts.fromAuth ? 'pick' : 'won';
}

export type LockOutcome =
  | { kind: 'qr'; qrToken: string; night: OpenNight | null; firstName: string | null }
  | { kind: 'back-to-pick'; line: string; reason: string; dropNight: boolean }
  | { kind: 'screen'; screen: WinScreen }
  | { kind: 'profile'; missing: ProfileField[] }
  | { kind: 'error' };

export const LOCK_LINES: Record<string, string> = {
  spot_taken: 'Someone else just took that night. Pick another.',
  night_not_open: 'That night is no longer open. Pick another.',
  role_not_fit: 'That night is for the other dance role. Pick another.',
  honesty_required: 'Please tick the box to confirm.',
};

export function parseLock(data: unknown): LockOutcome {
  if (!isObj(data)) return { kind: 'error' };
  if (data.ok === true) {
    const win = isObj(data.win) ? data.win : null;
    const qrToken = (win && str(win.qr_token)) || str(data.qr_token);
    return qrToken ? { kind: 'qr', qrToken, night: win ? parseNight(win.night) : null, firstName: str(data.first_name) } : { kind: 'error' };
  }
  const reason = str(data.reason) ?? 'unknown';
  if (reason === 'profile_incomplete') {
    const names = Array.isArray(data.missing) ? data.missing : [];
    return { kind: 'profile', missing: orderMissing(names) }; // unknown names ignored
  }
  if (reason === 'link_expired') return { kind: 'screen', screen: winExpiryOn() ? 'ended' : 'cancel' };
  if (reason === 'not_found') return { kind: 'screen', screen: 'cancel' };
  if (reason === 'not_claimable') return { kind: 'screen', screen: 'cancel' };
  if (reason === 'honesty_required') return { kind: 'back-to-pick', line: LOCK_LINES[reason], reason, dropNight: false };
  // Silent: the event just leaves the list. No sentence names it (owner 2026-11-27).
  if (reason === 'already_been_to_event') return { kind: 'back-to-pick', line: '', reason, dropNight: true };
  if (reason in LOCK_LINES) return { kind: 'back-to-pick', line: LOCK_LINES[reason], reason, dropNight: true };
  return { kind: 'error' };
}

/** Been-before answer (RPC raffle_win_been_before_v1, admin PR 3a) -> what the page does next. */
export type BeenOrganiser = { organiserId: string; name: string };
export type BeenOutcome =
  | { kind: 'marked' }
  | { kind: 'which'; organisers: BeenOrganiser[] }
  | { kind: 'drop' }
  | { kind: 'screen'; screen: WinScreen }
  | { kind: 'error' };

export const BEEN_THANKS = 'Thanks, pick another night.';

export function parseBeenBefore(data: unknown): BeenOutcome {
  if (!isObj(data)) return { kind: 'error' };
  if (data.ok === true) return { kind: 'marked' };
  const reason = str(data.reason);
  if (reason === 'not_found' || reason === 'not_claimable') return { kind: 'screen', screen: 'cancel' };
  if (reason === 'night_not_open' || reason === 'bad_organisers' || reason === 'no_organisers') return { kind: 'drop' };
  if (reason === 'organisers_required') {
    const organisers = (Array.isArray(data.organisers) ? data.organisers : [])
      .map((o): BeenOrganiser | null => {
        if (!isObj(o)) return null;
        const organiserId = str(o.organiser_id);
        return organiserId ? { organiserId, name: str(o.name) ?? 'Organiser' } : null;
      })
      .filter((o): o is BeenOrganiser => o !== null);
    return organisers.length > 0 ? { kind: 'which', organisers } : { kind: 'error' };
  }
  return { kind: 'error' }; // no_phone, unknown: stay on the sheet, retry line
}

/** Lock confirmed in this visit -> next screen. Share step only with the flag on. */
export const screenAfterLock = (sharePoster: boolean): WinScreen => (sharePoster ? 'share' : 'qr');

/** The in-page tap table: current screen + tap -> next screen. */
export const NEXT: Record<string, Partial<Record<string, WinScreen>>> = {
  won: { chooseNight: 'pick' },
  pick: { lock: 'honest' },
  honest: { back: 'pick' },
  share: { skip: 'qr' },
  none: { refetch: 'loading' },
};

/** 'YYYY-MM-DDTHH:MM:SS' is London local as stored: format the parts, never convert zones. */
export function formatLocalNight(startLocal: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(startLocal);
  if (!m) return '';
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
  const day = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d);
  return `${day}, ${m[4]}:${m[5]}`;
}

export const winReturnTo = (token: string): string => `/raffle/win/${token}`;
export const winAuthHref = (token: string): string => `/auth?returnTo=${encodeURIComponent(winReturnTo(token))}`;
export const doorUrl = (origin: string, qrToken: string): string => `${origin}/raffle/door/${qrToken}`;

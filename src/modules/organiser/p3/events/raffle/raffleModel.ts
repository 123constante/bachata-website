// Organiser Raffle inside a night (Option B). ONE copy of every raffle fact the screens show: the parse of
// organiser_raffle_nights_v1 / organiser_raffle_night_set_v1 (admin PR #1576, NOT applied to prod yet; shapes in
// docs/briefs/profile-dash-organiser-raffle-rpc-reference.md), the 4-step track, the status story, the gate that says
// why the button is off, and the confirmation copy. The Website only toggles the per-night switch: the draw is admin's.

import { flags } from '@/lib/featureFlags';
import { formatKeyDayLabel, londonTodayKey, londonWallClockNowIso } from '@/lib/londonDate';

const CHIPS = ['draft', 'cancelled', 'past', 'drawn', 'locked', 'open', 'closed'] as const;
type Chip = (typeof CHIPS)[number];

interface RaffleWinner { firstName: string | null; drawnAt: string | null; entriesAtDraw: number | null }

/** One winner of a past night for "Did <name> come?". Only winners the server gives a win_id are listed. */
export interface PastWinner { winId: string; name: string | null; came: boolean | null; scanned: boolean }

export interface RaffleNight {
  occurrenceId: string;
  date: string;
  startLocal: string | null;
  /** 'HH:MM' (24h, event timezone) when entries close: the night's end. null when the server did not say. */
  cutoffTime: string | null;
  chip: Chip;
  raffleOn: boolean;
  /** night_override: the date's own switch, set by hand. absent = it follows the main switch. */
  override?: boolean;
  /** cutoff_at (UTC): when entries close, the event's end unless a close time was set. absent when not said. */
  cutoffAt?: string;
  entries: number;
  locked: boolean;
  winner: RaffleWinner | null;
  /** Winners that can be asked about; absent until the database sends win_id. */
  winners?: PastWinner[];
  canSet: boolean;
  refuseReason: string | null;
  /** winner_role on the night: 'absent' = the key is not in the row (the database change has not landed): show no role buttons. null = Anyone. */
  winnerRole: WinnerRole | 'absent';
  /** winners_count on the night, 1 to 10; null when the row does not say. */
  winnersCount: number | null;
}

type WinnerRole = 'leader' | 'follower' | null;

export type RaffleAudience = 'new_only' | 'anyone';

export interface RaffleRead {
  seriesId: string;
  canEdit: boolean;
  /** The caller's role as the RPC reports it (owner, admin, manager, contributor), or null when absent. */
  role: string | null;
  /** 'ask an owner' for a contributor, else null. */
  viewOnlyReason: string | null;
  /** Series-level switch (series_raffle_enabled). */
  seriesEnabled: boolean;
  /** The admin has locked the series switch: organisers cannot change it. */
  adminLocked: boolean;
  /** Who can win: series_raffle_audience; anything else or missing is 'new_only'. */
  audience: RaffleAudience;
  /** Bachata Calendar has set the audience: organisers see it but cannot change it. */
  audienceAdminSet: boolean;
  nights: RaffleNight[];
}

export type ReadResult = { kind: 'ok'; read: RaffleRead } | { kind: 'refused' };

const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function parseNight(v: unknown): RaffleNight | null {
  const o = obj(v);
  const chip = str(o?.chip);
  const id = str(o?.occurrence_id);
  const date = str(o?.date);
  if (!o || !id || !date || !chip || !(CHIPS as readonly string[]).includes(chip)) return null;
  const w = obj(o.winner);
  const winners = (Array.isArray(o.winners) ? o.winners : [o.winner]).flatMap((v): PastWinner[] => {
    const x = obj(v);
    const winId = str(x?.win_id);
    return x && winId ? [{ winId, name: str(x.first_name), came: x.came === 'yes' ? true : x.came === 'no' ? false : null, scanned: x.scanned === true }] : [];
  });
  return {
    occurrenceId: id,
    date: date.slice(0, 10),
    startLocal: str(o.start_local),
    cutoffTime: (() => { const t = str(o.cutoff_time); return t && /^\d{2}:\d{2}$/.test(t) ? t : null; })(),
    chip: chip as Chip,
    raffleOn: o.raffle_on === true,
    ...(typeof o.night_override === 'boolean' ? { override: o.night_override } : {}),
    ...(str(o.cutoff_at) ? { cutoffAt: str(o.cutoff_at) as string } : {}),
    entries: Math.max(0, num(o.entries_count) ?? 0),
    locked: o.locked === true,
    winner: w ? { firstName: str(w.first_name), drawnAt: str(w.drawn_at) ?? str(w.locked_at), entriesAtDraw: num(w.entries_at_draw) } : null,
    ...(winners.length ? { winners } : {}),
    canSet: o.can_set === true,
    refuseReason: str(o.refuse_reason),
    winnerRole: !('winner_role' in o) ? 'absent' : (() => { const k = typeof o.winner_role === 'string' ? o.winner_role.toLowerCase() : ''; return k === 'leader' || k === 'follower' ? k : null; })(),
    winnersCount: (() => { const c = num(o.winners_count); return c !== null && c >= 1 ? Math.min(10, Math.floor(c)) : null; })(),
  };
}

/** organiser_raffle_nights_v1. ok:false (any reason) is a refusal, shown as "no access"; anything unreadable throws. */
export function parseRead(data: unknown): ReadResult {
  const o = obj(data);
  if (!o) throw new Error('raffle read: unreadable');
  if (o.ok !== true) return { kind: 'refused' };
  if (!Array.isArray(o.nights)) throw new Error('raffle read: no nights');
  return {
    kind: 'ok',
    read: {
      seriesId: str(o.series_id) ?? '',
      canEdit: o.can_edit === true,
      role: str(o.role),
      viewOnlyReason: str(o.view_only_reason),
      seriesEnabled: o.series_raffle_enabled === true,
      adminLocked: o.series_raffle_locked === true,
      audience: o.series_raffle_audience === 'anyone' ? 'anyone' : 'new_only',
      audienceAdminSet: o.series_raffle_audience_admin_set === true,
      nights: o.nights.flatMap((n) => { const p = parseNight(n); return p ? [p] : []; }),
    },
  };
}

export type SetResult = { kind: 'ok'; night: RaffleNight | null } | { kind: 'refused'; reason: string; night: RaffleNight | null };

/** organiser_raffle_night_set_v1: ok true, or ok false with a reason (not_authorised, view_only, enabled_required, draft, cancelled, past, locked). */
export function parseSet(data: unknown): SetResult {
  const o = obj(data);
  if (!o) throw new Error('raffle set: unreadable');
  if (o.ok === true) return { kind: 'ok', night: parseNight(o.night) };
  return { kind: 'refused', reason: str(o.reason) ?? 'unknown', night: parseNight(o.night) };
}

/** The night of the Events list in the series read: matched by its date (the list row carries no occurrence id). */
export function nightOnDate(read: RaffleRead, date: string | null): RaffleNight | null {
  if (!date) return null;
  const hits = read.nights.filter((n) => n.date === date);
  return hits.find((n) => n.chip !== 'cancelled') ?? hits[0] ?? null;
}

// ---- A course: the prize is class 1 only ----------------------------------------------------------------------
// The read lists every class and does not say it is a course. Attendance screens need them all, so parseRead keeps
// them all and only the raffle screens narrow the list, here.

export const COURSE_RULE = 'Winners can pick class 1 only, until it starts. One free class per course.';
export const FREE_COURSE = 'A free course has no raffle.';
export const COURSE_OWNER_ONLY = 'Only the page owner can do this.';
export const COURSE_HELD = 'A winner has a free class coming up, so you cannot switch it off yet.';

const startKey = (n: RaffleNight): string => n.startLocal ?? n.date;
/** The earliest date, cancelled or not: a cancelled class 1 never hands its place to class 2. */
const classOneOf = (nights: readonly RaffleNight[]): RaffleNight | null =>
  nights.reduce<RaffleNight | null>((a, n) => (!a || startKey(n) < startKey(a) ? n : a), null);

/** The dates a raffle screen may show. A course: class 1 (unless cancelled), plus past dates that already have a winner. */
export function raffleNightsFor(read: Pick<RaffleRead, 'nights'>, isCourse: boolean): RaffleNight[] {
  if (!isCourse) return read.nights;
  const first = classOneOf(read.nights);
  const today = londonTodayKey();
  return read.nights.filter((n) => (n === first ? n.chip !== 'cancelled' : n.date < today && (!!n.winner || !!n.winners?.length)));
}

/** Class 1 of a course as its raffle: null when it is cancelled or there are no dates. */
export function raffleClassOf(read: Pick<RaffleRead, 'nights'>): RaffleNight | null {
  const first = classOneOf(read.nights);
  return first && first.chip !== 'cancelled' ? first : null;
}

const hasStarted = (n: RaffleNight): boolean =>
  (n.startLocal ? n.startLocal.slice(0, 16) <= londonWallClockNowIso().slice(0, 16) : n.date < londonTodayKey());

/** Why a course date has no raffle to open or close, or null when it is class 1 and still to come (or has its winner). */
export function courseStop(read: Pick<RaffleRead, 'nights'>, n: RaffleNight | null, free: boolean): string | null {
  const first = classOneOf(read.nights);
  if (first?.chip === 'cancelled' && (!n || n.occurrenceId === first.occurrenceId)) return 'Class 1 is cancelled, so this course has no free class.';
  if (!n || (n.occurrenceId !== first?.occurrenceId && !n.winner)) return 'The free class is class 1 only.';
  if (n.winner) return null;
  if (free && !n.raffleOn) return FREE_COURSE;
  return hasStarted(n) ? 'Class 1 has started, so nobody can win it now.' : null;
}

/** "Ana has a free place at class 1, Tuesday 19 January", while class 1 is still to come. */
export function courseWinnerLine(n: RaffleNight | null): string | null {
  if (!n?.winner || hasStarted(n)) return null;
  return `${n.winner.firstName ?? 'A winner'} has a free place at class 1, ${formatKeyDayLabel(n.date) ?? n.date}`;
}

// ---- The 3-step track ---------------------------------------------------------------------------------------

export const TRACK = ['Open', 'Closed', 'Winner'] as const;

/** Which step of the track is current: -1 = none (no raffle on this night). */
export function stepOf(n: RaffleNight): number {
  switch (n.chip) {
    case 'open': return 0;
    case 'locked': return 2;
    case 'past': return n.entries > 0 ? 1 : -1;
    case 'drawn': return 2;
    default: return -1;
  }
}

/** The short chip on the night sheet row. */
export function chipWord(n: RaffleNight): string {
  switch (n.chip) {
    case 'open': return 'Raffle open';
    case 'locked': return 'Raffle locked';
    case 'drawn': return 'Winner drawn';
    case 'closed': return 'Raffle off';
    case 'past': return n.entries > 0 ? 'Raffle closed' : 'No winner';
    case 'cancelled': return 'No raffle';
    default: return 'No raffle';
  }
}

const pm = (h24: number, m: number): string => `${h24 % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h24 >= 12 ? 'pm' : 'am'}`;

/** "10pm": when entries close, read from the server's cutoff_time (the night's end). null when unknown. */
export function closesAt(n: Pick<RaffleNight, 'cutoffTime'>): string | null {
  const m = /^(\d{2}):(\d{2})$/.exec(n.cutoffTime ?? '');
  if (!m) return null;
  return pm(Number(m[1]), Number(m[2]));
}

/** "Friday 13 November, 7pm" in London time; null when the instant is unreadable. */
export function drawnLine(iso: string | null): string | null {
  const t = iso ? new Date(iso) : null;
  if (!t || Number.isNaN(t.getTime())) return null;
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(t);
  const g = (k: string) => p.find((x) => x.type === k)?.value ?? '';
  return `${g('weekday')} ${g('day')} ${g('month')}, ${g('hour')}${g('minute') === '00' ? '' : `:${g('minute')}`}${g('dayPeriod').toLowerCase()}`;
}

// ---- Status story, gate, button -----------------------------------------------------------------------------

/** `more` = further lines under the body, one per line. No line ever carries a number of people: a dancer enters once, for every night. */
export interface Story { title: string; body: string; more?: string[] }

/** "one winner", or "3 winners" when the night is set to more. */
const winnersWord = (n: RaffleNight): string => ((n.winnersCount ?? 1) > 1 ? `${n.winnersCount} winners` : 'one winner');

function courseStory(n: RaffleNight): Story | null {
  const winner = courseWinnerLine(n);
  if (n.chip === 'drawn') return winner ? { title: 'Winner drawn', body: `${winner}.`, more: ['Let them in free on the door.'] } : null;
  if (n.chip === 'closed') return { title: 'Raffle off', body: 'Dancers see no raffle on this course.', more: [COURSE_RULE] };
  if (n.chip === 'open') return { title: 'Raffle open', body: COURSE_RULE, more: ['Winner: not picked yet', 'You can close it until we pick a winner.'] };
  return null;
}

export function story(n: RaffleNight, isCourse = false): Story {
  const own = isCourse ? courseStory(n) : null;
  if (own) return own;
  switch (n.chip) {
    case 'draft': return { title: 'No raffle yet', body: 'Put the event live first. A raffle lives inside a live event.' };
    case 'cancelled': return { title: 'No raffle', body: flags.organiserMatchEventPage ? 'This date is cancelled, so it has no raffle.' : 'This event is cancelled, so it has no raffle.' };
    case 'closed': return { title: 'Raffle off', body: 'Dancers see no raffle on this event. Open one and it shows on the event\u2019s page straight away.' };
    case 'open': return { title: 'Raffle open', body: `Dancers enter once and are in for every event. We pick ${winnersWord(n)} for this event.`, more: ['Winner: not picked yet', 'You can close it until we pick a winner.'] };
    case 'locked': return { title: 'Raffle locked', body: 'We have picked a winner, so you cannot close it here. To cancel, message us.' };
    case 'past':
      return n.entries > 0
        ? { title: 'Raffle closed', body: 'Nothing to do.' }
        : { title: 'No winner this event', body: 'We did not pick a winner for it. Nothing to do.' };
    case 'drawn': return { title: 'Winner drawn', body: 'Let them in free on the door.' };
  }
}

type Action = 'open' | 'close' | 'message' | 'none';

/** The ONE button a night can have right now. `why` is printed under it whenever it is off. */
export interface Gate { action: Action; label: string; enabled: boolean; why: string | null }

export function gate(n: RaffleNight, read: Pick<RaffleRead, 'canEdit' | 'viewOnlyReason'>): Gate {
  const ownerWhy = read.viewOnlyReason ?? 'ask an owner';
  const viewOnly = `You can look but not change it: ${ownerWhy}.`;
  switch (n.chip) {
    case 'draft': return { action: 'none', label: 'Open a raffle', enabled: false, why: 'Put the event live first.' };
    case 'cancelled': return { action: 'none', label: 'Open a raffle', enabled: false, why: 'This event is cancelled.' };
    case 'past': return { action: 'none', label: 'Open a raffle', enabled: false, why: 'This event has passed. Nothing can change.' };
    case 'drawn': return { action: 'none', label: 'Open a raffle', enabled: false, why: 'The winner is drawn. Nothing can change.' };
    case 'locked': return { action: 'message', label: 'Message us to cancel', enabled: true, why: null };
    case 'open': return read.canEdit && n.canSet
      ? { action: 'close', label: 'Close the raffle', enabled: true, why: null }
      : { action: 'close', label: 'Close the raffle', enabled: false, why: read.canEdit ? 'It cannot be closed right now.' : viewOnly };
    case 'closed': return read.canEdit && n.canSet
      ? { action: 'open', label: 'Open a raffle', enabled: true, why: null }
      : { action: 'open', label: 'Open a raffle', enabled: false, why: read.canEdit ? 'It cannot be opened right now.' : viewOnly };
  }
}

export interface Confirm { title: string; body: string[]; go: string; keep: string; danger: boolean }

/** The hard-stop confirmation: never one tap, always a sheet that says what happens. */
export function confirmOf(action: 'open' | 'close', n: RaffleNight, isCourse = false): Confirm {
  if (isCourse) {
    return action === 'open'
      ? {
        title: 'Open a raffle for this course?',
        body: ['It shows on this course\u2019s page straight away.', COURSE_RULE, 'Once we pick a winner, you cannot close it here. To cancel after that, you message us.'],
        go: 'Open the raffle', keep: 'Not now', danger: false,
      }
      : {
        title: 'Close the raffle?',
        body: ['It comes off this course\u2019s page now.', 'We have not picked a winner, so nobody is told. You can open it again until class 1 starts.'],
        go: 'Close the raffle', keep: 'Keep it open', danger: true,
      };
  }
  const close = closesAt(n);
  if (action === 'open') {
    return {
      title: 'Open a raffle for this event?',
      body: [
        'It shows on this event\u2019s page straight away.',
        'Dancers enter once and are in for every event.',
        'Once we pick a winner, you cannot close it here. To cancel after that, you message us.',
        `We draw ${winnersWord(n)} and tell them. You let them in free on the door.`,
      ],
      go: 'Open the raffle', keep: 'Not now', danger: false,
    };
  }
  return {
    title: 'Close the raffle?',
    body: ['It comes off this event\u2019s page now.', `We have not picked a winner, so nobody is told. You can open it again${close ? ` until ${close}` : ' until the event ends'}.`],
    go: 'Close the raffle', keep: 'Keep it open', danger: true,
  };
}

/** What a refused write says. Nothing was changed in every case. */
export function refusedLine(reason: string): string {
  switch (reason) {
    case 'locked': return 'We have picked a winner, so it cannot be closed here now. To cancel, message us. Nothing was changed.';
    case 'past': return 'This event has passed. Nothing was changed.';
    case 'cancelled': return 'This event is cancelled. Nothing was changed.';
    case 'draft': return 'Put the event live first. Nothing was changed.';
    case 'view_only': return 'Only an owner or manager can do this: ask an owner. Nothing was changed.';
    case 'permission_denied': return 'Only an owner can change this. Ask an owner. Nothing was changed.';
    case 'raffle_locked': return 'Bachata Calendar has locked this raffle. Message us to change it. Nothing was changed.';
    case 'night_past': return 'This event has passed. Nothing was changed.';
    case 'invalid_role': return 'That choice is not allowed. Nothing was changed.';
    case 'not_authorised': return 'You no longer have access to this event. Nothing was changed.';
    default: return 'Nothing changed. Try again.';
  }
}

/** What a refused series switch says. Every refusal but a held win keeps the plain line. */
export const SERIES_HELD = 'A winner has a place on a coming event, so you cannot switch it off.';
export const seriesRefusedLine = (reason: string, isCourse = false): string => {
  if (isCourse && reason === 'view_only') return COURSE_OWNER_ONLY;
  if (reason === 'holds_locked_win') return isCourse ? COURSE_HELD : `${SERIES_HELD} Message us.`;
  return 'Could not change the raffle. Try again.';
};

/** Reasons that retrying cannot fix (the sheet refreshes the night instead of offering Try again). */
export const FINAL_REFUSALS: ReadonlySet<string> = new Set(['locked', 'past', 'cancelled', 'draft', 'view_only', 'not_authorised', 'raffle_locked']);

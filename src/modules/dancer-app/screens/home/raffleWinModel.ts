// Dashboard raffle ticket card: maps raffle_my_wins_v1 rows. Pure, no React, no network.
// Row keys follow the claim RPC (win.state, win.qr_token, win.night{title,start_local,venue_name,poster_url}).
// Flat rows (title/start_local on the row itself) are read too, so a shape drift shows a card, not a crash.

import { weekdayOfKey } from '@/lib/londonDate';
import { courseFactOf, type CourseFact } from '../../../raffle-win/model';
import type { NightFactsData } from './NightFacts';

export const RAFFLE_FRESH_KEY = 'raffle_win_fresh';

export type RaffleWinCard = {
  qrToken: string;
  /** The door has already admitted this win: the card says "You're in" and hides the QR. */
  attended: boolean;
  /** null = the night is not known: "Your night is locked." */
  night: { title: string; dateLine: string; venue: string | null; posterUrl: string | null; timeLine: string; dateKey: string; seriesName: string | null; facts: NightFactsData | null } & CourseFact | null;
  /** Set only when "I can't come" has something to offer (another night, or a friend) and no friend link is out: the two ids the page needs. */
  giveBack?: { winId: string; occurrenceId: string };
};

/** A win with no night any more (cancelled, or given back): the dashboard offers another. */
export type PickAgain = { why: 'cancelled' | 'gave-back'; night: string; chooseBy: string; pickPath: string };

/** One win as the give-back page needs it. canGiveBack undefined = the server does not send the field yet. */
export type MyWin = {
  state: string;
  occurrenceId: string | null;
  attended: boolean;
  canGiveBack: boolean | undefined;
  nightStarted: boolean;
  nightCancelled: boolean;
  night: RaffleWinCard['night'];
  pickAgain: PickAgain | null;
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);

/** A path on this site only: never a full or protocol-relative address. */
const SITE_PATH = /^\/(?![/\\])/;

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 'YYYY-MM-DDTHH:MM' London wall clock -> 'Thursday 26 Nov'. No timezone maths. */
export function winDateLine(startLocal: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(startLocal);
  if (!m) return '';
  return `${DAYS[weekdayOfKey(m[0])]} ${+m[3]} ${MONTHS[+m[2] - 1]}`;
}

/** 'YYYY-MM-DDTHH:MM' -> '8:00 pm' ('' when there is no time part). */
export function winTimeLine(startLocal: string): string {
  const m = /T(\d{2}):(\d{2})/.exec(startLocal);
  if (!m) return '';
  const h = +m[1];
  return `${h % 12 === 0 ? 12 : h % 12}:${m[2]} ${h < 12 ? 'am' : 'pm'}`;
}

/**
 * The date's own venue block. No venue name = no block. Only an http(s) map link and a path on this site
 * are used as sent; otherwise a Google Maps search and the event page of that date.
 */
function parseFacts(raw: Record<string, unknown>, occurrenceId: string | null): NightFactsData | null {
  const venue = str(raw.venue_name);
  if (!venue) return null;
  const postcode = str(raw.venue_postcode);
  const map = str(raw.venue_map_url);
  const path = str(raw.event_path);
  const eventId = str(raw.public_event_id);
  const ownPage = eventId ? `/event/${encodeURIComponent(eventId)}${occurrenceId ? `?occurrenceId=${encodeURIComponent(occurrenceId)}` : ''}` : null;
  return {
    venue, postcode, address: str(raw.venue_address),
    mapUrl: map && /^https?:\/\//i.test(map) ? map : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([venue, postcode].filter(Boolean).join(' '))}`,
    eventUrl: path && SITE_PATH.test(path) ? path : ownPage,
  };
}

function parseNight(raw: unknown): RaffleWinCard['night'] {
  if (!isObj(raw)) return null;
  const startLocal = str(raw.start_local);
  const dateLine = startLocal ? winDateLine(startLocal) : '';
  if (!dateLine) return null;
  const timeLine = winTimeLine(startLocal ?? '');
  const title = str(raw.title) ?? 'Bachata night';
  const series = str(raw.series_title);
  return { title, seriesName: series !== title ? series : null, facts: parseFacts(raw, str(raw.occurrence_id)), dateLine, venue: str(raw.venue_name), posterUrl: str(raw.poster_url), timeLine, dateKey: (startLocal ?? '').slice(0, 10), ...courseFactOf(raw) };
}

const LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** 'YYYY-MM-DD' -> 'Tuesday 22 December' ('' when unreadable). */
export function longDate(key: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(key);
  return m ? `${DAYS[weekdayOfKey(m[0])]} ${+m[3]} ${LONG_MONTHS[+m[2] - 1]}` : '';
}

/** A real raffle_my_wins_v1 reply: {wins: [...]} or the bare list. Anything else is a failed read, not "no win". */
export const isWinsReply = (data: unknown): boolean => Array.isArray(data) || (isObj(data) && Array.isArray(data.wins));

/** This win may be passed on to a friend: the server says so, and it was not itself a gift. */
export const canGiveAway = (win: Record<string, unknown>): boolean => win.can_give === true && win.gifted !== true;

export const rowsOf = (data: unknown): Record<string, unknown>[] => {
  const rows = Array.isArray(data) ? data : isObj(data) && Array.isArray(data.wins) ? data.wins : [];
  return rows.filter(isObj).map((r) => (isObj(r.win) ? { ...r, ...r.win } : r));
};

function readPickAgain(raw: unknown): PickAgain | null {
  if (!isObj(raw)) return null;
  const why = raw.reason === 'cancelled' ? 'cancelled' : raw.reason === 'gave_back' ? 'gave-back' : null;
  const night = longDate(str(raw.old_night) ?? '');
  const pickPath = str(raw.pick_path);
  if (!why || !night || !pickPath || !SITE_PATH.test(pickPath)) return null;
  return { why, night, chooseBy: longDate(str(raw.choose_by) ?? ''), pickPath };
}

/** The newest win waiting for another night, or null (also when the server sends no pick_again yet). */
export function parsePickAgain(data: unknown): PickAgain | null {
  for (const win of rowsOf(data)) {
    const p = readPickAgain(win.pick_again);
    if (p) return p;
  }
  return null;
}

/** The win with this id among the signed-in person's wins, or null. */
export function findWin(data: unknown, winId: string): MyWin | null {
  const win = rowsOf(data).find((w) => str(w.id) === winId);
  if (!win) return null;
  const night = isObj(win.night) ? win.night : null;
  return {
    state: str(win.state) ?? '',
    occurrenceId: str(win.occurrence_id) ?? (night ? str(night.occurrence_id) : null),
    attended: win.attended === true || str(win.state) === 'attended',
    canGiveBack: typeof win.can_give_back === 'boolean' ? win.can_give_back : undefined,
    nightStarted: win.night_started === true,
    nightCancelled: win.night_cancelled === true,
    night: parseNight(night),
    pickAgain: readPickAgain(win.pick_again),
  };
}

/** The win to show: a locked win with a QR token. Anything else (no wins, error shape) = no card. */
export function parseMyWins(data: unknown, fix = false, todayKey = ''): RaffleWinCard | null {
  const rows = Array.isArray(data) ? data : isObj(data) && Array.isArray(data.wins) ? data.wins : [];
  // fix (raffleWinFixes2): a scanned win has no token; keep it as a fallback while the night is not over,
  // and let a locked win with a token anywhere in the list beat it.
  let fallback: RaffleWinCard | null = null;
  for (const r of rows) {
    if (!isObj(r)) continue;
    const win = isObj(r.win) ? r.win : r;
    const attended = win.attended === true || r.attended === true || (fix && str(win.state) === 'attended');
    if (str(win.state) !== 'locked' && !attended) continue;
    const qrToken = str(win.qr_token);
    if (fix && attended && !qrToken) {
      const nightRaw = isObj(win.night) ? win.night : null;
      const endKey = nightRaw ? (str(nightRaw.end_local) ?? str(nightRaw.start_local) ?? '').slice(0, 10) : '';
      const night = parseNight(nightRaw);
      if (!fallback && night && /^\d{4}-\d{2}-\d{2}$/.test(endKey) && todayKey <= endKey) fallback = { qrToken: '', attended: true, night };
      continue;
    }
    if (!qrToken) continue;
    if (fix && attended) { fallback ??= { qrToken, attended, night: parseNight(isObj(win.night) ? win.night : win) }; continue; }
    const winId = str(win.id);
    const occurrenceId = str(win.occurrence_id) ?? (isObj(win.night) ? str(win.night.occurrence_id) : null);
    const giveBack = !attended && (win.can_give_back === true || canGiveAway(win)) && !str(win.give_token) && win.night_started !== true && winId && occurrenceId ? { giveBack: { winId, occurrenceId } } : {};
    return { qrToken, attended, night: parseNight(isObj(win.night) ? win.night : win), ...giveBack };
  }
  return fallback;
}

/** Every win still to be used (locked, with a code, not scanned), soonest night first; a win with no known night goes last. */
export function parseCurrentWins(data: unknown): RaffleWinCard[] {
  const startOf = (w: Record<string, unknown>) => (isObj(w.night) ? str(w.night.start_local) : null) ?? '9999';
  return rowsOf(data)
    .filter((w) => str(w.state) === 'locked' && w.attended !== true && str(w.qr_token))
    .sort((a, b) => startOf(a).localeCompare(startOf(b)))
    .map((w) => parseMyWins([w]))
    .filter((c): c is RaffleWinCard => c !== null);
}

/** Every QR token in a raffle_my_wins_v1 reply (the door page asks: is this visitor the winner?). */
export function parseMyWinTokens(data: unknown): string[] {
  const rows = Array.isArray(data) ? data : isObj(data) && Array.isArray(data.wins) ? data.wins : [];
  const out: string[] = [];
  for (const r of rows) {
    if (!isObj(r)) continue;
    const t = str((isObj(r.win) ? r.win : r).qr_token);
    if (t) out.push(t);
  }
  return out;
}

/** Read the fresh signal once, then clear it. */
export function takeFreshFlag(): boolean {
  try {
    const v = sessionStorage.getItem(RAFFLE_FRESH_KEY) === '1';
    if (v) sessionStorage.removeItem(RAFFLE_FRESH_KEY);
    return v;
  } catch {
    return false;
  }
}

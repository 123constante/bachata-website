/** The flyer inbox: its calls, and one card + the calendar -> one drawn row. */
import { supabase } from '@/integrations/supabase/client';
import { isRealDateKey, londonDateKey, weekdayOfKey } from '@/lib/londonDate';
import { shortLabel } from '../p3/v2/whenModel';
import { flyerChanges, matchFlyer, settleDates, type FlyerFacts, type MatchSeries } from './match';

export const PAGE = 50;
const BUCKET = 'flyer-inbox';
/** A card still reading after this long shows Try again. */
const STUCK_MS = 3 * 60 * 1000;

export interface InboxCard {
  id: string;
  status: 'reading' | 'ready' | 'failed' | 'done' | 'binned';
  image_paths: string[];
  words: string | null;
  read: unknown;
  picked: Record<string, unknown>;
  version: number;
  created_at: string;
  updated_at: string;
}
export interface InboxList { toCheck: number; cards: InboxCard[] }

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);
const day = (v: unknown): string | null => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && isRealDateKey(v) ? v : null);
const time = (v: unknown): string | null => (typeof v === 'string' && /^\d{2}:\d{2}/.test(v) ? v.slice(0, 5) : null);

// ---- calls ---------------------------------------------------------------------------

/** The server says this person may not use the inbox. */
export const isNoAccess = (e: unknown): boolean => isObj(e) && e.code === '42501';

/** Every page up to `pages`. A card that moved between two pages is listed once. */
export async function fetchInbox(pages: number): Promise<InboxList> {
  const cards = new Map<string, InboxCard>();
  let toCheck = 0;
  for (let i = 0; i < pages; i += 1) {
    const { data, error } = await supabase.rpc('flyer_inbox_list_v1', { p_limit: PAGE, p_offset: i * PAGE });
    if (error) throw error;
    if (!isObj(data) || data.ok !== true) throw new Error('flyer inbox list failed');
    toCheck = typeof data.to_check === 'number' ? data.to_check : 0;
    const page = list(data.cards) as unknown as InboxCard[];
    for (const c of page) if (!cards.has(c.id)) cards.set(c.id, c);
    if (page.length < PAGE) break;
  }
  return { toCheck, cards: [...cards.values()] };
}

export async function fetchMatchData(): Promise<MatchSeries[]> {
  const { data, error } = await supabase.rpc('flyer_inbox_match_v1');
  if (error) throw error;
  if (!isObj(data) || data.ok !== true) throw new Error('flyer inbox match failed');
  return list(data.series) as unknown as MatchSeries[];
}

/** The pictures are private: links that work for one hour. A picture that cannot be linked is left out. */
export async function fetchPictures(paths: string[]): Promise<Record<string, string>> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
  if (error) throw error;
  return Object.fromEntries((data ?? []).flatMap((d) => (d.path && d.signedUrl && !d.error ? [[d.path, d.signedUrl]] : [])));
}

export type SaveResult = { ok: true; card: InboxCard } | { ok: false; reason: string; card: InboxCard | null };

export async function saveStatus(card: Pick<InboxCard, 'id' | 'version' | 'picked'>, status: 'binned' | 'ready'): Promise<SaveResult> {
  const { data, error } = await supabase.rpc('flyer_inbox_save_v1', {
    p_id: card.id, p_expected_version: card.version, p_picked: (isObj(card.picked) ? card.picked : {}) as never, p_status: status,
  });
  if (error) throw error;
  if (!isObj(data)) throw new Error('flyer inbox save failed');
  const saved = isObj(data.card) ? (data.card as unknown as InboxCard) : null;
  if (data.ok === true && saved) return { ok: true, card: saved };
  return { ok: false, reason: str(data.reason) ?? 'unknown', card: saved };
}

export async function readAgain(cardId: string, today: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('flyer-inbox-read', { body: { card_id: cardId, today } });
  if (error) throw error;
  if (isObj(data) && data.ok === false) throw new Error('flyer inbox read failed');
}

// ---- what was read -------------------------------------------------------------------

interface ReadEvent {
  kind: string | null;
  facts: FlyerFacts;
  /** The last day printed: the flyer has passed only once this has. */
  lastDays: string[];
  recurring: boolean;
  weekday: number | null;
  guestDates: string[];
  movedFrom: string | null;
  movedTo: string | null;
  /** It names prices, people, class times or a ticket link, which the calendar data here cannot be compared with. */
  notCompared: boolean;
}

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
function weekday(v: unknown): number | null {
  if (typeof v === 'number') return Number.isInteger(v) && v >= 0 && v <= 6 ? v : null;
  const i = WEEKDAYS.indexOf((str(v) ?? '').slice(0, 3).toLowerCase());
  return i < 0 ? null : i;
}

function readEvent(e: Obj): ReadEvent {
  const dates = list(e.dates).filter(isObj);
  const guestDates = list(e.date_guests).filter(isObj).map((g) => day(g.date)).filter((d): d is string => d !== null);
  const starts = dates.map((d) => day(d.date_start)).filter((d): d is string => d !== null);
  const kind = str(e.kind);
  return {
    kind,
    facts: {
      title: str(e.title), organiser: str(e.organiser_text), venue: str(e.venue_name),
      start: time(e.start_time), end: time(e.end_time),
      dates: [...new Set([...starts, ...guestDates])].sort(),
      yearGuessed: dates.some((d) => day(d.date_start) !== null && d.year_printed !== true),
    },
    lastDays: dates.map((d) => day(d.date_end)).filter((d): d is string => d !== null),
    recurring: kind === 'weekly' || kind === 'monthly' || dates.some((d) => str(d.recurrence_text) !== null),
    weekday: dates.map((d) => weekday(d.weekday_printed)).find((w) => w !== null) ?? null,
    guestDates: [...new Set(guestDates)],
    movedFrom: day(e.moved_from), movedTo: day(e.moved_to),
    notCompared: isObj(e.price) || str(e.ticket_url_visible) !== null || [e.people, e.sessions, guestDates].some((x) => list(x).length > 0),
  };
}

/** Never throws. null = nothing usable was read. */
export function parseRead(raw: unknown): { kind: string | null; events: ReadEvent[] } | null {
  if (!isObj(raw)) return null;
  const events = list(raw.events).filter(isObj).map(readEvent);
  return events.length ? { kind: str(raw.kind), events } : null;
}

// ---- the row -------------------------------------------------------------------------

export type Tone = '' | 'red' | 'amb' | 'grn';
export interface InboxRow {
  id: string;
  kind: 'reading' | 'stuck' | 'unread' | 'event';
  /** The words on the flyer, for the picture. */
  title: string;
  name: string;
  date: string;
  what: string;
  tone: Tone;
  passed: boolean;
  cancelled: boolean;
  picture: string | null;
}

const DAY_WORDS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];

function sharedWhen(iso: string, now: Date): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return 'Shared';
  if (now.getTime() - at.getTime() < 5 * 60 * 1000) return 'Shared just now';
  const key = londonDateKey(at);
  return key === londonDateKey(now) ? 'Shared today' : `Shared ${shortLabel(key)}`;
}

/** `series` null = the calendar could not be loaded, so no event is named and nothing is compared. */
export function toRow(card: InboxCard, series: readonly MatchSeries[] | null, now: Date): InboxRow {
  const picture = str(list(card.image_paths)[0]);
  const shared = sharedWhen(card.created_at, now);
  const row = { id: card.id, title: '', date: shared, tone: '' as Tone, passed: false, cancelled: false, picture };
  if (card.status === 'reading') {
    const stuck = now.getTime() - new Date(card.updated_at).getTime() > STUCK_MS;
    return stuck
      ? { ...row, kind: 'stuck', name: 'New flyer', what: 'Still not read', tone: 'amb' }
      : { ...row, kind: 'reading', name: 'New flyer', what: 'Reading, about a minute' };
  }
  const read = card.status === 'failed' ? null : parseRead(card.read);
  if (!read) return { ...row, kind: 'unread', name: picture ? 'Shared picture' : 'Shared message', what: 'Could not read it: you choose', tone: 'amb' };

  const urgent = (k: string | null) => k === 'cancelled' || k === 'moved';
  const ev = read.events.find((e) => urgent(e.kind)) ?? read.events[0];
  const kind = urgent(ev.kind) ? ev.kind : urgent(read.kind) ? read.kind : ev.kind;
  const { facts } = ev;
  const today = londonDateKey(now);
  const match = series ? matchFlyer(facts, series, today) : { kind: 'unsure' as const };
  const found = match.kind === 'sure' ? match.series : null;

  const days = settleDates(facts, found, today);
  const several = !urgent(kind) && days.length > 1;
  const said = kind === 'moved' && ev.movedFrom ? ev.movedFrom : days[0] ?? null;
  // "Every Friday from 4 September", read in December, is about the nights still to come.
  const running = !!said && ev.recurring && !several && !urgent(kind) && said < today;
  const about = running ? null : said;
  const onDay = ev.weekday ?? (running && ev.kind !== 'monthly' ? weekdayOfKey(said) : null);
  // A repeating flyer with no day to come printed is about the event's next date on that weekday.
  const next = !about && ev.recurring && found
    ? found.dates.find((d) => !d.cancelled && d.date >= today && (onDay === null || weekdayOfKey(d.date) === onDay)) ?? null
    : null;
  const last = [...days, ...ev.lastDays, ...(ev.movedTo ? [ev.movedTo] : [])].sort().at(-1);
  // The calendar data starts today, so an event that began yesterday is found by its next day.
  const started = !!about && !!last && !several && about < today && last >= today;
  const onCalendar = found?.dates.find((d) => (started ? d.date >= today && d.date <= last : d.date === about)) ?? null;
  const passed = !!last && last < today && !(ev.recurring && days.length <= 1);

  const date = read.events.length > 1 ? `${read.events.length} events on one poster`
    : several ? `${days.length} dates on one poster`
    : about ? shortLabel(about)
    : onDay !== null && ev.recurring && ev.kind !== 'monthly' ? DAY_WORDS[onDay]
    : next ? shortLabel(next.date)
    : shared;
  const base: InboxRow = {
    ...row, kind: 'event', title: facts.title ?? '', name: found?.name ?? facts.title ?? 'No name on the flyer',
    date, what: '', passed, cancelled: !several && !!onCalendar?.cancelled,
  };
  if (kind === 'cancelled') return { ...base, what: 'Flyer says cancelled', tone: 'red' };
  if (kind === 'moved') return { ...base, what: ev.movedTo ? `Flyer says moved to ${shortLabel(ev.movedTo)}` : 'Flyer says moved', tone: 'red' };
  if (read.events.length > 1) return { ...base, what: 'Do them one at a time' };
  if (passed) return base;
  if (match.kind === 'none') return { ...base, what: 'New event' };
  if (!found) return { ...base, what: 'Which event is it?', tone: 'amb' };
  if (several) return { ...base, what: ev.guestDates.length > 1 ? `Guests for ${ev.guestDates.length} dates` : `${days.length} dates` };
  const against = onCalendar ?? next;
  if (!against) return { ...base, what: about ? 'Not on the calendar' : 'Which date is it?', tone: 'amb' };
  if (against.cancelled) return { ...base, what: 'Flyer says it is on', tone: 'amb' };
  const n = flyerChanges(facts, found, against).length;
  if (n) return { ...base, what: n === 1 ? '1 thing differs' : `${n} things differ`, tone: 'amb' };
  if (ev.notCompared) return { ...base, what: picture ? 'New picture, not everything compared' : 'Not everything compared' };
  return { ...base, what: picture ? 'New picture, nothing else differs' : 'Nothing differs', tone: 'grn' };
}

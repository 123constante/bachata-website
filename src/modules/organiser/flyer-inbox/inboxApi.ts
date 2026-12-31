/** The flyer inbox: its calls, and one card + the calendar -> one drawn row. */
import { supabase } from '@/integrations/supabase/client';
import { isRealDateKey, londonDateKey, weekdayOfKey } from '@/lib/londonDate';
import { shortLabel } from '../p3/v2/whenModel';
import { fetchOccurrenceProgrammeBatched, searchPeople } from '../shared/selfServeApi';
import type { PeopleRole } from '../shared/programmeModel';
import { mergeNames, nameKey, roleOf, type FlyerName, type Found, type Hit, type Night } from './guestPlan';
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

// ---- guests ----------------------------------------------------------------------------

/** One answer holds at most 100 rows, so ask until a page is not full. */
const ROWS = 100;
async function everyRow<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const { data, error } = await page(out.length, out.length + ROWS - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if ((data ?? []).length < ROWS) return out;
  }
}

/** The programme of each date, and the people who are on that date only. */
export async function fetchNights(ids: string[]): Promise<Night[]> {
  const [programmes, changed, added] = await Promise.all([
    Promise.all(ids.map((id) => fetchOccurrenceProgrammeBatched(id))),
    everyRow((from, to) => supabase.from('event_occurrence_session_override_p5')
      .select('occurrence_id, program_item_id, people_added').in('occurrence_id', ids).order('occurrence_id').order('program_item_id').range(from, to)),
    everyRow((from, to) => supabase.from('event_occurrence_added_session_p5')
      .select('id, occurrence_id, event_occurrence_added_session_people_p5(profile_id, role)').in('occurrence_id', ids).order('id').range(from, to)),
  ]);
  const own = [
    ...changed.map((r) => ({ date: r.occurrence_id, session: r.program_item_id, people: r.people_added as unknown })),
    ...added.map((r) => ({ date: r.occurrence_id, session: r.id, people: r.event_occurrence_added_session_people_p5 as unknown })),
  ].flatMap(({ people, ...at }) => list(people).filter(isObj).flatMap((p) => (str(p.profile_id) && str(p.role) ? [{ ...at, id: String(p.profile_id), role: String(p.role) }] : [])));
  return programmes.map((programme) => ({ programme, own: own.filter((o) => o.date === programme.occurrenceId) }));
}

/** The search answers at most this many people. */
const HITS = 20;
/** The search knows no accents, so a name it does not find whole is looked up by its words too. */
async function searchName(name: string, role: PeopleRole) {
  const whole = await searchPeople(name, role), key = nameKey(name);
  if (whole.some((p) => nameKey(p.name) === key)) return { people: whole, more: whole.length >= HITS };
  const terms = [...new Set([key, ...key.split(' '), ...name.trim().split(/\s+/)])].filter((t) => t.length > 1 && t !== name).slice(0, 6);
  const rest = await Promise.all(terms.map((t) => searchPeople(t, role)));
  return { people: [...whole, ...rest.flat()], more: [whole, ...rest].some((r) => r.length >= HITS) };
}
/** Who has exactly these names. A name with no DJ or teacher printed is looked up as both. */
export async function findPeople(names: readonly FlyerName[]): Promise<Record<string, Found>> {
  const one = async ({ name, role }: FlyerName): Promise<[string, Found]> => {
    const key = nameKey(name), hits = new Map<string, Hit>();
    let more = false;
    const roles: PeopleRole[] = role ? [role] : ['djing', 'teaching'];
    for (const [r, found] of await Promise.all(roles.map(async (x) => [x, await searchName(name, x)] as const))) {
      if (found.more) more = true;
      for (const p of new Map(found.people.map((x) => [x.id, x])).values()) {
        if (nameKey(p.name) !== key) continue;
        const old = hits.get(p.id);
        hits.set(p.id, { id: p.id, name: p.name, sub: p.place ?? 'No city given', roles: [...(old?.roles ?? []), r] });
      }
    }
    return [key, { hits: [...hits.values()], more }];
  };
  const out: [string, Found][] = [];
  for (let i = 0; i < names.length; i += 5) out.push(...await Promise.all(names.slice(i, i + 5).map(one)));
  return Object.fromEntries(out);
}

type AddCall = { rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }> };
/** `id` becomes the new person's id, so the same call again answers with the same person. */
export async function addNamedPerson(role: PeopleRole, name: string, id: string, anyway: boolean): Promise<{ id: string } | { same: Hit[] }> {
  const { data, error } = await (supabase as unknown as AddCall).rpc('admin_add_named_person_v1', { p_role: role, p_name: name, p_request_id: id, p_confirm_same_name: anyway });
  if (error) throw error;
  if (isObj(data) && data.status === 'added' && str(data.profile_id)) return { id: String(data.profile_id) };
  if (isObj(data) && data.status === 'same_name') {
    // The answer names people of any kind. Only those the search gives for this role can be put on a date.
    const matches = list(data.matches).filter(isObj).map((m) => ({ id: String(m.profile_id), name: str(m.name) ?? name }));
    const able = new Set((await Promise.all([...new Set([name, ...matches.map((m) => m.name)])].map((n) => searchName(n, role)))).flatMap((r) => r.people.map((p) => p.id)));
    return { same: matches.map((m) => (able.has(m.id) ? { ...m, sub: 'Already on the site', roles: [role] } : { ...m, sub: `On the site, but not listed as a ${role === 'djing' ? 'DJ' : 'teacher'}`, roles: [] })) };
  }
  throw new Error('add person failed');
}

// ---- what was read -------------------------------------------------------------------

interface ReadEvent {
  kind: string | null;
  facts: FlyerFacts;
  /** The last day printed: the flyer has passed only once this has. */
  lastDays: string[];
  recurring: boolean;
  weekday: number | null;
  /** The people named for the whole event. */
  people: FlyerName[];
  /** The people named for one day, as printed. */
  guests: { date: string; names: FlyerName[] }[];
  movedFrom: string | null;
  movedTo: string | null;
  /** The day an event that is off for a while is back on. The kind stays what it was (weekly, monthly). */
  pauseUntil: string | null;
  /** It names prices, people, class times or a ticket link, which the calendar data here cannot be compared with. */
  notCompared: boolean;
  /** The same without the people, which a card does compare. */
  restNotCompared: boolean;
  /** The kind of each session printed. */
  sessions: string[];
}

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
function weekday(v: unknown): number | null {
  if (typeof v === 'number') return Number.isInteger(v) && v >= 0 && v <= 6 ? v : null;
  const i = WEEKDAYS.indexOf((str(v) ?? '').slice(0, 3).toLowerCase());
  return i < 0 ? null : i;
}

function readEvent(e: Obj): ReadEvent {
  const dates = list(e.dates).filter(isObj);
  const people = mergeNames(list(e.people).filter(isObj).flatMap((p) => { const name = str(p.name); return name ? [{ name, role: roleOf(str(p.role)) }] : []; }));
  const roles = new Map(people.map((p) => [nameKey(p.name), p.role]));
  const byDay = new Map<string, FlyerName[]>();
  for (const g of list(e.date_guests).filter(isObj)) {
    const date = day(g.date);
    if (date) byDay.set(date, mergeNames([...(byDay.get(date) ?? []), ...list(g.names).flatMap((n) => { const name = str(n); return name ? [{ name, role: roles.get(nameKey(name)) ?? null }] : []; })]));
  }
  const guestDates = [...byDay.keys()];
  const restNotCompared = isObj(e.price) || str(e.ticket_url_visible) !== null || list(e.sessions).length > 0;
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
    people,
    guests: [...byDay].filter(([, names]) => names.length > 0).map(([date, names]) => ({ date, names })).sort((a, b) => a.date.localeCompare(b.date)),
    movedFrom: day(e.moved_from), movedTo: day(e.moved_to), pauseUntil: day(e.pause_until),
    notCompared: restNotCompared || list(e.people).length > 0 || guestDates.length > 0,
    restNotCompared,
    sessions: list(e.sessions).filter(isObj).map((s) => str(s.type) ?? 'other').filter((t) => t !== 'doors'),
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
  if (ev.pauseUntil) return { ...base, date: shared, passed: false, cancelled: false, what: `Flyer says off until ${shortLabel(ev.pauseUntil)}`, tone: 'red' };
  if (passed) return base;
  if (match.kind === 'none') return { ...base, what: 'New event' };
  if (!found) return { ...base, what: 'Which event is it?', tone: 'amb' };
  if (several) return { ...base, what: ev.guests.length > 1 ? `Guests for ${ev.guests.length} dates` : `${days.length} dates` };
  const against = onCalendar ?? next;
  if (!against) return { ...base, what: about ? 'Not on the calendar' : 'Which date is it?', tone: 'amb' };
  if (against.cancelled) return { ...base, what: 'Flyer says it is on', tone: 'amb' };
  const n = flyerChanges(facts, found, against).length;
  if (n) return { ...base, what: n === 1 ? '1 thing differs' : `${n} things differ`, tone: 'amb' };
  if (ev.notCompared) return { ...base, what: picture ? 'New picture, not everything compared' : 'Not everything compared' };
  return { ...base, what: picture ? 'New picture, nothing else differs' : 'Nothing differs', tone: 'grn' };
}

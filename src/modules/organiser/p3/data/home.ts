import { fullDate } from '../../shared/dateWords';
import { isListedSeries, localAsZTime, type HomeSeriesFull } from '../../shared/homeModel';
import type { OrganiserHome } from '../../shared/selfServeApi';
import { L, dayWord, kindOf, kindWordStored, liveDates, startPhrase, statusOf } from '../model';
import type { IsoDate, P3Date, P3Event, P3Kind, P3Status, SessionKind } from '../model';

/**
 * organiser_home_v1 -> what the P3 Home and Events screens show. Pure.
 *
 * home_v1 carries no programme (no sessions, no rule mode): it gives the stored
 * default start, the first three SCHEDULED dates and the server's upcoming count.
 * So each event reaches the W0 model as ONE time-only session at the stored start,
 * moved on a date whose materialised start differs; startPhrase then reads the
 * next date's time from it. Monthly and dates-I-pick read as weekly here (no rule
 * mode in home_v1); the kind chip is the stored category word, which is right.
 */

/** home_v1 series rows as the RPC really sends them (venue names are in the payload, not the shared type). */
export type HomeSeriesRow = Omit<HomeSeriesFull, 'next_dates'> & {
  default_venue_name?: string | null;
  next_dates: Array<HomeSeriesFull['next_dates'][number] & { venue_name?: string | null }>;
};

export interface P3Row {
  id: string;
  name: string;
  lifecycle: string;
  kind: P3Kind;
  /** The kind chip (eventCategory's word, read-only). */
  kindWord: string;
  status: P3Status;
  event: P3Event;
  next: P3Date | null;
  /** startPhrase for the next date ('8pm', 'No time yet'). */
  nextTime: string;
  /** The next date's start 'HH:MM', or null when it has no time. */
  nextStart: string | null;
  place: string | null;
  cover: string | null;
  /** The server's count of scheduled dates from today (a cancelled date or a break is not one). */
  upcoming: number;
  /** The row's second line: when, and where. */
  sub: string;
  /** Other pages of this person that also run this event (page scope: shown under each page, once per page). */
  alsoRunBy: string[];
  /**
   * What goes after /event/ for the PUBLIC page (publicEventRefOf), or '' when there is no
   * safe one. Never the series id of a bridged series: the resolver matches a uuid only on
   * legacy_event_id, or on id when legacy_event_id is null.
   */
  publicEventRef: string;
}

/**
 * The one place the public event reference is built. organiser_home_v1 sends the series slug
 * (organisers[].series[].slug; prod 2026-11-07: every live series has one and it resolves for
 * 70 of 70) and no legacy_event_id. Slug when non-blank; else legacy_event_id ?? id only when
 * the payload carries the legacy_event_id key; else '' (bridging unknown, so no link at all).
 */
export function publicEventRefOf(s: { id: string; slug?: string | null; legacy_event_id?: string | null }): string {
  if (typeof s.slug === 'string' && s.slug.trim()) return s.slug;
  if ('legacy_event_id' in s) {
    const legacy = s.legacy_event_id;
    return typeof legacy === 'string' && legacy ? legacy : s.id;
  }
  return '';
}

const STORED_SESSION = 'stored-start';

function sessionKindOf(category: string | null): SessionKind {
  return category === 'class' || category === 'workshop' || category === 'masterclass' ? category : 'party';
}

function eventOf(s: HomeSeriesRow, kind: P3Kind): P3Event {
  // An event has no start time of its own: the row shows the first date's own start.
  const base = localAsZTime(s.next_dates[0]?.materialised_start_utc) || null;
  return {
    kind,
    sessions: [{ id: STORED_SESSION, kind: sessionKindOf(s.category), title: null, start: base, end: null, people: [] }],
    dates: s.next_dates.map((d) => ({
      date: d.occurrence_date,
      status: d.lifecycle_status === 'cancelled' ? 'cancelled' : 'scheduled',
    })),
  };
}

function countWord(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function whenLine(r: Omit<P3Row, 'sub' | 'alsoRunBy'>, today: IsoDate): string {
  if (r.status.key === 'finished') return r.status.label;
  if (!r.next) return r.lifecycle === 'draft' ? L.noDatesYet : r.status.label;
  const day = dayWord(r.next.date, today, r.nextStart);
  const at = `${day}, ${r.nextTime}`;
  if (r.kind === 'course') return `${at} \u00b7 ${countWord(r.upcoming, 'class left', 'classes left')}`;
  if (r.kind === 'oneoff' || r.kind === 'festival') return at;
  // "Next Friday 30 October", but never "Next Tonight"
  const lead = day === fullDate(r.next.date, today) ? `Next ${at}` : at;
  return `${lead} \u00b7 ${countWord(r.upcoming, 'date', 'dates')} coming up`;
}

export function rowOf(s: HomeSeriesRow, today: IsoDate): P3Row {
  const kind = kindOf(s.format, null);
  const event = eventOf(s, kind);
  const next = liveDates(event, today)[0] ?? null;
  const nextVenue = next ? s.next_dates.find((d) => d.occurrence_date === next.date)?.venue_name : null;
  const upcoming = Math.max(0, Number(s.upcoming_count) || 0);
  const r = {
    id: s.id,
    name: s.name?.trim() || L.noName,
    lifecycle: s.lifecycle_status,
    kind,
    kindWord: kindWordStored(s.format, s.category),
    status: statusOf(s.lifecycle_status, s.format, kind, upcoming),
    event,
    next,
    nextTime: startPhrase(event.sessions, { event, today }),
    nextStart: next ? (next.changes?.[STORED_SESSION]?.start ?? event.sessions[0].start) : null,
    place: nextVenue || s.default_venue_name || null,
    cover: s.default_cover_image_url,
    upcoming,
    publicEventRef: publicEventRefOf(s),
  };
  const when = whenLine(r, today);
  return { ...r, sub: r.place ? `${when} \u00b7 ${r.place}` : when, alsoRunBy: [] };
}

/** Sort key: next date then its start; nothing coming up goes last. */
function nextKey(r: P3Row): string {
  if (!r.next) return 'z';
  return `${r.next.date}${r.nextStart ?? '99:99'}`;
}

function byNext(a: P3Row, b: P3Row): number {
  const ka = nextKey(a);
  const kb = nextKey(b);
  return ka < kb ? -1 : ka > kb ? 1 : a.name.localeCompare(b.name);
}

/** The pages by name, then id: the deterministic order every page-scope default uses. */
function byPageName<T extends { id: string; name: string }>(a: T, b: T): number {
  return a.name.localeCompare(b.name) || (a.id < b.id ? -1 : 1);
}

/**
 * Every listed series of ONE page (page scope, F-26), once each, soonest first. An event run
 * by 2+ of the person's pages appears under each of them and names the others (alsoRunBy).
 * `undefined` (a caller with no page concept) reads every page; `null` (no page chosen or none
 * exist) reads NONE, so an unresolved choice never shows every page's events.
 */
export function rowsOf(home: OrganiserHome, organiserId?: string | null): P3Row[] {
  if (organiserId === null) return [];
  const scoped = organiserId ? home.organisers.filter((o) => o.id === organiserId) : home.organisers;
  const seen = new Set<string>();
  const out: P3Row[] = [];
  for (const o of scoped) {
    for (const s of o.series as HomeSeriesRow[]) {
      if (!isListedSeries(s) || seen.has(s.id)) continue;
      seen.add(s.id);
      const others = organiserId
        ? home.organisers.filter((x) => x.id !== o.id && x.series.some((t) => t.id === s.id)).sort(byPageName).map((x) => x.name)
        : [];
      out.push({ ...rowOf(s, home.today), alsoRunBy: others });
    }
  }
  return out.sort(byNext);
}

/** C3 Next up: the soonest live date of a live (not hidden) event. */
export function nextUpOf(rows: readonly P3Row[]): P3Row | null {
  return rows.find((r) => r.lifecycle === 'live' && r.next) ?? null;
}

export interface NextUp {
  row: P3Row;
  /** 'Next up \u00b7 Tonight, 8pm' */
  when: string;
  /** The date has its own changes (place, details or sessions differ from usual). */
  different: boolean;
}

export function nextUpView(rows: readonly P3Row[], home: OrganiserHome, organiserId?: string | null): NextUp | null {
  const row = nextUpOf(rows);
  if (!row || !row.next) return null;
  const src = home.organisers.filter((o) => !organiserId || o.id === organiserId).flatMap((o) => o.series).find((s) => s.id === row.id);
  const d = src?.next_dates.find((x) => x.occurrence_date === row.next!.date);
  return { row, when: `Next up \u00b7 ${dayWord(row.next.date, home.today, row.nextStart)}, ${row.nextTime}`, different: !!d?.has_own_changes };
}

export interface NeedsItem {
  key: 'photo' | 'dates' | 'draft';
  title: string;
  detail: string;
}

/** A row's name for a sentence; an unnamed event never reads "No name yet has ...". */
function named(r: P3Row, fallback: string): string {
  return r.name === L.noName ? fallback : r.name;
}

function names(rows: readonly P3Row[]): string {
  const shown = rows.slice(0, 3).map((r) => r.name).join(', ');
  return rows.length > 3 ? `${shown} and ${rows.length - 3} more` : shown;
}

/**
 * C3 Needs you, from what home_v1 carries: no photo, live with nothing coming up, still a draft.
 * C3's "how to pay", "no teachers" and "no names" need the programme and prices (not in home_v1).
 */
export function needsOf(rows: readonly P3Row[]): NeedsItem[] {
  const out: NeedsItem[] = [];
  // a finished event is history: no photo nag for a past party
  const noPhoto = rows.filter((r) => !r.cover && !r.status.past);
  if (noPhoto.length) {
    out.push({
      key: 'photo',
      title: noPhoto.length === 1 ? `${named(noPhoto[0], '1 event')} has no photo yet` : `${noPhoto.length} events have no photo`,
      detail: `It\u2019s the first thing dancers see.${noPhoto.length > 1 ? ` ${names(noPhoto)}.` : ''}`,
    });
  }
  // only a repeating series can take more dates (seriesLife's Nothing coming up)
  const noDates = rows.filter((r) => r.status.key === 'warn');
  if (noDates.length) {
    out.push({
      key: 'dates',
      title: noDates.length === 1 ? '1 event is live but has no dates coming up' : `${noDates.length} events are live but have no dates coming up`,
      detail: `${names(noDates)} \u00b7 add dates or end ${noDates.length === 1 ? 'it' : 'them'}.`,
    });
  }
  const drafts = rows.filter((r) => r.lifecycle === 'draft');
  if (drafts.length) {
    out.push({
      key: 'draft',
      title: drafts.length === 1 ? `${named(drafts[0], '1 event')} is still a draft` : `${drafts.length} events are still drafts`,
      detail: 'Only you see a draft. Add a date and a venue, then put it live.',
    });
  }
  return out;
}

/**
 * Events grouped by status only, never by kind (the kind is a chip per row, C3 #71):
 * current, hidden, then past (seriesLife's section: finished, nothing coming up, ended).
 */
export function groupsOf(rows: readonly P3Row[]): { on: P3Row[]; hidden: P3Row[]; finished: P3Row[] } {
  const g = { on: [] as P3Row[], hidden: [] as P3Row[], finished: [] as P3Row[] };
  for (const r of rows) (r.status.key === 'hidden' ? g.hidden : r.status.past ? g.finished : g.on).push(r);
  return g;
}

/**
 * Organiser app: one coming night per row of the Events tab and event screen, from the raw
 * home_v1 series. `end_date` (next_dates) and `home_cancelled_nights` (per series) are additive
 * server keys that may be absent: then a night ends the day it starts and no cancelled night is listed.
 */
export interface OrgNight {
  seriesId: string;
  occurrenceId: string | null;
  /** First day of the night (YYYY-MM-DD). */
  date: string;
  cancelled: boolean;
  /** Today falls on this night (a festival: on any of its days). */
  on: boolean;
}

type RawNight = { occurrence_id?: string | null; occurrence_date?: string | null; lifecycle_status?: string | null; end_date?: string | null };

export function orgNightsOf(series: { id: string; next_dates?: readonly unknown[] | null }, today: IsoDate): OrgNight[] {
  const cancelledRaw = (series as { home_cancelled_nights?: unknown }).home_cancelled_nights;
  const raw: Array<RawNight & { off: boolean }> = [
    ...((series.next_dates ?? []) as RawNight[]).map((d) => ({ ...d, off: d.lifecycle_status === 'cancelled' })),
    ...(Array.isArray(cancelledRaw) ? (cancelledRaw as RawNight[]).map((d) => ({ ...d, off: true })) : []),
  ];
  const out = new Map<string, OrgNight>();
  for (const d of raw) {
    const date = d?.occurrence_date;
    if (!date) continue;
    const end = d.end_date && d.end_date > date ? d.end_date : date;
    if (end < today) continue;
    out.set(d.occurrence_id ?? date, { seriesId: series.id, occurrenceId: d.occurrence_id ?? null, date, cancelled: d.off, on: !d.off && date <= today });
  }
  return [...out.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Last day of every night the home read lists, by occurrence id. A night not in it ends the day it starts. */
export function nightEndsOf(home: { organisers: readonly { series: readonly { next_dates?: readonly unknown[] | null }[] }[] } | null | undefined): ReadonlyMap<string, string> {
  const out = new Map<string, string>();
  for (const o of home?.organisers ?? []) {
    for (const s of o.series) {
      const off = (s as { home_cancelled_nights?: unknown }).home_cancelled_nights;
      for (const d of [...(s.next_dates ?? []), ...(Array.isArray(off) ? off : [])] as RawNight[]) {
        if (d?.occurrence_id && d.end_date) out.set(d.occurrence_id, d.end_date);
      }
    }
  }
  return out;
}

// The mockup's short row date ("Fri 8 Jan"), cut from the full words.
const DOW3 = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((n) => n.slice(0, 3));
const MON3 = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((n) => n.slice(0, 3));
/** "Fri 8 Jan"; the text itself when it is not an ISO date. */
export function orgDay(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return `${DOW3[d.getUTCDay()]} ${d.getUTCDate()} ${MON3[d.getUTCMonth()]}`;
}

/**
 * Today's sessions of a night that may run over several days: `day_offset` (additive) says which
 * day a session belongs to. Absent on a session = shown, as today.
 */
export function onDayOf<T extends { original?: unknown }>(sessions: readonly T[], dayIndex: number): T[] {
  return sessions.filter((s) => {
    const off = (s.original as { day_offset?: unknown } | null | undefined)?.day_offset;
    return typeof off !== 'number' || off === dayIndex;
  });
}

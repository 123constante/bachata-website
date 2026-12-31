/** One card: what it is about, its reads, and the ticks kept on this phone. */
import { londonDateKey, londonDaysBetweenKeys, weekdayOfKey } from '@/lib/londonDate';
import type { DateDetail } from '../shared/seriesModel';
import { fetchDateDetailBatched } from '../shared/selfServeApi';
import { timeWord } from '../p3/model/time';
import { shortLabel } from '../p3/v2/whenModel';
import { parseRead, saveStatus, type InboxCard, type InboxRow } from './inboxApi';
import { matchFlyer, sameVenue, settleDates, type FlyerFacts, type MatchDate, type MatchSeries } from './match';
import { planCancel, type CancelJob } from './cancelPlan';
import type { Scope } from './changePlan';
import { mergeNames, type FlyerName, type PeopleDraft } from './guestPlan';
import { missingDay, type Adding } from './addDatePlan';
import { planOff, type OffJob } from './pausePlan';
import { firstDate, type Fresh, type FreshFrom } from './newEventPlan';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * One card in any state, or null when it is not there. The list holds only waiting cards, so this asks the save call
 * with a version no card has: the server then writes nothing and answers with the card.
 */
export async function fetchCard(id: string): Promise<InboxCard | null> {
  if (!UUID.test(id)) return null;
  const out = await saveStatus({ id, version: -1, picked: {} }, 'ready');
  if (out.ok === false && !out.card && out.reason !== 'not_found') throw new Error('flyer inbox card failed');
  return out.card;
}

/** The dates that own their picture, with the version each was at. */
export const fetchDates = (ids: string[]): Promise<DateDetail[]> => Promise.all(ids.map((id) => fetchDateDetailBatched(id)));

// ---- kept on this phone ----------------------------------------------------------------

/** Picked instead of an event: the flyer is for one the calendar does not have. */
export const NEW = 'new';

export interface Draft {
  /** The event picked, or NEW. */
  series?: string;
  /** Which event on a flyer that shows several; -1 = ask again. */
  ev?: number;
  date?: string;
  scope?: Scope;
  /** The changes were opened from the picture card. */
  all?: boolean;
  search?: string;
  k: Record<string, boolean>;
  /** What the ticks were made for: they count for nothing else. */
  for?: string;
  /** The picture already uploaded, and the event it was uploaded for. */
  cover?: { series: string; url: string };
  /** Who the names on the flyer are. Answered once per card, for every event and date on it. */
  people?: PeopleDraft;
  /** A missing date that was asked for: the answer may be lost, or the flyer may still be open. */
  adding?: Adding;
  /** What was typed for a new event, for each event on the flyer (eventIndex). */
  fresh?: Record<string, Fresh>;
  /** This card put this event live: the done card links to it. */
  live?: { id: string; name: string; every: boolean };
}
const draftKey = (userId: string, cardId: string) => `flyer-card:${userId}:${cardId}`;
export function loadDraft(userId: string, cardId: string): Draft {
  try {
    const d = JSON.parse(sessionStorage.getItem(draftKey(userId, cardId)) ?? 'null') as Draft | null;
    if (d && typeof d.k === 'object' && d.k) return d;
  } catch { /* storage is off: start fresh */ }
  return { k: {} };
}
export function keepDraft(userId: string, cardId: string, draft: Draft | null): void {
  try {
    if (draft) sessionStorage.setItem(draftKey(userId, cardId), JSON.stringify(draft));
    else sessionStorage.removeItem(draftKey(userId, cardId));
  } catch { /* storage is off */ }
}

/** Binned in this tab: enough to show the line and to put the card back. */
export interface Binned { id: string; version: number; picked: Record<string, unknown>; day: string; name: string; title: string; picture: string | null }
interface Kept { pages: number; y: number; binned: Binned[] }
export const BINNED = 'Binned. Nothing on the calendar changed.';
export const listStore = (userId: string) => `flyer-inbox:${userId}`;
export function load(key: string): Kept {
  try {
    const kept = JSON.parse(sessionStorage.getItem(key) ?? 'null') as Kept | null;
    if (kept && Array.isArray(kept.binned)) return { pages: kept.pages || 1, y: kept.y || 0, binned: kept.binned };
  } catch { /* storage is off: start fresh */ }
  return { pages: 1, y: 0, binned: [] };
}
export const keep = (key: string, kept: Kept) => {
  try { sessionStorage.setItem(key, JSON.stringify(kept)); } catch { /* storage is off */ }
};

export const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false;
export const failed = (what: string) => (offline() ? `You are offline, so ${what}. Try again when you have signal.` : `Something went wrong, so ${what}. Try again.`);

// ---- what the card is about --------------------------------------------------------------

export interface About {
  facts: FlyerFacts;
  words: string | null;
  recurring: boolean;
  series: MatchSeries;
  /** Coming dates that are on. */
  dates: MatchDate[];
  /** null = ask which one. */
  date: MatchDate | null;
  /** The flyer did not settle the date, so it can be picked. */
  pickDate: boolean;
  /** A coming day the calendar does not have, which this flyer could add. */
  missing: string | null;
  /** Why the printed date is not used. */
  dateNote: string | null;
  /** "Friday", or null when it does not run every week. */
  weekday: string | null;
  /** "Fridays, 7pm", or null when it does not run every week. */
  usual: string | null;
  /** The flyer says things the calendar data here cannot be compared with. */
  notCompared: boolean;
  /** The same without the people. */
  restNotCompared: boolean;
  /** The people named for the whole event. */
  people: FlyerName[];
  /** The days with their own guest. `gone`: why that day is left alone. */
  nights: { date: string; id: string | null; gone: string | null; names: FlyerName[] }[];
}
/** "Every Friday", or "every date" when it does not run every week. */
export const everyWord = (about: About, monthly: boolean): string => (monthly ? null : about.weekday) ?? 'date';
/** The people the flyer names for the date this card is about. */
export const namesOn = (about: About): FlyerName[] =>
  (about.date ? mergeNames([...about.people, ...about.nights.filter((n) => n.date === about.date?.date).flatMap((n) => n.names)]) : []);
export type Stage =
  | { s: 'reading' | 'unread' | 'done' | 'binned' }
  /** `fresh`: it could be a new event, but not one that can be saved here. */
  | { s: 'later'; fresh?: boolean }
  | { s: 'new'; from: FreshFrom }
  /** Made on the create screens, not here. */
  | { s: 'create'; kind: 'monthly' | 'course' | 'festival'; facts: FlyerFacts }
  | { s: 'several'; names: string[] }
  | { s: 'ask'; why: 'unsure' | 'none' | 'gone' | 'unread'; near: MatchSeries[] }
  | { s: 'cancel'; about: About; job: CancelJob }
  | { s: 'off'; about: About; off: OffJob }
  | { s: 'event' | 'dates'; about: About };

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** The day a weekly event runs on. Monthly, every second week, different days or one date: null. */
function weeklyDay({ dates }: MatchSeries): number | null {
  const on = dates.filter((d) => !d.cancelled);
  const day = on.length > 1 ? weekdayOfKey(on[0].date) : null;
  if (day === null || on.some((d) => weekdayOfKey(d.date) !== day)) return null;
  // A cancelled week still counts, or a weekly event with a week off would look like every second week.
  const keys = [...new Set(dates.map((d) => d.date))].filter((k) => weekdayOfKey(k) === day).sort();
  return Math.min(...keys.slice(1).map((k, i) => londonDaysBetweenKeys(keys[i], k))) === 7 ? day : null;
}
/** "Sundays, 7pm" for a weekly event. No time when no one start is on most of its dates. */
export function usualWhen(series: MatchSeries): string | null {
  const day = weeklyDay(series);
  if (day === null) return null;
  const starts = series.dates.filter((d) => !d.cancelled).map((d) => d.start);
  const usual = starts.find((t) => t && starts.filter((x) => x === t).length * 2 > starts.length);
  return `${DAYS[day]}s${usual ? `, ${timeWord(usual)}` : ''}`;
}

const EMPTY: FlyerFacts = { title: null, organiser: null, venue: null, start: null, end: null, dates: [], yearGuessed: false };
/** Cancelled, moved and paused flyers are never saved as an ordinary change. A pause with its day has a card of its own. */
const isLater = (kind: string | null, pauseUntil: string | null = null) => !!kind && (/^(cancel|move)/i.test(kind) || (/^pause/i.test(kind) && !pauseUntil));
const isUrgent = (kind: string | null) => kind === 'cancelled' || kind === 'moved';
/** What a flyer for one event says happened to its date. null: neither, or something that comes later. */
function urgentKind(card: InboxCard): 'cancelled' | 'moved' | null {
  const read = parseRead(card.read);
  if (read?.events.length !== 1) return null;
  const own = read.events[0].kind;
  const kind = isUrgent(own) ? own : isLater(own) ? null : read.kind;
  return kind === 'cancelled' || kind === 'moved' ? kind : null;
}

/** The flyer's description of each event, in the order parseRead gives them. */
function wordsOf(raw: unknown, i: number): string | null {
  const events = (raw as { events?: unknown } | null)?.events;
  const e = Array.isArray(events) ? events.filter((x) => typeof x === 'object' && x !== null && !Array.isArray(x))[i] : null;
  const d = (e as { description?: unknown } | null)?.description;
  return typeof d === 'string' && d.trim() ? d.trim() : null;
}
/** The event on a flyer with several that this card is about. */
export const eventIndex = (card: InboxCard, draft: Draft): number => draft.ev ?? (typeof card.picked?.ev === 'number' ? card.picked.ev : -1);

/** Never read, or the reading failed. Its status is never changed from here: reading it again needs it as it is. */
export const isUnread = (card: InboxCard): boolean => card.status === 'failed' || card.read === null || card.read === undefined;

/** A flyer that says cancelled, moved or paused is about an event that is there already. */
export function canBeNew(card: InboxCard, draft: Draft): boolean {
  const events = parseRead(card.read)?.events ?? [];
  return !urgentKind(card) && !events[events.length > 1 ? eventIndex(card, draft) : 0]?.pauseUntil;
}

function newStage(card: InboxCard, ev: NonNullable<ReturnType<typeof parseRead>>['events'][number] | undefined, words: string | null, today: string): Stage {
  if (!ev) return { s: 'new', from: { facts: EMPTY, date: '', words: '', sessions: [], names: [], blank: true } };
  const { facts, kind, weekday, sessions } = ev;
  if (kind === 'monthly' || kind === 'course' || kind === 'festival') return { s: 'create', kind, facts };
  if (settleDates(facts, null, today).length > 1) return { s: 'later', fresh: true };
  return { s: 'new', from: {
    facts, date: firstDate(facts, kind === 'weekly', weekday, today), words: words ?? '', sessions, blank: false,
    names: mergeNames([...ev.people, ...ev.guests.flatMap((g) => g.names)]),
  } };
}

export function stageOf(card: InboxCard, all: readonly MatchSeries[], draft: Draft, now: Date): Stage {
  if (card.status === 'done' || card.status === 'binned' || card.status === 'reading') return { s: card.status };
  const today = londonDateKey(now);
  const read = parseRead(card.read);
  const urgent = urgentKind(card);
  if (read && !urgent && (isLater(read.kind, read.events.find((e) => e.pauseUntil)?.pauseUntil) || read.events.some((e) => isLater(e.kind, e.pauseUntil)))) return { s: 'later' };
  const many = !!read && read.events.length > 1;
  const i = many ? eventIndex(card, draft) : 0;
  if (read && !read.events[i]) {
    return { s: 'several', names: read.events.map((e, n) => {
      const match = matchFlyer(e.facts, all, today);
      const days = settleDates(e.facts, match.kind === 'sure' ? match.series : null, today);
      // "Every Friday from 4 September", read in December, is about Fridays, not that day.
      const day = days.length === 1 && !(e.recurring && days[0] < today) ? shortLabel(days[0])
        : days.length > 1 ? `${days.length} dates`
        : e.recurring && e.kind !== 'monthly' && e.weekday !== null ? `${DAYS[e.weekday]}s` : null;
      return [e.facts.title ?? `Event ${n + 1}`, day].filter(Boolean).join(', ');
    }) };
  }
  const ev = read?.events[i];
  const facts = ev?.facts ?? EMPTY;

  // A pick made for another event on this flyer says nothing about this one.
  const saved = typeof card.picked?.series_id === 'string' && (!many || card.picked.ev === i) ? card.picked.series_id : null;
  const mayBeNew = canBeNew(card, draft);
  if (draft.series === NEW && mayBeNew) return newStage(card, ev, wordsOf(card.read, i), today);
  const id = (draft.series === NEW ? undefined : draft.series) ?? saved;
  if (!id && (card.read === null || card.read === undefined)) return { s: 'unread' };
  const match = matchFlyer(facts, all, today);
  const series = id ? all.find((s) => s.series_id === id) : match.kind === 'sure' ? match.series : undefined;
  if (!series) {
    if (!id && read && match.kind === 'none' && mayBeNew) return newStage(card, ev, wordsOf(card.read, i), today);
    const days = settleDates(facts, null, today);
    const near = all.filter((s) => s.dates.some((d) => days.includes(d.date)) || sameVenue(facts.venue, s.venue_name) === true).slice(0, 5);
    return { s: 'ask', near, why: id ? 'gone' : !read ? 'unread' : match.kind === 'none' ? 'none' : 'unsure' };
  }
  if (urgent && ev) {
    const job = planCancel({ moved: urgent === 'moved', facts, lastDays: ev.lastDays, movedFrom: ev.movedFrom, movedTo: ev.movedTo }, series, draft.date, today);
    const day = weeklyDay(series);
    return { s: 'cancel', job, about: {
      facts, words: null, recurring: false, series, dates: series.dates.filter((d) => !d.cancelled && d.date >= today), date: job.date, pickDate: job.pick, missing: null, dateNote: null,
      weekday: day === null ? null : DAYS[day], usual: usualWhen(series), people: [], nights: [], notCompared: false, restNotCompared: false,
    } };
  }
  if (ev?.pauseUntil) {
    return { s: 'off', off: planOff(ev.pauseUntil, facts.yearGuessed || !facts.dates.length, series, today), about: {
      facts, words: null, recurring: true, series, dates: series.dates.filter((d) => !d.cancelled && d.date >= today), date: null, pickDate: false, missing: null, dateNote: null,
      weekday: null, usual: usualWhen(series), people: [], nights: [], notCompared: false, restNotCompared: false,
    } };
  }
  const days = settleDates(facts, series, today);
  const nights = (ev?.guests ?? []).map(({ date: printedDay, names }) => {
    const date = settleDates({ ...facts, dates: [printedDay] }, series, today)[0];
    const there = series.dates.filter((d) => d.date === date);
    const on = there.find((d) => !d.cancelled);
    return { date, names, id: on?.occurrence_id ?? null, gone: date < today ? 'Date passed' : on ? null : there.length ? 'Cancelled' : 'Not on the calendar' };
  });
  const guestCard = days.length > 1 && nights.length > 1;
  if (days.length > 1 && !guestCard) return { s: 'later' };

  const dates = series.dates.filter((d) => !d.cancelled && d.date >= today);
  const said = days[0] ?? null;
  const printed = said ? dates.find((d) => d.date === said) ?? null : null;
  const wanted = ev?.weekday ?? (said && ev?.recurring && ev.kind !== 'monthly' ? weekdayOfKey(said) : null);
  const next = ev?.recurring ? dates.find((d) => wanted === null || weekdayOfKey(d.date) === wanted) ?? null : null;
  const running = !!ev?.recurring && !!said && said < today;
  const dateNote = !said || printed || running ? null
    : said < today ? 'The date on this flyer has passed. Pick a coming date.'
    : series.dates.some((d) => d.date === said && d.cancelled) ? `${shortLabel(said)} is cancelled on the calendar.`
    : `${shortLabel(said)} is not on the calendar.`;
  const weekly = weeklyDay(series);
  const named = {
    facts, words: wordsOf(card.read, i), recurring: !!ev?.recurring, series, dates,
    weekday: weekly === null ? null : DAYS[weekly], usual: usualWhen(series),
    people: ev?.people ?? [], nights, notCompared: !!ev?.notCompared, restNotCompared: !!ev?.restNotCompared,
  };
  if (guestCard) return { s: 'dates', about: { ...named, date: null, pickDate: false, missing: null, dateNote: null } };
  return {
    s: 'event',
    about: {
      ...named,
      date: printed ?? dates.find((d) => d.date === draft.date) ?? next, pickDate: !printed, dateNote,
      missing: ev ? missingDay({ facts, lastDays: ev.lastDays, recurring: ev.recurring, hasPicture: !!card.image_paths?.[0] }, days, series, today, draft.adding) : null,
    },
  };
}

/** Which rows open: paused with no day, and several dates without guests, come later. */
export function canOpen(card: InboxCard, all: readonly MatchSeries[] | null, now: Date): boolean {
  if (!all || card.status === 'reading') return false;
  return stageOf(card, all, { k: {} }, now).s !== 'later';
}

/** Another open flyer for the same event that came later, among the cards this phone has loaded. */
export const newerFor = (seriesId: string, card: InboxCard, cards: readonly InboxCard[], all: readonly MatchSeries[], now: Date): boolean =>
  cards.some((c) => {
    if (c.id === card.id || c.status !== 'ready' || !(new Date(c.created_at) > new Date(card.created_at))) return false;
    const stage = stageOf(c, all, { k: {} }, now);
    return 'about' in stage && stage.about.series.series_id === seriesId;
  });

/** A row whose event was picked says so, instead of asking again. */
export function withPicked(row: InboxRow, card: InboxCard, all: readonly MatchSeries[] | null): InboxRow {
  const picked = row.tone === 'red' || row.kind === 'reading' || row.kind === 'stuck' || (parseRead(card.read)?.events.length ?? 0) > 1 ? undefined : all?.find((s) => s.series_id === card.picked?.series_id);
  return picked ? { ...row, kind: 'event', name: picked.name, what: 'You picked the event', tone: '' } : row;
}

/** What a flyer would change on an event, and the commands that change it. Pure. A price is never shown or sent. */
import { MAX_DESCRIPTION } from '../events/EditorSheet';
import type { EventWorkspace } from '../events/eventModel';
import { allItems, buildDays, parseTree, updateItem } from '../events/programmeSeriesModel';
import { DATE_NAME_MAX } from '../p3/data/dateFields';
import { timeWord } from '../p3/model/time';
import { venueName, type VenueOption } from '../shared/publicVenues';
import {
  envelope, overrideCommand, setProgramCommand, setTimeCommand, upsertCommand, type CommandEnvelope, type OverridePatch,
} from '../shared/seriesCommands';
import type { DateDetail } from '../shared/seriesModel';
import { flyerChanges, sameVenue, type FlyerFacts, type MatchSeries } from './match';

/** One date, or every week from now on. */
export type Scope = 'one' | 'every';
type RowId = 'name' | 'time' | 'venue' | 'words';
interface ChangeRow {
  id: RowId;
  title: string;
  now: string;
  flyer: string;
  /** Why it cannot be ticked here. */
  why?: string;
  /** What else ticking it does. */
  note?: string;
  /** The part of it that is changed on the event page instead. */
  elsewhere?: string;
}
export interface PlanInput {
  scope: Scope;
  facts: FlyerFacts;
  words: string | null;
  ws: EventWorkspace;
  /** The date the flyer is about, as it stands. Not needed for every week. */
  detail: DateDetail | null;
  series: MatchSeries;
  venues: VenueOption[];
}
export interface Plan {
  rows: ChangeRow[];
  venueId: string | null;
  start: string | null;
  end: string | null;
  cover: string | null;
  /** Its rule is monthly, so it is never "every Friday", also when some of its dates are a week apart. */
  monthly: boolean;
}

const END_ELSEWHERE = 'Change the end time on the event page.';
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const clock = (m: number) => { const x = ((m % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
const span = (start: string | null, end: string | null) => (start ? (end ? `${timeWord(start)} to ${timeWord(end)}` : timeWord(start)) : 'Not set');
const flat = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

/** Festivals and one-date events have no "every week". */
export const canEveryWeek = (ws: EventWorkspace): boolean =>
  !!ws.series.recurrence_rule && ws.series.format !== 'festival' && ws.series.format !== 'one_off' && !ws.series.festival_id;

/** The one session every coming date runs at. Two sessions, or a date at its own time: null, so the event page does it. */
function weeklySession(ws: EventWorkspace, series: MatchSeries) {
  const items = allItems(parseTree(ws.program));
  const only = items.length === 1 && items[0].start ? items[0] : null;
  return only && series.dates.every((d) => d.cancelled || d.start === only.start) ? only : null;
}

/** The one venue on the list the flyer can mean; null when there is none, or more than one. */
export function venueOnList(name: string | null, venues: readonly VenueOption[]): VenueOption | null {
  const same = venues.filter((v) => sameVenue(name, v.name) === true);
  const exact = same.filter((v) => flat(v.name).toLowerCase() === flat(name).toLowerCase());
  const pick = exact.length ? exact : same;
  return pick.length === 1 ? pick[0] : null;
}

export function planChanges({ scope, facts, words, ws, detail, series, venues }: PlanInput): Plan {
  const every = scope === 'every';
  const own = every ? null : detail;
  const session = weeklySession(ws, series);
  const now = {
    name: own?.titleOverride ?? ws.series.name,
    words: own?.descriptionOverride ?? ws.series.default_description,
    venueId: own?.venueId ?? ws.series.default_venue_id,
    start: every ? session?.start ?? ws.firstSessionStart?.slice(0, 5) ?? null : own?.start ?? null,
    end: every ? session?.end || null : own?.end ?? null,
    cover: own?.coverImageUrl ?? ws.series.default_cover_image_url,
  };
  const nowVenue = venueName(venues, now.venueId) ?? series.dates.find((d) => d.occurrence_id === own?.occurrenceId)?.venue_name ?? series.venue_name;
  const start = facts.start ?? now.start;
  // The same start and end is a misread, never a 24 hour night. No end on the flyer keeps the length.
  const printedEnd = facts.end && facts.end !== start ? facts.end : null;
  const kept = now.start && now.end && start ? clock(minutes(now.end) + minutes(start) - minutes(now.start)) : null;
  const end = printedEnd ?? kept;
  const venue = venueOnList(facts.venue, venues);

  const differs = flyerChanges({ ...facts, end: printedEnd }, { ...series, name: now.name, venue_name: nowVenue }, {
    occurrence_id: '', date: '', start: now.start, end: now.end, cancelled: false, venue_name: nowVenue, city: null, own_cover_url: null,
  });
  // Nothing on the calendar where the flyer says something is a difference too.
  const readable = every ? !!session : !!detail;
  const noEnd = readable && !!now.start && !now.end && !!printedEnd;
  // The server moves the end a date has and cannot give it a first one: it would say saved and keep none.
  const endStays = noEnd && !every;
  // Given an end, the server writes it on the session with the latest clock time: past midnight that is the class, not the party.
  // So a date with several sessions gets a start only, which moves them all by the same amount.
  const several = (own?.sessionCount ?? 0) > 1;
  const moves = start !== now.start;
  const otherEnd = several && !!printedEnd && printedEnd !== (moves ? kept : now.end);
  const rows: ChangeRow[] = [];
  if (differs.includes('time') || noEnd || (readable && !now.start && !!facts.start)) {
    rows.push({
      id: 'time', title: 'Time', now: span(now.start, now.end), flyer: span(start, (endStays || several) && moves ? null : end),
      ...(several ? (moves ? { note: 'All sessions on this date move by the same amount.', ...(otherEnd ? { elsewhere: END_ELSEWHERE } : null) } : { why: END_ELSEWHERE })
        : endStays && !moves ? { why: 'This date has no end time yet. Add it on the event page.' } : null),
      ...(ws.series.format === 'festival' || ws.series.festival_id ? { why: 'Festival times are not changed here.' }
        : every && !session ? { why: 'This event has more than one session, or a date at its own time.' } : null),
    });
  }
  if ((differs.includes('venue') || (!!facts.venue && !nowVenue)) && (!venue || venue.id !== now.venueId)) {
    rows.push({ id: 'venue', title: 'Venue', now: nowVenue ?? 'Not set', flyer: venue?.name ?? facts.venue ?? '', ...(venue ? null : { why: 'We cannot tell which venue on the calendar this is.' }) });
  }
  if (flat(words) && flat(words) !== flat(now.words)) {
    rows.push({ id: 'words', title: 'Description', now: flat(now.words) ? now.words ?? '' : 'No words', flyer: words ?? '', ...(flat(words).length > MAX_DESCRIPTION ? { why: 'The words are too long.' } : null) });
  }
  if (differs.includes('name')) {
    rows.push({ id: 'name', title: 'Name', now: now.name, flyer: facts.title ?? '', ...((facts.title ?? '').length > DATE_NAME_MAX ? { why: `The name is longer than ${DATE_NAME_MAX} letters.` } : null) });
  }
  return { rows, venueId: venue?.id ?? null, start, end: endStays || several ? null : end, cover: now.cover, monthly: (ws.series.recurrence_rule as { mode?: unknown } | null)?.mode === 'monthly' };
}

export interface Ticked {
  rows: ReadonlySet<RowId>;
  /** The uploaded picture; null = not ticked. */
  coverUrl: string | null;
  cityId: string | null;
  /** Every week only: the dates with their own picture that were ticked. */
  ownPictures: { id: string; version: number }[];
}

/** One save, in the order it runs. Every target is sent at the version that was on screen. */
export function commandsFor(input: PlanInput, plan: Plan, ticked: Ticked): CommandEnvelope[] {
  const { ws, detail, scope, facts, words, series } = input;
  // Only what was on screen, can be saved, and is ticked.
  const use = new Set(plan.rows.filter((r) => !r.why && ticked.rows.has(r.id)).map((r) => r.id));
  if (scope === 'one') {
    if (!detail) return [];
    const patch: OverridePatch = {
      ...(use.has('name') ? { title: facts.title } : null),
      ...(use.has('words') ? { description: words } : null),
      ...(use.has('venue') ? { venue_id: plan.venueId, city_id: ticked.cityId } : null),
      ...(ticked.coverUrl ? { cover_image_url: ticked.coverUrl } : null),
    };
    const own = Object.keys(patch).length ? [envelope(detail.occurrenceId, detail.version, overrideCommand(patch))] : [];
    // The first command moves the date to a new version, so the second goes without one: the first already checked it, in the same save.
    return use.has('time') && plan.start ? [...own, envelope(detail.occurrenceId, own.length ? null : detail.version, setTimeCommand(plan.start, plan.end))] : own;
  }
  const { id, version, name } = ws.series;
  const payload = {
    name: use.has('name') ? flat(facts.title) : name,
    ...(use.has('words') ? { default_description: (words ?? '').trim() } : null),
    ...(use.has('venue') ? { default_venue_id: plan.venueId, default_city_id: ticked.cityId } : null),
    ...(ticked.coverUrl ? { default_cover_image_url: ticked.coverUrl } : null),
  };
  const out = ticked.coverUrl ? ticked.ownPictures.map((d) => envelope(d.id, d.version, overrideCommand({ cover_image_url: ticked.coverUrl }))) : [];
  if (Object.keys(payload).length > 1 || use.has('name')) out.push(envelope(id, version, upsertCommand(payload)));
  const session = weeklySession(ws, series);
  if (use.has('time') && session && plan.start) {
    const tree = updateItem(parseTree(ws.program), session.key, { start: plan.start, end: plan.end ?? '' });
    out.push(envelope(id, version, setProgramCommand(buildDays(tree)))); // the server carries the event's version on inside one save
  }
  return out;
}

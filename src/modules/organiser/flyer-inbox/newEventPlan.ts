/** A flyer for an event the calendar does not have: what the boxes start with, what is still missing, and the commands. Pure. */
import { addDaysToKey, weekdayOfKey } from '@/lib/londonDate';
import { blankCreate, DESCRIPTION_MAX, liveBlock, savePlan, venueOf, withFirstDate, type CreateDraft, type CreateVenue } from '../p3/new/model';
import type { WhoPage } from '../p3/new/WhoIsItFor';
import { TYPE_LABEL, type SessionType } from '../shared/programmeModel';
import type { VenueOption } from '../shared/publicVenues';
import { envelope, type CommandEnvelope } from '../shared/seriesCommands';
import { addKey } from './addDatePlan';
import { nameKey, whoIs, type FlyerName, type Found, type GuestView, type PeopleDraft, type Who } from './guestPlan';
import { sameVenue, settleDates, type FlyerFacts } from './match';

/** What was typed or picked, kept on this phone. A missing key means the value read from the flyer. */
export interface Fresh {
  name?: string;
  date?: string;
  freq?: 'one' | 'every';
  start?: string;
  end?: string;
  venue?: CreateVenue;
  /** Change was tapped: the list is open until a venue is picked. */
  venuePick?: boolean;
  words?: string;
  organiser?: string;
  /** Every organiser is listed, with a search box. */
  all?: boolean;
  search?: string;
}
/** What the flyer gives a new event. */
export interface FreshFrom {
  facts: FlyerFacts;
  /** The first date to offer, or ''. */
  date: string;
  words: string;
  /** The kinds of session named on the flyer. */
  sessions: string[];
  names: FlyerName[];
  /** Nothing could be read, so the boxes are empty. */
  blank: boolean;
}

/** A weekly flyer from a while ago is about the next week to come. */
export function firstDate(facts: FlyerFacts, weekly: boolean, weekday: number | null, today: string): string {
  const said = settleDates(facts, null, today)[0] ?? '';
  const day = weekday ?? (said ? weekdayOfKey(said) : null);
  if (!weekly || day === null || said >= today) return said;
  return addDaysToKey(today, (day - weekdayOfKey(today) + 7) % 7);
}

export interface NewView {
  name: string;
  date: string;
  start: string;
  end: string;
  words: string;
  venue: CreateVenue | null;
  /** The venue list is open. */
  choosing: boolean;
  /** Venues that could be the one on the flyer. */
  venues: CreateVenue[];
  organiser: WhoPage | null;
  /** Organisers that could be the one on the flyer, the picked one with them. */
  organisers: WhoPage[];
  guests: GuestView;
  /** The people who go in the programme. */
  who: Who[];
  past: boolean;
  /** Why Go live is off. The organiser is said on the button. */
  why?: string;
  /** What the boxes on the card still need: the organiser and guests are asked on their own screen. */
  cardWhy?: string;
}

/** Everyone in one session: the server takes 12. */
const PEOPLE_MAX = 12;
const NEAR = 5;

function guestsOf(names: readonly FlyerName[], found: Record<string, Found> | null, failed: boolean, d: PeopleDraft) {
  const all = names.map((n) => whoIs(n, found?.[nameKey(n.name)], d));
  const lookup = found || !names.length ? 'ok' as const : failed ? 'failed' as const : 'asking' as const;
  const who = all.filter((w) => !w.skipped);
  const why = lookup === 'failed' ? 'Look the names up again first.'
    : lookup === 'asking' ? 'Looking up the names.'
    : who.find((w) => w.need)?.need ?? (who.length > PEOPLE_MAX ? `Leave some guests out: ${PEOPLE_MAX} at most.` : undefined);
  const guests: GuestView = { rows: [], who: all.filter((w) => lookup !== 'ok' || w.skipped || w.chosen || !w.person || w.asksRole), lookup, why };
  return { guests, who };
}

export interface NewInput {
  fresh: Fresh;
  from: FreshFrom;
  venues: readonly VenueOption[] | undefined;
  pages: readonly WhoPage[] | undefined;
  found: Record<string, Found> | null;
  lookupFailed: boolean;
  people: PeopleDraft;
  hasPicture: boolean;
  today: string;
}

export function newView({ fresh, from, venues, pages, found, lookupFailed, people, hasPicture, today }: NewInput): NewView {
  const { facts } = from;
  const name = fresh.name ?? facts.title ?? '', date = fresh.date ?? from.date;
  const start = fresh.start ?? facts.start ?? '', end = fresh.end ?? facts.end ?? '';
  const words = fresh.words ?? from.words;
  const near = (venues ?? []).filter((v) => sameVenue(facts.venue, v.name) === true).map(venueOf);
  const venue = fresh.venue ?? (near.length === 1 ? near[0] : null);
  const choosing = !venue || !!fresh.venuePick;

  const live = (pages ?? []).filter((p) => p.live);
  const said = nameKey(facts.organiser ?? '');
  const exact = said ? live.filter((p) => nameKey(p.name) === said) : [];
  // Two pages with the same name: nobody can be sure, so none is picked.
  const organiser = (fresh.organiser ? live.find((p) => p.id === fresh.organiser) : exact.length === 1 ? exact[0] : undefined) ?? null;
  const alike = live.filter((p) => exact.includes(p) || sameVenue(facts.organiser, p.name) === true).slice(0, NEAR);

  const { guests, who } = guestsOf(from.names, found, lookupFailed, people);
  const past = !!date && date < today;
  const missing = [
    !name.trim() && 'name', !date && 'date', !start && 'time', !end && 'end time', choosing ? 'venue' : venue?.cityName ? false : 'a venue with a city',
    !fresh.freq && 'one date or every week', !hasPicture && 'a flyer picture',
  ].filter(Boolean);
  const view: NewView = {
    name, date, start, end, words, venue, choosing, venues: near.slice(0, NEAR), organiser,
    organisers: organiser && !alike.includes(organiser) ? [organiser, ...alike] : alike, guests, who, past,
  };
  const boxes = past ? 'Pick a coming date first.' : missing.length ? `Still needed: ${missing.join(', ')}.`
    : words.trim().length > DESCRIPTION_MAX ? `Keep the description to ${DESCRIPTION_MAX} letters or fewer.` : undefined;
  const blocked = boxes ? undefined : liveBlock(draftOf('', view, fresh.freq ?? 'one', from.sessions, new Map()), today, true, undefined, true) ?? undefined;
  return { ...view, why: boxes ?? guests.why ?? blocked, cardWhy: boxes ?? blocked };
}

/** One session, start to end. A class only when nothing on the flyer says party. */
function sessionType(said: readonly string[], who: readonly Who[]): SessionType {
  if (said.some((t) => /party|social/i.test(t))) return 'party';
  if (said.some((t) => /class|workshop/i.test(t))) return 'class';
  return who.length > 0 && who.every((w) => w.role === 'teaching') ? 'class' : 'party';
}

function draftOf(seriesId: string, v: NewView, freq: 'one' | 'every', sessions: readonly string[], ids: ReadonlyMap<string, string>): CreateDraft {
  const type = sessionType(sessions, v.who);
  const people = v.who.flatMap((w) => { const id = ids.get(w.key) ?? w.person?.id; return id && w.role && w.person ? [{ profileId: id, name: w.person.name, role: w.role }] : []; });
  return withFirstDate({
    ...blankCreate(freq === 'every' ? 'weekly' : 'one_date', seriesId), name: v.name.trim(), venue: v.venue, description: v.words, pay: ['door'],
    sessions: [{ type, title: TYPE_LABEL[type] ?? type, start: v.start, end: v.end, levels: [], roomId: null, people }],
  }, v.date);
}

// Made from the card, so any phone asks for the same event with the same keys, and never for a second one.
const EVENT_OF = '5b0c8f1e-7a43-4d29-9e61-c2d47f80a3b5', STEP_OF = 'e19d3a72-06cf-4b58-8f14-7da25c9b6e03';
const asUuid = (id: string) => `${id.slice(0, 14)}4${id.slice(15, 19)}8${id.slice(20)}`;
export const newSeriesIdFor = (cardId: string): string => asUuid(addKey(cardId, EVENT_OF, '0'));
const STEP: Record<string, string> = { create: '1', cover: '2', repeat: '3', sessions: '4', live: '5' };

export interface NewSave { view: NewView; freq: 'one' | 'every'; sessions: string[] }
/** Create, picture, weekly rule, programme, live: one list, saved all or nothing. [] when something is still missing. */
export function newCommands(cardId: string, { view, freq, sessions }: NewSave, ids: ReadonlyMap<string, string>, at: { coverUrl: string; cityId: string; today: string }): CommandEnvelope[] {
  if (!view.organiser) return [];
  const seriesId = newSeriesIdFor(cardId);
  const steps = savePlan(draftOf(seriesId, view, freq, sessions, ids), { organiserId: view.organiser.id, today: at.today, hasCover: true, coverUrl: at.coverUrl, cityId: at.cityId, goLive: true });
  // No version: the event is not there yet, and the server hands each new one to the next command.
  return steps.flatMap(({ key, command }) => (command ? [envelope(seriesId, null, command, asUuid(addKey(cardId, STEP_OF, STEP[key] ?? '9')))] : []));
}

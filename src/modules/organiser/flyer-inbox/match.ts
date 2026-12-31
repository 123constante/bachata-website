/**
 * Which event a flyer is for, and what differs. Pure. Written against the live shape of
 * flyer_inbox_match_v1. Rule: an unsure match picks nothing.
 */
import { addDaysToKey, isRealDateKey } from '@/lib/londonDate';

export interface MatchDate {
  occurrence_id: string;
  date: string;
  start: string | null;
  end: string | null;
  cancelled: boolean;
  venue_name: string | null;
  city: string | null;
  own_cover_url: string | null;
}
export interface MatchSeries {
  series_id: string;
  name: string;
  status: string;
  organisers: string[];
  venue_name: string | null;
  city: string | null;
  dates: MatchDate[];
}

/** What the flyer says, with everything that could not be read as null or empty. */
export interface FlyerFacts {
  title: string | null;
  organiser: string | null;
  venue: string | null;
  start: string | null;
  end: string | null;
  /** Days printed on the flyer, in order. A range (a festival) gives its first day. */
  dates: string[];
  /** The year was a guess, so the same day next year or last year may be meant. */
  yearGuessed: boolean;
}

export type Match = { kind: 'sure'; series: MatchSeries } | { kind: 'unsure' } | { kind: 'none' };

/** "The Sample Hall & Bar!" and "sample hall and bar" are the same words. */
const words = (s: string | null | undefined): string[] =>
  (s ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/&/g, ' and ').replace(/['\u2018\u2019]/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w && w !== 'the' && w !== 'presents');

const sameWords = (a: readonly string[], b: readonly string[]) => a.length > 0 && a.join(' ') === b.join(' ');
const within = (small: readonly string[], big: readonly string[]) => small.length > 0 && small.every((w) => big.includes(w));

/** true = the same place, false = another place, null = one of them is not known. */
export function sameVenue(a: string | null, b: string | null): boolean | null {
  const x = words(a), y = words(b);
  if (!x.length || !y.length) return null;
  if (sameWords(x, y)) return true;
  // "Sample Hall" and "Sample Hall, London" are one place; a single shared word is not enough to say so.
  const [small, big] = x.length <= y.length ? [x, y] : [y, x];
  return small.length >= 2 && within(small, big);
}

const NUMBER_WORDS = new Set('one two three four five six seven eight nine ten eleven twelve first second third fourth fifth sixth seventh eighth ninth tenth'.split(' '));
const isNumberWord = (w: string) => /^\d+(st|nd|rd|th)?$/.test(w) || NUMBER_WORDS.has(w);
const isYear = (w: string) => /^20\d\d$/.test(w);

// A day or a clock time written in a name says when, not which edition. "3rd Friday" has no month, so it stays.
// "mar" is not read before a number ("Sol y Mar 3"). LABEL keeps the 4 in "Edition 4 May 2027".
const LABEL = String.raw`(\b(?:edition|ed|vol|volume|part|pt|no|number|chapter|season|round)[\s.:]*|#\s*)?`;
const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|march|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const DAY = String.raw`\d{1,2}(?:st|nd|rd|th)?`;
const YEAR = String.raw`(?:,?\s*20\d\d)?\b`;
const CLOCK = String.raw`\d{1,2}(?:[:.]\d\d)?`;
const WRITTEN_WHEN = [
  String.raw`\b(?:${DAY}(?:-|\s+to\s+|\s+and\s+|\s*&\s*))?${DAY}\s*(?:of\s+)?(?:${MONTH}|mar)\b\.?${YEAR}`,
  String.raw`\b${MONTH}\.?\s+${DAY}\b(?!\s+(?:mon|tue|wed|thu|fri|sat|sun))${YEAR}`,
  String.raw`\b20\d\d-\d\d-\d\d\b`,
  String.raw`\b\d{1,2}/\d{1,2}(?:/\d{2,4})?\b`,
  String.raw`\b\d{1,2}\.\d{1,2}\.\d{2,4}\b`,
  String.raw`\b(?:${CLOCK}-)?${CLOCK}\s*[ap]m\b`,
  String.raw`\b\d{1,2}:\d\d\b`,
].map((when) => new RegExp(LABEL + when, 'gi'));
const nameWords = (s: string | null) =>
  words(WRITTEN_WHEN.reduce((t, re) => t.replace(re, (all: string, label?: string) => (label ? all : ' ')), s ?? ''));

/** "Edition 4" is not "Edition 3". A name with no number says nothing either way. */
function numbersDiffer(a: string | null, b: string | null): boolean {
  const x = nameWords(a), y = nameWords(b);
  const nx = new Set(x.filter(isNumberWord)), ny = new Set(y.filter(isNumberWord));
  if (nx.size && ny.size && (nx.size !== ny.size || [...nx].some((w) => !ny.has(w)))) return true;
  // "Festival 19 December 2027" is still not "Festival 2026".
  const otherYear = (bare: string[], full: string[]) =>
    bare.some(isYear) && full.some(isYear) && !bare.some((w) => isYear(w) && full.includes(w));
  return otherYear(x, words(b)) || otherYear(y, words(a));
}

const WEEKDAY = /^(mon|tue|wed|thu|fri|sat|sun)(?:s|nes|rs|r|ur)?(?:days?)?$/;
const MONTH_WORD = new RegExp(`^${MONTH}$`);
const TIME_WORD = /^(?:\d{1,4}[ap]m|morning|midday|afternoon|evening|midnight)$/;
/** The words of a name that only say when: "Fridays" and "Fri" are the same one. */
const whenWord = (w: string): string | null =>
  WEEKDAY.exec(w)?.[1] ?? (MONTH_WORD.test(w) ? w.slice(0, 3) : TIME_WORD.test(w) ? w : null);
const whenWords = (all: readonly string[]) => new Set(all.flatMap((w) => whenWord(w) ?? []));

/** "Bachata Fridays" is not "Bachata Saturdays". A name that says nothing about when, or only more of it, is not against the other. */
function whenDiffers(a: readonly string[], b: readonly string[]): boolean {
  const x = whenWords(a), y = whenWords(b);
  return [...x].some((w) => !y.has(w)) && [...y].some((w) => !x.has(w));
}

/** Words that say what kind of night it is, not which one. */
const KIND_WORDS = new Set('a and at in of on with bachata salsa kizomba latin dance dancing social socials party parties night nights class classes club event weekly monthly'.split(' '));
/** "Moonlight Social" and "Sunday Social" share only the kind of night, and each has a word of its own: nothing alike. */
function onlyKindShared(a: readonly string[], b: readonly string[]): boolean {
  const plain = (w: string) => KIND_WORDS.has(w) || whenWord(w) !== null;
  return a.every((w) => !b.includes(w) || plain(w)) && a.some((w) => !b.includes(w) && !plain(w)) && b.some((w) => !a.includes(w));
}

/** 0 to 1: how much of the two names is shared. A word many events use ("bachata") counts for little. */
function nameScore(a: readonly string[], b: readonly string[], weight: (w: string) => number): number {
  const x = new Set(a), y = new Set(b);
  const sum = (s: Iterable<string>) => [...s].reduce((n, w) => n + weight(w), 0);
  const total = sum(x) + sum(y);
  return total ? (2 * sum([...x].filter((w) => y.has(w)))) / total : 0;
}

const yearOff = (key: string, by: number) => `${Number(key.slice(0, 4)) + by}${key.slice(4)}`;

/** The flyer's days, with a guessed year put right: the calendar's own day wins, then the next one to come. */
export function settleDates(facts: FlyerFacts, series: MatchSeries | null, today: string): string[] {
  if (!facts.yearGuessed) return facts.dates;
  const has = (d: string) => !!series?.dates.some((x) => x.date === d);
  return facts.dates.map((d) => {
    const near = [d, yearOff(d, 1), yearOff(d, -1)].filter(isRealDateKey);
    const known = near.find(has);
    if (known) return known;
    const next = yearOff(d, 1);
    return d < addDaysToKey(today, -180) && isRealDateKey(next) ? next : d;
  });
}

export function matchFlyer(facts: FlyerFacts, all: readonly MatchSeries[], today: string): Match {
  const title = words(facts.title);
  const uses = new Map<string, number>();
  for (const s of all) for (const w of new Set(words(s.name))) uses.set(w, (uses.get(w) ?? 0) + 1);
  const weight = (w: string) => 1 / Math.sqrt(uses.get(w) ?? 1);

  const scored = all.map((series) => {
    const name = words(series.name);
    const exact = sameWords(title, name);
    const score = exact ? 1 : numbersDiffer(facts.title, series.name) || onlyKindShared(nameWords(facts.title), nameWords(series.name)) ? 0 : nameScore(nameWords(facts.title), nameWords(series.name), weight);
    const days = settleDates(facts, series, today);
    const day = series.dates.find((d) => days.includes(d.date));
    const venue = sameVenue(facts.venue, day?.venue_name ?? series.venue_name);
    const organiser = series.organisers.some((o) => {
      const x = words(facts.organiser), y = words(o);
      return sameWords(x, y) || (x.length >= 2 && within(x, y)) || (y.length >= 2 && within(y, x));
    });
    const proofs = [!!day, venue === true, organiser].filter(Boolean).length;
    // Sure needs the same name with nothing against it, or a close name with two other facts behind it.
    const otherOrganiser = words(facts.organiser).length > 0 && series.organisers.length > 0 && !organiser;
    const sure = exact ? !!day || venue === true || (venue === null && !otherOrganiser) : score >= 0.6 && proofs >= 2 && !whenDiffers(title, name);
    const maybe = score >= 0.45 || (!!day && venue === true) || (!!day && organiser);
    return { series, exact, sure, maybe, rank: score + proofs * 0.25 };
  });

  const sure = scored.filter((s) => s.sure).sort((a, b) => b.rank - a.rank);
  if (sure.length === 1 || (sure.length > 1 && sure[0].rank - sure[1].rank >= 0.25)) {
    const best = sure[0];
    // Another event that fits as well means nobody can be sure.
    const rival = scored.some((s) => s !== best && s.maybe && s.rank > best.rank - 0.1);
    if (!rival) return { kind: 'sure', series: best.series };
  }
  // With no name on the flyer it cannot be called a new event either.
  return sure.length || !title.length || scored.some((s) => s.maybe) ? { kind: 'unsure' } : { kind: 'none' };
}

export type ChangedField = 'time' | 'venue' | 'name';

/** Only what the calendar data can show: a fact missing on either side is never a difference. */
export function flyerChanges(facts: FlyerFacts, series: MatchSeries, day: MatchDate): ChangedField[] {
  const out: ChangedField[] = [];
  const differs = (a: string | null, b: string | null) => !!a && !!b && a !== b;
  if (differs(facts.start, day.start) || differs(facts.end, day.end)) out.push('time');
  if (sameVenue(facts.venue, day.venue_name ?? series.venue_name) === false) out.push('venue');
  const title = words(facts.title);
  if (title.length && !sameWords(title, words(series.name))) out.push('name');
  return out;
}

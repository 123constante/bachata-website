import { supabase } from '@/integrations/supabase/client';
import { weekdayOfKey, addDaysToKey } from '@/lib/londonDate';
import { parseFlyerRead, type FlyerRead } from '../p3/new/flyerReadShape';
import { flyerToDraft } from '../p3/new/flyerToDraft';
import { asFlyerRead } from '../p3/new/linkRead';
import { browserFlyerDeps, toBase64 } from '../p3/new/useFlyerRead';
import type { VenueOption } from '../shared/publicVenues';
import type { Answers } from './answers';
import type { PageRow } from './publishModel';
import { web } from './screens';
import type { Found, Stop } from './step';

/**
 * One flyer photo or one link -> the reading functions -> what it fills in, or why not. Both functions need a signed-in
 * person; the server decides who may read and how often. Nothing is saved here.
 */

export type ReadResult = ({ kind: 'found' } & Found) | ({ kind: 'stopped'; stop: Exclude<Stop, ''> } & Found) | { kind: 'signin' };
type Raw = Record<string, unknown>;
export interface Answer { status: number | null; body: unknown }

const NONE: Found = { fill: {}, oldDates: false };
const isObj = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Every refusal word of both functions -> the drawn state. A word that is not here (busy: the last read is still going;
 * a fault at the reader) is the error state, whose button tries again.
 */
const REFUSALS: Record<string, Exclude<Stop, ''>> = {
  daily_limit: 'limit', attempts_limit: 'limit',
  not_organiser: 'refused', not_allowed: 'refused', email_not_verified: 'refused', pot_empty: 'refused', switched_off: 'refused',
  monthly_budget: 'refused', link_only: 'refused', invalid_event_link: 'refused', event_link_too_long: 'refused', llm_refused: 'refused',
  bad_image: 'blurry', read_failed: 'blurry', flyer_image_too_large: 'blurry', no_fields_extracted: 'nothing',
  busy: 'err',
};
const word = (b: Raw): string => [b.error, b.reason, b.code].find((x): x is string => typeof x === 'string') ?? '';

/** null = a good answer, to be read further. */
export function refusalOf({ status, body }: Answer): Exclude<Stop, ''> | 'signin' | null {
  if (status === null) return 'err';
  const b = isObj(body) ? body : {};
  const w = word(b);
  if (Object.hasOwn(REFUSALS, w)) return REFUSALS[w];
  if (status === 401 || w === 'unauthorised') return 'signin';
  return status >= 200 && status < 300 && !w && b.ok !== false ? null : 'err';
}

const mondayFirst = (sundayFirst: number) => (sundayFirst + 6) % 7;
const GAPS: Record<number, string> = { 7: 'Every week', 14: 'Every 2 weeks', 28: 'Every 4 weeks' };

/** The days and dates of a read. A date that is over is left out, and so is a list that has begun: how many are left is not on the flyer. */
function whenOf(read: FlyerRead, today: string): { fill: Partial<Answers>; oldDates: boolean } {
  const dates = [...new Set(read.dates.map((d) => d.date_start).filter((d): d is string => !!d))].sort();
  const oldDates = dates.some((d) => d < today);
  const said = read.dates.map((d) => d.weekday_printed).filter((d): d is number => d !== null);
  const text = read.dates.map((d) => d.recurrence_text ?? '').join(' ').toLowerCase();
  const often = /fortnight|(every|each) (2|two|other|second) ?weeks?|every other/.test(text) ? 'Every 2 weeks' : /(every|each) (4|four) ?weeks/.test(text) ? 'Every 4 weeks' : 'Every week';
  const days = [...new Set((said.length ? said : dates.map(weekdayOfKey)).map(mondayFirst))].sort();
  const base = { days, often };
  if (oldDates || !dates.length) return { fill: base, oldDates };
  if (dates.length === 1) return { fill: { ...base, start: dates[0], days: [...new Set([...days, mondayFirst(weekdayOfKey(dates[0]))])].sort() }, oldDates };
  const step = [7, 14, 28].find((n) => dates.every((d, i) => i === 0 || d === addDaysToKey(dates[i - 1], n)));
  const list = dates.slice(0, 16);
  if (step) return { fill: { days: [mondayFirst(weekdayOfKey(dates[0]))], often: GAPS[step], n: list.length, start: dates[0] }, oldDates };
  return { fill: { often: 'Dates I pick', picked: list }, oldDates };
}

/** What a read fills in. `link`: a page's own address or ticket link; a flyer's comes only from its QR code. */
function answersOf(read: FlyerRead, venues: readonly VenueOption[], today: string, link: string | null): Found & { stop: Stop } {
  const { draft, venueSaid } = flyerToDraft(read, venues, today);
  const { fill, oldDates } = whenOf(read, today);
  const row = draft.prices[0];
  const amt = row?.currency === 'GBP' && Number(row.price) >= 1 && Number(row.price) <= 1000 ? row.price : '';
  const all: Partial<Answers> = {
    name: draft.name.slice(0, 80), ...fill, t1s: read.start_time ?? '', t1e: read.end_time ?? '',
    venue: draft.venue?.name ?? '', venueId: draft.venue?.id ?? '', vname: draft.venue ? '' : (venueSaid ?? '').slice(0, 80), amt,
    ...(link && web(link) && link.length <= 200 ? { link, pay: ['Booking link'] } : {}),
  };
  const got = Object.fromEntries(Object.entries(all).filter(([, x]) => (Array.isArray(x) ? x.length : x))) as Partial<Answers>;
  const some = !!(got.name || got.days || got.picked || got.t1s || got.venue || got.vname || got.amt);
  const stop: Stop = !some ? 'nothing' : read.kind === 'not_enough' ? 'blurry' : read.kind === 'course' ? '' : 'notcourse';
  return { fill: got, oldDates, stop };
}

const done = ({ stop, ...f }: Found & { stop: Stop }): ReadResult => (stop ? { kind: 'stopped', stop, ...f } : { kind: 'found', ...f });
const refused = (r: Exclude<Stop, ''> | 'signin'): ReadResult => (r === 'signin' ? { kind: 'signin' } : { kind: 'stopped', stop: r, ...NONE });

export function flyerResult(got: Answer, venues: readonly VenueOption[], today: string): ReadResult {
  const no = refusalOf(got);
  if (no) return refused(no);
  const read = parseFlyerRead((got.body as Raw | null)?.read);
  if (!read) return refused('blurry');
  const out = answersOf(read, venues, today, null);
  return done(out.stop === 'nothing' ? { ...out, stop: 'blurry' } : out);
}

export function linkResult(got: Answer, url: string, venues: readonly VenueOption[], today: string): ReadResult {
  const no = refusalOf(got);
  if (no) return refused(no);
  const parsed = (got.body as Raw | null)?.parsed;
  if (!isObj(parsed)) return refused('err');
  // a venue the function matched itself is that one
  const known = venues.find((v) => v.id === parsed.venue_id);
  const said = typeof parsed.venue_name === 'string' ? parsed.venue_name.trim() : '';
  const read = asFlyerRead(parsed, known?.name ?? (said || null));
  const ticket = safeLink(read.ticket_url_visible ?? '');
  const out = answersOf(read, known ? [known] : venues, today, ticket || safeLink(url));
  const n = isObj(parsed.recurrence) ? parsed.recurrence.session_count : null;
  if (!out.oldDates && !out.fill.n && !out.fill.picked && typeof n === 'number' && Number.isInteger(n) && n >= 2 && n <= 16) out.fill.n = n;
  const desc = typeof parsed.description === 'string' ? parsed.description.replace(/<[^>]*>/g, ' ').trim().slice(0, 600) : '';
  if (desc) out.fill.desc = desc;
  return done(out);
}

/** A link someone else wrote (a QR code, a web page): https to a named site, no sign-in details in it; else ''. */
export function safeLink(raw: string): string {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return ''; }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return '';
  return web(u.href) && u.href.length <= 200 ? u.href : '';
}

/** What the person pasted, as an address the reader takes. */
export const fullLink = (typed: string): string => (/^https?:\/\//i.test(typed.trim()) ? typed.trim() : `https://${typed.trim()}`);

export async function postFlyer(photo: Blob, today: string, signal: AbortSignal): Promise<Answer> {
  const token = await browserFlyerDeps.token().catch(() => null);
  if (!token) return { status: 401, body: null };
  return browserFlyerDeps.post({ image_base64: await toBase64(photo), media_type: photo.type, today }, token, signal);
}

/** A person with no page may send the link and nothing else. */
export async function postLink(url: string, signal: AbortSignal): Promise<Answer> {
  const token = await browserFlyerDeps.token().catch(() => null);
  if (!token) return { status: 401, body: null };
  try {
    const { data, error } = await supabase.functions.invoke('event-smart-import', { body: { event_link: url }, headers: { Authorization: `Bearer ${token}` }, signal } as never);
    if (!error) return { status: 200, body: data };
    const ctx = (error as { context?: unknown }).context;
    return ctx instanceof Response ? { status: ctx.status, body: await ctx.json().catch(() => null) } : { status: null, body: null };
  } catch {
    return { status: null, body: null };
  }
}

/** Not in the generated types yet (a bot refreshes them; never by hand). */
type UntypedRpc = { rpc(fn: string): PromiseLike<{ data: unknown; error: { message: string } | null }> };

/** Who may read, and the pages the person runs. */
export interface CourseState { readsOn: boolean; pages: number; list: PageRow[] }
export async function loadCourseState(): Promise<CourseState> {
  const { data, error } = await (supabase as unknown as UntypedRpc).rpc('course_everyone_state_v1');
  if (error) throw error;
  const b = data;
  if (!isObj(b) || b.ok !== true) throw new Error('course_everyone_state_v1: no answer');
  const list = (Array.isArray(b.pages) ? b.pages : []).filter(isObj)
    .map((x) => ({ id: String(x.id ?? ''), name: String(x.name ?? ''), slug: String(x.slug ?? ''), live: x.live === true }));
  return { readsOn: b.reads_on === true, pages: list.length, list };
}

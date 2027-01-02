import { londonTodayKey } from '@/lib/londonDate';
import { BLANK, isBlank, type Answers, type Changed, type Venue } from './answers';
import { NO_PUB, type Live, type Pub, type Todo } from './publishModel';
import { KEYS, LINES, WHY, classes, gaps } from './screens';

/**
 * The rules of adding a course: which screen comes next and what each tap does to the answers. Pure: no network, no
 * storage. Back is one screen; what a flyer or a link gives fills only empty answers.
 */

/** Why a read gave no course: '' = none has failed. 'err' = try again; the others open typing. */
export type Stop = '' | 'refused' | 'limit' | 'notcourse' | 'blurry' | 'nothing' | 'err';
export type From = '' | 'flyer' | 'link';

/** Everything kept on this phone. It has no owner; `key` is one per course, so publishing twice makes one. */
export interface CourseDraft {
  v: 1; key: string; s: string; hist: string[]; a: Answers; chain: boolean; from: From;
  /** What the last read filled in, so "Try another" takes back only that. */
  filled: Partial<Answers>;
  stop: Stop;
  /** The dates on what was read are over: left out, and said so on the days screen. */
  oldDates: boolean;
  /** The email a code went to: a reload shows the code box, never a second email. */
  sentTo: string;
  /** Which picture is the course photo. A flyer picked later never replaces the person's own. */
  photoFrom: '' | 'flyer' | 'own';
  /** How far publishing this course has come. */
  pub: Pub;
  /** The course that went live last. It is done: the rest of this draft is already the next course. */
  live: Live | null;
}
export interface View { d: CourseDraft; sheet: string; one: string }
export interface Found { fill: Partial<Answers>; oldDates: boolean }

/** The screens this part of the journey has. */
export const SCREEN_IDS = ['type', 'start', 'gate', 'gcode', 'read', 'check', 'name', 'first', 'many', 'venue', 'addvenue', 'price', 'pay', 'photo', 'drafts',
  'email', 'code', 'page', 'match', 'waiting', 'pic', 'pick', 'live', 'seepage', 'edit', 'events', 'level', 'teacher'];
/** These show the course that is live, never the one being made. */
export const LIVE_IDS = ['live', 'seepage', 'edit', 'events', 'level', 'teacher'];
const READING = ['read', 'gate', 'gcode'];
/** Left for good once answered: Back goes past them. */
const PASSING = [...READING, 'email', 'code'];
const HIST_MAX = 60;
/** What the name box takes. */
const NAME_MAX = 80;
/** The flyer's name was longer than the box, and the cut one is still there. */
export const nameCut = (d: CourseDraft): boolean => (d.filled.name?.length ?? 0) > NAME_MAX && d.filled.name?.slice(0, NAME_MAX) === d.a.name;

const newKey = (): string => {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
export const newDraft = (): CourseDraft => ({ v: 1, key: newKey(), s: 'type', hist: [], a: BLANK, chain: false, from: '', filled: {}, stop: '', oldDates: false, sentTo: '', photoFrom: '', pub: NO_PUB, live: null });
/** The next course: a new key and no answers. What went live stays. */
const fresh = (d: CourseDraft): CourseDraft => ({ ...newDraft(), live: d.live });
/** The answers on screen: the live course's on its own screens. */
export const shown = (d: CourseDraft): Answers => (d.live && LIVE_IDS.includes(d.s) ? d.live.a : d.a);

/** "Yes, book first" that nobody tapped: this page used to pick it itself. A tap leaves `book` in `filled`. */
const oldPick = (d: CourseDraft): boolean => d.a.book === 'Yes, book first' && !('book' in d.filled);
/** Nothing typed, picked or read yet: there is nothing to carry on with. The email and searches do not count. */
export const isEmpty = (d: CourseDraft): boolean =>
  (Object.keys(BLANK) as (keyof Answers)[]).every((k) => ['me', 'code', 'q', 'out'].includes(k) || isBlank(d.a, k) || (k === 'book' && oldPick(d))) && !Object.keys(d.a.out).length;

/** A class on a day that is over. */
export const isPast = (a: Answers, today = londonTodayKey()): boolean => {
  const list = classes(a);
  return list.length ? list.some((c) => c.at < today) : a.often !== 'Dates I pick' && !!a.start && a.start < today;
};

const SCREEN_OF: Record<string, string> = { link: 'pay' };
const screenOf = (k: string) => SCREEN_OF[k] ?? k;
const WHEN_KEYS = ['days', 'often', 'n', 'start', 'picked'] as const;

/** Only empty answers are filled. The days, how often, how many and the dates go together: one of them typed keeps them all. */
export function fillEmpty(a: Answers, fill: Partial<Answers>): Partial<Answers> {
  const typedWhen = WHEN_KEYS.some((k) => !isBlank(a, k));
  const keep = (k: keyof Answers) => fill[k] !== undefined && isBlank(a, k)
    && !(typedWhen && (WHEN_KEYS as readonly string[]).includes(k))
    && !(k === 'venueId' && a.venue) && !((k === 'amt') && a.free)
    && !Object.values(a.out).some((left) => k in left.data);
  return Object.fromEntries((Object.keys(fill) as (keyof Answers)[]).filter(keep).map((k) => [k, fill[k]]));
}

/** Takes back what the read filled in and nobody has changed since. */
function takeBack(d: CourseDraft): CourseDraft {
  const was = { ...d.filled, ...(d.filled.name ? { name: d.filled.name.slice(0, NAME_MAX) } : {}) };
  const same = (k: keyof Answers) => isBlank(d.a, k) || JSON.stringify(was[k]) === JSON.stringify(d.a[k]);
  // One line of the check page is one answer: a line with anything changed in it stays whole.
  // `often` sits on two lines, so every line that holds a key has to be unchanged.
  const linesOf = (k: keyof Answers) => [k, ...Object.values(KEYS).filter((keys) => keys.includes(k)).flat()];
  const own = (k: keyof Answers) => k === 'photo' && d.photoFrom === 'own';
  const free = (k: keyof Answers) => linesOf(k).every(same);
  // The dates go with `often`: keeping one and taking the other would leave a list with no dates in it.
  const held = (k: keyof Answers) => ['n', 'start', 'picked'].includes(k) && !free('often');
  const clear = Object.fromEntries((Object.keys(d.filled) as (keyof Answers)[]).filter((k) => !own(k) && !held(k) && free(k)).map((k) => [k, BLANK[k]])) as Partial<Answers>;
  // An answer left out with its tick was the read's too: it does not come back with the next one.
  // One the person typed and then left out keeps its "Put back".
  // The person's own photo reads the same as the flyer's (just "yes"), so it is told apart by where it came from.
  const out = Object.fromEntries(Object.entries(d.a.out).filter(([line, left]) => (line === 'photo' && d.photoFrom === 'own') || (Object.keys(left.data) as (keyof Answers)[])
    .some((k) => !isBlank(left.data as Answers, k) && JSON.stringify(left.data[k]) !== JSON.stringify(was[k])))) as Answers['out'];
  return { ...d, a: { ...d.a, ...clear, out }, filled: {}, oldDates: false, photoFrom: clear.photo === false ? '' : d.photoFrom };
}

const toggle = <X,>(list: X[], x: X): X[] => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

/** One tap. A changed photo has to be uploaded again. */
export function step(v: View, act: string, val?: unknown): View {
  const n = tapped(v, act, val);
  if (['photo', 'flyer', 'tg', 'begin', 'redo'].includes(act) && n.d.pub.cover) return { ...n, d: { ...n.d, pub: { ...n.d.pub, cover: '' } } };
  return n;
}

function tapped(v: View, act: string, val?: unknown): View {
  const { d } = v;
  const a = shown(d);
  const x = val as string;
  const put = (patch: Partial<CourseDraft>, extra: Partial<View> = {}): View => ({ ...v, ...extra, d: { ...d, ...patch } });
  const set = (patch: Partial<Answers>, extra: Partial<View> = {}): View =>
    put(d.live && LIVE_IDS.includes(d.s) ? { live: { ...d.live, a: { ...a, ...patch } } } : { a: { ...a, ...patch } }, extra);
  const pub = (patch: Partial<Pub>, extra: Partial<View> = {}): View => put({ pub: { ...d.pub, ...patch } }, extra);
  /** Forward one screen. The email and reading screens are left for good: Back never opens a read again. */
  const go = (s: string, patch: Partial<CourseDraft> = {}): View => {
    if (!SCREEN_IDS.includes(s) || (LIVE_IDS.includes(s) && !d.live)) return v;
    if (s === d.s) return put(patch, { sheet: '' });
    const trail = [...d.hist, d.s].filter((x) => PASSING.includes(s) || !PASSING.includes(x));
    return put({ ...patch, s, hist: (trail.at(-1) === s ? trail.slice(0, -1) : trail).slice(-HIST_MAX) }, { sheet: '' });
  };
  const fill = (f: Found) => {
    const got = fillEmpty(a, f.fill);
    // `filled` keeps the whole name, so the check page can say it was cut, after a reload too.
    return { a: { ...a, ...got, ...(got.name ? { name: got.name.slice(0, NAME_MAX) } : {}) }, filled: { ...d.filled, ...got }, oldDates: f.oldDates };
  };
  if (act === 'set:book') return put({ a: { ...a, book: x }, filled: { ...d.filled, book: '' } }, { sheet: '' });
  if (act.startsWith('set:')) return set({ [act.slice(4)]: val } as Partial<Answers>);
  switch (act) {
    case 'go': return go(x, x === 'check' ? { chain: false } : d.live && ['level', 'teacher'].includes(x) ? { live: { ...d.live, was: { level: d.live.a.level, teachers: d.live.a.teachers } } } : {});
    // Changing an answer ends a publish cut off by a reload: it must not send itself again.
    case 'edit': return go(screenOf(x), { chain: false, pub: { ...d.pub, sending: false } });
    case 'back': return put({ s: d.hist.at(-1) ?? 'type', hist: d.hist.slice(0, -1), ...(d.live?.was && ['level', 'teacher'].includes(d.s) ? { live: { ...d.live, was: undefined, a: { ...d.live.a, ...d.live.was } } } : {}) }, { sheet: '' });
    case 'sheet': return { ...v, sheet: x };
    case 'shut': return { ...v, sheet: '' };
    case 'hand': { const g = gaps(a)[0]?.k; return go(g ? screenOf(g) : 'check', { chain: !!g, from: '', stop: '' }); }
    case 'next': {
      if (!d.chain) return go('check');
      const g = gaps(a)[0]?.k;
      return go(g ? screenOf(g) : 'check', { chain: !!g });
    }
    // ---- reading
    case 'flyer': { // a new flyer: what the last one filled goes first, then its photo and QR link go in
      const { a: b, ...rest } = takeBack(d);
      const got = fillEmpty(b, { photo: true, ...(val as Partial<Answers>) });
      return put({ ...rest, a: { ...b, ...got }, filled: got, photoFrom: got.photo ? 'flyer' : rest.photoFrom });
    }
    case 'begin': { const { to, from } = val as { to: 'read' | 'gate'; from: From }; 
      if (from !== 'link') return go(to, { from, stop: '' });
      // Another link: what the last read filled goes first. A flyer's photo stays: a link brings none.
      const { s: _s, hist: _h, ...rest } = takeBack(d);
      const photo = a.photo && d.photoFrom === 'flyer' ? { a: { ...rest.a, photo: true }, filled: { photo: true }, photoFrom: d.photoFrom } : {};
      return go(to, { ...rest, ...photo, from, stop: '' });
    }
    case 'authed': return put({ s: 'read', stop: '', hist: d.hist.filter((s) => s !== 'gate' && s !== 'gcode') }, { sheet: '' });
    case 'signin': return put({ s: 'gate', stop: '', sentTo: '' });
    case 'again': return put({ stop: '' });
    case 'found': return d.s === 'read' ? put({ ...fill(val as Found), s: 'check', stop: '', chain: false, hist: d.hist.filter((s) => !READING.includes(s)) }, { sheet: '' }) : v;
    case 'stopped': { const { stop, ...f } = val as Found & { stop: Stop }; return d.s === 'read' ? put({ ...fill(f), stop }) : v; }
    case 'sent': return put({ sentTo: x });
    case 'redo': { const { s: _s, hist: _h, ...rest } = takeBack(d); return go('start', { ...rest, from: '', stop: '' }); }
    // ---- the check page
    case 'publish': {
      if (isPast(a)) return go('many', { chain: false });
      const g = gaps(a)[0]?.k;
      if (g) return go(screenOf(g), { chain: true });
      return a.book ? v : { ...go('check'), sheet: 'book' };
    }
    case 'tg': {
      const k = val as keyof typeof KEYS;
      const out = { ...a.out };
      const left = out[k];
      // Answered again since it was left out: the tick leaves the new answer out, never brings the old one back.
      if (left && WHY[k](a)) { delete out[k]; return set({ ...left.data, out }); }
      const line = LINES.find((l) => l.k === k);
      if (!line) return v;
      const data = Object.fromEntries(KEYS[k].map((key) => [key, a[key]])) as Partial<Answers>;
      const blank = Object.fromEntries(KEYS[k].filter((key) => key !== 'often').map((key) => [key, BLANK[key]])) as Partial<Answers>;
      return set({ ...blank, out: { ...out, [k]: { text: line.val(a), data } } });
    }
    // ---- the questions
    case 'own': return set({ own: true, days2: [] });
    case 'same': return set({ own: false, days: [...a.days, ...a.days2].sort(), days2: [], t2s: '', t2e: '' });
    case 'day1': return set({ days: toggle(a.days, val as number).sort(), days2: a.days2.filter((y) => y !== val), odd: {} });
    case 'day2': return set({ days2: toggle(a.days2, val as number).sort(), days: a.days.filter((y) => y !== val), odd: {} });
    case 'num': return set({ n: Math.min(16, Math.max(2, Number(val))) });
    case 'often': return set({ often: x, odd: {}, skips: [] });
    case 'adddate': return a.picked.includes(x) || a.picked.length >= 16 ? v : set({ picked: [...a.picked, x].sort() }, { sheet: '' });
    case 'drop': { const odd = { ...a.odd }; delete odd[x]; return set({ picked: a.picked.filter((y) => y !== x), odd }); }
    case 'one': return { ...v, sheet: 'one', one: x };
    case 'saveone': {
      const { key, to, usual } = val as { key: string; to: Changed; usual: Changed };
      const odd = { ...a.odd };
      if (to.date === usual.date && to.s === usual.s && to.e === usual.e) delete odd[key]; else odd[key] = to;
      return set({ odd }, { sheet: '' });
    }
    case 'unodd': { const odd = { ...a.odd }; delete odd[x]; return set({ odd }, { sheet: '' }); }
    case 'skipw': return set({ skips: toggle(a.skips, val as number) }, { sheet: '' });
    case 'pickvenue': { const w = val as Venue; return set({ venue: w.name, venueId: w.id ?? '', q: '' }); }
    // A typed venue is only kept: it is made when the course is published.
    case 'addmine': return put({ a: { ...a, venue: a.vname.trim(), venueId: '', q: '' }, s: 'venue', hist: d.hist.filter((s) => s !== 'venue') }, { sheet: '' });
    case 'usesame': { const w = val as Venue;
      if (d.s !== 'addvenue') return set({ venue: w.name, venueId: w.id ?? '', q: '' }, { sheet: '' }); // asked while publishing
      return put({ a: { ...a, venue: w.name, venueId: w.id ?? '', q: '' }, s: 'venue', hist: d.hist.filter((s) => s !== 'venue') }, { sheet: '' }); }
    case 'free': return set({ free: !a.free });
    case 'one1': return set({ one: !a.one, amt1: '' });
    case 'pay': return set({ pay: toggle(a.pay, x) });
    // ---- publishing
    case 'pub': return pub(val as Partial<Pub>);
    case 'proven': return put({ s: 'check', hist: d.hist.filter((s) => s !== 'check' && !PASSING.includes(s)), chain: false }, { sheet: '' });
    case 'rename': return put({ s: 'page', hist: d.hist.filter((s) => s !== 'page') }, { sheet: '' });
    case 'pic': return { ...v, d: { ...d, a: { ...a, pic: !!val }, pub: { ...d.pub, pic: '' } } };
    // The course is done: what is left of this draft is a new, empty one with a new key, so nothing can send it twice.
    case 'golive': return { d: { ...newDraft(), live: val as Live, s: 'live' }, sheet: '', one: '' };
    case 'throw': return { ...v, sheet: 'throw', one: x };
    // Level or teacher as the server now has it, wherever the person is by then.
    case 'saved': { const now = val as Partial<Answers>; return d.live ? put({ live: { ...d.live, a: { ...d.live.a, ...now }, ...(d.live.was ? { was: { ...d.live.was, ...now } } : {}) } }, { sheet: '' }) : v; }
    case 'did': return d.live ? put({ live: { ...d.live, todo: d.live.todo.filter((t) => t !== (val as Todo)) } }) : v;
    case 'level': return set({ level: a.level === x ? '' : x });
    case 'teach': return set({ teachers: toggle(a.teachers, x) });
    case 'photo': return put({ a: { ...a, photo: !!val }, photoFrom: val ? 'own' : '' });
    case 'upto': return set({ upto: Math.min(16, Math.max(2, a.upto + Number(val))) });
    // ---- starting over: a new course, so a new key
    case 'wipe': return { d: { ...fresh(d), hist: d.hist }, sheet: '', one: '' };
    case 'thrown': return { d: { ...fresh(d), s: d.s, hist: d.hist }, sheet: '', one: '' };
    default: return v;
  }
}

/** The guests a flyer names: who they are, and what each date would get. Pure. A guest is a person added to that date only. */
import { londonTodayKey } from '@/lib/londonDate';
import { newIdempotencyKey } from '../shared/seriesCommands';
import {
  addLimitReason, addPerson, buildPayload, isEditableRole, notEditableCopy, removePerson, toDraft,
  type DraftSession, type PeopleRole, type Programme, type WireSession,
} from '../shared/programmeModel';

/** "Jos\u00e9  DIAZ" and "jose diaz" are one name. */
export const nameKey = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

export interface FlyerName { name: string; role: PeopleRole | null }
/** One date as it stands. `own`: the people of that date only, by the session they are on. */
export interface Night { programme: Programme; own: { session: string; id: string; role: string }[] }
/** No roles: on the site, but the server would refuse them for what the flyer says. */
export interface Hit { id: string; name: string; sub: string; roles: PeopleRole[] }
/** The people with exactly this name. `more`: the search was cut short, so there may be others. */
export interface Found { hits: Hit[]; more: boolean }

/** What the admin said about the names, kept on this phone. The keys are nameKey. */
export interface PeopleDraft {
  /** No id: a new person, made when the card is saved. */
  pick?: Record<string, { id?: string; name: string; roles: PeopleRole[] }>;
  role?: Record<string, PeopleRole>;
  skip?: Record<string, boolean>;
  /** The site already has people with the name typed for a new person. */
  same?: Record<string, { name: string; hits: Hit[] }>;
  /** The id a new person is asked for with, so asking again never makes a second one. */
  ask?: Record<string, string>;
}

/** Only a word that says it. Anything else is asked. */
export function roleOf(said: string | null): PeopleRole | null {
  const dj = /\bdj/i.test(said ?? ''), teacher = /\b(teach|instruct)/i.test(said ?? '');
  return dj === teacher ? null : dj ? 'djing' : 'teaching';
}

/** Each name once. Two roles for one name: not known, so it is asked. */
export function mergeNames(names: readonly FlyerName[]): FlyerName[] {
  const out = new Map<string, FlyerName>();
  for (const n of names) {
    const key = nameKey(n.name), old = out.get(key);
    if (!key) continue;
    out.set(key, !old ? n : { name: old.name, role: old.role && n.role && old.role !== n.role ? null : old.role ?? n.role });
  }
  return [...out.values()];
}

export interface Who {
  key: string;
  name: string;
  role: PeopleRole | null;
  /** id null: a new person. */
  person: { id: string | null; name: string } | null;
  /** The flyer and the profile do not say if this is a DJ or a teacher. */
  asksRole: boolean;
  options: Hit[];
  /** The admin chose, so the choice stays on screen and can be changed. */
  chosen: boolean;
  skipped: boolean;
  /** Why this name cannot be saved yet. */
  need: string | null;
}

/** The server's rule for a new person's name. */
const nameOk = (s: string) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length >= 2 && t.length <= 80 && /\p{L}/u.test(t) && !/[<>]/.test(t); };

/** One hit is the person; none or several are asked. Nothing is guessed. */
export function whoIs({ name, role: said }: FlyerName, found: Found | undefined, d: PeopleDraft): Who {
  const key = nameKey(name);
  const same = d.same?.[key];
  const hits = (found?.hits ?? []).filter((h) => nameKey(h.name) === key && (!said || h.roles.includes(said)));
  const options = [...hits, ...(same?.hits ?? []).filter((h) => !hits.some((x) => x.id === h.id))];
  const picked = d.pick?.[key];
  const only = !picked && options.length === 1 && !same && !found?.more ? hits[0] : undefined;
  const use = picked ?? only;
  const known = said ?? (use?.id && use.roles.length === 1 ? use.roles[0] : null);
  const role = known ?? d.role?.[key] ?? null;
  const skipped = !!d.skip?.[key];
  const need = skipped ? null
    : !use ? `Say who ${name} is first.`
    : !use.id && !nameOk(use.name) ? 'Type the name of the new person first.'
    : !role ? `Say if ${name} is a DJ or a teacher first.` : null;
  return { key, name, role, person: use ? { id: use.id ?? null, name: use.name } : null, asksRole: !!use && !known, options, chosen: !!picked, skipped, need };
}

export interface NightPlan {
  /** still: nothing to do, `note` says why. */
  state: 'add' | 'replace' | 'still';
  note: string;
  /** Everyone on the date now. */
  now: string[];
  /** Flyer names already on the date. */
  already: string[];
  /** Flyer names to put on it. */
  fresh: Who[];
  /** This date's own guests who would go. */
  replaced: { session: string; id: string; name: string }[];
  /** The date has a guest of its own, so it is never ticked by itself. */
  hasOwn: boolean;
  /** Every name on the flyer is on the date already. */
  same: boolean;
}

/** A party at 00:30 comes after one at 21:00. */
const late = (r: DraftSession) => (!r.start ? '99' : r.start < '06:00' ? `3${r.start}` : `1${r.start}`);
const sessionFor = (rows: DraftSession[], role: PeopleRole) =>
  rows.filter((r) => (role === 'djing' ? r.type === 'party' : r.type === 'class' || r.type === 'masterclass')).sort((a, b) => late(a).localeCompare(late(b)))[0];
const uniq = (names: string[]) => [...new Set(names)];

export function planNight(night: Night, whos: readonly Who[]): NightPlan {
  const rows = toDraft(night.programme.sessions, night.programme.sessionPeople).filter((r) => !r.removed);
  const live = rows.flatMap((r) => (r.people ?? []).map((p) => ({ ...p, session: r.key })));
  const wanted = whos.filter((w) => !w.skipped);
  // Once the admin picked one of two people with this name, the other one is somebody else.
  const is = (w: Who, p: { id: string; name: string; role: string | null }) =>
    (w.person?.id === p.id || (!(w.chosen && w.person?.id) && nameKey(p.name) === w.key)) && (!w.role || p.role === w.role);
  const there = wanted.filter((w) => live.some((p) => is(w, p)));
  const missing = wanted.filter((w) => !there.includes(w));
  const own = live.filter((p) => night.own.some((o) => `s:${o.session}` === p.session && o.id === p.id && o.role === p.role));
  const plan = { now: uniq(live.map((p) => p.name)), already: there.map((w) => w.name), hasOwn: own.length > 0, same: whos.length > 0 && there.length === whos.length };
  const still = (note: string): NightPlan => ({ ...plan, state: 'still', note, fresh: [], replaced: [] });
  if (!wanted.length) return still('Left out');
  if (!night.programme.editable) return still(notEditableCopy(night.programme.notEditableReason));

  const blocked: string[] = [];
  const fresh = missing.filter((w) => {
    const roles: PeopleRole[] = w.role ? [w.role] : ['djing', 'teaching'];
    const at = roles.map((r) => sessionFor(rows, r)).find(Boolean);
    if (!at) blocked.push(`No ${w.role === 'djing' ? 'party' : w.role ? 'class' : 'party or class'} on this date for ${w.name}`);
    else if (w.role && w.person?.id && at.people?.some((p) => p.id === w.person?.id)) blocked.push(`${w.name} is on this date with another role`);
    else return true;
    return false;
  });
  const roles = new Set<PeopleRole>(fresh.flatMap((w): PeopleRole[] => (w.role ? [w.role] : ['djing', 'teaching'])));
  // Only on the session the new guest joins: nobody comes in for the others, so they keep who they have.
  const replaced = own.filter((p) => [...roles].some((r) => r === p.role && sessionFor(rows, r)?.key === p.session) && !wanted.some((w) => is(w, p)));
  // Taking someone off a session takes off every line they have there, so a weekly line would go too.
  const twice = replaced.find((p) => live.filter((x) => x.session === p.session && x.id === p.id).length > 1);
  if (twice) return still(`${twice.name} is on it twice: change it on the event page`);
  for (const role of roles) {
    const at = isEditableRole(role) ? sessionFor(rows, role) : undefined;
    const joining = fresh.filter((w) => w.role === role).length;
    const staying = (at?.people ?? []).filter((p) => !replaced.some((x) => x.session === at?.key && x.id === p.id)).length;
    if (joining && staying + joining > 12) return still('That session already has 12 people');
  }
  if (!fresh.length) return still(blocked.length ? blocked.join('. ') : `${plan.already.join(', ')}: already right`);
  return { ...plan, state: replaced.length ? 'replace' : 'add', note: blocked.join('. '), fresh, replaced };
}

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const clock = (m: number) => { const x = ((m % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };

/**
 * A new time in the same save moves the sessions first, so the times read before it would put the old ones back.
 * The same sum as the server's occurrence.set_time: all by the same amount, and a given end on the latest one.
 */
function moved(sessions: WireSession[], start: string, end: string | null): WireSession[] {
  const timed = sessions.filter((s) => s.removed !== true && typeof s.start_time === 'string');
  if (!timed.length) return sessions;
  const by = minutes(start) - Math.min(...timed.map((s) => minutes(s.start_time as string)));
  const ends = timed.flatMap((s) => (typeof s.end_time === 'string' ? [s.end_time] : [])).sort();
  const last = ends[ends.length - 1];
  return sessions.map((s) => {
    if (!timed.includes(s)) return s;
    const from = clock(minutes(s.start_time as string) + by);
    const to = typeof s.end_time !== 'string' ? null : end && s.end_time === last ? end : clock(minutes(s.end_time) + by);
    return { ...s, start_time: from, end_time: to, ends_next_day: to !== null && to <= from };
  });
}

export interface ProgrammeItem { occurrence_id: string; expected_version: number; sessions: WireSession[] }

/** The complete programme of one date with its guests. `people`: nameKey -> the person's id, for the new ones too. */
export function programmeWith(night: Night, plan: NightPlan, people: ReadonlyMap<string, string>, time: { start: string; end: string | null } | null): ProgrammeItem {
  let rows = toDraft(night.programme.sessions, night.programme.sessionPeople);
  const change = (key: string, to: (r: DraftSession) => DraftSession) => { rows = rows.map((r) => (r.key === key ? to(r) : r)); };
  for (const gone of plan.replaced) change(gone.session, (r) => removePerson(r, (r.people ?? []).findIndex((p) => p.id === gone.id)));
  for (const w of plan.fresh) {
    const id = people.get(w.key);
    const at = w.role && sessionFor(rows.filter((r) => !r.removed), w.role);
    if (!id || !w.role || !at) throw new Error('guest_not_ready');
    const full = addLimitReason(at);
    if (full) throw new Error(full);
    const person = { id, name: w.name, role: w.role };
    change(at.key, (r) => addPerson(r, person));
  }
  const sessions = buildPayload(rows);
  return { occurrence_id: night.programme.occurrenceId, expected_version: night.programme.version, sessions: time ? moved(sessions, time.start, time.end) : sessions };
}

/** One date with guests on this card. */
export interface GuestRow {
  /** What a tick is kept under. It names who would go, so a tick never takes off somebody who was added since. */
  tick: string;
  id: string; date: string; night: Night | null; plan: NightPlan; on: boolean }
export interface GuestView {
  rows: GuestRow[];
  /** The people the ticked dates need, to ask about. */
  who: Who[];
  lookup: 'ok' | 'asking' | 'failed';
  /** Why it cannot be saved yet. */
  why?: string;
}
/** The server takes 100 dates in one save. */
const MOST = 100;

/**
 * What was said about this date. A tick made when more people would go still holds when fewer do: saying DJ or Teacher, or
 * a guest who left, only takes people off that list. Somebody new on the list needs a new tick.
 */
function saidFor(id: string, goes: readonly string[], ticks: Record<string, boolean>): boolean | undefined {
  const exact = ticks[[id, ...goes].join('|')];
  if (exact !== undefined) return exact;
  const wider = Object.entries(ticks).filter(([key]) => { const [of, ...gone] = key.split('|'); return of === id && gone.length > goes.length && goes.every((g) => gone.includes(g)); });
  return wider.length ? wider.every(([, on]) => on) : undefined;
}

/** `dates`: what the calendar has for each day on the flyer; `gone` says why a day is left alone. */
export function guestView(dates: readonly { key: string; date: string; names: readonly FlyerName[]; gone: string | null; night: Night | null }[], found: Record<string, Found> | null, failed: boolean, d: PeopleDraft, ticks: Record<string, boolean>): GuestView {
  const rows = dates.map(({ key: id, date, names, gone, night }): GuestRow => {
    const whos = names.map((n) => whoIs(n, found?.[nameKey(n.name)], d));
    const plan: NightPlan = gone || !night
      ? { state: 'still', note: `${gone ?? 'Not on the calendar'}: left alone`, now: [], already: [], fresh: [], replaced: [], hasOwn: false, same: false }
      : planNight(night, whos);
    const goes = plan.replaced.map((p) => p.id);
    const tick = [id, ...goes].join('|');
    // The one-date row ('guest') starts unticked like every other row on that card; the many-dates card ticks empty dates, as drawn.
    return { id, tick, date, night, plan, on: plan.state !== 'still' && (saidFor(id, goes, ticks) ?? (id !== 'guest' && !plan.hasOwn)) };
  });
  const used = new Map(rows.filter((r) => r.on).flatMap((r) => r.plan.fresh).map((w) => [w.key, w]));
  // A name that was left out or picked stays on screen, so it can be put back or changed.
  for (const n of dates.flatMap((x) => (x.gone ? [] : x.names))) {
    const w = whoIs(n, found?.[nameKey(n.name)], d);
    if (w.skipped && !used.has(w.key)) used.set(w.key, w);
  }
  const lookup = found ? 'ok' : failed ? 'failed' : 'asking';
  const ticked = rows.filter((r) => r.on).length;
  const why = !ticked ? undefined
    : lookup === 'failed' ? 'Look the names up again first.'
    : lookup === 'asking' ? 'Looking up the names.'
    : ticked > MOST ? `Tick ${MOST} dates at most.`
    : [...used.values()].find((w) => w.need)?.need ?? undefined;
  return { rows, who: [...used.values()].filter((w) => w.skipped || w.chosen || !w.person || w.asksRole), lookup, why };
}

/** Midnight may have passed since the card was opened. */
export const passedSince = (rows: readonly GuestRow[], now = new Date()): GuestRow | undefined => rows.find((r) => r.date < londonTodayKey(now));

/** The id to ask for a new person with: the same one for the same name on this card. */
export function askId(d: PeopleDraft, who: Who): { id: string; d: PeopleDraft } {
  const key = `${who.role}|${nameKey(who.person?.name ?? '')}`;
  const id = d.ask?.[key] ?? newIdempotencyKey();
  return { id, d: { ...d, ask: { ...d.ask, [key]: id } } };
}

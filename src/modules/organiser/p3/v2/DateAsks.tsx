// What the drawn date pages need: "Add more classes" with its data and save (C), the book-first save (D) and
// "Which dates?" after a price, time or venue changed on one date (E). The drawn files only show things.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { addDaysToKey } from '@/lib/londonDate';
import { pounds } from '@/modules/event-page/bento/blocks/courseBooking';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { clock } from '@/modules/organiser/p3/new/course/courseMake';
import { invalidatePublicEventCaches } from '@/modules/organiser/shared/publicCache';
import { eventWorkspaceQueryKey } from '@/modules/organiser/shared/runCommands';
import { useVenueOptions } from '@/modules/organiser/shared/publicVenues';
import { dateDetailQueryKey, occurrenceProgrammeQueryKey, runSeriesCommand, seriesWorkspaceQueryKey } from '@/modules/organiser/shared/selfServeApi';
import { commandErrorMessage, isNetworkFailure } from '@/modules/organiser/shared/selfServeErrors';
import { addCourseDatesCommand, dryRunOf, envelope, priceForwardCommand, sessionForwardCommand, venueForwardCommand, type OwnerCommand } from '@/modules/organiser/shared/seriesCommands';
import type { WorkspaceDate } from '@/modules/organiser/shared/seriesModel';
import { AddClassesPage } from './AddClassesPage';
import { priceOf } from './CoursePricePage';
import { coursePriceView } from './coursePriceModel';
import type { WriteStep } from './editorModel';
import { shortDay } from './eventStatusModel';
import { doorPriceOf } from './payMode';
import { signedOutError } from './useWhenDates';
import { WhichDatesSheet } from './WhichDatesSheet';
import type { OnSave } from './WhenSheet';

const MAX_CLASSES = 16;
const SIGNED_OUT = 'You are signed out. Nothing was saved. Sign in, then try again.';
const NO_SIGNAL_CHOICES = 'Not saved. Your choices are still here. Check your signal and try again.';
const NO_SIGNAL_CHANGE = 'Not saved. Your change is still here. Check your signal and try again.';

/** The refusals of the new commands, by their name in the server's message. */
const REFUSALS: readonly [RegExp, string][] = [
  [/dates_too_far/, 'The last class must be within 24 months.'],
  [/dates_not_after_last/, 'The new classes must be after the last class. Close this page, then open it again.'],
  [/too_many_classes/, 'A course can have up to 16 classes.'],
  [/date_cap/, 'You can have up to 30 dates coming up.'],
  [/bring the course back first/, 'Bring the course back first, then add classes.'],
  [/whole_course_price/, 'This course has one price for all its dates.'],
  [/festival_price/, 'A festival has one price for all its dates.'],
  [/past_date|forward_from_past/, 'That date has passed.'],
  [/from_date_not_a_series_date/, 'That date is not on any more. Reload the page.'],
  [/bad_prices?\b/, 'That price can\u2019t be saved. Type a price from 0 to 999, like 64 or 9.50.'],
  [/caller does not own|not_owner|not_series_/, 'Only an owner or a manager can change this.'],
];
function refusalWords(message: string, fallback: string): string {
  if (signedOutError({ message })) return SIGNED_OUT;
  return REFUSALS.find(([match]) => match.test(message))?.[1] ?? fallback;
}
const messageOf = (e: unknown): string => String((e as { message?: unknown } | null)?.message ?? '');

/** People with a place, by the counts the editor reads. They are per date, so the fullest date stands for several: nobody is counted twice. */
export const bookedOn = (dates: readonly WorkspaceDate[]): number =>
  Math.max(0, ...dates.map((d) => (d.tickets_sold ?? 0) + (d.going ?? 0) + (d.guest_list ?? 0)));

const isOn = (d: WorkspaceDate) => d.lifecycle_status === 'scheduled';
const byDate = (a: WorkspaceDate, b: WorkspaceDate) => a.occurrence_date.localeCompare(b.occurrence_date);

/** The last run of the course and the days its next classes fall on. New classes go after every stored date, a cancelled one too. */
export function nextClasses(ws: EventWorkspace, dates: readonly WorkspaceDate[], today: string, skipped: readonly string[], count: number): { had: number; lastClass: string; rows: string[] } {
  const all = [...dates].sort(byDate);
  const end = all[all.length - 1];
  const run = all.filter((d) => isOn(d) && (d.block_no ?? 1) === (end?.block_no ?? 1));
  const last = run[run.length - 1] ?? all.filter(isOn).pop() ?? end;
  const interval = Number((ws.series.recurrence_rule as { interval?: unknown } | null)?.interval);
  const step = 7 * (Number.isInteger(interval) && interval > 1 ? interval : 1);
  const rows: string[] = [];
  let day = end?.occurrence_date;
  while (day && rows.length < Math.min(count, MAX_CLASSES - run.length)) {
    day = addDaysToKey(day, step);
    if (day >= today && !skipped.includes(day)) rows.push(day);
  }
  return { had: run.length, lastClass: last?.occurrence_date ?? '', rows };
}

/** "Add more classes" with its data. The whole-course price goes only when it was changed. */
export function AddClasses({ ws, dates, today, saveNow, onSaved, onClose }: {
  ws: EventWorkspace; dates: readonly WorkspaceDate[]; today: string; saveNow: OnSave; onSaved: () => void; onClose: () => void;
}) {
  const s = ws.series;
  const view = coursePriceView(ws);
  // A price list the team shaped is not changed from here.
  const wholePrice = view.locked ? '' : view.saved.course;
  const [want, setWant] = useState(2);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [change, setChange] = useState(false);
  const [typed, setTyped] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const { had, lastClass, rows } = nextClasses(ws, dates, today, skipped, want);
  const max = Math.max(0, MAX_CLASSES - had);
  const more = Math.min(want, Math.max(max, 1));
  // How many different people are booked: only the server knows. Until it answers nothing is said.
  const [booked, setBooked] = useState<number | null>(null);
  const first = max > 0 ? rows[0] : undefined;
  useEffect(() => {
    if (!first || booked !== null) return undefined;
    let live = true;
    runSeriesCommand(envelope(s.id, null, dryRunOf(addCourseDatesCommand([first])))).then(
      (r) => { if (live && typeof r?.data?.booked === 'number') setBooked(r.data.booked); }, () => undefined);
    return () => { live = false; };
  }, [first, booked, s.id]);
  const edit = (run: () => void) => { setProblem(null); run(); };
  const newPrice = typed ?? wholePrice;
  const save = async () => {
    if (sending.current) return;
    const price = change && wholePrice ? priceOf(newPrice) : null;
    if (change && wholePrice && price === null) { setProblem('Type a price from 0 to 999, like 64 or 9.50. Type 0 if it is free.'); return; }
    sending.current = true;
    setBusy(true);
    setProblem(null);
    try {
      const command = addCourseDatesCommand(rows, price !== null && price !== Number(wholePrice) ? price : undefined);
      const r = await saveNow([{ part: 'More classes', target: 'series', id: s.id, version: s.version, command, order: 1 }], [], undefined, { noUndo: true, ranNothing: (raw) => !raw.network });
      if (r.ok) onSaved();
      else if (!r.busy) setProblem(!r.raw || r.raw.network ? NO_SIGNAL_CHOICES : refusalWords(r.raw.text, r.error || NO_SIGNAL_CHOICES));
    } finally { sending.current = false; setBusy(false); }
  };
  const words = rows.map((d, i) => ({ date: shortDay(d), word: `Class ${had + i + 1}` }));
  return (
    <AddClassesPage lastClass={shortDay(lastClass)} more={more} max={max} rows={words} booked={booked} wholePrice={wholePrice} total={had + more}
      change={change} newPrice={newPrice} busy={busy} problem={problem}
      onMore={(n) => edit(() => setWant(n))} onChangePrice={(on) => edit(() => setChange(on))} onNewPrice={(t) => edit(() => setTyped(t))}
      onSkip={(w) => edit(() => setSkipped((l) => [...l, ...rows.filter((d) => shortDay(d) === w)]))} onSave={() => { void save(); }} onClose={() => { if (!sending.current) onClose(); }} />
  );
}

// set_series_signup_rule_v1 is not in the generated Database type; one string-named boundary, as teamRpcApi does.
type UntypedRpc = { rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ error: unknown }> };

/** Book first or just turn up. Setting the same answer twice changes nothing, so a retry is always safe. */
export async function saveSignupRule(qc: QueryClient, uid: string | undefined, seriesId: string, dropIn: boolean): Promise<{ ok: boolean; error: string | null }> {
  try {
    const { error } = await (supabase as unknown as UntypedRpc).rpc('set_series_signup_rule_v1', { p_series_id: seriesId, p_rule: dropIn ? 'drop_in' : 'sign_up_first' });
    if (error) throw error;
    invalidatePublicEventCaches(qc);
    for (const queryKey of [eventWorkspaceQueryKey(seriesId), seriesWorkspaceQueryKey(seriesId, uid)]) void qc.invalidateQueries({ queryKey });
    return { ok: true, error: null };
  } catch (e) {
    return { ok: false, error: isNetworkFailure(e) ? null : refusalWords(messageOf(e), commandErrorMessage(e)) };
  }
}

type What = 'price' | 'time' | 'venue';
interface Change { what: What; from: string; to: string; forward: (day: string) => OwnerCommand; /** The date's own venue is set in the same call: "from this date on" leaves a date's own venue alone. */ first?: WriteStep }
type Wire = Record<string, unknown>;

const hm = (v: unknown) => (typeof v === 'string' ? v.slice(0, 5) : '');
const at = (v: unknown) => clock(hm(v)).replace(':', '.');
const spanWords = (e: Wire) => `${at(e.start_time)} to ${at(e.end_time)}`;

/** The one class of the event whose time changed, when nothing else on the date did. */
function timeChange(before: readonly Wire[], after: readonly Wire[]): Change | null {
  if (before.length !== after.length) return null;
  const rest = ({ start_time: _s, end_time: _e, ends_next_day: _n, ...e }: Wire) => JSON.stringify([e.series_item_id, e.added_session_id ?? null, e.type ?? null, e.title ?? '', e.level_keys ?? [], !!e.removed, e.people_add ?? null, e.people_remove ?? null]);
  const moved = after.map((now) => ({ now, was: before.find((b) => (b.series_item_id ?? b.added_session_id) === (now.series_item_id ?? now.added_session_id)) }))
    .filter(({ now, was }) => !was || rest(was) !== rest(now) || hm(was.start_time) !== hm(now.start_time) || hm(was.end_time) !== hm(now.end_time));
  const { now, was } = moved[0] ?? {};
  if (moved.length !== 1 || !now || !was || rest(was) !== rest(now) || typeof now.series_item_id !== 'string') return null;
  const [start, end, item] = [hm(now.start_time), hm(now.end_time), now.series_item_id];
  if (!start || !end || !hm(was.start_time) || !hm(was.end_time)) return null;
  return { what: 'time', from: spanWords(was), to: spanWords(now), forward: (day) => sessionForwardCommand(item, day, start, end) };
}

/** What one save of one date changes, when "Which dates?" can be asked about it. */
export function changeOf(ws: EventWorkspace, date: WorkspaceDate, steps: readonly WriteStep[], before: readonly unknown[], parts: { price: string; venue: string }, venueName: (id: string | null) => string): Change | null {
  const step = steps[0];
  if (steps.length !== 1 || step.id !== date.id) return null;
  const old = (before[0] ?? {}) as Wire;
  if (step.target === 'programme') return timeChange((old.payload ?? []) as Wire[], step.payload ?? []);
  if (step.command?.kind !== 'occurrence.set_override') return null;
  const now = step.command.payload;
  if (step.part === parts.price && Array.isArray(now.passes)) {
    const stored = old.passes ?? ws.series.passes;
    // Sold as a whole: one price for all dates, so there is nothing to ask.
    if ([ws.series.passes, now.passes].some((l) => Array.isArray(l) && l.some((p) => (p as Wire | null)?.kind === 'course'))) return null;
    const [from, to] = [doorPriceOf(stored), doorPriceOf(now.passes)];
    if (to === null || from === to) return null;
    const passes = now.passes;
    return { what: 'price', from: from === null ? 'no price' : pounds(from), to: pounds(to), forward: (day) => priceForwardCommand(day, passes) };
  }
  if (step.part === parts.venue && 'venue_id' in now) {
    const own = (old.venue_id as string | null | undefined) ?? null;
    const [from, to] = [own ?? ws.series.default_venue_id, (now.venue_id as string | null) ?? ws.series.default_venue_id];
    if (from === to) return null;
    return { what: 'venue', from: venueName(from), to: venueName(to), forward: (day) => venueForwardCommand(day, now), first: own ? step : undefined };
  }
  return null;
}

type SaveResult = Awaited<ReturnType<OnSave>>;
interface Ask { change: Change; date: WorkspaceDate; args: Parameters<OnSave>; done: (r: SaveResult) => void }

/** Wraps the save of one date: a price, time or venue change on a date with later dates asks "Which dates?" first. */
export function useWhichDates({ ws, date, coming, enabled, save, parts }: {
  ws: EventWorkspace; date: WorkspaceDate | null; coming: readonly WorkspaceDate[]; enabled: boolean; save: OnSave; parts: { price: string; venue: string };
}): { onSave: OnSave; node: ReactNode } {
  const uid = useAuth().user?.id;
  const qc = useQueryClient();
  const venues = useVenueOptions();
  const [ask, setAsk] = useState<Ask | null>(null);
  const [onwards, setOnwards] = useState(false);
  const [keeps, setKeeps] = useState<string[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const open = useRef<Ask | null>(null);
  const finish = (r: SaveResult) => { const a = open.current; open.current = null; setAsk(null); a?.done(r); };
  // `busy`: nothing was sent, and the caller keeps its sheet and what was typed without a word.
  const drop = () => finish({ ok: false, error: '', busy: true });
  const latest = useRef(drop);
  useEffect(() => { latest.current = drop; });
  useEffect(() => () => latest.current(), [date?.id]); // Back to another date: the question is about a date no longer on screen

  /** Which later dates keep their own value; null when it could not be read (the reason is on the sheet). */
  const readKeeps = async (a: Ask): Promise<string[] | null> => {
    try {
      const r = await runSeriesCommand(envelope(ws.series.id, null, dryRunOf(a.change.forward(a.date.occurrence_date))));
      const kept = Array.isArray(r?.data?.kept_dates) ? r.data.kept_dates as { occurrence_id?: unknown; occurrence_date?: unknown }[] : [];
      const list = kept.filter((k) => k.occurrence_id !== a.date.id && typeof k.occurrence_date === 'string').map((k) => shortDay(k.occurrence_date as string));
      if (open.current === a) setKeeps(list);
      return list;
    } catch (e) {
      if (open.current === a) setProblem(isNetworkFailure(e) ? NO_SIGNAL_CHANGE : refusalWords(messageOf(e), commandErrorMessage(e)));
      return null;
    }
  };
  const later = date ? coming.filter((d) => isOn(d) && d.occurrence_date > date.occurrence_date) : [];
  const onSave: OnSave = (...args) => {
    const change = enabled && date && isOn(date) && later.length > 0 && !open.current
      ? changeOf(ws, date, args[0], args[1] ?? [], parts, (id) => venues.data?.find((v) => v.id === id)?.name ?? (id ? 'the new venue' : 'no venue')) : null;
    if (!change || !date) return save(...args);
    return new Promise<SaveResult>((done) => {
      const a = { change, date, args, done };
      open.current = a;
      setOnwards(false); setKeeps(null); setProblem(null); setAsk(a);
    });
  };
  const pick = (on: boolean) => {
    setOnwards(on);
    setProblem(null);
    if (on && ask && keeps === null) void readKeeps(ask);
  };
  const send = async () => {
    const a = open.current;
    if (!a || sending.current) return;
    sending.current = true;
    setBusy(true);
    setProblem(null);
    try {
      if (onwards && keeps === null) {
        const list = await readKeeps(a);
        // Dates that keep their own are shown before anything is saved.
        if (!list || list.length > 0) return;
      }
      const day = a.date.occurrence_date;
      const step: WriteStep = { part: a.args[0][0].part, target: 'series', id: ws.series.id, version: ws.series.version, command: a.change.forward(day), order: 1 };
      const both: WriteStep[] = a.change.first ? [{ ...a.change.first, together: true }, { ...step, together: true }] : [step];
      const r = onwards ? await save(both, [], undefined, { noUndo: true, ranNothing: (raw) => !raw.network }) : await save(...a.args);
      if (open.current !== a) { a.done(r); return; }
      if (r.ok && onwards) {
        for (const d of [a.date, ...later]) {
          void qc.invalidateQueries({ queryKey: dateDetailQueryKey(d.id, uid) });
          void qc.invalidateQueries({ queryKey: occurrenceProgrammeQueryKey(d.id) });
        }
      }
      if (r.busy) return;
      // One date refused: today's save, so its own sheet says why. Everything else stays here to try again.
      if (r.ok || (!onwards && !r.raw?.network)) finish(r);
      else setProblem(!r.raw || r.raw.network ? NO_SIGNAL_CHANGE : refusalWords(r.raw.text, r.error || NO_SIGNAL_CHANGE));
    } finally { sending.current = false; setBusy(false); }
  };
  const node = ask ? (
    <WhichDatesSheet what={ask.change.what} day={shortDay(ask.date.occurrence_date)} from={ask.change.from} to={ask.change.to} onwards={onwards} keeps={keeps ?? []}
      booked={bookedOn(onwards ? [ask.date, ...later] : [ask.date])} busy={busy} problem={problem} onPick={pick} onSave={() => { void send(); }} onClose={() => { if (!sending.current) drop(); }} />
  ) : null;
  return { onSave, node };
}

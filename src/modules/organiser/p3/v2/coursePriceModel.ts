// "Price and joining" for a course: from the workspace to the page's props, and back to ONE series.upsert.
// Pure apart from the typed draft at the bottom, which lives on the phone. Class counting is the public page's own.

import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { allItems } from '@/modules/organiser/events/programmeSeriesModel';
import { seriesTree } from '@/modules/organiser/p3/data/sessions';
import { ownerPassesFromStored, upsertCommand, type CoursePassKind, type OwnerCommand, type OwnerPass } from '@/modules/organiser/shared/seriesCommands';
import { courseLadderModel } from '@/modules/event-page/bento/blocks/courseLadderModel';
import type { EventPageSnapshotOccurrence } from '@/modules/event-page/types';
import { addDaysToKey, londonWallClockNowIso } from '@/lib/londonDate';
import type { CoursePriceValues } from './CoursePricePage';

type LateJoin = { rule: 'no' } | { rule: 'any' } | { rule: 'upto'; up_to: number } | null;

export interface CoursePriceView {
  saved: CoursePriceValues;
  /** Classes of the run on screen, cancelled ones left out: "Tue 19 Jan". */
  classDates: string[];
  nextClass: number | null;
  link: string | null;
  dropIn: boolean;
  locked: boolean;
}

const shortDate = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const priceText = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

const lateJoinOf = (raw: unknown): LateJoin => {
  const r = raw as { rule?: unknown; up_to?: unknown } | null | undefined;
  if (r?.rule === 'no' || r?.rule === 'any') return { rule: r.rule };
  return r?.rule === 'upto' && Number.isInteger(r.up_to) && (r.up_to as number) >= 1 ? { rule: 'upto', up_to: r.up_to as number } : null;
};

/** The list offers class 2 to the last but one: "up to class 1" is "no", "up to the last class" (or past it) is "any". */
const fitLate = (v: CoursePriceValues, count: number): CoursePriceValues => {
  if (v.late !== 'upto' || count === 0) return v;
  if (v.upTo <= 1) return { ...v, late: 'no', upTo: 2 };
  return v.upTo >= count ? { ...v, late: 'any', upTo: 2 } : v;
};

/** The stored price of one kind, read even from a list the team shaped (that list is only shown). */
const storedPrice = (passes: unknown, kind: CoursePassKind): string => {
  const e = (Array.isArray(passes) ? passes : []).find((p) => (p as { kind?: unknown } | null)?.kind === kind) as { price?: unknown } | undefined;
  const raw = typeof e?.price === 'string' ? e.price.trim() : e?.price;
  const n = raw === '' || raw == null ? NaN : Number(raw);
  return Number.isFinite(n) && n >= 0 ? priceText(n) : '';
};

/** The dates as the public ladder reads them, oldest first. Times are London wall-clock digits (ADR-002). */
function ladderDates(ws: EventWorkspace, now: string): EventPageSnapshotOccurrence[] {
  const usualEnd = allItems(seriesTree(ws)).map((i) => (i.end ?? '').slice(0, 5)).filter(Boolean).sort().pop() ?? '';
  const over = (d: EventWorkspace['dates'][number]) => {
    const start = d.materialised_start_utc?.slice(11, 16) ?? '';
    if (!start) return d.occurrence_date < now.slice(0, 10);
    const end = usualEnd || start;
    return `${end < start ? addDaysToKey(d.occurrence_date, 1) : d.occurrence_date}T${end}` < now.slice(0, 16);
  };
  return [...ws.dates].sort((a, b) => a.occurrence_date.localeCompare(b.occurrence_date) || a.id.localeCompare(b.id)).map((d) => ({
    occurrenceId: d.id, localDate: d.occurrence_date, isCancelled: d.lifecycle_status === 'cancelled', isPast: over(d), blockNo: d.block_no ?? null,
  }) as unknown as EventPageSnapshotOccurrence);
}

export function coursePriceView(ws: EventWorkspace, now: string = londonWallClockNowIso()): CoursePriceView {
  const s = ws.series;
  const { rows } = courseLadderModel(ladderDates(ws, now));
  const next = rows.find((r) => r.isNext);
  const block = next?.blockNo ?? rows[rows.length - 1]?.blockNo;
  const classDates = rows.filter((r) => r.blockNo === block && r.weekNumber != null).map((r) => shortDate(r.occurrence.localDate as unknown as string));
  const dropIn = s.signup_rule === 'drop_in';
  const late = lateJoinOf(s.late_join);
  const raw: CoursePriceValues = {
    course: storedPrice(s.passes, 'course'), oneClass: storedPrice(s.passes, 'one_class'),
    late: dropIn || !late ? 'unset' : late.rule, upTo: !dropIn && late?.rule === 'upto' ? late.up_to : 2,
  };
  return {
    saved: fitLate(raw, classDates.length), classDates, nextClass: next?.weekNumber ?? null,
    link: s.default_ticket_url?.trim() || null, dropIn, locked: ownerPassesFromStored(s.passes) === null,
  };
}

/** The ids new entries get. Made once per screen, so a retry after a lost answer sends the very same command. */
export type NewPassIds = Record<CoursePassKind, string>;

const NAMES: Record<CoursePassKind, string> = { course: 'Whole course', one_class: 'One class' };

/** One class first (the server's rule), then the whole course, then every entry without a kind as it was. */
function passesOf(stored: OwnerPass[], v: CoursePriceValues, ids: NewPassIds): OwnerPass[] {
  const entry = (kind: CoursePassKind, text: string): OwnerPass[] => {
    if (!text.trim()) return [];
    const before = stored.find((p) => p.kind === kind);
    return [{ ...(before ?? { id: ids[kind], name: NAMES[kind], currency: 'GBP' as const, kind }), price: Number(text.trim()) }];
  };
  return [...entry('one_class', v.oneClass), ...entry('course', v.course), ...stored.filter((p) => !p.kind)];
}

/** The one series.upsert for what was typed, with what Undo puts back; null when nothing changed. */
export function coursePriceSave(ws: EventWorkspace, view: CoursePriceView, v: CoursePriceValues, ids: NewPassIds): { command: OwnerCommand; before: Record<string, unknown> } | null {
  const s = ws.series;
  const stored = ownerPassesFromStored(s.passes);
  const storedLate = lateJoinOf(s.late_join);
  // The booking question on the same page saves on its own (saveSignupRule); here it only says whether late joining was asked.
  const dropIn = v.dropIn ?? view.dropIn;
  // Changed to book first: the question was not on screen before, so what is chosen now is what is saved.
  const sameLate = view.dropIn === dropIn && v.late === view.saved.late && (v.late !== 'upto' || v.upTo === view.saved.upTo);
  const typedLate: LateJoin = v.late === 'upto' ? { rule: 'upto', up_to: v.upTo } : v.late === 'unset' ? null : { rule: v.late };
  // An untouched choice goes back exactly as stored ("up to class 12" on an 8-class course shows as "any class").
  const late = sameLate ? storedLate : typedLate;
  const passes = stored && passesOf(stored, v, ids);
  const samePasses = !stored || JSON.stringify(passes) === JSON.stringify(passesOf(stored, view.saved, ids));
  if (samePasses && (dropIn || sameLate)) return null;
  const name = s.name ?? '';
  return {
    // A drop-in course has no late question, so its save never sends the key: a stored rule stays (P789).
    command: upsertCommand({ name, ...(passes ? { default_passes: passes } : {}), ...(dropIn ? {} : { late_join: late }) }),
    before: { name, default_passes: s.passes ?? [], late_join: s.late_join ?? null },
  };
}

// ---- what is typed but not saved: one draft per event, on this phone ----

export const coursePriceDraftKey = (seriesId: string) => `coursepricedraft:${seriesId}`;
/** Storage can be blocked or full: the draft then lives as long as the tab does. */
type Draft = CoursePriceValues & { base?: CoursePriceValues };
const inTab = new Map<string, Draft>();
const same = (a: CoursePriceValues | undefined, b: CoursePriceValues) =>
  !!a && a.course === b.course && a.oneClass === b.oneClass && a.late === b.late && a.upTo === b.upTo && !!a.dropIn === !!b.dropIn;

const isDraft = (d: unknown): d is CoursePriceValues => {
  const v = d as Partial<CoursePriceValues> | null;
  return !!v && typeof v === 'object' && typeof v.course === 'string' && typeof v.oneClass === 'string'
    && ['unset', 'no', 'upto', 'any'].includes(v.late as string) && Number.isInteger(v.upTo);
};

/** `base`: what was saved when this was typed. A draft over values that changed since is dropped (P789). */
export function writeCoursePriceDraft(seriesId: string, v: CoursePriceValues | null, base?: CoursePriceValues): void {
  const key = coursePriceDraftKey(seriesId);
  const d: Draft | null = v && { ...v, base };
  if (d) inTab.set(key, d); else inTab.delete(key);
  try { if (d) window.localStorage.setItem(key, JSON.stringify(d)); else window.localStorage.removeItem(key); } catch { /* storage blocked or full */ }
}

/** After a save: forget what was sent, but not something typed since (the page was closed and opened again meanwhile). */
export function clearSentDraft(seriesId: string, sent: CoursePriceValues): void {
  const now = inTab.get(coursePriceDraftKey(seriesId));
  if (!now || same(now, sent)) writeCoursePriceDraft(seriesId, null);
}

/** What the page starts from: the draft when there is one, else what is saved. Team-set prices and a hidden question are never drafted. */
export function coursePriceStart(seriesId: string, view: CoursePriceView): CoursePriceValues {
  const key = coursePriceDraftKey(seriesId);
  let d: Draft | null | undefined = inTab.get(key);
  if (!d) { try { d = JSON.parse(window.localStorage.getItem(key) ?? 'null'); } catch { d = null; } }
  if (!isDraft(d) || !same((d as Draft).base, { ...view.saved, dropIn: view.dropIn })) return view.saved;
  const { base: _base, ...typed } = d as Draft;
  return {
    ...fitLate(typed, view.classDates.length),
    ...(view.locked ? { course: view.saved.course, oneClass: view.saved.oneClass } : {}),
    ...((typed.dropIn ?? view.dropIn) ? { late: 'unset' as const, upTo: 2 } : {}),
  };
}

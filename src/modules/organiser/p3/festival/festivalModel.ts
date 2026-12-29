// The admin festival screens' shapes and edits. Pure: no React, no client.
// The programme and the passes are kept exactly as the workspace read returned them; an edit changes only the
// keys it is about, because series.set_program deletes whatever a save leaves out and passes are stored whole.
import { ROLLOVER_HOUR } from '@/lib/programDayRollover';
import { addDaysToKey } from '@/lib/londonDate';
import type { EventWorkspace } from '../../events/eventModel';
import { profileTypeOf } from '../../events/programmeSeriesModel';
import { SESSION_TYPES, isEditableRole, sessionLevels, type DraftSession } from '../../shared/programmeModel';
import { shortLabel } from '../v2/whenModel';

const MAX_DAYS = 14;
export const addDays = addDaysToKey;
export const dayWord = shortLabel;

export type FestSession = DraftSession & { section: string };
/** `offset` = the stored date_offset_days: what names a day in every edit. */
export type Day = { date: string; sessions: FestSession[]; offset: number };
export type Pass = { id: string; name: string; price: string; early: string; currency: string; note: string; days: string[] };
export type PlaceRow = { id: string; name: string; where: string | null };
export type NewState = { name: string; who: string; first: string; last: string; place: string; placeId?: string; link: string; flyer: boolean; busy?: boolean; failed?: string };
export type Sheet =
  | { kind: 'closed' } | { kind: 'pass'; id: string | null; failed?: string } | { kind: 'move'; to: string; busy?: boolean; failed?: string }
  | { kind: 'copy'; to: string; busy?: boolean; done?: boolean; failed?: string; locked?: boolean } | { kind: 'link'; failed?: string }
  | { kind: 'addDay'; failed?: string } | { kind: 'dropDay'; date: string; failed?: string };

type Raw = Record<string, unknown>;
interface RawItem { item: Raw; people: Raw[] }
interface RawSection { section: Raw; items: RawItem[] }
interface RawDay { day: Raw; sections: RawSection[] }
export type Tree = RawDay[];

const obj = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number => (typeof v === 'number' ? v : 0);
const hhmm = (v: unknown) => str(v).slice(0, 5);
const top = (list: Raw[], key: string) => list.reduce((m, r) => Math.max(m, num(r[key])), -1);

const newDay = (at: { day_index: number; date_offset_days: number; sort_order: number }): RawDay => ({ day: { ...at, label: null }, sections: [] });

/** The stored programme, in day order. A festival with no stored day yet reads as one empty first day. */
export function treeOf(program: unknown): Tree {
  const days = arr(program).map((d): RawDay => ({
    day: obj(obj(d).day),
    sections: arr(obj(d).sections).map((s) => ({
      section: obj(obj(s).section),
      items: arr(obj(s).items).map((i) => ({ item: obj(obj(i).item), people: arr(obj(i).people).map(obj) })),
    })),
  })).sort((a, b) => num(a.day.date_offset_days) - num(b.day.date_offset_days));
  return days.length ? days : [newDay({ day_index: 0, date_offset_days: 0, sort_order: 0 })];
}

/** What series.set_program takes: every row as read. Only a person's order has another name on the way in (`sort`). */
export const programDays = (tree: Tree): unknown[] => tree.map((d) => ({
  ...d.day,
  sections: d.sections.map((s) => ({
    ...s.section,
    items: s.items.map((i) => ({ ...i.item, people: i.people.map((p) => ({ ...p, sort: num(p.sort_order) })) })),
  })),
}));

const SECTION_WORD: Record<string, string> = { classes: 'Classes', masterclass: 'Masterclasses', party: 'Party', social: 'Party', showcase: 'Showcase', competition: 'Competition' };
const KIND_FOR: Record<string, string> = { class: 'classes', masterclass: 'masterclass', party: 'party', performance: 'showcase' };

const levelsOf = (item: Raw) => sessionLevels({ type: str(item.type), levels: arr(item.level_keys).filter((l): l is string => typeof l === 'string') });
const personKey = (id: unknown, role: unknown) => `${String(id)}|${String(role ?? '')}`;

const viewOf = (kind: string, { item, people }: RawItem): FestSession => ({
  key: str(item.id), original: null, type: str(item.type) || null, title: str(item.title), start: hhmm(item.start_time), end: hhmm(item.end_time),
  levels: levelsOf(item), removed: false, section: SECTION_WORD[kind] ?? 'Classes',
  people: people.map((p) => ({ id: str(p.profile_id), name: str(p.display_name).trim() || 'Unnamed', role: str(p.role) || null, origin: 'stored', removed: false })),
});

export const daysOf = (tree: Tree, first: string): Day[] => tree.map((d) => ({
  offset: num(d.day.date_offset_days), date: addDays(first, num(d.day.date_offset_days)),
  sessions: d.sections.flatMap((s) => s.items.map((i) => viewOf(str(s.section.kind), i))),
}));

/** A start before the rollover hour belongs to the night before, so it reads last. */
export const startOrder = (start: string) => (Number(start.slice(0, 2)) < ROLLOVER_HOUR ? `1${start}` : `0${start}`);

/** One stored session with only the changed keys changed. */
function patched(at: RawItem, s: FestSession): RawItem {
  const { item, people } = at;
  const out: Raw = { ...item };
  if (s.title.trim() !== str(item.title).trim()) out.title = s.title.trim();
  if (s.start !== hhmm(item.start_time)) out.start_time = s.start || null;
  if (s.end !== hhmm(item.end_time)) out.end_time = s.end || null;
  // A kind the session sheet does not know (a competition) keeps its people and levels: the sheet would drop them.
  if (!(SESSION_TYPES as readonly string[]).includes(str(item.type))) return { item: out, people };
  if (s.type && s.type !== item.type) out.type = s.type;
  if ([...s.levels].sort().join() !== [...levelsOf(item)].sort().join()) out.level_keys = s.levels;
  const want = (s.people ?? []).filter((p) => !p.removed);
  const wantKeys = new Set(want.map((p) => personKey(p.id, p.role)));
  const had = new Set(people.map((p) => personKey(p.profile_id, p.role)));
  const kept = people.filter((p) => wantKeys.has(personKey(p.profile_id, p.role)));
  return { item: out, people: [...kept, ...addedPeople(want.filter((p) => !had.has(personKey(p.id, p.role))), top(kept, 'sort_order'))] };
}
const addedPeople = (list: NonNullable<DraftSession['people']>, after: number): Raw[] => list.flatMap((p, i) => (isEditableRole(p.role)
  ? [{ profile_id: p.id, profile_type: profileTypeOf(p.role), role: p.role, level: null, sort_order: after + 1 + i }] : []));

const intoSection = (d: RawDay, kind: string, row: RawItem): RawDay => {
  const same = d.sections.filter((s) => s.section.kind === kind);
  const to = same.find((s) => !s.section.label_override) ?? same[0];
  if (!to) return { ...d, sections: [...d.sections, { section: { kind, label_override: null, sort_order: top(d.sections.map((s) => s.section), 'sort_order') + 1 }, items: [row] }] };
  const last = { ...row, item: { ...row.item, sort_order: top(to.items.map((i) => i.item), 'sort_order') + 1 } };
  return { ...d, sections: d.sections.map((s) => (s === to ? { ...s, items: [...s.items, last] } : s)) };
};
const without = (tree: Tree, key: string): Tree => tree.map((d) => ({ ...d, sections: d.sections.map((s) => ({ ...s, items: s.items.filter((i) => i.item.id !== key) })) }));

/** Add or change one session on the day at `offset`. Every other row goes back as it was read. */
export function putSession(tree: Tree, offset: number, s: FestSession): Tree {
  const at = tree.flatMap((d) => d.sections.flatMap((x) => x.items)).find((i) => !!s.key && i.item.id === s.key);
  const kind = KIND_FOR[s.type ?? ''] ?? 'classes';
  const row: RawItem = at ? patched(at, s) : {
    item: { title: s.title.trim(), type: s.type, start_time: s.start || null, end_time: s.end || null, level_keys: s.levels, sort_order: 0 },
    people: addedPeople((s.people ?? []).filter((p) => !p.removed), -1),
  };
  if (at && row.item.type === at.item.type) {
    return tree.map((d) => ({ ...d, sections: d.sections.map((x) => ({ ...x, items: x.items.map((i) => (i === at ? row : i)) })) }));
  }
  return (at ? without(tree, s.key) : tree).map((d) => (num(d.day.date_offset_days) === offset ? intoSection(d, kind, row) : d));
}
export const dropSession = (tree: Tree, key: string): Tree => without(tree, key);

const lastOffset = (tree: Tree) => top(tree.map((d) => d.day), 'date_offset_days');
export const canAddDay = (tree: Tree) => lastOffset(tree) + 1 < MAX_DAYS;
export const addDay = (tree: Tree): Tree => {
  const days = tree.map((d) => d.day);
  return [...tree, newDay({ day_index: top(days, 'day_index') + 1, date_offset_days: lastOffset(tree) + 1, sort_order: top(days, 'sort_order') + 1 })];
};
/** Takes one day out; every other day keeps its own date. The first day anchors the dates, so it never goes. */
export const dropDay = (tree: Tree, offset: number): Tree => (offset === 0 ? tree : tree.filter((d) => num(d.day.date_offset_days) !== offset));
/** The empty days a new festival starts with. */
export const blankDays = (n: number): unknown[] => programDays(Array.from({ length: n }, (_, i) => newDay({ day_index: i, date_offset_days: i, sort_order: i })));

/** The festival's first day, as the server reads it: the stored start, else its one date. */
export const firstDayOf = (ws: Pick<EventWorkspace, 'series' | 'dates'>): string | null =>
  ws.series.default_start_date?.slice(0, 10) ?? ws.dates.map((d) => d.occurrence_date).sort()[0] ?? null;

// ---- passes ----

const passId = (raw: Raw, i: number) => str(raw.id) || `row-${i}`;
const passView = (raw: Raw, i: number): Pass => ({
  id: passId(raw, i), name: str(raw.name), price: raw.price == null ? '' : String(raw.price), early: raw.early_bird_price == null ? '' : String(raw.early_bird_price), currency: str(raw.currency) || 'GBP', note: str(raw.description),
  days: arr(raw.covers_days).filter((d): d is string => typeof d === 'string'),
});
export const passesOf = (raw: unknown): Pass[] => arr(raw).map((p, i) => passView(obj(p), i));
/** Passes whose days were all taken off: the server leaves covers_days []. (A pass that never named days has no such key.) */
export const droppedPasses = (raw: unknown): string[] => arr(raw).map(obj).filter((p) => Array.isArray(p.covers_days) && p.covers_days.length === 0).map((p) => str(p.name));

/** The stored list with one pass added or changed: only the keys that differ are written, every other key stays. */
export function putPass(raw: unknown, p: Pass, newId: string): Raw[] {
  const list = arr(raw).map(obj);
  const id = p.id === 'new' ? newId : p.id;
  const at = list.findIndex((x, i) => passId(x, i) === id);
  if (at < 0) {
    return [...list, { id, name: p.name.trim(), price: Number(p.price), ...(p.early ? { early_bird_price: Number(p.early) } : {}), currency: p.currency, ...(p.note.trim() ? { description: p.note.trim() } : {}), covers_days: p.days }];
  }
  const was = passView(list[at], at);
  const out: Raw = { ...list[at] };
  if (p.name.trim() !== was.name.trim()) out.name = p.name.trim();
  if (p.price !== was.price) out.price = Number(p.price);
  if (p.early !== was.early) out.early_bird_price = p.early ? Number(p.early) : null;
  if (p.currency !== was.currency) out.currency = p.currency;
  if (p.note.trim() !== was.note.trim()) out.description = p.note.trim() || null;
  if (p.days.join() !== was.days.join()) out.covers_days = p.days;
  return list.map((x, i) => (i === at ? out : x));
}
export const dropPass = (raw: unknown, id: string): Raw[] => arr(raw).map(obj).filter((x, i) => passId(x, i) !== id);

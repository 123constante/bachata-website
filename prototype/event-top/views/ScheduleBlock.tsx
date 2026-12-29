import { useMemo, useState } from 'react';
import { flags } from '@/lib/featureFlags';
import { usePeopleBadges, linkFor, nameFor, type PersonBadge } from '@/modules/person-page/badges';
import { Link } from 'react-router-dom';
import { BentoTile } from '@/modules/event-page/bento/BentoTile';
import { BLOCK_COLORS, BLOCK_TITLES } from '@/modules/event-page/bento/BentoGrid';
import {
  orderSessionsForDisplay,
  useProgramItems,
  useProgramSections,
  useOccurrenceProgram,
  type Person,
  type ProgramSection,
  type ScheduleSession,
  type SessionLevel,
} from '@/modules/event-page/sections/EventScheduleGrid';
import { PersonChip } from '@/modules/event-page/bento/blocks/schedule/PersonChip';
import { TeachThisButton } from '@/modules/event-page/bento/blocks/schedule/TeachThisButton';
import { emptyScheduleView } from '@/modules/event-page/bento/blocks/schedule/emptyScheduleView';
import { isRealDateKey, londonDaysBetweenKeys, londonTodayKey } from '@/lib/londonDate';

// --- Level -> text map ---------------------------------------------------
const LEVEL_LABEL_FULL: Record<SessionLevel, string> = {
  beginner:     'Beginner',
  improver:     'Improver',
  intermediate: 'Intermediate',
  advanced:     'Advanced',
  open_level:   'Open level',
};
const LEVEL_ORDER: SessionLevel[] = ['beginner', 'improver', 'intermediate', 'advanced', 'open_level'];

// ─── Session classification helpers ──────────────────────────────────────────

const isClassyType = (type: string): boolean =>
  type === 'class' || type === 'masterclass';

// Default-name detection — used to suppress redundant "Class", "Class 1",
// "Classes 1", "Masterclass 2" titles inside rank cards. The rank IS the
// scaffold; the title only earns space when it adds new info.
const isDefaultClassTitle = (title: string): boolean =>
  /^(class|classes|masterclass|masterclasses)(\s+\d+)?$/i.test(title.trim());

// Same idea for parties: "Party", "Social" and their numbered cousins are
// generic default labels (set by Smart Import / seeds), not distinctive event
// names. The PARTY section header above already says it's a party, so showing
// "Social" / "Party" inside the card is duplicate noise.
const isDefaultPartyTitle = (title: string): boolean =>
  /^(party|parties|social|socials)(\s+\d+)?$/i.test(title.trim());

// Organiser-declared level, in plain words. Abbreviated ranges ("IMP/INT",
// "Beg/Adv") read as jargon to a new dancer, so ranges are spelled out:
//   - no levels          -> null (nothing declared; caller renders no level line)
//   - open_level         -> "Open level" (5th value, exclusive with the named 4)
//   - 1 level            -> "Beginner" / "Improver" / "Intermediate" / "Advanced"
//   - contiguous run     -> "Improver to Intermediate", "Beginner to Advanced"
//   - non-contiguous     -> "Beginner and Advanced", "Beginner, Intermediate and Advanced"
// Never "all levels" -- open_level is the platform term for "anyone".
export const levelPhraseFor = (levels: SessionLevel[]): string | null => {
  if (levels.length === 0) return null;
  if (levels.includes('open_level')) return 'Open level';
  const sorted = Array.from(new Set(levels)).sort(
    (a, b) => LEVEL_ORDER.indexOf(a) - LEVEL_ORDER.indexOf(b),
  );
  const words = sorted.map((l) => LEVEL_LABEL_FULL[l]);
  if (words.length === 1) return words[0];
  const contiguous = sorted.every(
    (l, i) => i === 0 || LEVEL_ORDER.indexOf(l) === LEVEL_ORDER.indexOf(sorted[i - 1]) + 1,
  );
  if (contiguous) return `${words[0]} to ${words[words.length - 1]}`;
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
};

// Source label for the level the ORGANISER declared on the session. The
// dancer-rated level is series-wide and rendered by DerivedLevelBadge with its
// own "Dancers rate:" label, so each source is always named.
export const ORGANISER_LEVEL_LABEL = 'Organiser says:';

// Schedule text colours. The shared brass (--bento-accent, 4.66:1 on the tile)
// and muted (--bento-fg-muted, 4.93:1) tokens drop below 4.5:1 on the
// multi-room stripe (raised + 8% white): 3.65:1 and 3.86:1. These are the same
// hues lifted in lightness so programme text holds >= 4.5:1 on every schedule
// background -- proved in __tests__/scheduleLevelLabels.test.tsx.
export const SCHEDULE_TEXT_ACCENT = 'hsl(38 50% 66%)';
export const SCHEDULE_TEXT_MUTED = 'hsl(41 22% 70%)';

// One "Special tonight" chip per date block (not per row): shown when any
// live (non-cancelled) session visible for the active date was added for that
// date only. When only SOME sessions are one-offs, the chip names them, so a
// dancer can still tell which session is the special one without a badge
// repeating on every row.
//
// "Tonight" only when the block's date IS today in London (owner walk
// 2026-10-08: a date a week away read "Special tonight"). Tomorrow reads
// "tomorrow", any other date names it ("Special on Thu 15 Oct"), and a block
// whose date is unknown says "on this date".
export const SPECIAL_TONIGHT_TEXT = '\u2605 Special tonight';
export const specialDateLabel = (dateKey: string | null | undefined, todayKey: string): string => {
  if (!dateKey || !isRealDateKey(dateKey)) return '\u2605 Special on this date';
  const days = londonDaysBetweenKeys(todayKey, dateKey);
  if (days === 0) return SPECIAL_TONIGHT_TEXT;
  if (days === 1) return '\u2605 Special tomorrow';
  const when = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
    .format(new Date(`${dateKey}T12:00:00Z`))
    .replace(',', '');
  return `\u2605 Special on ${when}`;
};
const specialTonightFor = (
  sessions: ScheduleSession[],
): { show: boolean; names: string[] } => {
  const live = sessions.filter((s) => !s.cancelled);
  const special = live.filter((s) => s.addedOnly === true);
  if (special.length === 0) return { show: false, names: [] };
  if (special.length === live.length) return { show: true, names: [] };
  const names = special.map((s) => {
    const title = (s.title ?? '').trim();
    const generic = title.length === 0 || isDefaultClassTitle(title) || isDefaultPartyTitle(title);
    const label = generic ? s.type.charAt(0).toUpperCase() + s.type.slice(1) : title;
    return s.startMins !== null ? `${label} (${fmtMins12(s.startMins)})` : label;
  });
  return { show: true, names: Array.from(new Set(names)) };
};
const SpecialTonightChip = ({ label, names }: { label: string; names: string[] }) => (
  <div
    data-testid="schedule-special-tonight"
    className="mb-[6px] inline-block rounded-[10px] px-2 py-0.5"
    style={{
      fontSize: '12px',
      fontWeight: 700,
      color: SCHEDULE_TEXT_ACCENT,
      border: `1px solid ${SCHEDULE_TEXT_ACCENT}`,
    }}
    title="Added for this date only"
  >
    <span style={{ letterSpacing: '0.06em', textTransform: 'uppercase' }}>{label}</span>
    {names.length > 0 && <span style={{ fontWeight: 600 }}>: {names.join(', ')}</span>}
  </div>
);

type ScheduleBlockProps = {
  eventId: string | null;
  /** Phase C — when the visitor is viewing a specific occurrence date,
   *  the schedule shows that occurrence's merged program (cancelled
   *  sessions hidden, time/title overrides applied, hidden people
   *  removed) via get_occurrence_program_v1. Null/undefined = series
   *  mode (default behaviour, calls get_event_program_v1). */
  occurrenceId?: string | null;
  /** Whether the resolved occurrence is cancelled. When true we do NOT fall
   *  back to the series program if the per-occurrence program is empty -- an
   *  empty cancelled-occurrence program is intentional (contract #24) and is
   *  surfaced via the cancellation banner, not the schedule tile. */
  occurrenceCancelled?: boolean;
  /** The date's own start-end text from the page model ("8:00 pm - 11:30 pm"): the series time, or a date's override. Shown ONLY when there is no programme, in place of "Schedule coming soon" (launch walk S2). */
  fallbackTimeLabel?: string | null;
  /** The date has no timed session (admin 20261109920000): say so instead of a time. */
  timeToBeConfirmed?: boolean;
  /** The viewed date's London YYYY-MM-DD (the page's occurrence). Decides
   *  whether the one-off chip says "tonight"; falls back to the sessions' day. */
  occurrenceDate?: string | null;
};

// ─── Format helpers ──────────────────────────────────────────────────────────

const fmtMins12 = (mins: number): string => {
  const h24 = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  const h12 = h24 === 0 ? 12 : h24 > 12 ? h24 - 12 : h24;
  const ampm = h24 < 12 ? 'AM' : 'PM';
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
};

const fmtDuration = (startMins: number, endMins: number): string => {
  const diff = Math.max(0, endMins - startMins);
  if (diff < 60) return `${diff} MIN`;
  const hrs = diff / 60;
  if (Number.isInteger(hrs)) return hrs === 1 ? '1 HR' : `${hrs} HRS`;
  return diff < 90 ? `${diff} MIN` : `${hrs.toFixed(1)} HRS`;
};

const fmtDayPill = (day: string): string => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return day;
  const anchored = new Date(`${day}T12:00:00`);
  if (Number.isNaN(anchored.getTime())) return day;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric' }).format(anchored);
    return parts.toUpperCase();
  } catch {
    return day;
  }
};

// ─── Role label ──────────────────────────────────────────────────────────────

const roleLabelFor = (session: ScheduleSession): string | null => {
  if (session.people.length === 0) return null;
  const isParty = session.type === 'party';
  const hasDj = session.people.some((p) => p.profileType === 'dj');
  if (isParty) return hasDj ? 'DJ' : 'PERFORMING';
  return 'TEACHING';
};

// ─── Person link (only clickable item inside a session) ──────────────────────

// ─── Time section header ─────────────────────────────────────────────────────
//
// Renders a horizontal time anchor above the session(s) at that time:
//
//   9:00 PM  · 1 HR · pick your level
//
// "pick your level" suffix only appears when the time slot holds 2+ classy
// sessions (a parallel class group). For a solo class or party, just time + dur.

// F.2.e — TimeSection (formerly defined here) was unused after the per-row
// time-on-the-right refactor. Kept its name in the row-component comments
// below as a historical reference; the component itself is deleted.

// Hover text for the masterclass tag (card + single-room headline).
const MASTERCLASS_TOOLTIP = 'Masterclass - premium session with a master instructor';

// ─── Section header — "centered with rules" pattern (D style) ────────────────
//
// Sits above a run of consecutive same-kind slots. Replaces the per-row
// CLASS / PARTY pill so the type label appears once per section instead of
// once per time row.

const SectionHeader = ({ label }: { label: string }) => (
  <div className="my-[4px] flex items-center gap-[10px]">
    <span
      className="block h-px flex-1"
      style={{ background: 'hsl(var(--bento-accent) / 0.30)' }}
    />
    <span
      className="font-mono text-[10px] font-semibold uppercase"
      style={{
        letterSpacing: '0.18em',
        color: 'hsl(var(--bento-accent))',
      }}
    >
      {label}
    </span>
    <span
      className="block h-px flex-1"
      style={{ background: 'hsl(var(--bento-accent) / 0.30)' }}
    />
  </div>
);

// ─── Rank card — used for every class / masterclass session ──────────────────
//
// Layout: serif rank headline (Imp / Adv / Master / All / Class) at the top,
// optional non-default title below, optional room subtitle, optional teacher
// avatars at the bottom. All centred. The card itself sits as a small
// "compartment" — bento-surface (deeper than tile body) + brass hairline.
//
// Sized for use inside a 1–3 column grid below a TimeSection. Minimum width
// works at ~95px (mobile, 3-up); grows happily to full tile width for solo
// classes (1-up).
//
// `inGrid=true` keeps the dark compartment styling (bento-surface bg + brass
// hairline) which gives parallel cards the visual delineation they need to
// read as separate options. Solo cards (`inGrid=false`) drop the card and
// sit flat against the tile body, matching the Party section's treatment.

// ─── Day tabs ────────────────────────────────────────────────────────────────

const DayTabs = ({
  days,
  active,
  onPick,
}: {
  days: string[];
  active: string;
  onPick: (day: string) => void;
}) => (
  <div
    className="-mx-1 mb-3 flex shrink-0 gap-1 overflow-x-auto pb-1"
    style={{ scrollbarWidth: 'none' }}
  >
    {days.map((day) => {
      const selected = day === active;
      return (
        <button
          key={day}
          type="button"
          onClick={() => onPick(day)}
          className="flex-shrink-0 rounded-full px-[10px] py-[4px] text-[12px] font-bold uppercase tracking-[0.06em] transition-transform duration-150 active:scale-[0.97]"
          style={
            selected
              ? {
                  background: 'hsl(var(--bento-accent))',
                  color: 'hsl(var(--bento-surface))',
                  border: '1px solid hsl(var(--bento-accent))',
                }
              : {
                  background: 'transparent',
                  color: 'hsl(var(--bento-fg))',
                  border: '1px solid var(--bento-hairline)',
                }
          }
        >
          {fmtDayPill(day)}
        </button>
      );
    })}
  </div>
);

// ─── Normalization (sort + overnight fold) ───────────────────────────────────

// Display order + overnight fold. Ordering is delegated to
// orderSessionsForDisplay (EventScheduleGrid) so the bento and legacy surfaces
// cannot drift: timed sessions chronological, a time-less session inheriting
// the start of the timed session it follows in program order. That helper is a
// single total order, so no non-transitive comparator reaches Array#sort.
// Overnight fold only runs when both ends are known.
const normalize = (sessions: ScheduleSession[]): ScheduleSession[] => {
  if (!sessions.length) return [];
  return orderSessionsForDisplay(sessions).map((s) => {
    if (s.startMins === null || s.endMins === null) return s;
    let end = s.endMins;
    if (end > 0 && end <= s.startMins) end += 24 * 60;
    return { ...s, endMins: end };
  });
};

// ─── Time-slot grouping ──────────────────────────────────────────────────────
//
// Group consecutive sessions sharing a start_time into a single "slot". The
// slot is "parallel-classy" only when it has 2+ sessions AND every session in
// it is class/masterclass — that's when we render side-by-side rank cards
// under a "pick your level" header. Mixed-type or solo slots stack vertically.

type Slot = {
  startMins: number | null;
  endMins: number | null;
  sessions: ScheduleSession[];
  isParallelClassy: boolean;
  hasParty: boolean;
};

const groupIntoSlots = (sessions: ScheduleSession[]): Slot[] => {
  const slots: Slot[] = [];
  for (const s of sessions) {
    const last = slots[slots.length - 1];
    // Only merge into the previous slot when both share a NON-null start. Two
    // time-less sessions (startMins === null) must NOT collapse together --
    // null === null would merge unrelated rows -- so guard on non-null.
    if (last && s.startMins !== null && last.startMins === s.startMins) {
      last.sessions.push(s);
      last.endMins =
        last.endMins === null ? s.endMins
        : s.endMins === null ? last.endMins
        : Math.max(last.endMins, s.endMins);
    } else {
      slots.push({
        startMins: s.startMins,
        endMins: s.endMins,
        sessions: [s],
        isParallelClassy: false,
        hasParty: false,
      });
    }
  }
  for (const slot of slots) {
    slot.isParallelClassy =
      slot.sessions.length >= 2 && slot.sessions.every((s) => isClassyType(s.type));
    slot.hasParty = slot.sessions.some(
      (s) => s.type === 'party' || s.type === 'performance' || s.type === 'show',
    );
  }
  return slots;
};

// ─── Section grouping ────────────────────────────────────────────────────────
//
// Phase 2B step 2e — sections come from the database (event_program_sections,
// surfaced via get_event_program_sections_v1) when available, with the
// label_override the user typed in the editor. Falls back to the old
// type-inference grouping for legacy events that haven't been migrated to
// the program-tree tables (those events have no rows in
// event_program_sections, so the sections list is empty).
//
// Empty sections — sections the user added structurally before populating
// items — are surfaced too so the renderer can show a header + empty state.
// (Brief: "Don't hide it.")

type Section = {
  /** Stable id for React keys. Server uuid for db-backed sections; synthetic
   *  for legacy type-inferred sections. */
  id: string;
  /** Section kind: server enum ('classes', 'masterclass', 'party', 'social',
   *  'showcase', 'competition', 'concert', 'ceremony') for db-backed sections;
   *  derived 'class' | 'party' for legacy fallback. Used for aria-label and
   *  to decide whether a card row is partyish (range time format). */
  kind: string;
  /** Display label — `label_override` verbatim when the user provided one,
   *  otherwise derived from kind. CSS uppercases the rendered text either
   *  way; verbatim means we use the user's WORDS not their casing. */
  label: string;
  /** True when the slot block should render in 'range' format (party-style
   *  time header). Driven by content for db-backed sections, kind for
   *  legacy. */
  hasParty: boolean;
  slots: Slot[];
};

const KIND_LABEL: Record<string, string> = {
  classes: 'Classes',
  masterclass: 'Masterclass',
  party: 'Party',
  // Legacy `social` kind renders as "Party" — the word "social" is never shown.
  social: 'Party',
  showcase: 'Showcase',
  competition: 'Competition',
  concert: 'Concert',
  ceremony: 'Ceremony',
};

const labelFromKind = (kind: string, slots: Slot[]): string => {
  if (kind === 'classes') {
    // Singularise only when there's exactly one slot with one session — the
    // existing "CLASS" vs "CLASSES" rhythm. Empty sections default to plural.
    const isSingular =
      slots.length === 1 && (slots[0]?.sessions.length ?? 0) === 1;
    return isSingular ? 'Class' : 'Classes';
  }
  return KIND_LABEL[kind] ?? kind;
};

// Legacy fallback: derive sections from slot content. Used when the event has
// no rows in event_program_sections (pre-Phase-2B events) and for orphan slots
// whose section_id the sections RPC didn't return. A slot is a party when it
// holds any party/performance/show; a masterclass when EVERY session in it is a
// masterclass (type or section_kind); otherwise a class. The masterclass branch
// gives a time-less occurrence-added masterclass its own MASTERCLASS header
// (both party and masterclass carry section_id: null, so both route here).
const slotKind = (slot: Slot): 'party' | 'masterclass' | 'class' => {
  if (slot.hasParty) return 'party';
  // ONLY a TIME-LESS masterclass earns its own section. Before this arc the
  // kind was `hasParty ? 'party' : 'class'`, so a TIMED masterclass merged into
  // the surrounding class run; promoting it re-sectioned every legacy event
  // that has one (class 19:00 / masterclass 20:00 / class 21:00 went from one
  // section to three, each with its own spine label and rule).
  if (
    slot.startMins === null &&
    slot.sessions.length > 0 &&
    slot.sessions.every((s) => s.type === 'masterclass' || s.sectionKind === 'masterclass')
  ) {
    return 'masterclass';
  }
  return 'class';
};

const groupIntoSectionsLegacy = (slots: Slot[]): Section[] => {
  const sections: Section[] = [];
  for (const slot of slots) {
    const kind = slotKind(slot);
    const last = sections[sections.length - 1];
    if (last && last.kind === kind) {
      last.slots.push(slot);
    } else {
      sections.push({
        // Key off the first session's id -- startMins can be null for a
        // time-less slot, which would collide as `legacy-<kind>-null`.
        id: `legacy-${kind}-${slot.sessions[0]?.id ?? slot.startMins ?? 'x'}`,
        kind,
        label: '',
        hasParty: kind === 'party',
        slots: [slot],
      });
    }
  }
  // Apply label after slots are settled.
  return sections.map((s) => {
    if (s.kind === 'party') return { ...s, label: 'Party' };
    if (s.kind === 'masterclass') return { ...s, label: KIND_LABEL.masterclass };
    const isPlural = s.slots.length > 1 || (s.slots[0]?.sessions.length ?? 0) > 1;
    return { ...s, label: isPlural ? 'Classes' : 'Class' };
  });
};

// Phase 2B step 2e — primary path: walk the server-provided section list and
// bucket slots by their session's `sectionId`. Slots whose sessions have a
// `sectionId` not present in `programSections` (shouldn't normally happen —
// would mean items.section_id points at a section the section RPC didn't
// return) are appended via the legacy grouping as a defensive fallback so
// they're never dropped on the floor.
//
// Empty-section policy (2026-06-01 update -- supersedes the 2026-05-09 ruling):
//   The public page drops EVERY section that ends up with no slots, whether it
//   was structurally empty (itemCount === 0 -- a header the organiser added in
//   the editor but never populated) or had every session cancelled for this
//   occurrence. A public visitor should never see a "No sessions scheduled yet."
//   placeholder; empty scaffolding is an editor-preview concern, not something
//   to leak onto the live event page. (Whole-occurrence cancellation is a
//   separate path: get_occurrence_program_v1 returns [] when
//   lifecycle_status='cancelled', surfaced by the banner upstream.)
export const groupIntoSectionsFromServer = (
  slots: Slot[],
  programSections: ProgramSection[],
): Section[] => {
  const byId = new Map<string, Section>();
  const result: Section[] = [];

  for (const ps of programSections) {
    const isCustom = ps.labelOverride !== null;
    const section: Section = {
      id: ps.id,
      kind: ps.kind,
      label: isCustom ? ps.labelOverride! : labelFromKind(ps.kind, []),
      hasParty: ps.kind === 'party' || ps.kind === 'social' || ps.kind === 'showcase',
      slots: [],
    };
    byId.set(ps.id, section);
    result.push(section);
  }

  const orphaned: Slot[] = [];
  for (const slot of slots) {
    const sid = slot.sessions[0]?.sectionId ?? null;
    const target = sid ? byId.get(sid) : undefined;
    if (target) {
      target.slots.push(slot);
      // Section's hasParty refines once we know what's actually in it.
      if (slot.hasParty) target.hasParty = true;
    } else {
      orphaned.push(slot);
    }
  }

  // Re-derive labels for db-backed sections now that slot counts are settled
  // (singular/plural for 'classes' kind only — custom labels stay verbatim).
  for (const s of result) {
    const ps = programSections.find((p) => p.id === s.id);
    if (ps && ps.labelOverride === null) {
      s.label = labelFromKind(ps.kind, s.slots);
    }
  }

  if (orphaned.length > 0) {
    result.push(...groupIntoSectionsLegacy(orphaned));
  }

  // Drop every section with no surviving slots (see the function header
  // comment for the policy). Structurally-empty sections (itemCount === 0) and
  // all-cancelled-for-this-occurrence sections both fall away here, so the
  // public page never renders a "No sessions scheduled yet." placeholder.
  // Legacy/orphan synthetic sections always carry slots, so they survive.
  const filtered = result.filter((s) => s.slots.length > 0);

  // Each section takes the position of its earliest slot. `slots` already
  // arrives in display order (groupIntoSlots walks the
  // orderSessionsForDisplay-sorted session list) and slots are appended to a
  // section in that order, so slots[0] is the earliest and ranking by slot
  // INDEX is a single total order over integers -- transitive by construction.
  //
  // For an all-timed event this is identical to the previous "earliest
  // startMins" sort, since slot index ascends with start time. It additionally
  // gives a fully time-less section (a masterclass with no time) the program
  // position it inherited upstream, instead of sinking it to the end.
  const slotRank = new Map<Slot, number>();
  slots.forEach((slot, i) => slotRank.set(slot, i));
  // Anchor on the earliest TIMED slot, not slots[0]. orderSessionsForDisplay
  // maps a null start to -Infinity, so ANY time-less row lands at index 0 of
  // the day -- ranking on slots[0] let a single undated class drag its whole
  // section (20:00 sessions included) above an 18:00 masterclass. A section
  // with no timed slot at all still falls back to its first slot, which is what
  // gives a wholly time-less section its inherited program position.
  const rankOf = (s: Section): number => {
    const anchor = s.slots.find((sl) => sl.startMins !== null) ?? s.slots[0];
    return anchor ? slotRank.get(anchor) ?? Number.MAX_SAFE_INTEGER : Number.MAX_SAFE_INTEGER;
  };
  filtered.sort((a, b) => rankOf(a) - rankOf(b));

  return filtered;
};

// Occurrence mode (Occurrence Date Integrity arc, 2026-06-05) -- derive the
// section list from the program items' own section_id / section_kind /
// section_label, which get_occurrence_program_v1 already merges and re-anchors
// to the occurrence date. The series-level get_event_program_sections_v1 returns
// a template-anchored dayEventDate that will not match the re-anchored occurrence
// day, so its sections would be filtered out and custom labels lost. Reuse
// groupIntoSectionsFromServer so empty-drop / orphan-fallback / chronological
// sort behaviour is identical to series mode.
export const groupIntoSectionsFromItems = (slots: Slot[]): Section[] => {
  const seen = new Map<string, ProgramSection>();
  for (const slot of slots) {
    const s = slot.sessions[0];
    const sid = s?.sectionId ?? null;
    if (!sid || seen.has(sid)) continue;
    seen.set(sid, {
      id: sid,
      kind: s.sectionKind ?? 'classes',
      labelOverride: s.sectionLabel,
      label: s.sectionLabel ?? s.sectionKind ?? 'classes',
      sortOrder: 0,
      dayId: '',
      dayEventDate: null,
      daySortOrder: 0,
      itemCount: 1,
    });
  }
  return groupIntoSectionsFromServer(slots, [...seen.values()]);
};

// ─── Room column headers (multi-room only) ──────────────────────────────────
//
// One sticky-ish row at the top of the schedule that names each room column,
// so individual cards don't have to repeat the room name. Uses the same
// responsive column count as the slot grids below it, so columns align.

// One row per session, single and multi room alike: time on the left, name, one small line
// (length, level, room), then the people. One font (the page's own).
const PEOPLE_SHOWN = 2;

const ScheduleRow = ({
  session,
  eventId,
  occurrenceId,
  occurrenceCancelled,
  showRoom,
}: {
  session: ScheduleSession;
  eventId: string | null;
  occurrenceId?: string | null;
  occurrenceCancelled?: boolean;
  showRoom: boolean;
}) => {
  const [allPeople, setAllPeople] = useState(false);
  const isParty = session.type === 'party';
  const isPerformance = session.type === 'performance' || session.type === 'show';
  const isPartyish = isParty || isPerformance;
  // A time-less session (organiser never set a start) renders "Time TBC". When a
  // known end time survives (start_time NULL but end_time set), it is shown as
  // "until <end>" rather than dropped. Guard every fmt* call on non-null:
  // fmtMins12(null) coerces to "12:00 AM" (a wrong midnight), not NaN.
  const { startMins, endMins } = session;
  const startStr = startMins !== null ? fmtMins12(startMins) : null;
  const endStr = endMins !== null ? fmtMins12(endMins) : null;
  const length = isPartyish || startMins === null
    ? endStr && `until ${endStr}`
    : endMins !== null && fmtDuration(startMins, endMins);

  // Title display — drop default placeholder titles ("Class 1", "Party"...).
  const trimmed = (session.title ?? '').trim();
  const showTitle = !isPartyish
    ? !isDefaultClassTitle(session.title) && trimmed.length > 0
    : !isDefaultPartyTitle(session.title) && trimmed.length > 0;
  const isMaster = session.type === 'masterclass';
  const masterInline = isMaster && !/masterclass/i.test(trimmed) ? 'Masterclass' : null;
  const name =
    [showTitle ? trimmed : null, masterInline].filter(Boolean).join(' \u00b7 ') ||
    (isParty ? 'Party' : isPerformance ? 'Show' : 'Class');
  const small = [length, isPartyish ? null : levelPhraseFor(session.levels), showRoom ? session.room : null]
    .filter(Boolean)
    .join(' \u00b7 ');
  const people = allPeople ? session.people : session.people.slice(0, PEOPLE_SHOWN);
  const more = session.people.length - people.length;

  return (
    <div
      className="grid gap-[10px] py-[8px]"
      style={{ gridTemplateColumns: '62px minmax(0, 1fr)', ...(session.cancelled ? { opacity: 0.5 } : {}) }}
    >
      <div className="text-[14px] font-bold leading-[20px]" style={{ color: '#d9a441' }}>
        {startStr ?? 'Time TBC'}
      </div>
      <div className="min-w-0">
        {session.cancelled && (
          <div
            data-testid={`schedule-cancelled-chip-${session.id}`}
            className="mb-[4px] inline-flex items-center rounded-full px-[6px] py-[2px] text-[12px] font-bold uppercase tracking-[0.08em] line-through"
            style={{ color: SCHEDULE_TEXT_MUTED, border: '1px solid hsl(var(--bento-fg-muted) / 0.30)' }}
            title="This session has been cancelled for this date"
          >
            Cancelled
          </div>
        )}
        <div
          data-testid={`schedule-title-${session.id}`}
          title={isMaster ? MASTERCLASS_TOOLTIP : undefined}
          className="break-words text-[17px] font-bold leading-[20px]"
          style={{ color: 'hsl(var(--bento-fg))' }}
        >
          {name}
        </div>
        {small && (
          <div className="mt-[2px] text-[12.5px] leading-[17px]" style={{ color: SCHEDULE_TEXT_MUTED }}>
            {small}
          </div>
        )}
        {session.people.length > 0 && (
          <div className="mt-[6px] flex flex-wrap items-center" style={{ gap: '4px 12px' }}>
            {people.map((p) => (
              <PersonChip
                key={p.id}
                person={p}
                size="sm"
                context={isPartyish ? 'schedule:single-room-party' : 'schedule:single-room'}
                eventId={eventId}
              />
            ))}
            {more > 0 && (
              <button
                type="button"
                onClick={() => setAllPeople(true)}
                aria-label={`Show ${more} more`}
                className="h-[44px] min-w-[44px] rounded-full px-[10px] text-[13px] font-bold"
                style={{ border: '1px solid var(--bento-hairline)', color: 'hsl(var(--bento-fg))' }}
              >
                +{more}
              </button>
            )}
          </div>
        )}
        <TeachThisButton session={session} occurrenceId={occurrenceId} occurrenceCancelled={occurrenceCancelled || session.cancelled} />
      </div>
    </div>
  );
};

// ─── Main component ──────────────────────────────────────────────────────────

const isPersonKind = (t: string | null): boolean => t === 'dj' || t === 'dancer' || t === 'teacher';

/** One person of a session, link and name from the badges mapping. While the badges load, or
 *  when the badges read failed (review C6), a DJ/dancer keeps the feed's own (valid) link and a
 *  teacher has none, so nothing ever points at /teachers/ while those pages are closed; once
 *  the read answered, no badge row means no link. `feedFallback` = loading or errored. */
export const mapPersonFromBadges = (p: Person, badge: PersonBadge | undefined, feedFallback: boolean): Person => {
  if (p.pending || !isPersonKind(p.profileType)) return p;
  const opts = { teacherPagesOpen: flags.teacherDetail };
  const feedHref = p.profileType !== 'teacher' && !p.href?.startsWith('/teachers/') ? p.href : null;
  const href = badge ? linkFor(badge, opts) : feedFallback ? feedHref : null;
  const name = p.profileType === 'dj' ? nameFor('dj', { name: p.name, djName: badge?.djName }) : p.name;
  return { ...p, href, name };
};

export const ScheduleBlock = ({ eventId, occurrenceId, occurrenceCancelled, fallbackTimeLabel, timeToBeConfirmed, occurrenceDate }: ScheduleBlockProps) => {
  // londonDate is already in this route's first load; useLondonToday would add
  // two chunks to every /event view (perf ratchet). The chip renders after the
  // programme query, so a render-time read is fresh enough.
  const todayKey = londonTodayKey();
  // Phase C — occurrence mode. When occurrenceId is set, pull the merged
  // program from get_occurrence_program_v1. Same shape comes back, so the rest
  // of this component is mode-agnostic.
  const occurrenceQuery = useOccurrenceProgram(occurrenceId ?? null);
  const occHasSessions = (occurrenceQuery.data?.length ?? 0) > 0;
  const occurrenceResolvedEmpty = occurrenceQuery.isSuccess && !occHasSessions;
  // Fall back to the series program when the per-occurrence program resolves
  // empty for a NON-cancelled occurrence: a stale/unknown occurrence id or a
  // vanilla inherited occurrence should still show the schedule rather than a
  // misleading "Schedule coming soon". A cancelled occurrence is excluded —
  // its empty program is intentional (contract #24), shown via the banner.
  const fallbackToSeries =
    Boolean(occurrenceId) && occurrenceResolvedEmpty && !occurrenceCancelled;
  const useSeries = !occurrenceId || fallbackToSeries;
  // Series query is enabled only when needed (no occurrence, or a fallback is
  // in play) so an occurrence with its own sessions costs no extra fetch.
  const eventQuery = useProgramItems(useSeries ? eventId : null);
  const { data: rawSessions = [], isLoading } =
    useSeries ? eventQuery : occurrenceQuery;

  // Phase 2B step 2e — section list (incl. empty sections) drives the
  // section-header rendering: label_override (verbatim) when set, else kind.
  // Empty sections render a header + muted "No sessions scheduled yet."
  // Sections RPC remains series-level; sectionsForDay below filters to the
  // occurrence's day in occurrence mode.
  const { data: programSections = [] } = useProgramSections(eventId);

  // Nationality flags ride on the programme read itself: event_view_p5 emits
  // nationality_code on every person (parseProgramItems), so no second request.
  const normalized = useMemo(() => normalize(rawSessions), [rawSessions]);
  // People come from the ONE mapping (badges.ts): the link is DJ page, else dancer page, else
  // none (a teacher-only person is plain while the teacher pages are closed); a DJ slot shows
  // the stage name. Vendors and other non-person kinds keep the feed's own link.
  const { badges: peopleBadges, isLoading: badgesLoading, isError: badgesError } = usePeopleBadges(
    useMemo(() => normalized.flatMap((s) => s.people.filter((p) => !p.pending && isPersonKind(p.profileType)).map((p) => p.id)), [normalized]),
  );
  const badgesFeedFallback = badgesLoading || badgesError;
  const sessions = useMemo(() => normalized.map((s) => ({
    ...s,
    people: s.people.map((p) => mapPersonFromBadges(p, peopleBadges.get(p.id), badgesFeedFallback)),
  })), [normalized, peopleBadges, badgesFeedFallback]);

  // Multi-room mode = ≥ 2 distinct non-null rooms anywhere in the event's
  // sessions. When false, room names are hidden across the schedule.
  const isMultiRoom = useMemo(() => {
    const distinct = new Set<string>();
    for (const s of sessions) {
      if (s.room) distinct.add(s.room);
    }
    return distinct.size >= 2;
  }, [sessions]);

  const uniqueDays = useMemo(
    () => Array.from(new Set(sessions.map((s) => s.day).filter((d): d is string => Boolean(d)))).sort(),
    [sessions],
  );
  const isMultiDay = uniqueDays.length > 1;

  const [activeDay, setActiveDay] = useState<string | null>(null);
  const currentDay = activeDay ?? uniqueDays[0] ?? null;

  const visibleSessions = useMemo(() => {
    if (!isMultiDay || !currentDay) return sessions;
    // Undated rows match no tab. get_event_program_v1's P5-native series branch
    // hard-codes day_event_date NULL, so every time-less item arrives with
    // day === null and would render on NO tab at all. Show them on the first
    // day; the row already renders its own "Time TBC".
    const isFirstDay = currentDay === uniqueDays[0];
    return sessions.filter((s) => s.day === currentDay || (isFirstDay && s.day === null));
  }, [sessions, isMultiDay, currentDay, uniqueDays]);

  const slots = useMemo(() => groupIntoSlots(visibleSessions), [visibleSessions]);
  const specialTonight = useMemo(() => specialTonightFor(visibleSessions), [visibleSessions]);
  // A multi-day block's tab is its date; a single date is the page's occurrence.
  const specialLabel = specialDateLabel(isMultiDay ? currentDay : occurrenceDate ?? currentDay, todayKey);

  // Phase 2B step 2e — when the server returned a non-empty section list,
  // bucket slots by their session's sectionId so empty sections (item_count=0)
  // surface as headers with empty-state copy. When the server returned [],
  // the event is legacy (pre-program-tree) — fall back to type inference.
  const sections = useMemo(() => {
    // Occurrence mode: items carry their own re-anchored section metadata
    // (section_id/kind/label) from get_occurrence_program_v1. The series-level
    // get_event_program_sections_v1 dayEventDate will not match the re-anchored
    // occurrence day, so derive sections from the items to preserve custom
    // labels. (Occurrence Date Integrity arc, 2026-06-05.)
    if (occurrenceId) {
      return groupIntoSectionsFromItems(slots);
    }
    // Filter sections to only those whose day matches the active day; for
    // single-day events all sections pass through.
    //
    // Phase C — in occurrence mode the program contains a single day's
    // sessions, but useProgramSections returns the WHOLE series. Without
    // the extra clause below, multi-day series viewed via ?occurrenceId
    // would render empty section headers for the unrelated days.
    const sectionsForDay = (() => {
      if (occurrenceId && uniqueDays.length === 1) {
        return programSections.filter((ps) => ps.dayEventDate === uniqueDays[0]);
      }
      if (!isMultiDay || !currentDay) return programSections;
      return programSections.filter((ps) => ps.dayEventDate === currentDay);
    })();

    if (sectionsForDay.length > 0) {
      return groupIntoSectionsFromServer(slots, sectionsForDay);
    }
    return groupIntoSectionsLegacy(slots);
  }, [slots, programSections, isMultiDay, currentDay, occurrenceId, uniqueDays]);

  return (
    <BentoTile title={BLOCK_TITLES.schedule} color={BLOCK_COLORS.schedule} mode="container">
      {isMultiDay && currentDay && (
        <DayTabs days={uniqueDays} active={currentDay} onPick={setActiveDay} />
      )}

      {specialTonight.show && <SpecialTonightChip label={specialLabel} names={specialTonight.names} />}

      <div style={{ position: 'relative' }}>
        {visibleSessions.length === 0 && sections.length === 0 ? (
          (() => {
            const empty = emptyScheduleView({
              isLoading,
              sessionCount: sessions.length,
              fallbackTimeLabel,
              cancelled: occurrenceCancelled,
              timeToBeConfirmed,
            });
            if (empty.kind === 'tbc') {
              return (
                <div className="py-2 text-center" data-testid="schedule-time-tbc">
                  <div className="text-sm font-semibold" style={{ color: 'hsl(var(--bento-fg))' }}>{empty.text}</div>
                  <div className="text-[12px]" style={{ color: SCHEDULE_TEXT_MUTED }}>{empty.hint}</div>
                </div>
              );
            }
            return empty.kind === 'time' ? (
              <div
                className="py-2 text-center text-sm font-semibold"
                style={{ color: 'hsl(var(--bento-fg))' }}
                data-testid="schedule-time-fallback"
              >
                {empty.text}
              </div>
            ) : (
              <div
                className="py-2 text-center text-[12px]"
                style={{ color: SCHEDULE_TEXT_MUTED }}
              >
                {empty.kind === 'loading' ? 'Loading…' : empty.text}
              </div>
            );
          })()
        ) : (
          <div className="flex flex-col gap-[6px] [&_*]:![font-family:inherit]">
          {sections.map((section, sectionIdx) => (
            <div
              key={`section-${section.id}`}
              className="grid gap-[8px]"
              style={{
                gridTemplateColumns: '14px minmax(0, 1fr)',
                borderTop: sectionIdx > 0 ? '0.5px solid hsl(var(--bento-accent) / 0.30)' : 'none',
                paddingTop: sectionIdx > 0 ? '6px' : 0,
              }}
            >
              {/* Vertical section label — book-spine style: rotated 180deg
                   so it reads bottom-to-top with letters right-side up.
                   Phase 2B step 2e: text comes from section.label, which is
                   label_override verbatim when set, else derived from kind. */}
              <div
                className="flex items-center justify-center text-[11px] font-bold uppercase"
                style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', letterSpacing: '0.18em', color: '#d9a441' }}
                aria-label={`${section.label} section`}
              >
                {section.label}
              </div>
              <div className="flex min-w-0 flex-col">
              {section.slots.length === 0 ? (
                <div className="py-[12px] text-[12.5px]" style={{ color: 'hsl(var(--bento-fg-muted))' }}>
                  No sessions scheduled yet.
                </div>
              ) : section.slots.flatMap((slot) => slot.sessions).map((s) => (
                <ScheduleRow key={s.id} session={s} eventId={eventId} occurrenceId={occurrenceId} occurrenceCancelled={occurrenceCancelled} showRoom={isMultiRoom} />
              ))}
              </div>
            </div>
          ))}
          </div>
        )}
      </div>
    </BentoTile>
  );
};


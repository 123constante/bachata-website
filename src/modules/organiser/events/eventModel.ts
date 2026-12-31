// Pure view model for the rebuilt event editor (W2). Reads admin_event_workspace_p5
// through the old parser (seriesModel.parseWorkspace) and adds the three lists that
// parser drops (music styles, gallery, videos). Builds the owner commands a save
// sends, from the old command builders, and only for the fields that changed.

import { weekdayOfKey } from '@/lib/londonDate';
import { dateLabel, localAsZTime, type HomeSeriesFull } from '@/modules/organiser/shared/homeModel';
import { comingDates, dayLabel, type DateRow } from '@/modules/organiser/shared/dateList';
import { linkProblem } from '@/modules/organiser/shared/linkRules';
import {
  addDateCommand,
  moveDateStep,
  upsertCommand,
  type DateStep,
  type OwnerCommand,
} from '@/modules/organiser/shared/seriesCommands';
import { FLYER_WORD } from '@/modules/organiser/shared/flyerLabel';
import {
  parseWorkspace,
  upcomingDates,
  type SeriesWorkspace,
  type WorkspaceDate,
} from '@/modules/organiser/shared/seriesModel';
import { endedOnLabel, eventLock, ownerWeeklyRule } from '@/modules/organiser/shared/eventState';
import { linkedOrganiserIds } from '@/modules/organiser/shared/selfServeApi';
import { MAX_UPCOMING, endWithinCap, type CapInput } from './dateCap';
import { ownerOneDate, scheduleView } from './schedule';

export interface EventWorkspace extends SeriesWorkspace {
  /** `timezone`: event_series_p5.timezone as stored; the door screens' clock. */
  series: SeriesWorkspace['series'] & { timezone?: string | null };
  musicStyles: string[];
  gallery: string[];
  videoUrls: string[];
  /** event_series_p5.ended_on (an ended event's last day), YYYY-MM-DD. */
  endedOn: string | null;
  /** event_series_p5.paused_on (the day a paused event stopped running), YYYY-MM-DD. */
  pausedOn: string | null;
  /** event_series_p5.back_on (a paused event's planned return day), YYYY-MM-DD; null when absent. */
  backOn: string | null;
  /** The read holds only the newest 100 dates (admin_event_workspace_p5 meta.has_more). */
  hasMore: boolean;
  /** Every date of the series, whatever the page holds (meta.total, P3 A2 R3); null on an older read. */
  total: number | null;
  /** event_series_p5.default_level (free text; null on every prod series, 2026-10-17). */
  level: string | null;
  /** The programme tree as the read returns it (series.program): the series-level editor round-trips it. */
  program: unknown;
  /** The organiser pages linked to the event, in order (linkedOrganiserIds). */
  organiserIds: string[];
  /** event_series_p5.group_chat_url (series.set_group_chat writes it; P3 W3a). */
  groupChatUrl: string | null;
  /** meta.class_count (P3 A2 R1): dates that run, not cancelled and not a break; null on an older read. */
  classCount: number | null;
  /** meta.last_class_date (P3 A2 R1): the last of those dates, YYYY-MM-DD; null when none or an older read. */
  lastClassDate: string | null;
  /** meta.counts (P3 A2 R3): whole-series counts, whatever the page holds; null on an older read. */
  dateCounts?: WorkspaceDateCounts | null;
  /** meta.next_before: pass as p_before to read the next older page; null when nothing older. */
  nextBefore?: string | null;
}

/** admin_event_workspace_p5 meta.counts: upcoming / past exclude cancelled dates (series-local today). */
interface WorkspaceDateCounts {
  upcoming: number;
  past: number;
  cancelled: number;
}

const count = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : null);

function dateCountsOf(meta: unknown): WorkspaceDateCounts | null {
  const c = (meta as { counts?: Record<string, unknown> } | null)?.counts;
  const upcoming = count(c?.upcoming);
  const past = count(c?.past);
  const cancelled = count(c?.cancelled);
  return upcoming === null || past === null || cancelled === null ? null : { upcoming, past, cancelled };
}

export const nextBeforeOf = (meta: unknown): string | null => {
  const v = (meta as { next_before?: unknown } | null)?.next_before;
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
};

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : []);

export function parseEventWorkspace(raw: unknown): EventWorkspace {
  const root = raw as { series?: { series?: Record<string, unknown> }; meta?: { has_more?: unknown; total?: unknown; class_count?: unknown; last_class_date?: unknown } } | null;
  const row = (root?.series?.series ?? {}) as Record<string, unknown>;
  const base = parseWorkspace(raw);
  return {
    ...base,
    series: { ...base.series, timezone: typeof row.timezone === 'string' ? row.timezone : null },
    musicStyles: strings(row.default_music_styles),
    gallery: strings(row.gallery),
    videoUrls: strings(row.video_urls),
    endedOn: typeof row.ended_on === 'string' ? row.ended_on : null,
    pausedOn: typeof row.paused_on === 'string' ? row.paused_on.slice(0, 10) : null,
    backOn: typeof row.back_on === 'string' ? row.back_on.slice(0, 10) : null,
    hasMore: root?.meta?.has_more === true,
    total: typeof root?.meta?.total === 'number' && Number.isFinite(root.meta.total) ? root.meta.total : null,
    level: typeof row.default_level === 'string' && row.default_level.trim() ? row.default_level : null,
    program: (raw as { series?: { program?: unknown } } | null)?.series?.program ?? null,
    organiserIds: linkedOrganiserIds(row),
    groupChatUrl: typeof row.group_chat_url === 'string' && row.group_chat_url.trim() ? row.group_chat_url : null,
    classCount: typeof root?.meta?.class_count === 'number' && Number.isInteger(root.meta.class_count) ? root.meta.class_count : null,
    lastClassDate: typeof root?.meta?.last_class_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(root.meta.last_class_date) ? root.meta.last_class_date : null,
    dateCounts: dateCountsOf(root?.meta),
    nextBefore: nextBeforeOf(root?.meta),
  };
}

/** The music styles offered as chips; a stored style outside this list is shown too. */
export const MUSIC_STYLES = ['Bachata', 'Sensual Bachata', 'Dominican Bachata', 'Salsa', 'Kizomba', 'Brazilian Zouk', 'Merengue', 'Reggaeton'];
export const MAX_GALLERY = 30;
export const MAX_VIDEOS = 10;

export type Shape = 'weekly' | 'single';
export const SHAPE_LABEL: Record<Shape, string> = { weekly: 'Every week', single: 'One date' };
const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const weekdayName = (date: string) => WEEKDAY_LONG[weekdayOfKey(date)];

export interface EventDraft {
  name: string;
  description: string;
  venueId: string | null;
  ticketUrl: string;
  coverUrl: string;
  gallery: string[];
  videos: string[];
  styles: string[];
  /** 'Starts on' (default_start_date), YYYY-MM-DD; '' when unknown. */
  startDate: string;
  shape: Shape;
  /** The weekly rule's end ('Listed until'); null = open-ended. */
  until: string | null;
}

/**
 * 'Starts on' as the organiser should read it: the stored start, unless that date
 * was taken off (a break or a removed date tombstones it in removed_dates, and the
 * stored start stays put), then the first date still listed after it.
 */
function listedStart(ws: EventWorkspace, today: string): string {
  const s = ws.series;
  const stored = s.default_start_date;
  const upcoming = upcomingDates(ws.dates, today);
  if (!stored) return upcoming[0]?.occurrence_date ?? '';
  if (!s.removed_dates.includes(stored) || ws.dates.some((d) => d.occurrence_date === stored)) return stored;
  return [...ws.dates.map((d) => d.occurrence_date)].filter((d) => d > stored).sort()[0] ?? stored;
}

export function draftFromWorkspace(ws: EventWorkspace, today: string): EventDraft {
  const s = ws.series;
  // Only the owner's own rule (every week, one weekday) is drawn as 'weekly', plus the
  // weekly setup of a recurring series with no rule and no date yet (scheduleView):
  // monthly / custom / no-rule shapes are shown by scheduleView, never edited.
  const rule = ownerWeeklyRule(s) ?? null;
  const setup = !rule && ownerOneDate(s, ws.dates) && ws.dates.length === 0 && !eventLock(s.lifecycle_status);
  return {
    name: s.name,
    description: s.default_description ?? '',
    venueId: s.default_venue_id,
    ticketUrl: s.default_ticket_url ?? '',
    coverUrl: s.default_cover_image_url ?? '',
    gallery: ws.gallery,
    videos: ws.videoUrls,
    styles: ws.musicStyles,
    startDate: listedStart(ws, today),
    shape: rule || setup ? 'weekly' : 'single',
    until: rule?.until ?? null,
  };
}

export type DraftField = keyof EventDraft;
const FIELD_LABEL: Record<DraftField, string> = {
  name: 'the name', description: 'the description', venueId: 'the venue', ticketUrl: 'the ticket link',
  coverUrl: `the ${FLYER_WORD}`, gallery: 'the gallery', videos: 'the videos', styles: 'the music styles',
  startDate: 'the start date', shape: 'how it repeats', until: 'how long it is listed',
};

const norm = (v: unknown) => JSON.stringify(typeof v === 'string' ? v.trim() : v ?? null);
const sameField = (a: EventDraft, b: EventDraft, f: DraftField) => norm(a[f]) === norm(b[f]);

export function changedFields(base: EventDraft, draft: EventDraft): DraftField[] {
  return (Object.keys(FIELD_LABEL) as DraftField[]).filter((f) => !sameField(base, draft, f));
}

/**
 * Fields the organiser changed that someone else changed too since the screen
 * loaded them (base = what the screen loaded, fresh = what the server holds now).
 * A save is refused for these rather than overwriting the other change.
 */
export function conflictingFields(base: EventDraft, fresh: EventDraft, draft: EventDraft): DraftField[] {
  return changedFields(base, draft).filter((f) => !sameField(base, fresh, f));
}

/** Upcoming dates the weekly rule does not generate (hand-added); they count toward the cap. */
export function otherUpcoming(dates: WorkspaceDate[], today: string, startDate: string): number {
  if (!startDate) return 0;
  const wd = weekdayOfKey(startDate);
  return upcomingDates(dates, today).filter((d) => weekdayOfKey(d.occurrence_date) !== wd || d.occurrence_date < startDate).length;
}

export const capInput = (ws: EventWorkspace, draft: EventDraft, today: string): CapInput => ({
  today,
  startDate: draft.startDate,
  otherUpcoming: otherUpcoming(ws.dates, today, draft.startDate),
});

const SCHEDULE_FIELDS: DraftField[] = ['startDate', 'shape', 'until'];

/**
 * What is wrong with the draft in plain words; null when it can be saved. With
 * `base`, the date rules are checked only when the organiser changed the date
 * fields: a series stored with more than 30 upcoming dates, or with no end,
 * still saves a new name.
 */
export function draftProblem(draft: EventDraft, ws: EventWorkspace, today: string, base?: EventDraft): string | null {
  if (!draft.name.trim()) return 'Give your event a name.';
  if (draft.name.trim().length > 120) return 'Keep the name under 120 characters.';
  if (draft.description.length > 4000) return 'Keep the description under 4,000 characters.';
  // The same rule the ticket and video sheets apply inline (shared/linkRules).
  const link = linkProblem('ticket', draft.ticketUrl) ?? draft.videos.map((v) => linkProblem('video', v)).find(Boolean) ?? null;
  if (link) return link;
  if (base && SCHEDULE_FIELDS.every((f) => sameField(base, draft, f))) return null;
  if (!draft.startDate) return 'Choose the date it starts on.';
  if (draft.shape === 'weekly') {
    if (!draft.until) return `Choose how long it is listed (up to ${MAX_UPCOMING} upcoming dates).`;
    if (!endWithinCap(capInput(ws, draft, today), draft.until)) return `That is more than ${MAX_UPCOMING} upcoming dates. Choose an earlier end.`;
  }
  return null;
}

/** series.set_recurrence for the owner's one rule: every week on one weekday, ending on a date. */
export const weeklyUntilCommand = (startDate: string, until: string): OwnerCommand => ({
  kind: 'series.set_recurrence',
  payload: { mode: 'weekly', weekdays: [weekdayOfKey(startDate)], end: { kind: 'until_date', date: until } },
});

/** series.stop_repeating, keeping the given dates. */
export const stopRepeatingCommand = (keepIds: string[]): OwnerCommand => ({
  kind: 'series.stop_repeating',
  payload: { keep_occurrence_ids: keepIds },
});

/**
 * The commands a save sends, in order, each against the version the one before
 * returned. series.upsert carries `name` always (the handler needs it) plus ONLY
 * the changed fields. `cityId` is the new venue's city (city is automatic).
 * A date is never deleted (owner answer 20): a one-date event's date MOVES
 * (occurrence.move_date, a DateStep), and when it cannot move (past, cancelled)
 * the new date is added beside it. The server refuses a move onto a day that
 * already holds a date of the event, cancelled ones included (date_taken).
 */
export function savePlan(base: EventDraft, draft: EventDraft, ws: EventWorkspace, today: string, cityId?: string | null): Array<OwnerCommand | DateStep> {
  // An ended or archived event takes no owner write (the server refuses them all).
  if (eventLock(ws.series.lifecycle_status)) return [];
  const view = scheduleView(ws.series, ws.dates);
  const mode = view.mode;
  // A one-date event that may be made weekly (recurring, no rule: G5).
  const canRepeat = mode === 'single' && view.repeatsReason === null;
  const changed = new Set(changedFields(base, draft));
  // Date fields this screen does not draw for this shape are never sent.
  if (mode === 'fixed') SCHEDULE_FIELDS.forEach((f) => changed.delete(f));
  if (mode === 'single' && !canRepeat) changed.delete('shape');
  const cmds: Array<OwnerCommand | DateStep> = [];
  const payload: Record<string, unknown> = { name: draft.name.trim() };
  if (changed.has('description')) payload.default_description = draft.description.trim();
  if (changed.has('venueId') && draft.venueId) {
    payload.default_venue_id = draft.venueId;
    if (cityId) payload.default_city_id = cityId;
  }
  if (changed.has('ticketUrl')) payload.default_ticket_url = draft.ticketUrl.trim();
  if (changed.has('coverUrl')) payload.default_cover_image_url = draft.coverUrl.trim();
  if (changed.has('gallery')) payload.default_gallery = draft.gallery;
  if (changed.has('videos')) payload.default_video_urls = draft.videos.map((v) => v.trim());
  if (changed.has('styles')) payload.default_music_styles = draft.styles;
  if (changed.has('startDate')) payload.default_start_date = draft.startDate;
  if (Object.keys(payload).length > 1 || changed.has('name')) cmds.push(upsertCommand(payload));

  const upcoming = upcomingDates(ws.dates, today).filter((d) => d.lifecycle_status !== 'cancelled');
  const dayTaken = (date: string) => ws.dates.some((d) => d.occurrence_date === date);
  if (mode === 'fixed') return cmds;
  // A one-date event (mode 'single') can only move its date, never start repeating here.
  if ((mode === 'weekly' || canRepeat) && draft.shape === 'weekly') {
    if (draft.until && (changed.has('shape') || changed.has('startDate') || changed.has('until'))) {
      // One date -> weekly from a new start: the old date is off the rule's path, so it
      // moves onto the start FIRST; the rule then finds that day already listed.
      const old = canRepeat ? upcoming.find((d) => d.occurrence_date === base.startDate) : undefined;
      if (old && (old.occurrence_date < draft.startDate || weekdayOfKey(old.occurrence_date) !== weekdayOfKey(draft.startDate)) && !dayTaken(draft.startDate)) {
        cmds.push(moveDateStep(old, draft.startDate));
      }
      cmds.push(weeklyUntilCommand(draft.startDate, draft.until));
    }
  } else if (changed.has('shape')) {
    // Weekly -> one date: keep the date it starts on if it is listed, else add it.
    const keep = upcoming.find((d) => d.occurrence_date === draft.startDate);
    cmds.push(stopRepeatingCommand(keep ? [keep.id] : []));
    if (!keep && draft.startDate >= today) cmds.push(addDateCommand(draft.startDate));
  } else if (changed.has('startDate') && draft.startDate >= today) {
    // One date moved: the date itself moves. A past or cancelled date cannot move and
    // stays as it is, so the new date is added. A day already taken gets neither.
    const old = upcoming.find((d) => d.occurrence_date === base.startDate);
    if (!dayTaken(draft.startDate)) cmds.push(old ? moveDateStep(old, draft.startDate) : addDateCommand(draft.startDate));
  }
  return cmds;
}

/**
 * Weekly -> One date: how many listed upcoming dates go when it is saved (every one
 * but the date it is kept on). The Repeats sheet's confirm names this number, and the
 * Date card says it while the choice is unsaved.
 */
export function oneDateLoss(ws: EventWorkspace, draft: EventDraft, today: string): number {
  return upcomingDates(ws.dates, today).filter((d) => d.lifecycle_status !== 'cancelled' && d.occurrence_date !== draft.startDate).length;
}

// ---- display -------------------------------------------------------------------

export function repeatsLabel(draft: EventDraft): string {
  if (draft.shape === 'single' || !draft.startDate) return SHAPE_LABEL.single;
  return `Every ${weekdayName(draft.startDate)}`;
}

/** 'Listed until Fri 9 Apr' -- the rule's end, else the last upcoming date. */
export function listedUntil(draft: EventDraft, ws: EventWorkspace, today: string): string | null {
  if (draft.shape === 'weekly' && draft.until) return draft.until;
  const upcoming = upcomingDates(ws.dates, today);
  return upcoming.length ? upcoming[upcoming.length - 1].occurrence_date : null;
}

export const shortDate = (date: string, today: string) => dateLabel(date, today);

export interface CardPreview {
  title: string;
  coverUrl: string | null;
  when: string | null;
  where: string | null;
}

export function cardPreview(draft: EventDraft, ws: EventWorkspace, today: string, venueName: string | null): CardPreview {
  const next = upcomingDates(ws.dates, today).find((d) => d.lifecycle_status !== 'cancelled');
  return {
    title: draft.name.trim() || 'Your event',
    coverUrl: draft.coverUrl.trim() || null,
    when: next ? dateLabel(next.occurrence_date, today) : draft.startDate >= today ? dateLabel(draft.startDate, today) : null,
    where: venueName,
  };
}

// ---- S5: one event (C36), its steps (C42-C44) and its details (C37) ----------

const byDate = (a: WorkspaceDate, b: WorkspaceDate) => a.occurrence_date.localeCompare(b.occurrence_date);

/** The coming SCHEDULED dates the workspace read holds (today included), soonest first. */
export const wsComing = (ws: EventWorkspace, today: string): WorkspaceDate[] =>
  ws.dates.filter((d) => d.lifecycle_status === 'scheduled' && d.occurrence_date >= today).sort(byDate);

/** The coming CANCELLED dates (C45: each shown with Put it back). */
export const wsCancelledComing = (ws: EventWorkspace, today: string): WorkspaceDate[] =>
  ws.dates.filter((d) => d.lifecycle_status === 'cancelled' && d.occurrence_date >= today).sort(byDate);

/**
 * The read is ORDER BY occurrence_date DESC LIMIT 100: when it is full and
 * holds no past date, the SOONEST coming dates are the ones missing, so no
 * count or keep list can be built from it (REVIEW-S5 SHOULD-1).
 */
export const readIsFull = (ws: EventWorkspace, today: string): boolean =>
  ws.hasMore && ws.dates.every((d) => d.occurrence_date >= today);

/** The lines a closed (ended / archived) event shows under its title, on the one-event screen and on Details. */
export const closedLines = (ws: EventWorkspace, today: string): { lock: string | null; endedOn: string | null } => ({
  lock: eventLock(ws.series.lifecycle_status),
  endedOn: endedOnLabel(ws.series.lifecycle_status, ws.endedOn, today),
});

/**
 * The "N more" line under the dates Home lists (4.11: read from the workspace).
 * admin_event_workspace_p5 returns at most 100 dates; when it is full and every
 * date in it is still to come, the real count is past what it can say: "100+"
 * (R3-20). Before the workspace answers, Home's scheduled-only count stands in.
 */
function moreLabel(ws: EventWorkspace | undefined, shown: number, homeCount: number, today: string): string | null {
  if (!ws) return homeCount - shown > 0 ? `${homeCount - shown} more` : null;
  if (readIsFull(ws, today)) return '100+';
  const n = wsComing(ws, today).length - shown;
  return n > 0 ? `${n} more` : null;
}

/**
 * The Coming dates card: its rows and its "N more" from the SAME dates, so it
 * never reads "1 more" above "No coming dates" (RELEASE-A-WEB fix pass). Home's
 * next_dates (with their times) lead; when Home lists none but the workspace
 * holds coming dates (a draft Home lists with no next_dates, or Home not yet
 * refetched after a date was added) the rows come from the workspace, soonest
 * first. A count only ever shows under at least one row.
 */
export function comingCard(home: HomeSeriesFull | null, ws: EventWorkspace | undefined, today: string, limit = 14): { shown: DateRow[]; more: string | null } {
  let shown = home ? comingDates(home, today, limit) : [];
  if (!shown.length && ws && !readIsFull(ws, today)) {
    shown = wsComing(ws, today).slice(0, limit).map((d) => ({
      occurrenceId: d.id, date: d.occurrence_date, time: localAsZTime(d.materialised_start_utc), label: dayLabel(d.occurrence_date),
    }));
  }
  const more = shown.length ? moreLabel(ws, shown.length, home?.upcoming_count ?? 0, today) : null;
  return { shown, more };
}

/** London today holds a date that is not cancelled: series.end_run then needs today_session. */
export const tonightDate = (ws: EventWorkspace, today: string): WorkspaceDate | null =>
  ws.dates.find((d) => d.occurrence_date === today && d.lifecycle_status !== 'cancelled') ?? null;

export type TodaySession = 'ran' | 'not_running';

/**
 * series.end_run (C42c). Measured on the server body (_cmd_series_end_run_p5,
 * 2026-10-17): every coming date is removed (or cancelled when booked), past
 * dates are never touched, and a date today needs the organiser's answer.
 */
export const endRunCommand = (todaySession: TodaySession | null): OwnerCommand => ({
  kind: 'series.end_run',
  payload: todaySession ? { today_session: todaySession } : {},
});

/** C43: the same rule on another weekday (its end and interval kept; not anchor_date, a day of the old weekday that the server refuses). */
export function dayChangeCommand(rule: unknown, weekday: number): OwnerCommand {
  const base = rule && typeof rule === 'object' ? (rule as Record<string, unknown>) : { mode: 'weekly', interval: 1, end: { kind: 'none' } };
  const payload: Record<string, unknown> = { ...base, weekdays: [weekday] };
  if (!Array.isArray(base.weekdays) || base.weekdays[0] !== weekday) delete payload.anchor_date;
  return { kind: 'series.set_recurrence', payload };
}

/**
 * C44: stop repeating, keeping every coming date already listed. Without the
 * keep list the server deletes every unbooked date after today
 * (_cmd_series_stop_repeating_p5), which is not what "stop repeating" says.
 */
const stopKeepingCommand = (ws: EventWorkspace, today: string): OwnerCommand =>
  stopRepeatingCommand(wsComing(ws, today).map((d) => d.id));

/** The C37 rows; venue goes through the existing editor sheet, cover to its own screen, How to pay to its chips (paymentModel). */
export type DetailField = 'name' | 'venue' | 'level' | 'music' | 'tickets' | 'instagram' | 'about' | 'payment';
export type TextDetail = Exclude<DetailField, 'venue' | 'payment'>;

const DETAIL_KEY: Record<TextDetail, string> = {
  name: 'name',
  level: 'default_level',
  music: 'default_music_styles',
  tickets: 'default_ticket_url',
  instagram: 'instagram_url',
  about: 'default_description',
};

export const DETAIL_LABEL: Record<DetailField, string> = {
  name: 'Name', venue: 'Venue', level: 'Level', music: 'Music', tickets: 'Tickets', instagram: 'Instagram', about: 'About', payment: 'How to pay',
};

const styleList = (typed: string) => typed.split(',').map((s) => s.trim()).filter(Boolean);

/** The field as the edit box shows it. */
export function detailValue(ws: EventWorkspace, field: TextDetail): string {
  const s = ws.series;
  switch (field) {
    case 'name': return s.name;
    case 'level': return ws.level ?? '';
    case 'music': return ws.musicStyles.join(', ');
    case 'tickets': return s.default_ticket_url ?? '';
    case 'instagram': return s.instagram_url ?? '';
    case 'about': return s.default_description ?? '';
  }
}

/** Why the typed value cannot be saved; null when it can. */
export function detailProblem(field: TextDetail, typed: string): string | null {
  const v = typed.trim();
  if (field === 'name') return v ? null : 'Add a name';
  if (field === 'tickets') return linkProblem('ticket', v);
  if (field === 'instagram') return linkProblem('instagram', v);
  return null;
}

/** True when the typed value differs from the stored one (Save stays off until then). */
export function detailChanged(ws: EventWorkspace, field: TextDetail, typed: string): boolean {
  if (field === 'music') return styleList(typed).join('\n') !== ws.musicStyles.join('\n');
  return typed.trim() !== detailValue(ws, field).trim();
}

/**
 * ONE series.upsert carrying `name` (the handler needs it) and the ONE changed
 * field; null when nothing changed, so an untouched Save sends nothing.
 */
export function detailCommand(ws: EventWorkspace, field: TextDetail, typed: string): OwnerCommand | null {
  if (!detailChanged(ws, field, typed)) return null;
  const value = field === 'music' ? styleList(typed) : typed.trim();
  return upsertCommand({ name: field === 'name' ? value : ws.series.name, [DETAIL_KEY[field]]: value });
}

/** The venue row's write: the new venue and, when known, its city (city is automatic). */
export const venueCommand = (ws: EventWorkspace, venueId: string, cityId: string | null): OwnerCommand =>
  upsertCommand({ name: ws.series.name, default_venue_id: venueId, ...(cityId ? { default_city_id: cityId } : {}) });

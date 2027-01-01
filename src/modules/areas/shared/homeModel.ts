// What the teacher and DJ home shows, worked out from what the server answered. Pure: no reads, no React.
import { keyToUtcNoon } from '@/lib/londonDate';
import { resolvePublicName } from '@/lib/publicName';
import { londonDateParts } from '@/modules/organiser/ui';
import { pageIsLive } from '../teacher/finish/finishModel';
import type { LineupSeries } from './LineupList';
import { SECTIONS, WORDS, measure, type Gig, type Measure, type Role } from './look/words';
import { completenessLine } from './roleModel';
import type { DjNeed, HiddenWhy, HomeMain, HomeState } from './screens/TeacherHome';

type Row = Readonly<Record<string, unknown>>;
/** One read: its answer is here (even if a later refresh failed), it failed, or it is on its way. */
export type ReadState = 'ready' | 'loading' | 'error';

export function readState(q: { data: unknown; status: string; fetchStatus: string }): ReadState {
  if (q.data !== undefined) return 'ready';
  // Paused = no signal: it would stay "loading" for ever, so it is a failure with Try again.
  return q.status === 'error' || q.fetchStatus === 'paused' ? 'error' : 'loading';
}

const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);

/** Which state the whole screen is in. A failed line-up is never here: it has its own drawn error. */
export function homeState(i: {
  blocked: 'no_profile' | 'not_signed_in' | null;
  roles: ReadState;
  progress: ReadState;
  details: ReadState;
  dancer: ReadState;
  shown: boolean;
  declined: boolean;
}): HomeState {
  if (i.blocked) return i.blocked === 'no_profile' ? 'noProfile' : 'signedOut';
  if (i.roles === 'error') return 'error';
  if (i.roles === 'loading' || i.progress === 'loading') return 'loading';
  if (!i.shown) return i.declined ? 'saidNo' : 'notAdded';
  // The page row says "did not load" for an unknown answer, so it waits until both reads have one.
  return i.details === 'loading' || i.dancer === 'loading' ? 'loading' : 'ready';
}

/**
 * Can people open the public page? null = not known, never a guess. The server's own rules: both pages need the saved
 * role; the teacher page also needs a photo and a city (pageIsLive); the DJ page does not.
 */
export function pageLiveOf(role: Role, held: boolean, personId: string | null, dancer: Row | undefined): boolean | null {
  if (role === 'teacher' && !dancer) return null;
  if (!held) return false;
  if (!personId) return null;
  return role === 'dj' || pageIsLive({ avatar_url: text(dancer?.avatar_url), based_city_id: text(dancer?.based_city_id) });
}

/**
 * What a hidden page still needs, by the same rules: the role chosen at sign-up but not saved yet, a teacher's photo or
 * city, or both. Only said for a page pageLiveOf calls hidden.
 */
export function hiddenWhyOf(role: Role, held: boolean, dancer: Row | undefined): HiddenWhy {
  if (held) return 'photo';
  return pageLiveOf(role, true, 'known', dancer) === false ? 'both' : 'role';
}


export function djNeedOf(role: Role, details: Row | undefined): DjNeed {
  if (role !== 'dj') return null;
  if (!details) return undefined;
  if (!text(details.dj_name)) return 'dj-name';
  return Array.isArray(details.genres) && details.genres.length > 0 ? null : 'music';
}

/** The one measure: the role details plus the photo and city. An area the server calls Complete never reads "No details". */
export function homeMeasure(role: Role, picker: boolean, details: Row | undefined, dancer: Row | undefined, complete = false): Measure {
  const sections = SECTIONS[role][picker ? 'withPicker' : 'oldBoxes'];
  const m = measure(sections, { ...details, photo: dancer?.avatar_url, city: dancer?.based_city_id });
  return complete && m.filled === 0 ? { ...m, line: completenessLine({ ...m, percent: 0 }, { complete }) } : m;
}

/**
 * The name people see: a DJ's own DJ name first, then the person's public name. null = none known. This read is the
 * person's own, so it carries a hidden surname (also inside display_name): hidden = the first name only, it is shared.
 */
export function homeName(role: Role, details: Row | undefined, dancer: Row | undefined): string | null {
  const dj = role === 'dj' ? text(details?.dj_name) : null;
  if (dj) return dj;
  if (!dancer) return null;
  if (dancer.hide_surname_publicly === true) return text(dancer.first_name);
  return resolvePublicName({
    id: text(dancer.profile_id),
    display_name: text(dancer.display_name),
    first_name: text(dancer.first_name),
    surname: text(dancer.surname),
  });
}
/** What the page row says when no name is known. */
export const noName = (role: Role): string => `Your ${WORDS[role].pageName}`;

const DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' });

/** One row per event, in the server's order. No slug = the event has no public page: nothing to open or share. */
export function toGigs(series: readonly LineupSeries[]): Gig[] {
  return series.map((s) => {
    const { day, month } = londonDateParts(s.next.date);
    return {
      id: s.seriesId,
      event: s.eventName,
      dow: DAY.format(new Date(keyToUtcNoon(s.next.date))),
      day,
      month,
      session: s.next.sessionTitle ?? undefined,
      more: s.moreDates,
      hasPage: !!s.slug,
    };
  });
}

/** The big number: every date, not every event. */
export const countDates = (gigs: readonly Gig[]): number => gigs.reduce((n, g) => n + 1 + g.more, 0);

/** The one orange button. A page we could not check is never called hidden; a detail we could not read is never called missing. Line-ups on their way: only "finish" does not need them. */
export function homeMain(i: { pageLive: boolean | null; gigs: readonly Gig[]; gigsState: ReadState; detailsLoaded: boolean; liveMissing: readonly string[] }): HomeMain {
  if (i.pageLive === false) return 'finish';
  if (i.gigsState === 'loading') return 'wait';
  if (i.gigs.some((g) => g.hasPage)) return 'tell';
  return i.detailsLoaded && i.liveMissing.length > 0 ? 'needed' : 'page';
}

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { londonMinutesOfDay, londonTodayKey } from '@/lib/londonDate';
import { uploadEventPicture } from '@/modules/organiser/events/media';
import { profileQuestionsLeft } from '@/modules/organiser/home/onboarding/golive/profileLeft';
import { resolveCreateCityId } from '@/modules/organiser/shared/createCity';
import { invalidatePublicEventCaches } from '@/modules/organiser/shared/publicCache';
import { eventWorkspaceQueryKey } from '@/modules/organiser/shared/runCommands';
import { fetchSeriesWorkspace, ORGANISER_HOME_KEY, runSeriesCommand, type HomeOrganiser } from '@/modules/organiser/shared/selfServeApi';
import { envelope, lifecycleCommand, newIdempotencyKey } from '@/modules/organiser/shared/seriesCommands';
import { PHOTO_TIMEOUT_MS, SAVE_TIMEOUT_MS, withTimeout } from '@/modules/organiser/shared/venueAdd';
import { fetchRaffleNights, setRaffleSeries } from '@/modules/organiser/p3/events/raffle/raffleApi';
import { blankCourse, classDates, classesWord, isBlank, isFree, type CourseMake, type Now, type Step } from './courseMake';
import { coursePayload, courseRefusal, type CourseRefusal, type CourseTerms } from './courseSave';

/**
 * A course being made: kept on this phone at every change, saved to the site and published from one place.
 * Each course is one localStorage record, under the signed-in person's id: never read for anybody else.
 */
export interface KeptCourse {
  /** The series id, made once in the browser. */
  id: string;
  /** The organiser page it goes under. */
  org: string;
  /** That page's name, only for somebody with more than one. */
  page?: string;
  course: CourseMake;
  /** The screen it was left on. */
  at: Step;
  /** The site has it as a draft. */
  server: boolean;
  /** Typed since the last save to the site. */
  typed: boolean;
  touched: number;
  /** The last save sent: only the very same content may use its key again. */
  last: { sig: string; key: string; done?: boolean } | null;
  /** The raffle as last read from (or written to) the site; null = not known. */
  raffleOn: boolean | null;
  /** The raffle answer on the screen is this person's own, not a guess before the site was read. */
  raffleSet: boolean;
  /** Publish got no answer, and neither did the read after it. */
  lost: boolean;
  /** Sign in was tapped here. */
  signIn?: boolean;
  /** What came from a flyer, by screen. */
  notes?: Partial<Record<Step, string[]>>;
  /** The flyer's times were hard to read. */
  checkTimes?: boolean;
  /** The photo did not survive a reload. */
  coverGone?: boolean;
}

export const newCourse = (org: string, page?: string, more: Partial<KeptCourse> = {}): KeptCourse => ({
  id: newIdempotencyKey(), org, page, course: blankCourse(), at: 'name', server: false, typed: false, touched: 0, last: null, raffleOn: null, raffleSet: true, lost: false, ...more,
});

// ---- on this phone -------------------------------------------------------------------------

const COURSE_KEEP_PREFIX = 'org-course:';
const PHOTO = ':photo';
/** Stands in for a photo that is not uploaded yet: it has its own record, so typing never writes it again. */
const PHOTO_KEPT = 'kept';
const keyOf = (user: string, id: string) => `${COURSE_KEEP_PREFIX}${user}:${id}`;
export const isLocalPhoto = (cover: string | null): cover is string => !!cover && cover.startsWith('data:');

/** What was read or written last. `raw` null = storage refused it, so it lives here until the page closes. */
const memory = new Map<string, { raw: string | null; value: KeptCourse; photo: string | null }>();
const watchers = new Set<() => void>();

function parse(raw: string, key: string): KeptCourse | null {
  try {
    const k = JSON.parse(raw) as KeptCourse;
    if (!k || typeof k.id !== 'string' || typeof k.org !== 'string' || !k.course) return null;
    const course: CourseMake = { ...blankCourse(), ...k.course };
    if (course.cover !== PHOTO_KEPT) return { ...k, course };
    const photo = localStorage.getItem(key + PHOTO);
    return { ...k, course: { ...course, cover: photo }, ...(photo ? {} : { coverGone: true }) };
  } catch { return null; }
}

function readKey(key: string): KeptCourse | null {
  const held = memory.get(key);
  let raw: string | null;
  try { raw = localStorage.getItem(key); } catch { return held?.value ?? null; }
  if (held && (held.raw === null || held.raw === raw)) return held.value;
  const value = raw === null ? null : parse(raw, key);
  if (value) memory.set(key, { raw, value, photo: isLocalPhoto(value.course.cover) ? value.course.cover : null });
  else memory.delete(key);
  return value;
}
export const readCourse = (user: string, id: string): KeptCourse | null => readKey(keyOf(user, id));

export function dropCourse(user: string, id: string) {
  const key = keyOf(user, id);
  memory.delete(key);
  try { localStorage.removeItem(key); localStorage.removeItem(key + PHOTO); } catch { /* storage off */ }
  watchers.forEach((w) => w());
}

/** Writes one course. False = its photo is only in memory, so a reload would lose it. */
export function keepCourse(user: string, k: KeptCourse): boolean {
  const key = keyOf(user, k.id);
  const photo = isLocalPhoto(k.course.cover) ? k.course.cover : null;
  const raw = JSON.stringify(photo ? { ...k, course: { ...k.course, cover: PHOTO_KEPT } } : k);
  const before = memory.get(key)?.photo ?? null;
  let photoKept = true;
  let stored: string | null = raw;
  try {
    if (photo !== before || !photo) {
      localStorage.removeItem(key + PHOTO);
      if (photo) try { localStorage.setItem(key + PHOTO, photo); } catch { photoKept = false; }
    } else photoKept = localStorage.getItem(key + PHOTO) !== null;
    localStorage.setItem(key, raw);
  } catch { stored = null; photoKept = !photo; }
  memory.set(key, { raw: stored, value: k, photo });
  watchers.forEach((w) => w());
  return photoKept;
}

/** False = this phone refused to keep it, so it lives only until the page closes. */
const isStored = (user: string, id: string): boolean => memory.get(keyOf(user, id))?.raw !== null;

/** This person's unfinished courses, newest first. */
export function keptCourses(user: string | null | undefined, org?: string | null): KeptCourse[] {
  if (!user) return [];
  const start = keyOf(user, '');
  const keys = new Set([...memory.keys()].filter((k) => k.startsWith(start)));
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k?.startsWith(start) && !k.endsWith(PHOTO)) keys.add(k);
    }
  } catch { /* storage off: what this page holds */ }
  return [...keys].map(readKey).filter((k): k is KeptCourse => !!k && !isBlank(k.course) && (!org || k.org === org)).sort((a, b) => b.touched - a.touched);
}

/** How an unfinished course reads in a list. */
export const leftWords = (k: KeptCourse): { name: string; line: string } => {
  const n = classDates(k.course).length;
  return {
    name: k.course.name.trim() || 'No name yet',
    line: `${!k.server ? 'Only on this phone' : k.typed ? 'Newest changes only on this phone' : 'Not live yet'} \u00b7 ${n ? classesWord(n) : 'No dates yet'}`,
  };
};

/** A photo as text, so it can be kept on this phone. */
export const photoText = (blob: Blob): Promise<string> => new Promise((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result));
  r.onerror = () => no(r.error);
  r.readAsDataURL(blob);
});
function photoFile(text: string): File {
  const [head, body] = text.split(',');
  const type = /^data:([^;]+)/.exec(head)?.[1] ?? 'image/jpeg';
  return new File([Uint8Array.from(atob(body), (ch) => ch.charCodeAt(0))], `photo.${type.split('/')[1]}`, { type });
}

// ---- to the site ---------------------------------------------------------------------------

export const courseNow = (): Now => ({ today: londonTodayKey(), minutes: londonMinutesOfDay() });

type UntypedRpc = { rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }> };

/** A request that never answers ends as a lost connection. */
async function timed<T>(work: Promise<T>, ms = SAVE_TIMEOUT_MS): Promise<T> {
  try { return await withTimeout(work, ms); } catch (e) {
    if (e instanceof Error && e.message === 'timeout') throw new TypeError('Failed to fetch');
    throw e;
  }
}

/** The way the raffle was asked to go when the site refused it. Null = nothing went wrong. */
export type RaffleFailed = 'on' | 'off' | null;

/** Null = the site could not be read. */
const readRaffle = async (id: string): Promise<boolean | null> => {
  try {
    const r = await timed(fetchRaffleNights(id));
    return r.kind === 'ok' ? r.read.seriesEnabled : null;
  } catch { return null; }
};
/** Sends the switch. After a refusal or a lost reply only a read can tell, so this answers what the site has then (null = not known). */
const sendRaffle = async (id: string, want: boolean): Promise<boolean | null> => {
  try { if (await timed(setRaffleSeries(id, want))) return want; } catch { /* refused, or no answer */ }
  return readRaffle(id);
};

/** The stored pattern of a draft on the site; null = it has none. Throws when the site did not answer. */
export async function fetchCourseTerms(id: string): Promise<CourseTerms | null> {
  const { data, error } = await timed(Promise.resolve((supabase as unknown as UntypedRpc).rpc('organiser_course_draft_terms_v1', { p_series_id: id })));
  if (error) throw error;
  return (data ?? null) as CourseTerms | null;
}

export type SaveOutcome =
  | { kind: 'saved'; raffleFailed: RaffleFailed }
  /** Everything but the photo is on the site. */
  | { kind: 'photo'; words: string; raffleFailed: RaffleFailed }
  | { kind: 'live'; already: boolean; raffleFailed: RaffleFailed; /** It was live already, and what was typed since is not on it. */ unsaved?: boolean }
  | { kind: 'lost' }
  | Exclude<CourseRefusal, { kind: 'already' }>;

/** One save of a course at a time, also when its screen was closed and opened again. */
const running = new Map<string, Promise<SaveOutcome>>();

interface Job { user: string; organiser: HomeOrganiser; first: KeptCourse; publish: boolean }

async function runSave({ user, organiser, first, publish }: Job): Promise<SaveOutcome> {
  const { id } = first;
  let k = readCourse(user, id) ?? first;
  const patch = (p: Partial<KeptCourse>) => { k = { ...(readCourse(user, id) ?? k), ...p }; keepCourse(user, k); };
  const live = (already: boolean, raffleFailed: RaffleFailed = null): SaveOutcome => { dropCourse(user, id); return { kind: 'live', already, raffleFailed }; };
  let cityId: string | null = null;
  /** The course as last sent, and whether that was new to the site: what is typed meanwhile is not saved by it. */
  let sentCourse = k.course;
  let fresh = false;
  const put = async () => {
    const { course } = k;
    const payload = coursePayload(course, organiser.id, courseNow(), { seriesId: id, cityId });
    // The server keeps what is left out. A venue whose city could not be read must not move the course to the
    // organiser's own city, and a photo this phone could not keep is not a photo somebody removed.
    if (course.venue && !course.venue.cityName && k.server) delete payload.default_city_id;
    if (k.coverGone && !course.cover) delete payload.default_cover_image_url;
    const sig = JSON.stringify(payload);
    const key = k.last?.sig === sig ? k.last.key : newIdempotencyKey();
    fresh = k.typed && !(k.last?.done && k.last.sig === sig);
    patch({ last: { sig, key } });
    const { error } = await timed(Promise.resolve((supabase as unknown as UntypedRpc).rpc('organiser_save_course_v1', { p_series_id: id, p_idempotency_key: key, p_payload: payload })));
    if (error) throw error;
    sentCourse = course;
    patch({ server: true, last: { sig, key, done: true } });
  };
  /** The raffle follows the saved course. A refusal never stops the save. */
  const raffle = async (): Promise<RaffleFailed> => {
    if (organiser.role !== 'owner') return null;
    // Still not known after this read: a person's own answer is sent all the same.
    if (k.raffleOn === null) patch({ raffleOn: await readRaffle(id) });
    const free = isFree(k.course);
    if (!k.raffleSet && !free) {
      if (k.raffleOn !== null) patch({ raffleSet: true, course: { ...k.course, raffle: k.raffleOn } });
      return null;
    }
    const want = !free && k.course.raffle;
    const was = k.raffleOn;
    if (was === want) return null;
    const on = await sendRaffle(id, want);
    patch({ raffleOn: on });
    if (on === want) return null;
    if (want) return 'on';
    // Only a raffle that was seen on is said to be on still.
    return (on ?? was) ? 'off' : null;
  };
  /** No answer: is it live or not? Only a read can tell. */
  const lookAgain = async (): Promise<SaveOutcome> => {
    try {
      const ws = await timed(fetchSeriesWorkspace(id));
      return ws.series.lifecycle_status === 'live' ? live(k.lost) : { kind: 'noanswer' };
    } catch (e) {
      if (courseRefusal(e).kind === 'signedout') return { kind: 'signedout' };
      patch({ lost: true });
      return { kind: 'lost' };
    }
  };

  try {
    cityId = await timed(resolveCreateCityId({ venueCityName: k.course.venue?.cityName ?? null, organiserCityId: organiser.city_id }));
    const sent = k.course;
    let photoWords: string | null = null;
    // The photo's folder belongs to the course, so a new course is saved first.
    const isNew = !k.server;
    if (isNew) await put();
    let url: string | null = null;
    if (isLocalPhoto(sent.cover)) {
      try { url = await timed(uploadEventPicture(id, photoFile(sent.cover)), PHOTO_TIMEOUT_MS); } catch (e) {
        photoWords = e instanceof TypeError || !(e instanceof Error) ? 'The photo did not reach us.' : e.message;
      }
      const now = readCourse(user, id)?.course ?? k.course;
      if (url && now.cover === sent.cover) patch({ course: { ...now, cover: url } });
    }
    if (!isNew || url) await put();
    const kept = readCourse(user, id)?.course ?? k.course;
    patch({ typed: !!photoWords || kept !== sentCourse });
    const raffleFailed = await raffle();
    if (photoWords) return { kind: 'photo', words: photoWords, raffleFailed };
    if (!publish) return { kind: 'saved', raffleFailed };
    if (await timed(profileQuestionsLeft(id))) return { kind: 'profile' };
    const ws = await timed(fetchSeriesWorkspace(id));
    if (ws.series.lifecycle_status === 'live') return live(true, raffleFailed);
    await timed(runSeriesCommand(envelope(id, ws.series.version, lifecycleCommand('live'))));
    return live(k.lost, raffleFailed);
  } catch (e) {
    const why = courseRefusal(e, k.course.pattern);
    if (why.kind === 'already') { const out = live(true); return fresh && out.kind === 'live' ? { ...out, unsaved: true } : out; }
    return why.kind === 'noanswer' && publish ? lookAgain() : why;
  }
}

/** One course on screen: what is kept, how to change it, and the one way to save or publish it. */
export function useCourseSave(user: string, organiser: HomeOrganiser, first: KeptCourse) {
  const { id } = first;
  const qc = useQueryClient();
  const watch = useCallback((w: () => void) => { watchers.add(w); return () => { watchers.delete(w); }; }, []);
  const kept = useSyncExternalStore(watch, () => readCourse(user, id));
  const seen = useRef(first);
  // Published: its record is gone, and the result screen still needs it.
  const [sent, setSent] = useState(first);
  const k = kept ?? sent;
  /** The photo is too big for this phone's storage. */
  const [photoLoose, setPhotoLoose] = useState(false);
  const busy = useRef(false);

  const patch = useCallback((p: Partial<KeptCourse>) => {
    const next = { ...(readCourse(user, id) ?? seen.current), ...p, touched: Date.now() };
    seen.current = next;
    setPhotoLoose(!keepCourse(user, next));
  }, [user, id]);
  const change = useCallback((p: Partial<CourseMake>) => {
    const now = readCourse(user, id) ?? seen.current;
    const course = { ...now.course, ...p };
    // Fewer classes than the last one to join at: keep to a class that is on the list.
    const n = classDates(course).length;
    if (course.late === 'upto' && n === 2) course.late = 'any';
    if (course.late === 'upto' && n > 2 && course.upTo >= n) course.upTo = n - 1;
    patch({ typed: true, course, ...('raffle' in p ? { raffleSet: true } : {}), ...('cover' in p ? { coverGone: false } : {}) });
  }, [user, id, patch]);

  // A draft on the site: its raffle may have been changed since, on another phone.
  const isOwner = organiser.role === 'owner';
  useEffect(() => {
    if (!first.server || !isOwner) return undefined;
    let on = true;
    void fetchRaffleNights(id).then((r) => {
      const now = readCourse(user, id) ?? seen.current;
      if (!on || r.kind !== 'ok' || busy.current) return;
      const site = r.read.seriesEnabled;
      const own = now.raffleSet && now.raffleOn !== null && now.course.raffle !== now.raffleOn;
      patch({ raffleOn: site, ...(own ? {} : { raffleSet: true, course: { ...now.course, raffle: site } }) });
    }, () => undefined);
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the draft opens
  }, []);

  /** Null = a save was already running from this screen: the second tap does nothing. */
  const save = useCallback(async (publish: boolean): Promise<SaveOutcome | null> => {
    if (busy.current) return null;
    busy.current = true;
    try {
      await running.get(id);
      seen.current = readCourse(user, id) ?? seen.current;
      setSent(seen.current);
      const job = runSave({ user, organiser, first: seen.current, publish });
      running.set(id, job);
      const out = await job.finally(() => { running.delete(id); });
      void qc.invalidateQueries({ queryKey: ORGANISER_HOME_KEY });
      void qc.invalidateQueries({ queryKey: eventWorkspaceQueryKey(id) });
      if (out.kind === 'live') invalidatePublicEventCaches(qc);
      return out;
    } finally { busy.current = false; }
  }, [user, organiser, id, qc]);

  /** Switches the raffle off after the site refused it once. False = it is still on. */
  const raffleOff = useCallback(async (): Promise<boolean> => {
    const on = await sendRaffle(id, false);
    // A published course has no record any more: never make a new one here.
    if (readCourse(user, id)) patch({ raffleOn: on });
    if (on === false) invalidatePublicEventCaches(qc);
    return on === false;
  }, [user, id, qc, patch]);

  return { k, patch, change, save, photoLoose, raffleOff, stored: isStored(user, id) };
}

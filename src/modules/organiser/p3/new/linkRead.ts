import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { isRealDateKey, weekdayOfKey } from '@/lib/londonDate';
import { signInHref } from '@/modules/organiser/shared/publicClaim';
import { useVenueOptions, type VenueOption } from '@/modules/organiser/shared/publicVenues';
import { useOnline } from '@/modules/organiser/ui/StateKit';
import { COUNT_MAX, COUNT_MIN } from './course/courseMake';
import type { FlyerRead, FlyerSession } from './flyerReadShape';
import { flyerToDraft } from './flyerToDraft';
import type { LinkStatus } from './LinkScreen';
import { DESCRIPTION_MAX, DRAFT_STORE_KEY, afterKind, type CreateDraft } from './model';
import { forgetStoredDraft } from './useCreateSave';
import { flyerHandoff, keepFlyerHandoff, type FlyerHandoff } from './useFlyerRead';

/**
 * Paste a link: one event page -> the event-smart-import function -> the usual form, filled in. The answer takes the
 * same road as a flyer's (flyerToDraft), so both follow the same rules. Nothing is saved here.
 */

const LINK_FUNCTION = 'event-smart-import';
/** The function refuses a longer one. */
const LINK_MAX = 1000;
/** A read takes up to a minute. One that never answers must not hold the screen for ever. */
const READ_TIMEOUT_MS = 90_000;
/** How long a good read waits for the venue list, as the flyer does. */
const VENUE_WAIT_MS = 8000;

const isWebLink = (link: string): boolean => /^https?:\/\/[^\s/]/i.test(link) && link.length <= LINK_MAX;

type Raw = Record<string, unknown>;
type LinkFailure = Exclude<LinkStatus, 'idle' | 'reading'>;
export type LinkAnswer = { kind: 'read'; parsed: Raw } | { kind: LinkFailure };

const NOT_WEB = ['invalid_event_link', 'event_link_too_long'];
/** The function's two "no more reads" words: the month's money, and one person's reads in a day. */
const CAP = ['monthly_budget', 'daily_limit'];
const isObj = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The function's answer -> what the screen says. The word in the body wins over the status. */
export function classifyLinkAnswer(status: number | null, body: unknown, online: boolean): LinkAnswer {
  if (status === null) return { kind: online ? 'bad' : 'offline' };
  const b = isObj(body) ? body : {};
  if (status < 300 && b.ok === true && isObj(b.parsed)) return { kind: 'read', parsed: b.parsed };
  const word = typeof b.error === 'string' ? b.error : '';
  if (NOT_WEB.includes(word)) return { kind: 'notweb' };
  if (CAP.includes(word)) return { kind: 'cap' };
  return { kind: status === 401 ? 'signedout' : 'bad' };
}

async function readLink(link: string, signal: AbortSignal): Promise<LinkAnswer> {
  const online = () => navigator.onLine !== false;
  if (!isWebLink(link)) return { kind: 'notweb' };
  if (!online()) return { kind: 'offline' };
  const { data: auth } = await supabase.auth.getSession();
  const token = auth.session?.access_token;
  if (!token) return { kind: 'signedout' };
  const { data, error } = await supabase.functions.invoke(LINK_FUNCTION, { body: { event_link: link }, headers: { Authorization: `Bearer ${token}` }, signal } as never);
  if (!error) return classifyLinkAnswer(200, data, online());
  const ctx = (error as { context?: unknown }).context;
  if (ctx instanceof Response) return classifyLinkAnswer(ctx.status, await ctx.json().catch(() => null), online());
  return classifyLinkAnswer(null, null, online());
}

// ---- the answer -> the form ----------------------------------------------------------------

const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);
const day = (v: unknown): string | null => (typeof v === 'string' && isRealDateKey(v) ? v : null);
const time = (v: unknown): string | null => (typeof v === 'string' ? /^([01]\d|2[0-3]):[0-5]\d/.exec(v)?.[0] ?? null : null);
const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

/** Several nights with no pattern are "one_off" here: flyerToDraft makes a list of dates of them. */
function kindOf(format: unknown, mode: unknown): FlyerRead['kind'] {
  if (format === 'festival') return 'festival';
  if (format === 'course' || mode === 'course') return 'course';
  if (mode === 'custom_dates') return 'one_off';
  return mode === 'weekly' || format === 'recurring' ? 'weekly' : 'one_off';
}

/** The page's answer in the flyer reader's own shape. A field that is not there, or not usable, stays empty. No prices. */
export function asFlyerRead(p: Raw, venueName: string | null): FlyerRead {
  const rec = isObj(p.recurrence) ? p.recurrence : {};
  const kind = kindOf(p.format, rec.mode);
  const first = day(p.date_iso);
  const custom = Array.isArray(rec.custom_dates_iso) ? rec.custom_dates_iso.map(day).filter((d): d is string => !!d) : [];
  const days = [...new Set([...(first ? [first] : []), ...custom])].sort();
  const said = typeof rec.weekday === 'string' ? WEEKDAYS.indexOf(rec.weekday.toUpperCase()) : -1;
  // a weekly night whose date has passed goes on from its weekday
  const weekday = said >= 0 ? said : kind === 'weekly' && first ? weekdayOfKey(first) : null;
  const repeats = kind === 'weekly' || (kind === 'course' && (rec.mode === 'weekly' || rec.mode === 'course') && said >= 0);
  const recurrence_text = !repeats ? null : rec.interval === 2 ? 'every 2 weeks' : 'every week';
  const start = time(p.start_time_hhmm);
  const end = time(p.end_time_hhmm);
  const type: FlyerSession['type'] = p.category === 'party' || p.category === 'class' ? p.category : p.category === 'workshop' || p.category === 'masterclass' ? 'workshop' : 'party';
  const label = p.category === 'masterclass' ? 'Masterclass' : null;
  return {
    kind, event_count_on_flyer: 1, title: text(p.title), organiser_text: null,
    dates: (days.length ? days : weekday === null ? [] : [null]).map((date_start) => ({ date_start, date_end: null, year_printed: true, weekday_printed: kind === 'one_off' ? null : weekday, recurrence_text })),
    start_time: start, end_time: end, ends_after_midnight: !!start && !!end && end < start,
    venue_name: venueName, venue_address: null, sessions: start && end ? [{ type, start, end, label }] : [],
    price: null, ticket_url_visible: text(p.ticket_url), doubtful_fields: [], notes: null,
    class_count: typeof rec.session_count === 'number' && Number.isInteger(rec.session_count) ? rec.session_count : null,
  };
}

/** The flyer's own lines, said about a link. */
const linkWords = (s: string): string => s.replace(/on (the|this) flyer/g, 'on the page').replace(/The flyer/g, 'The page').replace(/flyer/g, 'link');

/** What was read, as the form's draft and its "check this" lines. The organiser is never taken from the page. */
export function linkToDraft(parsed: Raw, venues: readonly VenueOption[], today: string): { draft: CreateDraft; handoff: FlyerHandoff } {
  // a venue the function matched itself is that one; else only a name that fits exactly one
  const known = venues.find((v) => v.id === parsed.venue_id);
  const read = asFlyerRead(parsed, known?.name ?? text(parsed.venue_name));
  const r = flyerToDraft(read, known ? [known] : venues, today);
  const description = (text(parsed.description) ?? '').replace(/<[^>]*>/g, ' ').trim().slice(0, DESCRIPTION_MAX);
  if (r.course) {
    const count = isObj(parsed.recurrence) ? parsed.recurrence.session_count : null;
    const fits = typeof count === 'number' && Number.isInteger(count) && count >= COUNT_MIN && count <= COUNT_MAX;
    r.course = { course: { ...r.course.course, description, ...(fits ? { count } : {}) }, notes: {}, checkTimes: false };
  }
  // no picture comes with a link: the form's cover stays empty
  const made = flyerHandoff(r, undefined as unknown as File);
  const fortnight = made.draft.kind === 'weekly' && read.dates[0]?.recurrence_text === 'every 2 weeks';
  const draft: CreateDraft = { ...made.draft, description, ...(fortnight ? { repeat: { ...made.draft.repeat, interval: 2 } } : {}) };
  const half = read.start_time && !read.end_time ? [{ code: 'no_end', text: `The link says it starts at ${read.start_time}. Add the end time.` }] : [];
  const notes = [{ code: 'from_link', text: 'Add your price. Links do not give it.' }, ...half, ...made.handoff.notes.map((n) => ({ ...n, text: linkWords(n.text) }))];
  return { draft, handoff: { ...made.handoff, notes, initial: draft } };
}

// ---- the screen ----------------------------------------------------------------------------

/** The link typed before "Sign in", so the way back opens this screen with it. Read once. */
const BACK_KEY = 'p3-link-back';
export function takeLinkBack(): string | null {
  try {
    const link = window.sessionStorage.getItem(BACK_KEY);
    window.sessionStorage.removeItem(BACK_KEY);
    return link;
  } catch { return null; }
}

/** Everything the link screen shows and does. `onClose`: back to step 1. */
export function useLinkStart({ first, today, organiserId, pageCount, onClose }: { first: string; today: string; organiserId: string | null; pageCount: number; onClose: () => void }) {
  const navigate = useNavigate();
  const online = useOnline();
  const user = useAuth().user?.id ?? null;
  const venues = useVenueOptions();
  const [link, setLink] = useState(first);
  const [state, setState] = useState<{ s: 'idle' | 'reading' | LinkFailure } | { s: 'read'; parsed: Raw }>({ s: 'idle' });
  const [waitedOut, setWaitedOut] = useState(false);
  const run = useRef<AbortController | null>(null);
  useEffect(() => () => { run.current?.abort(); run.current = null; }, []);

  const onRead = useCallback(async () => {
    if (run.current) return; // one read at a time
    const ctl = new AbortController();
    run.current = ctl;
    setState({ s: 'reading' });
    const stop = setTimeout(() => ctl.abort(), READ_TIMEOUT_MS);
    const out = await readLink(link.trim(), ctl.signal).catch(() => classifyLinkAnswer(null, null, navigator.onLine !== false));
    clearTimeout(stop);
    if (run.current !== ctl) return; // left the screen: the late answer is dropped
    if (out.kind === 'read') { setState({ s: 'read', parsed: out.parsed }); return; }
    run.current = null;
    setState({ s: out.kind });
  }, [link]);

  // The venue list may still be loading: wait a little, so a venue on the page can match.
  const parsed = state.s === 'read' ? state.parsed : null;
  const ready = !!parsed && (!venues.isPending || waitedOut);
  useEffect(() => {
    if (!parsed) return undefined;
    const t = setTimeout(() => setWaitedOut(true), VENUE_WAIT_MS);
    return () => clearTimeout(t);
  }, [parsed]);
  useEffect(() => {
    if (!ready || !parsed) return;
    const { draft, handoff } = linkToDraft(parsed, venues.data ?? [], today);
    forgetStoredDraft();
    try { window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify({ ...draft, ...(organiserId ? { organiserId } : {}) })); } catch { /* storage off */ }
    keepFlyerHandoff(handoff);
    navigate(afterKind(draft.kind, organiserId, pageCount));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per answer
  }, [ready]);

  const failed = state.s === 'read' ? 'reading' : state.s;
  const status: LinkStatus = failed === 'reading' ? 'reading' : !user ? 'signedout' : !online ? 'offline' : failed === 'offline' ? 'idle' : failed;
  return {
    link, status, onRead: () => void onRead(), onType: onClose, onBack: onClose,
    // a new link is a new try; the month's cap and an ended sign-in stay what they are
    onLink: (v: string) => { setLink(v); setState((s) => (s.s === 'bad' || s.s === 'notweb' ? { s: 'idle' } : s)); },
    onSignIn: () => {
      try { window.sessionStorage.setItem(BACK_KEY, link); } catch { /* storage off */ }
      navigate(signInHref(`${window.location.pathname}${window.location.search}`));
    },
  };
}

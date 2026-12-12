import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { PARTY_CHAT_ENABLED } from './partyChatFlag';
import { ISO_DAY } from './nightsDates';

/** Flag VITE_ENABLE_PARTY_WEEK (default OFF) AND the party chat flag. Read at call time so tests can flip it. */
export const PARTY_WEEK_ENABLED = (): boolean => import.meta.env.VITE_ENABLE_PARTY_WEEK === 'true' && PARTY_CHAT_ENABLED();

/** Flag VITE_ENABLE_NIGHTS_POSTER_CARD (default OFF) AND the party week flag: the poster card replaces the picker markup. Read at call time. */
export const NIGHTS_POSTER_CARD_ENABLED = (): boolean => import.meta.env.VITE_ENABLE_NIGHTS_POSTER_CARD === 'true' && PARTY_WEEK_ENABLED();

/** Flag VITE_ENABLE_DANCER_RATE_AND_GROUP (default OFF): the group box with count, seven blocks and confetti. Read at call time. */
export const DANCER_GROUP_BOX_ENABLED = (): boolean => import.meta.env.VITE_ENABLE_DANCER_RATE_AND_GROUP === 'true';

type PartyDayState = 'none' | 'in' | 'open' | 'left' | 'closed';
export type PartyDay = { date: string; state: PartyDayState; cityId: string | null; cityName: string | null; chatId: string | null; closesAt: string | null; joined: number | null; chatExists: boolean };
/** hidden = banned or ok:false (not signed in / no dancer profile): the picker renders nothing. */
export type PartyWeek = { hidden: boolean; today: string; days: PartyDay[] };

const STATES: PartyDayState[] = ['none', 'in', 'open', 'left', 'closed'];
const HIDDEN: PartyWeek = { hidden: true, today: '', days: [] };

/** get_party_week_v1 reply -> the week; null when the reply is not 7 well-formed days (treated as a failure). */
export const parsePartyWeek = (data: unknown): PartyWeek | null => {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (d.ok === false) return typeof d.error === 'string' ? HIDDEN : null;
  if (d.ok !== true) return null;
  if (d.hidden === true) return HIDDEN;
  if (!Array.isArray(d.days) || d.days.length !== 7) return null;
  const s = (v: unknown) => (typeof v === 'string' && v ? v : null);
  const days: PartyDay[] = [];
  for (const raw of d.days as unknown[]) {
    if (!raw || typeof raw !== 'object') return null;
    const r = raw as Record<string, unknown>;
    const date = typeof r.date === 'string' ? r.date.slice(0, 10) : '';
    if (!ISO_DAY.test(date) || typeof r.state !== 'string') return null;
    let state: PartyDayState = STATES.includes(r.state as PartyDayState) ? (r.state as PartyDayState) : 'none';
    const chatId = s(r.chat_id);
    if (state === 'open' && !chatId) state = 'in';
    days.push({ date, state, cityId: s(r.city_id), cityName: s(r.city_name), chatId, closesAt: s(r.closes_at), joined: Number.isInteger(r.joined) && (r.joined as number) >= 0 ? (r.joined as number) : null, chatExists: r.chat_exists === true });
  }
  const today = typeof d.today === 'string' && ISO_DAY.test(d.today.slice(0, 10)) ? d.today.slice(0, 10) : days[0].date;
  return { hidden: false, today, days };
};

/** null on any transport error or a garbled reply. */
export const fetchPartyWeek = async (): Promise<PartyWeek | null> => {
  try {
    const { data, error } = await rpcLoose('get_party_week_v1');
    return error ? null : parsePartyWeek(data);
  } catch {
    return null;
  }
};

export type PartyAction = { ok: boolean; error: string | null };

/** Reads ONLY ok + error: the reply's other keys describe today's card, not this date. */
const readAction = (data: unknown): PartyAction => {
  const d = (data && typeof data === 'object' ? data : {}) as { ok?: unknown; error?: unknown };
  if (d.ok === true) return { ok: true, error: null };
  return { ok: false, error: typeof d.error === 'string' ? d.error : 'call_failed' };
};

export const joinPartyDate = async (cityId: string, date: string): Promise<PartyAction> => {
  try {
    const { data, error } = await rpcLoose('register_party_interest_v1', { p_city_id: cityId, p_party_date: date });
    return error ? { ok: false, error: 'call_failed' } : readAction(data);
  } catch {
    return { ok: false, error: 'call_failed' };
  }
};

export const leavePartyDate = async (date: string): Promise<PartyAction> => {
  try {
    const { data, error } = await rpcLoose('leave_party_date_v1', { p_party_date: date });
    return error ? { ok: false, error: 'call_failed' } : readAction(data);
  } catch {
    return { ok: false, error: 'call_failed' };
  }
};

/** not_today / date_out_of_range: the week moved under the dancer. */
export const weekMoved = (error: string | null): boolean => error === 'not_today' || error === 'date_out_of_range';

/** Step 3: first open day; else startDate inside the week; else today. */
export const defaultDay = (w: PartyWeek, startDate?: string | null): string =>
  w.days.find((d) => d.state === 'open')?.date ??
  (startDate && w.days.some((d) => d.date === startDate) ? startDate : null) ??
  (w.days.some((d) => d.date === w.today) ? w.today : w.days[0]?.date ?? '');

export type JoinedLine = { sticker: { num: string; label: string }; big: string; count: string | null };
export const OPENS_AT = 7;
/** How many more dancers open the chat; null until three are in, or once it is full. */
export const moreToOpen = (joined: number | null): number | null =>
  joined !== null && joined >= 3 && joined < OPENS_AT ? OPENS_AT - joined : null;
/**
 * Poster card copy for one night. A count is shown only on a night the dancer is in, and only once
 * 3 to 6 have joined (never a small count); otherwise the card says it opens at 7.
 */
export const joinedLine = (inNight: boolean, joined: number | null): JoinedLine => {
  if (!inNight) return { sticker: { num: String(OPENS_AT), label: 'to open' }, big: `Plan it together. Opens at ${OPENS_AT} dancers`, count: null };
  const left = moreToOpen(joined);
  if (left !== null) {
    return { sticker: { num: String(left), label: 'to go' }, big: `${left} more dancer${left === 1 ? '' : 's'} and it opens`, count: `${joined} of ${OPENS_AT} joined` };
  }
  return { sticker: { num: String(OPENS_AT), label: 'to open' }, big: `You\u2019re in. Opens at ${OPENS_AT} dancers`, count: null };
};

import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { getSupabase } from '@/integrations/supabase/getSupabase';
import { fetchPartyWeek } from './dancerAppSeam';

const FALLBACK_SLUG = 'london-gb';
export type MeetCity = { id: string; name: string };

/** The page city's row; a slug with no active city = London. Throws when the read fails. */
export const fetchMeetCity = async (slug: string): Promise<MeetCity> => {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from('cities').select('id, name, slug').in('slug', [slug, FALLBACK_SLUG]).eq('is_active', true);
  if (error) throw error;
  const row = data?.find((c) => c.slug === slug) ?? data?.find((c) => c.slug === FALLBACK_SLUG);
  if (!row) throw new Error('no city');
  return { id: row.id, name: row.name };
};

type MineState = 'none' | 'joined' | 'open' | 'left' | 'banned';
const MINE: readonly MineState[] = ['none', 'joined', 'open', 'left', 'banned'];

export type TonightMeet = {
  date: string;
  joined: number;
  chatOpen: boolean;
  paused: boolean;
  full: boolean;
  mine: { state: MineState; chatId: string | null; otherCity: boolean; otherCityName: string | null; lastNightChatId: string | null };
  partner: { count: number; meLooking: boolean; faces: (string | null)[] };
  /** Signed in, with a dancer profile that has no photo: nobody is shown to them. */
  needsPhoto: boolean;
};

const text = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
const count = (v: unknown): number => (Number.isInteger(v) && (v as number) > 0 ? (v as number) : 0);

/** The reply, or null when it is not one (treated as a failed read). */
const parseMeet = (data: unknown): TonightMeet | null => {
  const d = (data ?? {}) as Record<string, unknown>;
  const mine = d.mine as Record<string, unknown> | undefined;
  const partner = d.partner as Record<string, unknown> | undefined;
  const date = text(d.date);
  if (!date || !mine || !partner || !MINE.includes(mine.state as MineState)) return null;
  return {
    date,
    joined: count(d.joined_count),
    chatOpen: d.chat_open === true,
    paused: d.paused === true,
    full: d.full === true,
    mine: { state: mine.state as MineState, chatId: text(mine.chat_id), otherCity: mine.other_city === true, otherCityName: null, lastNightChatId: null },
    partner: { count: count(partner.count), meLooking: partner.me_looking === true, faces: d.viewer_needs_photo !== true && Array.isArray(partner.faces) ? partner.faces.map(text) : [] },
    needsPhoto: d.viewer_needs_photo === true,
  };
};

/**
 * get_tonight_meet_v1. Until midday state 'open' can be LAST night's chat, and the reply then does not say whether
 * the caller is in for tonight: their week does (the same read names the other city).
 */
export const fetchTonightMeet = async (cityId: string): Promise<TonightMeet> => {
  const { data, error } = await rpcLoose('get_tonight_meet_v1', { p_city_id: cityId });
  if (error) throw error;
  const meet = parseMeet(data);
  if (!meet) throw new Error('bad reply');
  if (meet.mine.state !== 'open' && !meet.mine.otherCity) return meet;
  const week = await fetchPartyWeek();
  // Without the week, an 'open' chat may be last night's: a failed read, not tonight's chat.
  if (!week && meet.mine.state === 'open') throw new Error('week read failed');
  const day = week?.days.find((x) => x.date === meet.date);
  if (!day) return meet;
  const mine = { ...meet.mine, otherCityName: meet.mine.otherCity ? day.cityName : null };
  if (mine.state === 'open' && day.chatId !== mine.chatId) {
    mine.lastNightChatId = mine.chatId;
    mine.chatId = null;
    mine.state = day.state === 'in' ? 'joined' : day.state === 'left' || day.state === 'closed' ? 'left' : 'none';
  }
  return { ...meet, mine };
};

export type Seeker = { id: string; name: string; avatar: string | null; goals: string[]; role: string | null; danceRole: string | null; styles: string[]; me: boolean };

const words = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x !== '') : []);

/** get_partner_seekers_v1: null = the caller is not looking, 'photo' = they have no photo yet (no list either way). */
export const fetchSeekers = async (cityId: string): Promise<Seeker[] | 'photo' | null> => {
  const { data, error } = await rpcLoose('get_partner_seekers_v1', { p_city_id: cityId });
  if (error) throw error;
  const d = (data ?? {}) as { allowed?: unknown; rows?: unknown; viewer_needs_photo?: unknown };
  if (d.viewer_needs_photo === true) return 'photo';
  if (d.allowed !== true || !Array.isArray(d.rows)) return null;
  return (d.rows as Record<string, unknown>[]).filter((r) => text(r?.dancer_id)).map((r) => ({
    id: r.dancer_id as string,
    name: text(r.first_name) ?? 'Dancer',
    avatar: text(r.avatar_url),
    goals: words(r.goals),
    role: text(r.role),
    danceRole: text(r.dance_role),
    styles: words(r.styles),
    me: r.me === true,
  }));
};

// Stored goal -> the words in the list. 'Competition prep' is an older row's word.
const KIND_WORDS: readonly [string[], string][] = [
  [['Social dancing'], 'social dancing'],
  [['Practice'], 'classes'],
  [['Performance'], 'performances'],
  [['Competition', 'Competition prep'], 'competitions'],
];

/** What a dancer wants, in one line. An older row with no kind or role shows their own role and style. */
export const seekerLine = (s: Pick<Seeker, 'goals' | 'role' | 'danceRole' | 'styles' | 'me'>): string => {
  const kinds = KIND_WORDS.filter(([stored]) => stored.some((k) => s.goals.includes(k))).map(([, w]) => w);
  if (s.role && kinds.length > 0) {
    const what = kinds.length === KIND_WORDS.length ? 'any kind of dancing'
      : kinds.length === 1 ? kinds[0] : `${kinds.slice(0, -1).join(', ')} and ${kinds[kinds.length - 1]}`;
    const who = s.role === 'Leader' || s.role === 'Follower' ? s.role.toLowerCase() : 'partner';
    return `${s.me ? 'Looking for a' : 'Wants a'} ${who} for ${what}`;
  }
  return (s.me ? '' : [s.danceRole, s.styles[0]].filter(Boolean).join(' \u00b7 ')) || 'Looking for a partner';
};

export const lookingCount = (n: number, city: string): string => `${n} ${n === 1 ? 'dancer' : 'dancers'} in ${city} looking for a partner`;

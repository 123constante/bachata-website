// Give a free night to a friend: what the server says about it, and the four calls. No React.
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { canGiveAway, longDate, rowsOf } from '@/modules/dancer-app/screens/home/raffleWinModel';
import type { DeadKind } from '../screens/GiveScreens';

type Row = Record<string, unknown>;
const isObj = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);

/** One win, as the give-away screens need it. A server without the new keys gives: canGive false, waiting false, givenTo null. */
export type Give = {
  winId: string; occurrenceId: string | null;
  canGive: boolean;
  /** The link is out and nobody has accepted it yet. */
  waiting: boolean;
  givenTo: string | null;
  /** "Sunday 17 January", '' when no night was picked. */
  night: string;
  /** 'YYYY-MM-DD', '' when no night was picked. */
  nightKey: string;
};

function readGive(raw: unknown): Give | null {
  if (!isObj(raw)) return null;
  const winId = str(raw.id);
  if (!winId) return null;
  const n = isObj(raw.night) ? raw.night : {};
  const sent = str(n.start_local) ?? str(raw.given_night_text) ?? '';
  const night = longDate(sent);
  const givenTo = str(raw.given_to_first_name) ?? (raw.given === true ? 'Your friend' : null);
  const open = (raw.state === 'contacted' || raw.state === 'locked') && raw.night_started !== true && raw.night_cancelled !== true && givenTo === null;
  return {
    winId, occurrenceId: str(raw.occurrence_id) ?? str(n.occurrence_id), givenTo,
    canGive: open && canGiveAway(raw),
    waiting: open && str(raw.give_token) !== null,
    night: night || sent, nightKey: night ? sent.slice(0, 10) : '',
  };
}

/** Every win in a raffle_my_wins_v1 reply. */
export const readGives = (data: unknown): Give[] => rowsOf(data).map(readGive).filter((g): g is Give => g !== null);

/** The win in a raffle_win_claim_link_v1 reply; the new keys are read from the win or from beside it. */
export const readClaimGive = (data: unknown): Give | null =>
  (isObj(data) ? readGive({ id: 'given', ...data, ...(isObj(data.win) ? data.win : {}) }) : null);

/** The "send the link" page of a win. */
export const giveSendPath = (g: Pick<Give, 'winId' | 'occurrenceId'>): string =>
  `/dashboard/cant-come?win=${encodeURIComponent(g.winId)}${g.occurrenceId ? `&night=${encodeURIComponent(g.occurrenceId)}` : ''}&give=1`;

export const giveLink = (token: string): string => `https://bachatacalendar.co.uk/raffle/gift/${encodeURIComponent(token)}`;
export const giveMessage = (link: string): string => `I can't go to my free bachata night. It's yours if you want it:\n${link}`;

const call = async (fn: string, args: Row): Promise<Row | null> => {
  try {
    const { data, error } = await rpcLoose(fn, args);
    return !error && isObj(data) ? data : null;
  } catch { return null; }
};

/** The link's token (the same one on a repeat). null: none; `refused` = the server answered no, so what the page shows is out of date. */
export async function makeGiveLink(winId: string): Promise<{ token: string | null; refused: boolean }> {
  const d = await call('raffle_give_link_make_v1', { p_win_id: winId });
  return { token: d?.ok === true ? str(d.token) : null, refused: d?.ok === false };
}

/** taken: a friend has it. refused: the server answered no for another reason. failed: no answer. */
export async function cancelGiveLink(winId: string): Promise<'cancelled' | 'taken' | 'refused' | 'failed'> {
  const d = await call('raffle_give_link_cancel_v1', { p_win_id: winId });
  if (d?.ok === true) return 'cancelled';
  return d?.reason === 'already_taken' ? 'taken' : d?.ok === false ? 'refused' : 'failed';
}

const DEAD: Record<string, DeadKind> = { used: 'used', cancelled: 'cancelled', not_found: 'cancelled', expired: 'expired', own: 'own', has_win: 'has', none: 'none' };

const GIFT_TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** A gift token no link has: asking about it only tells whether the server can give nights away. */
export const NO_GIFT_TOKEN = '00000000-0000-0000-0000-000000000000';

/** What a friend's link is now. null = no usable answer (no signal, or the server has no such function yet). */
export async function readOffer(token: string): Promise<{ from: string | null; dead: DeadKind | null } | null> {
  // A gift link's token is a uuid; anything else is a damaged link, which the server cannot even read.
  if (!GIFT_TOKEN.test(token)) return { from: null, dead: 'cancelled' };
  const d = await call('raffle_give_offer_v1', { p_token: token });
  const state = d && (str(d.state) ?? str(d.reason));
  if (!d || !state || (state !== 'open' && !DEAD[state])) return null;
  return { from: str(d.from_first_name), dead: DEAD[state] ?? null };
}

export type Accepted = { kind: 'ok'; winToken: string | null } | { kind: 'phone'; bad: boolean } | { kind: 'dead'; why: DeadKind } | { kind: 'failed' };

export async function acceptGift(token: string, phone: string | null): Promise<Accepted> {
  const d = await call('raffle_give_accept_v1', { p_token: token, p_phone: phone });
  if (d?.ok === true) return { kind: 'ok', winToken: str(d.win_token) };
  const reason = str(d?.reason) ?? '';
  if (reason === 'need_phone' || reason === 'bad_phone') return { kind: 'phone', bad: reason === 'bad_phone' };
  return DEAD[reason] ? { kind: 'dead', why: DEAD[reason] } : { kind: 'failed' };
}

/** Copy text that is still being fetched. Safari only allows it when the clipboard call starts inside the tap. */
export async function copyWhenReady(text: Promise<string>): Promise<boolean> {
  try {
    if (typeof ClipboardItem !== 'undefined' && typeof navigator.clipboard?.write === 'function') {
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text.then((t) => new Blob([t], { type: 'text/plain' })) })]);
      return true;
    }
  } catch { /* try the plain way */ }
  try { await navigator.clipboard.writeText(await text); return true; } catch { return false; }
}

// "Link copied" is said on the dashboard, one page after the tap. Read once, then cleared.
const NOTE_KEY = 'raffle_give_copied';
export const leaveCopiedNote = () => { try { sessionStorage.setItem(NOTE_KEY, '1'); } catch { /* storage blocked */ } };
export const takeCopiedNote = (): boolean => {
  try { const on = sessionStorage.getItem(NOTE_KEY) === '1'; sessionStorage.removeItem(NOTE_KEY); return on; } catch { return false; }
};

// "Alex has your free night" shows on the dashboard until it is tapped away.
const seenKey = (winId: string) => `raffle-gone-seen:${winId}`;
export const goneSeen = (winId: string): boolean => { try { return localStorage.getItem(seenKey(winId)) === '1'; } catch { return false; } };
export const markGoneSeen = (winId: string) => { try { localStorage.setItem(seenKey(winId), '1'); } catch { /* storage blocked */ } };

import { useCallback, useState, useSyncExternalStore } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { getSupabase } from '@/integrations/supabase/getSupabase';
import type { MeetFace, MeetOption, MeetParty, MeetPlace } from './meetTypes';

// Reads and saves of the meet-up card. Shapes: docs/handover/party-meetup-contract.md.

/** One city and one London party date. */
export type Night = { cityId: string; cityName: string; date: string };

export type MeetWhereRow = { id: string; optionId: string; label: string; messageId: string | null; /** The app's "Plan set" post in the chat. */ planMessageId: string | null; planId: string | null; places: MeetPlace[] };
export type Meetup = {
  joined: boolean; closed: boolean; paused: boolean;
  options: MeetOption[]; parties: MeetParty[]; wheres: MeetWhereRow[];
  /** A party id, "unsure", or null. */
  myParty: string | null;
  /** The chosen party's name, also once it is no longer listed. */
  myPartyName: string | null;
  /** Who said "Not sure yet"; null when the server does not send it. */
  unsure: { count: number; faces: MeetFace[] } | null;
  needsParty: boolean; ideaUsed: boolean; placesLeft: number; blurPending: boolean;
};
/** missing: the database does not have the meet-up yet, so today's screens stay as they are. */
export type MeetRead = { kind: 'ok'; m: Meetup } | { kind: 'missing' };

type Raw = Record<string, unknown>;
const raw = (v: unknown): Raw => (v && typeof v === 'object' ? (v as Raw) : {});
const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
const num = (v: unknown): number => (Number.isInteger(v) && (v as number) > 0 ? (v as number) : 0);
/** The well-formed rows of a list: anything without an id and its words is dropped. */
const rows = <T extends object>(v: unknown, read: (r: Raw) => T | null): T[] => (Array.isArray(v) ? v : []).flatMap((r) => read(raw(r)) ?? []);

const faces = (v: unknown): MeetFace[] => (Array.isArray(v) ? v : []).map((f) => ({ name: str(raw(f).name) ?? '', photo: str(raw(f).photo) }));

/** A picture or name for something not picked is only ever the server's blur: one letter and a tiny inline picture. */
const veiled = (list: MeetFace[]): MeetFace[] => list.map((f) => ({ name: f.name.slice(0, 1), photo: f.photo?.startsWith('data:image/') ? f.photo : null }));

const readPlace = (picked: boolean) => (r: Raw): MeetPlace | null => {
  const id = str(r.id);
  const text = str(r.text);
  return id && text ? { id, text, by: (picked ? str(r.by) : str(r.by)?.slice(0, 1)) ?? 'Someone', count: num(r.count), faces: picked ? faces(r.faces) : veiled(faces(r.faces)), agreed: r.agreed === true, mine: r.mine === true, reported: r.reported === true } : null;
};

/** The card, or null when the reply is not one (treated as a failed read). */
export const parseMeetup = (data: unknown): Meetup | null => {
  const d = raw(data);
  if (d.ok !== true || !Array.isArray(d.options)) return null;
  const joined = d.joined === true;
  const myParty = str(d.my_party);
  const unsure = d.unsure ? raw(d.unsure) : null;
  return {
    joined, closed: d.closed === true, paused: d.paused === true, myParty, myPartyName: joined ? str(d.my_party_name) : null,
    unsure: unsure ? { count: num(unsure.count), faces: !joined ? [] : myParty === 'unsure' ? faces(unsure.faces) : veiled(faces(unsure.faces)) } : null,
    needsParty: d.needs_party === true, ideaUsed: d.my_idea_used === true, placesLeft: num(d.my_places_left), blurPending: joined && d.blur_pending === true,
    options: rows(d.options, (r) => {
      const id = str(r.id);
      const label = str(r.label);
      if (!id || !label || (!joined && id.startsWith('idea:'))) return null;
      const on = joined && r.on === true;
      return { id, label, count: num(r.count), faces: !joined ? [] : on ? faces(r.faces) : veiled(faces(r.faces)), on, canReport: r.canReport === true, reported: r.reported === true };
    }),
    parties: rows(d.parties, (r) => {
      const id = str(r.id);
      const name = str(r.name);
      return id && name ? { id, name, venue: str(r.venue), count: num(r.count), faces: !joined ? [] : id === myParty ? faces(r.faces) : veiled(faces(r.faces)) } : null;
    }),
    wheres: rows(d.wheres, (r) => {
      const id = str(r.id);
      const label = str(r.label);
      return id && label ? { id, label, optionId: str(r.option_id) ?? '', messageId: str(r.message_id), planMessageId: str(r.plan_message_id), planId: str(r.plan_place_id), places: rows(r.places, readPlace(r.picked === true)) } : null;
    }),
  };
};

const codeOf = (e: unknown): string | null => str(raw(e).code);
// PostgREST says PGRST202, Postgres 42883, when the function is not deployed.
const isMissing = (e: unknown): boolean => ['PGRST202', '42883'].includes(codeOf(e) ?? '');

// ---- order of the answers: one older than the newest shown is dropped ----
let clock = 0;
const newest = new Map<string, number>();
const start = (): number => ++clock;
const isLate = (key: string, at: number): boolean => at < (newest.get(key) ?? 0);

export const meetKey = (n: Pick<Night, 'cityId' | 'date'> | null, uid: string | null) => ['party-meetup', n?.cityId ?? null, n?.date ?? null, uid] as const;

const FACES_HOLD_MS = 60_000;
const facesAfter = new Map<string, number>();
/** party-meetup-faces, once for this read, then the read again. That second read does not ask again. */
const makeFaces = async (qc: QueryClient, night: Night, uid: string | null): Promise<void> => {
  const id = JSON.stringify(meetKey(night, uid));
  if (Date.now() < (facesAfter.get(id) ?? 0)) return;
  facesAfter.set(id, Date.now() + FACES_HOLD_MS);
  try {
    const supabase = await getSupabase();
    const { data, error } = await supabase.functions.invoke('party-meetup-faces', { body: { city_id: night.cityId, party_date: night.date } });
    if (error || raw(data).ok !== true) return;
    await qc.invalidateQueries({ queryKey: meetKey(night, uid) });
  } catch {
    /* the letters stay */
  }
};

/** get_party_meetup_v1. Throws when it did not answer, so a card already on screen stays. */
export const readMeetup = async (qc: QueryClient, night: Night, uid: string | null): Promise<MeetRead> => {
  const key = meetKey(night, uid);
  const id = JSON.stringify(key);
  const at = start();
  const { data, error } = await rpcLoose('get_party_meetup_v1', { p_city_id: night.cityId, p_party_date: night.date });
  if (error) {
    if (isMissing(error)) return { kind: 'missing' };
    throw new Error(error.message);
  }
  const m = parseMeetup(data);
  if (!m) throw new Error('bad reply');
  const shown = qc.getQueryData<MeetRead>(key);
  if (isLate(id, at) && shown) return shown;
  newest.set(id, at);
  if (m.blurPending) void makeFaces(qc, night, uid);
  return { kind: 'ok', m };
};

// ---- saves ----
const SAVE_FAILED = 'Couldn\u2019t save. Try again.';
const WORDS: Record<string, string> = {
  not_signed_in: 'Sign in first.',
  no_dancer_profile: 'Finish your profile first.',
  not_joined: 'Join tonight\u2019s chat first.',
  closed: 'The chat closed at noon.',
  paused: 'Party chat is switched off for now.',
  slow_down: 'That was a lot of taps. Try again in a moment.',
  empty: 'Type something first.',
  too_long: 'That is too long. Make it shorter.',
  idea_gone: 'That idea is no longer listed.',
  idea_used: 'You have already added your own idea for this night.',
  party_gone: 'That party is no longer listed. Pick another.',
  party_chosen: 'You have already picked a party for this night.',
  pick_removed: 'You can\u2019t pick this one.',
  place_gone: 'That place is no longer listed.',
  too_many_places: 'You have added 3 places. That is the most.',
  own: 'This one is yours.',
};
export const PAUSED_CARD = WORDS.paused;
export const saveWords = (error: string): string => WORDS[error] ?? SAVE_FAILED;
/** After these the card on screen is still right; after any other refusal it is read again. */
const CARD_STILL_RIGHT = ['slow_down', 'empty', 'too_long', 'own'];

export type SaveReply = { ok: true; already: boolean; m: Meetup | null } | { ok: false; error: string };

/** A stalled connection must not hold up the saves behind it. The card is read again, so a save that did land shows. */
const SAVE_CAP_MS = 15_000;
const send = async (fn: string, args: Raw): Promise<SaveReply> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cap = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), SAVE_CAP_MS); });
  const got = await Promise.race([rpcLoose(fn, args), cap]);
  clearTimeout(timer);
  if (!got) return { ok: false, error: 'call_failed' };
  const { data, error } = got;
  if (error) return { ok: false, error: codeOf(error) === '42501' ? 'not_signed_in' : 'call_failed' };
  const d = raw(data);
  if (d.ok !== true) return { ok: false, error: str(d.error) ?? 'call_failed' };
  return { ok: true, already: d.already === true, m: parseMeetup(d.meetup) };
};

let line: Promise<unknown> = Promise.resolve();
const waiting = new Map<string, Promise<SaveReply>>();
/**
 * One save at a time, in the order tapped. The same save tapped again while it waits is the same save.
 * A good answer replaces the whole card, unless a newer read is already shown: then the card is read again.
 */
export const saveMeetup = (qc: QueryClient, night: Night, uid: string | null, fn: string, args: Raw): Promise<SaveReply> => {
  const same = JSON.stringify([uid, fn, args]);
  const held = waiting.get(same);
  if (held) return held;
  const key = meetKey(night, uid);
  const id = JSON.stringify(key);
  const run = line.then(async (): Promise<SaveReply> => {
    const at = start();
    const r = await send(fn, args);
    if (r.ok && r.m && !isLate(id, at)) {
      newest.set(id, at);
      const next: MeetRead = { kind: 'ok', m: r.m };
      qc.setQueryData(key, next);
      if (r.m.blurPending) void makeFaces(qc, night, uid);
    } else if (r.ok === true || !CARD_STILL_RIGHT.includes(r.error)) void qc.invalidateQueries({ queryKey: key });
    return r;
  });
  const done = run.finally(() => { waiting.delete(same); });
  waiting.set(same, done);
  line = done.catch(() => undefined);
  return done;
};

// ---- half-typed words: kept on this phone until they are sent ----
export const readDraft = (key: string): string => {
  try { return window.sessionStorage.getItem(key) ?? ''; } catch { return ''; }
};
export const writeDraft = (key: string, text: string): void => {
  try { if (text) window.sessionStorage.setItem(key, text); else window.sessionStorage.removeItem(key); } catch { /* kept on screen only */ }
};
export const useDraft = (key: string): [string, (text: string) => void, (sent: string) => void] => {
  const [held, setHeld] = useState(() => ({ key, text: readDraft(key) }));
  const now = held.key === key ? held : { key, text: readDraft(key) };
  const put = useCallback((text: string) => {
    writeDraft(key, text);
    setHeld({ key, text });
  }, [key]);
  /** Take off what was sent, unless something else was typed since. */
  const sent = useCallback((text: string) => {
    if (readDraft(key).trim() === text) writeDraft(key, '');
    setHeld((h) => (h.key === key && h.text.trim() === text ? { key, text: '' } : h));
  }, [key]);
  return [now.text, put, sent];
};

// ---- the screen right after joining ----
export type JoinedNight = Night & { uid: string | null; joined: number; chatId: string | null };
let joinedNight: JoinedNight | null = null;
const subs = new Set<() => void>();
const setJoined = (next: JoinedNight | null) => { joinedNight = next; subs.forEach((f) => f()); };
export const closeJoined = () => { if (joinedNight) setJoined(null); };
export const useJoinedNight = (): JoinedNight | null =>
  useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => joinedNight, () => null);

/** Shows the card once for a night just joined. False when the database has no meet-up yet: nothing is shown. */
export const openJoined = async (qc: QueryClient, night: JoinedNight): Promise<boolean> => {
  try {
    const r = await qc.fetchQuery({ queryKey: meetKey(night, night.uid), queryFn: () => readMeetup(qc, night, night.uid), staleTime: 0, retry: false, networkMode: 'always' });
    if (r.kind === 'missing') return false;
  } catch {
    /* the sheet says the card did not load, with Try again */
  }
  setJoined(night);
  return true;
};

/** The chat's own city and date: after midnight an open chat is still last night's. Asked "since now", so no messages come back. */
export const fetchChatNight = async (chatId: string): Promise<Night | null> => {
  const { data, error } = await rpcLoose('get_party_chat_sync_v1', { p_chat_id: chatId, p_since: new Date().toISOString() });
  // No meet-up without the newer chat read: the chat stays as it was.
  if (error && isMissing(error)) return null;
  if (error) throw new Error(error.message);
  const c = raw(raw(data).chat);
  const cityId = str(c.city_id);
  const date = str(c.party_date)?.slice(0, 10);
  return cityId && date ? { cityId, cityName: str(c.city_name) ?? '', date } : null;
};

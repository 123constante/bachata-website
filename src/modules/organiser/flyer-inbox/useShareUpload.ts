/** Sends the shares waiting on this phone: pictures to the private bucket, then one card, then the reader. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { londonTodayKey } from '@/lib/londonDate';
import { FlyerError, checkFlyerBytes, checkFlyerFile, reencodeFlyer, type FlyerProblem } from '../shared/flyerModel';
import { isNoAccess, readAgain } from './inboxApi';
import { keepEncoded, loadShares, removeShare, type Share, type SharedPicture } from './shareStore';

const MAX_PICTURES = 10;
const MAX_WORDS = 4000;
/** A call with no answer for this long counts as failed; sending again is safe. */
const WAIT_MS = 60_000;

export type Sending =
  | { s: 'sending' }
  /** No signal: kept, sent on reconnect or the next open. */
  | { s: 'offline' }
  | { s: 'sent'; already: boolean }
  /** Kept, and can be tried again. */
  | { s: 'retry'; why: string }
  /** Can never be sent as it is: the person removes it. */
  | { s: 'stuck'; why: string };

const NOT_SENT = 'It did not send, so it is still on this phone. Check your signal, then try again.';
const NO_ACCESS = 'Only admins can add flyers. It is still on this phone.';
const NOT_A_PICTURE = 'One of the files is not a picture we can read. Share the flyer as a JPEG, PNG or WebP picture.';
const PICTURE: Partial<Record<FlyerProblem, string>> = {
  too_big: 'One of the pictures is over 10 MB. Share a smaller one, or a screenshot of it.',
  empty: 'One of the pictures arrived empty. Share it again.',
  too_detailed: 'One of the pictures could not be made small enough. Share a screenshot of it.',
};
const pictureWords = (p: FlyerProblem) => PICTURE[p] ?? NOT_A_PICTURE;
/** flyer_inbox_add_v1's own refusals: the same share would be refused again. */
const REFUSED: Record<string, string> = {
  bad_client_key: 'This share is damaged. Share it again.',
  too_many_pictures: 'The inbox takes 10 pictures at a time. Share fewer.',
  bad_pictures: 'The pictures were not accepted. Share them again.',
  words_too_long: 'The message is too long: 4,000 characters at most. Share a shorter part of it.',
  nothing_to_add: 'There was no picture and no words in it. Share the flyer again.',
};

const isInstagram = (word: string): boolean => {
  try {
    return /^(?:(?:[a-z0-9-]+\.)*instagram\.com|instagr\.am)$/.test(new URL(word).hostname);
  } catch { return false; }
};
/** Only a link to Instagram: there is nothing to read, so no card is made. */
export const onlyInstagram = (share: Share): boolean => share.pictures.length === 0 && !!share.words && share.words.split(/\s+/).every(isInstagram);

function refusal(share: Share, words: string): string | null {
  if (share.pictures.length > MAX_PICTURES) return REFUSED.too_many_pictures;
  if ([...words].length > MAX_WORDS) return REFUSED.words_too_long;
  if (!share.pictures.length && !words) return REFUSED.nothing_to_add;
  for (const p of share.pictures) {
    const problem = p.sha256 ? null : checkFlyerFile({ type: p.type, size: p.bytes.byteLength });
    if (problem) return pictureWords(problem);
  }
  return null;
}

async function encode(p: SharedPicture): Promise<SharedPicture> {
  if (p.sha256) return p;
  const file = new Blob([p.bytes], { type: p.type });
  const problem = await checkFlyerBytes(file);
  if (problem) throw new FlyerError(problem);
  const { blob, mime, ext } = await reencodeFlyer(file);
  const bytes = await blob.arrayBuffer();
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return { type: mime, ext, bytes, sha256: Array.from(hash, (b) => b.toString(16).padStart(2, '0')).join('') };
}

function within<T>(call: PromiseLike<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('no answer')), WAIT_MS); });
  return Promise.race([Promise.resolve(call), late]).finally(() => clearTimeout(timer));
}

const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false;
/** The storage server's own number, sent as text. */
const codeOf = (e: unknown): string => String((e as { statusCode?: unknown } | null)?.statusCode);
const alreadyThere = (e: unknown): boolean => codeOf(e) === '409' || /already exists/i.test(String((e as { message?: unknown }).message));

/**
 * One share. Every step can be done twice: a picture that is already there counts as uploaded, and the same key gives
 * the same card. `live` false = the person left or signed out: it stops, and the share stays on the phone (null).
 */
export async function sendShare(share: Share, userId: string, live: () => boolean = () => true): Promise<Sending | null> {
  const words = share.words.replaceAll('\0', '').trim();
  const never = refusal(share, words);
  if (never) return { s: 'stuck', why: never };
  if (offline()) return { s: 'offline' };
  try {
    const pictures: SharedPicture[] = [];
    for (const p of share.pictures) pictures.push(await encode(p));
    // Not kept = a retry encodes again, which gives the same picture.
    if (share.pictures.some((p) => !p.sha256)) await keepEncoded(share.key, pictures).catch(() => undefined);
    const paths: string[] = [];
    for (const [i, p] of pictures.entries()) {
      if (!live()) return null;
      // One folder deep: flyer_inbox_add_v1 refuses a path with a second slash.
      const path = `${userId}/${share.key}-${i + 1}.${p.ext}`;
      const { error } = await within(supabase.storage.from('flyer-inbox').upload(path, new Blob([p.bytes], { type: p.type }), { contentType: p.type, upsert: false }));
      if (error && !alreadyThere(error)) throw error;
      paths.push(path);
    }
    if (!live()) return null;
    const { data, error } = await within(supabase.rpc('flyer_inbox_add_v1', {
      p_client_key: share.key, p_image_paths: paths, p_image_sha256: pictures.map((p) => p.sha256 ?? ''), p_words: words,
    }));
    if (error) throw error;
    const answer = data as { ok?: boolean; reason?: string; already_here?: boolean; card?: { id: string; status: string } } | null;
    if (answer?.ok !== true) {
      const why = REFUSED[answer?.reason ?? ''];
      return why ? { s: 'stuck', why } : { s: 'retry', why: NOT_SENT };
    }
    // Still on the phone after this? Sending it again gives the same card.
    await removeShare(share.key).catch(() => undefined);
    const already = answer.already_here === true;
    // Not waited for: it takes about a minute, and when it fails the inbox shows the card with Try again.
    if (!already && answer.card && ['reading', 'failed'].includes(answer.card.status)) void readAgain(answer.card.id, londonTodayKey()).catch(() => undefined);
    return { s: 'sent', already };
  } catch (e) {
    if (e instanceof FlyerError) return { s: 'stuck', why: pictureWords(e.problem) };
    if (offline()) return { s: 'offline' };
    if (['413', '415'].includes(codeOf(e))) return { s: 'stuck', why: REFUSED.bad_pictures };
    return { s: 'retry', why: isNoAccess(e) || codeOf(e) === '403' ? NO_ACCESS : NOT_SENT };
  }
}

/** Sends what is waiting: now, when the signal is back, and when the app is opened again. `landing` stays listed once sent. */
export function useShareUpload(userId: string, landing: string | null) {
  const qc = useQueryClient();
  const [shares, setShares] = useState<Share[] | null>(null);
  const [states, setStates] = useState<Record<string, Sending>>({});
  /** This phone's storage could not be opened. */
  const [broken, setBroken] = useState(false);
  const settled = useRef(new Set<string>()); // sent, stuck or removed: not sent again on this page
  const start = useRef<() => void>(() => undefined);

  useEffect(() => {
    let live = true;
    let running = false;
    let again = false;
    const run = async () => {
      if (running) { again = true; return; }
      running = true;
      do {
        again = false;
        const waiting = await loadShares().catch(() => null);
        if (!live) return;
        setBroken(!waiting);
        if (!waiting) break;
        setShares((old) => [...waiting, ...(old ?? []).filter((o) => o.key === landing && !waiting.some((w) => w.key === o.key))]);
        for (const share of waiting) {
          if (settled.current.has(share.key) || onlyInstagram(share)) continue;
          setStates((all) => ({ ...all, [share.key]: { s: 'sending' } }));
          const out = await sendShare(share, userId, () => live);
          if (!live || !out) return;
          if (out.s === 'sent' || out.s === 'stuck') settled.current.add(share.key);
          setStates((all) => ({ ...all, [share.key]: out }));
          if (out.s === 'sent') void qc.invalidateQueries({ queryKey: ['flyer-inbox', userId, 'list'] });
        }
      } while (again);
      running = false;
    };
    const seen = () => { if (document.visibilityState === 'visible') void run(); };
    start.current = () => void run();
    void run();
    window.addEventListener('online', seen);
    document.addEventListener('visibilitychange', seen);
    return () => {
      live = false;
      window.removeEventListener('online', seen);
      document.removeEventListener('visibilitychange', seen);
    };
  }, [userId, landing, qc]);

  const retry = useCallback(() => start.current(), []);
  const remove = useCallback(async (key: string) => {
    settled.current.add(key);
    setShares((all) => (all ?? []).filter((x) => x.key !== key));
    // The phone refused: it is off this screen, and back the next time the inbox opens.
    await removeShare(key).catch(() => undefined);
  }, []);
  return { shares, states, broken, retry, remove };
}

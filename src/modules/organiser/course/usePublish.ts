import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { SAVE_TIMEOUT_MS, withTimeout } from '../shared/venueAdd';
import { invalidatePublicEventCaches } from '../shared/publicCache';
import type { Answers, Venue } from './answers';
import { keptPhoto } from './phoneDraft';
import { SIGNED_OUT, askToJoin, findPlace, findTown, finishOne, me, saveCourse, upload } from './publishApi';
import { SAY, draftPart, oddTimes, pageReady, placeOf, refusalOf, townOf, venueKey, type Answer, type Live, type PageRow, type Pub, type Todo } from './publishModel';
import { loadCourseState } from './reads';
import { classes, gaps } from './screens';
import { isPast, type View } from './step';

/**
 * Publishing, one step at a time: keep the draft on the account, upload the photo, keep it again with the photo, go live.
 * What is done is remembered in the draft (`pub`), so a retry or a reload only does the rest. The server makes one page,
 * one venue and one course per draft key, however often it is asked.
 */
export interface PublishHost {
  now: MutableRefObject<View>;
  /** The draft this render shows: the ref is for taps and late answers only. */
  seen: View['d'];
  /** The same screen. */
  act: (a: string, val?: unknown) => void;
  /** A new screen: a step for the phone's Back. */
  go: (a: string, val?: unknown) => void;
  photo: (slot: 'flyer' | 'own' | 'page') => Blob | null;
  who: string | null;
}
/** What the screen says about the last try, and the screen it belongs to. */
export interface Said { on: string; words: string }

export function usePublish({ now: nowRef, seen, act, go, photo, who }: PublishHost) {
  const client = useQueryClient();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  /** The work under way was started by a button that says Publish. */
  const [going, setGoing] = useState(false);
  const [said, setSaid] = useState<Said | null>(null);
  const [near, setNear] = useState<Venue | null>(null);
  /** The account the server sent back to the email step: being signed in to it is not enough to go on. */
  const barred = useRef('');
  /** The email that cannot publish, until another is typed. */
  const [badMail, setBadMail] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const pub = useCallback((patch: Partial<Pub>) => act('pub', patch), [act]);
  const say = useCallback((words: string) => setSaid(words ? { on: nowRef.current.d.s, words } : null), [nowRef]);
  /** To a screen, with words on it. */
  const show = useCallback((to: string, words: string) => {
    if (to && to !== nowRef.current.d.s) go('go', to);
    say(words);
  }, [go, nowRef, say]);

  const refuse = useCallback((r: Answer, id: string) => {
    const x = refusalOf(r);
    pub({ sending: false, want: x.to === 'email' });
    if (x.to === 'email') barred.current = id;
    setBadMail(r.reason === 'signin_doorway_read_only' ? nowRef.current.d.a.me.trim() : null);
    if (['name_taken', 'page_run_by_someone_else'].includes(r.reason)) {
      const twin = r.body.page as Pub['twin'] | undefined;
      pub({ taken: nowRef.current.d.a.pname.trim(), twin: twin?.id ? { id: twin.id, name: twin.name } : null });
    }
    if (r.reason === 'signed_out') act('sent', '');
    if (x.near) { setNear(x.near); act('sheet', 'same'); return; }
    show(x.to, x.words);
  }, [act, nowRef, pub, show]);

  /** One piece of work at a time. A late answer for a course that is no longer here changes nothing. */
  const alone = useCallback(async (work: (here: () => boolean) => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setSaid(null);
    const { key } = nowRef.current.d;
    try { await work(() => alive.current && nowRef.current.d.key === key); } finally { lock.current = false; if (alive.current) setBusy(false); }
  }, [nowRef]);

  /** The draft on this account, once. The account was another one before: its uploads stay with it. */
  const move = useCallback(async (id: string, pageId: string): Promise<Answer | null> => {
    const { d } = nowRef.current;
    if (d.pub.owner === id) return null;
    const r = await saveCourse(d.key, draftPart(d.a, d.key, { ...d.pub, cover: '' }, pageId), false);
    if (r.ok && nowRef.current.d.key === d.key) pub({ owner: id, cover: '', pic: '' });
    return r.ok ? null : r;
  }, [nowRef, pub]);

  /** The page of a new person: its town, then whether its name is free. False = it said why. */
  const town = useCallback(async (here: () => boolean): Promise<boolean> => {
    const { a } = nowRef.current.d;
    if (townOf(a, nowRef.current.d.pub)) return true;
    const t = await findTown(a.town);
    if (!here()) return false;
    if (typeof t === 'string') { pub({ sending: false }); show(t === 'lost' ? 'page' : '', t === 'lost' ? SAY.town : SAY.noReply); return false; }
    pub({ town: t });
    return true;
  }, [nowRef, pub, show]);

  const picture = useCallback(async (slot: 'flyer' | 'own' | 'page', here: () => boolean): Promise<string> => {
    const screen = slot === 'page' ? 'pic' : 'photo';
    const blob = photo(slot) ?? await keptPhoto(slot);
    if (!here()) return '';
    if (!blob) {
      if (blob === null) act(slot === 'page' ? 'pic' : 'photo', false);
      pub({ sending: false });
      show(screen, SAY.photoGone);
      return '';
    }
    const up = await upload(slot === 'page' ? 'photo' : 'flyer', blob);
    if (!here()) return '';
    if (up.url) return up.url;
    if (up.problem === 'signed_out' || up.problem === 'second_email') { refuse({ ok: false, reason: up.problem === 'signed_out' ? 'signed_out' : 'signin_doorway_read_only', body: {} }, await me()); return ''; }
    pub({ sending: false });
    show(up.problem === 'too_big' ? screen : '', up.problem === 'too_big' ? SAY.photoBig : SAY.photo);
    return '';
  }, [act, photo, pub, refuse, show]);

  const send = useCallback(async (id: string, pageId: string, here: () => boolean) => {
    const d = () => nowRef.current.d;
    pub({ sending: true, want: false });
    // Kept first, before anything that can fail: from here the account has it too.
    const moved = await move(id, pageId);
    if (!here()) return;
    if (moved) { refuse(moved, id); return; }
    if (!d().a.venueId && !placeOf(d().a, d().pub)) {
      const place = await findPlace(d().a);
      if (!here()) return;
      if (typeof place === 'string') { pub({ sending: false }); show(place === 'lost' ? 'addvenue' : '', place === 'lost' ? SAY.venueLost : SAY.noReply); return; }
      pub({ place });
    }
    if (!pageId && !(await town(here))) return;
    if (!d().pub.cover) {
      const cover = await picture(d().photoFrom || 'own', here);
      if (!cover) return;
      pub({ cover });
    }
    if (!pageId && !d().pub.pic) {
      const pic = await picture('page', here);
      if (!pic) return;
      pub({ pic });
    }
    // The answers as they go out: if this answer is lost and they change meanwhile, these are the ones that may be live.
    const before = d().pub.sent;
    const now1 = d();
    const kept = await saveCourse(now1.key, draftPart(now1.a, now1.key, now1.pub, pageId), false);
    if (!here()) return;
    if (!kept.ok) { refuse(kept, id); return; }
    let done = kept;
    if (kept.body.status !== 'live') { // else an earlier try went live and its answer was lost
      pub({ sent: JSON.stringify(now1.a) });
      done = await saveCourse(now1.key, null, true);
      if (!here()) return;
      if (!done.ok) { if (done.reason !== 'no_reply') pub({ sent: '' }); refuse(done, id); return; }
    }
    const b = done.body;
    const old = b.replayed === true && before && before !== JSON.stringify(now1.a) ? (JSON.parse(before) as Answers) : null;
    const a = old ?? now1.a;
    const todo: Todo[] = [...(b.organiser_created === true && now1.pub.pic ? ['pic' as const] : []), ...(oddTimes(a).length ? ['times' as const] : []), ...(a.raffle === 'On' && !a.free ? ['raffle' as const] : [])];
    const live: Live = { owner: id, seriesId: String(b.series_id ?? ''), eventId: String(b.event_id ?? b.series_id ?? ''), organiserId: String(b.organiser_id ?? ''), a, pic: now1.pub.pic, cover: now1.pub.cover, todo };
    act('golive', live);
    say(old ? SAY.earlier : '');
    invalidatePublicEventCaches(client);
    void client.invalidateQueries({ queryKey: ['course-everyone-state'] });
    void client.invalidateQueries({ queryKey: ['organiser-home'] });
  }, [act, client, move, nowRef, picture, pub, refuse, say, show, town]);

  /**
   * The Publish tap, and every way back to it: signed in, page named, page picked. `live` = the button tapped said Publish.
   * Any other tap ends on the screen whose button does, and never puts the course live.
   */
  const publish = useCallback((live: boolean) => alone(async (here) => {
    setGoing(live);
    const { a } = nowRef.current.d;
    if (isPast(a) || gaps(a).length || !a.book) { go('publish'); return; }
    const list = classes(a);
    if (new Set(list.map((c) => c.at)).size < list.length) { show('many', SAY.twice); return; }
    if (list.some((c) => c.s === c.e)) { show(a.t1s === a.t1e || (a.own && a.t2s === a.t2e) ? 'first' : 'many', SAY.sameTime); return; }
    pub({ want: true });
    const id = await me();
    if (!here()) return;
    if (!id) { act('sent', ''); go('go', 'email'); return; }
    let pages: PageRow[];
    try {
      pages = (await withTimeout(client.fetchQuery({ queryKey: ['course-everyone-state', id], queryFn: loadCourseState, staleTime: 0 }), SAVE_TIMEOUT_MS)).list;
    } catch { if (here()) { pub({ want: false, sending: false }); say(live ? SAY.noReply : SAY.noReplyNext); } return; }
    if (!here()) return;
    const pageId = pages.length === 1 ? pages[0].id : pages.find((p) => p.id === a.page)?.id ?? '';
    if (pages.length > 1 && !pageId) { pub({ want: false, sending: false }); show('pick', ''); return; }
    if (!pages.length && !pageReady(a)) { pub({ want: false, sending: false }); show(a.pname.trim() && a.town.trim() ? 'pic' : 'page', ''); return; }
    if (!live) { pub({ want: false, sending: false }); show(pages.length === 1 ? 'check' : pages.length ? 'pick' : 'pic', ''); return; }
    await send(id, pageId, here);
  }), [act, alone, client, go, nowRef, pub, say, send, show]);

  /** Page name, then Next: a taken name is said here, before the photo. */
  const named = useCallback(() => alone(async (here) => {
    const id = await me();
    if (!here()) return;
    if (!id) { pub({ want: true }); act('sent', ''); go('go', 'email'); return; }
    if (!(await town(here))) return;
    // A draft kept by another account is moved first, so its uploads are not sent with this one.
    const moved = await move(id, '');
    if (!here()) return;
    if (moved) { refuse(moved, id); return; }
    const { d } = nowRef.current;
    const r = await saveCourse(d.key, draftPart(d.a, d.key, d.pub, ''), false);
    if (!here()) return;
    if (r.ok) { pub({ owner: id, taken: '', twin: null }); go('go', 'pic'); return; }
    refuse(r, id);
  }), [act, alone, go, move, nowRef, pub, refuse, town]);

  const join = useCallback(() => alone(async (here) => {
    const { twin } = nowRef.current.d.pub;
    const sent = !!twin && await askToJoin(twin.id);
    if (!here()) return;
    if (sent) go('go', 'waiting'); else say(SAY.ask);
  }), [alone, go, nowRef, say]);

  /** "Is it the same place?" while publishing: the answer, then on with it. */
  const same = useCallback((yes: boolean) => {
    if (yes) act('usesame', near); else { pub({ sure: venueKey(nowRef.current.d.a) }); act('shut'); }
    setNear(null);
    void publish(nowRef.current.d.s !== 'page'); // asked from the page name, its button said Next
  }, [act, near, nowRef, pub, publish]);

  /** Keeps the draft on the account without a word: Finish later. */
  const keep = useCallback(async () => {
    const id = await me();
    if (id && !lock.current) await move(id, '');
  }, [move]);

  // ---- what is left once the course is live
  const later = useRef(false);
  /** null = nothing failed; else the words about why. */
  const [stuck, setStuck] = useState<string | null>(null);
  const clearNear = useCallback(() => setNear(null), []);
  const finish = useCallback(async () => {
    const first = nowRef.current.d.live;
    if (later.current || !first?.todo.length) return;
    if ((await me()) !== first.owner) { setStuck(SIGNED_OUT); return; }
    if (later.current) return;
    later.current = true;
    setStuck(null);
    const bad: string[] = [];
    for (const t of first.todo) {
      const why = await finishOne(t, first, client);
      if (why !== null) bad.push(why);
      else if (alive.current && nowRef.current.d.live?.seriesId === first.seriesId) act('did', t);
    }
    later.current = false;
    if (alive.current) setStuck(bad.length ? [...new Set(bad)].filter(Boolean).join(' ') : null);
  }, [act, client, nowRef]);
  const { live, s } = seen;
  const left = live?.todo.length ?? 0;
  const course = live?.seriesId;
  useEffect(() => { if (who && left && course) void finish(); /* once per course: a retry is a tap */ }, [who, course]); // eslint-disable-line react-hooks/exhaustive-deps

  // A reload in the middle of a publish asks again with the same key.
  const resumed = useRef(false);
  useEffect(() => {
    if (!who || resumed.current) return;
    resumed.current = true;
    if (nowRef.current.d.pub.sending && ['check', 'pic', 'pick'].includes(nowRef.current.d.s)) void publish(true);
  }, [who, nowRef, publish]);

  return { busy, going, said: said?.on === s ? said.words : '', near, barred, badMail, stuck: stuck !== null && left > 0 ? live?.todo ?? [] : [], why: stuck ?? '', lock, publish, named, join, same, keep, finish, clearNear };
}

// Joins the show-only meet-up parts to the real reads and saves (meetUpApi.ts).
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { addDaysToKey, londonTodayKey } from '@/lib/londonDate';
import MeetPopup from '@/components/tonight/MeetPopup';
import MeetRounds from '@/components/tonight/MeetRounds';
import { loadGigPosterFonts } from '../../shell/gigPosterFlag';
import { partyChatPath } from '../../shell/routes';
import { dateParts, fullDate } from '../nights/nightsDates';
import { OPENS_AT } from '../nights/partyWeekApi';
import { dropPhoneBack, usePhoneBack } from '../onboarding/usePhoneBack';
import JoinedSheet, { JoinedAfter } from './JoinedSheet';
import MeetCard from './MeetCard';
import MeetPickStrip from './MeetPickStrip';
import MeetWhere, { MeetPlanPost } from './MeetWhere';
import WhichParty from './WhichParty';
import { PAUSED_CARD, closeJoined, fetchChatNight, meetKey, readMeetup, saveMeetup, readDraft, saveWords, useDraft, useJoinedNight, writeDraft, type JoinedNight, type MeetRead, type MeetWhereRow, type Meetup, type Night, type SaveReply } from './meetUpApi';
import type { MeetOption } from './meetTypes';

const PARTY = 'party';
const UNSURE = 'unsure';

/** Tonight, and last night's chat until noon, are "tonight"; a later night is named. */
const nightWords = (date: string) => {
  const later = date > londonTodayKey();
  const day = (key: string) => `on ${dateParts(key).fullWeekday}`;
  return { when: later ? day(date) : 'tonight', closes: later ? day(addDaysToKey(date, 1)) : 'tomorrow' };
};

/** Same words whatever the capitals and spaces. */
const plain = (s: string) => s.toLowerCase().replace(/\s+/g, '');

/** The options as drawn: "Meet at the party" shows the party this person chose, with that party's people. */
const drawnOptions = (m: Meetup): MeetOption[] => m.options.map((o) => {
  if (o.id !== PARTY || !o.on) return o;
  const party = m.parties.find((p) => p.id === m.myParty);
  if (party) return { ...o, label: `${o.label}: ${party.name}`, count: party.count, faces: party.faces };
  return { ...o, label: m.myParty === UNSURE ? `${o.label}: not sure yet` : o.label, again: true };
});

/** Everyone who picked the party but none that is listed. */
const unsureCount = (m: Meetup): number => {
  const all = m.options.find((o) => o.id === PARTY)?.count ?? 0;
  return Math.max(0, all - m.parties.reduce((n, p) => n + p.count, 0) - (m.needsParty ? 1 : 0));
};

const useUid = (): string | null => {
  const { user } = useAuth();
  return user && !user.is_anonymous ? user.id : null;
};

const useMeetup = (night: Night | null) => {
  const uid = useUid();
  const qc = useQueryClient();
  // networkMode: with no signal the read fails and says so, instead of waiting for ever.
  const q = useQuery<MeetRead>({ queryKey: meetKey(night, uid), queryFn: () => readMeetup(qc, night as Night, uid), enabled: night !== null && uid !== null, retry: false, staleTime: 15_000, networkMode: 'always' });
  const save = useCallback((fn: string, args: Record<string, unknown>) => saveMeetup(qc, night as Night, uid, fn, args), [qc, night, uid]);
  return { uid, m: q.data?.kind === 'ok' ? q.data.m : null, missing: q.data?.kind === 'missing', failed: q.isError && !q.data, fetching: q.isFetching, refetch: q.refetch, save };
};

const NO_NIGHT: Night = { cityId: '', cityName: '', date: '' };

/** Everything the card does for one night; `body` is the card, "Which party?", or what stands in for them. Null: not known yet, nothing is read. */
const useCard = (known: Night | null, foot: 'none' | { onDone: () => void; onSkip: () => void }) => {
  const night = known ?? NO_NIGHT;
  const read = useMeetup(known);
  const { m, save, uid } = read;
  const [ask, setAsk] = useState(false);
  const [later, setLater] = useState(false);
  const [saving, setSaving] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [draft, setDraft, sentDraft] = useDraft(`meet:idea:${uid}:${night.cityId}:${night.date}`);
  const words = nightWords(known?.date ?? londonTodayKey());
  const live = !!m && m.joined && !m.closed && !m.paused;
  const asking = live && (ask || (m.needsParty && !later));
  const options = m ? drawnOptions(m) : [];
  const any = options.some((o) => o.on);
  const at = { p_city_id: night.cityId, p_party_date: night.date };

  const run = async (id: string, fn: string, args: Record<string, unknown>): Promise<SaveReply> => {
    setSaving((s) => [...s, id]);
    setError(null);
    setNote(null);
    const r = await save(fn, args);
    setSaving((s) => { const i = s.indexOf(id); return s.filter((_, k) => k !== i); });
    if (r.ok === false) setError(saveWords(r.error));
    return r;
  };
  const openAsk = () => { setError(null); setLater(false); setAsk(true); };
  /** Nothing is recorded. */
  const stopAsking = () => { setError(null); setAsk(false); setLater(true); };

  const pick = (id: string) => {
    if (id === PARTY) openAsk();
    else void run(id, 'party_meetup_pick_v1', { ...at, p_option: id, p_party: null });
  };
  const pickParty = async (id: string | null) => {
    const r = await run(PARTY, 'party_meetup_pick_v1', { ...at, p_option: PARTY, p_party: id ?? UNSURE });
    if (r.ok) { setAsk(false); setLater(true); }
  };
  const addIdea = async (text: string): Promise<boolean> => {
    const before = m?.options.find((o) => plain(o.label) === plain(text));
    // "Meet at the party" typed, not yet picked: only "Which party?". A pick is saved when the party is tapped.
    if (before?.id === PARTY && !before.on) {
      sentDraft(text);
      openAsk();
      return true;
    }
    const r = await run('own', 'party_meetup_idea_v1', { ...at, p_text: text });
    if (!r.ok) return false;
    sentDraft(text);
    // The words of an option already there pick that one.
    if (before) setNote(before.on ? `You already picked \u201c${before.label}\u201d.` : `\u201c${before.label}\u201d was already on the list, so you joined it.`);
    return true;
  };
  const report = (id: string) => void run(id, 'party_meetup_report_v1', { p_kind: 'idea', p_id: id.replace(/^idea:/, ''), p_reason: null });

  /** The same facts and saves, whichever way the options are drawn. */
  const given = {
    options, saving, locked: m?.closed === true, canAddIdea: !!m && !m.ideaUsed,
    draft, onDraft: (t: string) => { setNote(null); setDraft(t); }, ideaError: error, ideaNote: note,
    onPick: pick, onAddIdea: addIdea, onReport: report,
  };
  const which = m && asking ? (
    <WhichParty
      city={night.cityName} when={words.when} parties={m.parties} unsure={m.unsure ?? { count: unsureCount(m), faces: [] }} error={error}
      goneName={m.needsParty && !ask ? m.myPartyName ?? 'Your party' : null} onPick={(id) => void pickParty(id)} onBack={stopAsking}
    />
  ) : null;
  const line = (text: string, more?: ReactNode) => (
    <div className="card" data-testid="meet-stand-in">
      <p className="lockd" role="status">{text}</p>
      {more}
      {foot !== 'none' && <button type="button" className="skip" data-testid="meet-skip" onClick={foot.onSkip}>Not now</button>}
    </div>
  );
  const body = !m
    ? read.failed
      ? line('We couldn\u2019t load this. Check your connection.', <button type="button" className="skip go" data-testid="meet-retry" disabled={read.fetching} onClick={() => void read.refetch()}>Try again</button>)
      : <div className="card" role="status" aria-label="Loading" data-testid="meet-loading"><div className="wait"><i /><i /><i /></div></div>
    : m.paused ? line(PAUSED_CARD)
      : !m.joined ? line(saveWords('not_joined'))
        : which ?? (
          <MeetCard
            {...given} when={words.when}
            foot={foot === 'none' ? 'none' : any ? 'done' : 'skip'}
            onDone={foot === 'none' ? undefined : foot.onDone} onSkip={foot === 'none' ? undefined : foot.onSkip}
          />
        );
  return { ...read, body, given, which, asking, stopAsking, any, live, words };
};

/** The phone's own Back while `active`: one step back on this page. The extra history entry goes again afterwards. */
const useMeetBack = (active: boolean, onBack: () => void) => {
  usePhoneBack(active, onBack);
  useEffect(() => (active ? () => dropPhoneBack(() => undefined) : undefined), [active]);
};

const Sheet = ({ night }: { night: JoinedNight }) => {
  const nav = useNavigate();
  const [step, setStep] = useState<'card' | 'done' | 'skip'>('card');
  const card = useCard(night, { onDone: () => setStep('done'), onSkip: () => setStep('skip') });
  const open = night.chatId !== null;
  useMeetBack(true, () => {
    if (step !== 'card') closeJoined();
    else if (card.asking) card.stopAsking();
    else setStep(card.any ? 'done' : 'skip');
  });
  // Leaving this page any other way ends the sheet too.
  useEffect(() => closeJoined, []);
  const after = (title: string, closedLine: string, openLine: string) => (
    <JoinedAfter title={title} line={open ? openLine : closedLine} button={open ? 'Open the chat' : 'OK'} onOk={() => dropPhoneBack(() => { closeJoined(); if (night.chatId) nav(partyChatPath(night.chatId)); })} />
  );
  return createPortal(
    <JoinedSheet dateLine={fullDate(night.date)} joined={night.joined} need={OPENS_AT} chatOpen={open} closes={card.words.closes}>
      {step === 'card' ? card.body
        : step === 'done' ? after('Got it.', 'Check the bell here. It shows when the chat opens.', 'Now say hello in the chat.')
        : after('No problem.', 'The card will be in the chat.', 'The card stays at the top of the chat.')}
    </JoinedSheet>,
    document.body,
  );
};

/** Back before the chat opens: your picks, still there. More can be added; none can be taken back. */
const MyPicks = ({ night }: { night: Night }) => {
  const card = useCard(night, 'none');
  useMeetBack(card.asking, card.stopAsking);
  // Not joined after all (removed, or another phone): say nothing here.
  if (card.missing || (card.m && !card.m.joined)) return null;
  return (
    <div className="pmu" data-testid="meet-my-picks">
      <div className="ph">
        <p className="closes">The chat opens at {OPENS_AT}</p>
        {card.body}
      </div>
    </div>
  );
};

/** Under a join box or night card. `night`: one this person is in, whose chat is not open yet. */
export const MeetUnder = ({ night }: { night: Night | null }) => {
  const uid = useUid();
  const joined = useJoinedNight();
  const sheet = joined && joined.uid === uid ? joined : null;
  const shown = night !== null || sheet !== null;
  // The approved card's font, for the pages outside the dancer app too.
  useEffect(() => { if (shown) loadGigPosterFonts(); }, [shown]);
  if (!uid) return null;
  if (sheet) return <Sheet key={`${sheet.cityId}:${sheet.date}`} night={sheet} />;
  return night ? <MyPicks key={`${night.cityId}:${night.date}`} night={night} /> : null;
};

// ---- the Tonight page: the dark pop-up ----
/** Nothing picked yet. A picked party that is no longer listed counts as nothing: it is asked again. */
const unpicked = (m: Meetup): boolean => m.needsParty || !m.options.some((o) => o.on);

/** In Tonight's join box, while the chat is not open: the way back into the pop-up. */
export const TonightAsk = ({ night, onOpen }: { night: Night; onOpen: () => void }) => {
  const { m, missing, failed } = useMeetup(night);
  if (missing || (!m && !failed) || (m && (!m.joined || m.paused || m.closed))) return null;
  const mine = m && !unpicked(m) ? m.options.filter((o) => o.on).map((o) => o.label) : [];
  return mine.length > 0 ? (
    <>
      <p className="say" data-testid="meet-mine">You picked: {mine[0]}{mine.length > 1 ? <> +{mine.length - 1}</> : null}</p>
      <button type="button" className="lnk" data-testid="meet-ask" onClick={onOpen}>See who&rsquo;s in</button>
    </>
  ) : (
    <div className="after"><button type="button" className="btn" data-testid="meet-ask" onClick={onOpen}>Pick your plan</button></div>
  );
};

const TonightPop = ({ night, joined, chatId, onClose }: { night: Night; joined: number | null; chatId: string | null; onClose: () => void }) => {
  const nav = useNavigate();
  const card = useCard(night, 'none');
  const { m, given } = card;
  useMeetBack(true, card.asking ? card.stopAsking : onClose);
  if (card.missing) return null;
  const standIn = m?.paused ? PAUSED_CARD : m && !m.joined ? saveWords('not_joined') : null;
  const picked = !!m && !unpicked(m);
  const options = m?.needsParty ? given.options.map((o) => (o.id === PARTY ? { ...o, on: false, again: false, faces: [] } : o)) : given.options;
  // A message stands alone: no question above it as if an answer were still wanted.
  const done = standIn !== null || (given.locked && !picked);
  const body = !m
    ? card.failed ? (
      <div data-testid="meet-failed">
        <p className="lockd" role="alert">We couldn&rsquo;t load this. Check your connection.</p>
        <button type="button" className="skip go" data-testid="meet-retry" disabled={card.fetching} onClick={() => void card.refetch()}>Try again</button>
      </div>
    ) : <div className="line" role="status" aria-label="Loading" data-testid="meet-loading">{[0, 1, 2].map((i) => <div key={i} className="stop"><i className="w" /></div>)}</div>
    : standIn ? (
      <div data-testid="meet-stand-in">
        <p className="lockd" role="status">{standIn}</p>
        <button type="button" className="skip go" onClick={onClose}>Close</button>
      </div>
    ) : card.which ?? <MeetRounds {...given} options={options} next={picked && joined !== null ? { joined, need: OPENS_AT } : undefined} onDone={chatId ? undefined : onClose} />;
  return (
    <MeetPopup
      step={picked ? 'Your plan' : 'Last step'}
      question={card.asking ? 'Which party?' : done ? 'Tonight\u2019s chat' : 'What are you up for tonight?'}
      hideQuestion={card.asking || done}
      onClose={onClose}
      onOpenChat={chatId && !standIn ? () => dropPhoneBack(() => { onClose(); nav(partyChatPath(chatId)); }) : undefined}
    >
      {body}
    </MeetPopup>
  );
};

type TonightProps = {
  /** In for tonight, and the chat is not open yet. */
  night: Night | null;
  /** The night the pop-up is up for. The page keeps it, also when the chat opens meanwhile. */
  up: Night | null;
  joined: number | null;
  /** That night's chat, once it is open. */
  chatId: string | null;
  /** May open by itself: not closed on this visit and nothing else was opened. */
  auto: boolean;
  /** Something else is open on the page. */
  held: boolean;
  onUp: (night: Night) => void;
  onClose: () => void;
};

/** Tonight: the dark pop-up while the chat is not open yet, or the "Chat is open" sheet for the one who opened it. */
export const TonightMeet = ({ night, up, joined, chatId, auto, held, onUp, onClose }: TonightProps) => {
  const uid = useUid();
  const just = useJoinedNight();
  const mine = just && just.uid === uid ? just : null;
  const sheet = mine?.chatId ? mine : null;
  const { m } = useMeetup(night);
  const wanted = mine && !sheet ? mine : auto && !held && m && m.joined && !m.closed && !m.paused && unpicked(m) ? night : null;
  useEffect(() => { if (wanted && !up) onUp(wanted); }, [wanted, up, onUp]);
  useEffect(() => { if (sheet) loadGigPosterFonts(); }, [sheet]);
  useEffect(() => closeJoined, []);
  const close = useCallback(() => { closeJoined(); onClose(); }, [onClose]);
  if (!uid) return null;
  if (sheet) return <Sheet key={`${sheet.cityId}:${sheet.date}`} night={sheet} />;
  return up && !held ? <TonightPop key={`${up.cityId}:${up.date}`} night={up} joined={joined} chatId={chatId} onClose={close} /> : null;
};

// ---- in the chat ----
/** A card part among the messages. `body`: the app post it stands on, or null when that post is on an earlier page. */
export type MeetPost = { key: string; messageId: string | null; node: (body: string | null) => ReactNode };
/** top: the card, first in the list. pinned: a strip above the list. draft: the half-typed message, kept by the caller. */
export type MeetInChatProps = { top: ReactNode; pinned: ReactNode; posts: MeetPost[]; draft: string; onDraft: (text: string) => void; onSynced: () => void };

const Where = ({ w, m, uid, save }: { w: MeetWhereRow & { asked: number }; m: Meetup; uid: string | null; save: (fn: string, args: Record<string, unknown>) => Promise<SaveReply> }) => {
  const [draft, setDraft, sentDraft] = useDraft(`meet:place:${uid}:${w.id}`);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const run = async (fn: string, args: Record<string, unknown>) => {
    setError(null);
    setNote(null);
    const r = await save(fn, args);
    if (r.ok === false) setError(saveWords(r.error));
    return r.ok;
  };
  const add = async (text: string) => {
    const before = w.places.find((p) => plain(p.text) === plain(text));
    if (!(await run('party_meetup_place_v1', { p_where_id: w.id, p_text: text }))) return;
    sentDraft(text);
    if (before) setNote(before.agreed ? `\u201c${before.text}\u201d is already on the list.` : `\u201c${before.text}\u201d was already on the list, so you agreed to it.`);
  };
  const plan = w.places.find((p) => p.id === w.planId);
  return (
    <>
      <MeetWhere
        want={w.label} wantCount={w.asked} places={w.places} planId={w.planId} closed={m.closed} canAdd={m.placesLeft > 0}
        draft={draft} onDraft={(t) => { setNote(null); setDraft(t); }} placeError={error} placeNote={note}
        onAdd={(t) => void add(t)} onAgree={(id) => void run('party_meetup_agree_v1', { p_place_id: id })}
        onReport={(id) => void run('party_meetup_report_v1', { p_kind: 'place', p_id: id, p_reason: null })}
      />
      {/* No post of its own to stand on: the plan stays under the question. */}
      {plan && !w.planMessageId && <MeetPlanPost want={w.label} place={plan.text} />}
    </>
  );
};

const ASKED = 3;
/** "4 of you want After-party. Where?": how many had picked it when the app asked. */
const askedCount = (body: string | null): number => Number(/^(\d+) of you/.exec(body ?? '')?.[1] ?? ASKED);

// Only the message list moves: the card is its first row.
const toCard = () => { const list = document.querySelector('[data-testid="party-chat-list"]'); if (list) list.scrollTop = 0; };

/** Gives the chat screen its card, strip and posts. Until the chat's own night is known the chat is as it was. */
export const MeetInChat = ({ chatId, children }: { chatId: string; children: (p: MeetInChatProps) => ReactNode }) => {
  const me = useUid();
  const draftKey = `meet:msg:${me}:${chatId}`;
  const [draft] = useState(() => readDraft(draftKey));
  const onDraft = useCallback((text: string) => writeDraft(draftKey, text), [draftKey]);
  const chat = useQuery({ queryKey: ['party-chat-night', chatId, me], queryFn: () => fetchChatNight(chatId), enabled: me !== null, retry: false, staleTime: Infinity, networkMode: 'always' });
  const night = chat.data ?? null;
  const card = useCard(night, 'none');
  const { m, uid, save, refetch, missing } = card;
  useMeetBack(card.asking, card.stopAsking);
  useEffect(() => loadGigPosterFonts(), []);
  const { refetch: findNight, isError: noNight } = chat;
  /** With each sync the card is read again, and so is the chat's night if that failed. */
  const onSynced = useCallback(() => {
    if (noNight) void findNight({ cancelRefetch: false });
    else if (night && !missing) void refetch({ cancelRefetch: false });
  }, [noNight, findNight, night, missing, refetch]);
  const posts: MeetPost[] = !m || !m.joined ? [] : m.wheres.flatMap((w) => {
    const where: MeetPost = { key: w.id, messageId: w.messageId, node: (body) => <Where w={{ ...w, asked: askedCount(body) }} m={m} uid={uid} save={save} /> };
    const plan = w.places.find((p) => p.id === w.planId);
    // "Plan set" takes the place of the app's own plain post about it, so it is not said twice.
    return plan && w.planMessageId ? [where, { key: `plan:${w.id}`, messageId: w.planMessageId, node: () => <MeetPlanPost want={w.label} place={plan.text} /> }] : [where];
  });
  const top = !night || missing || (m && !m.joined) ? null : <div className="pmu"><div className="ph">{card.body}</div></div>;
  return children({ top, pinned: card.live && !card.any && !card.asking ? <MeetPickStrip onGo={toCard} /> : null, posts, draft, onDraft, onSynced });
};

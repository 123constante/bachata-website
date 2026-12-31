// One card: its reads, its ticks, and the one save. /account/flyer-inbox?card=<id>
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { londonDateKey, londonTodayKey } from '@/lib/londonDate';
import { RetryButton, StateCard } from '../p3/screens/parts';
import { adminPickerKey, fetchPickerRows, whoPages } from '../p3/new/adminPicker';
import { P3_PATHS } from '../p3/shell/paths';
import { flyerFileOf, holdPasted } from '../p3/v2/pastedFlyer';
import { checkVenuePeople } from '../p3/data/venueChange';
import { shortLabel } from '../p3/v2/whenModel';
import { publicEventPath } from '../shared/editorGuards';
import { invalidatePublicEventCaches } from '../shared/publicCache';
import { loadVenueOptions, venueOptionsQueryKey } from '../shared/publicVenues';
import { eventWorkspaceQueryKey, fetchEventWorkspace } from '../shared/runCommands';
import { fetchDateDetailBatched, occurrenceProgrammeQueryKey } from '../shared/selfServeApi';
import { canTakeDate } from './addDatePlan';
import { pictureOf, saveAddDate, saveCancel, saveCard, saveNew, savePause, targetOf, type Applied } from './applyCard';
import { dayWord, emailsFor, festivalStop, oneOffStop, stillThere } from './cancelPlan';
import Card, { type CancelView, type CardProps, type EventView } from './Card';
import {
  BINNED, canBeNew, canOpen, eventIndex, everyWord, failed, fetchCard, fetchDates, isUnread, keep, keepDraft, listStore, load, loadDraft, namesOn, NEW, newerFor, offline, stageOf, type Draft,
} from './cardData';
import { canEveryWeek, planChanges, type PlanInput, type Scope } from './changePlan';
import { guestView, mergeNames, nameKey } from './guestPlan';
import { NoAccess } from './Inbox';
import { fetchInbox, fetchMatchData, fetchNights, fetchPictures, findPeople, isNoAccess, parseRead, readAgain, saveStatus, toRow, type InboxCard, type InboxList } from './inboxApi';
import type { MatchSeries } from './match';
import type { NewEvent } from './NewEventCard';
import { newSeriesIdFor, newView, type Fresh } from './newEventPlan';
import type { AddView, OffView } from './NewSituations';
import { pauseStop } from './pausePlan';
import { fetchDatePeople } from './soldRead';

export default function CardPage({ userId, cardId }: { userId: string; cardId: string }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const state = useLocation().state as { fromList?: boolean; said?: string } | null;
  const [now, setNow] = useState(() => new Date());
  const [kept, setD] = useState<Draft>(() => loadDraft(userId, cardId));
  const [picking, setPicking] = useState(false);
  const [toast, setToast] = useState(state?.said ?? '');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState<'' | 'save' | 'other'>('');
  /** The one lock: a pick, a bin, a read and a save never run together, and a second tap does nothing. */
  const lock = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { window.scrollTo(0, 0); }, []);
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 20_000);
    return () => clearInterval(t);
  }, []);

  // networkMode always: with no signal a call fails and says so. No refetch on focus: the values being checked stay put. Always on opening: a card just put back must not read as binned.
  const ask = { networkMode: 'always' as const, retry: (n: number, e: unknown) => !isNoAccess(e) && n < 1, refetchOnWindowFocus: false, refetchOnMount: 'always' as const };
  const cardKey = useMemo(() => ['flyer-inbox', userId, 'card', cardId], [userId, cardId]);
  const cardQ = useQuery({ queryKey: cardKey, queryFn: () => fetchCard(cardId), ...ask, refetchInterval: (q) => (q.state.data?.status === 'reading' ? 15_000 : false) });
  const calendar = useQuery({ queryKey: ['flyer-inbox', userId, 'calendar'], queryFn: fetchMatchData, ...ask });
  const list = useQuery({ queryKey: ['flyer-inbox', userId, 'list', 1], queryFn: () => fetchInbox(1), ...ask });
  const card = cardQ.data;
  const all = calendar.data;
  const paths = (card?.image_paths ?? []).filter((p) => typeof p === 'string' && p);
  const pictures = useQuery({ queryKey: ['flyer-inbox', userId, 'pictures', paths], queryFn: () => fetchPictures(paths), enabled: paths.length > 0, ...ask, refetchOnMount: true, staleTime: 50 * 60_000, refetchInterval: 50 * 60_000 });

  const stage = card && all ? stageOf(card, all, kept, now) : null;
  const job = stage?.s === 'cancel' ? stage.job : null;
  const off = stage?.s === 'off' ? stage.off : null;
  const about = stage && 'about' in stage ? stage.about : null;
  const many = stage?.s === 'dates';
  const from = stage?.s === 'new' ? stage.from : null;
  const seriesId = about?.series.series_id;
  const dateId = about?.date?.occurrence_id;
  const ws = useQuery({ queryKey: [...eventWorkspaceQueryKey(seriesId), 'flyer'], queryFn: () => fetchEventWorkspace(seriesId as string), enabled: !!seriesId, ...ask });
  const detail = useQuery({ queryKey: ['flyer-inbox', userId, 'date', dateId], queryFn: () => fetchDateDetailBatched(dateId as string), enabled: !!dateId, ...ask, staleTime: 0 });
  const venues = useQuery({ queryKey: venueOptionsQueryKey, queryFn: () => loadVenueOptions(), enabled: !!from || (!!seriesId && !job && !off), ...ask, refetchOnMount: true, staleTime: 10 * 60_000 });
  // For the date on screen only: another event or date is counted afresh.
  const sold = useQuery({ queryKey: ['flyer-inbox', userId, 'sold', dateId], queryFn: () => fetchDatePeople(dateId as string), enabled: !!job && !!dateId, ...ask, staleTime: 0 });
  const ownDates = about?.dates.filter((x) => x.own_cover_url).slice(0, 90) ?? [];
  const ownIds = ownDates.map((x) => x.occurrence_id);
  const own = useQuery({ queryKey: ['flyer-inbox', userId, 'own', ownIds], queryFn: () => fetchDates(ownIds), enabled: ownIds.length > 0 && kept.scope === 'every', ...ask });

  // The days this card can give a guest to, and who is named for each.
  const guestDays = !about ? [] : many ? about.nights.map((x) => ({ key: x.id ?? x.date, ...x }))
    : about.date && namesOn(about).length ? [{ key: 'guest', id: about.date.occurrence_id as string | null, date: about.date.date, gone: null, names: namesOn(about) }] : [];
  const nightIds = guestDays.flatMap((x) => (x.id && !x.gone ? [x.id] : []));
  const nights = useQuery({ queryKey: ['flyer-inbox', userId, 'nights', nightIds], queryFn: () => fetchNights(nightIds), enabled: nightIds.length > 0, ...ask });
  const asked = from?.names ?? mergeNames(guestDays.filter((x) => !x.gone).flatMap((x) => x.names));
  const lookup = useQuery({ queryKey: ['flyer-inbox', userId, 'who', asked.map((x) => `${x.role ?? ''}|${nameKey(x.name)}`)], queryFn: () => findPeople(asked), enabled: asked.length > 0, ...ask });

  // Only a live page can be picked, so the admin's own pages do not matter here.
  const organisers = useQuery({ queryKey: adminPickerKey, queryFn: fetchPickerRows, enabled: !!from, ...ask, refetchOnMount: true, staleTime: 5 * 60_000 });
  const pages = useMemo(() => (organisers.data ? whoPages(organisers.data, []) : undefined), [organisers.data]);

  const canEvery = !many && !!ws.data && canEveryWeek(ws.data);
  // A flyer with its own printed date is about that date; one that says "every Friday" could mean either.
  const scope: Scope | null = !canEvery ? 'one' : kept.scope ?? (about && !about.pickDate && !about.recurring ? 'one' : null);
  // Ticks belong to the event and date they were made for. When either changes underneath, none are left on.
  const sheet = `${card ? eventIndex(card, kept) : ''}|${seriesId ?? ''}|${many ? 'dates' : scope === 'every' ? 'every' : dateId ?? ''}`;
  const d: Draft = kept.for && kept.for !== sheet ? { ...kept, k: {} } : kept;
  const set = (next: Draft) => {
    const draft = { ...next, for: sheet };
    setD(draft);
    keepDraft(userId, cardId, draft);
    setProblem('');
  };
  const ready = !!about && !!ws.data && !!venues.data && (!dateId || !!detail.data) && (scope !== 'every' || !ownIds.length || !!own.data) && (!nightIds.length || !!nights.data);
  const input = ready && about && ws.data && venues.data
    ? { scope: scope ?? 'one', facts: about.facts, words: about.words, ws: ws.data, detail: detail.data ?? null, series: about.series, venues: venues.data } satisfies PlanInput
    : null;
  const plan = input && planChanges(input);
  const guests = guestDays.length && ready
    ? guestView(guestDays.map((x) => ({ ...x, night: nights.data?.find((night) => night.programme.occurrenceId === x.id) ?? null })), asked.length ? lookup.data ?? null : {}, lookup.isError && !lookup.isFetching, d.people ?? {}, d.k)
    : null;
  // Names were compared only with one date, and only when that is the day they are printed for.
  const namesCompared = !!guests && scope !== 'every' && !!about?.nights.every((x) => x.date === about.date?.date);
  const cancel: CancelView | null = job && ws.data && seriesId && (!dateId || detail.data)
    ? {
      publicHref: publicEventPath(ws.data.series), editorHref: P3_PATHS.event(seriesId), today: londonTodayKey(now), stop: festivalStop(job, ws.data.series) ?? oneOffStop(job, ws.data, londonTodayKey(now), now),
      people: sold.isFetching || detail.isFetching ? { state: 'asking' }
        : detail.data && !stillThere(job, detail.data) ? { state: 'changed' }
        : sold.isError || detail.isError ? { state: 'failed' }
        : sold.data ? { state: 'known', ...sold.data } : { state: 'asking' },
    }
    : null;
  const offView: OffView | null = off && ws.data && seriesId ? { stop: pauseStop(ws.data, londonTodayKey(now)), editorHref: P3_PATHS.event(seriesId) } : null;
  const added = !!about?.missing && !!d.adding?.added && d.adding.series === seriesId && d.adding.date === about.missing;
  const add: AddView | null = about?.missing && card && all && ws.data && seriesId && (added || canTakeDate(ws.data.series))
    ? { date: about.missing, added, asked: about.series.dates.some((x) => x.date === about.missing), newer: newerFor(seriesId, card, list.data?.cards ?? [], all, now), editorHref: P3_PATHS.event(seriesId) }
    : null;
  const event: EventView | null = !job && !off && plan && ws.data && seriesId
    ? { guests, notCompared: !!about && (about.restNotCompared || (about.notCompared && !namesCompared)), plan, scope, canEvery, ownPictures: ownDates.map((x) => ({ id: x.occurrence_id, date: x.date })), publicHref: publicEventPath(ws.data.series), editorHref: P3_PATHS.event(seriesId) }
    : null;

  const freshKey = String(card ? eventIndex(card, kept) : -1);
  const typed: Fresh = d.fresh?.[freshKey] ?? {};
  const madeView = from && newView({
    fresh: typed, from, venues: venues.data, pages, found: asked.length ? lookup.data ?? null : {}, lookupFailed: lookup.isError && !lookup.isFetching,
    people: d.people ?? {}, hasPicture: paths.length > 0, today: londonTodayKey(now),
  });

  const venueId = plan?.venueId ?? null;
  const asksPeople = !!input && !!scope && !!d.k.venue && !!venueId && !!plan?.rows.some((r) => r.id === 'venue' && !r.why);
  const target = input && targetOf(input);
  const peopleKey = ['flyer-inbox', userId, 'people', target, venueId];
  const people = useQuery({ queryKey: peopleKey, queryFn: () => checkVenuePeople(target as NonNullable<typeof target>, venueId), enabled: asksPeople, ...ask });

  const reads = off ? [ws] : job ? [ws, detail] : [ws, detail, venues, nights, ...(d.scope === 'every' ? [own] : [])];
  const eventError = reads.some((q) => q.isError && !q.data);
  const refreshEvent = () => Promise.all([
    qc.invalidateQueries({ queryKey: ['flyer-inbox', userId, 'calendar'] }),
    qc.invalidateQueries({ queryKey: ['flyer-inbox', userId, 'date'] }),
    qc.invalidateQueries({ queryKey: ['flyer-inbox', userId, 'own'] }),
    qc.invalidateQueries({ queryKey: ['flyer-inbox', userId, 'nights'] }),
    qc.invalidateQueries({ queryKey: ['flyer-inbox', userId, 'people'] }),
    qc.invalidateQueries({ queryKey: ['flyer-inbox', userId, 'sold'] }),
    seriesId ? qc.invalidateQueries({ queryKey: eventWorkspaceQueryKey(seriesId) }) : null,
  ]);
  /** Only a newer card replaces the one here: a late reply never puts an old one back. */
  const adopt = (fresh: InboxCard | null | undefined) => {
    if (fresh) qc.setQueryData<InboxCard | null>(cardKey, (old) => (old && old.version > fresh.version ? old : fresh));
  };

  const once = async (kind: 'save' | 'other', job: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(kind);
    setToast('');
    setProblem('');
    try {
      // A read of the card that is still on its way must not undo what this does.
      await qc.cancelQueries({ queryKey: cardKey });
      await job();
    } finally {
      lock.current = false;
      if (alive.current) setBusy('');
    }
  };

  const toList = () => (state?.fromList ? navigate(-1) : navigate('?', { replace: true }));
  const nextCard = list.data?.cards.find((c) => c.id !== cardId && canOpen(c, all ?? null, now));
  const offList = () => {
    qc.setQueriesData<InboxList>({ queryKey: ['flyer-inbox', userId, 'list'] }, (old) =>
      old && (old.cards.some((c) => c.id === cardId) ? { toCheck: Math.max(0, old.toCheck - 1), cards: old.cards.filter((c) => c.id !== cardId) } : old));
    void qc.invalidateQueries({ queryKey: ['flyer-inbox', userId, 'list'] });
  };
  const toNext = (said?: string) => navigate(nextCard ? `?card=${encodeURIComponent(nextCard.id)}` : '?', { replace: true, state: { said, fromList: nextCard ? state?.fromList : undefined } });
  /** Saved or binned: on to the next card, or back to the list when none is left. */
  const finish = (said: string) => {
    keepDraft(userId, cardId, null);
    offList();
    if (alive.current) toNext(said); // else they left while it was saving: stay where they are
  };

  const choose = (series: MatchSeries) => {
    if (!card || lock.current) return;
    const ev = eventIndex(card, kept);
    // Kept on this phone first, so no signal or a reload never loses it.
    set({ ev: d.ev, search: d.search, people: d.people, fresh: d.fresh, series: series.series_id, k: {} });
    setPicking(false);
    window.scrollTo(0, 0);
    // The one call that keeps a pick also marks the card as read, and then it could never be read again: the pick stays on this phone.
    if (isUnread(card)) { setToast(`Checked again against ${series.name}. Your pick is kept on this phone.`); return; }
    void once('other', async () => {
      try {
        const out = await saveStatus({ ...card, picked: { ...card.picked, series_id: series.series_id, ...(ev >= 0 ? { ev } : null) } }, 'ready');
        adopt(out.card);
        if (out.ok) setToast(`Checked again against ${series.name}.`);
        else setProblem('This flyer changed on another phone. Here is the latest.');
        void qc.invalidateQueries({ queryKey: ['flyer-inbox', userId, 'list'] });
      } catch {
        setToast(`Checked again against ${series.name}. ${offline() ? 'No signal: your pick is kept on this phone.' : 'Your pick is kept on this phone.'}`);
        void cardQ.refetch();
      }
    });
  };

  const chooseNew = () => {
    if (!card || lock.current) return;
    set({ ev: d.ev, search: d.search, people: d.people, fresh: d.fresh, series: NEW, k: {} });
    setPicking(false);
    setToast('');
    window.scrollTo(0, 0);
  };

  /** Nothing was saved: read again what is out of date, then say why. */
  const refused = async (out: Extract<Applied, { ok: false }>) => {
    adopt(out.card);
    if (out.reload === 'card' && !out.card) await cardQ.refetch();
    if (out.reload === 'event') { setNow(new Date()); await refreshEvent(); if (job || off || add) await cardQ.refetch(); }
    if (out.reload === 'people') await (job ? sold : people).refetch();
    if (alive.current) setProblem(out.say);
  };

  const save = (chosen: Scope, onlyPicture: boolean) => void once('save', async () => {
    if (!card || !input || !plan || !about) return;
    const usePicture = paths.length > 0 && (onlyPicture || !!d.k.pic);
    const rows = new Set(onlyPicture ? [] : plan.rows.filter((r) => !r.why && d.k[r.id]).map((r) => r.id));
    const guestRows = onlyPicture || chosen === 'every' ? [] : (guests?.rows ?? []).filter((r) => r.on);
    let mine: Draft = { ...d, for: sheet };
    const keepMine = (more: Partial<Draft>) => { mine = { ...mine, ...more }; keepDraft(userId, cardId, mine); if (alive.current) setD(mine); };
    const uploaded = d.cover?.series === about.series.series_id ? d.cover.url : null;
    const out = await saveCard({
      card, input: { ...input, scope: chosen }, plan, rows,
      picture: usePicture ? { path: paths[0], uploaded } : null,
      ownPictures: chosen === 'every' && usePicture ? (own.data ?? []).filter((x) => d.k[x.occurrenceId]).map((x) => ({ id: x.occurrenceId, version: x.version })) : [],
      people: people.data ?? null,
      // Kept, so saving again after a failure does not upload it twice.
      onUploaded: (url) => keepMine({ cover: { series: about.series.series_id, url } }),
      guests: guestRows, who: d.people ?? {}, onPeople: (next) => keepMine({ people: next }),
    });
    if (out.ok === true) {
      adopt(out.card);
      void refreshEvent();
      for (const r of guestRows) if (r.night) void qc.invalidateQueries({ queryKey: occurrenceProgrammeQueryKey(r.night.programme.occurrenceId) });
      if (guestRows.length) for (const key of ['organiser-people-picker', 'organiser-people-browse']) void qc.invalidateQueries({ queryKey: [key] });
      invalidatePublicEventCaches(qc);
      const n = rows.size + (usePicture ? 1 : 0) + (many ? 0 : guestRows.length);
      const where = chosen === 'every' ? (everyWord(about, plan.monthly) === 'date' ? 'every date' : 'every week') : `${about.date ? shortLabel(about.date.date) : 'one date'} only`;
      finish(out.replay ? 'This flyer was already saved, so nothing was written again.'
        : many ? `Saved: guest on ${guestRows.length} ${guestRows.length === 1 ? 'date' : 'dates'} of ${about.series.name}.`
        : onlyPicture ? `Saved: new picture on ${about.series.name}, ${where}.`
        : `Saved: ${n} ${n === 1 ? 'change' : 'changes'} on ${about.series.name}, ${where}.${people.data?.holders && rows.has('venue') ? ' People with a place get an email.' : ''}`);
      return;
    }
    await refused(out);
  });

  const cancelDate = () => void once('save', async () => {
    if (!card || !job?.date || !about || !ws.data || !detail.data || cancel?.people.state !== 'known') return;
    const { state: _state, ...shown } = cancel.people;
    const out = await saveCancel({ card, job, series: ws.data.series, detail: detail.data, shown });
    if (out.ok === false) { await refused(out); return; }
    adopt(out.card);
    void refreshEvent();
    invalidatePublicEventCaches(qc);
    const day = dayWord(job.date.date, today), n = emailsFor(job, shown);
    finish(out.replay ? 'This flyer was already saved, so nothing was written again.'
      : `${job.moved && job.to ? `Moved: ${about.series.name} from ${day} to ${dayWord(job.to, today)}.` : `Cancelled: ${about.series.name}, ${day}.`} ${n ? `${n} ${n === 1 ? 'person' : 'people'} emailed.` : 'Nobody emailed.'}`);
  });

  const pause = () => void once('save', async () => {
    if (!card || !off || !about || !ws.data || !offView || offView.stop) return;
    const out = await savePause({ card, off, series: ws.data.series });
    if (out.ok === false) { await refused(out); return; }
    adopt(out.card);
    void refreshEvent();
    invalidatePublicEventCaches(qc);
    finish(out.replay ? 'This flyer was already saved, so nothing was written again.' : `Paused: ${about.series.name}, back on ${dayWord(off.backOn, today)}.`);
  });

  const addDate = () => void once('save', async () => {
    if (!card || !add || !about || !ws.data) return;
    let mine: Draft = { ...d, for: sheet };
    const keepMine = (more: Partial<Draft>) => { mine = { ...mine, ...more }; keepDraft(userId, cardId, mine); if (alive.current) setD(mine); };
    const out = await saveAddDate({
      card, series: ws.data.series, date: add.date, adding: d.adding,
      picture: { path: paths[0], uploaded: d.cover?.series === about.series.series_id ? d.cover.url : null },
      onUploaded: (url) => keepMine({ cover: { series: about.series.series_id, url } }),
      onAdding: (adding) => keepMine({ adding }),
    });
    // The date is on the site from here, closed flyer or not.
    if (out.ok === true || mine.adding?.added) { void refreshEvent(); invalidatePublicEventCaches(qc); }
    if (out.ok === false) { await refused(out); return; }
    adopt(out.card);
    finish(out.replay ? 'This flyer was already saved, so nothing was written again.' : `Added: ${about.series.name}, ${dayWord(add.date, today)}, with this picture.`);
  });

  const goLive = () => void once('save', async () => {
    if (!card || !from || !madeView || madeView.why || !madeView.organiser || !typed.freq) return;
    const id = newSeriesIdFor(cardId), every = typed.freq === 'every', name = madeView.name.trim();
    let mine: Draft = { ...d, for: sheet };
    const keepMine = (more: Partial<Draft>) => { mine = { ...mine, ...more }; keepDraft(userId, cardId, mine); if (alive.current) setD(mine); };
    const out = await saveNew({
      card, view: madeView, freq: typed.freq, sessions: from.sessions, who: d.people ?? {}, onPeople: (next) => keepMine({ people: next }),
      picture: { path: paths[0], uploaded: d.cover?.series === id ? d.cover.url : null }, onUploaded: (url) => keepMine({ cover: { series: id, url } }),
    });
    if (out.ok === false) { await refused(out); return; }
    void refreshEvent();
    if (madeView.who.length) for (const key of ['organiser-people-picker', 'organiser-people-browse']) void qc.invalidateQueries({ queryKey: [key] });
    invalidatePublicEventCaches(qc);
    if (out.replay) { adopt(out.card); finish('This flyer was already saved, so nothing was written again.'); return; }
    // The card stays, done, with a link to the event.
    const done: Draft = { k: {}, live: { id, name, every } };
    keepDraft(userId, cardId, done);
    if (alive.current) setD(done);
    adopt(out.card ?? { ...card, status: 'done', version: card.version + 1 });
    offList();
    window.scrollTo(0, 0);
  });

  const openCreate = () => void once('other', async () => {
    let file: File | null = null;
    if (paths.length) {
      try { file = flyerFileOf(await pictureOf(paths[0])); } catch { /* said below */ }
      if (!file) { setProblem(offline() ? failed('the picture could not be opened') : 'The flyer picture could not be opened. Try again.'); return; }
    }
    if (!alive.current) return;
    holdPasted(file);
    navigate(P3_PATHS.create);
  });

  const today = londonTodayKey(now);
  const shownRow = card ? toRow(card, all ?? null, now) : null;
  const bin = (said = BINNED) => void once('other', async () => {
    if (!card || !shownRow) return;
    try {
      const out = await saveStatus(card, 'binned');
      if (!out.ok) { adopt(out.card); setProblem('This flyer changed on another phone, so it was not binned. Here is the latest.'); return; }
      adopt(out.card);
      const key = listStore(userId);
      const kept = load(key);
      keep(key, { ...kept, binned: [{ id: cardId, version: out.card.version, picked: out.card.picked, day: today, name: about?.series.name ?? shownRow.name, title: shownRow.title, picture: shownRow.picture }, ...kept.binned.filter((b) => b.id !== cardId)] });
      finish(said);
    } catch { setProblem(failed('it was not binned')); }
  });
  const again = () => void once('other', async () => {
    try {
      await readAgain(cardId, today);
      setToast('Reading it again.');
      await cardQ.refetch();
    } catch { setProblem(failed('it could not be read')); }
  });

  const back = <button type="button" className="p3-btn p3-btn-line" onClick={toList}>Back to the inbox</button>;
  const say = (title: string, words: string, testId: string, retry?: () => void) => (
    <div className="p3-stack"><StateCard title={title} testId={testId}><p>{words}</p>{retry && <RetryButton onClick={retry} />}</StateCard>{back}</div>
  );
  if (isNoAccess(cardQ.error) || isNoAccess(calendar.error)) return <NoAccess />;
  if (card === null) return say('This flyer is not here', 'It may have been deleted, or it belongs to someone else.', 'card-gone');
  if (card?.status === 'done' && kept.live) {
    const { id, name, every } = kept.live;
    return (
      <div className="p3-stack">
        <StateCard title={`Live: ${name}`} testId="card-live"><p>It is on the calendar{every ? ', every week' : ''}. This flyer is saved.</p></StateCard>
        <Link className="p3-btn" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 50 }} to={publicEventPath({ slug: null, id })}>See the event</Link>
        {nextCard && <button type="button" className="p3-btn p3-btn-line" onClick={() => toNext()}>Next flyer</button>}
        {back}
      </div>
    );
  }
  if (card?.status === 'done') return say('This flyer is saved', 'It is done. Nothing more is written from it.', 'card-done');
  if (card?.status === 'binned') return say('This flyer is in the bin', 'Nothing on the calendar changed. You can put it back from the inbox on the day you binned it.', 'card-binned');
  if ((!card && cardQ.isError) || (!all && calendar.isError)) {
    return say(offline() ? 'You are offline' : 'Could not load this flyer', offline() ? 'Your ticks are kept. Try again when you have signal.' : 'Check your connection, then try again.', 'card-error',
      () => { void cardQ.refetch(); void calendar.refetch(); });
  }
  if (!card || !all || !stage || !shownRow) return say('Loading this flyer', 'One moment.', 'card-loading');
  if (stage.s === 'reading') return say('Reading this flyer', 'It takes about a minute. This page looks again by itself.', 'card-reading');

  const todo = list.data?.cards.filter((c) => c.status !== 'reading') ?? [];
  const at = todo.findIndex((c) => c.id === cardId);
  const links = paths.map((p) => pictures.data?.[p]).filter((x): x is string => !!x);
  const shared = londonDateKey(new Date(card.created_at));
  const several = (parseRead(card.read)?.events.length ?? 0) > 1;
  const fresh: NewEvent | null = from && madeView && {
    from, view: madeView, fresh: typed, pages: pages ?? (organisers.isError && !organisers.isFetching ? 'failed' : 'loading'),
    set: (more) => set({ ...d, fresh: { ...d.fresh, [freshKey]: { ...typed, ...more } } }), onLive: goLive, onRetryPages: () => void organisers.refetch(),
  };
  const props: CardProps = {
    fresh, onNew: canBeNew(card, kept) ? chooseNew : undefined, onCreate: openCreate,
    stage, d, set, all, event, picking, toast, problem, cancel, off: offView, add, today,
    title: shownRow.title, name: shownRow.name, shared: madeView?.date ? shortLabel(madeView.date) : `Shared ${shortLabel(shared)}`,
    sentWords: card.words?.trim() || null, pictures: links, hasPicture: paths.length > 0,
    people: !asksPeople ? { state: 'none' } : people.isError ? { state: 'failed' } : people.data && !people.isFetching ? { state: 'known', ...people.data } : { state: 'asking' },
    busy: !!busy, saving: busy === 'save', position: at < 0 ? '' : `${at + 1} of ${todo.length}`,
    onBack: toList, onBin: () => bin(), onLeave: () => bin(`Left as it is. The ${paths.length ? 'flyer' : 'message'} is binned.`), onCancel: cancelDate, onPause: pause, onAdd: addDate, onRecount: () => { void refreshEvent(); void cardQ.refetch(); }, onPicking: (on) => { setPicking(on); setToast(''); window.scrollTo(0, 0); },
    onOther: several && stage.s !== 'several' ? () => set({ ev: -1, people: d.people, fresh: d.fresh, k: {} }) : undefined, onLookAgain: () => void lookup.refetch(), onChoose: choose, onSave: save, onReadAgain: again, onRetryPeople: () => void people.refetch(),
  };
  return (
    <>
      <Card {...props} />
      {about && !(job ? cancel : off ? offView : add ?? event) && !picking && (eventError
        ? <StateCard title={offline() ? 'You are offline' : 'Could not load the event'} testId="card-event-error"><p>{offline() ? 'Your pick and ticks are kept. Try again when you have signal.' : 'Check your connection, then try again.'}</p><RetryButton onClick={() => { for (const q of reads) if (q.isError) void q.refetch(); }} /></StateCard>
        : <StateCard title="Loading the event" testId="card-event-loading"><p>One moment.</p></StateCard>)}
    </>
  );
}

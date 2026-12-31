// The list of waiting flyers, urgent first. Opening a card, saving one and adding a flyer come with later screens.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigationType } from 'react-router-dom';
import { londonTodayKey } from '@/lib/londonDate';
import { RetryButton, StateCard } from '../p3/screens/parts';
import {
  PAGE, fetchInbox, fetchMatchData, fetchPictures, isNoAccess, readAgain, saveStatus, toRow,
  type InboxCard, type InboxList, type InboxRow,
} from './inboxApi';
import { Problem, TextLink, Thumb, Toast, TONE } from './parts';

export const NoAccess = () => (
  <StateCard title="No access" testId="inbox-no-access"><p>Only admins can open the flyer inbox.</p></StateCard>
);

function Row({ row, src, busy, problem, onBin, onAgain }: { row: InboxRow; src?: string; busy: boolean; problem?: string; onBin: () => void; onAgain: () => void }) {
  const reading = row.kind === 'reading';
  return (
    <li className="p3-row p3-row-col" data-testid="inbox-row" data-kind={row.kind}>
      <div style={{ display: 'flex', flexWrap: 'nowrap', alignItems: 'flex-start', gap: 12, width: '100%', textAlign: 'left', opacity: reading ? 0.6 : 1 }}>
        <Thumb src={src} title={row.title} />
        <span className="p3-grow" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
          <span className="p3-row-t" style={{ display: 'block' }}>{row.name}</span>
          <span className="p3-row-s" style={{ display: 'block' }}>{row.date}</span>
          <span style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
            {row.what && <span className={`p3-tag ${TONE[row.tone]}`} style={{ whiteSpace: 'normal', height: 'auto', minHeight: 24, padding: '2px 10px' }}>{row.what}</span>}
            {row.passed && <span className="p3-tag p3-tag-finished">Date passed</span>}
            {row.cancelled && <span className="p3-tag p3-tag-cancel">Cancelled</span>}
          </span>
        </span>
      </div>
      {!reading && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginLeft: 60 }}>
          {row.kind === 'stuck' && <button type="button" className="p3-btn p3-btn-line p3-btn-sm" style={{ minHeight: 44 }} disabled={busy} onClick={onAgain}>Try again</button>}
          <TextLink danger disabled={busy} label={`Bin ${row.name}, ${row.date}`} onClick={onBin}>Bin</TextLink>
        </div>
      )}
      {problem && <Problem msg={problem} />}
    </li>
  );
}

/** Binned in this tab: enough to show the line and to put the card back. */
interface Binned { id: string; version: number; picked: Record<string, unknown>; day: string; name: string; title: string; picture: string | null }
interface Kept { pages: number; y: number; binned: Binned[] }

const BINNED = 'Binned. Nothing on the calendar changed.';
const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false;
const failed = (what: string) => (offline() ? `You are offline, so ${what}. Try again when you have signal.` : `Something went wrong, so ${what}. Try again.`);

function load(key: string): Kept {
  try {
    const kept = JSON.parse(sessionStorage.getItem(key) ?? 'null') as Kept | null;
    if (kept && Array.isArray(kept.binned)) return { pages: kept.pages || 1, y: kept.y || 0, binned: kept.binned };
  } catch { /* storage is off: start fresh */ }
  return { pages: 1, y: 0, binned: [] };
}
const keep = (key: string, kept: Kept) => {
  try { sessionStorage.setItem(key, JSON.stringify(kept)); } catch { /* storage is off */ }
};

export default function Inbox({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 20_000);
    return () => clearInterval(t);
  }, []);
  const today = londonTodayKey(now);

  const store = `flyer-inbox:${userId}`;
  const [first] = useState(() => load(store));
  const [pages, setPages] = useState(first.pages);
  const [allBinned, setBinned] = useState(first.binned);
  const binned = useMemo(() => allBinned.filter((b) => b.day === today), [allBinned, today]);
  const y = useRef(first.y);
  const [toast, setToast] = useState('');
  const [topProblem, setTopProblem] = useState('');
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  /** Cards sent to be read again, and when. */
  const [again, setAgain] = useState<Record<string, string>>({});

  const listKey = ['flyer-inbox', userId, 'list'];
  const retry = (n: number, e: unknown) => !isNoAccess(e) && n < 1;
  // networkMode always: with no signal the call fails and says so, instead of waiting without a word.
  const inbox = useQuery({
    queryKey: [...listKey, pages], queryFn: () => fetchInbox(pages), networkMode: 'always', retry, placeholderData: keepPreviousData,
    refetchInterval: (q) => (q.state.data?.cards.some((c) => c.status === 'reading') ? 15_000 : false),
  });
  const calendar = useQuery({ queryKey: ['flyer-inbox', userId, 'calendar'], queryFn: fetchMatchData, networkMode: 'always', retry });

  // More pages that did not load must not take away the ones that did.
  const data = inbox.data ?? qc.getQueriesData<InboxList>({ queryKey: listKey }).find(([, d]) => d)?.[1];
  const cards = data?.cards;
  const rows = (cards ?? []).map((c) => toRow(again[c.id] && again[c.id] > c.updated_at ? { ...c, updated_at: again[c.id] } : c, calendar.data ?? null, now));
  const paths = [...new Set([...rows, ...binned].map((r) => r.picture).filter((p): p is string => !!p))].sort();
  const pictures = useQuery({
    queryKey: ['flyer-inbox', userId, 'pictures', paths], queryFn: () => fetchPictures(paths), enabled: paths.length > 0,
    networkMode: 'always', staleTime: 50 * 60_000, refetchInterval: 50 * 60_000, placeholderData: keepPreviousData,
  });
  const srcOf = (path: string | null) => (path ? pictures.data?.[path] : undefined);

  // Reload or Back: the same pages, the same place.
  const shown = !!cards && !calendar.isPending;
  const cameBack = useNavigationType() === 'POP';
  const placed = useRef(false);
  useEffect(() => keep(store, { pages, y: y.current, binned }), [store, pages, binned]);
  useLayoutEffect(() => {
    if (!shown || placed.current) return;
    placed.current = true;
    if (cameBack && y.current) window.scrollTo(0, y.current);
  }, [shown, cameBack]);
  // Layout effect: the listener is gone before the next page scrolls itself to the top.
  useLayoutEffect(() => {
    const on = () => {
      if (!placed.current) return;
      y.current = window.scrollY;
      keep(store, { pages, y: y.current, binned });
    };
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [store, pages, binned]);

  const change = (fn: (old: InboxList) => InboxList) => qc.setQueriesData<InboxList>({ queryKey: listKey }, (old) => old && fn(old));
  const refresh = () => qc.invalidateQueries({ queryKey: listKey });
  const takeOff = (id: string) => change((old) => (old.cards.some((c) => c.id === id) ? { toCheck: Math.max(0, old.toCheck - 1), cards: old.cards.filter((c) => c.id !== id) } : old));
  const problem = (id: string, msg: string) => setProblems((p) => ({ ...p, [id]: msg }));
  /** One call at a time for a card: a second tap does nothing. */
  const once = async (id: string, job: () => Promise<void>) => {
    if (busy.has(id)) return;
    setBusy((b) => new Set(b).add(id));
    setToast('');
    setTopProblem('');
    problem(id, '');
    try { await job(); } finally {
      setBusy((b) => { const next = new Set(b); next.delete(id); return next; });
    }
  };

  const bin = (card: InboxCard, row: InboxRow) => once(card.id, async () => {
    try {
      // A list that was still loading must not bring the card back.
      await qc.cancelQueries({ queryKey: listKey });
      const out = await saveStatus(card, 'binned');
      if (out.ok) {
        takeOff(card.id);
        setBinned((b) => [{ id: card.id, version: out.card.version, picked: out.card.picked, day: today, name: row.name, title: row.title, picture: row.picture }, ...b.filter((x) => x.id !== card.id)]);
        setToast(BINNED);
      } else if (out.card && out.card.status !== 'done' && out.card.status !== 'binned') {
        const fresh = out.card;
        change((old) => ({ ...old, cards: old.cards.map((c) => (c.id === card.id ? fresh : c)) }));
        problem(card.id, 'This flyer changed since you opened the list, so it was not binned. Here is the latest.');
      } else {
        takeOff(card.id);
        setTopProblem('That flyer is no longer waiting. The list is up to date now.');
      }
      void refresh();
    } catch {
      problem(card.id, failed('it was not binned'));
      void refresh(); // the load that was stopped above
    }
  });

  const putBack = (b: Binned) => once(b.id, async () => {
    try {
      const out = await saveStatus(b, 'ready');
      setBinned((all) => all.filter((x) => x.id !== b.id));
      if (out.ok) setToast(`Back in the inbox: ${b.name}.`);
      else setTopProblem('That flyer changed somewhere else, so it was not put back. The list is up to date now.');
      await refresh();
    } catch {
      setTopProblem(failed('it was not put back'));
    }
  });

  const tryAgain = (card: InboxCard) => once(card.id, async () => {
    setAgain((a) => ({ ...a, [card.id]: new Date().toISOString() }));
    try {
      await readAgain(card.id, today);
      await refresh();
    } catch {
      setAgain(({ [card.id]: _gone, ...rest }) => rest);
      problem(card.id, failed('it could not be read'));
    }
  });

  const heading = <h1 className="p3-name">Flyer inbox</h1>;
  if (isNoAccess(inbox.error) || isNoAccess(calendar.error)) return <NoAccess />;
  if (!cards && inbox.isError) {
    return (
      <div className="p3-stack">
        {heading}
        <StateCard title={offline() ? 'You are offline' : 'Could not load your flyers'} testId="inbox-error">
          <p>{offline() ? 'Try again when you have signal.' : 'Check your connection, then try again.'}</p>
          <RetryButton onClick={() => void inbox.refetch()} />
        </StateCard>
      </div>
    );
  }
  if (!shown) return <div className="p3-stack">{heading}<StateCard title="Loading your flyers" testId="inbox-loading"><p>One moment.</p></StateCard></div>;

  const left = Math.max(0, (data?.toCheck ?? 0) - rows.filter((r) => r.kind === 'reading').length);
  return (
    <div className="p3-stack">
      {heading}
      <Toast msg={toast} />
      <Problem msg={topProblem} />
      {(inbox.isError || calendar.isError) && (
        <StateCard title={offline() ? 'You are offline' : 'Could not refresh'} testId="inbox-refresh-error">
          <p>{calendar.data ? 'This is the last list that loaded.' : 'The calendar did not load, so the flyers are not matched to events yet.'}</p>
          <RetryButton onClick={() => { void inbox.refetch(); void calendar.refetch(); }} />
        </StateCard>
      )}
      {!rows.length ? (
        <StateCard title="All checked" testId="inbox-empty"><p>Nothing to do now. New flyers show up here.</p></StateCard>
      ) : (
        <>
          <p style={{ margin: 0 }}><b>{left} to check.</b> <span className="p3-mut">Urgent ones first.</span></p>
          <ul className="p3-card p3-list">
            {rows.map((r, i) => (
              <Row key={r.id} row={r} src={srcOf(r.picture)} busy={busy.has(r.id)} problem={problems[r.id]} onBin={() => void bin(cards[i], r)} onAgain={() => void tryAgain(cards[i])} />
            ))}
          </ul>
          {(data?.toCheck ?? 0) > rows.length && rows.length >= PAGE && (
            <button type="button" className="p3-btn p3-btn-line" disabled={inbox.isFetching} onClick={() => (inbox.isError ? void inbox.refetch() : setPages(pages + 1))}>{inbox.isFetching ? 'Loading' : 'Show more'}</button>
          )}
        </>
      )}
      {binned.length > 0 && (
        <>
          <h2 className="p3-h2">Done today</h2>
          <ul className="p3-card p3-list">
            {binned.map((b) => (
              <li key={b.id} className="p3-row" data-testid="inbox-binned">
                <Thumb src={srcOf(b.picture)} title={b.title} />
                <span className="p3-grow" style={{ fontSize: 14, minWidth: 0, overflowWrap: 'anywhere' }}><b>{b.name}</b><br />{BINNED}</span>
                <TextLink disabled={busy.has(b.id)} label={`Undo: put ${b.name} in the inbox again`} onClick={() => void putBack(b)}>Undo</TextLink>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { QueryClientContext } from '@tanstack/react-query';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ORGANISER_HOME_KEY, type OrganiserHome } from '../../shared/selfServeApi';
import { flags } from '@/lib/featureFlags';
import { L } from '../model';
import type { P3Row } from '../data/home';
import { useP3Home } from '../data/useP3Data';
import { organiserOfSeries } from '../tickets/data';
import { P3_PATHS } from '../shell/paths';
import { captionOf, nightLinkOf, shareText } from '../dash/shareLinks';
import { useP3RefLink } from '../data/useP3RefLink';
import { HomeNotices, RemovedToast } from './r4Notices';
import { FinishedBlock, LastNightNote, LiveAgainLine, PausedBlock, RemovedBlock, useCarriedWords, useEndingSeries, useRestartStore } from './MatchStates';
import type { EventChoice } from './EventChoice';
import { r4EventsOf, shortDay, type R4EventRow } from './r4EventsModel';
import { DeleteDraftSheet } from './DeleteDraftSheet';
import { KitLoading, KitScreen, StateBlock } from '../../ui/StateKit';
import { PastDateSheet, PastEventsSheet, type PastDate } from './PastSheets';
import './r4EventsMatch.css';

const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((m) => m.slice(0, 3));
const parts = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  const dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return { dow: DOW[dt.getUTCDay()], day: String(+m[3]), mon: MON[+m[2] - 1] };
};

interface Night { date: string; occ: string | null; old: boolean; changed?: boolean; cancelled?: boolean }
interface Group { row: P3Row; r: R4EventRow; nights: Night[] }

function Tile({ n, seriesId, name, onPast }: { n: Night; seriesId: string; name?: string; onPast?: (d: PastDate) => void }) {
  const p = parts(n.date);
  if (!p) return null;
  if (onPast && n.old) {
    return (
      <button type="button" onClick={() => onPast({ seriesId, date: n.date, occ: n.occ })} className="r4me-tile r4me-tile-old" data-testid="r4me-tile" data-date={n.date}>
        {p.dow.slice(0, 3)}<b>{p.day}</b>{p.mon}
        {name && <span className="r4me-tile-name">{name}</span>}
      </button>
    );
  }
  return (
    <Link to={n.occ ? P3_PATHS.eventNight(seriesId, n.occ) : P3_PATHS.event(seriesId)} className={n.old ? 'r4me-tile r4me-tile-old' : 'r4me-tile'} data-testid="r4me-tile" data-date={n.date}>
      {p.dow.slice(0, 3)}<b>{p.day}</b>{n.cancelled && !n.old ? <span className="r4me-tile-cancelled" data-testid="r4me-tile-cancelled">Cancelled</span> : n.changed && !n.old ? <span className="r4me-tile-changed" data-testid="r4me-tile-changed">Changed</span> : p.mon}
      {name && <span className="r4me-tile-name">{name}</span>}
    </Link>
  );
}

/** endedSeriesSource (only the Finished pop-up background passes it): the series the event page loaded, shown as the selected chip, name + pill only. Used when Home does not list it (an archived series). */
export interface EndedSeriesSource { id: string; name: string; lastDate: string | null }
/** Organiser My events, flag organiserMatchMyEvents (needs organiserLookEvents): the frozen mockup's chips, date tiles and party rows. Same rows and handlers as R4EventsV2. */
export function R4EventsMatch({ c, redirect, confirmation, endedSeriesSource }: { c: EventChoice; redirect: { loading: boolean; to: string | null }; confirmation: string | null; endedSeriesSource?: EndedSeriesSource }) {
  const navigate = useNavigate();
  const home = useP3Home();
  const refLink = useP3RefLink(c.page?.id ?? null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [showPast, setShowPast] = useState(false);
  const [pastList, setPastList] = useState<string | null>(null);
  const [pastDate, setPastDate] = useState<PastDate | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [gone, setGone] = useState<ReadonlySet<string>>(() => new Set());
  const [asking, setAsking] = useState<R4EventRow | null>(null);
  const [deleted, setDeleted] = useState(false);
  // flag organiserMatchEventPage: Paused / Live again / Finished / Removed blocks
  const evp = flags.organiserMatchEventPage;
  const carried = useCarriedWords(evp);
  const store = useRestartStore();
  const [liveAgain, setLiveAgain] = useState<ReadonlySet<string>>(() => new Set());
  const [params, setParams] = useSearchParams();
  const onlyDrafts = flags.organiserDraftV2 && params.get('show') === 'drafts';
  const rows = useMemo(() => (gone.size ? c.rows.filter((r) => !gone.has(r.id)) : c.rows), [c.rows, gone]);
  const m = useMemo(() => r4EventsOf(rows, c.today), [rows, c.today]);
  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);
  // Live weekly series whose repeat ends on a date from today on (workspace read): drawn as a series, so the Last night note can show with 0 or 1 coming nights.
  const weeklyIds = useMemo(() => rows.filter((r) => r.kind === 'weekly' && r.lifecycle === 'live').map((r) => r.id), [rows]);
  const ending = useEndingSeries(weeklyIds, flags.organiserMatchEventPage);
  const pageId = c.page?.id;

  // Owner test, as R4EventsV2: owner of any page that lists the row, else the selected page alone.
  const qc = useContext(QueryClientContext);
  const ownedIds = useMemo(() => {
    const h = qc?.getQueriesData<OrganiserHome>({ queryKey: ORGANISER_HOME_KEY }).map(([, d]) => d).find((d) => d?.organisers.some((o) => o.id === pageId));
    const pages = h?.organisers ?? (c.page ? [c.page] : []);
    return new Set(pages.filter((o) => o.role === 'owner').flatMap((o) => o.series.map((x) => x.id)));
    // c.rows: a fresh home read re-reads the cache
  }, [qc, pageId, c.page, c.rows]);
  useEffect(() => { setAsking(null); setDeleted(false); setChosen(null); setGone((g) => (g.size ? new Set() : g)); }, [pageId]);

  // Past tiles sit left of today's: scroll so today's tile starts 62px from the screen edge (0 when nothing is past).
  // offsetLeft is measured from the nearest positioned ancestor, not the strip, so measure from the strip's first tile
  // (old tiles included); 46 = 62 minus the 16px page padding. No today tile: no scroll set.
  const datesRef = useRef<HTMLDivElement>(null);
  // Only a NEW strip gets the start position: another strip element, another event chip, or changed tiles (dates or links).
  // A re-render with the same strip + tiles (sheet, refresh, toast) leaves a hand-scrolled position alone.
  const stripKey = useRef<{ el: HTMLDivElement | null; key: string }>({ el: null, key: '' });
  useLayoutEffect(() => {
    const el = datesRef.current;
    if (!el) { stripKey.current = { el: null, key: '' }; return; }
    const tiles = Array.from(el.querySelectorAll<HTMLElement>('[data-testid="r4me-tile"]'));
    const key = `${el.dataset.series ?? ''}|${tiles.map((x) => `${x.dataset.date}${x.classList.contains('r4me-tile-old') ? '-' : ''}${x.getAttribute('href') ?? ''}`).join(',')}`;
    if (stripKey.current.el === el && stripKey.current.key === key) return;
    stripKey.current = { el, key };
    const t = el.querySelector<HTMLElement>('[data-testid="r4me-tile"]:not(.r4me-tile-old)');
    const first = tiles[0];
    if (t && first) el.scrollLeft = Math.max(0, t.offsetLeft - first.offsetLeft - 46);
  });

  if (redirect.to) return <Navigate to={redirect.to} replace />;
  if ((redirect.loading || c.loading) && flags.organiserMatchStates) return <>{!evp && <RemovedToast />}<KitLoading layout="list" onRetry={c.retry} testId="r4-events-loading" /></>;
  if (redirect.loading || c.loading) return <div className="r4me" data-testid="r4-events-loading" aria-busy="true">{!evp && <RemovedToast />}<div className="r4me-skel" /></div>;

  if (flags.organiserMatchStates && c.error && c.rows.length === 0) return <KitScreen testId="r4-events">{evp && carried.removed && <RemovedBlock text={carried.removed} />}<StateBlock kind="error" onRetry={c.retry} /></KitScreen>;

  const coming = [...m.week, ...m.later].filter((r) => (onlyDrafts ? r.draft : true));
  const nightsOf = (row: P3Row): Night[] => {
    const raw = organiserOfSeries(home.data, row.id)?.series.next_dates;
    const list = raw
      ? raw.filter((d) => evp || d.lifecycle_status !== 'cancelled').map((d) => ({ date: d.occurrence_date as string, occ: (d.occurrence_id as string | null) ?? null, old: d.occurrence_date < c.today, ...(evp && d.lifecycle_status === 'cancelled' ? { cancelled: true } : evp && d.has_own_changes === true ? { changed: true } : {}) }))
      : row.next && (evp || row.next.status !== 'cancelled') ? [{ date: row.next.date, occ: null, old: false, ...(evp && row.next.status === 'cancelled' ? { cancelled: true } : {}) }] : [];
    return list.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  };
  const groups: Group[] = coming.flatMap((r) => {
    const row = byId.get(r.id);
    return row ? [{ row, r, nights: nightsOf(row) }] : [];
  });
  // 2+ dates = a regular series (chip, "Edit every <weekday>"); anything else is a one-off party.
  // Greyed past tiles never count: only dates from today on.
  const isSeries = (g: Group) => g.nights.filter((n) => !n.old).length > 1 || g.row.upcoming > 1 || ending.has(g.row.id);
  // Only the Finished pop-up background (flag organiserMatchFinishedPopup) shows an ended series, as the first chip.
  // The Finished block (carried.finished, flag organiserMatchEventPage) keeps the ended series as the first chip too, so Fridays / Sundays stay.
  const showEndedChip = endedSeriesSource?.id ?? (evp ? carried.finished ?? undefined : undefined);
  const endedRow = showEndedChip ? byId.get(showEndedChip) : undefined;
  const endedR = showEndedChip ? m.past.find((r) => r.id === showEndedChip) : undefined;
  // Home leaves archived series out: build the chip from the loaded series instead (name + Finished pill + last date for the weekday).
  const loaded: Group | null = endedSeriesSource && !endedRow
    ? {
        row: { id: endedSeriesSource.id, name: endedSeriesSource.name, publicEventRef: '', upcoming: 0, next: null } as unknown as P3Row,
        r: { id: endedSeriesSource.id, name: endedSeriesSource.name, when: null, extra: null, pill: { word: 'Finished', tone: 'grey' }, draft: false },
        nights: endedSeriesSource.lastDate ? [{ date: endedSeriesSource.lastDate, occ: null, old: true }] : [],
      }
    : null;
  const endedG: Group[] = endedRow && endedR ? [{ row: endedRow, r: endedR, nights: nightsOf(endedRow) }] : loaded ? [loaded] : [];
  const series = [...endedG, ...groups.filter(isSeries)];
  // After Remove the removed series' weekday stays as the first chip (on) until another chip is tapped.
  const ghost = evp && carried.removedDay && chosen === null ? carried.removedDay : null;
  // A finished series the owner just made live again sits in m.past until Home lists it: draw it from there (name, Live pill, line only).
  const liveId = evp && chosen && liveAgain.has(chosen) ? chosen : null;
  const liveListed = liveId ? groups.find((g) => g.row.id === liveId) : undefined;
  const livePastRow = liveId && !liveListed ? byId.get(liveId) : undefined;
  const livePastR = liveId && !liveListed ? m.past.find((r) => r.id === liveId) : undefined;
  const liveFromPast: Group | null = livePastRow && livePastR ? { row: livePastRow, r: livePastR, nights: nightsOf(livePastRow) } : null;
  const parties = groups.filter((g) => !isSeries(g) && g !== liveListed);
  const cur = liveListed ?? liveFromPast ?? series.find((g) => g.row.id === chosen) ?? (ghost ? null : series[0]) ?? null;
  const lone = !cur && parties.length === 1 ? parties[0] : null;
  const head = ghost ? null : cur ?? lone;
  const fin = !!cur && endedG.length > 0 && cur.row.id === showEndedChip && !cur.r.draft && cur.r.pill.word === 'Finished';
  const weekday = (g: Group) => { const f = g.nights.find((n) => !n.old) ?? (g.row.id === showEndedChip ? g.nights[g.nights.length - 1] : undefined); const p = f ? parts(f.date) : null; return p ? p.dow : null; };

  // Paused / finished blocks (flag organiserMatchEventPage). Only an owner or manager page gets the restart button (the server refuses others).
  const canRestart = c.page?.role === 'owner' || c.page?.role === 'manager';
  const finId = evp ? carried.finished : null;
  const finName = finId ? (byId.get(finId)?.name ?? m.past.find((r) => r.id === finId)?.name ?? endedSeriesSource?.name ?? null) : null;
  // Finished block stands alone under the chips; picking another chip (chosen) hides it.
  const finShown = !!finId && !!finName && (chosen === null || chosen === finId);

  // A restart that just succeeded reads as live before the refreshed home read lands.
  const isPaused = (g: Group) => evp && g.row.lifecycle === 'paused' && !liveAgain.has(g.row.id);
  const liveHead = evp && !!head && liveAgain.has(head.row.id) && !finShown;
  const markLive = (id: string) => { setLiveAgain((s) => new Set(s).add(id)); carried.clearRemoved(); };
  const draftDel = head && head.r.draft && flags.organiserDraftV2 && ownedIds.has(head.row.id);
  const share = async (g: Group) => {
    const link = typeof window === 'undefined' ? null : (() => { const l = nightLinkOf(window.location.origin, g.row.publicEventRef); return l ? refLink(l) : null; })();
    if (!link) return;
    setSaid(null);
    const first = g.nights.find((n) => !n.old && !n.cancelled);
    const when = first ? shortDay(first.date) : '';
    const out = await shareText(g.r.name, captionOf(g.r.name, when, link), link);
    setSaid(out === 'copied' ? 'Link copied. Paste it wherever your group chats.' : null);
  };
  const canShare = (g: Group) => !!g.row.publicEventRef;
  const showAll = () => setParams((p) => { const n = new URLSearchParams(p); n.delete('show'); return n; });
  const addNew = () => navigate(P3_PATHS.createFor(pageId));

  const pastRows = onlyDrafts ? m.past.filter((r) => r.draft) : m.past;
  const empty = m.empty;
  // Plain list: flag on, every coming event a draft with no dated night, no past parties. Anything else keeps today's screen.
  const plain = flags.organiserMatchDrafts && !onlyDrafts && !endedSeriesSource && groups.length > 0 && m.past.length === 0 && groups.every((g) => g.r.draft && g.nights.length === 0);
  const face = empty ? 'empty' : groups.length === 0 ? 'none-coming' : 'coming';

  const Pill = ({ g }: { g: Group }) => {
    const paused = isPaused(g);
    const live = evp && liveAgain.has(g.row.id);
    const cn = g.r.draft ? 'r4me-pill r4me-pill-draft' : paused ? 'r4me-pill r4me-pill-paused' : 'r4me-pill';
    return <span className={cn} data-testid="r4-event-pill" data-tone={live ? 'ok' : g.r.pill.tone}>{g.r.draft ? 'Draft' : paused ? 'Paused' : live ? 'Live' : g.r.pill.word}</span>;
  };
  const top = (g: Group) => (
    <>
      <div className="r4me-name"><b data-testid="r4me-name">{g.r.name}</b><Pill g={g} /></div>
      {fin && g === cur ? null : isPaused(g) ? (
        <PausedBlock id={g.row.id} name={g.r.name} oneOff={!isSeries(g)} canRestart={canRestart} onLive={() => markLive(g.row.id)} store={store} />
      ) : g.r.draft ? (
        <button type="button" className="r4me-main" onClick={() => navigate(P3_PATHS.event(g.row.id))} data-testid="r4me-live">Put it live</button>
      ) : (
        <button type="button" className="r4me-ghost" disabled={!canShare(g)} onClick={() => void share(g)} data-testid="r4me-share">Share</button>
      )}
      {liveHead && g === head && <LiveAgainLine />}
      {said && <p className="r4me-note" role="status">{said}</p>}
      {draftDel && <button type="button" className="r4me-del" aria-label={`Delete draft ${g.r.name}`} onClick={() => { setDeleted(false); setAsking(g.r); }} data-testid="r4-delete-draft">Delete draft</button>}
    </>
  );

  const dlook = flags.organiserMatchDrafts;
  const sheet = asking && (
    <DeleteDraftSheet id={asking.id} name={asking.name === L.noName ? '' : asking.name} look={dlook} onClose={() => setAsking(null)}
      onDeleted={() => { setGone((g) => new Set(g).add(asking.id)); setAsking(null); setDeleted(true); }} />
  );
  const cls = `${dlook ? 'r4me r4me-dlook' : 'r4me'}${evp ? ' r4me-evp' : ''}`;
  const notices = (
    <>
      {!evp && <RemovedToast />}
      <HomeNotices confirmation={confirmation} />
      {flags.organiserDraftV2 && <div role="status" style={{ display: deleted ? 'block' : 'contents' }}>{deleted && <p className="r4me-done" data-testid="r4-delete-done">Draft deleted.</p>}</div>}
      {c.error && <p role="alert" className="r4me-note" data-testid="r4-events-error">We could not load your events. <button type="button" onClick={c.retry} className="r4me-link">Try again</button></p>}
    </>
  );

  if (plain) {
    return (
      <div className={`${cls} r4me-plain`} data-testid="r4-events" data-face="drafts-plain" data-v2="1" data-me="1">
        {notices}
        <h1 className="r4me-title r4me-big">My events</h1>
        {evp && carried.removed && <RemovedBlock text={carried.removed} />}
        <div data-testid="r4-drafts-plain">
          {groups.map((g) => (
            <div key={g.row.id}>
              <Link to={P3_PATHS.event(g.row.id)} className="r4me-drow" data-testid="r4-event-row" data-id={g.row.id}>
                <span className="r4me-dmain"><b>{g.r.name}</b><small>No date yet</small></span>
                <span className="r4me-dtag" data-testid="r4-event-pill">Draft</span>
              </Link>
              {flags.organiserDraftV2 && ownedIds.has(g.row.id) && (
                <button type="button" className="r4me-ddel" aria-label={`Delete draft ${g.r.name}`} onClick={() => { setDeleted(false); setAsking(g.r); }} data-testid="r4-delete-draft">Delete this draft</button>
              )}
            </div>
          ))}
        </div>
        <div className="r4me-fspace" aria-hidden="true" />
        <div className="r4me-foot"><button type="button" className="r4me-new" onClick={addNew} data-testid="r4-events-add">+ New event</button></div>
        {sheet}
      </div>
    );
  }

  return (
    <div className={cls} data-testid="r4-events" data-face={face} data-v2="1" data-me="1">
      {notices}
      {onlyDrafts && (
        <div data-testid="r4-drafts-filter">
          <p className="r4me-note" data-testid={coming.length + pastRows.length ? 'r4-drafts-only' : 'r4-drafts-none'}>{coming.length + pastRows.length ? 'Showing drafts only' : 'No drafts left.'}</p>
          <button type="button" className="r4me-ghost" onClick={showAll} data-testid="r4-drafts-show-all">Show all events</button>
        </div>
      )}
      <h1 className={face === 'empty' ? 'r4me-title r4me-big' : 'r4me-title'}>{face === 'empty' ? 'My events' : <strong>My events</strong>}</h1>

      {face === 'empty' && <p className="r4me-why" data-testid="r4-events-empty">No events yet.</p>}
      {face === 'none-coming' && !finShown && <p className="r4me-why" data-testid="r4-events-none-coming">Nothing coming up. Open a past party to run it again.</p>}

      {series.length + (ghost ? 1 : 0) > 1 && (
        <div className="r4me-chips" role="group" aria-label="Your regular events" data-testid="r4me-chips">
          {ghost && <button type="button" className="r4me-chip r4me-chip-on" aria-pressed={true} data-testid="r4me-chip">{`${ghost}s`}</button>}
          {series.map((g) => (
            <button key={g.row.id} type="button" className={(finShown ? g.row.id === finId : g === cur) ? 'r4me-chip r4me-chip-on' : 'r4me-chip'} aria-pressed={finShown ? g.row.id === finId : g === cur} onClick={() => setChosen(g.row.id)} data-testid="r4me-chip">
              {weekday(g) ? `${weekday(g)}s` : g.r.name}
            </button>
          ))}
        </div>
      )}

      {evp && carried.removed && <RemovedBlock text={carried.removed} />}
      {finShown && finId && finName && (
        <FinishedBlock id={finId} name={finName} canRestart={canRestart} onAdd={addNew} onPast={() => (evp ? setPastList(finId) : setShowPast(true))} store={store}
          onLive={() => { markLive(finId); setChosen(finId); carried.clearFinished(); }} />
      )}

      {head && !finShown && (
        <section data-testid="r4-events-week" aria-label={head.r.name}>
          {top(head)}
          {evp && cur && head === cur && ending.has(cur.row.id) && !fin && <LastNightNote id={cur.row.id} label={(iso) => { const p = parts(iso); return p ? `${p.dow.slice(0, 3)} ${p.day} ${p.mon}` : null; }} />}
          {cur && !fin && !liveFromPast && (
            <>
              <Link to={evp ? `${P3_PATHS.event(cur.row.id)}?tab=every` : P3_PATHS.event(cur.row.id)} className="r4me-all" data-testid="r4me-edit-all"><b>{weekday(cur) ? `Edit every ${weekday(cur)}` : 'Edit every date'}</b></Link>
              <p className="r4me-h"><b>Or one event</b></p>
              <div className="r4me-dates" data-testid="r4me-dates" data-series={cur.row.id} ref={datesRef}>{cur.nights.map((n) => <Tile key={n.date} n={n} seriesId={cur.row.id} onPast={evp ? setPastDate : undefined} />)}</div>
            </>
          )}
          {lone && lone.nights.some((n) => !n.old) && (
            <Link to={P3_PATHS.event(lone.row.id)} className="r4me-row" data-testid="r4-event-row" data-id={lone.row.id}>
              <span><b>{(() => { const n = lone.nights.find((x) => !x.old) as Night; const p = parts(n.date); return p ? `${p.dow.slice(0, 3)} ${p.day} ${n.cancelled ? '' : p.mon}` : ''; })()}</b>{(lone.nights.find((x) => !x.old) as Night).cancelled ? <span data-testid="r4me-row-cancelled">Cancelled</span> : null}</span><i aria-hidden="true">&rsaquo;</i>
            </Link>
          )}
        </section>
      )}

      {(cur || ghost) && parties.length > 0 && (
        <section data-testid="r4-events-later" aria-label="Next party">
          <p className="r4me-h"><b>Next party</b></p>
          <div className="r4me-dates">{parties.map((g) => { const f = g.nights.find((n) => !n.old); return f ? <Tile key={g.row.id} n={f} seriesId={g.row.id} name={g.r.name} /> : null; })}</div>
        </section>
      )}
      {!head && parties.length > 1 && (
        <section data-testid="r4-events-later" aria-label="Next party">
          <p className="r4me-h"><b>Next party</b></p>
          <div className="r4me-dates">{parties.map((g) => { const f = g.nights.find((n) => !n.old); return f ? <Tile key={g.row.id} n={f} seriesId={g.row.id} name={g.r.name} /> : <Link key={g.row.id} to={P3_PATHS.event(g.row.id)} className="r4me-tile" data-testid="r4-event-row"><span className="r4me-tile-name">{g.r.name}</span></Link>; })}</div>
        </section>
      )}
      {/* A coming event with no dated night yet is still reachable. */}
      {groups.filter((g) => !g.nights.some((n) => !n.old) && g !== head && !(parties.length > 1 && !head)).map((g) => (
        <Link key={g.row.id} to={P3_PATHS.event(g.row.id)} className="r4me-row" data-testid="r4-event-row" data-id={g.row.id}>
          <span><b>{g.r.name}</b> &middot; {g.r.draft ? 'Draft' : g.r.pill.word}</span><i aria-hidden="true">&rsaquo;</i>
        </Link>
      ))}

      {pastRows.length > 0 && (
        <section aria-label="Past parties">
          <button type="button" className="r4me-row" aria-expanded={showPast} onClick={() => setShowPast((v) => !v)} data-testid="r4-events-past-toggle">
            <span><b>Past parties</b></span><i aria-hidden="true" className={showPast ? 'r4me-open' : undefined}>&rsaquo;</i>
          </button>
          {showPast && (
            <div data-testid="r4-events-past">
              {pastRows.map((r) => (
                <Link key={r.id} to={P3_PATHS.event(r.id)} className="r4me-row" data-testid="r4-event-row" data-id={r.id}>
                  <span><b>{r.name}</b>{r.when ? <> &middot; {r.when}</> : null}</span><i aria-hidden="true">&rsaquo;</i>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {(face === 'empty' || face === 'none-coming') && !finShown && (
        <div className="r4me-foot"><button type="button" className="r4me-new" onClick={addNew} data-testid="r4-events-add">+ New event</button></div>
      )}
      {sheet}
      {evp && pastList && !pastDate && <PastEventsSheet seriesId={pastList} today={c.today} onPick={setPastDate} onClose={() => setPastList(null)} />}
      {evp && pastDate && <PastDateSheet d={pastDate} onClose={() => setPastDate(null)} />}
    </div>
  );
}

import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { QueryClientContext } from '@tanstack/react-query';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ORGANISER_HOME_KEY, type OrganiserHome } from '@/modules/organiser/shared/selfServeApi';
import { flags } from '@/lib/featureFlags';
import { L } from '@/modules/organiser/p3/model';
import type { P3Row } from '@/modules/organiser/p3/data/home';
import { useP3Home } from '@/modules/organiser/p3/data/useP3Data';
import { organiserOfSeries } from '@/modules/organiser/p3/tickets/data';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { captionOf, nightLinkOf, shareText } from '@/modules/organiser/p3/dash/shareLinks';
import { useP3RefLink } from '@/modules/organiser/p3/data/useP3RefLink';
import { HomeNotices, RemovedToast } from '@/modules/organiser/p3/r4/r4Notices';
import { FinishedBlock, LastNightNote, LiveAgainLine, PausedBlock, RemovedBlock, useCarriedWords, useEndingSeries, useRestartStore } from '@/modules/organiser/p3/r4/MatchStates';
import type { EventChoice } from '@/modules/organiser/p3/r4/EventChoice';
import { r4EventsOf, shortDay, type R4EventRow } from '@/modules/organiser/p3/r4/r4EventsModel';
import { DeleteDraftSheet } from '@/modules/organiser/p3/r4/DeleteDraftSheet';
import { KitLoading, KitScreen, StateBlock } from '@/modules/organiser/ui/StateKit';
import { PastDateSheet, PastEventsSheet, type PastDate } from '@/modules/organiser/p3/r4/PastSheets';
import '@/modules/organiser/p3/r4/r4EventsMatch.css';
import '@/modules/organiser/p3/v2/eventShell.css';
import '@/modules/organiser/p3/v2/nightBody.css';
import '@/modules/organiser/p3/v2/nightHub.css';
// NEW (home prompt, approved grid row 6): the same "When is it?" sheet as Home, from the editor drawing.
import { WhenSheet } from '../../../editor/WhenSheet';
import { homeSceneOf } from '../data';

const CARD: CSSProperties = { background: '#fff', border: '1px solid #e4dbd2', borderRadius: 20, padding: '22px 20px 20px', color: '#1d0a03' };
const BTN: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 52, marginTop: 20, border: 0, borderRadius: 99, background: '#1d0a03', color: '#ffffff', fontSize: 17, fontWeight: 600, fontFamily: 'inherit', textDecoration: 'none', boxSizing: 'border-box' };
const NOTE: CSSProperties = { fontSize: 16, color: '#5f5248', margin: '8px 0 0' };
// week.css is NOT imported here on purpose. screens/FinishedPopup imports this file statically, so the import pulled week.css
// ahead of onelook.css in the bundle and four equal-weight rules flipped (.p3-card, .p3-tray .p3-btn: History and Raffle got a
// border box). WeekShell and the other copies bring week.css in. At build: this screen needs week.css loaded, after onelook.css.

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
  // Prototype: a date is a round chip, as on the Weekly screen ("Fri 11 Dec"); a past date reads grey.
  const day = `${p.dow.slice(0, 3)} ${p.day}`;
  const tail = name ? ` \u00b7 ${name}` : '';
  if (onPast && n.old) {
    return (
      <button type="button" onClick={() => onPast({ seriesId, date: n.date, occ: n.occ })} className="nb-chip wk-go wk-mute" data-testid="r4me-tile" data-date={n.date}>
        <span>{day} {p.mon}{tail}</span>
      </button>
    );
  }
  return (
    <Link to={n.occ ? P3_PATHS.eventNight(seriesId, n.occ) : P3_PATHS.event(seriesId)} className={n.old ? 'nb-chip wk-go wk-mute' : 'nb-chip wk-go'} data-testid="r4me-tile" data-date={n.date}>
      <span>{day} {n.cancelled && !n.old ? <span className="wk-problem" data-testid="r4me-tile-cancelled">Cancelled</span> : n.changed && !n.old ? <span data-testid="r4me-tile-changed">Changed</span> : p.mon}{tail}</span>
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
  // NEW (home prompt): the first listed event with no coming date gets the one "When is your next one?" prompt.
  const [askWhen, setAskWhen] = useState(false);
  const rows = useMemo(() => (gone.size ? c.rows.filter((r) => !gone.has(r.id)) : c.rows), [c.rows, gone]);
  const askRow = rows.find((r) => r.next === null && r.lifecycle !== 'draft') ?? null;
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
    const key = `${el.dataset.series ?? ''}|${tiles.map((x) => `${x.dataset.date}${x.classList.contains('wk-mute') ? '-' : ''}${x.getAttribute('href') ?? ''}`).join(',')}`;
    if (stripKey.current.el === el && stripKey.current.key === key) return;
    stripKey.current = { el, key };
    const t = el.querySelector<HTMLElement>('[data-testid="r4me-tile"]:not(.wk-mute)');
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

  // Prototype: the Weekly screen's layout (centred name, pill, round chips, number tile, dashed add box, sticky bottom bar).
  const KIND: Record<string, string> = { weekly: 'Weekly', monthly: 'Monthly', course: 'Course' };
  const smallOf = (g: Group) => [KIND[g.row.kind], g.row.place].filter(Boolean).join(' \u00b7 ');
  const pill = (g: Group) => {
    const paused = isPaused(g);
    const live = evp && liveAgain.has(g.row.id);
    return <span className="evs-pill" data-pill={g.r.draft ? 'draft' : paused ? 'paused' : undefined} data-testid="r4-event-pill" data-tone={live ? 'ok' : g.r.pill.tone}>{g.r.draft ? 'Draft' : paused ? 'Paused' : live ? 'Live' : g.r.pill.word}</span>;
  };

  const dlook = flags.organiserMatchDrafts;
  const sheet = asking && (
    <DeleteDraftSheet id={asking.id} name={asking.name === L.noName ? '' : asking.name} look={dlook} onClose={() => setAsking(null)}
      onDeleted={() => { setGone((g) => new Set(g).add(asking.id)); setAsking(null); setDeleted(true); }} />
  );
  const page = 'ev2 ev2-look ev2-page evs-page wk wk-tab wk-home wk-events';
  // The state blocks keep their live look: their css is written under .r4me (the wrapper draws no box).
  const notices = (
    <>
      <div className="r4me wk-state">
        {!evp && <RemovedToast />}
        <HomeNotices confirmation={confirmation} />
      </div>
      {flags.organiserDraftV2 && <div role="status" style={{ display: deleted ? 'block' : 'contents' }}>{deleted && <p className="nb-why wk-say" data-testid="r4-delete-done">Draft deleted.</p>}</div>}
      {c.error && <p role="alert" className="nb-why wk-problem" data-testid="r4-events-error">We could not load your events. <button type="button" onClick={c.retry} className="wk-door-word">Try again</button></p>}
    </>
  );
  const removed = evp && carried.removed ? <div className="r4me wk-state"><RemovedBlock text={carried.removed} /></div> : null;

  if (plain) {
    return (
      <div className={page} data-testid="r4-events" data-face="drafts-plain" data-v2="1" data-me="1">
        <div className="evs-top"><span /></div>
        <div className="evs-date"><div className="evs-mid"><h1 className="evs-l1">My events</h1></div></div>
        <div className="nb-root">
          {notices}
          {removed}
          <ul className="wk-door-list" data-testid="r4-drafts-plain">
            {groups.map((g) => (
              <li key={g.row.id}>
                <Link to={P3_PATHS.event(g.row.id)} className="wk-door-name" data-testid="r4-event-row" data-id={g.row.id}><b>{g.r.name}</b><small>No date yet</small></Link>
                <span className="wk-door-status" data-testid="r4-event-pill">Draft</span>
                {flags.organiserDraftV2 && ownedIds.has(g.row.id) && (
                  <button type="button" className="wk-red" aria-label={`Delete draft ${g.r.name}`} onClick={() => { setDeleted(false); setAsking(g.r); }} data-testid="r4-delete-draft">Delete</button>
                )}
              </li>
            ))}
          </ul>
          <button type="button" className="nb-add" onClick={addNew} data-testid="r4-events-add">+ New event</button>
        </div>
        {sheet}
      </div>
    );
  }

  // The event on show: its name is the page title, its buttons are the bottom bar.
  const titled = head && !finShown ? head : null;
  const showTop = !!titled && !(fin && titled === cur);
  const paused = !!titled && isPaused(titled);
  const canEdit = !!titled && !!cur && !fin && !liveFromPast;
  const act = !titled || !showTop || paused ? null : titled.r.draft
    ? <button type="button" className="evs-btn evs-share" onClick={() => navigate(P3_PATHS.event(titled.row.id))} data-testid="r4me-live">Put it live</button>
    : <button type="button" className={canEdit ? 'evs-btn evs-see' : 'evs-btn evs-share'} disabled={!canShare(titled)} onClick={() => void share(titled)} data-testid="r4me-share">Share</button>;
  const edit = canEdit && cur
    ? <Link to={evp ? `${P3_PATHS.event(cur.row.id)}?tab=every` : P3_PATHS.event(cur.row.id)} className={act && cur.r.draft ? 'evs-btn evs-see' : 'evs-btn evs-share'} data-testid="r4me-edit-all">{weekday(cur) ? `Edit every ${weekday(cur)}` : 'Edit every date'}</Link>
    : null;
  const undated = groups.filter((g) => !g.nights.some((n) => !n.old) && g !== head && !(parties.length > 1 && !head));
  const loneNight = lone ? lone.nights.find((n) => !n.old) : undefined;
  const loneDay = loneNight ? parts(loneNight.date) : null;

  return (
    <div className={page} data-testid="r4-events" data-face={face} data-v2="1" data-me="1">
      <div className="evs-top"><span />{titled && pill(titled)}</div>
      <div className="evs-date">
        <div className="evs-mid">
          <h1 className="evs-l1" data-testid={titled ? 'r4me-name' : undefined}>{titled ? titled.r.name : 'My events'}</h1>
          {titled && smallOf(titled) && <div className="evs-l2" data-testid="r4me-small">{smallOf(titled)}</div>}
        </div>
      </div>
      <div className="nb-root">
        {notices}
        {/* NEW COPY: one prompt button; its words are the approved page's. */}
        {askRow && (
          <section style={CARD} data-testid="home-when-prompt">
            <p style={NOTE}>{askRow.name} has no dates coming up.</p>
            <button type="button" style={{ ...BTN, marginTop: 12 }} onClick={() => setAskWhen(true)} data-testid="home-when-open">When is your next one?</button>
          </section>
        )}
        {onlyDrafts && (
          <div className="wk-sec" data-testid="r4-drafts-filter">
            <p className="nb-why wk-say" data-testid={coming.length + pastRows.length ? 'r4-drafts-only' : 'r4-drafts-none'}>{coming.length + pastRows.length ? 'Showing drafts only' : 'No drafts left.'}</p>
            <button type="button" className="wk-door-word wk-more" onClick={showAll} data-testid="r4-drafts-show-all">Show all events</button>
          </div>
        )}

        {face === 'empty' && <p className="nb-why wk-say" data-testid="r4-events-empty">No events yet.</p>}
        {face === 'none-coming' && !finShown && <p className="nb-why wk-say" data-testid="r4-events-none-coming">Nothing coming up. Open a past party to run it again.</p>}

        {series.length + (ghost ? 1 : 0) > 1 && (
          <div className="nb-chips" role="group" aria-label="Your regular events" data-testid="r4me-chips">
            {ghost && <button type="button" className="nb-chip" aria-pressed={true} aria-current="true" data-testid="r4me-chip"><span>{`${ghost}s`}</span></button>}
            {series.map((g) => {
              const on = finShown ? g.row.id === finId : g === cur;
              return (
                <button key={g.row.id} type="button" className="nb-chip" aria-pressed={on} aria-current={on ? 'true' : undefined} onClick={() => setChosen(g.row.id)} data-testid="r4me-chip">
                  <span>{weekday(g) ? `${weekday(g)}s` : g.r.name}</span>
                </button>
              );
            })}
          </div>
        )}

        {removed}
        {finShown && finId && finName && (
          <div className="r4me wk-state">
            <FinishedBlock id={finId} name={finName} canRestart={canRestart} onAdd={addNew} onPast={() => (evp ? setPastList(finId) : setShowPast(true))} store={store}
              onLive={() => { markLive(finId); setChosen(finId); carried.clearFinished(); }} />
          </div>
        )}

        {titled && (
          <section className="wk-sec" data-testid="r4-events-week" aria-label={titled.r.name}>
            {showTop && paused && (
              <div className="r4me wk-state">
                <PausedBlock id={titled.row.id} name={titled.r.name} oneOff={!isSeries(titled)} canRestart={canRestart} onLive={() => markLive(titled.row.id)} store={store} />
              </div>
            )}
            {liveHead && <div className="r4me wk-state"><LiveAgainLine /></div>}
            {said && <p className="nb-why wk-say" role="status">{said}</p>}
            {evp && cur && titled === cur && ending.has(cur.row.id) && !fin && (
              <div className="r4me wk-state">
                <LastNightNote id={cur.row.id} label={(iso) => { const p = parts(iso); return p ? `${p.dow.slice(0, 3)} ${p.day} ${p.mon}` : null; }} />
              </div>
            )}
            {canEdit && cur && (
              <>
                <h3 className="wk-head">Or one date</h3>
                <div className="nb-chips" data-testid="r4me-dates" data-series={cur.row.id} ref={datesRef}>{cur.nights.map((n) => <Tile key={n.date} n={n} seriesId={cur.row.id} onPast={evp ? setPastDate : undefined} />)}</div>
                {cur.row.upcoming > 0 && (
                  <div className="nh-tiles" data-cols="1" data-testid="r4me-tiles">
                    <div className="nh-tile"><span className="nh-num">{cur.row.upcoming}</span><span className="nh-lab">{cur.row.upcoming === 1 ? 'Date coming' : 'Dates coming'}</span></div>
                  </div>
                )}
              </>
            )}
            {lone && loneNight && loneDay && (
              <div className="nb-chips">
                <Link to={P3_PATHS.event(lone.row.id)} className="nb-chip wk-go" data-testid="r4-event-row" data-id={lone.row.id}>
                  <span>{loneDay.dow.slice(0, 3)} {loneDay.day} {loneNight.cancelled ? <span className="wk-problem" data-testid="r4me-row-cancelled">Cancelled</span> : loneDay.mon}</span>
                </Link>
              </div>
            )}
            {showTop && draftDel && <button type="button" className="wk-door-word wk-problem wk-more" aria-label={`Delete draft ${titled.r.name}`} onClick={() => { setDeleted(false); setAsking(titled.r); }} data-testid="r4-delete-draft">Delete draft</button>}
          </section>
        )}

        {(cur || ghost) && parties.length > 0 && (
          <section className="wk-sec" data-testid="r4-events-later" aria-label="Next party">
            <h3 className="wk-head">Next party</h3>
            <div className="nb-chips">{parties.map((g) => { const f = g.nights.find((n) => !n.old); return f ? <Tile key={g.row.id} n={f} seriesId={g.row.id} name={g.r.name} /> : null; })}</div>
          </section>
        )}
        {!head && parties.length > 1 && (
          <section className="wk-sec" data-testid="r4-events-later" aria-label="Next party">
            <h3 className="wk-head">Next party</h3>
            <div className="nb-chips">{parties.map((g) => { const f = g.nights.find((n) => !n.old); return f ? <Tile key={g.row.id} n={f} seriesId={g.row.id} name={g.r.name} /> : <Link key={g.row.id} to={P3_PATHS.event(g.row.id)} className="nb-chip wk-go" data-testid="r4-event-row"><span>{g.r.name}</span></Link>; })}</div>
          </section>
        )}
        {/* A coming event with no dated night yet is still reachable. */}
        {undated.length > 0 && (
          <div className="nb-chips">
            {undated.map((g) => (
              <Link key={g.row.id} to={P3_PATHS.event(g.row.id)} className="nb-chip wk-go" data-testid="r4-event-row" data-id={g.row.id}>
                <span>{g.r.name} &middot; {g.r.draft ? 'Draft' : g.r.pill.word}</span>
              </Link>
            ))}
          </div>
        )}

        {pastRows.length > 0 && (
          <section className="wk-sec" aria-label="Past parties">
            <button type="button" className="wk-door-word wk-more" aria-expanded={showPast} onClick={() => setShowPast((v) => !v)} data-testid="r4-events-past-toggle">Past parties</button>
            {showPast && (
              <ul className="wk-door-list" data-testid="r4-events-past">
                {pastRows.map((r) => (
                  <li key={r.id}>
                    <Link to={P3_PATHS.event(r.id)} className="wk-door-name" data-testid="r4-event-row" data-id={r.id}><b>{r.name}</b>{r.when ? <small>{r.when}</small> : null}</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {(face !== 'coming' || canRestart) && !finShown && <button type="button" className="nb-add" onClick={addNew} data-testid="r4-events-add">+ New event</button>}
        {askWhen && askRow && <WhenSheet scene={homeSceneOf()} onClose={() => setAskWhen(false)} />}
      </div>
      {(act || edit) && <div className="evs-foot"><div className={act && edit ? 'evs-btns' : 'evs-btns wk-one'}>{titled?.r.draft ? <>{edit}{act}</> : <>{act}{edit}</>}</div></div>}
      {sheet}
      {evp && pastList && !pastDate && <PastEventsSheet seriesId={pastList} today={c.today} onPick={setPastDate} onClose={() => setPastList(null)} />}
      {evp && pastDate && <PastDateSheet d={pastDate} onClose={() => setPastDate(null)} />}
    </div>
  );
}

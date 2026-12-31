import { Suspense, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { londonDaysBetweenKeys } from '@/lib/londonDate';
import { KitLoading } from '../../ui/StateKit';
import { orgDay, orgNightsOf, onDayOf, type OrgNight, type P3Row } from '../data/home';
import { useP3Home } from '../data/useP3Data';
import { useP3RefLink } from '../data/useP3RefLink';
import { useDateProgramme, draftsOf as sessionsOf } from '../data/sessions';
import { fetchDoorNight, usePastNights } from '../dash/pastNights';
import { captionOf, nightLinkOf, shareText } from '../dash/shareLinks';
import { fetchNightRefundSummaryBatched, refundKeys } from '../door/refundData';
import { organiserOfSeries } from '../tickets/data';
import { P3_PATHS } from '../shell/paths';
import { useNewEventPath } from '../shell/useNewEventPath';
import { useEventChoice } from '../r4/EventChoice';
import { confirmationOf, HomeNotices, useNoPageRedirect } from '../r4/r4Notices';
import { R4JobsProvider } from '../r4/R4HomeBell';
import { R4_NO_JOBS, useR4JobsShared, type R4Job } from '../r4/useR4Jobs';
import { useMissingDetails } from '../r4/DetailsRow';
import { OrgSwitchPanel } from './OrgSwitchPanel';
import { AppToast, Li, LoadError, MORE } from './parts';
import { askWords, useRefundAsks } from './useRefundAsks';

const ProfileSwitcher = lazyWithRetry(() => import('@/components/account/profiles/ProfileSwitcher'));

/** The drawn bell words for an event with no photo. */
const NO_PHOTO = 'No photo yet. It is the first thing dancers see.';

interface Item extends OrgNight { row: P3Row }
const timeOf = (i: Item) => (i.row.next?.date === i.date ? i.row.nextStart : null);
const byDateTime = (a: Item, b: Item) => a.date.localeCompare(b.date) || (timeOf(a) ?? '99').localeCompare(timeOf(b) ?? '99') || a.row.name.localeCompare(b.row.name);

/** The Events tab: tonight or the next night big, then what is coming, drafts and the past. */
export function OrgEventsScreen() {
  // One jobs list for the bell, read only while Events is open.
  return <R4JobsProvider on><Events /></R4JobsProvider>;
}

function Events() {
  const redirect = useNoPageRedirect();
  const c = useEventChoice();
  const home = useP3Home();
  const navigate = useNavigate();
  const { user } = useAuth();
  const newEventPath = useNewEventPath();
  const confirmation = confirmationOf(useLocation().state);
  const jobs = useR4JobsShared() ?? R4_NO_JOBS;
  const refLink = useP3RefLink(c.page?.id);
  // One of the two panels under the title at a time, as drawn.
  const [sheet, setSheet] = useState<'bell' | 'switch' | null>(null);
  const bell = sheet === 'bell';
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const missing = useMissingDetails(c.page);
  const [said, setSaid] = useState<string | null>(null);
  const [showPast, setShowPast] = useState(false);
  const { rows, today, page } = c;
  const role = page?.role ?? null;
  const owner = role === 'owner';
  const editor = owner || role === 'manager';

  const live = rows.filter((r) => r.lifecycle === 'live');
  const items: Item[] = live.flatMap((row) => {
    const s = organiserOfSeries(home.data, row.id)?.series;
    return s && today ? orgNightsOf(s, today).map((n) => ({ ...n, row })) : [];
  }).sort(byDateTime);
  const scheduled = items.filter((i) => !i.cancelled);
  const tonight = scheduled.filter((i) => i.on);
  const series = rows.filter((r) => r.lifecycle !== 'draft').map((r) => ({ id: r.id, name: r.name }));
  const past = usePastNights(series, today, 8, !!today && series.length > 0);
  const yesterday = tonight.length === 0
    ? past.nights.find((n) => !n.cancelled && londonDaysBetweenKeys(n.date, today) === 1) ?? null : null;
  // The big card(s): every night on today; else yesterday's result; else the next night.
  const next = tonight.length === 0 && !yesterday ? scheduled[0] ?? null : null;
  const heroes = tonight.length > 0 ? tonight : next ? [next] : [];
  // The page's one and only event, with nothing behind it: the card says so and Share leads.
  const onlyOne = !!next && live.length === 1 && !past.loading && past.nights.length === 0;

  const doorReads = useQueries({
    queries: heroes.map((i) => ({
      queryKey: ['r4-door', i.seriesId, i.occurrenceId ?? i.date],
      queryFn: () => fetchDoorNight(i.seriesId, i.occurrenceId),
      enabled: flags.organiserTicketing,
      retry: false,
    })),
  });
  const doorOf = (i: number) => { const d = doorReads[i]?.data; return d?.result === 'ok' ? d : null; };

  const firstLive = onlyOne && doorOf(0)?.totalCount === 0;
  const cancelled = items.filter((i) => i.cancelled);
  const refundReads = useQueries({
    queries: cancelled.map((i) => ({
      queryKey: refundKeys.night(user?.id, i.seriesId, i.occurrenceId ?? ''),
      queryFn: () => fetchNightRefundSummaryBatched(i.seriesId, i.occurrenceId as string),
      enabled: flags.organiserTicketing && owner && !!user?.id && !!i.occurrenceId,
      retry: 1,
    })),
  });
  const { asks, failed: asksFailed, retry: retryAsks } = useRefundAsks({ rows, today, on: owner });

  const hero = heroes[0] ?? null;
  const prog = useDateProgramme(tonight.length === 1 ? hero?.occurrenceId ?? null : null);
  const classes = tonight.length === 1 && prog.data && hero
    ? onDayOf(sessionsOf(prog.data).filter((s) => !s.removed), londonDaysBetweenKeys(hero.date, today)).sort((a, b) => a.start.localeCompare(b.start))
    : [];

  if (redirect.to) return <Navigate to={redirect.to} replace />;
  if (redirect.loading || c.loading) return <div className="oa"><KitLoading layout="form" onRetry={c.retry} testId="oa-events-loading" /></div>;
  if (c.error && rows.length === 0) {
    return <div className="oa" data-testid="oa-events"><div className="oa-h"><h1>Events</h1></div><LoadError onRetry={c.retry} /></div>;
  }

  const shareOf = (row: P3Row) => { const l = nightLinkOf(window.location.origin, row.publicEventRef); return l ? refLink(l) : null; };
  const share = async (i: Item) => {
    const link = shareOf(i.row);
    if (!link) return;
    setSaid(null);
    const out = await shareText(i.row.name, captionOf(i.row.name, orgDay(i.date), link), link);
    setSaid(out === 'copied' ? 'Link copied. Paste it wherever your group chats.' : null);
  };
  const shareButton = (i: Item, words: string, lead = false) => (
    <button type="button" className={lead ? 'oa-go' : 'oa-pill'} disabled={!shareOf(i.row)} onClick={() => void share(i)} data-testid="oa-share">{words}</button>
  );
  const drafts = rows.filter((r) => r.lifecycle === 'draft');
  // Every other live event keeps a row, so each is still one tap away.
  // The big card's own next date is not listed again (the day after, that card is yesterday's event).
  const shownIds = new Set([...heroes.map((h) => h.seriesId), ...(yesterday ? [yesterday.seriesId] : [])]);
  const seen = new Set<string>();
  const coming = items.filter((i) => {
    if (heroes.includes(i)) return false;
    if (i.cancelled) return true;
    if (seen.has(i.seriesId) || shownIds.has(i.seriesId)) return false;
    seen.add(i.seriesId);
    return true;
  });
  const listed = new Set([...items.map((i) => i.seriesId)]);
  const other = rows.filter((r) => r.lifecycle !== 'draft' && !listed.has(r.id) && !r.status.past);
  const finished = rows.filter((r) => r.lifecycle !== 'draft' && !listed.has(r.id) && r.status.past);
  const goJob = (it: R4Job) => {
    if (it.go === 'resend') { jobs.resend.run(it.id); return; }
    const to = jobs.pathOf(it);
    if (to) navigate(to);
  };
  const count = jobs.count + (asks.length > 0 ? 1 : 0);
  const newButton = <Link to={newEventPath(page?.id)} className="oa-pill" data-testid="oa-new">+ New event</Link>;

  return (
    <div className="oa" data-testid="oa-events">
      <div className="oa-h">
        <h1>Events</h1>
        <div className="oa-acts">
          <button type="button" className={count > 0 ? 'oa-chip oa-hot' : 'oa-chip'} aria-expanded={bell} aria-label={count > 0 ? `Waiting for you, ${count}` : 'Waiting for you, nothing'} onClick={() => setSheet(bell ? null : 'bell')} data-testid="r4-bell">
            <Bell aria-hidden="true" style={{ width: 15, height: 15 }} strokeWidth={2.6} />{count > 0 && <span>{count}</span>}
          </button>
          <ErrorBoundary fallback={<></>}>
            <Suspense fallback={<span style={{ height: 34, width: 76 }} aria-hidden="true" />}>
              <ProfileSwitcher where={{ area: 'organiser', organiserId: page?.id ?? null }}
                panel={{ at: slot, View: OrgSwitchPanel, open: sheet === 'switch', setOpen: (on) => setSheet(on ? 'switch' : null), dot: !!missing }} />
            </Suspense>
          </ErrorBoundary>
        </div>
      </div>
      <div ref={setSlot} />
      <HomeNotices confirmation={confirmation} settings={false} />
      <AppToast />
      {bell && (
        <div className="oa-sheet" data-testid="oa-bell">
          <small className="oa-lab">WAITING FOR YOU</small>
          {asks.length > 0 && <Li hot to={P3_PATHS.refunds} title={askWords(asks.length)} end="Answer" testId="oa-asks" />}
          {asksFailed && <p className="oa-note" role="alert">Could not check for refund requests. <button type="button" className="oa-chip" onClick={retryAsks}>Try again</button></p>}
          {jobs.failed && <p className="oa-note" role="alert" data-testid="r4-bell-error">{jobs.shown.length > 0 ? 'Could not load some jobs.' : 'We could not load your jobs.'} <button type="button" className="oa-chip" onClick={jobs.retry} data-testid="r4-bell-retry">Try again</button></p>}
          {jobs.resend.error && <p className="oa-note oa-del" role="alert" data-testid="r4-bell-resend-error">{jobs.resend.error.text}</p>}
          {jobs.shown.map((it) => (
            <Li key={it.key} hot onClick={() => goJob(it)} disabled={it.go === 'resend' && jobs.resend.busyId !== null} title={it.title} sub={it.go === 'photo' ? NO_PHOTO : it.detail}
              end={it.go === 'resend' && jobs.resend.busyId === it.id ? 'Sending\u2026' : it.action} testId="r4-bell-go" />
          ))}
          {jobs.more > 0 && <p className="oa-note" data-testid="r4-bell-more">and {jobs.more} more</p>}
          {jobs.shown.length === 0 && asks.length === 0 && !jobs.failed && !asksFailed && <p className="oa-note" data-testid="r4-bell-empty">{jobs.loading ? 'Loading\u2026' : 'Nothing waiting for you.'}</p>}
        </div>
      )}
      {c.error && <p className="oa-note" role="alert">We could not load your events. <button type="button" className="oa-chip" onClick={c.retry}>Try again</button></p>}

      {!editor && rows.length === 0 && (
        <div className="oa-card" data-testid="oa-ask-owner"><b className="oa-big">No events to show</b><span>Ask the owner of this page to add you as a manager.</span></div>
      )}
      {editor && rows.length === 0 && (
        <>
          <div className="oa-card" data-testid="oa-first"><b className="oa-big">Add your first event</b><span>Dancers see it once you put it live.</span></div>
          <Link to={newEventPath(page?.id)} className="oa-go" data-testid="oa-new">+ New event</Link>
        </>
      )}

      {tonight.map((i, n) => {
        const door = doorOf(n);
        const two = tonight.length > 1;
        const at = timeOf(i);
        return (
          <div key={i.seriesId + i.date}>
            <Link to={P3_PATHS.event(i.seriesId)} className="oa-card" data-testid="oa-hero">
              <small className="oa-lab oa-hot">{two && at ? `TODAY, ${at}` : 'TODAY'}</small>
              <b className="oa-big">{i.row.name}</b>
              {door && typeof door.inCount === 'number' && <span>{door.inCount} are in, {door.totalCount} expected.</span>}
            </Link>
            {flags.organiserTicketing && <Link to={P3_PATHS.eventDoor(i.seriesId)} className={n === 0 ? 'oa-go' : 'oa-pill'} data-testid="oa-door">{two ? `Check people in: ${i.row.name}` : 'Check people in'}</Link>}
            {!two && shareButton(i, 'Share this event')}
          </div>
        );
      })}
      {classes.length > 0 && hero && (
        <div data-testid="oa-classes">
          <small className="oa-lab">TODAY&rsquo;S CLASSES</small>
          {classes.map((s) => (
            <Li key={s.key} to={P3_PATHS.event(hero.seriesId)} title={<>{s.start} &nbsp;{s.title || s.type}</>}
              sub={[s.end ? `to ${s.end}` : 'till late', (s.people ?? []).map((p) => p.name).join(', ')].filter(Boolean).join(' \u00b7 ')} end={MORE} />
          ))}
        </div>
      )}
      {yesterday && (
        <>
          <Link to={P3_PATHS.event(yesterday.seriesId)} className="oa-card" data-testid="oa-hero">
            <small className="oa-lab">{yesterday.name.toUpperCase()}, YESTERDAY</small>
            <b className="oa-big">{yesterday.cameIn != null ? `${yesterday.cameIn} came in` : 'Done'}</b>
            <span>Send the next one to your group chats.</span>
          </Link>
          {scheduled[0] && shareButton(scheduled[0], 'Share your next event')}
        </>
      )}
      {next && (
        <>
          <Link to={P3_PATHS.event(next.seriesId)} className="oa-card" data-testid="oa-hero">
            <small className="oa-lab">NEXT EVENT, {orgDay(next.date).toUpperCase()}</small>
            <b className="oa-big">{firstLive ? 'Your first event is live' : next.row.name}</b>
            {firstLive ? <span>Send it to your group chats.</span> : doorOf(0) && <span>{doorOf(0)!.totalCount} coming</span>}
          </Link>
          {shareButton(next, 'Share this event', firstLive)}
        </>
      )}
      {said && <p className="oa-note" role="status">{said}</p>}

      {drafts.length > 0 && (
        <>
          <small className="oa-lab">NOT LIVE YET</small>
          {drafts.map((d) => <Li key={d.id} hot to={P3_PATHS.eventDraft(d.id)} title={d.name} sub="Draft. Dancers cannot see it." end={<>Finish it &rsaquo;</>} testId="oa-draft" />)}
        </>
      )}
      {(coming.length > 0 || other.length > 0) && <small className="oa-lab">COMING UP</small>}
      {coming.map((i) => {
        const k = cancelled.indexOf(i);
        const sum = k >= 0 ? refundReads[k]?.data : undefined;
        const toRefund = sum?.kind === 'ok' ? sum.ordersToRefund : 0;
        return (
          <Li key={i.seriesId + i.date} to={P3_PATHS.event(i.seriesId)} title={i.row.name} testId="oa-coming"
            sub={<>{orgDay(i.date)}{toRefund > 0 && <><br /><span className="oa-hot">{toRefund === 1 ? '1 order to refund' : `${toRefund} orders to refund`}</span></>}</>}
            end={i.cancelled ? <><b className="oa-del" style={{ display: 'inline' }}>Cancelled</b> &rsaquo;</> : MORE} />
        );
      })}
      {other.map((r) => <Li key={r.id} to={P3_PATHS.event(r.id)} title={r.name} sub={r.status.label} end={MORE} testId="oa-coming" />)}
      {finished.length > 0 && (
        <>
          <Li onClick={() => setShowPast((v) => !v)} title="Past" end={showPast ? <>&and;</> : MORE} testId="oa-past-toggle" />
          {showPast && finished.map((r) => <Li key={r.id} to={P3_PATHS.event(r.id)} title={r.name} sub={r.status.label} end={MORE} />)}
        </>
      )}
      {editor && rows.length > 0 && newButton}
    </div>
  );
}

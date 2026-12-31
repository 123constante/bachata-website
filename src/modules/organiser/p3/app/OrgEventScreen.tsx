import { useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { useQuery } from '@tanstack/react-query';
import { flags } from '@/lib/featureFlags';
import { londonDaysBetweenKeys, londonTodayKey } from '@/lib/londonDate';
import type { EventWorkspace } from '../../events/eventModel';
import { localAsZTime } from '../../shared/homeModel';
import { useSendOnce } from '../../shared/runCommands';
import { STATUS_LABEL, formatPence, seesMoney } from '../../tickets/ticketModel';
import { setTicketStatuses } from '../../tickets/ticketsBatch';
import { cancelPlan } from '../data/eventPage';
import { orgDay, orgNightsOf } from '../data/home';
import { useP3Home } from '../data/useP3Data';
import { useP3RefLink } from '../data/useP3RefLink';
import { fetchDoorNight, usePastNights } from '../dash/pastNights';
import { captionOf, nightLinkOf, shareText } from '../dash/shareLinks';
import { whoIsInOf, GUEST } from '../sheets/sheetsModel';
import { WorkspaceGate } from '../screens/EventPage';
import type { SendOnce } from '../screens/CancelEventSheet';
import { useToast } from '../screens/Toast';
import { useSeriesTypes, organiserOfSeries } from '../tickets/data';
import { P3_PATHS } from '../shell/paths';
import { useRowOnAnyPage } from '../r4/useRowOnAnyPage';
import { useEventChoice } from '../r4/EventChoice';
import { RemovedToast } from '../r4/r4Notices';
import { nightsOfChoice } from '../r4/r4Nights';
import { R4CancelSheetV2 } from '../r4/R4CancelSheetV2';
import { R4NightRefund } from '../r4/R4NightRefund';
import { refundNightsOf } from '../r4/r4RefundModel';
import { R4GuestList } from '../r4/R4GuestList';
import { KitLoading } from '../../ui/StateKit';
import { Head, Li, LoadError, MORE } from './parts';

type View = 'tickets' | 'people' | 'whoin' | 'past' | 'guests';
const VIEWS: readonly View[] = ['tickets', 'people', 'whoin', 'past', 'guests'];
const PAST_CAP = 100;
/** The reply was lost: sales may or may not have stopped. */
const STOP_UNSURE = 'We could not tell if sales stopped. Check the list.';

function useDoor(id: string, occurrenceId: string | null, on: boolean) {
  return useQuery({
    queryKey: ['r4-door', id, occurrenceId],
    queryFn: () => fetchDoorNight(id, occurrenceId),
    enabled: flags.organiserTicketing && on,
    retry: false,
  });
}

function Screen({ ws, place }: { ws: EventWorkspace; place: string | null }) {
  const id = ws.series.id;
  const home = useP3Home();
  const c = useEventChoice();
  const [params] = useSearchParams();
  const view = VIEWS.find((v) => v === params.get('view')) ?? null;
  const today = c.today || londonTodayKey();
  const { row, page, waiting } = useRowOnAnyPage(id);
  const series = organiserOfSeries(home.data, id)?.series;
  // The night this screen is about: the first one not over yet, cancelled ones included.
  const dates = [...ws.dates].sort((a, b) => a.occurrence_date.localeCompare(b.occurrence_date));
  // The home read knows when a festival ends, so its first night may have started before today; this
  // event's own read says whether a night is cancelled (it is the fresher one after a cancel).
  const homeNights = series ? orgNightsOf(series, today) : [];
  const first = homeNights[0] ?? null;
  const nextDate = dates.find((d) => d.occurrence_date >= today || (!!first && (first.occurrenceId ? d.id === first.occurrenceId : d.occurrence_date === first.date))) ?? null;
  const cancelled = nextDate?.lifecycle_status === 'cancelled';

  const tonight = !!nextDate && !cancelled && nextDate.occurrence_date <= today;
  const past = usePastNights([{ id, name: ws.series.name }], today, view === 'past' ? PAST_CAP : 1, true);
  // A cancelled next night is what this screen is about, so last night's people are not listed under it.
  const yesterday = !tonight && !cancelled ? past.nights.find((n) => !n.cancelled && londonDaysBetweenKeys(n.date, today) === 1) ?? null : null;
  // The day after, the card and the people are last night's.
  const occ = yesterday?.occurrenceId ?? nextDate?.id ?? null;
  const door = useDoor(id, occ, !!occ);
  const d = door.data?.result === 'ok' ? door.data : null;
  // What else is on this page: "TODAY" gets its time when two are on, and only the soonest is the "next event".
  const others = c.rows.filter((r) => r.id !== id && r.lifecycle === 'live');
  const start = series?.next_dates.find((n) => n.occurrence_date === nextDate?.occurrence_date)?.materialised_start_utc;
  const twoToday = others.some((r) => { const s = organiserOfSeries(home.data, r.id)?.series; return !!s && orgNightsOf(s, today).some((n) => n.on); });
  const soonest = !others.some((r) => r.next && nextDate && (r.next.date < nextDate.occurrence_date || (r.next.date === nextDate.occurrence_date && (r.nextStart ?? '99') < (localAsZTime(start) ?? '99'))));
  // The drawing gives Guest list and Past events only to the event that has run before. A failed read is not "never ran".
  const hasRun = past.nights.length > 0 || !!past.failed;
  const firstLive = others.length === 0 && !past.loading && !hasRun && d?.totalCount === 0;
  // The first event, with nobody coming: People coming and Cancel are left out. Cancel is then in Edit (the new editor only).
  const bare = firstLive && !tonight && !cancelled && flags.organiserEditorV2;
  // Raffle only where the event has one; the new editor is where it is turned on.
  const raffleRow = !flags.organiserEditorV2 || (!past.loading && past.raffle !== false);
  // One refund block per cancelled night: this card's, every one the Events tab lists, then the recent past ones.
  const stands = new Set(dates.filter((x) => x.lifecycle_status !== 'cancelled').map((x) => x.id));
  const refunds = new Map<string, string>();
  if (flags.organiserTicketing && flags.organiserCancelRefund) {
    if (cancelled && nextDate) refunds.set(nextDate.id, nextDate.occurrence_date);
    for (const n of homeNights) if (n.cancelled && n.occurrenceId && !stands.has(n.occurrenceId)) refunds.set(n.occurrenceId, n.date);
    for (const n of refundNightsOf(true, ws.dates, today)) refunds.set(n.occurrenceId, n.date);
  }
  const eventPath = P3_PATHS.event(id);
  const at = (v: View) => `${eventPath}?view=${v}`;

  const plan = cancelPlan(ws, today);
  const [cancel, setCancel] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const toast = useToast(id, ws.series.version);
  const once = useSendOnce(id);
  const sendOnce: SendOnce = (command, key) => once(command, ws.series.version, key);
  const refLink = useP3RefLink(page?.id);
  const plain = row ? nightLinkOf(window.location.origin, row.publicEventRef) : null;
  const link = plain ? refLink(plain) : null;
  const raffle = row ? nightsOfChoice({ event: row, today, page })[0] ?? null : null;
  const share = async () => {
    if (!link) return;
    setSaid(null);
    const out = await shareText(ws.series.name, captionOf(ws.series.name, nextDate ? orgDay(nextDate.occurrence_date) : '', link), link);
    setSaid(out === 'copied' ? 'Link copied. Paste it wherever your group chats.' : null);
  };

  if (view === 'tickets') return <Tickets id={id} orgId={ws.organiserIds?.[0]} />;
  if (view === 'people') return <People id={id} door={door} />;
  if (view === 'whoin') return <WhoIn id={id} door={door} />;
  if (view === 'guests') return <div className="oa"><Head title="Guest list" back="Event" to={eventPath} /><R4GuestList seriesId={id} embedded /></div>;
  if (view === 'past') {
    const shown = past.nights.filter((n) => !n.cancelled);
    return (
      <div className="oa" data-testid="oa-past">
        <Head title="Past events" back="Event" to={eventPath} />
        <small className="oa-lab">{ws.series.name.toUpperCase()}</small>
        <small className="oa-lab">NEWEST FIRST</small>
        {past.loading && <KitLoading layout="list" onRetry={() => window.location.reload()} testId="oa-past-loading" />}
        {!past.loading && shown.length === 0 && <p className="oa-note">No past events yet. They show here after the night.</p>}
        {shown.map((n) => (
          <Li key={n.key} to={flags.organiserDash && n.occurrenceId ? P3_PATHS.whoCame(id, n.occurrenceId, 'event') : undefined}
            title={orgDay(n.date)} sub={n.cameIn != null && n.ticketsSold != null ? `${n.cameIn} came, ${n.ticketsSold} tickets` : undefined} end={flags.organiserDash ? MORE : undefined} />
        ))}
        {past.nights.length >= PAST_CAP && <p className="oa-note">Showing the newest {PAST_CAP}.</p>}
        <p className="oa-note">Cancelled events are left out.</p>
      </div>
    );
  }

  const day = nextDate ? orgDay(nextDate.occurrence_date) : null;
  const card = (lab: string | null, line: ReactNode, cls = '') => (
    <div className="oa-card" data-testid="oa-event-card">
      {lab && <small className={`oa-lab ${cls}`}>{lab}</small>}
      <b className="oa-big">{ws.series.name}</b>
      {line && <span>{line}</span>}
    </div>
  );
  const owner = page?.role === 'owner';
  return (
    <div className="oa" data-testid="oa-event" data-state={cancelled ? 'cancelled' : tonight ? 'tonight' : yesterday ? 'after' : nextDate ? 'next' : 'none'}>
      <Head title={ws.series.name} back="Events" to={P3_PATHS.home} />
      {cancelled && day ? card('CANCELLED', `${day} is off. Dancers see it as cancelled.`, 'oa-del')
        : tonight ? card(twoToday && localAsZTime(start) ? `TODAY, ${localAsZTime(start)}` : 'TODAY', d && typeof d.inCount === 'number' ? `${d.inCount} are in, ${d.totalCount} expected.` : place, 'oa-hot')
          : yesterday ? card('YESTERDAY', yesterday.cameIn != null ? `${yesterday.cameIn} came in` : null)
            : day ? card(`${soonest && !firstLive ? 'NEXT EVENT, ' : ''}${day.toUpperCase()}`, d ? `${d.totalCount} coming` : place)
              : card(null, 'No dates coming up. Edit the event to add one.')}
      {tonight && flags.organiserTicketing && <Link to={P3_PATHS.eventDoor(id)} className="oa-go" data-testid="oa-door">Check people in</Link>}
      {tonight && flags.organiserTicketing && d?.inCount !== 0 && <Link to={at('whoin')} className="oa-pill">See who is in</Link>}
      {!tonight && !cancelled && !yesterday && nextDate && (
        <button type="button" className={firstLive ? 'oa-go' : 'oa-pill'} disabled={!link || row?.lifecycle !== 'live'} onClick={() => void share()} data-testid="oa-share">Share this event</button>
      )}
      {!tonight && !cancelled && !yesterday && nextDate && !link && <p className="oa-note">{waiting ? 'Still loading this event\u2026' : 'It gets a link once it is live.'}</p>}
      {said && <p className="oa-note" role="status">{said}</p>}
      <RemovedToast />
      {owner && [...refunds].map(([occurrenceId, date]) => (
        <R4NightRefund key={occurrenceId} seriesId={id} occurrenceId={occurrenceId} date={date} look="app" named={!(cancelled && occurrenceId === nextDate?.id)} />
      ))}
      {cancelled && refunds.size > 0 && page && !owner && <p className="oa-note">Only the owner handles money.</p>}
      {refunds.size > 0 && !page && home.isError && (
        <div role="alert" data-testid="oa-home-error">
          <p className="oa-note">We could not check for refunds.</p>
          <button type="button" className="oa-pill" onClick={() => void home.refetch()}>Try again</button>
        </div>
      )}

      <Li to={P3_PATHS.eventEditor(id)} title="Edit" sub="Name, date, venue, photo" end={MORE} testId="oa-edit" />
      {!cancelled && flags.organiserTicketing && <Li to={at('tickets')} title="Tickets and prices" end={MORE} testId="oa-tickets" />}
      {flags.organiserTicketing && !bare && <Li to={at('people')} title="People coming" end={d ? d.totalCount : MORE} testId="oa-people" />}
      {!cancelled && flags.organiserTicketing && nextDate && hasRun && <Li to={at('guests')} title="Guest list" end={MORE} testId="oa-guests" />}
      {!cancelled && raffle && raffleRow && <Li to={P3_PATHS.eventRaffle(id)} title="Raffle" end={MORE} testId="oa-raffle" />}
      {!cancelled && !yesterday && !bare && nextDate && (plan
        ? <Li onClick={() => setCancel(true)} title="Cancel this night" end={MORE} testId="oa-cancel" />
        // One night of a repeating event is cancelled on that night's own screen.
        : flags.organiserEditorV2 && <Li to={P3_PATHS.eventNight(id, nextDate.id)} title="Cancel this night" end={MORE} testId="oa-cancel" />)}
      {!flags.organiserEditorV2 && <Li to={P3_PATHS.eventAll(id)} title="More settings" sub="Prices, repeats, status, organisers" end={MORE} testId="oa-more" />}
      {hasRun && <Li to={at('past')} title="Past events" end={MORE} testId="oa-past-row" />}
      {cancel && plan && (
        <R4CancelSheetV2 name={ws.series.name} plan={plan} sold={d?.totalCount ?? null} send={sendOnce} onClose={() => setCancel(false)}
          onDone={(done) => { setCancel(false); toast.show(done); }} />
      )}
      {toast.node}
    </div>
  );
}

type DoorRead = ReturnType<typeof useDoor>;

function DoorState({ door, title, id }: { door: DoorRead; title: string; id: string }) {
  return (
    <div className="oa">
      <Head title={title} back="Event" to={P3_PATHS.event(id)} />
      {door.isError ? <LoadError onRetry={() => void door.refetch()} />
        : door.isFetching ? <KitLoading layout="list" onRetry={() => void door.refetch()} testId="oa-door-loading" />
          // not_allowed = no ticket type of this page's on the event (a free night): there is a night.
          : <p className="oa-note">{door.data?.result === 'not_allowed' ? 'No tickets from your page on this event, so there is no list.' : 'No night coming up, so there is no list.'}</p>}
    </div>
  );
}

function People({ id, door }: { id: string; door: DoorRead }) {
  const [find, setFind] = useState('');
  const list = door.data?.result === 'ok' ? door.data : null;
  if (!list) return <DoorState door={door} title="People coming" id={id} />;
  const q = find.trim().toLowerCase();
  const shown = list.rows.filter((r) => !q || (r.firstName ?? GUEST).toLowerCase().includes(q));
  return (
    <div className="oa" data-testid="oa-people-list">
      <Head title="People coming" back="Event" to={P3_PATHS.event(id)} />
      <input className="oa-find" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a name" aria-label="Find a name" />
      {shown.map((r) => <Li key={r.ticketId} title={r.firstName ?? GUEST} end={r.typeName ?? ''} />)}
      {shown.length === 0 && <p className="oa-note">{q ? 'No name like that here.' : 'Nobody has a ticket yet. Share the event to sell some.'}</p>}
      {list.truncated && <p className="oa-note">Showing the first 500 tickets.</p>}
    </div>
  );
}

function WhoIn({ id, door }: { id: string; door: DoorRead }) {
  if (!door.data || door.data.result === 'not_allowed') return <DoorState door={door} title="Who is in" id={id} />;
  const m = whoIsInOf(door.data, { doorOnScreen: false });
  return (
    <div className="oa" data-testid="oa-whoin">
      <Head title="Who is in" back="Event" to={P3_PATHS.event(id)} />
      {m.big !== null && <div className="oa-card"><b className="oa-big">{m.big} {m.bigWord}</b>{m.under && <span>{m.under}</span>}</div>}
      {m.lists.map((l) => (
        <div key={l.testId} className="oa-card" style={{ textAlign: 'left', alignItems: 'flex-start' }}>
          <b>{l.title}</b><span>{l.people.length > 0 ? l.people.map((p) => p.name).join(', ') : l.empty}</span>
        </div>
      ))}
      {m.note && <p className="oa-note">{m.note}</p>}
      <Link to={P3_PATHS.eventDoor(id)} className="oa-go">Check people in</Link>
    </div>
  );
}

function Tickets({ id, orgId }: { id: string; orgId: string | undefined }) {
  const home = useP3Home();
  const org = organiserOfSeries(home.data, id)?.org;
  // Not in the home read: the event's own page, counts only.
  const q = useSeriesTypes(org?.id ?? (home.data ? orgId : undefined), id, seesMoney(org?.role));
  const homeFailed = !home.data && (home.isError || home.fetchStatus === 'paused');
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base = `${P3_PATHS.event(id)}/tickets`;
  const types = q.data ?? [];
  const onSale = types.filter((t) => t.status === 'on_sale');
  const stop = async () => {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const out = await setTicketStatuses(onSale.map((t) => t.id), 'paused');
      if (out.some((w) => w.lost)) setError(STOP_UNSURE);
      else if (out.some((w) => !w.ok)) setError(out.some((w) => w.saved) ? 'Some tickets are still on sale. Check the list.' : 'Could not stop sales. Nothing was changed. Try again.');
      setAsk(false);
    } catch {
      setError(STOP_UNSURE);
    } finally {
      await q.refetch();
      setBusy(false);
    }
  };
  return (
    <div className="oa" data-testid="oa-tickets-list">
      <Head title="Tickets and prices" back="Event" to={P3_PATHS.event(id)} />
      {homeFailed && <LoadError onRetry={() => void home.refetch()} />}
      {q.isError && !homeFailed && <LoadError onRetry={() => void q.refetch()} />}
      {q.isPending && !homeFailed && <KitLoading layout="list" onRetry={() => void q.refetch()} testId="oa-tickets-loading" />}
      {q.data && types.length === 0 && <p className="oa-note">No tickets yet. Add one to start selling.</p>}
      {types.map((t) => (
        <Li key={t.id} to={`${base}/${t.id}`} title={`${t.name}, ${formatPence(t.pricePence)}`} end={STATUS_LABEL[t.status]} />
      ))}
      {q.data && <Link to={`${base}/new`} className="oa-pill">+ Add a ticket</Link>}
      {onSale.length > 0 && !ask && <Li onClick={() => setAsk(true)} title="Stop selling tickets" end={MORE} testId="oa-stop" />}
      {ask && (
        <div className="oa-sheet">
          <small className="oa-lab">STOP SELLING TICKETS?</small>
          <p className="oa-note">Dancers cannot buy until you turn a ticket back on.</p>
          <button type="button" className="oa-pill oa-del" disabled={busy} onClick={() => void stop()} data-testid="oa-stop-yes">Yes, stop selling</button>
          <button type="button" className="oa-pill" disabled={busy} onClick={() => setAsk(false)}>Keep selling</button>
        </div>
      )}
      {error && <p className="oa-note oa-del" role="alert">{error}</p>}
      <Li to={base} title="Orders and all ticket settings" end={MORE} />
    </div>
  );
}

/**
 * One event. A draft or an archived event goes to today's editor address; an admin on a festival
 * keeps the festival page (`editor`, drawn here because that page rewrites the whole search).
 */
export function OrgEventScreen({ draft: editor }: { draft: ReactNode }) {
  const { isAdmin } = useIsAdmin();
  const { state } = useLocation();
  return (
    <WorkspaceGate>
      {(ws, place) => {
        const life = ws.series.lifecycle_status;
        if (life === 'archived' || (isAdmin && ws.series.format === 'festival')) return <>{editor}</>;
        if (life === 'draft') return <Navigate to={P3_PATHS.eventEditor(ws.series.id)} state={state} replace />;
        return <Screen key={ws.series.id} ws={ws} place={place} />;
      }}
    </WorkspaceGate>
  );
}

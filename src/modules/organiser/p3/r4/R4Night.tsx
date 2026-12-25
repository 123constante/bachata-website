import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { KEPT_BACK_STATE, cameBackForKept, dropKept, keptDraft } from '../onboarding/keptDraft';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { londonTodayKey } from '@/lib/londonDate';
import type { EventWorkspace } from '../../events/eventModel';
import { useSendOnce } from '../../shared/runCommands';
import { cancelPlan, eventPageOf } from '../data/eventPage';
import { repeatShapeOf } from '../data/dates';
import { repeatWords } from '../model/repeat';
import { fetchDoorNight } from '../dash/pastNights';
import { useP3RefLink } from '../data/useP3RefLink';
import { captionOf, nightLinkOf, shareText } from '../dash/shareLinks';
import { WorkspaceGate } from '../screens/EventPage';
import type { SendOnce } from '../screens/CancelEventSheet';
import type { Done } from '../screens/StatusSheet';
import { useToast } from '../screens/Toast';
import { P3_PATHS } from '../shell/paths';
import { useEventChoice } from './EventChoice';
import { nightsOfChoice } from './r4Nights';
import { useRowOnAnyPage } from './useRowOnAnyPage';
import { R4CancelSheetV2 } from './R4CancelSheetV2';
import { R4NightV2 } from './R4NightV2';
import { R4FestivalTop } from './R4FestivalTop';
import { refundNightsOf } from './r4RefundModel';
import { r4NightOf } from './r4NightModel';
import { fetchNightMoney, nightMoneyQueryKey } from './r4MoneyApi';
import { moneyQuietOf, moneyTileOf, nightMoneyOf } from './r4MoneyModel';

function Night({ ws, place }: { ws: EventWorkspace; place: string | null }) {
  const c = useEventChoice();
  const navigate = useNavigate();
  const today = c.today || londonTodayKey();
  const id = ws.series.id;
  const headliners = flags.festivalHeadliners && ws.series.format === 'festival';
  // A kept Details / Prices edit the gate refused: the checklist's "Back to your event" lands here under R4, so pass
  // it on to the screen that restores it, exactly as EventPage does (Details shows every field the draft carries).
  const { state: navState } = useLocation();
  const [kept] = useState(() => (cameBackForKept(navState) ? keptDraft(id) : null));
  useEffect(() => {
    if (!kept) return;
    if (kept.screen === 'repeat') dropKept(id);
    else navigate(kept.screen === 'details' ? P3_PATHS.eventDetails(id) : P3_PATHS.eventPrices(id), { replace: true, state: KEPT_BACK_STATE });
  }, [kept, id, navigate]);
  // The event may belong to a page that is not the selected one: everything page-bound uses its own page.
  const { row, page, waiting } = useRowOnAnyPage(id);
  const refLink = useP3RefLink(page?.id);
  // Festival top (flags organiserMatchEventPage + organiserLookNight): one date row, its date is the first day.
  const festival = flags.organiserMatchEventPage && ws.series.format === 'festival';
  const festivalFirst = festival ? [...ws.dates].map((d) => d.occurrence_date).sort()[0] ?? null : null;
  const shape = repeatShapeOf(ws);
  const v = eventPageOf(ws, today);
  const plan = cancelPlan(ws, today);
  const draft = row?.lifecycle === 'draft';
  const nightOn = !!row?.next && row.next.status !== 'cancelled' && !draft;
  // R4 cancel refund (flag): recent cancelled nights with paid orders get a refund block. The door list needs no
  // hiding: the server's door night is always a scheduled one (_ticket_door_night_at_v1), never a cancelled night.
  const refundNights = refundNightsOf(flags.organiserTicketing && flags.organiserCancelRefund, ws.dates, today);
  const doorRead = useQuery({
    queryKey: ['r4-door', id],
    queryFn: () => fetchDoorNight(id, null),
    enabled: flags.organiserTicketing && nightOn,
    retry: false,
  });
  const door = doorRead.data?.result === 'ok' ? { sold: doorRead.data.totalCount, cameIn: doorRead.data.inCount } : null;
  const { user } = useAuth();
  const moneyRead = useQuery({
    queryKey: nightMoneyQueryKey(user?.id ?? null, id),
    queryFn: () => fetchNightMoney(id),
    enabled: flags.organiserTicketing && !!user?.id && !!row?.next && row.next.status !== 'cancelled',
    staleTime: 60_000,
    retry: 1,
  });
  const nightMoney = nightMoneyOf(moneyRead.data, { date: row?.next?.date ?? null });
  const moneyTile = moneyTileOf(nightMoney);
  const moneyQuiet = moneyQuietOf(nightMoney);
  const m = r4NightOf({
    row, name: ws.series.name, place,
    repeatWords: shape.from === 'once' ? null : repeatWords(shape, today),
    door, cancellable: !!plan,
  });
  const raffleNight = row ? nightsOfChoice({ event: row, today, page })[0] ?? null : null;
  const [cancel, setCancel] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const toast = useToast(id, ws.series.version);
  const once = useSendOnce(id);
  const sendOnce: SendOnce = (command, key) => once(command, ws.series.version, key);
  const plainLink = typeof window === 'undefined' || !row ? null : nightLinkOf(window.location.origin, row.publicEventRef);
  const link = plainLink ? refLink(plainLink) : null;
  const share = async () => {
    if (!link) return;
    setSaid(null);
    const out = await shareText(m.title, captionOf(m.title, m.when ?? '', link), link);
    setSaid(out === 'copied' ? 'Link copied. Paste it wherever your group chats.' : null);
  };
  const shareWhy = !link ? (waiting ? 'Still loading this event\u2026' : 'It gets a link once it is live.') : v.status.key === 'live' ? null : 'Only a live event can be shared.';

  // Every hook is above, so hook order is stable.
  const done = (d: Done) => {
    setCancel(false);
    if (d.removed) navigate(P3_PATHS.events, { state: { p3Toast: d.text } });
    else toast.show(d);
  };
  return (
    <R4NightV2 id={id} m={m} door={door} today={today} nightOn={nightOn} nightDate={m.nightDate}
      ticketing={flags.organiserTicketing} moneyTile={moneyTile} moneyQuiet={moneyQuiet} doorError={doorRead.isError} moneyError={moneyRead.isError}
      onMoneyRetry={() => void moneyRead.refetch()} refundNights={refundNights} raffleNight={raffleNight}
      onRaffleOpen={() => navigate(P3_PATHS.eventRaffle(id))} shareWhy={shareWhy} said={said} onShare={() => void share()}
      cancelOpen={cancel} onCancelOpen={() => setCancel(true)}
      cancelSheet={plan && <R4CancelSheetV2 name={m.title} plan={plan} sold={door?.sold ?? null} send={sendOnce} onClose={() => setCancel(false)} onDone={done} />}
      toast={toast.node} headliners={headliners}
      festivalTop={festival && festivalFirst ? <R4FestivalTop ws={ws} firstDay={festivalFirst} ticketing={flags.organiserTicketing} headliners={headliners} sheetLink={link} cancelledNight={!!row?.next && row.next.status === 'cancelled'} /> : undefined} />
  );
}

/** Board R4Night (flag organiserR4): one night in focus. Reads the event workspace, home_v1, the door list and the raffle read. */
export function R4Night() {
  return <WorkspaceGate>{(ws, place) => <Night ws={ws} place={place} />}</WorkspaceGate>;
}

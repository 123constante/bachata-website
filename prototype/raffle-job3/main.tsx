// MOCKUP ONLY (never in the live build): the real raffle screens with made-up data, one per ?case=. Nothing is saved.
import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/organiser/p3/theme/p3.css';
import '@/modules/organiser/p3/r4/r4.css';
import { Toaster } from 'sonner';
import { CityProvider } from '@/contexts/CityContext';
import { AppChrome } from '@/components/AppChrome';
import { AuthProvider } from '@/hooks/useAuth';
import { SearchProvider } from '@/components/search/SearchProvider';
import { TooltipProvider } from '@/components/ui/tooltip';
import RaffleRedesignA from '@/components/raffles/RaffleRedesignA';
import { RaffleEntryDialog } from '@/modules/event-page/bento/modals/RaffleEntryDialog';
import { SeriesSwitchCard } from '@/modules/organiser/p3/events/raffle/RaffleParts';
import { raffleNightsQueryKey } from '@/modules/organiser/p3/events/raffle/raffleApi';
import { R4RaffleBodyV2, R4RaffleFrameV2, R4RaffleNights, R4RaffleNoteV2 } from '@/modules/organiser/p3/r4/R4RaffleV2';
import { r4RaffleOf } from '@/modules/organiser/p3/r4/r4RaffleModel';
import { shortDay } from '@/modules/organiser/p3/r4/r4EventsModel';
import { PastDateSheet } from '@/modules/organiser/p3/r4/PastSheets';
import { CantCome } from '@/modules/dancer-app/screens/home/raffleNightCards';
import { londonTodayKey } from '@/lib/londonDate';
import * as D from './data';

const name = new URLSearchParams(location.search).get('case') || 'list-many';
const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, refetchOnMount: false, refetchOnWindowFocus: false } } });
qc.setQueryData(['raffle-board'], D.BOARD);
// "Nothing to lose": the switch saves, so answer the save and the re-read here.
if (name === 'switch-nothing') {
  window.fetch = async (url) => new Response(JSON.stringify(String(url).includes('series_set') ? { ok: true } : { ok: true, series_id: D.SERIES, can_edit: true, role: 'owner', series_raffle_enabled: false, nights: D.EMPTY_NIGHTS }), { headers: { 'content-type': 'application/json' } });
}

/** Taps the real controls so the case opens in its state. */
function Tap({ ids }: { ids: string[] }) {
  useEffect(() => {
    let i = 0;
    const t = setInterval(() => {
      const el = document.querySelector<HTMLButtonElement>(ids[i]);
      if (el && !el.disabled) { el.click(); if (++i === ids.length) clearInterval(t); }
    }, 250);
    return () => clearInterval(t);
  }, [ids]);
  return null;
}

const Organiser = ({ children }: { children: React.ReactNode }) => (
  <div className="p3-theme r4-look" data-theme="light" style={{ minHeight: 0 }}><main className="r4-main p3-main">{children}</main></div>
);

function Raffle({ nights, stayOn, over }: { nights: object[]; stayOn?: string[]; over?: Record<string, unknown> }) {
  const r = D.read(nights, over);
  if (r.kind !== 'ok') return null;
  qc.setQueryData(raffleNightsQueryKey(D.SERIES), r);
  const next = r.read.nights[0] ?? null;
  const m = r4RaffleOf(true, next, r.read);
  return (
    <Organiser>
      <R4RaffleFrameV2 id={D.SERIES} name={D.PARTY} switchCard={<SeriesSwitchCard seriesId={D.SERIES} stayOn={stayOn} />} when={next ? `${D.PARTY}, ${shortDay(next.date)}` : null}>
        {m.kind === 'night' ? <R4RaffleBodyV2 m={m} onAction={() => {}} />
          : <R4RaffleNoteV2 testId="r4-raffle-nonight">There is no night coming up, so there is no raffle to show.</R4RaffleNoteV2>}
        <R4RaffleNights nights={r.read.nights} today={londonTodayKey()} v2 />
      </R4RaffleFrameV2>
    </Organiser>
  );
}

function Past({ came, running }: { came: string | null; running?: boolean }) {
  qc.setQueryData(raffleNightsQueryKey(D.SERIES), D.read(D.pastNights(came)));
  qc.setQueryData(['organiser-past-night-count', D.SERIES, D.PAST_OCC], { ticketsSold: 58, cameIn: 41 });
  return <Organiser><div /><PastDateSheet d={{ seriesId: D.SERIES, date: D.PAST_DATE, occ: D.PAST_OCC, running }} onClose={() => {}} /></Organiser>;
}

const SWITCH = '[data-testid="raffle-series-switch"]';
const OFF = '[data-testid="raffle-series-ask"] button';
const CASES: Record<string, () => React.ReactNode> = {
  'list-none': () => <Raffle nights={D.LISTS.none} />,
  'list-one': () => <Raffle nights={D.LISTS.one} />,
  'list-many': () => <Raffle nights={D.LISTS.many} />,
  'list-cancelled': () => <Raffle nights={D.LISTS.cancelled} />,
  'switch-ask': () => <><Raffle nights={D.WAITING} /><Tap ids={[SWITCH]} /></>,
  'switch-locked-winner': () => <Raffle nights={D.LOCKED_WINNER} />,
  'switch-admin': () => <Raffle nights={D.WAITING} over={{ series_raffle_locked: true }} />,
  'switch-hand-set': () => <><Raffle nights={D.WAITING} stayOn={D.HAND_SET} /><Tap ids={[SWITCH]} /></>,
  // The made-up server address cannot be reached, so this is the real failed-save path.
  'switch-failed': () => <><Raffle nights={D.WAITING} /><Tap ids={[SWITCH, OFF]} /></>,
  'switch-nothing': () => <><Raffle nights={D.EMPTY_NIGHTS} /><Tap ids={[SWITCH]} /></>,
  'unreachable-sheet': () => <RaffleEntryDialog open onOpenChange={() => {}} consentVersion={null} onSubmitted={() => {}} unreachable />,
  'unreachable-raffles': () => <RaffleRedesignA unreachable />,
  'cantcome-unsure': () => <CantCome night="Fri 8 January" title={D.PARTY} failed="unsure" onYes={() => {}} onKeep={() => {}} />,
  'past-running': () => <Past came={null} running />,
  'past-noshow': () => <Past came="no" />,
};

const PATHS: Record<string, string> = { 'unreachable-sheet': '/event/drawing', 'unreachable-raffles': '/raffles', 'cantcome-unsure': '/dashboard/cant-come' };

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={qc}>
    <AuthProvider>
      <TooltipProvider>
        {/* The real site header and footer, chosen by AppChrome from the screen's own address. */}
        <MemoryRouter initialEntries={[PATHS[name] ?? '/organiser/events/drawing/raffle']}>
          <CityProvider>
            <SearchProvider>
              <AppChrome>{(CASES[name] ?? CASES['list-many'])()}</AppChrome>
              <Toaster />
            </SearchProvider>
          </CityProvider>
        </MemoryRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>,
);

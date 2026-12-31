import { Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation, useParams, useSearchParams, type Params } from 'react-router-dom';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { R4Home, R4Shell } from '@/lib/homeChunks';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { useNoindexMeta } from '@/hooks/useNoindexMeta';
import { flags } from '@/lib/featureFlags';
import { cameBackForKept } from '../onboarding/keptDraft';
import { useP3Home } from '../data/useP3Data';
import { organiserOfSeries } from '../tickets/data';
import { TimedProfileLoading } from '@/components/profile-loading/ProfileLoading';
import '../theme';
import { P3PushedSurface, P3YouSurface } from '../you/surface';
import { youGetPaidRoute } from './youTickets';
import { P3_BASE, P3_PATHS, isEditorSearch } from './paths';
import { P3RouteBoundary, type P3RouteBack, type P3RouteFrame } from './P3RouteBoundary';

// Organiser Round 4 is the only organiser UI: white + orange shell and screens, lazy so none lands in the app's first load.
const OrgEventScreen = lazyWithRetry(() => import('../app/OrgEventScreen').then((m) => ({ default: m.OrgEventScreen })));
const OrgDraftScreen = lazyWithRetry(() => import('../app/OrgDraftScreen').then((m) => ({ default: m.OrgDraftScreen })));
const OrgMoneyScreen = lazyWithRetry(() => import('../app/OrgMoneyScreen').then((m) => ({ default: m.OrgMoneyScreen })));
const OrgRefundsScreen = lazyWithRetry(() => import('../app/OrgRefundsScreen').then((m) => ({ default: m.OrgRefundsScreen })));
const OrgMoreScreen = lazyWithRetry(() => import('../app/OrgMoreScreen').then((m) => ({ default: m.OrgMoreScreen })));
const OrgTeamScreen = lazyWithRetry(() => import('../app/OrgTeamScreen').then((m) => ({ default: m.OrgTeamScreen })));
const OrgAddScreen = lazyWithRetry(() => import('../app/OrgAddScreen').then((m) => ({ default: m.OrgAddScreen })));
const R4Night = lazyWithRetry(() => import('../r4/R4Night').then((m) => ({ default: m.R4Night })));
const R4EditNight = lazyWithRetry(() => import('../r4/R4EditNight').then((m) => ({ default: m.R4EditNight })));
const R4Raffle = lazyWithRetry(() => import('../r4/R4Raffle').then((m) => ({ default: m.R4Raffle })));
const R4Tickets = lazyWithRetry(() => import('../r4/R4Tickets').then((m) => ({ default: m.R4Tickets })));
const R4Team = lazyWithRetry(() => import('../r4/R4Team').then((m) => ({ default: m.R4Team })));
const R4Compare = lazyWithRetry(() => import('../r4/R4Compare').then((m) => ({ default: m.R4Compare })));
const R4DoorInvite = lazyWithRetry(() => import('../r4/R4DoorInvite').then((m) => ({ default: m.R4DoorInvite })));
// Editor v2 S1 (flag organiserEditorV2): the gate and the night screen load on their own, never on first load.
const R4EditorGate = lazyWithRetry(() => import('../v2/EditorGate').then((m) => ({ default: m.R4EditorGate })));
const TicketList = lazyWithRetry(() => import('../tickets3/TicketList').then((m) => ({ default: m.TicketList })));
const TicketEditor = lazyWithRetry(() => import('../tickets3/TicketEditor').then((m) => ({ default: m.TicketEditor })));
// Flag organiserMatchFixtures: test page for the flag-on Home, one case per ?case=. Not in the build's route table when off.
const HomeFixture = lazyWithRetry(() => import('../r4/__fixtures__/homeFixture'));
const EventsFixture = lazyWithRetry(() => import('../r4/__fixtures__/eventsFixture'));
const EventFixture = lazyWithRetry(() => import('../r4/__fixtures__/eventFixture'));
const inSuspense = (el: ReactNode) => <Suspense fallback={null}>{el}</Suspense>;

// The You hub and the R1 screens it pushes: lazy, as in OrganiserRoutes. Static imports here put
// every one of their chunks in AnimatedRoutes' preload list for this area, which /app/* loads first.
// One event's page and All dates load on their own too, as W3a's edit screens do (PR #1082).
const EventPage = lazyWithRetry(() => import('../screens/EventPage').then((m) => ({ default: m.EventPage })));
const AllDatesScreen = lazyWithRetry(() => import('../screens/AllDatesScreen').then((m) => ({ default: m.AllDatesScreen })));
const TeachAgainFlow = lazyWithRetry(() => import('../new/course/nextrun/TeachAgainFlow').then((m) => ({ default: m.TeachAgainFlow })));
const TeamFlow = lazyWithRetry(() => import('../../team/TeamFlow'));
const HandoverFlow = lazyWithRetry(() => import('../../flows/handover'));
const SwitchPage = lazyWithRetry(() => import('../../switch'));
const WelcomePage = lazyWithRetry(() => import('../../switch/Welcome'));
const PageScreen = lazyWithRetry(() => import('../../page'));
const Done = lazyWithRetry(() => import('../../flows/Done'));
const AddPageScreen = lazyWithRetry(() => import('../you/AddPageScreen'));
// p3-create slice 1: P3's own New event (kind, page, form), lazy so none of it lands on /app's first load.
const CreateFlow = lazyWithRetry(() => import('../new/CreateFlow'));
// p3-shell-exits: More (Account), Help and an event's Organisers, in P3's frame.
const MorePage = lazyWithRetry(() => import('../../more'));
const HelpPage = lazyWithRetry(() => import('../../more/help'));
const SeriesOrganisers = lazyWithRetry(() => import('../../events/SeriesOrganisers'));
// W4b build 2: the onboarding person screens draw their own full-screen shell (no tab bar), lazy like the rest.
const PersonFlow = lazyWithRetry(() => import('../onboarding/PersonFlow'));
// flags.organiserDoor: Welcome opens the front door for a person with no page. Its own chunk, only while the switch is on.
const StartEntrance = flags.organiserDoor ? lazyWithRetry(() => import('./StartEntrance')) : null;
const OnboardingFlow = lazyWithRetry(() => import('../onboarding/OnboardingFlow'));
// W3a's edit screens load on their own (PR #1082 r1 #8): their shared modules stay out of the list of
// chunks the app's route table names for the P3 area, which /app's first load carries.
const DetailsScreen = lazyWithRetry(() => import('../screens/DetailsScreen').then((m) => ({ default: m.DetailsScreen })));
const FestivalNewScreen = lazyWithRetry(() => import('../festival/FestivalNewScreen').then((m) => ({ default: m.FestivalNewScreen })));
const HeadlinersScreen = lazyWithRetry(() => import('../screens/HeadlinersScreen').then((m) => ({ default: m.HeadlinersScreen })));
const PricesScreen = lazyWithRetry(() => import('../screens/PricesScreen').then((m) => ({ default: m.PricesScreen })));
const HistoryScreen = lazyWithRetry(() => import('../screens/HistoryScreen').then((m) => ({ default: m.HistoryScreen })));
// Slice 3 (organiserDash): the read-only Who is in / Who came sheets, pushed (no tab bar).
const WhoIsInRoute = lazyWithRetry(() => import('../sheets/WhoSheets').then((m) => ({ default: m.WhoIsInRoute })));
const WhoCameRoute = lazyWithRetry(() => import('../sheets/WhoSheets').then((m) => ({ default: m.WhoCameRoute })));
// The door scanner (ticketing) loads on its own; its QR reader fallback (jsQR) loads only from inside it.
const GetPaidStart = lazyWithRetry(() => import('../tickets/GetPaid').then((m) => ({ default: m.GetPaidStart })));
const DoorScreen = lazyWithRetry(() => import('../door/DoorScreen').then((m) => ({ default: m.DoorScreen })));

// p3-prefix-d D2: every lazy screen sits in a boundary, so a chunk that will not load shows a
// message, Try again and a way back instead of a blank screen. `back` is where that link goes.
const toEvent = (p: Readonly<Params>) => ({ to: P3_PATHS.event(p.seriesId ?? ''), label: 'Event' });
const toEvents = () => ({ to: P3_PATHS.events, label: 'Events' });
const toYou = () => ({ to: P3_PATHS.you, label: 'More' });
const toHome = () => ({ to: P3_PATHS.home, label: 'Home' });
/**
 * The interim bridge's URLs (#1202: R1's New event steps in P3's frame). They redirect now: the
 * first two to P3's New event (the page kept), any step of a draft to that draft's event page
 * (review r1 F6: `new/:seriesId/*`, not only the four R1 steps, so none falls to Home).
 */
const NEW_STEPS = ['new/what', 'new/name', 'new/:seriesId/*'] as const;

function OldNewStep() {
  const { seriesId } = useParams();
  const [params] = useSearchParams();
  // review 1 F9 / F10: the format and the page ride along (a named page is not asked again)
  return <Navigate to={seriesId ? P3_PATHS.event(seriesId) : P3_PATHS.createForFormat(params.get('format'), params.get('o'))} replace />;
}
/** Editor v2: the old edit and night URLs become the one editor page (the night id rides in ?night=). */
export function ToEditor() {
  const { seriesId, occurrenceId } = useParams();
  const [params] = useSearchParams();
  const keepOpen = flags.organiserHomeClassesWeek && !!occurrenceId && params.get('open') === 'when';
  const q = occurrenceId ? `?night=${encodeURIComponent(occurrenceId)}${keepOpen ? '&open=when' : ''}` : '?edit=1';
  return <Navigate to={`${P3_PATHS.event(seriesId ?? '')}${q}`} replace />;
}
/** Old addresses keep working: the Events tab moved to the area's front page (words in router state ride along). */
function ToEvents() {
  const { search, state } = useLocation();
  return <Navigate to={`${P3_PATHS.home}${search}`} state={state} replace />;
}

/**
 * events/:seriesId is the event screen. With ?edit / ?night / ?open / ?fix it is today's editor
 * (flag organiserEditorV2). A draft, and an event just saved or removed, stay with the editor too.
 */
function EventRoute() {
  const { search, state } = useLocation();
  const today = flags.organiserEditorV2 ? <R4EditorGate fallback={<R4Night />} /> : <R4Night />;
  // Back from the go-live checklist with a kept edit: the editor restores it.
  const home = useP3Home();
  const { seriesId = '' } = useParams();
  // The editor's own sheets rewrite the search: mark the address so it stays the editor's.
  const q = new URLSearchParams(search);
  if (isEditorSearch(search) && !q.has('edit')) { q.set('edit', '1'); return <Navigate to={`${P3_PATHS.event(seriesId)}?${q}`} state={state} replace />; }
  // Not on any of this person's pages (platform admin): today's screen, as before.
  const notMine = !!home.data && !organiserOfSeries(home.data, seriesId);
  return isEditorSearch(search) || cameBackForKept(state) || notMine ? today : <OrgEventScreen draft={today} />;
}
function lazyScreen(el: ReactNode, frame: P3RouteFrame, back: (p: Readonly<Params>) => P3RouteBack) {
  return <P3RouteBoundary frame={frame} back={back}><Suspense fallback={null}>{el}</Suspense></P3RouteBoundary>;
}

/**
 * The P3 organiser area (lazy chunk, mounted by AnimatedRoutes ONLY while
 * flags.organiserP3 and flags.organiserSelfServe are on). W1: Home, Events and Stats read screens; W2a: one event's page and its Status sheet; W2b: its date sheets and All dates; W4a: the You hub and the screens it pushes (Team, Switch page, Organiser page, Welcome), the R1 screens in P3's frame.
 */
/** Full screen (fixed), so it looks the same alone and inside the frame. */
const HOME_LOADING = <TimedProfileLoading shape="organiser" />;

function P3Shell() {
  // Home only: the loading screen the Profile button draws, while the frame's code loads.
  const onHome = useLocation().pathname.replace(/\/$/, '') === P3_PATHS.home;
  return <Suspense fallback={onHome ? HOME_LOADING : null}><R4Shell /></Suspense>;
}

export default function P3Routes() {
  useNoindexMeta(true);
  const { pathname } = useLocation();
  if (flags.organiserMatchFixtures && pathname.replace(/\/$/, '') === `${P3_BASE}/fixture/home`) return inSuspense(<HomeFixture />);
  if (flags.organiserMatchFixtures && pathname.replace(/\/$/, '') === `${P3_BASE}/fixture/events`) return inSuspense(<EventsFixture />);
  if (flags.organiserMatchFixtures && pathname.replace(/\/$/, '') === `${P3_BASE}/fixture/event`) return inSuspense(<EventFixture />);
  // Outside AuthGuard: signed out, the front door asks for the email itself.
  if (StartEntrance && pathname.replace(/\/$/, '').toLowerCase() === P3_PATHS.start) {
    return lazyScreen(<StartEntrance><AuthGuard><OnboardingFlow /></AuthGuard></StartEntrance>, 'own', toHome);
  }
  return (
    <AuthGuard>
      <Routes>
        <Route path="you/details" element={lazyScreen(<PersonFlow />, 'own', toYou)} />
        <Route path="start" element={lazyScreen(<OnboardingFlow />, 'own', toHome)} />
        {flags.organiserTicketing && <Route path="get-paid" element={lazyScreen(<GetPaidStart />, 'own', toHome)} />}
        {flags.organiserTicketing && <Route path="events/:seriesId/door" element={lazyScreen(<DoorScreen r4 />, 'own', toEvent)} />}
        <Route element={<P3Shell />}>
          <Route index element={<Suspense fallback={HOME_LOADING}><R4Home /></Suspense>} />
          <Route path="events" element={<ToEvents />} />
          <Route path="money" element={lazyScreen(<OrgMoneyScreen />, 'tab', toEvents)} />
          <Route path="refunds" element={lazyScreen(<OrgRefundsScreen />, 'tab', toEvents)} />
          <Route path="tickets" element={inSuspense(<R4Tickets />)} />
          <Route path="events/:seriesId" element={lazyScreen(<EventRoute />, 'tab', toEvents)} />
          <Route path="events/:seriesId/draft" element={lazyScreen(<OrgDraftScreen />, 'tab', toEvents)} />
          <Route path="events/:seriesId/all" element={lazyScreen(<EventPage />, 'tab', toEvent)} />
          <Route path="events/:seriesId/edit" element={flags.organiserEditorV2 ? lazyScreen(<R4EditorGate editor={<ToEditor />} fallback={<R4EditNight />} />, 'tab', toEvent) : lazyScreen(<R4EditNight />, 'tab', toEvent)} />
          <Route path="events/:seriesId/tickets" element={lazyScreen(<TicketList />, 'tab', toEvent)} />
          <Route path="events/:seriesId/tickets/new" element={lazyScreen(<TicketEditor />, 'tab', toEvent)} />
          <Route path="events/:seriesId/tickets/:ticketId" element={lazyScreen(<TicketEditor />, 'tab', toEvent)} />
          {flags.organiserEditorV2 && <Route path="events/:seriesId/night/:occurrenceId" element={<ToEditor />} />}
          <Route path="events/:seriesId/raffle" element={lazyScreen(<R4Raffle />, 'tab', toEvent)} />
          <Route path="events/:seriesId/dates" element={lazyScreen(<AllDatesScreen />, 'tab', toEvent)} />
          <Route path="events/:seriesId/again" element={lazyScreen(<TeachAgainFlow />, 'tab', toEvent)} />
          <Route path="events/:seriesId/details" element={lazyScreen(<DetailsScreen />, 'tab', toEvent)} />
          {flags.festivalHeadliners && <Route path="events/:seriesId/headliners" element={lazyScreen(<HeadlinersScreen />, 'tab', toEvent)} />}
          <Route path="events/:seriesId/prices" element={lazyScreen(<PricesScreen />, 'tab', toEvent)} />
          <Route path="events/:seriesId/history" element={lazyScreen(<HistoryScreen />, 'tab', toEvent)} />
          <Route path="events/:seriesId/organisers" element={<P3PushedSurface back={toEvent}><SeriesOrganisers /></P3PushedSurface>} />
          <Route path="create" element={<P3PushedSurface back={toEvents}><CreateFlow /></P3PushedSurface>} />
          {flags.organiserEditorV2 && <Route path="create/festival" element={lazyScreen(<FestivalNewScreen />, 'tab', toEvents)} />}
          {NEW_STEPS.map((step) => <Route key={step} path={step} element={<OldNewStep />} />)}
          {flags.organiserDash && <Route path="compare" element={inSuspense(<R4Compare />)} />}
          {flags.organiserDash && <Route path="events/:seriesId/in" element={<P3PushedSurface back={toEvent}><WhoIsInRoute home={toHome()} /></P3PushedSurface>} />}
          {flags.organiserDash && <Route path="events/:seriesId/came/:occurrenceId" element={<P3PushedSurface back={toEvent}><WhoCameRoute home={toHome()} /></P3PushedSurface>} />}
          <Route path="you" element={<P3YouSurface />}>
            <Route index element={<OrgMoreScreen />} />
            <Route path="switch" element={<SwitchPage />} />
            <Route path="welcome" element={<WelcomePage />} />
            <Route path="page" element={<PageScreen />} />
            <Route path="team" element={<OrgTeamScreen />} />
            <Route path="team/all" element={inSuspense(<R4Team />)} />
            <Route path="team/door-invite" element={inSuspense(<R4DoorInvite />)} />
            <Route path="team/add" element={<OrgAddScreen />} />
            <Route path="team/:userId" element={<TeamFlow step="person" />} />
            <Route path="handover" element={<HandoverFlow step="to" />} />
            <Route path="handover/:userId" element={<HandoverFlow step="confirm" />} />
            <Route path="done" element={<Done />} />
            <Route path="add" element={<AddPageScreen />} />
            <Route path="account" element={<MorePage />} />
            <Route path="help" element={<HelpPage />} />
          </Route>
          {youGetPaidRoute()}
          <Route path="*" element={<Navigate to={P3_PATHS.home} replace />} />
        </Route>
      </Routes>
    </AuthGuard>
  );
}

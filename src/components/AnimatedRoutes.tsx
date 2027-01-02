import { HoldForMoreQuestions } from "@/modules/setup-profile/HoldForMoreQuestions";
import { loadFinishProfile } from "@/lib/finishProfileChunk";
import { Suspense, useEffect, useState } from "react";
import { Routes, Route, useLocation, Navigate, useParams } from "react-router-dom";
import { LegacyAccountRedirect } from "@/modules/organiser/shell/LegacyRedirect";
import { AnimatePresence } from "framer-motion";
import { PageTransition } from "@/components/PageTransition";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Skeleton } from "@/components/ui/skeleton";
import ComingSoonGate from "@/components/ComingSoonGate";
import { flags } from "@/lib/featureFlags";
import { buildCityPath } from "@/lib/cityPath";
import { isRealCitySlug } from "@/lib/cityValidity";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { lazyWithRetry } from "@/lib/lazyWithRetry";
import { DancerApp, OrganiserArea, OrganiserP3Area } from "@/lib/homeChunks";
// The dancer area (/app/*): ONE lazy chunk, dancer-app. RedirectIfAllowed is the
// small eager wrapper around three of today's account pages: it makes its gate
// request only for a signed-in visitor and loads its organiser check lazily.
import { RedirectIfAllowed } from "@/modules/dancer-app/gate/RedirectIfAllowed";

// --- Landing page: lazy-loaded here (along with all other pages) ---
const Parties = lazyWithRetry(() => import("../pages/Parties"));
const Classes = lazyWithRetry(() => import("../pages/Classes"));
const Discounts = lazyWithRetry(() => import("../pages/Discounts"));
const Tonight = lazyWithRetry(() => import("../pages/Tonight"));
const CityMap = lazyWithRetry(() => import("../pages/CityMap"));
// EventPage + FestivalHub are framework routes now (app/routes/event.tsx,
// festivals.tsx) — no longer referenced from the catchall tree.
const Videographers = lazyWithRetry(() => import("../pages/Videographers"));
const Dancers = lazyWithRetry(() => import("../pages/Dancers"));
const Teachers = lazyWithRetry(() => import("../pages/Teachers"));
// Lazy, not static: the app shell's first-load graph (perf-budgets.json) has no room for it.
const TeachersCityRedirect = lazyWithRetry(() => import("@/modules/teachers-directory/TeachersCityRedirect"));
const DJs = lazyWithRetry(() => import("../pages/DJs"));
// DancerProfile, TeacherProfile, DJProfile are framework routes now
// (app/routes/{dancers,teachers,djs}.tsx).
const Venues = lazyWithRetry(() => import("../pages/Venues"));
const Organisers = lazyWithRetry(() => import("../pages/Organisers"));
// OrganiserProfile is a framework route now (app/routes/organiser.tsx).
const SearchResults = lazyWithRetry(() => import("../pages/SearchResults"));
const Vendors = lazyWithRetry(() => import("../pages/Vendors"));
const VendorDetail = lazyWithRetry(() => import("../pages/VendorDetail"));
const Raffles = lazyWithRetry(() => import("../pages/Raffles"));
const Auth = lazyWithRetry(() => import("../pages/Auth"));
const RaffleWin = lazyWithRetry(() => import("../pages/RaffleWin"));
const RaffleGift = lazyWithRetry(() => import("../pages/RaffleGift"));
// "I can't come" (raffle after a win): its own lazy chunk.
const RaffleCantCome = lazyWithRetry(() => import("@/modules/dancer-app/screens/home/RaffleCantCome"));
const ClassJoinPage = lazyWithRetry(() => import("@/modules/class-join/ClassJoinPage"));
const TeacherClaimPage = lazyWithRetry(() => import("@/modules/class-join/TeacherClaimPage"));
// The P3 organiser area (mockup C3): its own lazy chunk, mounted only while flags.organiserP3 is on.
// `@__PURE__`: with the flag off (prod today) the route folds away and rollup drops this dead
// import too, about 0.35 KB gz off the chunk every catchall route loads first. The other
// flag-gated lazies here were measured the same way and left alone: dropping them re-cuts
// /event's chunks (Raffles) or saves under 20 B.
// Organiser ticketing (S3): its own lazy chunk, mounted only while flags.organiserTicketing is on.
const LegacyTicketsRedirect = lazyWithRetry(() => import("@/modules/organiser/tickets/LegacyTicketsRedirect"));
// The person areas (AREA_PATHS): Your areas, teacher, DJ. One lazy chunk; its AuthGuard lives inside it.
const AreaRoutes = lazyWithRetry(() => import("@/modules/areas/home/AreaRoutes"));
// Admin organiser access and the invite landing: lazy chunks, no weight on the public first load.
const AdminOrganisers = lazyWithRetry(() => import("@/modules/admin-organisers/AdminOrganisersPage"));
const AdminFrontDoor = lazyWithRetry(() => import("@/modules/admin-organisers/FrontDoorPage"));
const AmbassadorQueue = lazyWithRetry(() => import("@/modules/ambassador/AmbassadorQueuePage"));
const FlyerInbox = lazyWithRetry(() => import("@/modules/organiser/flyer-inbox/InboxPage"));
const InviteRedeem = lazyWithRetry(() => import("@/modules/admin-organisers/InviteRedeemPage"));
const AdminTeachersUnclaimed = lazyWithRetry(() => import("@/modules/teacher-claim/AdminTeachersUnclaimedPage"));
const TeacherLinkClaim = lazyWithRetry(() => import("@/modules/teacher-claim/TeacherLinkClaimPage"));
const PersonLink = lazyWithRetry(() => import("@/modules/teacher-claim/PersonLinkPage"));
const ClaimLink = lazyWithRetry(() => import("@/modules/organiser/claim-link/ClaimLinkPage"));
const SelfSignup = lazyWithRetry(() => import("@/modules/organiser/self-signup/SelfSignupPage"));
// The organiser front door (flags.organiserDoor): its own lazy chunk, loaded only while the switch is on.
const OrganiserDoor = /* @__PURE__ */ lazyWithRetry(() => import("@/modules/organiser/doors/DoorPage"));
/** The front door's switch: one address opens the other, query and hash kept. Paths = ADD_EVENTS_PATH and
    START_ORGANISER_PATH (lib/accountRouting; a test pins them together). */
function DoorRedirect({ to }: { to: "/add-events" | "/start-organiser" }) {
  const { search, hash } = useLocation();
  return <Navigate to={`${to}${search}${hash}`} replace />;
}
// Course for everyone (flags.courseEveryone): its own lazy chunk; off = no route.
const AddCourse = /* @__PURE__ */ lazyWithRetry(() => import("@/modules/organiser/course/CoursePage"));
// The teacher way in (flags.teacherWayIn): its own lazy chunk; off = no route.
const TeachPage = lazyWithRetry(() => import("@/modules/teacher-way-in/TeachPage"));
const TeachQuestionsPage = lazyWithRetry(() => import("@/modules/teacher-way-in/TeachQuestionsPage"));
const UndoClaimPage = lazyWithRetry(() => import("@/modules/teacher-way-in/UndoClaimPage"));
// The door invite link and a door-seat holder's door screen (organiser R4 slice a): live whatever the organiser flags.
const RaffleDoor = lazyWithRetry(() => import("../pages/RaffleDoor"));
const DoorJoin = lazyWithRetry(() => import("@/modules/organiser/p3/door/join/DoorJoinPage"));
// The page a phone camera opens from a ticket QR: live whatever the organiser flags.
const TicketLink = lazyWithRetry(() => import("@/modules/ticket-link/TicketLinkPage"));
const SeatDoor = lazyWithRetry(() => import("@/modules/organiser/p3/door/join/SeatDoorPage"));
const AmbassadorLink = lazyWithRetry(() => import("@/modules/ambassador/link/AmbassadorLinkPage"));
const AuthCallback = lazyWithRetry(() => import("../pages/AuthCallback"));
const EventReturn = lazyWithRetry(() => import("../pages/EventReturn"));
const FinishProfile = lazyWithRetry(loadFinishProfile);
// /account: the dancer home, or on to the organiser home (lib/accountRouting).
// Its AuthGuard lives inside the chunk, like FinishProfile's.
const Account = lazyWithRetry(() => import("../pages/Account"));
// Where a sign-in with no returnTo lands: straight on to the one side, or "Continue as..." (lib/accountRouting).
const ContinueAs = lazyWithRetry(() => import("./account/profiles/ContinueAsPage"));
const MyAttendance = lazyWithRetry(() => import("../pages/MyAttendance"));
const AccountSettings = lazyWithRetry(() => import("../pages/AccountSettings"));
const AccountDeleted = lazyWithRetry(() => import("../pages/AccountDeleted"));
const Privacy = lazyWithRetry(() => import("../pages/Privacy"));
const PrivacyRaffleData = lazyWithRetry(() => import("../pages/PrivacyRaffleData"));
// Buyer checkout return page (S4): its own lazy chunk, mounted only while flags.publicTicketing is on.
const TicketThanksPage = lazyWithRetry(() => import("@/modules/tickets/TicketThanksPage"));
// A signed-in buyer's tickets + door QR (queue B): its own lazy chunk (carries the QR generator), mounted only while flags.publicTicketing is on.
const MyTicketsPage = lazyWithRetry(() => import("@/modules/tickets/MyTicketsPage"));
const Terms = lazyWithRetry(() => import("../pages/Terms"));
const AccountRestore = lazyWithRetry(() => import("../pages/AccountRestore"));
const NotFound = lazyWithRetry(() => import("../pages/NotFound"));
// Old party-chat links (bell items, cards) land here and move on to the dancer-shell path.
const PartyChatLegacyRedirect = () => <Navigate to={`/app/party-chat/${useParams().chatId ?? ""}`} replace />;
const EraseGuestEntry = lazyWithRetry(() => import("../pages/EraseGuestEntry"));
const StopPhotoEmails = lazyWithRetry(() => import("../pages/StopPhotoEmails"));
const StopProfileReminders = lazyWithRetry(() => import("../pages/StopProfileReminders"));
const StopPartyEmails = lazyWithRetry(() => import("@/modules/dancer-app/screens/meetup/StopEmailsPage"));
const ExportGuestEntry = lazyWithRetry(() => import("../pages/ExportGuestEntry"));

const RouteFallback = () => (
  <div className="min-h-screen pt-24 px-4 pb-24 bg-background">
    <div className="max-w-4xl mx-auto space-y-4">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-48 w-full rounded-xl" />
      <Skeleton className="h-28 w-full rounded-xl" />
    </div>
  </div>
);

/** Redirect bare slash to /city/<slug> so the city is always visible in the URL.
 *  A stored slug can be an old one (e.g. "london"), which would 404: check it first. */
const CityRedirect = () => {
  const stored = typeof window !== 'undefined' ? localStorage.getItem('activeCitySlug') : null;
  const [slug, setSlug] = useState(!stored || stored === 'london-gb' ? 'london-gb' : null);
  useEffect(() => {
    if (slug || !stored) return;
    let live = true;
    isRealCitySlug(stored).then(
      (real) => { if (live) setSlug(real ? stored : 'london-gb'); },
      () => { if (live) setSlug(stored); }, // check failed: keep the city
    );
    return () => { live = false; };
  }, [slug, stored]);
  if (!slug) return <RouteFallback />;
  return <Navigate to={buildCityPath(slug)} replace />;
};

/** Every /app URL shares one key, so the dancer app's shell stays mounted across its tabs.
 *  Same for /ambassador: its list keeps state and scroll while a review is open. */
const routesKey = (pathname: string) => {
  const first = pathname.toLowerCase().split("/")[1];
  return first === "app" || first === "ambassador" ? `/${first}` : pathname;
};

export const AnimatedRoutes = () => {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <ErrorBoundary>
        <Suspense fallback={<RouteFallback />}>
          <Routes location={location} key={routesKey(location.pathname)}>
            <Route path="/" element={<CityRedirect />} />
            {/* /city/:slug, /parties, /classes are now framework routes
                (app/routes.ts) — prerendered, so their catchall duplicates were
                removed. The /city/:slug/* variants below stay client-rendered. */}
            {/* The full map the homepage teaser opens. Client-rendered through
                the catchall: `city/:slug` in app/routes.ts is a ONE-segment
                framework route, so this two-segment path falls through to here.
                No PageTransition -- the transition wrapper animates opacity on
                mount, and Leaflet measures a container mid-fade as zero-height,
                which is the black-map state the shell's ResizeObserver exists
                to recover from. */}
            <Route path="/city/:slug/map" element={<CityMap />} />
            <Route path="/city/:slug/parties" element={<PageTransition><Parties /></PageTransition>} />
            <Route path="/city/:slug/classes" element={<PageTransition><Classes /></PageTransition>} />
            <Route path="/discounts" element={<PageTransition><Discounts /></PageTransition>} />
            <Route path="/city/:slug/discounts" element={<PageTransition><Discounts /></PageTransition>} />

            <Route path="/tonight" element={<PageTransition><Tonight /></PageTransition>} />
            <Route path="/city/:slug/tonight" element={<PageTransition><Tonight /></PageTransition>} />
            {/* /event/:id is a framework route (app/routes/event.tsx). */}
            {/* /festivals is a framework route (app/routes/festivals.tsx). */}
            {/* /faq, /london-bachata-guide, /learn-bachata-london and
                the seven /bachata-london-{weekday} pages are framework
                routes (app/routes.ts) -- prerendered with real head tags, so
                their catchall duplicates were removed. */}
            {/* /festival/:id is a framework route (app/routes/festival.tsx). */}
            <Route path="/vendors" element={<PageTransition><Vendors /></PageTransition>} />
            <Route path="/vendors/:id" element={<PageTransition><VendorDetail /></PageTransition>} />
            {/* Standalone raffles landing page. Flag-gated (rafflesPage): default
                true in dev, false in prod. When off, redirect home rather than
                render a ComingSoonGate placeholder (this is a marketing page,
                not a listing-request surface). */}
            <Route path="/raffles" element={
              flags.rafflesPage
                ? <PageTransition><Raffles /></PageTransition>
                : <Navigate to="/" replace />
            } />
            <Route path="/raffle/win/:token" element={<PageTransition><RaffleWin /></PageTransition>} />
            <Route path="/raffle/gift/:token" element={<PageTransition><RaffleGift /></PageTransition>} />
            {/* Raffle email links. /app/home asks a signed-out visitor to sign in itself. */}
            <Route path="/dashboard" element={<Navigate to="/app/home" replace />} />
            <Route path="/dashboard/cant-come" element={<PageTransition><RaffleCantCome /></PageTransition>} />
            {flags.organiserClassInvites && <Route path="/join/class/:token" element={<PageTransition><ClassJoinPage /></PageTransition>} />}
            {flags.organiserClassInvites && <Route path="/claim/teacher/:token" element={<PageTransition><TeacherClaimPage /></PageTransition>} />}
            <Route path="/videographers" element={<PageTransition><Videographers /></PageTransition>} />
            <Route path="/dancers" element={<PageTransition><Dancers /></PageTransition>} />
            {/* /dancers/:id is a framework route (app/routes/dancers.tsx). */}
            {/* Phase 5 listing-request gate: 5 routes wrapped. Flags default true
                in dev (.env.development) and false in prod (.env.production /
                Vercel project env). When gated, page component never mounts --
                the gate renders GlobalLayout placeholder + ListingRequestForm
                and sets noindex,nofollow on the document head. */}
            {/* One directory per ACTIVE city; bare /teachers sends the visitor
                to their own city (else London). */}
            <Route path="/teachers" element={<TeachersCityRedirect />} />
            <Route path="/city/:slug/teachers" element={<PageTransition><Teachers /></PageTransition>} />
            {/* /teachers/:id is a framework route (app/routes/teachers.tsx),
                which owns the ComingSoonGate + noindex-when-locked meta. */}
            <Route path="/all-profiles" element={<Navigate to="/dancers" replace />} />
            <Route path="/djs" element={<PageTransition><DJs /></PageTransition>} />
            {/* /djs/:id is a framework route (app/routes/djs.tsx). */}
            <Route path="/venues" element={<PageTransition><Venues /></PageTransition>} />
            <Route path="/city/:slug/venues" element={<PageTransition><Venues /></PageTransition>} />
            <Route path="/organisers" element={
              <ComingSoonGate
                enabled={flags.organisersDirectory}
                title="Organisers"
                section="organisers_directory"
              >
                <PageTransition><Organisers /></PageTransition>
              </ComingSoonGate>
            } />
            {/* /organisers/:id is a framework route (app/routes/organiser.tsx),
                which owns the ComingSoonGate + noindex-when-locked meta. */}
            {/* /venue-entity/:id is a framework route (app/routes/venue-entity.tsx),
                which owns the ComingSoonGate + noindex-when-locked meta. */}
            {/* /cities is a vercel.json redirect to / (which is the London home, or 307s to /city/london-gb while HOME_ON_ROOT is off); the page is gone. */}

            {/* Phase 8 preview routes removed -- winning variants (bento palette
                Vibe F, compact density, strong-button treatment, RaffleBlock B,
                CoverBlock) all promoted into the real /event/:id page. */}

            {/* Website self-service routes (create-event, edit-event, create-profile,
                edit-profile, onboarding, etc.) retired 2026-09-12. Public pages and
                auth remain; use Admin editor (EventEditorV2) for organiser event creation. */}

            {/* Organiser self-serve (Lever 2). Flag-gated like /raffles: off,
                it redirects home rather than rendering a placeholder. The old
                /account URLs redirect into the rebuilt area (query + hash kept).
                Bare /account is the account icon's page: the dancer home, or on
                to /account/o for an organiser (lib/accountRouting). */}
            <Route path="/account" element={
              flags.organiserSelfServe
                ? <RedirectIfAllowed><PageTransition><Account /></PageTransition></RedirectIfAllowed>
                : <Navigate to="/" replace />
            } />
            <Route path="/account/dancer" element={
              flags.organiserSelfServe
                ? <RedirectIfAllowed><PageTransition><Account view="dancer" /></PageTransition></RedirectIfAllowed>
                : <Navigate to="/" replace />
            } />
            {/* F4: p3Live = the same pair that mounts the P3 area below (lib/auth-otp-routing newOrganiserLanding;
                read here: a flags import in the profiles chunk split one onto the /auth/callback and /app/* first loads). */}
            <Route path="/account/continue" element={<PageTransition><ContinueAs p3Live={flags.organiserP3 && flags.organiserSelfServe} /></PageTransition>} />
            <Route path="/account/attendance" element={
              flags.organiserSelfServe
                ? <PageTransition><MyAttendance /></PageTransition>
                : <Navigate to="/" replace />
            } />
            {/* My tickets: no route while flags.publicTicketing is off (sends home); signed-out state lives in the chunk. */}
            <Route path="/account/my-tickets" element={
              flags.publicTicketing
                ? <PageTransition><MyTicketsPage /></PageTransition>
                : <Navigate to="/" replace />
            } />
            <Route path="/account/settings" element={<PageTransition><AccountSettings view="home" /></PageTransition>} />
            <Route path="/account/settings/ownership" element={<PageTransition><AccountSettings view="ownership" /></PageTransition>} />
            <Route path="/account/settings/delete" element={<PageTransition><AccountSettings view="delete" /></PageTransition>} />
            <Route path="/privacy" element={<PageTransition><Privacy /></PageTransition>} />
            <Route path="/privacy/raffle-data" element={<PageTransition><PrivacyRaffleData /></PageTransition>} />
            {/* Buyer checkout return: no route at all while flags.publicTicketing is off. */}
            {flags.publicTicketing ? (
              <Route path="/tickets/thanks" element={<TicketThanksPage />} />
            ) : null}
            <Route path="/terms" element={<PageTransition><Terms /></PageTransition>} />
            <Route path="/account/deleted" element={<PageTransition><AccountDeleted /></PageTransition>} />
            <Route path="/account/restore" element={<PageTransition><AccountRestore /></PageTransition>} />
            <Route path="/account/new" element={
              flags.organiserDoor
                ? <DoorRedirect to="/add-events" />
                : flags.organiserSelfServe
                  ? <LegacyAccountRedirect target="new" />
                  : <Navigate to="/" replace />
            } />
            <Route path="/account/series/:seriesId" element={
              flags.organiserSelfServe
                ? <LegacyAccountRedirect target="series" />
                : <Navigate to="/" replace />
            } />
            <Route path="/account/team/:organiserId?" element={
              flags.organiserSelfServe
                ? <LegacyAccountRedirect target="team" />
                : <Navigate to="/" replace />
            } />
            {/* No PageTransition: its transform + filter would turn the shell's
                position:fixed frame into a clipped, offset box mid-animation. */}
            <Route path="/account/o/*" element={
              flags.organiserSelfServe
                ? <OrganiserArea />
                : <Navigate to="/" replace />
            } />
            {/* P3 organiser area: no route at all while flags.organiserP3 is off,
                so every URL above behaves exactly as before. Path = P3_BASE
                (modules/organiser/p3/shell/paths.ts; a test pins the two together). */}
            {flags.organiserP3 && flags.organiserSelfServe ? (
              <Route path="/account/p3/*" element={<OrganiserP3Area />} />
            ) : null}
            {/* The retired organiser ticketing screens (T6): old URLs and Stripe return links go to
                the P3 screen that does the same job, so the route lives only while that screen does.
                Path = LEGACY_TICKETS_BASE (modules/organiser/tickets/legacyRedirect.ts; a test pins them). */}
            {flags.organiserTicketing && flags.organiserP3 && flags.organiserSelfServe ? (
              <Route path="/account/tickets/*" element={<LegacyTicketsRedirect />} />
            ) : null}

            <Route path="/account/areas" element={<AreaRoutes area="areas" />} />
            <Route path="/account/t/*" element={<AreaRoutes area="teacher" />} />
            <Route path="/account/dj/*" element={<AreaRoutes area="dj" />} />

            {flags.teacherAdminClaim && <Route path="/admin/teachers-unclaimed" element={<PageTransition><AdminTeachersUnclaimed /></PageTransition>} />}
            {flags.teacherAdminClaim && <Route path="/claim/teacher-link/:token" element={<PageTransition><TeacherLinkClaim /></PageTransition>} />}
            <Route path="/admin/organisers" element={<PageTransition><AdminOrganisers /></PageTransition>} />
            <Route path="/account/flyer-inbox" element={<PageTransition><FlyerInbox /></PageTransition>} />
            <Route path="/ambassador/*" element={<PageTransition><AmbassadorQueue /></PageTransition>} />
            <Route path="/admin/organisers/front-door" element={<PageTransition><AdminFrontDoor /></PageTransition>} />
            <Route path="/invite" element={<PageTransition><InviteRedeem /></PageTransition>} />
            <Route path="/invite/:token" element={<PageTransition><InviteRedeem /></PageTransition>} />
            {/* Front door on: no PageTransition, for the reason given at /add-events below. */}
            {/* One link per person: their teacher page plus organiser pages. No switch. */}
            <Route path="/claim/person/:token" element={<PageTransition><PersonLink /></PageTransition>} />
            <Route path="/claim/:token" element={flags.organiserDoor ? <ClaimLink /> : <PageTransition><ClaimLink /></PageTransition>} />
            <Route path="/start-organiser" element={flags.organiserDoor ? <DoorRedirect to="/add-events" /> : <PageTransition><SelfSignup /></PageTransition>} />
            {/* The organiser front door. Off: the address opens the old sign-up page and nothing else changes.
                No PageTransition: its transform + filter would clip the door's position:fixed frame. */}
            <Route path="/add-events" element={flags.organiserDoor ? <OrganiserDoor /> : <DoorRedirect to="/start-organiser" />} />
            {flags.courseEveryone && <Route path="/add-course" element={<AddCourse />} />}
            {flags.teacherWayIn && <Route path="/teach" element={<TeachPage />} />}
            {flags.teacherWayIn && <Route path="/teach/questions" element={<TeachQuestionsPage />} />}
            {/* Not behind the flag: the email the owner gets about a claim links here. */}
            <Route path="/teacher-claim/undo/:id" element={<UndoClaimPage />} />
            {/* Raffle v3 winner door scan (flags.raffleV2): anon, no login. Not the ticket /door/... routes. */}
            <Route path="/raffle/door/:token" element={
              flags.raffleV2 ? <RaffleDoor /> : <Navigate to="/" replace />
            } />
            <Route path="/door/join" element={<DoorJoin />} />
            <Route path="/door/join/:token" element={<DoorJoin />} />
            <Route path="/door/:seriesId" element={<SeatDoor />} />
            <Route path="/t/:code" element={<TicketLink />} />
            {/* Ambassador shared link (one permanent link per ambassador): works for an inactive city. */}
            <Route path="/join/a/:code" element={<PageTransition><AmbassadorLink /></PageTransition>} />

            <Route path="/auth" element={<PageTransition><Auth /></PageTransition>} />
            <Route path="/auth/callback" element={<PageTransition><AuthCallback /></PageTransition>} />
            {/* P506 bridge back to an event subdomain (flags.eventSignupQuestions; off = home). */}
            <Route path="/event-return" element={<EventReturn />} />
            {/* Finish your profile: shown once right after sign-in while
                profile_complete_v1 is false, and linked from the reminder banner
                and the party-rating gate (ProfileCompletionChrome). Its AuthGuard
                lives INSIDE the lazy page chunk, like the organiser area: used
                here, AuthGuard and its imports join the catchall first load. */}
            <Route path="/finish-profile" element={<HoldForMoreQuestions><RedirectIfAllowed><PageTransition><FinishProfile /></PageTransition></RedirectIfAllowed></HoldForMoreQuestions>} />

            {/* The new dancer area (briefs/dancer-rebuild-INTERFACE.md section 5).
                Its AuthGuard and gate live inside the lazy chunk; no
                PageTransition, so the shell's fixed tab bar is never animated. */}
            <Route path="/app/*" element={<DancerApp />} />
            {/* Party chat S2 (flag VITE_ENABLE_PARTY_CHAT): the flag and AuthGuard live inside the lazy route; flag off = /account. */}
            <Route path="/account/party-chat/:chatId" element={<PartyChatLegacyRedirect />} />

            <Route path="/erase/:token" element={<PageTransition><EraseGuestEntry /></PageTransition>} />
            <Route path="/stop-photo-emails" element={<PageTransition><StopPhotoEmails /></PageTransition>} />
            <Route path="/stop-profile-reminders" element={<PageTransition><StopProfileReminders /></PageTransition>} />
            {/* The "Stop emails for tonight" link in the party chat emails: no sign-in, no flag. */}
            <Route path="/party-chat/stop-emails" element={<PageTransition><StopPartyEmails /></PageTransition>} />
            <Route path="/export/:token" element={<PageTransition><ExportGuestEntry /></PageTransition>} />
            <Route path="/search" element={<PageTransition><SearchResults /></PageTransition>} />
            <Route path="/city/:slug/search" element={<PageTransition><SearchResults /></PageTransition>} />
            <Route path="*" element={<PageTransition><NotFound /></PageTransition>} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </AnimatePresence>
  );
};

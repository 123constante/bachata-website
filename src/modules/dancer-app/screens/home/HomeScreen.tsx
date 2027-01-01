import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { isOrderId } from '@/modules/tickets/ticketCheckoutModel';
import { GIG_POSTER_ENABLED } from '../../shell/gigPosterFlag';
import { Card } from '@/modules/organiser/ui';
import { useAuth } from '@/hooks/useAuth';
import { GOING_CHECKIN_ENABLED } from '@/lib/goingCheckin';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { londonTodayKey } from '@/lib/londonDate';
import { APP_ACCOUNT_SETTINGS_PATH } from '@/lib/accountRouting';
import { DancerApiError } from '../../api/errors';
import type { MyDancerEdit } from '../../api/types';
import { trackDancerEvent } from '../../analytics/events';
import { DANCER_TABS } from '../../shell/routes';
import { buttonStyle, gradientBg, linkStyle } from '../nights/nightsStyles';
import { RateNudge } from './RateNudge';
import type { HomeGoing } from './homeParts';
import { useMyDancerEdit } from '../../api/useMyDancerEdit';
import { HomeAView } from './homeOptionA';
import { HomeBError, HomeBView, HomeCView } from './homeOptionB';
import { TimedProfileLoading } from '@/components/profile-loading/ProfileLoading';
import { DANCER_DASH_B_ENABLED } from './dashBFlag';
import { DANCER_LAYOUT_C_ENABLED } from './layoutCFlag';
import { flags } from '@/lib/featureFlags';
import { TICKET_TEASER_ENABLED } from '../teaser/teaserFlag';
import { ClaimCard } from './claimCard';
import { MatchAskCard } from './MatchAskCard';
import { useProfileSheet } from '../../shell/profileSheet';
import { useThingsLeft } from '../tickets/useThingsLeft';
import { useMyNumbers } from '../../api/useMyNumbers';
import NoProfileWayOut from '../options/NoProfileWayOut';
import SetupPromptCard from '@/modules/setup-profile/SetupPromptCard';
import { HIDDEN_STATE_LINE, SHOW_AGAIN_LABEL } from '../../copy/sharedCopy';
import './homeErrorPoster.css';

const path = (id: 'nights' | 'me' | 'options') => DANCER_TABS.find((t) => t.id === id)?.path ?? '/app';

const ENTERED_KEY = 'dancer_app_entered';
const noticeKey = (userId: string) => `dancer_app_linked_notice_dismissed:${userId}`;

const readFlag = (store: 'session' | 'local', key: string): boolean => {
  try {
    return (store === 'session' ? sessionStorage : localStorage).getItem(key) === '1';
  } catch {
    return false;
  }
};
const writeFlag = (store: 'session' | 'local', key: string) => {
  try {
    (store === 'session' ? sessionStorage : localStorage).setItem(key, '1');
  } catch {
    /* storage blocked: the notice shows again, the event may fire again */
  }
};

// Home's going data (hero night, rate nudge, Upcoming nights tile, the strip's Going cell)
// comes from ONE lazy feed, homeGoing.tsx, mounted only while the going switch is on: the
// CalendarGoingFeed pattern. Switch off, the /app/* first load carries none of the going
// module (perf-budgets.json, dancer-app row).
const HomeGoingFeed = lazyWithRetry(() => import('./homeGoing'));

// Raffle winner ticket card: lazy, renders nothing without a locked win (W5).
const HomeRaffleWin = lazyWithRetry(() => import('./homeRaffleWin'));

// Layout C "Your ticket": the Tickets tab's card, lazy so no ticket read rides the first load.
const HomeTicket = lazyWithRetry(() => import('./homeTicket'));

// Gig Poster look (S3): the after-pay Home, lazy so the poster code stays off the first load.
const PosterHome = lazyWithRetry(() => import('./poster/PosterHome'));

// Gig Poster look (S7): plain Home (no ?o=), lazy for the same reason.
const PosterHomePlain = lazyWithRetry(() => import('./poster/PosterHomePlain'));

/** Option B's loading / error cards: B on, or layout C on (C is built on B). */
const B_CARDS = DANCER_DASH_B_ENABLED || DANCER_LAYOUT_C_ENABLED;

/** The going feed's chunk is on its way: the same as the list loading. */
const HOME_GOING_LOADING: HomeGoing = {
  isLoading: true,
  isError: false,
  retry: () => undefined,
  hero: null,
  how: null,
  nudge: [],
  todayKey: '',
  goingCount: null,
  wentCount: null,
  tagGoing: null,
  tileHelp: null,
};

/**
 * The hero is painted with the dancer gradient token pair (audit M14). White on
 * --da-gradient-from / --da-gradient-to is pinned at >= 4.5:1 by the theme test;
 * the old coral start (--da-accent) was 2.55:1 under 13-14px text.
 */
const HERO_BACKGROUND = gradientBg;

const Message = ({ children }: { children: ReactNode }) => (
  <Card variant="padded" role="status" testId="home-message">{children}</Card>
);

/** `going` null = the going switch is off: nothing going renders and no going RPC runs. */
const HomeBodyView = ({ profile, going, asking }: { profile: MyDancerEdit; going: HomeGoing | null; asking: boolean }) => {
  const { user } = useAuth();
  const numbers = useMyNumbers();
  const [noticeGone, setNoticeGone] = useState(() => (user?.id ? readFlag('local', noticeKey(user.id)) : true));
  const [params] = useSearchParams();
  const posterOn = GIG_POSTER_ENABLED && flags.publicTicketing && !TICKET_TEASER_ENABLED;
  const posterAfterPay = posterOn && isOrderId(params.get('o'));
  // The things-left box. It waits while "Is this you?" or the linked-account notice is up.
  const { viewOnly } = useProfileSheet();
  const left = useThingsLeft(posterOn && !viewOnly);
  const linked = Boolean(profile.linked_from_admin && !noticeGone && user?.id);
  const things = asking || linked ? null : left === undefined ? 'reading' as const : left;

  const alerts = (
    <>
      {!profile.is_active && (
        <Card variant="padded" role="status" data-testid="paused-banner" className="border-[var(--danger)]">
          <b>{HIDDEN_STATE_LINE}</b>
          <p style={{ margin: '4px 0 0', fontSize: 14 }}>
            <Link to={APP_ACCOUNT_SETTINGS_PATH} style={linkStyle}>{SHOW_AGAIN_LABEL}</Link>
          </p>
        </Card>
      )}

      {profile.linked_from_admin && !noticeGone && user?.id && (
        <Card variant="padded" testId="linked-notice">
          <b>We&rsquo;ve linked your profile</b>
          <p style={{ margin: '4px 0 8px', fontSize: 14 }}>A profile made for you by the Bachata Calendar team is now yours. Have a look and make it right.</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link to={path('me')} style={buttonStyle}>Check my profile</Link>
            <button
              type="button"
              className="da-tap"
              style={{ background: 'none', border: '1px solid var(--da-border)', borderRadius: 12, color: 'var(--da-text)', padding: '0 16px', fontWeight: 700 }}
              onClick={() => {
                writeFlag('local', noticeKey(user.id));
                setNoticeGone(true);
              }}
            >
              Got it
            </button>
          </div>
        </Card>
      )}
    </>
  );

  if (posterAfterPay) {
    return (
      <Suspense fallback={null}>
        <PosterHome
          profile={profile}
          things={things}
          went={numbers.data ? numbers.data.went : null}
          alerts={alerts}
          rate={going && going.nudge.length > 0 ? <RateNudge candidates={going.nudge} todayKey={going.todayKey || londonTodayKey()} /> : null}
        />
      </Suspense>
    );
  }

  if (posterOn) {
    return (
      <Suspense fallback={null}>
        <PosterHomePlain
          profile={profile}
          things={things}
          went={numbers.data ? numbers.data.went : null}
          night={going?.hero ?? null}
          goingCount={going?.goingCount ?? null}
          focusLoading={going !== null && going.isLoading}
          alerts={alerts}
          rate={going && going.nudge.length > 0 ? <RateNudge candidates={going.nudge} todayKey={going.todayKey || londonTodayKey()} /> : null}
          wentError={numbers.isError}
          onRetryWent={() => numbers.refetch()}
        />
      </Suspense>
    );
  }

  if (DANCER_LAYOUT_C_ENABLED) {
    // Layout C wins over the A/B switch: h1, alerts, then Get ready / Go out / Be found.
    return (
      <HomeCView
        profile={profile}
        went={numbers.data ? numbers.data.went : null}
        night={going?.hero ?? null}
        goingCount={going?.goingCount ?? null}
        focusLoading={going !== null && going.isLoading}
        alerts={alerts}
        rate={going && going.nudge.length > 0 ? <RateNudge candidates={going.nudge} todayKey={going.todayKey || londonTodayKey()} /> : null}
        ticket={flags.publicTicketing && !TICKET_TEASER_ENABLED ? <Suspense fallback={null}><HomeTicket /></Suspense> : null}
      />
    );
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {alerts}

      {DANCER_DASH_B_ENABLED ? (
        <HomeBView
          profile={profile}
          went={numbers.data ? numbers.data.went : null}
          night={going?.hero ?? null}
          goingCount={going?.goingCount ?? null}
          focusLoading={going !== null && going.isLoading}
        />
      ) : (
        <HomeAView
          profile={profile}
          went={numbers.data ? numbers.data.went : null}
          night={going?.hero ?? null}
          goingKnown={going !== null && !going.isLoading && !going.isError}
        />
      )}

      <RateNudge candidates={going?.nudge ?? []} todayKey={going?.todayKey || londonTodayKey()} />
    </div>
  );
};

const HomeBody = ({ profile }: { profile: MyDancerEdit }) => {
  // Read at render (not at import): the switch is the only thing deciding, and tests flip it.
  const on = GOING_CHECKIN_ENABLED;
  const [going, setGoing] = useState<HomeGoing>(HOME_GOING_LOADING);
  const [asking, setAsking] = useState(false);
  return (
    <>
      {on && (
        <Suspense fallback={null}>
          <HomeGoingFeed onGoing={setGoing} />
        </Suspense>
      )}
      <MatchAskCard onShowing={setAsking} />
      <Suspense fallback={null}>
        <HomeRaffleWin />
      </Suspense>
      <HomeBodyView profile={profile} going={on ? going : null} asking={asking} />
    </>
  );
};

/** Sneak peek (onboarding): the real Home body, rendered by LockedHome inside its lock. No going feed props change. */
export const HomeBodyForPeek = HomeBody;

/** Sign-up poster look (flags.dancerSignupPoster): the load-error screen. Retry is today's retry. */
const HomeErrorPoster = ({ onRetry }: { onRetry: () => void }) => (
  <div className="hep" data-testid="home-error-poster" role="alert">
    <div className="top" />
    <div className="mid">
      <h1>Home</h1>
      <p>We could not load your Home.</p>
      <p className="err">Check your connection and try again.</p>
    </div>
    <button type="button" className="go" onClick={onRetry}>Try again</button>
    <div className="why" />
  </div>
);

const HomeScreen = () => {
  const profile = useMyDancerEdit({ staleTime: 60_000 });

  // Once per session, signed-in only (trackDancerEvent is a no-op signed out).
  useEffect(() => {
    if (readFlag('session', ENTERED_KEY)) return;
    if (trackDancerEvent('dancer_app_entered', { source: 'home' })) writeFlag('session', ENTERED_KEY);
  }, []);

  let body: ReactNode;
  if (profile.isLoading) {
    // Same grey shapes as the Profile tap, so the person sees one loading screen, not two.
    body = B_CARDS ? <TimedProfileLoading shape="dancer" /> : <Message>Loading your home&hellip;</Message>;
  } else if (profile.error instanceof DancerApiError && profile.error.code === 'no_profile') {
    // D4 (unclaimed): the claim button re-runs the existing no-arg claim; its answer is drawn in the card.
    // Walk bug 1: never trapped here -- NoProfileWayOut gives Account settings, Sign out, the organiser area.
    body = (
      <div style={{ display: 'grid', gap: 12 }}>
        <SetupPromptCard />
        <ClaimCard />
        <NoProfileWayOut />
      </div>
    );
  } else if (profile.error || !profile.data) {
    const message = profile.error instanceof Error ? profile.error.message : 'We couldn\u2019t load your home.';
    body = flags.dancerSignupPoster ? (
      <HomeErrorPoster onRetry={() => void profile.refetch()} />
    ) : B_CARDS ? (
      <HomeBError message={message} onRetry={() => void profile.refetch()} />
    ) : (
      <Message>
        <b>{message}</b>
        <div>
          <button type="button" className="da-tap" style={{ ...linkStyle, background: 'none', border: 0 }} onClick={() => void profile.refetch()}>Try again</button>
        </div>
      </Message>
    );
  } else {
    body = <HomeBody profile={profile.data} />;
  }
  return <div data-testid="dancer-screen-home">{body}</div>;
};

export default HomeScreen;

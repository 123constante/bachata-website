import { Suspense, useEffect, useState, type CSSProperties } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { flags } from '@/lib/featureFlags';
import { GOING_CHECKIN_ENABLED } from '@/lib/goingCheckin';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { photoDoorHref, photoOnly } from '@/lib/authRouting';
import { useAuth } from '@/hooks/useAuth';
import { finishProfileHref } from '@/lib/profileCompletion';
import type { EventPageSnapshotOccurrence } from '@/modules/event-page/types';
// Inside this lazy chunk, never the event route chunk (see RsvpBlockPlaceholder).
import {
  FACES_COPY,
  GOING_COPY,
  facesLine,
  facesLineText,
  goingNightStatus,
  nightLine,
  useGoingViewer,
  useNightGoing,
  type GoingNightStatus,
  type GoingFacePerson,
  type GoingView,
  type GoingViewer,
} from '@/modules/going';
import { clearGoingIntent, useGoingIntentAutoSave, writeGoingIntent } from '@/modules/going/goingIntent';
import { unfinishedText } from '@/modules/going/goingState';
import { FaceCircle } from '@/modules/going/GoingSheet';
import PhotoNudgeCard from '@/modules/dancer-app/screens/photo/PhotoNudgeCard';
import { PHOTO_ASK, usePhotoNudge } from '@/modules/dancer-app/screens/photo/photoNudge';

// The box and its loading look are mirrored in RsvpBlockPlaceholder (the
// Suspense fallback): copied, not shared, because a shared module would split the
// event route chunk. rsvpBlock.test.tsx fails if the two drift apart.
// Every size and colour is the owner-approved mockup's (docs/design/event-going-mockup.html.md), in px.
// -mx-2 cancels the page wrapper's px-2: the heading runs the full page width as in the mockup; text-center keeps the text where it was.
export const BOX_TITLE_CLASS = '-mx-2 my-0 pb-[9px] pt-[11px] text-center text-[16px] font-medium uppercase leading-[1.4] tracking-[0.04em]';
export const BOX_TITLE_COLOR = '#b38a4e';
export const BOX_CLASS = 'rounded-[22px] border p-[16px] text-center text-[15px] leading-[1.4]';
export const BOX_STYLE: CSSProperties = {
  background: 'radial-gradient(120% 70% at 50% 0,rgba(255,190,60,.28),transparent 70%),#1a2e2a',
  borderColor: 'rgba(255,200,80,.35)',
  color: '#d8ccb0',
};
export const NIGHT_CLASS = 'm-0 text-center text-[12px] font-bold uppercase leading-[1.4] tracking-[0.08em]';
const MUTED = '#a59474';
export const SKELETON_COLOR = 'rgba(216,204,176,.12)';

const NUM_STYLE: CSSProperties = {
  font: '900 108px/1 Roboto,system-ui,sans-serif',
  background: 'linear-gradient(180deg,#ffe29a,#ff9d22)',
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
  margin: '6px 0 0',
};
const SUB_STYLE: CSSProperties = { font: 'italic 22px Georgia,serif', margin: 0, color: '#f6ead0' };
const GO_CLASS = 'mx-auto mt-[16px] flex min-h-[48px] w-fit max-w-full items-center justify-center rounded-full border px-[30px] text-[16px] font-extrabold [line-height:normal]';
// The flat label is a div in the mockup, so it keeps the box's 1.4 line height (a button's is normal).
const FLAT_CLASS = GO_CLASS.replace('[line-height:normal]', 'leading-[1.4]');
const GO_STYLE: CSSProperties = { background: 'linear-gradient(180deg,#ffd64b,#ffb200)', color: '#3a2603', borderColor: 'transparent' };
const DONE_STYLE: CSSProperties = { background: 'rgba(179,138,78,.16)', color: '#d8ccb0', borderColor: 'rgba(179,138,78,.6)' };

/** The event page's own words (the festival hub keeps GOING_COPY's, with Undo). */
export const BOX_COPY = {
  title: 'Who\u2019s going',
  titlePast: 'Who went',
  label: 'Who\u2019s going to this night',
  going: 'going',
  went: 'went',
  hadSaid: 'had said they were going',
  nobodyWent: 'No one said they were going',
  first: '1st',
  willItBeYou: 'will it be you?',
  setUp: 'Set up my profile',
  noProfile: 'Your account has no dancer profile yet. Set it up to say you\u2019re going.',
  youreGoing: '\u2713 You\u2019re going',
  youWent: '\u2713 You went',
  saving: 'Saving\u2026',
  you: 'You',
} as const;

type BoxAction =
  | { kind: 'go'; label: string; enabled: boolean }
  // A plain "I'm going" button that opens a pop-up; the reason lives in the pop-up only.
  | { kind: 'ask'; label: string; popup: 'auth' }
  | { kind: 'ask'; label: string; popup: 'profile'; words: string; button: string; to: string };
type BoxLine = { text: string; bad: boolean; retry?: 'people' | 'mine' };

export type WhosGoingBox = {
  past: boolean;
  skeleton: boolean;
  /** The big number ("7", "1st") or null. */
  num: string | null;
  sub: string | null;
  faces: boolean;
  /** Above the button (the list failed). */
  topLine: BoxLine | null;
  action: BoxAction | null;
  /** A flat label, never a button: there is no untick on the event page. */
  flat: string | null;
  line: BoxLine | null;
};

export type WhosGoingFacts = {
  view: GoingView;
  night: GoingNightStatus;
  /** The signed-in viewer: an unfinished profile's words name exactly the fields still missing. */
  viewer: GoingViewer;
  count: number;
  countKnown: boolean;
  peopleLoading: boolean;
  peopleError: boolean;
  mineError: boolean;
  returnTo: string;
  /** Only the photo is missing: where "Add my photo" goes. null = not that case, or no safe way back. */
  photoTo: string | null;
  /** A course has classes, not nights. */
  isCourse?: boolean;
};

/** THE event-page box: going facts -> what shows. Pure. Never offers an untick. */
export const whosGoingBox = (f: WhosGoingFacts): WhosGoingBox => {
  const { view, viewer } = f;
  const night: GoingNightStatus =
    view.state === 'night_ended' ? 'ended' : view.state === 'night_cancelled' ? 'cancelled' : f.night;
  const past = night === 'ended';
  const total = f.countKnown ? f.count : 0;
  const b: WhosGoingBox = { past, skeleton: false, num: null, sub: null, faces: false, topLine: null, action: null, flat: null, line: null };
  if (f.peopleLoading || (view.state === 'loading' && !f.mineError && !f.peopleError)) return { ...b, skeleton: true };
  if (f.peopleError) b.topLine = { text: GOING_COPY.peopleLoadFailed, bad: true, retry: 'people' };

  if (night === 'cancelled') {
    if (total && !f.peopleError) [b.num, b.sub] = [String(total), BOX_COPY.hadSaid];
    b.line = { text: f.isCourse ? GOING_COPY.cancelledClass : GOING_COPY.cancelled, bad: true };
    if (view.going) b.flat = BOX_COPY.youreGoing;
    return b;
  }
  if (!f.peopleError) {
    if (total) [b.num, b.sub, b.faces] = [String(total), past ? BOX_COPY.went : BOX_COPY.going, true];
    else if (past) b.sub = BOX_COPY.nobodyWent;
    else [b.num, b.sub] = [BOX_COPY.first, BOX_COPY.willItBeYou];
  }
  if (past) {
    if (view.going) b.flat = BOX_COPY.youWent;
    else b.line = { text: GOING_COPY.ended, bad: false };
    return b;
  }
  if (view.control.busy) return { ...b, flat: BOX_COPY.saving };
  if (view.going) return { ...b, flat: BOX_COPY.youreGoing };
  if (night === 'not_live') return { ...b, line: { text: GOING_COPY.notLive, bad: false } };
  if (f.mineError) {
    return { ...b, action: { kind: 'go', label: GOING_COPY.go, enabled: false }, line: { text: GOING_COPY.mineLoadFailed, bad: true, retry: 'mine' } };
  }
  switch (view.state) {
    case 'signed_out':
    case 'anonymous':
      return { ...b, action: { kind: 'ask', label: GOING_COPY.go, popup: 'auth' } };
    case 'profile_unfinished':
      if (viewer.kind === 'no_profile') {
        return { ...b, action: { kind: 'ask', label: GOING_COPY.go, popup: 'profile', words: BOX_COPY.noProfile, button: BOX_COPY.setUp, to: finishProfileHref(f.returnTo) } };
      }
      // Only the photo is missing and there is a safe way back: the pop-up asks for the photo alone.
      if (f.photoTo) {
        return { ...b, action: { kind: 'ask', label: GOING_COPY.go, popup: 'profile', words: PHOTO_ASK.popup, button: PHOTO_ASK.button, to: f.photoTo } };
      }
      // The words follow what is really missing (never a fixed "city and photo"). A finished or
      // unknown viewer refused as profile_incomplete has a profile: the general finish words.
      return { ...b, action: { kind: 'ask', label: GOING_COPY.go, popup: 'profile', words: viewer.kind === 'unfinished' ? unfinishedText(viewer.missing) : (view.words ?? GOING_COPY.unfinishedGeneral), button: GOING_COPY.finishLink, to: view.link?.to ?? finishProfileHref(f.returnTo) } };

    case 'error':
    case 'rate_limited':
      return { ...b, action: { kind: 'go', label: GOING_COPY.go, enabled: true }, line: { text: view.words ?? GOING_COPY.error, bad: true } };
    default:
      return {
        ...b,
        action: { kind: 'go', label: GOING_COPY.go, enabled: view.control.enabled && view.control.action === 'go' },
      };
  }
};

const GoingSheet = lazyWithRetry(() => import('@/modules/going/GoingSheet'));
// Lazy: the dialog stack only matters after a signed-out tap.
const GoingProfilePrompt = lazyWithRetry(() =>
  import('@/modules/event-page/bento/blocks/GoingProfilePrompt').then((m) => ({ default: m.GoingProfilePrompt })),
);
const AuthPromptModal = lazyWithRetry(() =>
  import('@/components/AuthPromptModal').then((m) => ({ default: m.AuthPromptModal })),
);

// signinPopup: the email and the code inside the popup, loaded on the tap.
const SignInPopup = lazyWithRetry(() => import('@/components/auth/SignInPopup'));

type RsvpBlockProps = {
  /** snapshot.eventId -- event_series_p5.public_event_id (telemetry only). */
  publicEventId: string | null;
  /** For the sign-in popup's night card. */
  eventName?: string | null;
  /** snapshot.occurrenceId -- the P5 night this page is showing. Going is for this ONE night. */
  occurrenceId: string | null;
  occurrence: EventPageSnapshotOccurrence | null;
  /** snapshot.event.lifecycleStatus -- only 'live' takes names. */
  seriesLifecycle: string | null;
  isCourse?: boolean;
  /** A course to book first or closed: who the button is for. */
  courseLine?: string | null;
};

const raw = (wc: unknown): string | null => (typeof wc === 'string' ? wc : null);

/** At most this many faces on the tile (spec); the line says the rest. */
const TILE_FACES_MAX = 5;

/**
 * The tile's faces and the line under them (going faces C, frozen spec). Faces are clear for
 * everyone (signed out the server sends no photo: initial circles). Signed out, the two names are
 * placeholders drawn blurred and hidden from screen readers: the server sends no names.
 */
const FacesTile = ({ people, total, past, signedIn, onOpen }: { people: readonly GoingFacePerson[]; total: number; past: boolean; signedIn: boolean; onOpen: () => void }) => {
  const names = signedIn ? people.flatMap((p) => (p.first_name ? [p.first_name] : [])) : [...FACES_COPY.placeholders];
  const parts = facesLine(names, total, past);
  const said = signedIn ? facesLineText(parts) : facesLine([], total, past).map((p) => ('text' in p ? p.text : '')).join('');
  return (
    <button type="button" className="block w-full" onClick={onOpen} aria-label={`${said}. ${FACES_COPY.seeAll}`} data-testid="going-faces">
      <span className="mb-[4px] mt-[10px] flex justify-center" aria-hidden>
        {people.slice(0, TILE_FACES_MAX).map((p, i) => <FaceCircle key={`${p.dancer_profile_id ?? 'i'}-${i}`} p={p} i={i} size={44} style={{ marginLeft: i ? -10 : 0 }} />)}
      </span>
      <span className="mt-[6px] block truncate px-[4px] text-center text-[15px] [line-height:normal]" style={{ color: '#f4efe3' }} aria-hidden data-testid="going-names">
        {parts.map((p, i) => ('name' in p
          ? <span key={i} className={signedIn ? undefined : 'inline-block select-none'} style={signedIn ? undefined : { filter: 'blur(5px)' }} data-testid={signedIn ? 'going-name' : 'going-name-blurred'}>{p.name}</span>
          : <span key={i}>{p.text}</span>))}
        {' \u00b7 '}
        <span className="font-bold" style={{ color: '#ffa600' }}>{FACES_COPY.seeAll} &rsaquo;</span>
      </span>
    </button>
  );
};

const Line = ({ line, onRetry }: { line: BoxLine; onRetry: () => void }) => (
  <p className="m-0 mt-[14px] text-[14px] leading-[1.4]" style={{ color: line.bad ? '#ffb454' : MUTED }} data-testid="rsvp-line">
    {line.text}
    {line.retry && (
      <>
        {' '}
        <button type="button" className="min-h-[44px] underline" onClick={onRetry}>{GOING_COPY.retry}</button>
      </>
    )}
  </p>
);

const BoxSkeleton = () => (
  <div aria-hidden data-testid="rsvp-skeleton">
    {[{ width: 120, height: 100, marginTop: 12 }, { width: 200, height: 46, marginTop: 12 }, { height: 52, marginTop: 16 }].map((s, i) => (
      <div key={i} className="mx-auto rounded-[12px]" style={{ ...s, background: SKELETON_COLOR }} />
    ))}
  </div>
);

/** The "Who's going" / "Who went" box (owner mockup v11). No untick: once going, a flat label. */
const RsvpBlockInner = ({ publicEventId, eventName, occurrenceId, occurrence, seriesLifecycle, isCourse, courseLine }: RsvpBlockProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const returnTo = `${location.pathname}${location.search}`;
  const viewer = useGoingViewer();
  const { user } = useAuth();
  // The full address: every live event sits on its own host, and a path alone would come back to the calendar home.
  const photoTo = viewer.kind === 'unfinished' && viewer.areaAllowed && photoOnly(viewer.missing) ? photoDoorHref(`${window.location.origin}${returnTo}`) : null;
  const nudge = usePhotoNudge(photoTo !== null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMounted, setAuthMounted] = useState(false);
  const [sheet, setSheet] = useState(false);
  // signinPopup: the open sign-in box. It stays through the code and the hand-over, whatever the viewer becomes meanwhile.
  const [signInDoor, setSignInDoor] = useState<'going' | 'who' | null>(null);
  // The clock is read after mount, and again on every tap (the end-of-night re-check).
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), [occurrence]);

  const startsAt = raw(occurrence?.startsAt);
  const nightFacts = { startsAtLocal: startsAt, endsAtLocal: raw(occurrence?.endsAt), isCancelled: Boolean(occurrence?.isCancelled), eventLive: seriesLifecycle === 'live' };
  const night = goingNightStatus(nightFacts, now);
  const going = useNightGoing({ occurrenceId, night, enabled: now !== null, viewer, faces: true });
  // After sign-in from this box: the remembered tap, saved once through the same hook.
  // Held while the sign-in box is open: the session shows up before the sign-in (an account swap, the claims) is over.
  useGoingIntentAutoSave({ occurrenceId: signInDoor ? null : occurrenceId, night, viewer, view: going.view, mineError: going.mineError, tap: going.tap });

  if (!occurrenceId) return null;

  // While "I'm going" saves, the count stays as before the tap and no own face is added (owner 2026-12-18,
  // the mockup); only a saved go moves them. peopleCount is the count read before the optimistic bump.
  const saving = going.view.control.busy;
  const shownCount = saving ? going.peopleCount : going.count;
  const facts = whosGoingBox({ view: going.view, night, viewer, count: shownCount, countKnown: going.countKnown, peopleLoading: going.peopleLoading, peopleError: going.peopleError, mineError: going.mineError, returnTo, photoTo, isCourse });
  // No "1st, will it be you?" on such a course: the button books nothing.
  const box: WhosGoingBox = courseLine && facts.action && !facts.line
    ? { ...facts, ...(facts.faces ? {} : { num: null, sub: null }), line: { text: courseLine, bad: false } }
    : facts;
  // Date only, no time (owner).
  const line = nightLine(startsAt?.slice(0, 10));

  const onGo = () => {
    if (goingNightStatus(nightFacts, new Date()) !== night) {
      setNow(new Date());
      return;
    }
    // Only ever a "go": the event page never sends an un-go.
    if (going.view.control.action === 'go') going.tap();
  };
  const signedIn = viewer.kind !== 'signed_out' && viewer.kind !== 'anonymous' && viewer.kind !== 'loading';

  return (
    <section aria-label={BOX_COPY.label} data-testid="rsvp-block" data-state={going.view.state}>
      <h2 className={BOX_TITLE_CLASS} style={{ color: BOX_TITLE_COLOR }}>{box.past ? BOX_COPY.titlePast : BOX_COPY.title}</h2>
      <div className={BOX_CLASS} style={BOX_STYLE} aria-busy={box.skeleton || going.view.control.busy}>
        {line && <p className={NIGHT_CLASS} style={{ color: MUTED }} data-testid="rsvp-night">{line}</p>}
        {box.skeleton ? <BoxSkeleton /> : (
          <>
            {box.topLine && <Line line={box.topLine} onRetry={going.refetchPeople} />}
            {box.num && <p style={NUM_STYLE} data-testid="going-num">{box.num}</p>}
            {box.sub && <p style={SUB_STYLE} data-testid="going-sub">{box.sub}</p>}
            {box.faces && <FacesTile people={going.faces} total={shownCount} past={box.past} signedIn={signedIn} onOpen={() => setSheet(true)} />}
            {box.action?.kind === 'go' && (
              <button type="button" className={`${GO_CLASS} disabled:opacity-60`} style={GO_STYLE} disabled={!box.action.enabled} onClick={onGo} data-testid="rsvp-going">
                {box.action.label}
              </button>
            )}
            {box.action?.kind === 'ask' && (
              <button type="button" className={GO_CLASS} style={GO_STYLE} data-testid="rsvp-going" onClick={() => {
                  if (flags.signinPopup && box.action?.kind === 'ask' && box.action.popup === 'auth') return setSignInDoor('going');
                  setAuthMounted(true);
                  setAuthOpen(true);
                }}>
                {box.action.label}
              </button>
            )}
            {box.flat && <div role="status" className={FLAT_CLASS} style={DONE_STYLE} data-testid="rsvp-done">{box.flat}</div>}
            {box.line && <Line line={box.line} onRetry={going.retryMine} />}
          </>
        )}
      </div>
      {/* Under the going box, never over it, and only once the box itself is known. Its button never puts anyone on the list. */}
      {photoTo && nudge.show && !box.skeleton && <PhotoNudgeCard to={photoTo} onNotNow={nudge.notNow} onGo={() => clearGoingIntent()} flush />}
      {sheet && (
        <Suspense fallback={null}>
          <GoingSheet occurrenceId={occurrenceId} publicEventId={publicEventId} total={going.count} past={box.past} nightDate={line} signedIn={signedIn} faces={going.faces} returnTo={returnTo} onEmailSignIn={flags.signinPopup ? () => setSignInDoor('who') : undefined} onClose={() => setSheet(false)} />
        </Suspense>
      )}
      {signInDoor && (
        <Suspense fallback={null}>
          <SignInPopup
            door={signInDoor}
            night={{ name: eventName, startsAt, endsAt: nightFacts.endsAtLocal, going: going.countKnown ? going.count : null }}
            returnTo={returnTo}
            onRemember={signInDoor === 'going' ? () => writeGoingIntent({ eventId: publicEventId, occurrenceId }) : undefined}
            onClose={() => { clearGoingIntent(); setSignInDoor(null); }}
            onSignedIn={(href) => navigate(href, { replace: true })}
            onSignedInElsewhere={() => setSignInDoor(null)}
          />
        </Suspense>
      )}
      {authMounted && box.action?.kind === 'ask' && box.action.popup === 'auth' && (
        <Suspense fallback={null}>
          {/* The intent is written only when the person taps Sign in / Create account; any close stores nothing. */}
          <AuthPromptModal open={authOpen} onOpenChange={setAuthOpen} title={GOING_COPY.signInTitle} description={GOING_COPY.signInBody} returnTo={returnTo} onBeforeNavigate={() => writeGoingIntent({ eventId: publicEventId, occurrenceId })} onDismiss={() => clearGoingIntent()} pxSizes />
        </Suspense>
      )}
      {authMounted && box.action?.kind === 'ask' && box.action.popup === 'profile' && (
        <Suspense fallback={null}>
          <GoingProfilePrompt open={authOpen} onOpenChange={setAuthOpen} title={GOING_COPY.signInTitle} words={box.action.words} button={box.action.button} to={box.action.to}
            onGo={() => writeGoingIntent({ eventId: publicEventId, occurrenceId, unfinishedUserId: user?.id })}
            onDismiss={photoTo ? () => clearGoingIntent() : undefined} />
        </Suspense>
      )}
    </section>
  );
};

/** Renders nothing (and runs no RPC) while GOING_CHECKIN_ENABLED is off. */
export const RsvpBlock = (props: RsvpBlockProps) =>
  GOING_CHECKIN_ENABLED ? <RsvpBlockInner {...props} /> : null;

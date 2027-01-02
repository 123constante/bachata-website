// /claim/person/:token: one private link hands over a person's teacher page plus organiser pages. No switch.
// This is me -> (signed out: email and code) -> They're yours now -> the existing question and page steps -> their area.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useNoindexMeta } from '@/hooks/useNoindexMeta';
import { ORGANISER_AREA_HOME_PATH } from '@/lib/accountRouting';
import { DEFAULT_SIGNUP_ROLES } from '@/lib/auth-otp-routing';
import { TEACHER_LISTING_MESSAGE, dancerMessageUsUrl } from '@/lib/contactLinks';
import { flags } from '@/lib/featureFlags';
import { useSetupScreen } from '@/lib/focusMode';
import { useSeo } from '@/lib/seo/useSeo';
import { fetchMyRoles } from '@/modules/areas/home/rolesApi';
import { p3StartReview } from '@/modules/organiser/p3/shell/paths';
import { fetchOrganiserHome } from '@/modules/organiser/shared/selfServeApi';
import { openJourney } from '@/modules/teacher-way-in/journeyDoor';
import { useInviteTap } from '@/modules/teacher-way-in/useInviteTap';
import { HasProfile, InviteBroke, InviteEmail, InvitePage, InviteWait, LinkDead, LinkUsed, TooManyTries } from '@/modules/teacher-way-in/views/InviteScreens';
import { MessageUs } from '@/modules/teacher-way-in/views/JoinScreens';
import { CheckEmail } from './ClaimAnyonePage';
import { Partly, ThisIsMe, Yours, andList, type Gets } from './ClaimScreens';
import { areaForRoles, type ClaimRole } from './claimAnyoneApi';
import { peekPersonLink, personLinkPath, redeemPersonLink, toGets, type LinkPagePic, type Missed, type PersonRedeem } from './personLinkApi';

const AGAIN = 'Something went wrong. Try again.';
const HELP = <MessageUs href={dancerMessageUsUrl(TEACHER_LISTING_MESSAGE)} />;
/** Expired, replaced, undone, used by someone else, or not a link: one message. */
const Dead = () => <LinkDead line="Ask Ricky for a new one." help={HELP} />;
const LIVE = { networkMode: 'always', retry: 1, refetchOnWindowFocus: false, refetchOnReconnect: false, gcTime: 0 } as const;

/** What was not handed over, and why. */
function missedLine(missed: Missed[]): string {
  const taken = missed.filter((m) => m.reason === 'taken').map((m) => m.name);
  return [
    missed.some((m) => m.reason === 'has_teacher_page') ? 'Your account already has a teacher page, so the one in this link was not added.' : null,
    taken.length ? `${andList(taken)} ${taken.length > 1 ? 'were' : 'was'} taken by someone else.` : null,
  ].filter(Boolean).join(' ');
}

const ROLE_OF: Record<string, ClaimRole> = { teacher: 'teaching', dj: 'djing', dancer: 'dancing' };
/**
 * The database calls every person's own page "teacher", also a DJ's or a dancer's (17 of 87 on production, 2027-01-02).
 * Once it is theirs we know their roles: a page that is not a teacher's gets its own word and no teacher questions.
 */
function named(got: LinkPagePic[], roles: ClaimRole[] | null): { pages: LinkPagePic[]; gets: Gets[] } {
  const teaches = !roles || roles.includes('teaching');
  const pages = teaches ? got : got.map((p) => (p.kind === 'teacher' ? { ...p, missing: [] } : p));
  const word: Gets['kind'] = roles?.includes('djing') ? 'DJ page' : 'Dancer page';
  return { pages, gets: toGets(pages).map((g) => (!teaches && g.kind === 'Teacher page' ? { ...g, kind: word } : g)) };
}

function LinkScreen({ token }: { token: string }) {
  const link = personLinkPath(token);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [search] = useSearchParams();
  /** Back from the teacher questions: on to the organiser pages. */
  const onward = search.get('next') === 'pages';
  const { user, authStatus, signOut } = useAuth();
  // The email box stays up while its own code signs in (it leaves through /auth/callback and comes back here).
  const [signingIn, setSigningIn] = useState(false);
  const account = user && !user.is_anonymous && !signingIn ? user : null;
  const uid = account?.id ?? null;
  const resolving = authStatus === 'resolving' && !signingIn;

  const peek = useQuery({ queryKey: ['person-link', token, uid], queryFn: () => peekPersonLink(token), enabled: !resolving, ...LIVE });
  // The answer belongs to the account that got it: another account starts again.
  const [answer, setAnswer] = useState<{ uid: string; r: PersonRedeem } | null>(null);
  const fresh = answer && answer.uid === uid ? answer.r : null;
  // Theirs already (a reload, or Back): the same call gives what is still missing, and changes nothing.
  // 'used' for a signed-in account may be theirs too: signing in can link their own page before the link is claimed.
  const ask = peek.data?.status === 'mine' || (!!uid && peek.data?.status === 'used');
  const mine = useQuery({ queryKey: ['person-link-mine', token, uid], queryFn: () => redeemPersonLink(token), enabled: !fresh && ask, ...LIVE });
  const result = fresh ?? mine.data ?? null;
  const theirs = !!result && ['redeemed', 'partly', 'already_mine'].includes(result.status) && result.got.length > 0;
  const own = theirs && result.got.some((p) => p.kind === 'teacher');
  const rolesRead = useQuery({ queryKey: ['person-link-roles', token, uid], queryFn: fetchMyRoles, enabled: own, ...LIVE });
  const roles = rolesRead.data?.filter((r) => r.active && ROLE_OF[r.role]).map((r) => ROLE_OF[r.role]) ?? null;
  const { pages, gets } = named(theirs ? result.got : [], roles);

  const [seenPartly, setSeenPartly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lost, setLost] = useState(false);
  const acting = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  /** One thing at a time: two taps can land before the button greys out. */
  const run = async (work: () => Promise<void>, failed: () => void) => {
    if (acting.current) return;
    acting.current = true;
    setBusy(true);
    setError(null);
    try { await work(); } catch { if (alive.current) failed(); } finally {
      acting.current = false;
      if (alive.current) setBusy(false);
    }
  };

  const claim = () => run(async () => {
    if (!uid) return;
    const r = await redeemPersonLink(token);
    if (!alive.current) return;
    setAnswer({ uid, r });
    // The claim can merge profiles and adds seats: nothing read before it is still true. This link's own reads stay.
    void qc.invalidateQueries({ predicate: (q) => !String(q.queryKey[0]).startsWith('person-link') });
  }, () => setError(AGAIN));

  const switchAccount = () => run(async () => {
    if ((await signOut()) === 'failed') throw new Error('sign_out_failed');
  }, () => setError(AGAIN));

  /** The first organiser page with something missing, in its own steps; none = their area. Replace: Back never loops. */
  const goPages = useCallback(async () => {
    const todo = pages.find((p) => p.kind === 'organiser' && p.missing.length > 0);
    let href = own ? (roles ? areaForRoles(roles) : '/account/t') : ORGANISER_AREA_HOME_PATH;
    if (todo && flags.organiserP3 && flags.organiserSelfServe) {
      // The link's answer names pages without their id; the organiser home has both.
      const { organisers } = await fetchOrganiserHome();
      const at = organisers.find((o) => o.name.trim() === todo.name);
      if (at) href = p3StartReview(at.id);
    }
    if (alive.current) navigate(href, { replace: true });
  }, [pages, own, roles, navigate]);

  const finish = () => run(async () => {
    const asks = pages.some((p) => p.kind === 'teacher' && p.missing.length > 0);
    const href = asks ? await openJourney({ uid, way: 'link', back: link, next: `${link}?next=pages` }) : null;
    if (!alive.current) return;
    if (href) navigate(href); else await goPages();
  }, () => setError(AGAIN));

  const ready = theirs && (!own || !rolesRead.isPending);
  const going = onward && ready;
  const latest = useRef(goPages);
  useEffect(() => { latest.current = goPages; });
  useEffect(() => {
    if (going && !lost) latest.current().catch(() => { if (alive.current) setLost(true); });
  }, [going, lost]);

  const open = !resolving && !result && peek.data?.status === 'open';
  const door = useInviteTap({ link, signedIn: !!uid, open, run: () => void claim() });
  const authHref = (mode: 'signup' | 'signin') => `/auth?mode=${mode}&returnTo=${encodeURIComponent(link)}`;

  if (!result && peek.isError) return <InviteBroke onAgain={() => void peek.refetch()} />;
  if (!result && mine.isError) return <InviteBroke onAgain={() => void mine.refetch()} />;
  if (lost) return <InviteBroke onAgain={() => setLost(false)} />;
  if (resolving || (!result && (!peek.data || ask))) return <InviteWait />;
  if (theirs) {
    if (!ready || onward) return <InviteWait />;
    if (result.status === 'partly' && !seenPartly) return <Partly missed={missedLine(result.missed)} got={gets} onNext={() => setSeenPartly(true)} />;
    return <Yours gets={gets} todo={pages.some((p) => p.missing.length > 0)} busy={busy} error={error} onNext={() => void finish()} />;
  }
  if (result?.status === 'email_unproven') return <CheckEmail returnTo={link} email={account?.email} onProven={() => { setAnswer(null); void claim(); }} />;
  if (result?.status === 'rate_limited') return <TooManyTries />;
  // Nothing could be handed over because this account has a teacher page of its own.
  if (result?.missed.some((m) => m.reason === 'has_teacher_page')) return <HasProfile />;
  if (!open) return !uid && peek.data?.status === 'used' ? <LinkUsed signIn={authHref('signin')} /> : <Dead />;
  if (door.asking) return (
    <InviteEmail
      returnTo={link} surface="person_link" onChecking={setSigningIn} authHref={authHref} busy={signingIn} onBack={door.forget}
      // The link does not say what they are (teacher, DJ or dancer): the page brings its own roles when it is claimed.
      signUpRole={{ role: 'dancer', roles: [...DEFAULT_SIGNUP_ROLES] }}
    />
  );
  return (
    <ThisIsMe
      name={peek.data.name ?? 'This person'} city={peek.data.city ?? undefined} page={peek.data.pageOnly} gets={toGets(peek.data.gets)}
      email={account ? account.email ?? 'this account' : null} busy={busy} error={error} onMe={door.tap} onSwitch={() => void switchAccount()}
    />
  );
}

export default function PersonLinkPage() {
  useNoindexMeta(true);
  useSeo({ title: 'Claim your pages', description: 'Make your pages yours on Bachata Calendar.' });
  const { token = '' } = useParams<{ token: string }>();
  // Every screen of this link has the small header with "Not now", the dead link too (as drawn).
  useSetupScreen(true);
  // key: a new token starts clean, so a late answer for the old one never shows.
  return <InvitePage testId="person-link"><LinkScreen key={token} token={token} /></InvitePage>;
}

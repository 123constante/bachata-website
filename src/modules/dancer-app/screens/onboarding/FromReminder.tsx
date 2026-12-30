import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { useAuth } from '@/hooks/useAuth';
import { APP_HOME_PATH, resumeHref, resumeStart } from '@/lib/accountRouting';
import { photoOnly } from '@/lib/authRouting';
import { loadBringBackFonts } from '@/pages/bringBackFonts';
import { useMyDancerEdit } from '../../api/useMyDancerEdit';
import { firstRequiredStage } from './model';
import { posterLeftWords, teacherLeftWords } from './modelV3';
import { PosterLoading } from './PosterFrame';
import { journeyDue, journeyOn, markVisit, startJourney } from '@/modules/teacher-way-in/journeyDoor';
import { questionsHref } from '@/modules/setup-profile/questionOrder';
import { readCapped } from '@/modules/setup-profile/useMoreQuestions';
import { WelcomeBack } from './WelcomeBack';
import { WrongAccount } from './WrongAccount';

const READ_CAP_MS = 15_000;

type Link = { valid: false } | { valid: true; match: boolean; hint: string };

/** Whose reminder is it? Read only. Throws when there is no clear answer. */
const readLink = async (token: string): Promise<Link> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const { data, error } = await Promise.race([
      rpcLoose('photo_nudge_resume_v1', { p_resume: token }),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), READ_CAP_MS); }),
    ]);
    if (error) throw new Error(error.message);
    const d = data as { ok?: unknown; reason?: unknown; match?: unknown; masked_email?: unknown } | null;
    if (d?.ok === true && typeof d.match === 'boolean') return { valid: true, match: d.match, hint: typeof d.masked_email === 'string' ? d.masked_email : 'another email' };
    if (d?.ok === false && d.reason === 'link_not_valid') return { valid: false };
    throw new Error('unexpected answer');
  } finally {
    clearTimeout(timer);
  }
};

/**
 * /app/welcome?r=<token>, signed in (AuthGuard brings a signed-out person back to this same address). The questions are
 * not drawn until the server says the reminder is this account's, so the wrong account's profile is never changed.
 */
const FromReminder = ({ token }: { token: string }) => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const link = useQuery({ queryKey: ['reminder-link', user?.id ?? null, token], queryFn: () => readLink(token), enabled: Boolean(user?.id), retry: false, staleTime: Infinity });
  const { data: profile, isError: noProfile, isFetching: reading } = useMyDancerEdit({ refetchOnMount: 'always', retry: false });
  // A teacher with a compulsory blank: the one teacher journey, not the dancer questions. Read once the link is known to be theirs.
  const uid = user?.id;
  const theirs = !!link.data && (!link.data.valid || link.data.match);
  const teach = useQuery({ queryKey: ['reminder-teach', uid ?? null], queryFn: () => journeyDue(uid, 'link'), enabled: journeyOn() && theirs && !!uid, retry: false, networkMode: 'always', refetchOnMount: 'always' });
  // The must-answer questions after the four: the server's own list.
  const more = useQuery({ queryKey: ['reminder-more', uid ?? null], queryFn: readCapped, enabled: theirs && !!uid, retry: false, networkMode: 'always', gcTime: 0 });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const leaving = useRef(false);
  useEffect(() => loadBringBackFonts(), []);

  const switchAccount = async () => {
    if (leaving.current) return;
    leaving.current = true;
    setBusy(true);
    setFailed(false);
    // Signed out here, AuthGuard opens the sign-in with this same address as the way back.
    const outcome = await signOut().catch(() => 'failed' as const);
    if (outcome !== 'failed') return;
    leaving.current = false;
    setBusy(false);
    setFailed(true);
  };

  if (link.isError && !link.isFetching) {
    return (
      <div className="bb bb-app" data-testid="reminder-link-error">
        <div className="bb-pad">
          <div role="alert" className="bb-err">That did not work. Check your connection and try again.</div>
          <button type="button" className="bb-go" data-testid="reminder-retry" onClick={() => void link.refetch()}>Try again</button>
          <button type="button" className="bb-line" onClick={() => navigate('/')}>Go to Bachata Calendar</button>
        </div>
      </div>
    );
  }
  if (!link.data) return <PosterLoading />;
  if (link.data.valid && !link.data.match) {
    return <WrongAccount signedInAs={user?.email ?? 'another account'} hint={link.data.hint} busy={busy} failed={failed} onSwitch={() => void switchAccount()} onHome={() => navigate('/')} />;
  }
  // The questions' own screen says what went wrong with the profile, and offers "Try again".
  if (noProfile && !profile) return <Navigate to={resumeHref(null)} replace />;
  // Not a kept copy: an answer saved elsewhere must not show as left.
  if (!profile || reading) return <PosterLoading />;
  if (journeyOn() && uid && !teach.isFetchedAfterMount) return <PosterLoading />;
  if (teach.data && uid && link.data.valid) {
    const due = teach.data;
    return (
      <WelcomeBack
        firstName={(profile.first_name ?? '').trim()}
        left={teacherLeftWords(due.missing)}
        onStep={() => navigate(startJourney({ uid, way: 'visit', back: APP_HOME_PATH }, due), { replace: true })}
        onNotNow={() => { markVisit(uid); navigate(APP_HOME_PATH, { replace: true }); }}
      />
    );
  }
  if (more.isPending) return <PosterLoading />;
  const musts = more.data?.more ?? [];
  const fourDone = firstRequiredStage(profile.strength.missing) === null;
  // A failed read never counts as finished: the questions' own screen says so, with "Try again".
  if (fourDone && more.data && musts.length === 0) return <Navigate to={APP_HOME_PATH} replace />;
  const onlyPhoto = musts.length === 0 && photoOnly(profile.strength.missing.filter((m) => m === 'first_name' || m === 'city' || m === 'role' || m === 'photo'));
  const start = fourDone ? questionsHref(null) : resumeStart(onlyPhoto ? 'photo' : 'questions', null);
  // A forged or old link is a plain visit: what is left to ask, no welcome.
  if (!link.data.valid) return <Navigate to={start} replace />;
  return (
    <WelcomeBack
      firstName={(profile.first_name ?? '').trim()}
      left={onlyPhoto ? ['your photo'] : posterLeftWords(profile, musts)}
      onStep={() => navigate(start, { replace: true })}
      onNotNow={() => navigate(APP_HOME_PATH, { replace: true })}
    />
  );
};

export default FromReminder;

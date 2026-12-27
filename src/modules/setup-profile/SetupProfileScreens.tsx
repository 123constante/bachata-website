import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { getSupabase } from '@/integrations/supabase/getSupabase';
import { SIGN_OUT_FAILED, useSignOutToHome } from '@/components/account/profiles/signOutToHome';
import { ACCOUNT_SETTINGS_LABEL, ACCOUNT_SETTINGS_PATH } from '@/lib/accountRouting';
import { FOCUS_NOT_NOW_LABEL } from '@/lib/focusMode';
import { invalidateMyPersonaCaches } from '@/lib/myPersona';
import { NO_PROFILE_CONTACT_LABEL, NO_PROFILE_CONTACT_URL, type ProfileCompletion, type ProfileField } from '@/lib/profileCompletion';
import { checkSetupProfile, runSetupProfile, type SetupProfileAnswer } from './setupProfileApi';
import type { MustKey } from './profileFinishApi';
import { writeSetupMarker, type SetupMarker } from './setupMarker';
import './setupProfile.css';

const FIELD_WORDS: Record<ProfileField | MustKey, string> = {
  nationality: 'nationality',
  start_year: 'start year',
  partner: 'partner answer',
  whatsapp: 'WhatsApp',
  first_name: 'name',
  based_city_id: 'city',
  dance_role: 'dance role',
  avatar_url: 'a photo',
};

/** A brand new profile lacks all three. */
const ALL_MORE: readonly MustKey[] = ['nationality', 'start_year', 'partner'];

const questionsLead = (missing: readonly (ProfileField | MustKey)[]): string => {
  if (missing.length === 0) return '';
  const words = missing.map((f) => FIELD_WORDS[f]);
  const list = words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0];
  return `${missing.length} quick ${missing.length === 1 ? 'question' : 'questions'}: ${list}.`;
};

/** No count: the setup check knows only the gate's fields of a hidden profile. */
const RESTORE_LEAD = 'Your old details are still here. We only ask for what is missing.';

const gatedLead = (returnTo: string): string =>
  /^\/account\/o/i.test(returnTo) || /[?&]claim=1(&|$)/.test(returnTo)
    ? 'Set up your profile first, then your organiser page.'
    : 'Set up your profile first, then your account page.';

type Props = {
  gated: boolean;
  returnTo: string;
  /** Today's "Not now": skipFinishProfileForSession, then go to returnTo. */
  onSkip: () => void;
  refetchCompletion: () => Promise<ProfileCompletion>;
  /** Back on question 1: the Welcome again, no setup call. Its button runs `onContinue` and writes nothing. */
  resume?: { outcome: SetupMarker; missing: readonly ProfileField[]; more: readonly MustKey[]; profileId: string | null; onContinue: () => void };
};

type Shown = { kind: 'answer'; answer: SetupProfileAnswer } | null;

const metaString = (meta: Record<string, unknown> | undefined, keys: string[]): string | null => {
  for (const k of keys) {
    const v = meta?.[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return null;
};

export default function SetupProfileScreens({ gated, returnTo, onSkip, refetchCompletion, resume }: Props) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { signOutToHome, busy: signingOut } = useSignOutToHome();
  const [signOutNote, setSignOutNote] = useState<string | null>(null);
  const [tapping, setTapping] = useState(false);
  const tapLock = useRef(false);
  const [tapFailed, setTapFailed] = useState(false);
  const [fromTap, setFromTap] = useState<Shown>(null);
  const [staleFailed, setStaleFailed] = useState(false);

  const check = useQuery({
    queryKey: ['setup-profile-check', user?.id ?? null],
    queryFn: checkSetupProfile,
    enabled: Boolean(user?.id) && !resume,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const answer: SetupProfileAnswer | null = resume
    ? { outcome: resume.outcome, missing: [...resume.missing], done: false, profileId: resume.profileId }
    : fromTap?.answer ?? check.data ?? null;

  // `ready`: the client cache is stale. Invalidate and refetch once; if completion still says no_profile, say so.
  const staleRan = useRef(false);
  const [staleTry, setStaleTry] = useState(0);
  useEffect(() => {
    if (answer?.outcome !== 'ready' || staleRan.current) return;
    staleRan.current = true;
    void (async () => {
      try {
        await invalidateMyPersonaCaches(queryClient);
        const fresh = await refetchCompletion();
        // A dropped refetch does not throw: it answers `error`.
        if (fresh.status === 'no_profile' || fresh.status === 'error') setStaleFailed(true);
      } catch {
        setStaleFailed(true);
      }
    })();
  }, [answer?.outcome, queryClient, refetchCompletion, staleTry]);

  // Own row first (name + photo), the sign-in's metadata second. A failed read never blocks.
  const profileId = answer?.outcome === 'restore' ? answer.profileId : null;
  const row = useQuery({
    queryKey: ['setup-profile-name', profileId],
    enabled: Boolean(profileId),
    retry: false,
    queryFn: async () => {
      const supabase = await getSupabase();
      const { data } = await supabase.from('dancer_profiles').select('first_name, avatar_url').eq('id', profileId as string).maybeSingle();
      return (data ?? null) as { first_name: string | null; avatar_url: string | null } | null;
    },
  });
  const meta = user?.user_metadata as Record<string, unknown> | undefined;
  const name = row.data?.first_name?.trim() || metaString(meta, ['first_name', 'given_name', 'full_name', 'name'])?.split(/\s+/)[0] || null;
  const photo = row.data?.avatar_url || metaString(meta, ['avatar_url', 'picture']);

  const tap = async () => {
    if (resume) {
      resume.onContinue();
      return;
    }
    if (tapLock.current) return;
    tapLock.current = true;
    setTapping(true);
    setTapFailed(false);
    try {
      const a = await runSetupProfile(queryClient);
      if (a.outcome === 'contact' || a.outcome === 'self_delete') {
        setFromTap({ kind: 'answer', answer: a });
        return;
      }
      if (user?.id && (a.outcome === 'restore' || a.outcome === 'create')) writeSetupMarker(user.id, a.outcome);
      await refetchCompletion();
    } catch {
      setTapFailed(true);
    } finally {
      tapLock.current = false;
      setTapping(false);
    }
  };

  const doSignOut = async () => {
    setSignOutNote(null);
    const outcome = await signOutToHome();
    if (outcome === 'failed') setSignOutNote(SIGN_OUT_FAILED);
  };

  const who = user?.email ? (
    <div className="who">
      <span className="em">{user.email}</span>
      <span aria-hidden="true">&middot;</span>
      <button type="button" disabled={signingOut} onClick={() => void doSignOut()}>Not you? Sign out</button>
    </div>
  ) : null;
  const signOutLine = signOutNote ? <p role="alert" className="err">{signOutNote}</p> : null;

  const leave = gated ? (
    <Link to="/" className="q">Back to the calendar</Link>
  ) : (
    <button type="button" className="q" onClick={onSkip}>{FOCUS_NOT_NOW_LABEL}</button>
  );
  const settings = <Link to={ACCOUNT_SETTINGS_PATH} className="q">{ACCOUNT_SETTINGS_LABEL}</Link>;

  const checking = (
    <div className="spf" aria-busy="true" data-testid="setup-profile-checking">
      <div className="top" />
      <h1>One moment</h1>
      <div className="sk s" />
      <div className="sk" />
      <div className="sk" />
    </div>
  );

  if (!resume && check.isPending && !fromTap) return checking;

  if (!resume && (check.isError || staleFailed)) {
    return (
      <div className="spf" data-testid="setup-profile-check-failed">
        <div className="top" />
        {who}
        {signOutLine}
        <p className="stamp">Hmm</p>
        <h1>We couldn&rsquo;t check your profile</h1>
        <p className="lead">Check your connection and try again.</p>
        <div className="sp" />
        <button
          type="button"
          className="go"
          onClick={() => {
            setStaleFailed(false);
            staleRan.current = false;
            // The check may answer `ready` again, so the effect needs its own nudge.
            setStaleTry((n) => n + 1);
            void check.refetch();
          }}
        >
          Try again
        </button>
        {leave}
        {settings}
      </div>
    );
  }

  if (!answer || answer.outcome === 'ready') return checking;

  if (answer.outcome === 'contact') {
    return (
      <div className="spf" data-testid="setup-profile-contact">
        <div className="top" />
        {who}
        {signOutLine}
        <p className="stamp">One quick thing</p>
        <h1 className="big">Let&rsquo;s sort this together</h1>
        <p className="lead">Message us and we&rsquo;ll set up your profile with you. You can still browse events.</p>
        <div className="sp" />
        <a className="go" href={NO_PROFILE_CONTACT_URL} target="_blank" rel="noopener noreferrer">{NO_PROFILE_CONTACT_LABEL}</a>
        {leave}
        {settings}
      </div>
    );
  }

  if (answer.outcome === 'self_delete') {
    return (
      <div className="spf" data-testid="setup-profile-delete">
        <div className="top" />
        {who}
        {signOutLine}
        <p className="stamp">On hold</p>
        <h1 className="big">Your account is set to be deleted</h1>
        <p className="lead">Want to keep it? Change that in Account settings.</p>
        <div className="sp" />
        <Link to={ACCOUNT_SETTINGS_PATH} className="go">Open Account settings</Link>
        {leave}
      </div>
    );
  }

  const restore = answer.outcome === 'restore';
  const lead = resume ? (restore ? RESTORE_LEAD : questionsLead([...answer.missing, ...resume.more])) : gated ? gatedLead(returnTo) : restore ? RESTORE_LEAD : questionsLead([...answer.missing, ...ALL_MORE]) || 'A quick set-up and you are in.';
  const initial = name ? Array.from(name)[0].toUpperCase() : null;
  return (
    <div className="spf" data-testid={restore ? 'setup-profile-restore' : 'setup-profile-create'}>
      <div className="top" />
      {who}
      {signOutLine}
      <div className="ring" aria-hidden="true">
        {restore ? (photo ? <img src={photo} alt="" /> : initial ?? <>&#128075;</>) : <>&#128075;</>}
      </div>
      <p className="kick">{restore ? 'Welcome back' : 'Welcome'}</p>
      <h1 className="big">{restore ? (name ? `${name}, good to see you` : 'Good to see you') : <>Let&rsquo;s get you on the floor</>}</h1>
      <p className="lead">{lead}</p>
      <div className="sp" />
      {tapFailed && (
        <p role="alert" className="err">We couldn&rsquo;t set up your profile. Check your connection and try again.</p>
      )}
      <button type="button" className="go" disabled={tapping} onClick={() => void tap()}>
        {tapping ? <>Setting up&hellip;</> : resume ? 'Continue' : 'Set up my profile'}
      </button>
      {restore && <p className="why">Your profile will show on the site again.</p>}
      {leave}
      {settings}
    </div>
  );
}

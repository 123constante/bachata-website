// The profile check INSIDE the teacher area: only the missing things, one per screen, one save at the end.
// No redirect, no Skip. Saved with the one self-serve write path (lib/saveMyDancerProfile), only the fields that were missing.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { CityPicker } from '@/components/ui/city-picker';
import { useAuth } from '@/hooks/useAuth';
import type { DanceRoleValue } from '@/lib/auth-otp-routing';
import { ADD_CITY_MESSAGE, PROFILE_HELP_MESSAGE, TEACHER_LISTING_MESSAGE, dancerMessageUsUrl } from '@/lib/contactLinks';
import { finishScreenNotice, type ProfileField } from '@/lib/profileCompletion';
import { saveMyDancerProfile, type SaveMyDancerProfileInput } from '@/lib/saveMyDancerProfile';
import { useProfileCompletion } from '@/hooks/useProfileCompletion';
import { AREA_PATHS, isRoleAreaPath } from '@/lib/areaPaths';
import { getSupabase } from '@/integrations/supabase/getSupabase';
import { cleanFirstName, firstNameProblem } from '@/modules/dancer-app/firstNameRule';
import { loadEmberFont } from '@/modules/organiser/ui';
import { useSetupScreen } from '@/lib/focusMode';
import SetupPromptCard from '@/modules/setup-profile/SetupPromptCard';
import { Go, Quiet } from '../shared/look/parts';
import { RoleAreaWait } from '../shared/RoleAreaWait';
import { readRowDraft, writeRowDraft } from '../shared/rowDraft';
import { Bar, Chips } from '../shared/screens/RowEditor';
import { PHOTO_LINE, PHOTO_TITLE, YourPhoto } from '../shared/screens/YourPhoto';
import '../shared/look/teacherArea.css';
import '../shared/look/editDetails.css';
import { ensureMyTeachingRole, type TeachingRoleStatus } from './ensureMyTeachingRole';
// Same reset the dancer gate uses; inlined so this area never imports the dancer-app module (isolation rule c).
const resetDancerGate = (client: QueryClient): void => {
  void client.resetQueries({ queryKey: ['profile-completion'] });
};

const SAVE_ERROR = 'We could not save. Your answers are kept. Try again.';
const TITLE = 'Your profile';
/** The order the things are asked in. */
const ORDER: readonly ProfileField[] = ['first_name', 'avatar_url', 'based_city_id', 'dance_role'];
const QUESTION: Record<ProfileField, string> = {
  first_name: 'What is your first name?',
  avatar_url: PHOTO_TITLE,
  based_city_id: 'Which city are you in?',
  dance_role: 'What do you dance?',
};
const ROLES: readonly { value: DanceRoleValue; label: string }[] = [
  { value: 'Leader', label: 'Leader' }, { value: 'Follower', label: 'Follower' }, { value: 'Lead and Follow', label: 'Both' },
];
/** Which thing is asked now (?check=), so the phone's Back and a reload stay in the check. */
const STEP_PARAM = 'check';
const DRAFT_SLOT = 'check';

type Answers = { first_name: string; based_city_id: string; dance_role: DanceRoleValue | ''; avatar_url: string };
const EMPTY: Answers = { first_name: '', based_city_id: '', dance_role: '', avatar_url: '' };

/** A stored first name the rule refuses is asked again: it shows in the box. */
const fetchStoredFirstName = async (profileId: string): Promise<string> => {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from('dancer_profiles').select('first_name').eq('id', profileId).maybeSingle();
  if (error) throw error;
  return data?.first_name ?? '';
};

const Page = ({ children, testid }: { children: ReactNode; testid?: string }) => (
  <div className="th te-full" data-look="pale" data-role="teacher"><div className="te-page" data-testid={testid}>{children}</div></div>
);
const Help = ({ words, message }: { words: string; message: string }) => (
  <a className="th-quiet" href={dancerMessageUsUrl(message)} target="_blank" rel="noreferrer">{words}</a>
);
const Head = ({ title, line }: { title: string; line?: string }) => (
  <div><h2 className="te-big">{title}</h2>{line ? <p className="te-line" style={{ marginTop: 6 }}>{line}</p> : null}</div>
);

interface Typed { answers: Answers; cityName: string | null; nameTouched: boolean }

function Form({ missing, onSaved }: { missing: ProfileField[]; onSaved: (cityName: string | null, status: TeachingRoleStatus) => void }) {
  const qc = useQueryClient();
  const uid = useAuth().user?.id;
  const navigate = useNavigate();
  const { pathname, search, state } = useLocation();
  const [params] = useSearchParams();
  const completion = useProfileCompletion();
  // Kept in this tab, so a reload loses nothing.
  const [typed, setTyped] = useState<Typed>(() => {
    const kept = readRowDraft<Typed>(uid, DRAFT_SLOT);
    return { answers: { ...EMPTY, ...kept?.answers }, cityName: kept?.cityName ?? null, nameTouched: kept?.nameTouched === true };
  });
  const put = (p: Partial<Answers>, more: Partial<Omit<Typed, 'answers'>> = {}) => setTyped((t) => ({ ...t, ...more, answers: { ...t.answers, ...p } }));
  useEffect(() => {
    writeRowDraft(uid, DRAFT_SLOT, typed.nameTouched || Object.values(typed.answers).some(Boolean) ? typed : null);
  }, [uid, typed]);
  const [nameTried, setNameTried] = useState(false);
  const stored = useQuery({
    queryKey: ['teacher-check-first-name', completion.profileId],
    queryFn: () => fetchStoredFirstName(completion.profileId as string),
    enabled: missing.includes('first_name') && Boolean(completion.profileId),
    retry: false,
  });
  // Until the box is touched it shows the stored name; a late read never replaces what was typed.
  const a: Answers = typed.nameTouched ? typed.answers : { ...typed.answers, first_name: stored.data ?? '' };
  const [photoBusy, setPhotoBusy] = useState(false);
  const [zoomWait, setZoomWait] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  // The re-check after a save did not say complete: the form stays, with what is left.
  const [recheck, setRecheck] = useState('');
  const inFlight = useRef(false);

  const steps = ORDER.filter((f) => missing.includes(f));
  const nameProblem = a.first_name.trim() ? firstNameProblem(a.first_name) : null;
  const answered = (f: ProfileField) => a[f].trim().length > 0 && (f !== 'first_name' || !nameProblem);
  // Never past a question that has no answer yet (an old link, or an answer that went away).
  const open = steps.findIndex((f) => !answered(f));
  const reach = open === -1 ? steps.length - 1 : open;
  const i = Math.max(0, Math.min(steps.indexOf(params.get(STEP_PARAM) as ProfileField), reach));
  const step = steps[i];
  const last = i === steps.length - 1;
  const nameError = nameTried || !typed.nameTouched ? nameProblem : null;
  const filled = a[step].trim().length > 0;

  const at = (f: ProfileField) => {
    const q = new URLSearchParams(search);
    q.set(STEP_PARAM, f);
    return `${pathname}?${q}`;
  };
  const back = () => {
    if (inFlight.current || photoBusy) return;
    setSaveError(false);
    if ((state as { checked?: boolean } | null)?.checked) navigate(-1);
    else if (i > 0) navigate(at(steps[i - 1]), { replace: true });
    else navigate(AREA_PATHS.areas);
  };

  const save = async () => {
    // The ref, not only `saving`: two taps in one tick both see saving=false.
    if (inFlight.current || photoBusy || !steps.every(answered)) return;
    inFlight.current = true;
    setSaving(true);
    setSaveError(false);
    setRecheck('');
    try {
      const body: SaveMyDancerProfileInput = {};
      const need = (f: ProfileField) => missing.includes(f);
      if (need('first_name')) body.first_name = cleanFirstName(a.first_name);
      if (need('based_city_id')) body.based_city_id = a.based_city_id;
      if (need('dance_role')) body.dance_role = a.dance_role;
      if (need('avatar_url')) body.avatar_url = a.avatar_url;
      await saveMyDancerProfile(body);
      // Ask for the teaching role BEFORE the re-check, so the area never opens ahead of the answer (never throws).
      const status = await ensureMyTeachingRole();
      const fresh = await completion.refetch();
      resetDancerGate(qc);
      // Open the area only on a re-check that says complete; otherwise keep the typed answers.
      if (fresh.status === 'complete') {
        writeRowDraft(uid, DRAFT_SLOT, null);
        onSaved(typed.cityName, status);
      }
      else setRecheck(finishScreenNotice(fresh, true));
    } catch {
      setSaveError(true);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };
  const next = () => {
    setNameTried(true);
    if (!answered(step) || photoBusy || inFlight.current) return;
    if (last) void save();
    else navigate(at(steps[i + 1]), { state: { checked: true } });
  };

  const count = steps.length > 1 ? `${i + 1} of ${steps.length}. ` : '';
  const line = `${count}${step === 'avatar_url' ? PHOTO_LINE : i > 0 ? '' : 'Then you can use your teacher area.'}`.trim();
  const label = saving ? 'Saving\u2026'
    : photoBusy ? (zoomWait ? 'Finish choosing your photo first.' : 'Wait for your photo to finish uploading.')
      : step === 'avatar_url' && !filled ? 'Add a photo to go on' : last ? 'Save and open my teacher area' : 'Next';

  return (
    <div className="th te-full" data-look="pale" data-role="teacher">
      <form className="te-page" data-testid="teacher-check" data-step={step} onSubmit={(e) => { e.preventDefault(); next(); }}>
        <Bar title={TITLE} onBack={back} backDisabled={saving || photoBusy} backTestid={i > 0 ? 'checkback' : 'back'} />
        <Head title={QUESTION[step]} line={line} />
        {step === 'first_name' ? (
          <div>
            <label className="te-label" htmlFor="teacher-check-name">First name</label>
            <input id="teacher-check-name" className="th-input" autoComplete="given-name" maxLength={80} aria-invalid={nameError ? true : undefined} aria-describedby={nameError ? 'teacher-check-name-error' : undefined} value={a.first_name} onChange={(e) => { setNameTried(false); put({ first_name: e.target.value }, { nameTouched: true }); }} />
            {nameError ? <p role="alert" id="teacher-check-name-error" className="te-err" style={{ marginTop: 6 }} data-testid="teacher-check-name-error">{nameError}</p> : null}
          </div>
        ) : null}
        {step === 'avatar_url' ? <YourPhoto value={a.avatar_url || null} onChange={(url) => put({ avatar_url: url })} onBusy={setPhotoBusy} onWaiting={setZoomWait} userId={completion.profileId ?? ''} name={a.first_name.trim() || null} disabled={saving} /> : null}
        {step === 'based_city_id' ? (
          <div>
            <p className="te-label">Choose your city</p>
            <CityPicker anyCity aria-label="City" placeholder="Start typing your city" className="th-input" value={a.based_city_id || undefined} onChange={(id, c) => put({ based_city_id: id }, { cityName: c?.name ?? null })} />
          </div>
        ) : null}
        {step === 'dance_role' ? <Chips label="Dance role" options={ROLES} picked={[a.dance_role]} onPick={(v) => put({ dance_role: v as DanceRoleValue })} /> : null}
        {saveError ? <p role="alert" className="te-err" data-testid="teacher-check-save-error">{SAVE_ERROR}</p> : null}
        {recheck ? <p role="status" className="te-line" data-testid="teacher-check-recheck">{recheck}</p> : null}
        <div className="te-foot">
          <Go onClick={next} disabled={!filled || saving || photoBusy} testid="teacher-check-next">{label}</Go>
          {step === 'avatar_url' ? <Help words="Cannot add a photo? Message us" message={PROFILE_HELP_MESSAGE} /> : null}
          {step === 'based_city_id' ? <Help words="Cannot find your city? Message us" message={ADD_CITY_MESSAGE} /> : null}
        </div>
      </form>
    </div>
  );
}

const SAVED = 'Your profile is saved.';
const DUPLICATE_LINE = 'We think you may already be listed as a teacher, so we have not added a second page. Message us and we will link them.';
const NOT_LISTED_LINE = 'We could not put you on the Teachers page yet. Message us and we will sort it.';

/** After the check saves: what happened, then the area. */
function SavedScreen({ city, status, onGo }: { city: string | null; status: TeachingRoleStatus; onGo: () => void }) {
  if (status === 'created' || status === 'exists') {
    return (
      <Page testid="teacher-check-saved">
        <Bar title={TITLE} />
        <div className="te-one" role="status">
          <span className="te-ring" aria-hidden="true"><Check size={44} /></span>
          <h2 className="te-big">You are on the Teachers page.</h2>
          <p className="te-line">{city ? `${city}, with your photo.` : 'With your photo.'}</p>
        </div>
        <div className="te-foot"><Go onClick={onGo}>Continue</Go></div>
      </Page>
    );
  }
  return (
    <Page testid="teacher-check-listing-notice">
      <Bar title={TITLE} />
      <div role="status"><Head title={SAVED} line={status === 'possible_duplicate' ? DUPLICATE_LINE : NOT_LISTED_LINE} /></div>
      <div className="te-foot">
        <a className="th-go" href={dancerMessageUsUrl(TEACHER_LISTING_MESSAGE)} target="_blank" rel="noreferrer">Message us</a>
        <Quiet center onClick={onGo}>Done</Quiet>
      </div>
    </Page>
  );
}

/** Wraps the teacher area's routes: the check while the profile is incomplete, the area (untouched) otherwise. */
export function TeacherAreaWithCheck({ children }: { children: ReactNode }) {
  const completion = useProfileCompletion();
  const client = useQueryClient();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  // A failed read opens the area. The Switch pill in it then asks the same read again, which reads "loading": the area
  // stays open meanwhile, or it would close, fail and open again for ever.
  const [openedOnError, setOpenedOnError] = useState(false);
  if (completion.status === 'error' && !openedOnError) setOpenedOnError(true);
  const [savedCity, setSavedCity] = useState<{ name: string | null; status: TeachingRoleStatus; seen: boolean } | null>(null);
  // F1: a profile finished elsewhere opens the area complete and the check never runs, so ask for the
  // teaching role once per mount. Never when the check was shown (its save() already asked). Result ignored; never throws.
  useEffect(() => { loadEmberFont(); }, []);
  const checkShown = useRef(false);
  const roleAsked = useRef(false);
  if (completion.status === 'incomplete' || completion.status === 'no_profile') checkShown.current = true;
  // No site nav while the form (or the no-profile card) is showing; back after the save and on leaving the route.
  useSetupScreen((completion.status === 'incomplete' || completion.status === 'no_profile' || savedCity?.seen === false) && !savedCity?.seen);
  useEffect(() => {
    if (completion.status !== 'complete' || checkShown.current || roleAsked.current) return;
    roleAsked.current = true;
    void ensureMyTeachingRole();
  }, [completion.status]);
  if (completion.status === 'loading' && !openedOnError && isRoleAreaPath(pathname)) {
    // A request that hangs is dropped first: asking again would only wait for the same one.
    const again = async () => {
      await Promise.all(['profile-completion', 'my-persona-id'].map((key) => client.cancelQueries({ queryKey: [key] })));
      await completion.refetch();
    };
    return <RoleAreaWait role="teacher" onRetry={() => void again()} />;
  }
  if (completion.status === 'loading' && !openedOnError) return <div className="org-theme min-h-[100dvh]" aria-busy="true" data-testid="teacher-check-loading" />;
  // No dancer profile: a save here can never succeed (no persona to write to), so no form. The area stays closed on the set-up card only.
  if (completion.status === 'no_profile' && !savedCity) {
    return <Page><div data-testid="teacher-check-no-profile"><SetupPromptCard /></div></Page>;
  }
  if (completion.status === 'incomplete' && !savedCity) {
    return (
      <Form
        missing={completion.missing}
        onSaved={(name, status) => {
          // The question leaves the address, so Back or a reload never opens it again. Not a teacher: nothing to tell.
          const q = new URLSearchParams(search);
          q.delete(STEP_PARAM);
          navigate(`${pathname}${q.size > 0 ? `?${q}` : ''}`, { replace: true });
          setSavedCity({ name, status, seen: status === 'not_teacher' });
        }}
      />
    );
  }
  if (savedCity && !savedCity.seen) return <SavedScreen city={savedCity.name} status={savedCity.status} onGo={() => setSavedCity({ ...savedCity, seen: true })} />;
  return <>{children}</>;
}

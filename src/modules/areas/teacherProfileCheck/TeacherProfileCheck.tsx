// Teacher onboarding S2b: the profile check INSIDE the teacher area.
// No redirect, no Skip. Saved with the
// one self-serve write path (lib/saveMyDancerProfile), only the fields that were missing.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CityPicker } from '@/components/ui/city-picker';
import { AvatarUpload } from '@/components/profile/AvatarUpload';
import { DanceRolePicker } from '@/components/profile/DanceRolePicker';
import type { DanceRoleValue } from '@/lib/auth-otp-routing';
import { ADD_CITY_MESSAGE, PROFILE_HELP_MESSAGE, TEACHER_LISTING_MESSAGE, dancerMessageUsUrl } from '@/lib/contactLinks';
import {
  PROFILE_FIELDS, finishScreenNotice, type ProfileField,
} from '@/lib/profileCompletion';
import { saveMyDancerProfile, type SaveMyDancerProfileInput } from '@/lib/saveMyDancerProfile';
import { useProfileCompletion } from '@/hooks/useProfileCompletion';
import { isRoleAreaPath } from '@/lib/areaPaths';
import { getSupabase } from '@/integrations/supabase/getSupabase';
import { cleanFirstName, firstNameProblem } from '@/modules/dancer-app/firstNameRule';
import { useSetupScreen } from '@/lib/focusMode';
import SetupPromptCard from '@/modules/setup-profile/SetupPromptCard';
import { RoleAreaWait } from '../shared/RoleAreaWait';
import { ensureMyTeachingRole, type TeachingRoleStatus } from './ensureMyTeachingRole';
// Same reset the dancer gate uses; inlined so this area never imports the dancer-app module (isolation rule c).
const resetDancerGate = (client: QueryClient): void => {
  void client.resetQueries({ queryKey: ['profile-completion'] });
};

export type CheckedArea = 'teacher' | 'dj';
const AREA_NAME: Record<CheckedArea, string> = { teacher: 'teacher area', dj: 'DJ area' };
const newNote: Record<CheckedArea, string> = {
  teacher: 'Finish your profile first, then you can use your teacher area. Students find you on the Teachers page once it is done.',
  dj: 'Finish your profile first, then you can use your DJ area.',
};
// One missing field: the note names it (F4). Keyed by the real `missing` entry, so it can never say "photo" for a city.
const EXISTING_TEACHER_ASK: Record<ProfileField, string> = {
  avatar_url: 'Add your photo',
  based_city_id: 'Add your city',
  first_name: 'Add your first name',
  dance_role: 'Choose your role',
};
const existingNote = (role: CheckedArea, field: ProfileField): string => `One thing is missing. ${EXISTING_TEACHER_ASK[field]} to keep using your ${AREA_NAME[role]}.`;
/** Asked in the middle of another set-up, straight after "Yes, I DJ": what is missing, then carry on. */
const setupNote = (missing: ProfileField[]): string => missing.length > 1 ? 'Add your photo and city to carry on.' : `${EXISTING_TEACHER_ASK[missing[0]]} to carry on.`;
const SAVE_ERROR = 'We could not save. Your answers are kept. Try again.';
const LABEL: Record<ProfileField, string> = { first_name: 'First name', based_city_id: 'City', dance_role: 'Role', avatar_url: 'Photo' };
const PILL = 'min-h-[44px] w-full rounded-full text-sm font-semibold';

type Answers = { first_name: string; based_city_id: string; dance_role: DanceRoleValue | ''; avatar_url: string };
const EMPTY: Answers = { first_name: '', based_city_id: '', dance_role: '', avatar_url: '' };

/** A stored first name the rule refuses is asked again: it shows in the box. */
const fetchStoredFirstName = async (profileId: string): Promise<string> => {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from('dancer_profiles').select('first_name').eq('id', profileId).maybeSingle();
  if (error) throw error;
  return data?.first_name ?? '';
};

/** Blurred, inert stand-ins for the area cards: the area is not usable until the check is saved. */
function Teaser({ role }: { role: CheckedArea }) {
  return (
    <div aria-hidden="true" className="pointer-events-none grid select-none grid-cols-3 gap-2 blur-sm" data-testid="teacher-check-teaser">
      {['Your events', 'Your page', role === 'dj' ? 'Your music' : 'Your students'].map((t) => (
        <div key={t} className="rounded-xl border border-border bg-card p-3 text-sm">{t}</div>
      ))}
    </div>
  );
}

function Form({ role, missing, isNew, inSetup, onSaved }: { role: CheckedArea; missing: ProfileField[]; isNew: boolean; inSetup?: boolean; onSaved: (cityName: string | null, status: TeachingRoleStatus) => void }) {
  const qc = useQueryClient();
  const completion = useProfileCompletion();
  const [typed, setA] = useState<Answers>(EMPTY);
  // Until the box is touched it shows the stored name; a late read never replaces what was typed.
  const [nameTouched, setNameTouched] = useState(false);
  const [nameTried, setNameTried] = useState(false);
  const stored = useQuery({
    queryKey: ['teacher-check-first-name', completion.profileId],
    queryFn: () => fetchStoredFirstName(completion.profileId as string),
    enabled: missing.includes('first_name') && Boolean(completion.profileId),
    retry: false,
  });
  const a: Answers = nameTouched ? typed : { ...typed, first_name: stored.data ?? '' };
  const [cityName, setCityName] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [zoomWait, setZoomWait] = useState(false);
  // The photo block went idle without a photo (refused, cancelled): offer Message us. It says itself what went wrong.
  const [photoHelp, setPhotoHelp] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  // The re-check after a save did not say complete: the form stays, with what is left.
  const [recheck, setRecheck] = useState('');
  const gotUrl = useRef(false);
  const inFlight = useRef(false);
  const need = (f: ProfileField) => missing.includes(f);
  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => setA((p) => ({ ...p, [k]: v }));
  const nameProblem = need('first_name') && a.first_name.trim() ? firstNameProblem(a.first_name) : null;
  const nameError = nameTried || !nameTouched ? nameProblem : null;
  const ready = PROFILE_FIELDS.every((f) => !need(f) || a[f].trim().length > 0);

  const onBusy = (busy: boolean) => {
    setPhotoBusy(busy);
    if (busy) { gotUrl.current = false; setPhotoHelp(false); return; }
    // Its url arrives (onChange) before it reports idle, so a late check is not needed.
    if (!gotUrl.current) setPhotoHelp(true);
  };

  const save = async () => {
    // The ref, not only `saving`: two taps in one tick both see saving=false.
    if (!ready || inFlight.current || photoBusy) return;
    setNameTried(true);
    if (nameProblem) return;
    inFlight.current = true;
    setSaving(true);
    setSaveError(false);
    setRecheck('');
    try {
      const body: SaveMyDancerProfileInput = {};
      if (need('first_name')) body.first_name = cleanFirstName(a.first_name);
      if (need('based_city_id')) body.based_city_id = a.based_city_id;
      if (need('dance_role')) body.dance_role = a.dance_role;
      if (need('avatar_url')) body.avatar_url = a.avatar_url;
      await saveMyDancerProfile(body);
      // Ask for the teaching role BEFORE the re-check, so the area never opens ahead of the answer (never throws).
      // A DJ is never given the teaching role; 'not_teacher' also means no Teachers page notice.
      const status: TeachingRoleStatus = role === 'teacher' ? await ensureMyTeachingRole() : 'not_teacher';
      const fresh = await completion.refetch();
      resetDancerGate(qc);
      // Open the area only on a re-check that says complete; otherwise keep the typed answers.
      if (fresh.status === 'complete') {
        onSaved(cityName, status);
      }
      else setRecheck(finishScreenNotice(fresh, true));
    } catch {
      setSaveError(true);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  const tick = (f: ProfileField) => (
    <div key={f} className="flex items-center gap-2 text-sm text-muted-foreground"><Check className="h-4 w-4" aria-hidden="true" />{LABEL[f]} done</div>
  );

  return (
    <form className="space-y-3 rounded-xl border border-border bg-card p-3" data-testid="teacher-check" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <p className="text-sm text-foreground">{inSetup ? setupNote(missing) : isNew ? newNote[role] : existingNote(role, missing[0])}</p>
      {need('first_name') ? (
        <>
        <Input aria-label="First name" aria-invalid={nameError ? true : undefined} aria-describedby={nameError ? 'teacher-check-name-error' : undefined} placeholder="First name" autoComplete="given-name" className="min-h-[44px] text-[16px]" value={a.first_name} onChange={(e) => { setNameTouched(true); setNameTried(false); set('first_name', e.target.value); }} />
        {nameError && <p role="alert" id="teacher-check-name-error" className="text-sm text-destructive" data-testid="teacher-check-name-error">{nameError}</p>}
        </>
      ) : tick('first_name')}
      {need('based_city_id') ? (
        <CityPicker
          anyCity
          aria-label="City"
          placeholder="Choose your city"
          value={a.based_city_id || undefined}
          onChange={(id, c) => { set('based_city_id', id); setCityName(c?.name ?? null); }}
          notFoundSlot={<a className="mt-2 block text-xs underline" href={dancerMessageUsUrl(ADD_CITY_MESSAGE)} target="_blank" rel="noreferrer">Cannot find your city? Message us</a>}
        />
      ) : tick('based_city_id')}
      {need('dance_role') ? (
        <>
          <p id="teacher-check-role" className="sr-only">Dance role</p>
          <DanceRolePicker labelId="teacher-check-role" value={a.dance_role} onChange={(v) => set('dance_role', v)} />
        </>
      ) : tick('dance_role')}
      {need('avatar_url') ? (
        <div className="space-y-2">
          <AvatarUpload value={a.avatar_url || null} onChange={(url) => { gotUrl.current = true; set('avatar_url', url); setPhotoHelp(false); }} onBusyChange={onBusy} onZoomWaitChange={setZoomWait} userId={completion.profileId ?? ''} name={a.first_name.trim() || null} allowCouple />
          {!a.avatar_url && !photoBusy && <p className="text-sm text-muted-foreground">+ Add a photo of your face</p>}
          {photoHelp && (
            <a className="inline-block text-sm text-muted-foreground underline" href={dancerMessageUsUrl(PROFILE_HELP_MESSAGE)} target="_blank" rel="noreferrer">Cannot add a photo? Message us</a>
          )}
        </div>
      ) : tick('avatar_url')}
      <Button type="submit" className={PILL} disabled={!ready || saving || photoBusy} aria-disabled={!ready || saving || photoBusy}>
        {photoBusy && !zoomWait ? 'Uploading...' : inSetup ? 'Save and carry on' : `Save and open my ${AREA_NAME[role]}`}
      </Button>
      {saveError && <p role="alert" className="text-sm text-destructive" data-testid="teacher-check-save-error">{SAVE_ERROR}</p>}
      {recheck && <p role="status" className="text-sm text-foreground" data-testid="teacher-check-recheck">{recheck}</p>}
    </form>
  );
}

const DUPLICATE_NOTICE = 'Your profile is saved. We think you may already be listed as a teacher, so we have not added a second page. Message us and we will link them.';
const NOT_LISTED_NOTICE = 'Your profile is saved, but we could not put you on the Teachers page yet. Message us and we will sort it.';
const NOTICE = 'mx-3 mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900';

/** The same ask inside another set-up: nothing when the profile already has it all. */
export function DjProfileAsk({ onSaved }: { onSaved: () => void }) {
  const completion = useProfileCompletion();
  if (completion.status !== 'incomplete') return null;
  return <Form role="dj" inSetup missing={completion.missing} isNew={false} onSaved={onSaved} />;
}

/** After the check saves. */
function SavedNotice({ city, status }: { city: string | null; status: TeachingRoleStatus }) {
  if (status === 'not_teacher') return null;
  if (status === 'created' || status === 'exists') {
    return (
      <p role="status" className="mx-3 mt-3 rounded-xl bg-green-50 p-3 text-sm text-green-800" data-testid="teacher-check-saved">
        {city ? `You are on the Teachers page. ${city}, with your photo.` : 'You are on the Teachers page, with your photo.'}
      </p>
    );
  }
  return (
    <p role="status" className={NOTICE} data-testid="teacher-check-listing-notice">
      {status === 'possible_duplicate' ? DUPLICATE_NOTICE : NOT_LISTED_NOTICE}{' '}
      <a className="inline-block font-semibold underline" href={dancerMessageUsUrl(TEACHER_LISTING_MESSAGE)} target="_blank" rel="noreferrer">Message us</a>
    </p>
  );
}

/** Wraps the teacher or DJ area's routes: the check while the profile is incomplete, the area (untouched) otherwise. */
export function TeacherAreaWithCheck({ children, role = 'teacher' }: { children: ReactNode; role?: CheckedArea }) {
  const completion = useProfileCompletion();
  const client = useQueryClient();
  const { pathname } = useLocation();
  // A failed read opens the area. The Switch pill in it then asks the same read again, which reads "loading": the area
  // stays open meanwhile, or it would close, fail and open again for ever.
  const [openedOnError, setOpenedOnError] = useState(false);
  if (completion.status === 'error' && !openedOnError) setOpenedOnError(true);
  const [savedCity, setSavedCity] = useState<{ name: string | null; status: TeachingRoleStatus } | null>(null);
  // F1: a profile finished elsewhere opens the area complete and the check never runs, so ask for the
  // teaching role once per mount. Never when the check was shown (its save() already asked). Result ignored; never throws.
  const checkShown = useRef(false);
  const roleAsked = useRef(false);
  if (completion.status === 'incomplete' || completion.status === 'no_profile') checkShown.current = true;
  // No site nav while the form (or the no-profile card) is showing; back after the save and on leaving the route.
  useSetupScreen((completion.status === 'incomplete' || completion.status === 'no_profile') && !savedCity);
  useEffect(() => {
    if (role !== 'teacher' || completion.status !== 'complete' || checkShown.current || roleAsked.current) return;
    roleAsked.current = true;
    void ensureMyTeachingRole();
  }, [role, completion.status]);
  if (completion.status === 'loading' && !openedOnError && isRoleAreaPath(pathname)) {
    // A request that hangs is dropped first: asking again would only wait for the same one.
    const again = async () => {
      await Promise.all(['profile-completion', 'my-persona-id'].map((key) => client.cancelQueries({ queryKey: [key] })));
      await completion.refetch();
    };
    return <RoleAreaWait role={role} onRetry={() => void again()} />;
  }
  if (completion.status === 'loading' && !openedOnError) return <div className="org-theme min-h-[100dvh]" aria-busy="true" data-testid="teacher-check-loading" />;
  // No dancer profile: a save here can never succeed (no persona to write to), so no form. The area stays closed on the set-up card only.
  if (completion.status === 'no_profile' && !savedCity) {
    return (
      <div className="org-theme min-h-[100dvh] space-y-3 p-3">
        <Teaser role={role} />
        <div data-testid="teacher-check-no-profile">
          <SetupPromptCard />
        </div>
      </div>
    );
  }
  if (completion.status === 'incomplete' && !savedCity) {
    const isNew = completion.missing.length > 1;
    return (
      <div className="org-theme min-h-[100dvh] space-y-3 p-3">
        <Teaser role={role} />
        <Form role={role} missing={completion.missing} isNew={isNew} onSaved={(name, status) => setSavedCity({ name, status })} />
      </div>
    );
  }
  return (
    <>
      {savedCity && <SavedNotice city={savedCity.name} status={savedCity.status} />}
      {children}
    </>
  );
}

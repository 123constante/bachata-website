// Teacher onboarding S2b: the profile check INSIDE the teacher area. Switch:
// VITE_ENABLE_TEACHER_PROFILE_CHECK (flag.ts). No redirect, no Skip. Saved with the
// one self-serve write path (lib/saveMyDancerProfile), only the fields that were missing.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CityPicker } from '@/components/ui/city-picker';
import { AvatarUpload } from '@/components/profile/AvatarUpload';
import { DanceRolePicker } from '@/components/profile/DanceRolePicker';
import type { DanceRoleValue } from '@/lib/auth-otp-routing';
import { ADD_CITY_MESSAGE, PROFILE_HELP_MESSAGE, TEACHER_LISTING_MESSAGE, dancerMessageUsUrl } from '@/lib/contactLinks';
import {
  NO_PROFILE_CONTACT_LABEL, NO_PROFILE_CONTACT_URL, NO_PROFILE_TEXT, PROFILE_FIELDS, finishScreenNotice, type ProfileField,
} from '@/lib/profileCompletion';
import { saveMyDancerProfile, type SaveMyDancerProfileInput } from '@/lib/saveMyDancerProfile';
import { useProfileCompletion } from '@/hooks/useProfileCompletion';
import { useSetupScreen } from '@/lib/focusMode';
import { isTeacherRoleSignupOn } from './flag';
import { ensureMyTeachingRole, type TeachingRoleStatus } from './ensureMyTeachingRole';
// Same reset the dancer gate uses; inlined so this area never imports the dancer-app module (isolation rule c).
const resetDancerGate = (client: QueryClient): void => {
  void client.resetQueries({ queryKey: ['profile-completion'] });
};

const NEW_TEACHER_NOTE = 'Finish your profile first, then you can use your teacher area. Students find you on the Teachers page once it is done.';
// One missing field: the note names it (F4). Keyed by the real `missing` entry, so it can never say "photo" for a city.
const EXISTING_TEACHER_ASK: Record<ProfileField, string> = {
  avatar_url: 'Add your photo',
  based_city_id: 'Add your city',
  first_name: 'Add your first name',
  dance_role: 'Choose your role',
};
const existingTeacherNote = (field: ProfileField): string => `One thing is missing. ${EXISTING_TEACHER_ASK[field]} to keep using your teacher area.`;
const PHOTO_ERROR = 'The photo did not upload. Your other answers are kept. Try again.';
const SAVE_ERROR = 'We could not save. Your answers are kept. Try again.';
const LABEL: Record<ProfileField, string> = { first_name: 'First name', based_city_id: 'City', dance_role: 'Role', avatar_url: 'Photo' };
const PILL = 'min-h-[44px] w-full rounded-full text-sm font-semibold';

type Answers = { first_name: string; based_city_id: string; dance_role: DanceRoleValue | ''; avatar_url: string };
const EMPTY: Answers = { first_name: '', based_city_id: '', dance_role: '', avatar_url: '' };

/** Blurred, inert stand-ins for the area cards: the area is not usable until the check is saved. */
function Teaser() {
  return (
    <div aria-hidden="true" className="pointer-events-none grid select-none grid-cols-3 gap-2 blur-sm" data-testid="teacher-check-teaser">
      {['Your events', 'Your page', 'Your students'].map((t) => (
        <div key={t} className="rounded-xl border border-border bg-card p-3 text-sm">{t}</div>
      ))}
    </div>
  );
}

function Form({ missing, isNew, onSaved }: { missing: ProfileField[]; isNew: boolean; onSaved: (cityName: string | null, status: TeachingRoleStatus | null) => void }) {
  const qc = useQueryClient();
  const completion = useProfileCompletion();
  const [a, setA] = useState<Answers>(EMPTY);
  const [cityName, setCityName] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [zoomWait, setZoomWait] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  // The photo block already shows its own red refusal (face check): then ours is not shown twice.
  const [photoRefused, setPhotoRefused] = useState(false);
  const photoRef = useRef<HTMLDivElement>(null);
  // Before paint, on each busy/error change (the block shows or clears its refusal inside a busy cycle), so a second note never flashes.
  useLayoutEffect(() => {
    setPhotoRefused(photoError && !!photoRef.current?.querySelector('[data-testid="face-refusal"]'));
  }, [photoError, photoBusy]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  // The re-check after a save did not say complete: the form stays, with what is left.
  const [recheck, setRecheck] = useState('');
  const gotUrl = useRef(false);
  const inFlight = useRef(false);
  const need = (f: ProfileField) => missing.includes(f);
  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => setA((p) => ({ ...p, [k]: v }));
  const ready = PROFILE_FIELDS.every((f) => !need(f) || a[f].trim().length > 0);

  const onBusy = (busy: boolean) => {
    setPhotoBusy(busy);
    if (busy) { gotUrl.current = false; setPhotoError(false); return; }
    // The photo block ended without handing us a url: the upload failed (or the face check refused it).
    // Its url arrives (onChange) before it reports idle, so a late check is not needed.
    if (!gotUrl.current) setPhotoError(true);
  };

  const save = async () => {
    // The ref, not only `saving`: two taps in one tick both see saving=false.
    if (!ready || inFlight.current || photoBusy) return;
    inFlight.current = true;
    setSaving(true);
    setSaveError(false);
    setRecheck('');
    try {
      const body: SaveMyDancerProfileInput = {};
      if (need('first_name')) body.first_name = a.first_name.trim();
      if (need('based_city_id')) body.based_city_id = a.based_city_id;
      if (need('dance_role')) body.dance_role = a.dance_role;
      if (need('avatar_url')) body.avatar_url = a.avatar_url;
      await saveMyDancerProfile(body);
      // Switch on only: ask for the teaching role BEFORE the re-check, so the area never opens ahead of the answer (never throws).
      const status = isTeacherRoleSignupOn() ? await ensureMyTeachingRole() : null;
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
      <p className="text-sm text-foreground">{isNew ? NEW_TEACHER_NOTE : existingTeacherNote(missing[0])}</p>
      {need('first_name') ? (
        <Input aria-label="First name" placeholder="First name" autoComplete="given-name" className="min-h-[44px] text-[16px]" value={a.first_name} onChange={(e) => set('first_name', e.target.value)} />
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
        <div className="space-y-2" ref={photoRef}>
          <AvatarUpload value={a.avatar_url || null} onChange={(url) => { gotUrl.current = true; set('avatar_url', url); setPhotoError(false); }} onBusyChange={onBusy} onZoomWaitChange={setZoomWait} userId={completion.profileId ?? ''} name={a.first_name.trim() || null} allowCouple />
          {!a.avatar_url && !photoBusy && <p className="text-sm text-muted-foreground">+ Add a photo of your face</p>}
          {photoError && (
            <div role="alert" className="space-y-1 text-sm text-destructive" data-testid="teacher-check-photo-error">
              {!photoRefused && <p>{PHOTO_ERROR}</p>}
              <a className="inline-block text-muted-foreground underline" href={dancerMessageUsUrl(PROFILE_HELP_MESSAGE)} target="_blank" rel="noreferrer">Cannot add a photo? Message us</a>
            </div>
          )}
        </div>
      ) : tick('avatar_url')}
      <Button type="submit" className={PILL} disabled={!ready || saving || photoBusy} aria-disabled={!ready || saving || photoBusy}>
        {photoBusy && !zoomWait ? 'Uploading...' : 'Save and open my teacher area'}
      </Button>
      {saveError && <p role="alert" className="text-sm text-destructive" data-testid="teacher-check-save-error">{SAVE_ERROR}</p>}
      {recheck && <p role="status" className="text-sm text-foreground" data-testid="teacher-check-recheck">{recheck}</p>}
    </form>
  );
}

const DUPLICATE_NOTICE = 'Your profile is saved. We think you may already be listed as a teacher, so we have not added a second page. Message us and we will link them.';
const NOT_LISTED_NOTICE = 'Your profile is saved, but we could not put you on the Teachers page yet. Message us and we will sort it.';
const NOTICE = 'mx-3 mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900';

/** After the check saves. status null = switch off: the banner as on main. */
function SavedNotice({ city, status }: { city: string | null; status: TeachingRoleStatus | null }) {
  if (status === 'not_teacher') return null;
  if (status === null || status === 'created' || status === 'exists') {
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

/** Wraps the teacher area's routes: the check while the profile is incomplete, the area (untouched) otherwise. */
export function TeacherAreaWithCheck({ children }: { children: ReactNode }) {
  const completion = useProfileCompletion();
  const [savedCity, setSavedCity] = useState<{ name: string | null; status: TeachingRoleStatus | null } | null>(null);
  // F1, switch on only: a profile finished elsewhere opens the area complete and the check never runs, so ask for the
  // teaching role once per mount. Never when the check was shown (its save() already asked). Result ignored; never throws.
  const checkShown = useRef(false);
  const roleAsked = useRef(false);
  if (completion.status === 'incomplete' || completion.status === 'no_profile') checkShown.current = true;
  // No site nav while the form (or the no-profile message) is showing; back after the save and on leaving the route.
  useSetupScreen((completion.status === 'incomplete' || completion.status === 'no_profile') && !savedCity);
  useEffect(() => {
    if (completion.status !== 'complete' || checkShown.current || roleAsked.current || !isTeacherRoleSignupOn()) return;
    roleAsked.current = true;
    void ensureMyTeachingRole();
  }, [completion.status]);
  if (completion.status === 'loading') return <div className="org-theme min-h-[100dvh]" aria-busy="true" data-testid="teacher-check-loading" />;
  // No dancer profile: a save can never succeed (no persona to write to), so no form. The area stays closed on this message only.
  if (completion.status === 'no_profile' && !savedCity) {
    return (
      <div className="org-theme min-h-[100dvh] space-y-3 p-3">
        <Teaser />
        <div className="space-y-3 rounded-xl border border-border bg-card p-3" data-testid="teacher-check-no-profile">
          <p className="text-sm text-foreground">{NO_PROFILE_TEXT}</p>
          <a className="inline-flex min-h-[44px] items-center text-sm font-semibold underline" href={NO_PROFILE_CONTACT_URL} target="_blank" rel="noopener noreferrer">
            {NO_PROFILE_CONTACT_LABEL}
          </a>
        </div>
      </div>
    );
  }
  if (completion.status === 'incomplete' && !savedCity) {
    const isNew = completion.missing.length > 1;
    return (
      <div className="org-theme min-h-[100dvh] space-y-3 p-3">
        <Teaser />
        <Form missing={completion.missing} isNew={isNew} onSaved={(name, status) => setSavedCity({ name, status })} />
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

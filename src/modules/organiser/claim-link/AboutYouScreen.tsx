import { useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForwardBusy } from '@/lib/useForwardBusy';
import { Input } from '@/components/ui/input';
import { PhoneInput } from '@/components/forms/PhoneInput';
import { AvatarUpload } from '@/components/profile/AvatarUpload';
import { ORGANISER_AREA_HOME_PATH } from '@/lib/accountRouting';
import { saveMyDancerProfile } from '@/lib/saveMyDancerProfile';
import { cleanFirstName, firstNameProblem } from '@/modules/dancer-app/firstNameRule';
import { useLeaveGuard } from '@/modules/areas/shared/leaveGuard';
import { saveAboutYou } from './claimLinkApi';
import {
  ABOUT_YOU_FAILED_MESSAGE, ABOUT_YOU_MESSAGES, buildAboutYouArgs, validateAboutYou,
  type AboutYouField,
} from './aboutYouModel';

const BTN = 'inline-flex w-full min-h-[48px] items-center justify-center rounded-xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground disabled:opacity-50';
const GHOST = 'inline-flex w-full min-h-[44px] items-center justify-center rounded-xl border border-border px-4 text-[14px] font-medium';

// PhoneInput reads the organiser theme's tokens, which these pages do not set: point them at the site's own.
const PHONE_TOKENS = {
  '--line-strong': 'hsl(var(--input))', '--line': 'hsl(var(--border))', '--card2': 'hsl(var(--background))',
  '--card': 'hsl(var(--popover))', '--fg': 'hsl(var(--foreground))', '--mut': 'hsl(var(--muted-foreground))',
  '--ph': 'hsl(var(--muted-foreground))', '--gold': 'hsl(var(--primary))', '--danger': 'hsl(var(--destructive))',
  '--ok-fg': 'hsl(var(--muted-foreground))', '--warn-fg': 'hsl(var(--foreground))',
} as CSSProperties;

/** The name and photo already on the person's dancer profile. */
export interface SavedAboutYou { firstName: string; avatarUrl: string }

interface Props {
  /** Optional: shown in the fields until the person changes them. null = still being read, so Save waits. */
  saved?: SavedAboutYou | null;
  userId: string;
  signInEmail: string | null;
  onSaved: () => void;
  onSkip: () => void;
  /** Optional: a host with no screen before this one passes none, and no Back shows. */
  onBack?: () => void;
  /** Optional: told while the photo is busy, so a host's own links wait too. */
  onBusyChange?: (busy: boolean) => void;
}

/** ONE About-you screen after a claim. Skip goes to the done screen; the server decides what is missing. */
export default function AboutYouScreen({ saved, userId, signInEmail, onSaved, onSkip, onBack, onBusyChange }: Props) {
  // null = untouched, so the saved value (which may arrive after the first render) shows.
  const [nameEdit, setFirstName] = useState<string | null>(null);
  const [photoEdit, setAvatarUrl] = useState<string | null>(null);
  const firstName = nameEdit ?? saved?.firstName ?? '';
  const newTypedName = nameEdit !== null && cleanFirstName(nameEdit) !== cleanFirstName(saved?.firstName ?? '') ? cleanFirstName(nameEdit) : '';
  const avatarUrl = photoEdit ?? saved?.avatarUrl ?? '';
  const [phone, setPhone] = useState('');
  const [phoneValid, setPhoneValid] = useState(false);
  const [email, setEmail] = useState('');
  const [showContact, setShowContact] = useState(false);
  const [saving, setSaving] = useState(false);
  // While the photo is checked or uploaded nothing saves or leaves (the new photo would be lost).
  const [photoBusy, setPhotoBusy] = useState(false);
  useForwardBusy(photoBusy, onBusyChange);
  const [fieldError, setFieldError] = useState<{ field: AboutYouField; message: string } | null>(null);
  const [failed, setFailed] = useState(false);

  const navigate = useNavigate();
  const touched = nameEdit !== null || photoEdit !== null || !!phone.trim() || !!email.trim() || showContact;
  useLeaveGuard(touched);
  const leave = () => navigate(ORGANISER_AREA_HOME_PATH);

  /** Finish later with a box still blank: the server refuses the whole form, so the name and photo go through the profile's own write. */
  const savePart = async (): Promise<boolean> => {
    if (phone.trim() || email.trim() || showContact) return false; // no other write takes these: stay, and say what is missing
    if (newTypedName || photoEdit) await saveMyDancerProfile({ ...(newTypedName && { first_name: newTypedName }), ...(photoEdit && { avatar_url: photoEdit }) });
    return true;
  };

  const save = async (later = false) => {
    if (later && !touched) { leave(); return; }
    const nameProblem = newTypedName ? firstNameProblem(newTypedName) : null;
    if (nameProblem) { setFieldError({ field: 'name', message: nameProblem }); return; }
    // A short name already stored is not sent (blank = keep the stored one), so the photo and contact still save.
    const form = { firstName: firstNameProblem(firstName) ? '' : cleanFirstName(firstName), avatarUrl, phone, phoneValid, email, showContact };
    const local = validateAboutYou(form);
    if (local) { setFieldError(local); return; }
    setFieldError(null);
    setSaving(true);
    // save_my_about_you_v1 only fills a blank name or photo: a changed one goes through the profile's own write.
    // saved undefined = the host read nothing: whatever was typed is still written (null = still reading).
    const newName = saved === null ? '' : newTypedName;
    const newPhoto = saved !== null && photoEdit !== null && photoEdit !== saved?.avatarUrl ? photoEdit : '';
    const writeOwn = async (): Promise<boolean> => {
      if (!newName && !newPhoto) return true;
      try {
        await saveMyDancerProfile({ ...(newName && { first_name: newName }), ...(newPhoto && { avatar_url: newPhoto }) });
        return true;
      } catch {
        setSaving(false);
        setFailed(true);
        return false;
      }
    };
    // saved undefined: the account may have no dancer row yet (the profile write then raises no_canonical_person),
    // so save_my_about_you_v1, which makes the row, goes first.
    if (saved !== undefined && !(await writeOwn())) return;
    const res = await saveAboutYou(buildAboutYouArgs(form));
    if (saved === undefined && res.kind === 'saved' && !(await writeOwn())) return;
    setSaving(false);
    if (res.kind === 'saved') { if (later) leave(); else onSaved(); return; }
    if (res.kind === 'refused') {
      const blank = (res.reason === 'invalid_first_name' && !firstName.trim()) || (res.reason === 'invalid_photo' && !avatarUrl) || res.reason === 'contact_required';
      if (later && blank) {
        setSaving(true);
        try {
          if (await savePart()) { leave(); return; }
        } catch {
          setFailed(true);
          return;
        } finally { setSaving(false); }
      }
      const m = ABOUT_YOU_MESSAGES[res.reason];
      if (m.field) { setFieldError({ field: m.field, message: m.message }); return; }
    }
    setFailed(true);
  };

  if (failed) {
    return (
      <div data-testid="about-you-failed">
        <h1 className="text-[22px] font-bold leading-tight">Something went wrong</h1>
        <p className="mt-2 text-[14px] text-muted-foreground">{ABOUT_YOU_FAILED_MESSAGE}</p>
        <button type="button" className={`${BTN} mt-3`} onClick={() => setFailed(false)} data-testid="about-you-try-again">Try again</button>
      </div>
    );
  }

  const err = (field: AboutYouField) => (fieldError?.field === field
    ? <p className="text-[13px] text-destructive" role="alert" data-testid={`about-you-error-${field}`}>{fieldError.message}</p>
    : null);

  return (
    <div className="flex flex-col gap-3" data-testid="about-you">
      <h1 className="text-[22px] font-bold leading-tight">About you</h1>
      <label className="text-[14px] font-medium" htmlFor="about-you-name">First name</label>
      <Input id="about-you-name" value={firstName} onChange={(e) => { setFirstName(e.target.value); if (fieldError?.field === 'name') setFieldError(null); }} autoComplete="given-name" className="min-h-[48px] text-[16px]" data-testid="about-you-name" />
      {err('name')}
      <p className="text-[14px] font-medium">Your photo</p>
      {/* The server cannot clear a saved photo, so it has no remove x; removing a new one already brings it back. */}
      <div className={saved?.avatarUrl && avatarUrl === saved.avatarUrl ? '[&_button[aria-label="Remove_photo"]]:hidden' : undefined} data-testid="about-you-photo">
        <AvatarUpload value={avatarUrl || null} onChange={(url) => setAvatarUrl(url || null)} onBusyChange={setPhotoBusy} disabled={saving} userId={userId} name={firstName || null} />
      </div>
      {err('photo')}
      <label className="text-[14px] font-medium" htmlFor="aboutYouPhone">Phone number</label>
      <div style={PHONE_TOKENS}>
        <PhoneInput inputId="aboutYouPhone" feedbackTestId="aboutYouPhone" value={phone} stored="" allowLegacy={false}
          error={fieldError?.field === 'phone' ? fieldError.message : null}
          onChange={(e164, valid) => { setPhone(e164); setPhoneValid(valid); if (fieldError?.field === 'phone') setFieldError(null); }} />
      </div>
      <label className="text-[14px] font-medium" htmlFor="about-you-email">Or email</label>
      <Input id="about-you-email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="min-h-[48px] text-[16px]" data-testid="about-you-email" />
      {signInEmail && (
        <button type="button" className={GHOST} onClick={() => setEmail(signInEmail)} data-testid="about-you-use-email">Use {signInEmail}</button>
      )}
      {err('email')}
      {err('contact')}
      <label className="flex min-h-[44px] items-center gap-3 text-[14px]">
        <input type="checkbox" className="h-5 w-5" checked={showContact} onChange={(e) => setShowContact(e.target.checked)} data-testid="about-you-show-contact" />
        Show my contact on my page
      </label>
      {/* preventDefault: leaving the phone box adds its "Looks short" line, which moved Save from under the first tap. */}
      <button type="button" className={BTN} disabled={saving || photoBusy || saved === null} onMouseDown={(e) => e.preventDefault()} onClick={() => void save()} data-testid="about-you-save">{saving ? <>Saving&hellip;</> : 'Save'}</button>
      {onBack && <button type="button" className={GHOST} disabled={photoBusy} onClick={onBack} data-testid="about-you-back">Back</button>}
      <button type="button" className={GHOST} disabled={photoBusy} onClick={onSkip} data-testid="about-you-skip">Skip</button>
      <button type="button" className={GHOST} disabled={saving || photoBusy || (saved === null && touched)} onMouseDown={(e) => e.preventDefault()} onClick={() => void save(true)} data-testid="about-you-later">Save and finish later</button>
    </div>
  );
}

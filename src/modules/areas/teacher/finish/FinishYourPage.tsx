import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Input } from '@/components/ui/input';
import { CityPicker } from '@/components/ui/city-picker';
import { AvatarUpload } from '@/components/profile/AvatarUpload';
import { useAuth } from '@/hooks/useAuth';
import { afterDancerSave, fetchWizardDancer, saveWizardDancer, wizardDancerQueryKey, type WizardDancer } from '@/modules/organiser/wizard/dancerApi';
import { Card, PrimaryButton } from '@/modules/organiser/ui';
import {
  buildAboutDelta, buildPhotoCityDelta, needsFinish, pageLine, refusalFor, suggestedWhatsapp,
  type FinishPerson, type WhatsappChoice,
} from './finishModel';

const s = (v: unknown): string | null => (typeof v === 'string' ? v : null);
export const toFinishPerson = (d: WizardDancer): FinishPerson => ({
  bio: s(d.bio), instagram: s(d.instagram), website_url: s(d.website_url), whatsapp: s(d.whatsapp),
  show_whatsapp_publicly: d.show_whatsapp_publicly === true, hide_surname_publicly: d.hide_surname_publicly === true,
  avatar_url: s(d.avatar_url), based_city_id: s(d.based_city_id),
});

const GHOST = 'inline-flex w-full min-h-[44px] items-center justify-center rounded-xl border border-border px-4 text-[14px] font-medium';
const LABEL = 'text-[14px] font-medium';
const INPUT = 'min-h-[48px] text-[16px]';

/** Banner on /account/t: "Finish your page" until bio, photo and city exist. Never forced. */
export function FinishYourPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const userId = user?.id ?? '';
  const q = useQuery({ queryKey: wizardDancerQueryKey(userId), queryFn: fetchWizardDancer, enabled: Boolean(userId) });
  const [open, setOpen] = useState(false);
  if (!q.data) return null;
  const cur = toFinishPerson(q.data);
  if (!open) {
    return (
      <Card label="Finish your page" variant="padded" testId="finish-banner">
        <div className="space-y-[12px]">
          <p className="text-[14px]" data-testid="finish-line">{pageLine(cur)}</p>
          {needsFinish(cur) && <PrimaryButton testId="finish-open" onClick={() => setOpen(true)}>Finish your page</PrimaryButton>}
        </div>
      </Card>
    );
  }
  return <FinishSteps userId={userId} email={user?.email ?? null} cur={cur} raw={q.data} qc={qc} onClose={() => setOpen(false)} />;
}

function FinishSteps({ userId, email, cur, raw, qc, onClose }: { userId: string; email: string | null; cur: FinishPerson; raw: WizardDancer; qc: ReturnType<typeof useQueryClient>; onClose: () => void }) {
  const found = suggestedWhatsapp({ whatsapp: cur.whatsapp, phone: s(raw.phone), personContactPhone: s(raw.contact_phone) });
  const [step, setStep] = useState<'about' | 'photo'>('about');
  const [bio, setBio] = useState(cur.bio ?? '');
  const [instagram, setInstagram] = useState(cur.instagram ?? '');
  const [website, setWebsite] = useState(cur.website_url ?? '');
  const [whatsapp, setWhatsapp] = useState('');
  const [choice, setChoice] = useState<WhatsappChoice>('none');
  const [askedDifferent, setAskedDifferent] = useState(false);
  const [showContact, setShowContact] = useState(cur.show_whatsapp_publicly && Boolean(cur.whatsapp));
  const [hideSurname, setHideSurname] = useState(cur.hide_surname_publicly);
  const [photo, setPhoto] = useState(cur.avatar_url ?? '');
  const [city, setCity] = useState(cur.based_city_id ?? '');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<{ field: string | null; text: string } | null>(null);
  const [now, setNow] = useState<FinishPerson>(cur);
  const [done, setDone] = useState(false);

  const run = async (delta: Record<string, unknown>, next: () => void) => {
    setErr(null);
    if (Object.keys(delta).length === 0) { next(); return; }
    setSaving(true);
    try {
      const saved = await saveWizardDancer(delta);
      afterDancerSave(qc, userId, saved);
      setNow(toFinishPerson(saved));
      next();
    } catch (e) {
      setErr(refusalFor(e instanceof Error ? e.message : ''));
    } finally {
      setSaving(false);
    }
  };

  const fieldErr = (f: string) => (err?.field === f ? <p className="text-[13px] text-destructive" role="alert" data-testid={`finish-error-${f}`}>{err.text}</p> : null);
  const generalErr = err && err.field === null ? <p className="text-[13px] text-destructive" role="alert" data-testid="finish-error">{err.text}</p> : null;

  if (done) {
    return (
      <Card variant="padded" testId="finish-done">
        <div className="space-y-[12px]">
          <p className="text-[16px] font-semibold" data-testid="finish-line">{pageLine(now)}</p>
          <PrimaryButton testId="finish-close" onClick={onClose}>Done</PrimaryButton>
        </div>
      </Card>
    );
  }

  if (step === 'about') {
    const showFound = found !== null && choice === 'none' && !askedDifferent;
    return (
      <Card variant="padded" testId="finish-about">
        <div className="flex flex-col gap-3">
          <h2 className="text-[20px] font-bold leading-tight">Tell students about you</h2>
          <p className="text-[14px]" data-testid="finish-name">{s(raw.display_name) ?? ''}</p>
          <label className={LABEL} htmlFor="fy-bio">Short bio</label>
          <textarea id="fy-bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={4} className="w-full rounded-xl border border-border p-3 text-[16px]" data-testid="finish-bio" />
          {fieldErr('bio')}
          <label className={LABEL} htmlFor="fy-ig">Instagram</label>
          <Input id="fy-ig" value={instagram} onChange={(e) => setInstagram(e.target.value)} className={INPUT} data-testid="finish-instagram" />
          {fieldErr('instagram')}
          <label className={LABEL} htmlFor="fy-web">Website</label>
          <Input id="fy-web" inputMode="url" value={website} onChange={(e) => setWebsite(e.target.value)} className={INPUT} data-testid="finish-website" />
          {fieldErr('website')}
          <p className={LABEL}>WhatsApp</p>
          {showFound ? (
            <div className="space-y-2" data-testid="finish-found">
              <p className="text-[14px]">We found this number on your account. Is it your WhatsApp for students?</p>
              <p className="text-[16px] font-semibold">{found}</p>
              <PrimaryButton testId="finish-use-found" onClick={() => { setWhatsapp(found); setChoice('confirmed'); }}>Yes, use it</PrimaryButton>
              <button type="button" className={GHOST} onClick={() => setAskedDifferent(true)} data-testid="finish-use-different">Use a different one</button>
            </div>
          ) : (
            <Input id="fy-wa" type="tel" inputMode="tel" autoComplete="tel" value={whatsapp} onChange={(e) => { setWhatsapp(e.target.value); setChoice(e.target.value.trim() ? 'typed' : 'none'); }} className={INPUT} data-testid="finish-whatsapp" aria-label="WhatsApp" />
          )}
          {fieldErr('whatsapp')}
          <p className={LABEL}>Email</p>
          <p className="text-[14px] text-muted-foreground" data-testid="finish-email">{email ?? ''}</p>
          <label className="flex min-h-[44px] items-center gap-3 text-[14px]">
            <input type="checkbox" className="h-5 w-5" checked={showContact} onChange={(e) => setShowContact(e.target.checked)} data-testid="finish-show-contact" />
            Show my contact details on my public page
          </label>
          <label className="flex min-h-[44px] items-center gap-3 text-[14px]">
            <input type="checkbox" className="h-5 w-5" checked={hideSurname} onChange={(e) => setHideSurname(e.target.checked)} data-testid="finish-hide-surname" />
            Hide my surname on my public page
          </label>
          {generalErr}
          <PrimaryButton testId="finish-about-next" disabled={saving} onClick={() => void run(buildAboutDelta({ bio, instagram, website, whatsapp, whatsappChoice: choice, showContact, hideSurname }, now), () => setStep('photo'))}>
            {saving ? <>Saving&hellip;</> : 'Next'}
          </PrimaryButton>
          <button type="button" className={GHOST} onClick={onClose} data-testid="finish-later">Not now</button>
        </div>
      </Card>
    );
  }

  return (
    <Card variant="padded" testId="finish-photo">
      <div className="flex flex-col gap-3">
        <h2 className="text-[20px] font-bold leading-tight">Last step: so students find you</h2>
        <p className="text-[14px]">Your public page stays hidden until you add both a photo and a city.</p>
        <p className={LABEL}>Your photo</p>
        <AvatarUpload value={photo || null} onChange={setPhoto} userId={userId} name={s(raw.first_name)} />
        {fieldErr('photo')}
        <p className={LABEL}>Your city</p>
        <CityPicker value={city || undefined} onChange={(id) => setCity(id)} aria-label="Based city" placeholder="Search your city" className="min-h-[56px] w-full" />
        {fieldErr('city')}
        {generalErr}
        <PrimaryButton testId="finish-show-page" disabled={saving} onClick={() => void run(buildPhotoCityDelta(photo, city, now), () => setDone(true))}>
          {saving ? <>Saving&hellip;</> : 'Show my page'}
        </PrimaryButton>
        <button type="button" className={GHOST} onClick={() => setStep('about')} data-testid="finish-back">Back</button>
      </div>
    </Card>
  );
}

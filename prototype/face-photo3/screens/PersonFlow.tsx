import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import SetupPromptCard from '@/modules/setup-profile/SetupPromptCard';
import { uploadToR2 } from '@/lib/uploadToR2';
import { uploadErrorMessage, validateImageFile } from '@/lib/upload-validation';
import { flags } from '@/lib/featureFlags';
import { checkFacePhoto, isFaceRefusal } from '@/lib/facePhoto';
import { frameFacePhoto, type FrameRefusal } from '@/lib/faceFrame';
import { FaceChecking, FaceExamples, FaceRefusal, FaceRule, frameWords } from '@/components/profile/FacePhotoParts';
import { useFaceRefusal } from '@/components/profile/useFaceRefusal';
import { ZoomConfirm } from '@/components/profile/ZoomConfirm';
import { wizardCountries, type WizardCountry as Country } from '../../wizard/wizardCountries';
import { useP3Home } from '../data/useP3Data';
import { P3_PATHS } from '../shell/paths';
import { BIO_LIMIT, BIO_SHORTEN_REASON, bioLength, limitBioInput } from '@/modules/profile/organiserHeroBio';
import { Flag, ObSheet, ObShell, ObToast } from './ObShell';
import { prefersReducedMotion, readObTheme } from './obEnv';
import { PERSON_STALE_KEYS, REAL_READS, REAL_WRITES, useTeacherSeed, type OrganiserBrief, type PersonReads, type PersonWrites } from './personApi';
import {
  EMPTY_DRAFT,
  LANG_ALL,
  LANG_FEW,
  LEVELS,
  NAT_FEW,
  POPULAR_NATIONS,
  ROLE_OPTIONS,
  STEP_COPY,
  STY_ALL,
  STY_FEW,
  UPLOAD_FAILED,
  blockedReason,
  commandFor,
  djPath,
  heldAfter,
  heldFrom,
  isDjStep,
  nextStep,
  personPath,
  teachRowPath,
  personReadFail,
  prevStep,
  progressPercent,
  readFailCopy,
  saveFailCopy,
  sixFor,
  starterSentence,
  toggleIn,
  type PersonDraft,
  type PersonStep,
} from './personModel';

const TICK = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} aria-hidden="true"><path d="M5 12l5 5 9-10" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const X = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" /></svg>;
const SEARCH = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" strokeLinecap="round" /></svg>;

/**
 * P3 onboarding, the person screens 10-19 (W4b build 2 slice 1, design record
 * docs/design/onboarding-prototype.md). Route /account/p3/you/details[?o=<organiser id>]:
 * the organiser is the one About is written for (plan A7); without one About is not on the path.
 */
export default function PersonFlow({ reads = REAL_READS, writes = REAL_WRITES }: { reads?: PersonReads; writes?: PersonWrites }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const home = useP3Home();
  const orgId = params.get('o') ?? home.data?.organisers[0]?.id ?? null;
  const uid = user?.id;
  const dancer = useQuery({ queryKey: ['p3-ob', 'dancer', uid], queryFn: reads.dancer, enabled: !!uid, retry: false });
  const intent = useQuery({ queryKey: ['p3-ob', 'intent', uid], queryFn: reads.intent, enabled: !!uid, retry: false });
  const teacher = useTeacherSeed(reads.teacher, uid);
  const organiser = useQuery({ queryKey: ['p3-ob', 'organiser', orgId], queryFn: () => reads.organiser(orgId as string), enabled: !!orgId, retry: false });
  const [theme] = useState(readObTheme);
  const exit = useCallback(() => navigate(P3_PATHS.you), [navigate]);
  const waitingOrg = !params.get('o') && home.isPending;
  const all = [dancer, intent, ...(orgId ? [organiser] : [])];

  if (!user) return null;
  const errors = [teacher.error, ...all.map((q) => q.error)];
  if (errors.some(Boolean)) {
    if (personReadFail(errors) === 'no_dancer') {
      return (
        <ObShell screen="nodancer" dir="fwd" percent={0} onBack={exit} backLabel="Back" onEscape={exit} theme={theme} foot={<NoDancerFoot />}>
          <NoDancerBody />
        </ObShell>
      );
    }
    return (
      <ObShell screen="error" dir="fwd" percent={0} onBack={exit} backLabel="Back" onEscape={exit} theme={theme}
        foot={<button type="button" className="p3-ob-btn" onClick={() => [teacher, ...all].forEach((q) => void q.refetch())} data-testid="p3-ob-retry">Try again</button>}>
        <h1 className="p3-ob-t" tabIndex={-1}>Your details</h1>
        <p className="p3-ob-err" role="alert" data-testid="p3-ob-readfail">{readFailCopy(errors)}</p>
      </ObShell>
    );
  }
  if (waitingOrg || !teacher.row || all.some((q) => q.isPending)) {
    return (
      <ObShell screen="loading" dir="fwd" percent={0} onBack={exit} backLabel="Back" onEscape={exit} theme={theme}
        foot={<button type="button" className="p3-ob-btn" aria-disabled="true">Continue</button>}>
        <div role="status" aria-label="Loading" data-testid="p3-ob-loading" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="p3-ob-skel" style={{ width: '60%', minHeight: 34 }} />
          <div className="p3-ob-skel" />
        </div>
      </ObShell>
    );
  }
  const held = heldFrom({ dancer: dancer.data ?? null, intent: intent.data ?? null, teacher: teacher.row, bio: organiser.data?.bio ?? null });
  return (
    <PersonScreens
      held={held}
      organiser={orgId ? organiser.data ?? null : null}
      userId={user.id}
      writes={writes}
      theme={theme}
      onExit={exit}
      onDone={exit}
    />
  );
}

/**
 * The person screens for an account with no dancer row (personModel isNoDancer), shared by this route
 * and the full onboarding flow: it says what is missing, and its one action is the team's contact link
 * (the same copy and link as the Welcome tap gate, lib/profileCompletion). No Retry: it cannot succeed.
 */
export function NoDancerBody() {
  return (
    <>
      <h1 className="p3-ob-t" tabIndex={-1} data-testid="p3-ob-title">Your details</h1>
      <div data-testid="p3-ob-nodancer">
        <SetupPromptCard kicker="First things first" title="Your dancer profile, then your organiser page" />
      </div>
    </>
  );
}
export function NoDancerFoot() {
  return (
    <Link className="p3-ob-btn" to="/" data-testid="p3-ob-nodancer-contact">
      Back to the calendar
    </Link>
  );
}

export interface PersonScreensProps {
  held: PersonDraft;
  organiser: OrganiserBrief | null;
  userId: string;
  writes: PersonWrites;
  theme: 'light' | 'dark';
  onExit: () => void;
  onDone: () => void;
  /** Tests start on a given screen. */
  initialStep?: PersonStep;
  /** Tests stub the upload. */
  upload?: (file: File) => Promise<string>;
  /**
   * The bar's percentage for a person step. Default: the person steps alone. The full onboarding flow
   * passes the FULL path (page screens ... person ... Review), review r1 S6, so About never reads 100%.
   */
  percentOf?: (step: PersonStep, path: readonly PersonStep[]) => number;
  /** The last person step's button: 'Done' here alone; 'Continue' when Review follows. */
  lastLabel?: string;
  /** Entered from a Review row: a lone teaching step (teachRowPath) saves and calls onDone, Back calls onExit. */
  fromReview?: boolean;
}

type Sheet = 'nat' | 'langs' | 'styles' | null;

export function PersonScreens({ held: heldIn, organiser, userId, writes, theme, onExit, onDone, initialStep, upload, percentOf = progressPercent, lastLabel = 'Done', fromReview = false }: PersonScreensProps) {
  const qc = useQueryClient();
  const [held, setHeld] = useState<PersonDraft>(heldIn);
  // Pre-ticks go in the draft only: `held` stays empty, so Next saves them.
  const [d, setD] = useState<PersonDraft>({ ...EMPTY_DRAFT, ...heldIn, styles: heldIn.styles.length ? heldIn.styles : heldIn.suggestedStyles ?? [] });
  const [step, setStep] = useState<PersonStep>(initialStep ?? 'name');
  const [dir, setDir] = useState<'fwd' | 'back'>('fwd');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [bounce, setBounce] = useState(false);
  // flags.facePhoto: the photo step's check or upload is running ('checking' | 'uploading'); Continue waits.
  const [photoBusy, setPhotoBusy] = useState<PhotoBusy>(null);
  const clearToast = useCallback(() => setToast(null), []);
  // The DJ steps are their own short path from Review (personModel DJ_ORDER); a teaching row from Review is a lone step (teachRowPath).
  const entry = initialStep ?? 'name';
  const path = isDjStep(entry) ? djPath(d.dj, entry) : (fromReview ? teachRowPath(entry) : null) ?? personPath(d.teach, !!organiser);
  const set = <K extends keyof PersonDraft>(k: K, v: PersonDraft[K]) => setD((p) => ({ ...p, [k]: v }));

  const move = (to: PersonStep | null, how: 'fwd' | 'back') => {
    setError(null);
    setSheet(null);
    if (!to) {
      if (how === 'back') onExit();
      else onDone();
      return;
    }
    setDir(how);
    setStep(to);
  };
  const back = () => move(prevStep(step, path), 'back');
  const escape = () => (sheet ? setSheet(null) : back());

  const celebrate = () => {
    if (prefersReducedMotion()) return;
    setBounce(true);
    try {
      navigator.vibrate?.(12);
    } catch {
      /* not every browser has it */
    }
  };
  useEffect(() => {
    if (!bounce) return;
    const t = setTimeout(() => setBounce(false), 340);
    return () => clearTimeout(t);
  }, [bounce]);

  const continueStep = async () => {
    if (saving || photoBusy) return;
    const reason = blockedReason(step, d);
    if (reason) {
      setToast(reason);
      return;
    }
    const cmd = commandFor(step, d, held);
    if (cmd) {
      setSaving(true);
      setError(null);
      try {
        await writes.run(cmd, organiser?.id ?? null);
      } catch (e) {
        setError(saveFailCopy(e));
        setSaving(false);
        return;
      }
      setSaving(false);
      setHeld((h) => heldAfter(step, h, d));
      for (const key of PERSON_STALE_KEYS) void qc.invalidateQueries({ queryKey: key as string[] });
    }
    celebrate();
    move(nextStep(step, path), 'fwd');
  };

  const skip = async () => {
    if (saving) return;
    if (step === 'about' && organiser) {
      setSaving(true);
      try {
        await writes.skipAbout(organiser.id);
      } catch (e) {
        setError(saveFailCopy(e));
        setSaving(false);
        return;
      }
      setSaving(false);
    }
    setD((p) => ({ ...p, ...(step === 'langs' ? { languages: held.languages } : step === 'about' ? { about: held.about } : {}) }));
    move(nextStep(step, path), 'fwd');
  };

  const copy = STEP_COPY[step];
  const reason = blockedReason(step, d);
  const isLast = nextStep(step, path) === null;
  const primaryLabel = photoBusy === 'checking' ? 'Checking your photo\u2026' : saving ? 'Saving\u2026' : step === 'about' && d.about.trim() ? 'Save and continue' : isLast ? lastLabel : 'Continue';
  const skippable = step === 'langs' || step === 'about';
  const title = step === 'about' && organiser?.name ? `About ${organiser.name}` : copy.title;

  // flags.facePhoto2 (spec 17): the zoom screen shows only the zoom card, so the step heading,
  // helper and Continue step aside. No "Add a photo" reason while a photo is checked or zoomed.
  const zoomOnly = photoBusy === 'zoom';
  const why = photoBusy && flags.facePhoto2 ? null : reason;
  const foot = zoomOnly ? null : (
    <>
      {error ? <p className="p3-ob-err" role="alert" data-testid="p3-ob-error">{error}</p> : why ? <p className="p3-ob-why" id="p3-ob-why" data-testid="p3-ob-why">{why}</p> : null}
      <button
        type="button"
        className="p3-ob-btn"
        aria-disabled={reason || saving || photoBusy ? 'true' : undefined}
        aria-describedby={why ? 'p3-ob-why' : undefined}
        data-bounce={bounce ? 'true' : undefined}
        onClick={() => void continueStep()}
        data-testid="p3-ob-continue"
      >
        {primaryLabel}
      </button>
      {skippable && <button type="button" className="p3-ob-lnk" onClick={() => void skip()} data-testid="p3-ob-skip">Skip for now</button>}
    </>
  );

  return (
    <ObShell screen={step} dir={dir} percent={percentOf(step, path)} onBack={back} backLabel="Back" onEscape={escape} theme={theme} foot={foot}>
      <h1 className={zoomOnly ? 'p3-ob-sr' : 'p3-ob-t'} id="p3-ob-title" tabIndex={-1} data-testid="p3-ob-title">
        {title}
        {copy.optional && <span className="p3-ob-opt">optional</span>}
      </h1>
      {copy.helper && !zoomOnly && <p className="p3-ob-m">{copy.helper}</p>}
      {step === 'name' && (
        <input className="p3-ob-inp" type="text" autoComplete="given-name" aria-labelledby="p3-ob-title" value={d.first_name} maxLength={80}
          onChange={(e) => set('first_name', e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void continueStep(); }} data-testid="p3-ob-name" />
      )}
      {step === 'photo' && <PhotoStep url={d.avatar_url} userId={userId} onUrl={(u) => set('avatar_url', u)} upload={upload} theme={theme} onBusy={setPhotoBusy} />}
      {step === 'role' && (
        <div className="p3-ob-tiles" data-three="true" role="radiogroup" aria-labelledby="p3-ob-title">
          {ROLE_OPTIONS.map((r) => (
            <Tile key={r.value} role="radio" on={d.dance_role === r.value} onClick={() => set('dance_role', r.value)} label={r.label} testId={`p3-ob-role-${r.label}`} />
          ))}
        </div>
      )}
      {step === 'nat' && <NationalityStep value={d.nationality} onPick={(c) => set('nationality', c)} onMore={() => setSheet('nat')} />}
      {step === 'langs' && (
        <MultiStep all={LANG_ALL} few={LANG_FEW} chosen={d.languages} onToggle={(v) => set('languages', toggleIn(d.languages, v))} moreLabel="More languages" onMore={() => setSheet('langs')} testId="p3-ob-langs" />
      )}
      {step === 'teach' && (
        <div className="p3-ob-tiles" role="radiogroup" aria-labelledby="p3-ob-title">
          <Tile role="radio" on={d.teach === 'yes'} onClick={() => set('teach', 'yes')} label="Yes, I teach" testId="p3-ob-teach-yes" />
          <Tile role="radio" on={d.teach === 'no'} onClick={() => set('teach', 'no')} label="No" testId="p3-ob-teach-no" />
        </div>
      )}
      {step === 'dj' && (
        <div className="p3-ob-tiles" role="radiogroup" aria-labelledby="p3-ob-title">
          <Tile role="radio" on={d.dj === 'yes'} onClick={() => set('dj', 'yes')} label="Yes, I DJ" testId="p3-ob-dj-yes" />
          <Tile role="radio" on={d.dj === 'no'} onClick={() => set('dj', 'no')} label="No" testId="p3-ob-dj-no" />
        </div>
      )}
      {step === 'djgenres' && (
        <input className="p3-ob-inp" type="text" placeholder="Bachata, Kizomba" aria-labelledby="p3-ob-title" value={d.genres} autoComplete="off"
          onChange={(e) => set('genres', e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void continueStep(); }} data-testid="p3-ob-djgenres" />
      )}
      {step === 'levels' && (
        <div className="p3-ob-tiles" role="group" aria-labelledby="p3-ob-title">
          {LEVELS.map((l) => (
            <Tile key={l.value} role="checkbox" on={d.levels.includes(l.value)} onClick={() => set('levels', toggleIn(d.levels, l.value))} label={l.value} help={l.help} testId={`p3-ob-level-${l.value}`} />
          ))}
        </div>
      )}
      {step === 'styles' && (
        <MultiStep all={uniq([...STY_ALL, ...d.styles])} few={STY_FEW} chosen={d.styles} onToggle={(v) => set('styles', toggleIn(d.styles, v))} moreLabel="More styles" onMore={() => setSheet('styles')} testId="p3-ob-styles" />
      )}
      {step === 'years' && (
        <input className="p3-ob-inp p3-ob-years" type="text" inputMode="numeric" pattern="[0-9]*" placeholder="0 to 60" aria-labelledby="p3-ob-title" value={d.years} maxLength={2}
          onChange={(e) => set('years', e.target.value.replace(/[^0-9]/g, ''))} onKeyDown={(e) => { if (e.key === 'Enter') void continueStep(); }} data-testid="p3-ob-years" />
      )}
      {step === 'about' && <AboutStep value={d.about} onChange={(v) => set('about', v)} starter={organiser ? starterSentence({ name: organiser.name, category: organiser.category, city: organiser.city, styles: d.teach === 'yes' ? held.styles : [] }) : ''} />}

      {sheet === 'nat' && (
        <ObSheet title="All countries" onClose={() => setSheet(null)} theme={theme} testId="p3-ob-sheet-nat">
          <CountryRows value={d.nationality} onPick={(c) => { set('nationality', c); setSheet(null); }} />
        </ObSheet>
      )}
      {sheet === 'langs' && (
        <ObSheet title="Languages" onClose={() => setSheet(null)} theme={theme} testId="p3-ob-sheet-langs">
          <PickRows all={uniq([...d.languages, ...LANG_ALL])} chosen={d.languages} onToggle={(v) => set('languages', toggleIn(d.languages, v))} />
        </ObSheet>
      )}
      {sheet === 'styles' && (
        <ObSheet title="Styles" onClose={() => setSheet(null)} theme={theme} testId="p3-ob-sheet-styles">
          <PickRows all={uniq([...d.styles, ...STY_ALL])} chosen={d.styles} onToggle={(v) => set('styles', toggleIn(d.styles, v))} />
        </ObSheet>
      )}
      {toast && <ObToast text={toast} theme={theme} onDone={clearToast} />}
    </ObShell>
  );
}

const uniq = (xs: readonly string[]): string[] => {
  const seen = new Set<string>();
  return xs.filter((x) => (seen.has(x.toLowerCase()) ? false : (seen.add(x.toLowerCase()), true)));
};

function Tile({ role, on, onClick, label, help, testId }: { role: 'radio' | 'checkbox'; on: boolean; onClick: () => void; label: string; help?: string; testId: string }) {
  return (
    <button type="button" className="p3-ob-tile" role={role} aria-checked={on} onClick={onClick} data-testid={testId}>
      <strong>{label}</strong>
      {help && <span>{help}</span>}
      <span className="p3-ob-tick">{TICK}</span>
    </button>
  );
}

// 'zoom' (flags.facePhoto2): a zoom is pending (waiting for "Use this photo", or uploading it); Continue waits too.
type PhotoBusy = 'checking' | 'zoom' | 'uploading' | null;

function PhotoStep({ url, userId, onUrl, upload, theme, onBusy }: { url: string; userId: string; onUrl: (u: string) => void; upload?: (f: File) => Promise<string>; theme: 'light' | 'dark'; onBusy: (b: PhotoBusy) => void }) {
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // flags.facePhoto (brief face-photo-s6): the one-face check runs before the upload; a refused photo is never uploaded.
  // flags.facePhoto2 (brief face-photo2-s3) wins over it: the photo is framed first (faces 1).
  const face2 = flags.facePhoto2;
  const face = flags.facePhoto || face2;
  const [checking, setChecking] = useState(false);
  const { refusal, refusals, refuse, clear: clearRefusal } = useFaceRefusal();
  const frame = useFaceRefusal<FrameRefusal>();
  const [zoom, setZoom] = useState<{ original: File; blob: Blob } | null>(null);
  const zoomRef = useRef(false);
  // face-photo3: the photo being checked, shown beside what we check.
  const [checkingFile, setCheckingFile] = useState<File | null>(null);
  const [accepted, setAccepted] = useState(false);
  const liveRef = useRef(true);
  const runningRef = useRef(false);
  const busyCb = useRef(onBusy);
  busyCb.current = onBusy;
  useEffect(() => {
    liveRef.current = true;
    return () => {
      // Back / Escape mid-check or mid-upload: the answer is ignored, the parent is released now.
      liveRef.current = false;
      if (runningRef.current || zoomRef.current) busyCb.current(null);
    };
  }, []);
  const onFaceFile = async (file: File) => {
    if (runningRef.current) return;
    const check = validateImageFile(file);
    if (check.ok === false) {
      setErr(check.message);
      return;
    }
    runningRef.current = true;
    clearRefusal();
    setErr(null);
    setChecking(true);
    onBusy('checking');
    try {
      const verdict = await checkFacePhoto(file);
      if (!liveRef.current) return;
      if (isFaceRefusal(verdict)) {
        refuse(verdict, file);
        return;
      }
      setChecking(false);
      setBusy(true);
      onBusy('uploading');
      const ext = file.name.split('.').pop() ?? 'jpg';
      const u = upload ? await upload(file) : await uploadToR2(file, 'avatars', `${userId}-${Math.random()}.${ext}`);
      if (!liveRef.current) return;
      onUrl(u);
      setAccepted(true);
    } catch (x) {
      if (liveRef.current) setErr(uploadErrorMessage(x) || UPLOAD_FAILED);
    } finally {
      if (liveRef.current) {
        runningRef.current = false;
        setChecking(false);
        setBusy(false);
        onBusy(null);
      }
    }
  };
  const send = (file: File) => {
    const ext = file.name.split('.').pop() ?? 'jpg';
    return upload ? upload(file) : uploadToR2(file, 'avatars', `${userId}-${Math.random()}.${ext}`);
  };
  // flags.facePhoto2: ok uploads as picked; refused never uploads (the old photo stays); zoom holds
  // the parent until "Use this photo" uploads the zoomed square, or "Choose another photo" drops it.
  const onFrameFile = async (file: File) => {
    if (runningRef.current) return;
    const check = validateImageFile(file);
    if (check.ok === false) {
      setErr(check.message);
      return;
    }
    runningRef.current = true;
    frame.clear();
    setErr(null);
    setChecking(true);
    setCheckingFile(file);
    onBusy('checking');
    try {
      const r = await frameFacePhoto(file, { faces: 1 });
      if (!liveRef.current) return;
      if (r.kind === 'refused') {
        frame.refuse(r.reason, file);
        return;
      }
      if (r.kind === 'zoom') {
        zoomRef.current = true;
        setZoom({ original: file, blob: r.blob });
        return;
      }
      setChecking(false);
      setBusy(true);
      onBusy('uploading');
      const u = await send(file);
      if (!liveRef.current) return;
      onUrl(u);
      setAccepted(true);
    } catch (x) {
      if (liveRef.current) setErr(uploadErrorMessage(x) || UPLOAD_FAILED);
    } finally {
      if (liveRef.current) {
        runningRef.current = false;
        setChecking(false);
        setBusy(false);
        onBusy(zoomRef.current ? 'zoom' : null);
      }
    }
  };
  const sendZoom = async () => {
    if (!zoom || runningRef.current) return;
    runningRef.current = true;
    setBusy(true);
    setErr(null);
    // Stays 'zoom' while it uploads: the zoom card keeps the screen alone (spec 17, review 3366-r2 N1).
    onBusy('zoom');
    try {
      const u = await send(new File([zoom.blob], 'photo.jpg', { type: zoom.blob.type || 'image/jpeg' }));
      if (!liveRef.current) return;
      onUrl(u);
      zoomRef.current = false;
      setZoom(null);
      setAccepted(true);
    } catch (x) {
      // Stays on the zoom step so "Use this photo" can be tapped again.
      if (liveRef.current) setErr(uploadErrorMessage(x) || UPLOAD_FAILED);
    } finally {
      if (liveRef.current) {
        runningRef.current = false;
        setBusy(false);
        onBusy(zoomRef.current ? 'zoom' : null);
      }
    }
  };
  const dropZoom = () => {
    if (runningRef.current) return;
    zoomRef.current = false;
    setErr(null);
    setZoom(null);
    onBusy(null);
    gallery.current?.click();
  };
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (face2) return onFrameFile(file);
    if (face) return onFaceFile(file);
    const check = validateImageFile(file);
    if (check.ok === false) {
      setErr(check.message);
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const ext = file.name.split('.').pop() ?? 'jpg';
      onUrl(upload ? await upload(file) : await uploadToR2(file, 'avatars', `${userId}-${Math.random()}.${ext}`));
    } catch (x) {
      setErr(uploadErrorMessage(x) || UPLOAD_FAILED);
    } finally {
      setBusy(false);
    }
  };
  const locked = busy || checking;
  // flags.facePhoto2 (specs 15-18): ink rgb(23,20,26) on light, a centred 120px disc, and two
  // 48px see-through buttons side by side, "Take a photo" and "Choose a photo".
  const ink = theme === 'dark' ? '#f5f5f5' : '#17141a';
  const btn2: React.CSSProperties = { flex: 1, minWidth: 0, height: 48, borderRadius: 8, border: '1px solid #777777', background: 'transparent', color: ink, font: 'inherit', fontSize: 15, fontWeight: 400, lineHeight: 'normal', padding: '0 6px', cursor: locked ? 'not-allowed' : 'pointer', opacity: locked ? 0.5 : 1 };
  const body = (
    <>
      {face2 && zoom && (
        <ZoomConfirm original={zoom.original} zoomed={zoom.blob} faces={1} tone={theme} busy={busy} onUse={() => void sendZoom()} onChooseAnother={dropZoom} />
      )}
      {face && !zoom && <FaceRule v2={face2} />}
      {face && !zoom && (face2 ? !url : !accepted) && <FaceExamples v2={face2} />}
      {face2 && !zoom && (
      <>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div data-has={url ? 'true' : undefined} data-testid="p3-ob-ava" style={{ width: 120, height: 120, borderRadius: '50%', overflow: 'hidden', background: url ? undefined : 'rgba(136,136,136,.267)', flex: 'none' }}>
            {url && <img src={url} alt="Your photo" loading="lazy" decoding="async" style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }} />}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" style={btn2} onClick={() => camera.current?.click()} disabled={locked} data-testid="p3-ob-photo-camera">
            {busy ? 'Uploading\u2026' : 'Take a photo'}
          </button>
          <button type="button" style={btn2} onClick={() => gallery.current?.click()} disabled={locked} data-testid="p3-ob-photo-gallery">
            Choose a photo
          </button>
        </div>
      </>
      )}
      {!face2 && (
      <div className="p3-ob-ava-row">
        <div className="p3-ob-ava" data-has={url ? 'true' : undefined} data-testid="p3-ob-ava">
          {url ? <img src={url} alt="Your photo" loading="lazy" decoding="async" /> : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" strokeLinecap="round" /></svg>}
        </div>
        <div className="p3-ob-ava-btns">
          <button type="button" className="p3-ob-ava-btn" onClick={() => camera.current?.click()} disabled={locked} data-testid="p3-ob-photo-camera">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" strokeLinejoin="round" /><circle cx="12" cy="13" r="3.5" /></svg>
            {busy ? 'Uploading\u2026' : 'Take a photo'}
          </button>
          <button type="button" className="p3-ob-ava-btn" onClick={() => gallery.current?.click()} disabled={locked} data-testid="p3-ob-photo-gallery">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2" /><path d="M4 16l5-5 4 4 3-3 4 4" strokeLinejoin="round" /></svg>
            Choose from gallery
          </button>
        </div>
      </div>
      )}
      <input ref={camera} className="p3-ob-sr" type="file" accept="image/*" capture="user" tabIndex={-1} aria-hidden="true" onChange={(e) => void onFile(e)} />
      <input ref={gallery} className="p3-ob-sr" type="file" accept="image/*" tabIndex={-1} aria-hidden="true" onChange={(e) => void onFile(e)} data-testid="p3-ob-photo-file" />
      {face2 && checking && !zoom && <FaceChecking photo={checkingFile} tone={theme} />}
      {face2 && frame.refusal && <FaceRefusal verdict="none" words={frameWords(frame.refusal.verdict, false)} photoUrl={frame.refusal.url} canZoom={false} tone={theme} showHelp={frame.refusals >= 2} />}
      {face && !face2 && refusal && <FaceRefusal verdict={refusal.verdict} photoUrl={refusal.url} canZoom={false} tone={theme} showHelp={refusals >= 2} />}
      {err && <p className="p3-ob-err" role="alert" data-testid="p3-ob-photo-err">{err}</p>}
    </>
  );
  return face2 ? <div style={{ display: 'contents', color: ink }}>{body}</div> : body;
}

/**
 * Country names: the popular list inline; the full ISO list + home nations loads lazily (world-countries)
 * through the wizard's reader, NOT @/constants/countries: sharing that module with dancer-app split it
 * into a chunk of its own, one more request on /app's first load (review r1 S4; a dynamic import of it
 * splits it the same way).
 */
function useCountries(): Country[] | null {
  const [list, setList] = useState<Country[] | null>(null);
  useEffect(() => {
    let live = true;
    wizardCountries().then((c) => live && setList(c), () => live && setList([]));
    return () => {
      live = false;
    };
  }, []);
  return list;
}

type Nation = { code: string; name: string };
const POPULAR: Nation[] = POPULAR_NATIONS.map(([code, name]) => ({ code, name }));
const FEW: Nation[] = NAT_FEW.map((c) => POPULAR.find((n) => n.code === c)).filter((n): n is Nation => !!n);

function nationName(code: string, countries: Country[] | null): string {
  const c = code.trim().toUpperCase();
  return POPULAR.find((n) => n.code === c)?.name ?? countries?.find((n) => n.code.toUpperCase() === c)?.name ?? code;
}

function allNations(countries: Country[] | null): Nation[] {
  const rest = (countries ?? []).filter((c) => !POPULAR.some((p) => p.code === c.code.toUpperCase())).map((c) => ({ code: c.code.toUpperCase(), name: c.name }));
  return [...POPULAR, ...rest];
}

function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="p3-ob-search">
      {SEARCH}
      <input className="p3-ob-inp" type="search" placeholder="Type to search" autoComplete="off" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} data-testid="p3-ob-search" />
    </div>
  );
}

function NationalityStep({ value, onPick, onMore }: { value: string; onPick: (code: string) => void; onMore: () => void }) {
  const countries = useCountries();
  const [q, setQ] = useState('');
  const six = sixFor(allNations(countries), FEW, q, (n) => n.name);
  const chosen = value.trim().toUpperCase();
  const shown = chosen && !six.some((n) => n.code === chosen) ? [{ code: chosen, name: nationName(chosen, countries) }, ...six.slice(0, 5)] : six;
  return (
    <>
      <SearchBox value={q} onChange={setQ} label="Search countries" />
      <div className="p3-ob-scrollbox">
        {shown.length === 0 ? (
          <p className="p3-ob-m" role="status">No match. Try All countries.</p>
        ) : (
          <div className="p3-ob-chips" role="radiogroup" aria-labelledby="p3-ob-title" data-testid="p3-ob-nat-chips">
            {shown.map((n) => {
              const on = n.code === chosen;
              return (
                <button key={n.code} type="button" role="radio" aria-checked={on} className="p3-ob-chip" onClick={() => onPick(on ? '' : n.code)} data-testid={`p3-ob-nat-${n.code}`}>
                  <Flag code={n.code} />
                  {n.name}
                  {on && <span className="p3-ob-chip-x" aria-hidden="true">{X}</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <button type="button" className="p3-ob-btn p3-ob-btn-line p3-ob-btn-sm p3-ob-kbhide" onClick={onMore} data-testid="p3-ob-more">All countries</button>
    </>
  );
}

function CountryRows({ value, onPick }: { value: string; onPick: (code: string) => void }) {
  const countries = useCountries();
  const chosen = value.trim().toUpperCase();
  const rest = allNations(countries).slice(POPULAR.length);
  const row = (n: Nation) => (
    <button key={n.code} type="button" role="radio" aria-checked={n.code === chosen} className="p3-ob-row" onClick={() => onPick(n.code)} data-testid={`p3-ob-nat-row-${n.code}`}>
      <Flag code={n.code} />
      {n.name}
    </button>
  );
  return (
    <div role="radiogroup" aria-label="Where are your roots?">
      {POPULAR.map(row)}
      <div className="p3-ob-sect">All countries</div>
      {countries === null ? <p className="p3-ob-m" role="status">Loading&hellip;</p> : rest.map(row)}
    </div>
  );
}

function MultiStep({ all, few, chosen, onToggle, moreLabel, onMore, testId }: { all: readonly string[]; few: readonly string[]; chosen: readonly string[]; onToggle: (v: string) => void; moreLabel: string; onMore: () => void; testId: string }) {
  const [q, setQ] = useState('');
  const six = sixFor(all, few, q, (s) => s);
  const lower = chosen.map((c) => c.toLowerCase());
  const shown = q ? six : uniq([...chosen, ...six.filter((s) => !lower.includes(s.toLowerCase()))]);
  return (
    <>
      <SearchBox value={q} onChange={setQ} label={`Search ${moreLabel.replace('More ', '')}`} />
      <div className="p3-ob-scrollbox">
        {shown.length === 0 ? (
          <p className="p3-ob-m" role="status">No match. Try {moreLabel}.</p>
        ) : (
          <div className="p3-ob-chips" role="group" aria-labelledby="p3-ob-title" data-testid={testId}>
            {shown.map((s) => {
              const on = lower.includes(s.toLowerCase());
              return (
                <button key={s} type="button" aria-pressed={on} className="p3-ob-chip" onClick={() => onToggle(s)} data-testid={`${testId}-${s}`}>
                  {s}
                  {on && <span className="p3-ob-chip-x" aria-hidden="true">{X}</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <button type="button" className="p3-ob-btn p3-ob-btn-line p3-ob-btn-sm p3-ob-kbhide" onClick={onMore} data-testid="p3-ob-more">{moreLabel}</button>
    </>
  );
}

function PickRows({ all, chosen, onToggle }: { all: readonly string[]; chosen: readonly string[]; onToggle: (v: string) => void }) {
  const lower = chosen.map((c) => c.toLowerCase());
  return (
    <div role="group">
      {all.map((s) => (
        <button key={s} type="button" aria-pressed={lower.includes(s.toLowerCase())} className="p3-ob-row" onClick={() => onToggle(s)}>
          {s}
        </button>
      ))}
    </div>
  );
}

function AboutStep({ value, onChange, starter }: { value: string; onChange: (v: string) => void; starter: string }): ReactNode {
  // The value the step opened with: an older longer bio loads unchanged.
  const [loaded] = useState(value);
  const n = bioLength(value);
  return (
    <>
      <textarea className="p3-ob-inp" placeholder="Who you are and what you run" aria-labelledby="p3-ob-title" value={value} onChange={(e) => onChange(limitBioInput(e.target.value, loaded))} data-testid="p3-ob-about" />
      <p className="p3-ob-m p3-ob-kbhide" aria-live="polite" style={n > BIO_LIMIT ? { color: '#FF8A70' } : undefined} data-testid="p3-ob-about-counter">{n} / {BIO_LIMIT}</p>
      {n > BIO_LIMIT && <p className="p3-ob-m" role="alert" data-testid="p3-ob-about-reason">{BIO_SHORTEN_REASON}</p>}
      {starter && !value.trim() && (
        <button type="button" className="p3-ob-lnk p3-ob-kbhide" onClick={() => onChange(starter)} data-testid="p3-ob-starter">Use the starter sentence</button>
      )}
    </>
  );
}

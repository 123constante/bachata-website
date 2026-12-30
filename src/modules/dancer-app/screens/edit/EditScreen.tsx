import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import type { MouseEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Card, GhostButton, PrimaryButton, SheetView } from '@/modules/organiser/ui';
import { LINK_GHOST, ScreenTitle, TEXT_ACTION } from '../blocks';
import { useLeaveGuard } from '../../shell/leaveGuard';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CityPicker } from '@/components/ui/city-picker';
import { InstagramInput } from '@/components/forms/InstagramInput';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
// The phone field (+ its country list) loads with this screen, not with /app (bundle budget, invite W2).
const PhoneInput = lazyWithRetry(() => import('@/components/forms/PhoneInput').then((m) => ({ default: m.PhoneInput })));
import { NationalityPicker } from '@/components/ui/nationality-picker';
import { HideSurnameSwitch, hideSurnameDisabledReason } from '@/components/profile/HideSurnameSwitch';
import { FAVORITE_STYLE_OPTIONS } from '@/components/profile/dancerConstants';
import { toast } from '@/hooks/use-toast';
import { saveMyDancerProfile } from '../../api/rpc';
import { toDancerError } from '../../api/errors';
import { ADD_CITY_MESSAGE, dancerMessageUsUrl } from '../../api/messageUs';
import type { DancerDelta, MyDancerEdit } from '../../api/types';
import {
  ACHIEVEMENT_ROWS_FULL,
  ACHIEVEMENT_ROWS_MAX,
  ACHIEVEMENT_ROWS_TOO_MANY,
  ACHIEVEMENT_TEXT_MAX,
  BIO_MAX,
  DISPLAY_NAME_MAX,
  achievementRowErrors,
  achievementYearMessage,
  addAchievementRow,
  datedFromRows,
  rowForSentIndex,
  type AchievementRow,
  PHOTO_PATH,
  ROLE_CHOICES,
  YEAR_BANDS,
  bandForYear,
  buildDelta,
  draftFromProfile,
  fieldForKey,
  instagramMoveNotes,
  profileName,
  saveDisabledReason,
  storedValueHints,
  validateDraft,
  yearForBand,
  type EditDraft,
  type FormFieldId,
  type YearBand,
} from '../me/model';
import { useMyDancerEdit, usePutMyDancerEdit } from '../../api/useMyDancerEdit';
import { Avatar, QueryGate } from '../me/ui';
import { ChipChoice, ChipListInput, Field, INPUT_CLASS, TextInput } from './fields';
import { SAVE_DONE, ME_PATH, chipFor, editReturnNote, editReturnTarget, nationalityCodeForPick, styleChipOptions } from './editModel';
import { achievementYearsFlag } from './achievementYearsFlag';
import { YearsLadder } from '@/components/years/YearsLadder';
import { flags } from '@/lib/featureFlags';
import { GIG_POSTER_ENABLED } from '../../shell/gigPosterFlag';
import { editFinishFlag } from './editFinishFlag';
import { NOT_PUBLIC, SEEN, fetchPartnerSeen, partnerGap } from './partnerSeen';
import { SAVE_BAR_MAX_PX, useSaveBarPlace } from './saveBar';
import { useLazy } from '../onboarding/useLazy';
import { dropPhoneBack, usePhoneBack } from '../onboarding/usePhoneBack';
import './posterEdit.css';

const LanguagePicker = lazyWithRetry(() => import('./LanguagePicker'));

/** The other boxes take this from posterEdit.css by id; unset tokens (poster off) leave INPUT_CLASS's look. */
const editPartnerLook = GIG_POSTER_ENABLED ? { background: 'var(--b-bg)', color: 'var(--b-ink)', border: '2px solid var(--b-ink)', borderRadius: 4 } : undefined;

type ServerErrors = Partial<Record<FormFieldId, string>>;

/**
 * Review S7: the shared CityPicker's trigger is a shadcn outline Button (black fill, rem text).
 * These overrides make it the Ember input the other fields use; `flex` beats INPUT_CLASS's `block`.
 */
const PICKER_CLASS = `${INPUT_CLASS} flex items-center justify-between font-normal hover:bg-[var(--card2)] hover:text-[var(--fg)]`;

/** Where a server error belongs. A code the client did not predict (no field) goes to the top with Retry. */
const placeServerError = (err: unknown, delta: DancerDelta): { field: ServerErrors; top: string | null } => {
  const e = toDancerError(err);
  let fields: FormFieldId[] = [];
  if (e.field) fields = [fieldForKey(e.field)].filter((f): f is FormFieldId => f !== null);
  // invalid_handle names no field in the code map; the delta says which handle(s) were sent.
  else if (e.code === 'invalid_handle') fields = (['instagram', 'facebook'] as const).filter((k) => k in delta);
  if (fields.length === 0) return { field: {}, top: e.message };
  return { field: Object.fromEntries(fields.map((f) => [f, e.message])), top: null };
};

/** The hide-surname switch: the EXISTING component, written through its own immediate save. The form never owns this key. */
const HideSurnameRow = ({ profile }: { profile: MyDancerEdit }) => {
  const put = usePutMyDancerEdit();
  const m = useMutation({
    mutationFn: (hide: boolean) => saveMyDancerProfile({ hide_surname_publicly: hide }, profile),
    onSuccess: (next) => put(next),
  });
  const reason = hideSurnameDisabledReason({
    isSaving: m.isPending,
    firstName: profile.first_name ?? '',
    cityId: profile.based_city_id ?? '',
    switchReadable: true,
  });
  return (
    <div data-testid="edit-hide-surname" className="grid gap-[4px]">
      <HideSurnameSwitch checked={profile.hide_surname_publicly} onChange={(next) => m.mutate(next)} disabledReason={reason} />
      {m.isError && (
        <p role="alert" data-testid="error-hide_surname_publicly" className="m-0 text-[13px] text-[var(--danger)]">
          {toDancerError(m.error).message}
        </p>
      )}
    </div>
  );
};

const KIND_WORDS: ReadonlyArray<[stored: string, words: string]> = [
  ['Social dancing', 'social dancing'],
  ['Practice', 'classes'],
  ['Performance', 'performances'],
  ['Competition', 'competitions'],
];
const ROLE_WORDS: Record<string, string> = { Leader: 'leader', Follower: 'follower', 'Lead and Follow': 'partner' };

/** The Dance partner row's value; null = never answered. */
const partnerRowValue = (p: MyDancerEdit): string | null => {
  if (p.looking_for_partner === false) return 'Not looking';
  if (!p.looking_for_partner) return null;
  const role = ROLE_WORDS[p.partner_search_role ?? ''];
  const kinds = KIND_WORDS.filter(([stored]) => p.partner_practice_goals?.includes(stored)).map(([, words]) => words);
  if (!role || kinds.length === 0) return 'Looking for a partner';
  const what = kinds.length === KIND_WORDS.length ? 'any kind of dancing' : kinds.join(', ').replace(/, ([^,]*)$/, ' and $1');
  return `Looking for a ${role} for ${what}`;
};

/*
 * Unsaved edits while the partner step is open: a reload there comes back to this form with them. Only the
 * changed fields are kept, for this person, in this tab; closing the step (or coming back) removes them.
 */
const STASH_KEY = 'da-edit-unsaved';
const dropStash = () => {
  try {
    sessionStorage.removeItem(STASH_KEY);
  } catch {
    /* storage blocked: nothing was kept */
  }
};
const stashDraft = (profile: MyDancerEdit, draft: EditDraft) => {
  const base = draftFromProfile(profile);
  const changed = Object.fromEntries(Object.entries(draft).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(base[k as keyof EditDraft])));
  try {
    sessionStorage.setItem(STASH_KEY, JSON.stringify({ id: profile.profile_id, changed }));
  } catch {
    /* storage blocked: the open form still holds the edits */
  }
};
const startDraft = (profile: MyDancerEdit): EditDraft => {
  const base = draftFromProfile(profile);
  try {
    const kept = JSON.parse(sessionStorage.getItem(STASH_KEY) ?? 'null') as { id?: string; changed?: Partial<EditDraft> } | null;
    return kept?.id === profile.profile_id ? { ...base, ...kept.changed } : base;
  } catch {
    return base;
  }
};

type PartnerStepProps = { onSaved: (looking: boolean) => void; onClose: () => void };

/** Shown while the step's code loads (it retries by itself): Back works here too. */
const PartnerStepLoading = ({ onClose }: { onClose: () => void }) => {
  const left = useRef(false);
  const close = () => {
    if (left.current) return;
    left.current = true;
    dropPhoneBack(onClose);
  };
  usePhoneBack(true, close);
  return (
    <div data-testid="partner-step-chunk" className="fixed inset-0 z-[90] bg-[var(--da-bg)] p-[16px]">
      <button type="button" onClick={close} className="ml-auto block min-h-[44px] text-[14px] font-semibold underline">
        Back to my profile
      </button>
      <p role="status" className="m-0 text-[16px]">Loading&hellip;</p>
    </div>
  );
};

const PartnerStep = ({ onSaved, onClose }: PartnerStepProps) => {
  const mod = useLazy(() => import('../partner/PartnerStepOverlay'));
  if (!mod) return <PartnerStepLoading onClose={onClose} />;
  return <mod.default start="question" backLabel="Back to my profile" onSaved={onSaved} onClose={onClose} />;
};

/**
 * Dancer fields S5c part 1 (switch on): up to four rows, each the achievement text plus a small optional
 * year box (owner mockup M1: plain list rows). Tap targets in px. `errors` is per row (same index).
 */
const AchievementRows = ({
  rows,
  errors,
  onChange,
}: {
  rows: AchievementRow[];
  errors: (string | null)[];
  onChange: (next: AchievementRow[]) => void;
}) => {
  const full = rows.length >= ACHIEVEMENT_ROWS_MAX;
  const tooMany = datedFromRows(rows).length > ACHIEVEMENT_ROWS_MAX;
  const setRow = (i: number, patch: Partial<AchievementRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <div className="grid gap-[8px]" data-testid="achievement-rows">
      <p id="achievements-hint" className="m-0 text-[14px] text-[var(--mut)]">Add the year if you remember it.</p>
      {rows.length > 0 && (
        <ul className="m-0 grid list-none gap-[8px] p-0">
          {rows.map((r, i) => {
            const err = errors[i] ?? null;
            const errId = `achievement-${i}-error`;
            return (
              <li key={i} data-testid={`achievement-row-${i}`} className="grid gap-[4px]">
                <div className="flex items-center gap-[8px]">
                  <div className="min-w-0 flex-1">
                  <input
                    id={i === 0 ? 'achievements' : `achievement-${i}-text`}
                    aria-label={`Achievement ${i + 1}`}
                    value={r.text}
                    maxLength={ACHIEVEMENT_TEXT_MAX}
                    placeholder="Achievement"
                    autoComplete="off"
                    aria-invalid={err ? true : undefined}
                    aria-describedby={err ? errId : 'achievements-hint'}
                    onChange={(e) => setRow(i, { text: e.target.value })}
                    className={`${INPUT_CLASS}${err ? ' border-[var(--danger)]' : ''}`}
                  />
                  </div>
                  <div className="w-[76px] flex-none">
                  <input
                    id={`achievement-${i}-year`}
                    aria-label={`Year for achievement ${i + 1}`}
                    value={r.year}
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="Year"
                    autoComplete="off"
                    aria-invalid={err ? true : undefined}
                    aria-describedby={err ? errId : undefined}
                    onChange={(e) => setRow(i, { year: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                    className={`${INPUT_CLASS} text-center${err ? ' border-[var(--danger)]' : ''}`}
                  />
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove achievement ${i + 1}`}
                    data-testid={`achievement-remove-${i}`}
                    onClick={() => onChange(rows.filter((_, j) => j !== i))}
                    className="inline-flex h-[44px] w-[44px] flex-none items-center justify-center rounded-[8px] bg-transparent text-[20px] text-[var(--mut)]"
                  >
                    &times;
                  </button>
                </div>
                {err && (
                  <p id={errId} role="alert" data-testid={`error-achievement-${i}`} className="m-0 text-[13px] text-[var(--danger)]">
                    {err}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <button
        id={rows.length === 0 ? 'achievements' : undefined}
        type="button"
        disabled={full}
        aria-describedby={full ? 'achievements-full' : undefined}
        data-testid="achievement-add"
        onClick={() => onChange(addAchievementRow(rows))}
        className={`min-h-[44px] justify-self-start bg-transparent px-[4px] text-[15px] font-semibold underline ${full ? 'cursor-not-allowed opacity-50' : ''}`}
      >
        Add an achievement
      </button>
      {full && (
        <p id="achievements-full" data-testid="achievement-full" className={`m-0 text-[14px] ${tooMany ? 'text-[var(--danger)]' : 'text-[var(--mut)]'}`}>
          {tooMany ? ACHIEVEMENT_ROWS_TOO_MANY : ACHIEVEMENT_ROWS_FULL}
        </p>
      )}
    </div>
  );
};

const FOCUS_IDS: Record<string, string> = {
  first_name: 'first_name',
  city: 'based_city_id',
  role: 'dance_role',
  year: 'dance_started_year',
  styles: 'favorite_styles',
  bio: 'bio',
  instagram: 'instagram',
};

const EditForm = ({ profile }: { profile: MyDancerEdit }) => {
  const put = usePutMyDancerEdit();
  const [search] = useSearchParams();
  const [draft, setDraft] = useState<EditDraft>(() => startDraft(profile));
  const [serverErrors, setServerErrors] = useState<ServerErrors>({});
  // invalid_achievement_year from the server, put under the row its DETAIL names (switch on only).
  const [rowServerErrors, setRowServerErrors] = useState<Record<number, string>>({});
  const [topError, setTopError] = useState<string | null>(null);
  // The same words as the top card, shown again under the Save button (cleared by an edit or the next Save).
  const [saveLine, setSaveLine] = useState<string | null>(null);
  const saveAreaRef = useRef<HTMLDivElement>(null);
  const [saved, setSaved] = useState(false);
  // The draft a save was sent from: a draft edited while the save was in flight is kept (review S1).
  const sentDraft = useRef<EditDraft | null>(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const set = <K extends keyof EditDraft>(key: K, value: EditDraft[K]) => {
    setSaved(false);
    setSaveLine(null);
    setServerErrors((e) => ({ ...e, [key]: undefined }));
    if (key === 'achievementsDated') {
      setServerErrors((e) => ({ ...e, achievements: undefined }));
      setRowServerErrors({});
    }
    setDraft((d) => ({ ...d, [key]: value }));
  };

  const errors = useMemo(() => validateDraft(draft, profile), [draft, profile]);
  const hints = useMemo(() => ({ ...storedValueHints(draft, profile), ...instagramMoveNotes(draft, profile) }), [draft, profile]);
  const delta = useMemo(() => buildDelta(profile, draft), [profile, draft]);
  // ?returnTo= (instagram-refusal r2: a P3 checklist row opened this screen): a save goes back there. Same-site only.
  const returnTo = editReturnTarget(search.get('returnTo'));

  const mutation = useMutation({
    mutationFn: (d: DancerDelta) => saveMyDancerProfile(d, profile),
    onSuccess: (next) => {
      put(next);
      // Untouched since it was sent: take the server shape. Edited meanwhile: keep the newer input;
      // the next delta is computed against the server's new shape, so nothing is sent twice.
      if (draftRef.current === sentDraft.current) setDraft(draftFromProfile(next));
      setServerErrors({});
      setTopError(null);
      setSaved(true);
      toast({ title: SAVE_DONE });
      // Only when nothing was typed after the save went out: newer input is never dropped by leaving.
      if (returnTo && draftRef.current === sentDraft.current) navigate(returnTo);
    },
    onError: (err, d) => {
      // A year the server refused goes under that row (DETAIL = index in the sent list); the typed rows stay.
      const e = toDancerError(err);
      const row = e.code === 'invalid_achievement_year' && sentDraft.current ? rowForSentIndex(sentDraft.current.achievementsDated, e.detail) : null;
      if (row !== null) {
        const words = achievementYearMessage(new Date().getFullYear());
        setRowServerErrors({ [row]: words });
        setServerErrors({});
        setTopError(null);
        setSaveLine(words);
        return;
      }
      const placed = placeServerError(err, d);
      setServerErrors(placed.field);
      setTopError(placed.top);
      setSaveLine(placed.top);
    },
  });

  // After a failed save, bring the Save area into view only if it is off screen. Never moves focus.
  useEffect(() => {
    if (!saveLine) return;
    const el = saveAreaRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight) el.scrollIntoView?.({ block: 'nearest' });
  }, [saveLine]);

  // D119: leaving with unsaved edits asks first. Every way out (back buttons, the tabs, the home link) shares this one guard.
  const navigate = useNavigate();
  const dirty = Object.keys(delta).length > 0;
  const dirtyRef = useRef(dirty);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);
  const backTo = returnTo ?? ME_PATH;
  const returnNote = editReturnNote(returnTo, search.get('focus'));
  const [leaveTo, setLeaveTo] = useState<string | null>(null);
  useLeaveGuard((to) => {
    if (!dirtyRef.current) return true;
    setLeaveTo(to);
    return false;
  });
  const leave = (to: string) => (e: MouseEvent) => {
    if (!dirtyRef.current) return;
    e.preventDefault();
    setLeaveTo(to);
  };
  // Closing the tab or reloading cannot show the sheet; the browser's own "Leave site?" asks instead.
  // Known gap (review S1): browser / iOS swipe back is not caught -- /app/* is under a plain
  // BrowserRouter, and a history blocker needs a data router.
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [dirty]);

  // The Dance partner row saves on its own; the form (draft, Save state) stays mounted under the step.
  const [partnerOpen, setPartnerOpen] = useState(false);
  const partnerRow = useRef<HTMLButtonElement>(null);
  const partnerValue = partnerRowValue(profile);
  const cameBack = useRef(false);
  useEffect(() => {
    if (cameBack.current) return;
    cameBack.current = true;
    dropStash();
    // A reload with the step open leaves its extra history entry on top: take it off.
    dropPhoneBack(() => {});
  }, []);
  const openPartner = () => {
    stashDraft(profile, draft);
    setPartnerOpen(true);
  };
  const closePartner = () => {
    dropStash();
    setPartnerOpen(false);
    window.setTimeout(() => partnerRow.current?.focus());
  };
  // Under the row, and in the toast after a save: only what is true. A read that fails says nothing about being seen.
  const gap = partnerGap(profile);
  const cityId = profile.based_city_id;
  const seen = useQuery({
    queryKey: ['partner-seen', profile.profile_id, cityId, profile.avatar_url],
    queryFn: () => fetchPartnerSeen(cityId as string),
    enabled: profile.looking_for_partner === true && gap === null && cityId !== null,
    staleTime: 0,
  });
  const seenLine = gap ?? (seen.data === undefined ? null : seen.data ? SEEN : NOT_PUBLIC);
  const sayLooking = async () => {
    const title = gap ?? (await fetchPartnerSeen(cityId as string).then((yes) => (yes ? SEEN : NOT_PUBLIC), () => SAVE_DONE));
    toast({ title });
  };
  const partnerSaved = (looking: boolean) => {
    closePartner();
    if (looking) return void sayLooking();
    toast({
      title: profile.looking_for_partner
          ? 'Dancers no longer see you as looking.'
          : 'You are not looking.',
    });
  };

  const reason = saveDisabledReason(delta, errors, mutation.isPending);
  // Brief 6 F10 (switch on): while the form has changes, Save sticks to the bottom (above the tabs, or above
  // the keyboard via useKeyboardInset) and steps aside while the keyboard is up and it would cover the focused field.
  const saveBar = editFinishFlag.on && dirty;
  const barPlace = useSaveBarPlace(saveBar);
  // A programmatic submit with an empty delta sends NO request (the button is also disabled).
  const submit = () => {
    if (reason !== null) return;
    sentDraft.current = draft;
    setTopError(null);
    setSaveLine(null);
    mutation.mutate(delta);
  };

  // ?focus=city etc. from the Me screen's main button.
  const focusParam = search.get('focus');
  useEffect(() => {
    const id = focusParam ? FOCUS_IDS[focusParam] : null;
    if (!id) return;
    const el = document.getElementById(id);
    const target = el?.matches('input,textarea,button')
      ? el
      : (el?.querySelector<HTMLElement>('[role=radio][tabindex="0"]') ?? el?.querySelector<HTMLElement>('input,textarea,button'));
    target?.focus();
    el?.scrollIntoView?.({ block: 'center' });
  }, [focusParam]);

  const shown = (f: FormFieldId): string | null => serverErrors[f] ?? errors[f] ?? null;
  const note = (f: FormFieldId): string | null => hints[f] ?? null;
  const eligibleWhatsapp = profile.other_roles.length > 0;
  // Real-data fix F3: the switch controls nothing without a number, so it is disabled with the reason.
  const hasNumber = draft.whatsapp.trim() !== '';
  const bandNow = bandForYear(draft.dance_started_year);
  const savedBand = bandForYear(profile.dance_started_year);
  const styleChips = useMemo(
    () => styleChipOptions(FAVORITE_STYLE_OPTIONS, profile.favorite_styles, draft.favorite_styles),
    [draft.favorite_styles, profile.favorite_styles],
  );
  const styleOptions = useMemo(() => styleChips.map((s) => ({ value: s, label: s })), [styleChips]);
  const selectedStyles = draft.favorite_styles.map((s) => chipFor(styleChips, s));
  const bioLen = draft.bio.length;
  const rowErrors = useMemo(() => achievementRowErrors(draft.achievementsDated), [draft.achievementsDated]);

  return (
    <>
    {partnerOpen && <PartnerStep onSaved={partnerSaved} onClose={closePartner} />}
    <form
      data-testid="dancer-screen-edit"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="edit-poster grid gap-[12px]"
    >
      <div className="edit-poster-head flex items-center gap-[4px]">
        <Link to={backTo} onClick={leave(backTo)} className="da-tap inline-flex flex-none basis-[44px] items-center justify-center" aria-label="Back" data-testid="edit-header-back">
          <ChevronLeft aria-hidden="true" className="h-[24px] w-[24px]" />
        </Link>
        <ScreenTitle>Edit my profile</ScreenTitle>
      </div>
      {returnNote && (
        <p data-testid="edit-return-note" className="edit-poster-note m-0 text-[14px]">{returnNote}</p>
      )}

      {topError && (
        <Card variant="padded" role="alert" testId="edit-top-error" className="border-[var(--danger)]">
          <p className="mb-[8px] mt-0 text-[14px]">{topError}</p>
          <GhostButton size="sm" onClick={submit} testId="edit-retry">
            Try again
          </GhostButton>
        </Card>
      )}

      <Card variant="padded" className="edit-poster-card grid gap-[14px] border-t-[3px] border-t-[var(--gold)]">
        <div data-testid="edit-photo-row" className="flex items-center gap-[12px]">
          <Avatar profile={profile} size={64} />
          <div className="min-w-0 flex-1">
            <p className="m-0 break-words text-[15px] font-bold">{profileName(profile)}</p>
            <Link
              to={`${PHOTO_PATH}?return=/app/me/edit`}
              onClick={leave(`${PHOTO_PATH}?return=/app/me/edit`)}
              className={`${TEXT_ACTION} no-underline`}
              data-testid="edit-change-photo"
            >
              {profile.avatar_url ? 'Change photo' : 'Add photo'}
            </Link>
          </div>
        </div>
        {shown('avatar_url') && <p role="alert" className="m-0 text-[13px] text-[var(--danger)]">{shown('avatar_url')}</p>}

        <Field id="display_name" label="Display name" hint="(shown on your page)" error={shown('display_name')} note={note('display_name')}>
          <TextInput id="display_name" value={draft.display_name} maxLength={DISPLAY_NAME_MAX + 20} onChange={(v) => set('display_name', v)} error={shown('display_name')} />
        </Field>

        <Field id="first_name" label="First name" error={shown('first_name')}>
          <TextInput id="first_name" value={draft.first_name} autoComplete="given-name" onChange={(v) => set('first_name', v)} error={shown('first_name')} />
        </Field>

        <Field id="surname" label="Surname" hint="(optional)" error={shown('surname')}>
          <TextInput id="surname" value={draft.surname} autoComplete="family-name" onChange={(v) => set('surname', v)} error={shown('surname')} />
        </Field>
        <HideSurnameRow profile={profile} />

        <Field id="based_city_id" label="City" error={shown('based_city_id')}>
          <CityPicker id="based_city_id" value={draft.based_city_id || undefined} onChange={(id) => set('based_city_id', id)} placeholder="Pick your city" className={PICKER_CLASS} />
          {/* Audit M28: the picker's own city request is switched off; this is the way on. */}
          <p className="m-0 text-[14px] text-[var(--mut)]">
            City not in the list?{' '}
            <a
              href={dancerMessageUsUrl(ADD_CITY_MESSAGE)}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="edit-add-city"
              className="inline-flex min-h-[44px] items-center underline"
            >
              Message us to add your city
            </a>
          </p>
        </Field>

        <Field id="dance_role" label="I dance as" error={shown('dance_role')}>
          <ChipChoice
            id="dance_role"
            options={ROLE_CHOICES}
            selected={draft.dance_role ? [draft.dance_role] : []}
            onToggle={(v) => set('dance_role', draft.dance_role === v ? null : v)}
          />
        </Field>

        <Field id="dance_partner" label="Dance partner">
          <button
            ref={partnerRow}
            id="dance_partner"
            type="button"
            aria-label={`Dance partner: ${partnerValue ?? 'Pick an answer'}`}
            aria-haspopup="dialog"
            disabled={mutation.isPending}
            onClick={openPartner}
            data-testid="edit-partner-row"
            className={`${INPUT_CLASS} flex items-center justify-between gap-[8px] py-[8px] text-left`}
            style={editPartnerLook}
          >
            <span className={`min-w-0 break-words${partnerValue ? '' : ' text-[var(--b-mute,var(--mut))]'}`}>{partnerValue ?? 'Pick an answer'}</span>
            <ChevronRight aria-hidden="true" className="h-[20px] w-[20px] flex-none" />
          </button>
          {profile.looking_for_partner && seenLine && (
            <p className="m-0 text-[14px]" style={{ color: 'var(--b-mute, var(--mut))' }}>{seenLine}</p>
          )}
        </Field>

        <Field id="nationality" label="Where are your roots?" error={shown('nationality')}>
          <NationalityPicker id="nationality" value={draft.nationality || undefined} onChange={(pick) => set('nationality', nationalityCodeForPick(pick))} className="min-h-[48px] w-full" />
        </Field>

        <Field id="languages" label="Languages" error={shown('languages')}>
          <Suspense fallback={<div className="min-h-[48px]" aria-hidden="true" />}>
            <LanguagePicker id="languages" value={draft.languages} onChange={(v) => set('languages', v)} />
          </Suspense>
        </Field>

        {flags.yearsLadder ? (
          <div data-testid="field-dance_started_year" className="flex flex-col gap-1">
            <YearsLadder
              scrollToSelected={focusParam === 'year'}
              value={draft.dance_started_year}
              onChange={(year) => set('dance_started_year', year)}
              error={shown('dance_started_year')}
              disabled={mutation.isPending}
            />
          </div>
        ) : (
        <Field id="dance_started_year" label="Dancing since" error={shown('dance_started_year')}>
          <ChipChoice<YearBand>
            id="dance_started_year"
            options={YEAR_BANDS.map((b) => ({ value: b.id, label: b.label }))}
            selected={bandNow ? [bandNow] : []}
            onToggle={(band) => {
              if (band === bandNow) return set('dance_started_year', null);
              // Choosing the band the saved year is already in keeps the saved year (no change sent).
              set('dance_started_year', band === savedBand && profile.dance_started_year !== null ? profile.dance_started_year : yearForBand(band));
            }}
          />
        </Field>
        )}

        <Field id="favorite_styles" label="Favourite styles" error={shown('favorite_styles')}>
          <ChipChoice
            id="favorite_styles"
            options={styleOptions}
            selected={selectedStyles}
            onToggle={(s) =>
              set(
                'favorite_styles',
                selectedStyles.includes(s) ? draft.favorite_styles.filter((x) => chipFor(styleChips, x) !== s) : [...draft.favorite_styles, s],
              )
            }
          />
        </Field>

        <Field id="favorite_songs" label="Favourite songs" error={shown('favorite_songs')}>
          <ChipListInput id="favorite_songs" value={draft.favorite_songs} onChange={(v) => set('favorite_songs', v)} placeholder="Add a song" />
        </Field>

        {achievementYearsFlag.on ? (
          // The per-row words show under each row; only a server error about the whole list shows here.
          <Field id="achievements" label="Achievements" error={serverErrors.achievements ?? null}>
            <AchievementRows
              rows={draft.achievementsDated}
              errors={rowErrors.map((x, i) => rowServerErrors[i] ?? x)}
              onChange={(v) => set('achievementsDated', v)}
            />
          </Field>
        ) : (
          <Field id="achievements" label="Achievements" error={shown('achievements')}>
            <ChipListInput id="achievements" value={draft.achievements} onChange={(v) => set('achievements', v)} placeholder="Add an achievement" />
          </Field>
        )}

        <Field id="bio" label="About me" error={shown('bio')} note={note('bio')}>
          <textarea
            id="bio"
            value={draft.bio}
            rows={4}
            aria-invalid={shown('bio') ? true : undefined}
            aria-describedby={shown('bio') ? 'bio-error bio-count' : 'bio-count'}
            onChange={(e) => set('bio', e.target.value)}
            className={`${INPUT_CLASS} min-h-[96px] resize-y py-[12px]${shown('bio') ? ' border-[var(--danger)]' : ''}`}
          />
          <p id="bio-count" data-testid="bio-count" className="m-0 text-right text-[13px] text-[var(--mut)]">
            {bioLen}/{BIO_MAX}
          </p>
        </Field>

        <Field id="instagram" label="Instagram" error={shown('instagram')} note={note('instagram')}>
          <InstagramInput id="instagram" value={draft.instagram} stored={profile.instagram} onChange={(v) => set('instagram', v)} error={shown('instagram')} renderError={false} />
        </Field>
        <Field id="facebook" label="Facebook" error={shown('facebook')} note={note('facebook')}>
          <TextInput id="facebook" value={draft.facebook} placeholder="your.handle" onChange={(v) => set('facebook', v)} error={shown('facebook')} />
        </Field>
        <Field id="website_url" label="Website" error={shown('website_url')} note={note('website_url')}>
          <TextInput id="website_url" type="url" inputMode="url" value={draft.website_url} placeholder="https://" onChange={(v) => set('website_url', v)} error={shown('website_url')} />
        </Field>

        {eligibleWhatsapp && (
          <div data-testid="edit-whatsapp" className="grid gap-[10px]">
            <Field id="whatsapp" label="WhatsApp" error={shown('whatsapp')} note={note('whatsapp')}>
              <Suspense fallback={<div className="h-[48px]" aria-hidden="true" />}>
                <PhoneInput inputId="whatsapp" value={draft.whatsapp} stored={profile.whatsapp ?? ''} onChange={(e164) => set('whatsapp', e164)} error={shown('whatsapp')} renderError={false} />
              </Suspense>
            </Field>
            <div className="edit-poster-wa-row flex min-h-[44px] items-center justify-between gap-[12px]">
              <label htmlFor="show_whatsapp_publicly" className="text-[15px] font-semibold">Show my WhatsApp on my page</label>
              <button
                id="show_whatsapp_publicly"
                type="button"
                role="switch"
                aria-checked={draft.show_whatsapp_publicly}
                disabled={!hasNumber}
                aria-describedby={hasNumber ? undefined : 'whatsapp-switch-reason'}
                onClick={() => set('show_whatsapp_publicly', !draft.show_whatsapp_publicly)}
                className={`h-[44px] w-[56px] flex-none rounded-full border border-[var(--line-strong)] font-bold ${
                  draft.show_whatsapp_publicly ? 'bg-[var(--btn)] text-[var(--btnfg)]' : 'bg-[var(--card2)] text-[var(--fg)]'
                } ${hasNumber ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}
              >
                {draft.show_whatsapp_publicly ? 'On' : 'Off'}
              </button>
            </div>
            {!hasNumber && (
              <p id="whatsapp-switch-reason" data-testid="whatsapp-switch-reason" className="m-0 text-[14px] text-[var(--warn-fg)]">
                Add your number above to show it on your page.
              </p>
            )}
            <p className="m-0 text-[13px] text-[var(--mut)]">
              WhatsApp is only for people who also teach, DJ or organise, so students and partners can reach you. It shows on your page only while this is on.
            </p>
          </div>
        )}
      </Card>

      {editFinishFlag.on && (
        <div
          data-testid="edit-save-bar"
          data-sticky={saveBar ? 'on' : undefined}
          data-hidden={barPlace.hidden ? 'true' : undefined}
          className={saveBar ? 'edit-save-bar bg-[var(--da-bg)]' : undefined}
          // 68px tall (52px button + 8px each side), under SAVE_BAR_MAX_PX. Above the tabs; above the keyboard while it is up.
          style={
            saveBar
              ? {
                  position: 'sticky',
                  bottom: barPlace.keyboard > 0 ? barPlace.keyboard : 'calc(var(--da-tabs-h) + env(safe-area-inset-bottom))',
                  zIndex: 5,
                  maxHeight: SAVE_BAR_MAX_PX,
                  padding: '8px 0',
                  visibility: barPlace.hidden ? 'hidden' : undefined,
                }
              : undefined
          }
        >
          <PrimaryButton type="submit" disabled={reason !== null} aria-describedby="save-reason" testId="edit-save">
            Save changes
          </PrimaryButton>
        </div>
      )}
      <div ref={saveAreaRef} className="edit-poster-save grid gap-[6px]">
        {!editFinishFlag.on && (
          <PrimaryButton type="submit" disabled={reason !== null} aria-describedby="save-reason" testId="edit-save">
            Save changes
          </PrimaryButton>
        )}
        {saveLine && (
          <p role="alert" data-testid="edit-save-error" className="m-0 min-h-[44px] break-words text-[14px] text-[var(--danger)]">
            {saveLine}
          </p>
        )}
        {reason !== null && (
          <p id="save-reason" data-testid="edit-save-reason" className="m-0 text-[14px] text-[var(--warn-fg)]">
            {reason}
          </p>
        )}
        {saved && reason !== null && !mutation.isPending && (
          <p role="status" data-testid="edit-saved" className="m-0 text-[14px]">{SAVE_DONE}</p>
        )}
        <Link to={backTo} onClick={leave(backTo)} className={LINK_GHOST}>{returnTo ? 'Back to where you were' : 'Back to Me'}</Link>
      </div>
      <SheetView open={leaveTo !== null} onOpenChange={(o) => !o && setLeaveTo(null)} title="Discard changes?" description="You have changes that are not saved yet.">
        <div className="grid gap-[8px]">
          <PrimaryButton onClick={() => setLeaveTo(null)}>Keep editing</PrimaryButton>
          {/* Review N7: quiet danger text, as the prototype's sheets do. */}
          <button
            type="button"
            data-testid="edit-discard"
            onClick={() => {
              const to = leaveTo;
              setLeaveTo(null);
              if (to) navigate(to);
            }}
            className="min-h-[44px] w-full bg-transparent text-[15px] font-semibold text-[var(--danger)]"
          >
            Discard
          </button>
        </div>
      </SheetView>
    </form>
    </>
  );
};

const EditScreen = () => {
  const q = useMyDancerEdit();
  const gate = QueryGate({ q, id: 'edit' });
  if (gate) return <>{gate}</>;
  // Remount the form only for another person; a save or the hide-surname switch updates the cache in place.
  return <EditForm key={q.data!.profile_id} profile={q.data!} />;
};

export default EditScreen;

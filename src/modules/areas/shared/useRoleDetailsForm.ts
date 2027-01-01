// The data of Edit details and its one-row screens: two reads, one draft, one Save that sends only what its own row
// changed. `row` null = the list: nothing is typed there.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { useProfileProgress } from '@/modules/organiser/shared/profileProgress';
import { afterDancerSave, fetchWizardDancer, saveWizardDancer, wizardDancerQueryKey, type RawSaveError } from '@/modules/organiser/wizard/dancerApi';
import { hasLessonPicker } from '@/modules/teacher-way-in/lessonsDraft';
import { isAreaShown } from '../home/areaStatus';
import { fetchMyRoles, myRolesQueryKey, type RoleRow } from '../home/rolesApi';
import { SIGNED_OUT_WORDS, clearMistakes, refusalFor, toFinishPerson } from '../teacher/finish/finishModel';
import { ensureMyTeachingRole } from '../teacherProfileCheck/ensureMyTeachingRole';
import { fetchMyRoleDetails, roleDetailsQueryKey, saveMyRole, type RoleDetails } from './areaApi';
import { blockedCode } from './BlockedState';
import {
  bioError, dancerFormKeys, dancerPatch, detailsSections, dropSaved, firstBad, heldDraft, labelsOf, rolePatch,
  type Edits, type Pending,
} from './detailsModel';
import { ROLE_ERROR_COPY, roleErrorCode, roleErrorMessage } from './errorCopy';
import { homeMeasure, homeName, pageLiveOf, readState } from './homeModel';
import { ROW, isDjDetail, type DetailRow } from './detailsRows';
import { useLeaveGuard } from './leaveGuard';
import { isFilled, type Draft, type Role } from './look/words';
import { readRowDraft, writeRowDraft } from './rowDraft';
import { validatePatch, withPendingDraft, type DraftValue } from './roleModel';
import { stylesFromDancer, tidyStyles } from './teachingStyles';

/**
 * Typed answers of a form that went away although nobody left the page: the sign-in ended, so the page was closed for
 * them. Kept in memory only, and given back only to the same person.
 */
interface Kept { uid: string; role: Role; row: DetailRow | null; edits: Edits }
const kept = new WeakMap<QueryClient, Kept>();
const KEPT_WORDS = 'You were signed out before this was saved. What you typed is still here: tap Save.';
const FIX_MARKED = 'Check the answer marked above, then save again. Everything you typed is kept.';
// A teacher page is hidden without a photo; a DJ page is not.
const PHOTO_STAYS: Record<Role, string> = {
  teacher: 'Your page needs a photo, so this one stays until you pick another.',
  dj: 'Your photo stays until you pick another.',
};
// What was typed is kept in this page only: the link in the email opens a new one without it.
const USE_CODE = 'Use the code we email you, not the link.';
const SIGN_OUT_FAILED = `You are signed out, but we could not open the sign-in page. Check your connection, then tap Sign in again. Everything you typed is kept. ${USE_CODE}`;

/** Why the last save failed. `keys`: the details it is about; changing one makes it old news ('any' = changing anything does). */
interface Fault { text: string; keys: readonly string[] | 'any'; help?: 'signIn' | 'messageUs' | 'finishDancer' }
/** A teacher or DJ page that did not switch on: the words and the way on. */
type NotOn = Omit<Fault, 'keys'>;
// The same words as the check at sign-up (TeacherProfileCheck) where it has them.
const DUPLICATE: NotOn = { text: 'We think you may already be listed as a teacher, so we have not added a second page. Message us and we will link them.', help: 'messageUs' };
const NOT_TEACHER: NotOn = { text: 'We could not switch your teacher page on yet. Message us and we will sort it.', help: 'messageUs' };
const switchedOff = (role: Role): NotOn => ({ text: `Your ${role === 'dj' ? 'DJ' : 'teacher'} page is switched off. Message us and we will sort it.`, help: 'messageUs' });
const NOT_ON_YET: NotOn = { text: 'Your teacher page is not on yet. Check your connection, then save again.' };
const FINISH_DANCER: NotOn = { text: 'Your teacher page is not on yet. Finish your dancer profile first, then save here.', help: 'finishDancer' };

/** The drawn rules of one row, on top of the shared ones: the styles and the music are never saved empty. */
const emptied = (toRole: Record<string, unknown>): Record<string, string> => ({
  ...(Array.isArray(toRole.teaching_styles) && toRole.teaching_styles.length === 0 ? { teaching_styles: 'Tick at least one style.' } : {}),
  ...(Array.isArray(toRole.genres) && toRole.genres.length === 0 ? { genres: 'Add the music you play.' } : {}),
});

const words = (list: readonly string[]) => list.filter(Boolean).join(' ');

export function useRoleDetailsForm(role: Role, row: DetailRow | null) {
  const { user, isLoading, signOut } = useAuth();
  const uid = user?.id;
  const email = user?.email ?? null;
  const qc = useQueryClient();
  const details = useQuery({ queryKey: roleDetailsQueryKey(role, uid), queryFn: () => fetchMyRoleDetails(role), enabled: !!uid });
  const dancer = useQuery({ queryKey: wizardDancerQueryKey(uid ?? ''), queryFn: fetchWizardDancer, enabled: !!uid });
  // A role that is not added has no details page: the page sends the person to the area page, which offers Add.
  const roles = useQuery({ queryKey: myRolesQueryKey(uid), queryFn: fetchMyRoles, enabled: !!uid });
  const progress = useProfileProgress(null);

  const [back] = useState<Kept | null>(() => {
    const k = kept.get(qc);
    return k && k.uid === uid && k.role === role && k.row === row ? k : null;
  });
  const slot = `${role}:${row ?? 'list'}`;
  // After a reload: what was typed on this row, and nothing that belongs to another one.
  const [edits, setEdits] = useState<Edits>(() => back?.edits
    ?? Object.fromEntries(Object.entries(readRowDraft<Edits>(uid, slot) ?? {}).filter(([k]) => row !== null && ROW[row].keys.includes(k))));
  const [pending, setPending] = useState<Pending>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [fault, setFault] = useState<Fault | null>(back ? { text: KEPT_WORDS, keys: [] } : null);
  const [saving, setSaving] = useState(false);
  const [shake, setShake] = useState(false);
  const [saved, setSaved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const inFlight = useRef(false);
  const signingOut = useRef(false);

  const roleRow = roles.data?.find((r) => r.role === role);
  const held = details.data?.details;
  const person = useMemo(() => (dancer.data ? toFinishPerson(dancer.data) : null), [dancer.data]);
  const picker = !!held && role === 'teacher' && hasLessonPicker(held);
  const sections = useMemo(() => detailsSections(role, picker, email), [role, picker, email]);
  const base = useMemo<Draft>(() => (held && person ? heldDraft(role, held, person) : {}), [role, held, person]);

  // A teacher with no saved styles starts ticked from the dancer profile: on the styles screen only, stored only by its Save.
  const favourites = dancer.data?.favorite_styles;
  const suggested = useMemo(() => (role === 'teacher' && favourites ? stylesFromDancer(favourites as string[]) : []), [role, favourites]);
  const fromDancer = row === 'styles' && suggested.length > 0 && Array.isArray(base.teaching_styles) && base.teaching_styles.length === 0;
  const draft = useMemo<Draft>(() => ({ ...base, ...(fromDancer ? { teaching_styles: suggested } : {}), ...edits }), [base, fromDancer, suggested, edits]);

  const toDancer = useMemo(() => (person ? dancerPatch(edits, base, person, role) : {}), [edits, base, person, role]);
  const toRole = useMemo(() => (held ? rolePatch(role, held, draft, pending) : {}), [role, held, draft, pending]);
  // Ticks nobody touched are not the person's own typing: leaving then gives no warning.
  const ownRole = useMemo(() => (held ? rolePatch(role, held, { ...base, ...edits }, pending) : {}), [role, held, base, edits, pending]);
  const own = Object.keys(toDancer).length + Object.keys(ownRole).length > 0;
  const dirty = Object.keys(toDancer).length + Object.keys(toRole).length > 0;
  useLeaveGuard(own || uploading);
  // Chosen (at sign-up) and not saved: the person is told to save, so Save works with nothing changed.
  const unsavedRole = !!roles.data && roleRow?.active !== true && isAreaShown(role, roleRow, progress.data);
  // Can this Save switch a hidden page on? A teacher page needs the photo and the city first; a DJ page one DJ detail.
  const turnsOn = unsavedRole && row !== null && (role === 'dj' ? isDjDetail(row) && dirty : isFilled(draft.photo) && isFilled(draft.city));
  const ready = !!held && !!person;

  // Everything put back as it was: there is nothing left to try again.
  const wasDirty = useRef(false);
  useEffect(() => {
    if (wasDirty.current && !dirty) setFault((f) => (f?.keys === 'any' ? f : null));
    wasDirty.current = dirty;
  }, [dirty]);

  // Gone while still on the same address = the sign-in ended, not a choice to leave: keep what was typed.
  const latest = useRef<Edits | null>(null);
  useEffect(() => {
    latest.current = own ? { ...edits, ...onlyPending(role, draft, pending) } : null;
    // Before the answers are read nothing counts as typed: what a reload kept must not be thrown away yet.
    if (ready) writeRowDraft(uid, slot, latest.current);
  });
  useEffect(() => {
    // The signed-out screen in between must not throw them away: only the person's own form takes them back.
    if (uid) kept.delete(qc);
    const at = window.location.pathname;
    return () => {
      if (uid && latest.current && window.location.pathname === at) kept.set(qc, { uid, role, row, edits: latest.current });
      // Left by choice (saved or Discard): forgotten.
      else if (window.location.pathname !== at) writeRowDraft(uid, slot, null);
    };
  }, [qc, uid, role, row, slot]);

  useEffect(() => {
    if (!shake) return undefined;
    const t = setTimeout(() => setShake(false), 350);
    return () => clearTimeout(t);
  }, [shake]);
  useEffect(() => {
    if (!saved) return undefined;
    const t = setTimeout(() => setSaved(false), 2500);
    return () => clearTimeout(t);
  }, [saved]);

  const refuse = (bad: Record<string, string>) => {
    setErrors(bad);
    setShake(true);
    const key = firstBad(sections, bad);
    // After the message is drawn: bring it into view and put the cursor in its box.
    setTimeout(() => {
      const el = key ? document.getElementById(`err-${key}`) : null;
      el?.scrollIntoView?.({ block: 'center' });
      el?.closest('.th-field')?.querySelector<HTMLElement>('input, textarea, button')?.focus({ preventScroll: true });
    }, 0);
  };

  /** Reads the roles again now: is this one on? */
  const readRole = async (): Promise<'on' | 'off' | 'signedOut' | 'failed'> => {
    const queryKey = myRolesQueryKey(uid);
    try {
      await qc.cancelQueries({ queryKey });
      const rows = await fetchMyRoles();
      qc.setQueryData(queryKey, rows);
      return rows.some((r) => r.role === role && r.active) ? 'on' : 'off';
    } catch (e) {
      void qc.invalidateQueries({ queryKey });
      return roleErrorCode(e) === 'not_signed_in' ? 'signedOut' : 'failed';
    }
  };
  /** Switches a chosen teacher page on. An empty save_my_role_v1 writes nothing, so it cannot. null = it is on. */
  const turnTeacherOn = async (justSaved: boolean): Promise<NotOn | null> => {
    // Saving the dancer profile can switch it on by itself.
    if (justSaved && (await readRole()) === 'on') return null;
    const status = await ensureMyTeachingRole();
    if (status === 'possible_duplicate') return DUPLICATE;
    if (status === 'not_teacher') return NOT_TEACHER;
    if (status === 'incomplete') return FINISH_DANCER;
    // After an error too: the answer may be the only thing that was lost.
    const now = await readRole();
    if (now === 'on') {
      void qc.invalidateQueries({ queryKey: ['teachers-directory-list'] });
      return null;
    }
    if (now === 'signedOut') return { text: SIGNED_OUT_WORDS, help: 'signIn' };
    return status === 'exists' && now === 'off' ? switchedOff(role) : NOT_ON_YET;
  };
  /** A role detail was saved: that gives the role, unless an admin switched it off. Waits for the answer, so Save shuts with it. */
  const afterRoleSaved = async (): Promise<NotOn | null> => {
    const now = await readRole();
    if (now === 'on') return null;
    if (now === 'off') return switchedOff(role);
    // The read failed, the save did not: on, until the next read says otherwise.
    const queryKey = myRolesQueryKey(uid);
    qc.setQueryData<RoleRow[]>(queryKey, (rows) => rows?.map((r) => (r.role === role ? { ...r, active: true } : r)));
    void qc.invalidateQueries({ queryKey });
    return null;
  };

  const save = async () => {
    if (inFlight.current || uploading || !(dirty || turnsOn) || !uid || !held || !person) return;
    const bad: Record<string, string> = { ...clearMistakes(toDancer), ...emptied(toRole) };
    for (const [k, code] of Object.entries(validatePatch(role, toRole))) bad[k] = ROLE_ERROR_COPY[code];
    const bio = bioError(toDancer, person);
    if (bio) bad.bio = bio;
    setFault(null);
    if (Object.keys(bad).length > 0) {
      refuse(bad);
      return;
    }
    setErrors({});
    inFlight.current = true;
    setSaving(true);
    const sentEdits = edits;
    const sentPending = pending;
    const took: string[] = [];
    const left: string[] = [];
    const reasons: string[] = [];
    let marked: { field: string; text: string } | null = null;
    let signedOut = false;
    let roleSaved = false;
    // A read that left before the save must not put the old answers back.
    await Promise.all([qc.cancelQueries({ queryKey: roleDetailsQueryKey(role, uid) }), qc.cancelQueries({ queryKey: wizardDancerQueryKey(uid) })]);

    if (Object.keys(toDancer).length > 0) {
      const keys = dancerFormKeys(toDancer);
      try {
        const next = await saveWizardDancer(toDancer);
        afterDancerSave(qc, uid, next);
        setEdits((e) => dropSaved(e, sentEdits, keys));
        took.push(...keys);
      } catch (e) {
        const raw = e as Partial<RawSaveError>;
        const no = refusalFor(raw.rawMessage ?? '', raw.rawDetails);
        if (no.field) marked = { field: no.field, text: no.text };
        signedOut = no.text === SIGNED_OUT_WORDS;
        reasons.push(no.field ? FIX_MARKED : no.text);
        left.push(...keys);
      }
    }
    if (Object.keys(toRole).length > 0) {
      const keys = Object.keys(toRole);
      try {
        const res = await saveMyRole(role, toRole);
        roleSaved = true;
        qc.setQueryData<RoleDetails>(roleDetailsQueryKey(role, uid), { role: res.role, personId: res.personId, details: res.details });
        // The public Teachers list shows the styles and keeps its answer for the visit.
        if (role === 'teacher') void qc.invalidateQueries({ queryKey: ['teachers-directory-list'] });
        setEdits((e) => dropSaved(e, sentEdits, keys));
        setPending((p) => dropSaved(p, sentPending, keys));
        took.push(...keys);
      } catch (e) {
        // Both failed for the same reason (no signal, signed out, too many saves): said once.
        const code = roleErrorCode(e);
        const said = reasons.length > 0 && (!code || code === 'not_signed_in' || code === 'rate_limited');
        const out = code === 'not_signed_in';
        if (!said || marked) reasons.push(out ? SIGNED_OUT_WORDS : roleErrorMessage(e));
        signedOut = signedOut || out;
        left.push(...keys);
      }
    }
    // The page was not on: it is switched on here, or the person is told why not.
    const turnOn = turnsOn && (roleSaved || (left.length === 0 && Object.keys(toRole).length === 0));
    let notOn: NotOn | null = null;
    if (turnOn && roleSaved) notOn = await afterRoleSaved();
    else if (turnOn) notOn = await turnTeacherOn(took.length > 0);
    // Either part can switch the page on, so this page's own Live / hidden line is read again after every save.
    if (took.length > 0 && !turnOn) void qc.invalidateQueries({ queryKey: myRolesQueryKey(uid), refetchType: 'active' });
    // Home and Your areas read this again when they open.
    if (took.length > 0 || turnOn) void qc.invalidateQueries({ queryKey: ['my-profile-progress'], refetchType: 'none' });
    inFlight.current = false;
    setSaving(false);
    const savedWords = took.length > 0 ? `Saved: ${labelsOf(sections, took)}.` : '';
    // A part that did not save is said first; the page is asked about again with the next save.
    if (notOn && left.length === 0) {
      setFault({ text: words([savedWords, notOn.text]), keys: 'any', help: notOn.help });
      setShake(true);
      return;
    }
    if (left.length === 0) {
      setSaved(true);
      return;
    }
    setFault({
      text: words([savedWords, took.length > 0 ? `Not saved: ${labelsOf(sections, left)}.` : '', ...reasons, signedOut ? USE_CODE : '']),
      // Still signed out whatever is typed next: the way back in stays.
      keys: signedOut ? [] : left,
      help: signedOut ? 'signIn' : undefined,
    });
    if (marked) refuse({ [marked.field]: marked.text });
    else setShake(true);
  };

  /**
   * The app still holds a sign-in the server refuses, and /auth sends a signed-in person straight back. So: keep the
   * typed answers, then sign out here. The form closes at this same address and the page's own guard opens /auth.
   */
  const signIn = async () => {
    if (signingOut.current || !uid) return;
    signingOut.current = true;
    if (latest.current) kept.set(qc, { uid, role, row, edits: latest.current });
    const outcome = await signOut();
    signingOut.current = false;
    if (outcome !== 'failed') return;
    kept.delete(qc);
    setFault({ text: SIGN_OUT_FAILED, keys: [], help: 'signIn' });
  };

  /** This detail was changed: what was said about it is old news. */
  const clearError = (key: string, errorKey = key) => {
    setErrors((e) => {
      const rest = Object.entries(e).filter(([k]) => k !== errorKey);
      return rest.length === Object.keys(e).length ? e : Object.fromEntries(rest);
    });
    setFault((f) => (f && (f.keys === 'any' || f.keys.includes(key)) ? null : f));
  };
  const change = (key: string, value: DraftValue) => {
    // The surname choice is always yes or no: a second tap on the same answer keeps it.
    if (key === 'hide_surname' && value === null) return;
    // An older spelling of a listed style ticks that style, never a second one beside it.
    const now = key === 'teaching_styles' && Array.isArray(value) ? tidyStyles(value) : value;
    setEdits((e) => ({ ...e, [key]: now }));
    clearError(key, key.startsWith('whatsapp') ? 'whatsapp' : key);
  };
  /** A photo came back from the uploader. '' = Remove: the stored one stays. */
  const setPhoto = (url: string) => {
    if (url) {
      change('photo', url);
      return;
    }
    setEdits((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'photo')));
    clearError('photo');
    setErrors((e) => ({ ...e, photo: PHOTO_STAYS[role] }));
  };

  const blocked = blockedCode(details.data ? null : details.error, dancer.data ? null : dancer.error);
  const reads = [readState(details), readState(dancer)];
  const checking = [readState(roles), readState(progress)].includes('loading');
  const state = !uid ? (isLoading ? 'loading' : 'signedOut') as 'loading' | 'signedOut'
    : blocked ? (blocked === 'no_profile' ? 'noProfile' as const : 'signedOut' as const)
      : reads.includes('error') ? 'error' as const
        : checking || reads.includes('loading') ? 'loading' as const : 'ready' as const;

  // Asked the way home asks it, so both screens say the same number.
  const measured = homeMeasure(role, flags.teacherDancer, held, dancer.data, roleRow?.complete === true);
  const dancerId = dancer.data?.profile_id;
  const personId = details.data?.personId ?? (typeof dancerId === 'string' ? dancerId : null);
  return {
    state,
    notAdded: roles.status === 'success' && progress.status !== 'pending' && !isAreaShown(role, roleRow, progress.data),
    uid,
    email,
    readRole,
    firstName: typeof dancer.data?.first_name === 'string' ? dancer.data.first_name : null,
    // The person's own name: the DJ name is what the box above the line holds.
    name: homeName('teacher', undefined, dancer.data) ?? '',
    sections,
    draft,
    pending,
    errors,
    saveError: fault?.text ?? null,
    saveHelp: fault?.help,
    dirty,
    turnsOn,
    unsavedRole,
    details: held ?? null,
    picker,
    contacts: { whatsapp: person?.whatsapp ?? null, instagram: person?.instagram ?? null },
    cityName: typeof dancer.data?.city_name === 'string' ? dancer.data.city_name : null,
    saving,
    shake,
    saved,
    uploading,
    fromDancer,
    measure: { ...measured, pageLive: pageLiveOf(role, roleRow?.active === true, roles.data ? personId : null, roles.data ? dancer.data : undefined) },
    change,
    typing: (key: string, text: string) => {
      setPending((p) => ({ ...p, [key]: text }));
      clearError(key);
    },
    setPhoto,
    setUploading,
    save: () => void save(),
    signIn: () => void signIn(),
    retry: () => {
      for (const q of [details, dancer, roles, progress]) if (readState(q) === 'error') void q.refetch();
    },
  };
}

/** Only the lists that have text typed in their box, with that text added. */
function onlyPending(role: Role, draft: Draft, pending: Pending): Edits {
  const full = withPendingDraft(role, draft, pending);
  return Object.fromEntries(Object.keys(pending).filter((k) => pending[k].trim() !== '').map((k) => [k, full[k]]));
}

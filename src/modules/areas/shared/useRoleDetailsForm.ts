// The data of the teacher and DJ details form: two reads, one draft, one Save that sends each store only its changes.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { useProfileProgress } from '@/modules/organiser/shared/profileProgress';
import { afterDancerSave, fetchWizardDancer, saveWizardDancer, wizardDancerQueryKey, type RawSaveError } from '@/modules/organiser/wizard/dancerApi';
import { hasLessonPicker } from '@/modules/teacher-way-in/lessonsDraft';
import { isAreaShown } from '../home/areaStatus';
import { fetchMyRoles, myRolesQueryKey } from '../home/rolesApi';
import { refusalFor, suggestedWhatsapp, toFinishPerson } from '../teacher/finish/finishModel';
import { fetchMyRoleDetails, roleDetailsQueryKey, saveMyRole, type RoleDetails } from './areaApi';
import { blockedCode } from './BlockedState';
import {
  bioError, dancerFormKeys, dancerPatch, detailsSections, dropSaved, firstBad, heldDraft, labelsOf, lessonsLines, numberIsPublic, rolePatch,
  type Edits, type Pending,
} from './detailsModel';
import { ROLE_ERROR_COPY, roleErrorCode, roleErrorMessage } from './errorCopy';
import { homeMeasure, homeName, pageLiveOf, readState } from './homeModel';
import { useLeaveGuard } from './leaveGuard';
import type { Draft, Role } from './look/words';
import { validatePatch, withPendingDraft, type DraftValue } from './roleModel';
import { stylesFromDancer, tidyStyles } from './teachingStyles';

/**
 * Typed answers of a form that went away although nobody left the page: the sign-in ended, so the page was closed for
 * them. Kept in memory only, and given back only to the same person.
 */
interface Kept { uid: string; role: Role; edits: Edits }
const kept = new WeakMap<QueryClient, Kept>();
const KEPT_WORDS = 'You were signed out before this was saved. What you typed is still here: tap Save.';
const FIX_MARKED = 'Check the answer marked above, then save again. Everything you typed is kept.';
const PHOTO_STAYS = 'Your page needs a photo, so this one stays until you pick another.';

const words = (list: readonly string[]) => list.filter(Boolean).join(' ');

export function useRoleDetailsForm(role: Role) {
  const { user, isLoading } = useAuth();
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
    return k && k.uid === uid && k.role === role ? k : null;
  });
  const [edits, setEdits] = useState<Edits>(back?.edits ?? {});
  const [pending, setPending] = useState<Pending>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<string | null>(back ? KEPT_WORDS : null);
  const [saving, setSaving] = useState(false);
  const [shake, setShake] = useState(false);
  const [saved, setSaved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const inFlight = useRef(false);

  const row = roles.data?.find((r) => r.role === role);
  const held = details.data?.details;
  const person = useMemo(() => (dancer.data ? toFinishPerson(dancer.data) : null), [dancer.data]);
  const picker = !!held && role === 'teacher' && hasLessonPicker(held);
  const sections = useMemo(() => detailsSections(role, picker, email), [role, picker, email]);
  const base = useMemo<Draft>(() => (held && person ? heldDraft(role, held, person) : {}), [role, held, person]);

  // A teacher with no saved styles starts ticked from the dancer profile. Stored only on Save.
  const favourites = dancer.data?.favorite_styles;
  const suggested = useMemo(() => (role === 'teacher' && favourites ? stylesFromDancer(favourites as string[]) : []), [role, favourites]);
  const fromDancer = suggested.length > 0 && Array.isArray(base.teaching_styles) && base.teaching_styles.length === 0;
  const draft = useMemo<Draft>(() => ({ ...base, ...(fromDancer ? { teaching_styles: suggested } : {}), ...edits }), [base, fromDancer, suggested, edits]);

  const toDancer = useMemo(() => (person ? dancerPatch(edits, base, person) : {}), [edits, base, person]);
  const toRole = useMemo(() => (held ? rolePatch(role, held, draft, pending) : {}), [role, held, draft, pending]);
  // Ticks nobody touched are not the person's own typing: leaving then gives no warning.
  const ownRole = useMemo(() => (held ? rolePatch(role, held, { ...base, ...edits }, pending) : {}), [role, held, base, edits, pending]);
  const own = Object.keys(toDancer).length + Object.keys(ownRole).length > 0;
  const dirty = Object.keys(toDancer).length + Object.keys(toRole).length > 0;
  useLeaveGuard(own || uploading);

  // Gone while still on the same address = the sign-in ended, not a choice to leave: keep what was typed.
  const latest = useRef<Edits | null>(null);
  useEffect(() => { latest.current = own ? { ...edits, ...onlyPending(role, draft, pending) } : null; });
  useEffect(() => {
    // The signed-out screen in between must not throw them away: only the person's own form takes them back.
    if (uid) kept.delete(qc);
    const at = window.location.pathname;
    return () => {
      if (uid && latest.current && window.location.pathname === at) kept.set(qc, { uid, role, edits: latest.current });
    };
  }, [qc, uid, role]);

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

  const save = async () => {
    if (inFlight.current || uploading || !dirty || !uid || !held || !person) return;
    const bad: Record<string, string> = {};
    for (const [k, code] of Object.entries(validatePatch(role, toRole))) bad[k] = ROLE_ERROR_COPY[code];
    const bio = bioError(toDancer, person);
    if (bio) bad.bio = bio;
    setSaveError(null);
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
        reasons.push(no.field ? FIX_MARKED : no.text);
        left.push(...keys);
      }
    }
    if (Object.keys(toRole).length > 0) {
      const keys = Object.keys(toRole);
      try {
        const res = await saveMyRole(role, toRole);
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
        if (!said || marked) reasons.push(roleErrorMessage(e));
        left.push(...keys);
      }
    }
    if (took.length > 0) {
      // Home and Your areas read these again when they open. A saved role also changes this page's own Live / hidden line,
      // so that one is read again now.
      const roleSaved = Object.keys(toRole).some((k) => took.includes(k));
      void qc.invalidateQueries({ queryKey: myRolesQueryKey(uid), refetchType: roleSaved ? 'active' : 'none' });
      void qc.invalidateQueries({ queryKey: ['my-profile-progress'], refetchType: 'none' });
    }
    inFlight.current = false;
    setSaving(false);
    if (left.length === 0) {
      setSaved(true);
      return;
    }
    setSaveError(words([
      took.length > 0 ? `Saved: ${labelsOf(sections, took)}.` : '',
      took.length > 0 ? `Not saved: ${labelsOf(sections, left)}.` : '',
      ...reasons,
    ]));
    if (marked) refuse({ [marked.field]: marked.text });
    else setShake(true);
  };

  const clearError = (key: string) => setErrors((e) => (key in e ? Object.fromEntries(Object.entries(e).filter(([k]) => k !== key)) : e));
  const change = (key: string, value: DraftValue) => {
    // The surname choice is always yes or no: a second tap on the same answer keeps it.
    if (key === 'hide_surname' && value === null) return;
    // An older spelling of a listed style ticks that style, never a second one beside it.
    const now = key === 'teaching_styles' && Array.isArray(value) ? tidyStyles(value) : value;
    setEdits((e) => ({ ...e, [key]: now }));
    clearError(key.startsWith('whatsapp') ? 'whatsapp' : key);
  };
  /** A photo came back from the uploader. '' = Remove: the page needs a photo, so the stored one stays. */
  const setPhoto = (url: string) => {
    if (url) {
      change('photo', url);
      return;
    }
    setEdits((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'photo')));
    setErrors((e) => ({ ...e, photo: PHOTO_STAYS }));
  };

  const blocked = blockedCode(details.data ? null : details.error, dancer.data ? null : dancer.error);
  const reads = [readState(details), readState(dancer)];
  const checking = [readState(roles), readState(progress)].includes('loading');
  const state = !uid ? (isLoading ? 'loading' : 'signedOut') as 'loading' | 'signedOut'
    : blocked ? (blocked === 'no_profile' ? 'noProfile' as const : 'signedOut' as const)
      : reads.includes('error') ? 'error' as const
        : checking || reads.includes('loading') ? 'loading' as const : 'ready' as const;

  // Asked the way home asks it, so both screens say the same number.
  const measured = homeMeasure(role, flags.teacherDancer, held, dancer.data, row?.complete === true);
  return {
    state,
    notAdded: roles.status === 'success' && progress.status !== 'pending' && !isAreaShown(role, row, progress.data),
    uid,
    email,
    firstName: typeof dancer.data?.first_name === 'string' ? dancer.data.first_name : null,
    // The person's own name: the DJ name is what the box above the line holds.
    name: homeName('teacher', undefined, dancer.data) ?? '',
    sections,
    draft,
    pending,
    errors,
    saveError,
    dirty,
    saving,
    shake,
    saved,
    uploading,
    fromDancer,
    measure: { ...measured, pageLive: pageLiveOf(role, row?.active === true, roles.data ? details.data?.personId ?? null : null, roles.data ? dancer.data : undefined) },
    foundNumber: suggestedWhatsapp(person?.whatsapp),
    foundPublic: person ? numberIsPublic(person) : false,
    lessons: held ? lessonsLines(held) : [],
    change,
    typing: (key: string, text: string) => {
      setPending((p) => ({ ...p, [key]: text }));
      clearError(key);
    },
    setPhoto,
    setUploading,
    save: () => void save(),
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

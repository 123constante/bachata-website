// The data of the private lessons screens of Edit details. The answers are the sign-up picker's own draft
// (teacher-way-in/lessonsDraft), so a reload, or Yes picked before the three screens are filled, loses nothing.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { afterDancerSave, saveWizardDancer, type RawSaveError } from '@/modules/organiser/wizard/dancerApi';
import type { JourneyAnswers } from '@/modules/teacher-way-in/draft';
import { afterSave } from '@/modules/teacher-way-in/lessonSave';
import { readLessonsDraft, writeLessonsDraft } from '@/modules/teacher-way-in/lessonsDraft';
import { saveTeacherLessons } from '@/modules/teacher-way-in/teacherDancerApi';
import { SIGNED_OUT_WORDS, refusalFor } from '../teacher/finish/finishModel';
import { roleDetailsQueryKey, type RoleDetails } from './areaApi';
import type { LessonRow } from './detailsRows';
import { roleErrorCode, roleErrorMessage } from './errorCopy';
import { useLeaveGuard } from './leaveGuard';
import { OWN, contactPatch, lessonsDirty, lessonsPatch, lessonsProblem, without, type Contacts } from './lessonsRows';
import type { Details } from './roleModel';

const ROLE_OFF = /no_teacher_role|whatsapp_not_allowed/;
const SWITCHED_OFF = 'Your teacher page is switched off. Message us and we will sort it.';
const NOT_ON = 'Your teacher page is not on yet. Open City in Edit details and save it, then come back here.';
type Fault = { text: string; help?: 'signIn' | 'messageUs' };

/** Signing out clears this tab's storage: the same person still gets the answers back on the same screen. Memory only. */
let kept: { uid: string; j: JourneyAnswers } | null = null;
const startWith = (uid: string): JourneyAnswers => {
  const stored = readLessonsDraft(uid);
  return Object.keys(stored).length === 0 && kept?.uid === uid ? kept.j : stored;
};

interface Input { uid: string; row: LessonRow; details: Details | null; contacts: Contacts; unsavedRole: boolean; onSaved: () => void }

export function useLessonsRow({ uid, row, details, contacts, unsavedRole, onSaved }: Input) {
  const qc = useQueryClient();
  const [j, setJ] = useState<JourneyAnswers>(() => startWith(uid));
  const live = useRef(j);
  const [fault, setFault] = useState<Fault | null>(null);
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const inFlight = useRef(false);
  const here = useRef(true);
  const d = details ?? {};
  const dirty = details !== null && lessonsDirty(row, j, d, contacts);
  useLeaveGuard(dirty && !leaving);
  // After the guard above is off: Yes is only picked when its three screens are opened, and that is not leaving.
  useEffect(() => { leaving?.(); }, [leaving]);

  const put = (next: JourneyAnswers) => {
    live.current = next;
    writeLessonsDraft(uid, Object.keys(next).length > 0 ? next : null);
    setJ(next);
  };
  const keep = useRef(false);
  useLayoutEffect(() => {
    here.current = true;
    kept = null;
    const at = window.location.pathname;
    return () => {
      here.current = false;
      if (window.location.pathname === at) kept = { uid, j: live.current };
      else if (!keep.current) {
        // Left by choice: this screen's own answers are dropped, the other screens' stay.
        const rest = without(live.current, OWN[row]);
        writeLessonsDraft(uid, Object.keys(rest).length > 0 ? rest : null);
      }
    };
  }, [uid, row]);

  const save = async () => {
    if (inFlight.current || details === null) return;
    const wrong = lessonsProblem(row, j, details, contacts);
    setFault(wrong ? { text: wrong } : null);
    if (wrong || !dirty) return;
    inFlight.current = true;
    setSaving(true);
    const sent = live.current;
    let savedFirst = '';
    try {
      let now = contacts;
      const contact = row === 'ask' ? contactPatch(sent, details, contacts) : {};
      if (Object.keys(contact).length > 0) {
        const next = await saveWizardDancer(contact);
        afterDancerSave(qc, uid, next);
        savedFirst = 'whatsapp' in contact ? 'Saved: WhatsApp. Not saved: How do students ask. ' : 'Saved: Instagram. Not saved: How do students ask. ';
        now = { ...contacts, ...contact };
      }
      const patch = lessonsPatch(row, sent, details, now);
      if (Object.keys(patch).length > 0) {
        const queryKey = roleDetailsQueryKey('teacher', uid);
        // A read that left before the save must not put the old answers back.
        await qc.cancelQueries({ queryKey });
        await saveTeacherLessons(patch);
        qc.setQueryData<RoleDetails>(queryKey, (r) => (r ? { ...r, details: afterSave(r.details, patch) } : r));
        void qc.invalidateQueries({ queryKey: ['my-profile-progress'], refetchType: 'none' });
      }
      void qc.invalidateQueries({ queryKey: ['teacher-profile'] });
      if (!here.current) return;
      // Typed again while it was saving: that stays, and still counts as not saved.
      const same = OWN[row].every((k) => live.current[k] === sent[k]);
      const done = 'offers_private' in patch ? [...OWN[row], 'priv' as const] : OWN[row];
      if (!same) return;
      put(without(live.current, done));
      onSaved();
    } catch (e) {
      const raw = (e as Partial<RawSaveError>).rawMessage ?? (e instanceof Error ? e.message : '');
      const refused = (e as Partial<RawSaveError>).rawMessage !== undefined ? refusalFor(raw) : null;
      if (ROLE_OFF.test(raw)) setFault({ text: savedFirst + (unsavedRole ? NOT_ON : SWITCHED_OFF), help: 'messageUs' });
      else if (roleErrorCode(raw) === 'not_signed_in') setFault({ text: `${savedFirst}${SIGNED_OUT_WORDS} Use the code we email you, not the link.`, help: 'signIn' });
      else setFault({ text: savedFirst + (refused?.text ?? roleErrorMessage(raw)), help: refused?.field ? undefined : 'messageUs' });
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  return {
    j,
    d,
    dirty,
    saving,
    fault,
    change: (p: Partial<JourneyAnswers>) => { put({ ...live.current, ...p }); setFault(null); },
    save: () => void save(),
    /** To one of the three screens: Yes stays picked and nothing is asked. */
    open: (go: () => void) => { keep.current = true; setLeaving(() => go); },
  };
}
export type LessonsRowState = ReturnType<typeof useLessonsRow>;

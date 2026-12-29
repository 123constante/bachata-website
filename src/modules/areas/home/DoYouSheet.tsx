import { useEffect, useRef, useState } from 'react';
import { loadEmberFont } from '@/modules/organiser/ui';
import { roleErrorMessage } from '../shared/errorCopy';
import { Go, Quiet, Sheet } from '../shared/look/parts';
import { AREAS } from '../shared/look/areas';
import '../shared/look/teacherArea.css';
import { doYouDjStep } from '../dj/wizardSteps';
import { doYouTeachStep } from '../teacher/wizardSteps';
import { answerDoYou, type RoleWriters } from './rolesApi';

const DO_YOU = { teacher: doYouTeachStep, dj: doYouDjStep } as const;

/**
 * The ask sheet (D119 #3): the wizard step's own title and line, with Yes / Skip for now. Skip stores the same No.
 * ONE sheet for Your areas, the Switch sheet and a teacher / DJ area page opened while the role is not added (F1).
 */
export function DoYouSheet({ role, writers, onDone, onClose }: { role: 'teacher' | 'dj'; writers: RoleWriters; onDone: (yes: boolean) => void; onClose: () => void }) {
  const step = DO_YOU[role];
  const [saving, setSaving] = useState<'yes' | 'skip' | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A second tap before the buttons grey out must not save twice.
  const busy = useRef(false);
  useEffect(() => { loadEmberFont(); }, []);
  const answer = async (yes: boolean) => {
    if (busy.current) return;
    busy.current = true;
    setSaving(yes ? 'yes' : 'skip');
    setError(null);
    try {
      await answerDoYou(role, yes, writers);
      onDone(yes);
    } catch (e) {
      setError(roleErrorMessage(e));
    } finally {
      busy.current = false;
      setSaving(null);
    }
  };
  return (
    <Sheet title={step.title} sub={step.unlockLine} role={role} testid={`do-you-${role}`} onClose={() => { if (!busy.current) onClose(); }}>
      <p className="th-note" style={{ margin: '0 0 14px' }}>This adds a {AREAS[role].word === 'DJ' ? 'DJ area' : AREAS[role].area.toLowerCase()} next to your dancer area. Your dancer area stays as it is.</p>
      {error && <p role="alert" className="th-alert" style={{ margin: '0 0 12px' }}>{error}</p>}
      <Go testid={`do-you-${role}-yes`} disabled={saving !== null} onClick={() => void answer(true)}>{saving === 'yes' ? <>Saving&hellip;</> : 'Yes'}</Go>
      <Quiet center testid={`do-you-${role}-skip`} disabled={saving !== null} onClick={() => void answer(false)}>{saving === 'skip' ? <>Saving&hellip;</> : 'Skip for now'}</Quiet>
    </Sheet>
  );
}

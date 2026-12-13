import { useRef, useState } from 'react';
import { V2Sheet } from './V2Sheet';
import { V2 } from './copy';

const E = V2.every;
/** The server limit (`name_too_long`). */
const NAME_MAX = 120;

/** SH-NAME: the event name. Empty = error and stays open; unchanged = closes with no save; else `onSave(name)`. A refused save shows its words here and keeps the typed text. */
export function NameSheet({ current, day, onSave, onClose }: {
  current: string; day: string; onSave: (name: string) => unknown; onClose: () => void;
}) {
  const [text, setText] = useState(current);
  const [problem, setProblem] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const sending = useRef(false);
  const done = async () => {
    if (sending.current) return; // a second tap while the save runs sends nothing
    const v = text.trim();
    if (!v) { setProblem(true); return; }
    if (v === current.trim()) { onClose(); return; }
    sending.current = true;
    setRefused(null);
    try {
      const r = await onSave(v);
      if (r && typeof r === 'object' && 'ok' in r && (r as { ok: boolean }).ok === false) setRefused((r as { error?: string | null }).error || 'Not saved. Try again.');
    } finally { sending.current = false; }
  };
  return (
    <V2Sheet open title={E.name} onClose={onClose}>
      <div className="grp">
        <label className="flab" htmlFor="nm-t">{E.nameField}</label>
        <input id="nm-t" type="text" className="fld" autoComplete="off" maxLength={NAME_MAX} value={text} onChange={(e) => { setText(e.target.value); setProblem(false); setRefused(null); }} />
        {day && <p className="hint">{E.nameHint(day)}</p>}
        {problem && <p className="err" role="alert" data-testid="name-error">{E.nameError}</p>}
        {refused && <p className="err" role="alert" data-testid="name-refused">{refused}</p>}
        <button type="button" className="btn pri" data-testid="name-done" onClick={() => void done()}>{E.nameDone}</button>
      </div>
    </V2Sheet>
  );
}

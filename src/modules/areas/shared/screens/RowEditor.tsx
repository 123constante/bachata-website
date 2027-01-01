// One detail, one screen (/account/t/details/<row>): the title, its control, then the one orange Save. Shows only what it is given.
import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Go } from '../look/parts';

export const Bar = ({ title, onBack, backDisabled, right, backTestid = 'back' }: { title: string; onBack?: () => void; backDisabled?: boolean; right?: ReactNode; backTestid?: string }) => (
  <div className="te-bar">
    {onBack ? <button type="button" className="th-top-back" onClick={onBack} disabled={backDisabled} data-testid={backTestid} aria-label="Back"><ChevronLeft size={24} aria-hidden="true" /></button> : null}
    <h1>{title}</h1>
    {right}
  </div>
);

export interface MenuRow { key: string; label: string; value?: string; need?: boolean; onClick: () => void }
export const Menu = ({ rows }: { rows: readonly MenuRow[] }) => (
  <ul className="te-rows">
    {rows.map((r) => (
      <li key={r.key}>
        <button type="button" onClick={r.onClick} data-testid={`row-${r.key}`}>
          <span>{r.label}</span>
          {r.value !== undefined ? <em data-need={r.need ? 'true' : undefined}>{r.value}</em> : null}
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </li>
    ))}
  </ul>
);

export const Chips = ({ label, options, picked, onPick }: { label: string; options: readonly (string | { value: string; label: string })[]; picked: readonly string[]; onPick: (v: string) => void }) => (
  <div className="th-chips" role="group" aria-label={label}>
    {options.map((o) => {
      const { value, label: words } = typeof o === 'string' ? { value: o, label: o } : o;
      return <button key={value} type="button" className="th-chip" aria-pressed={picked.includes(value)} onClick={() => onPick(value)}>{words}</button>;
    })}
  </div>
);

/** The button's words say what it does, or why it cannot be pressed. */
export function saveWords(s: { saving: boolean; uploading?: boolean; choosing?: boolean; turnsOn?: boolean; dirty: boolean }): { label: string; off: boolean } {
  if (s.saving) return { label: 'Saving\u2026', off: true };
  if (s.uploading) return { label: s.choosing ? 'Finish choosing your photo first.' : 'Wait for your photo to finish uploading.', off: true };
  if (s.turnsOn) return { label: 'Save and show my page', off: false };
  return s.dirty ? { label: 'Save', off: false } : { label: 'Nothing changed yet', off: true };
}

export interface RowEditorProps {
  title: string;
  onBack: () => void;
  backDisabled?: boolean;
  children: ReactNode;
  save?: { label: string; off: boolean; onSave: () => void; shake?: boolean };
  /** Set when the last save failed: what was typed stays. */
  error?: string | null;
  /** The way on from a failed save (Sign in, Message us). */
  errorHelp?: ReactNode;
}

export function RowEditor(p: RowEditorProps) {
  return (
    <div className="te-page" data-testid="row-editor">
      <Bar title={p.title} onBack={p.onBack} backDisabled={p.backDisabled} />
      {p.children}
      {p.error ? <div data-testid="save-error"><p className="te-err" role="alert">{p.error}</p>{p.errorHelp}</div> : null}
      {p.save ? <div className="te-foot"><Go onClick={p.save.onSave} disabled={p.save.off} shake={p.save.shake} testid="save">{p.save.label}</Go></div> : null}
    </div>
  );
}

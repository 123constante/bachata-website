// One detail, one screen: the control, then one Save. Shows only what it is given.
import type { ReactNode } from 'react';
import { Go, Quiet } from '@/modules/areas/shared/look/parts';
import { Top } from './EditDetails';

export interface RowEditorProps {
  title: string;
  help?: string;
  children: ReactNode;
  /** The button's words say why it cannot be pressed. */
  saveLabel: string;
  saveDisabled: boolean;
  /** Set when the last save failed: what was typed stays. */
  saveError: string | null;
  onSave: () => void;
  onBack: () => void;
  /** "Message us" under a failure, or "Sign in". */
  help2?: { label: string; onClick: () => void } | null;
}

export function RowEditor(p: RowEditorProps) {
  return (
    <div data-testid="row-editor">
      <Top title={p.title} onBack={p.onBack} />
      <div className="th-col th-body" style={{ paddingTop: 8, gap: 16 }}>
        {p.children}
        {p.help ? <p className="th-sub">{p.help}</p> : null}
        {p.saveError ? <p role="alert" style={{ color: 'var(--bad)', fontWeight: 700 }}>{p.saveError}</p> : null}
        <Go onClick={p.onSave} disabled={p.saveDisabled} testid="save">{p.saveLabel}</Go>
        {p.help2 ? <Quiet center onClick={p.help2.onClick}>{p.help2.label}</Quiet> : null}
      </div>
    </div>
  );
}

// Show-only parts shared by the "one thing at a time" screens. Moves into the app with them.
import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import './oneThing.css';

export interface MenuRow { key: string; label: string; value?: string; need?: boolean; onClick: () => void }

export const Menu = ({ rows, testid }: { rows: MenuRow[]; testid?: string }) => (
  <ul className="th-card th-menu" data-testid={testid}>
    {rows.map((r) => (
      <li key={r.key}>
        <button type="button" onClick={r.onClick} data-testid={`row-${r.key}`}>
          <span>{r.label}</span>
          {r.value !== undefined ? <em data-need={r.need ? 'true' : undefined}>{r.value}</em> : null}
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </li>
    ))}
  </ul>
);

/** One thing to look at: a round picture or icon, one big line, one small line. */
export const One = ({ icon, big, line, full }: { icon: ReactNode; big: string; line?: string; full?: boolean }) => (
  <div className="th-one">
    <span className="th-one-ring" data-full={full ? 'true' : undefined} aria-hidden="true">{icon}</span>
    <p className="th-big">{big}</p>
    {line ? <p className="th-sub">{line}</p> : null}
  </div>
);

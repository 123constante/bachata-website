// MOCKUP ONLY. Holds one made-up draft for the When sheet, the way the create page does. Done saves into this draft
// (local state only), Close hides the sheet and leaves a made-up "When" row to open it again.
import { useState } from 'react';
import '@/modules/organiser/p3/new/newNight.css';
import '@/modules/organiser/p3/new/sheetsB.css';
import type { CreateDraft } from '@/modules/organiser/p3/new/model';
import { DateSheet } from './views/sheetsNameDate';
import { TODAY, shortLabel } from '../../shared/dates';

export function WhenHost({ start }: { start: CreateDraft }) {
  const [draft, setDraft] = useState(start);
  const [open, setOpen] = useState(true);
  const commit = (change: (d: CreateDraft) => CreateDraft) => setDraft((d) => change(d));
  return (
    <div className="p3-theme" style={{ position: 'relative', zIndex: 1001, fontFamily: 'var(--font-ui)', fontSize: 'var(--fs-body)', lineHeight: 1.4 }}>
      {!open && (
        <button type="button" className="nns-main" onClick={() => setOpen(true)} data-testid="draw-when-open">
          {draft.firstDate ? `When: ${shortLabel(draft.firstDate)}` : 'When is it?'}
        </button>
      )}
      {open && (
        <div className="nns-root" role="dialog" aria-modal="true" aria-label="When" data-testid="nns-sheet-date">
          <div className="nns-scrim" onClick={() => setOpen(false)} />
          <div className="nns-sheet">
            <DateSheet draft={draft} commit={commit} close={() => setOpen(false)} today={TODAY} />
          </div>
        </div>
      )}
    </div>
  );
}

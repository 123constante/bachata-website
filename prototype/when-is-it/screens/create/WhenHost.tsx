// MOCKUP ONLY. Holds one made-up draft for the When step, the way the create page does. The page behind the sheet is the
// real page shell (nn-root, nn-scroll, nn-nav, Draft tag, nn-head) with the date at the top, which is what the When step
// changes. Done saves into this draft (local state only); nothing is sent or saved.
import { useState } from 'react';
import '@/modules/organiser/p3/new/newNight.css';
import '@/modules/organiser/p3/new/sheetsB.css';
import type { CreateDraft } from '@/modules/organiser/p3/new/model';
import { DateSheet } from './views/sheetsNameDate';
import { TODAY, shortLabel } from '../../shared/dates';

export function WhenHost({ start, saveFailsOnce = false }: { start: CreateDraft; saveFailsOnce?: boolean }) {
  const [draft, setDraft] = useState(start);
  const [open, setOpen] = useState(true);
  const commit = (change: (d: CreateDraft) => CreateDraft) => setDraft((d) => change(d));
  const more = draft.extraDates.length;
  // NEW COPY: the page head shows the first date, and "and N more" when other dates are picked too.
  const head = draft.firstDate ? `${shortLabel(draft.firstDate)}${more ? ` and ${more} more` : ''}` : 'When is it?';
  return (
    <div className="p3-theme" style={{ position: 'relative', zIndex: 1001, fontFamily: 'var(--font-ui)', fontSize: 'var(--fs-body)', lineHeight: 1.4 }}>
      <div className="nn-root" data-testid="p3-new-night">
        <div className="nn-scroll">
          <div className="nn-nav">
            <span className="nn-link"><span aria-hidden="true">&lsaquo;</span>&nbsp;My events</span>
            <span className="nn-tag">Draft</span>
          </div>
          <div className="nn-head">
            <button type="button" className={draft.firstDate ? 'nn-dt' : 'nn-dt nn-empty'} onClick={() => setOpen(true)} data-testid="nn-date">{head}</button>
            <span className="nn-nm">{draft.name}</span>
          </div>
        </div>
      </div>
      {open && (
        <div className="nns-root" role="dialog" aria-modal="true" aria-label="When" data-testid="nns-sheet-date">
          <div className="nns-scrim" onClick={() => setOpen(false)} />
          <div className="nns-sheet">
            <DateSheet draft={draft} commit={commit} close={() => setOpen(false)} today={TODAY} saveFailsOnce={saveFailsOnce} />
          </div>
        </div>
      )}
    </div>
  );
}

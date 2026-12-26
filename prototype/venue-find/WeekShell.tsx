// Prototype only: the Weekly screen's frame (back word, centred title and small name) for the other screens.
// The real page classes (.evs-page) also hide the old tabs and top bar, as on Weekly.
import type { HTMLAttributes, MouseEvent, ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { isLeaveDirty, requestLeave } from '@/modules/areas/shared/leaveGuard';
import '@/modules/organiser/p3/v2/eventShell.css';
import '@/modules/organiser/p3/v2/nightBody.css';
import './week.css';

export function WeekShell({ back, to, onBack, backTestId = 'p3-edit-back', title, small, className = '', children, ...rest }: {
  back: string; to?: string; title: string; small?: string; children: ReactNode;
  /** Dialogs (Add date): the back word is a button, not a link. */
  onBack?: () => void; backTestId?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, 'title'>) {
  const navigate = useNavigate();
  // the same leave guard as the live back link: asks before typing is dropped
  const click = (e: MouseEvent) => {
    if (!to || !isLeaveDirty()) return;
    e.preventDefault();
    requestLeave(() => navigate(to));
  };
  return (
    <div className={`ev2 ev2-look ev2-page evs-page wk ${className}`} {...rest}>
      <div className="evs-top">
        {onBack
          ? <button type="button" className="evs-back" onClick={onBack} data-testid={backTestId}>{'\u2039'} {back}</button>
          : <Link className="evs-back" to={to ?? ''} onClick={click} data-testid={backTestId}>{'\u2039'} {back}</Link>}
        <span />
      </div>
      <div className="evs-date">
        <div className="evs-mid"><h1 className="evs-l1">{title}</h1>{small && <div className="evs-l2">{small}</div>}</div>
      </div>
      <div className="nb-root">{children}</div>
    </div>
  );
}

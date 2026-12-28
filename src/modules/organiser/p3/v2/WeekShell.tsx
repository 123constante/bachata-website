// The Weekly screen's frame (back word, centred title and small name) for the other screens.
// The real page classes (.evs-page) also hide the old tabs and top bar, as on Weekly.
import { useContext, type HTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { isLeaveDirty, requestLeave } from '@/modules/areas/shared/leaveGuard';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { ForContext } from '@/modules/organiser/p3/new/forStore';
import '@/modules/organiser/p3/theme';

export function WeekShell({ back: backWord, to: backTo, onBack, backTestId = 'p3-edit-back', title, small, className = '', children, ...rest }: {
  back: string; to?: string; title: string; small?: string; children: ReactNode;
  /** Dialogs (Add date): the back word is a button, not a link. */
  onBack?: () => void; backTestId?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, 'title'>) {
  const navigate = useNavigate();
  // An admin creating for someone: "For X" above the children, and step 1's Back goes to "Who is it for?", not out to My events.
  // Everyone else has no such value and gets the frame unchanged.
  const forPage = useContext(ForContext);
  const toWho = !!forPage && title === 'Your event' && backWord === 'Cancel';
  const back = toWho ? 'Back' : backWord;
  const to = toWho ? P3_PATHS.create : backTo;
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
          : <Link className="evs-back" to={to ?? ''} state={toWho ? { from: forPage.from } : undefined} onClick={click} data-testid={backTestId}>{'\u2039'} {back}</Link>}
        <span />
      </div>
      <div className="evs-date">
        <div className="evs-mid"><h1 className="evs-l1">{title}</h1>{small && <div className="evs-l2">{small}</div>}</div>
      </div>
      <div className="nb-root">{forPage?.line}{children}</div>
    </div>
  );
}

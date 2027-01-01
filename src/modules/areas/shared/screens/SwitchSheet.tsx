// The Switch button and its sheet, moved from the frozen drawing (prototype/teacher-home/screens/SwitchSheet.tsx):
// shows only what it is given. The button says which area you are in; the sheet says who each area is for.
import { forwardRef, type MouseEvent, type ReactNode } from 'react';
import { ArrowLeftRight, ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { Face, Quiet, Sheet, Skeleton, Tag } from '../look/parts';
import { AREA_PATHS } from '@/lib/areaPaths';
import { AREAS, AREA_ICON, type Area, type AreaRow } from '../look/areas';

interface SwitchButtonProps {
  current: Area;
  name: string;
  photo?: string | null;
  /** Another area has answers left: the gold dot. */
  dot: boolean;
  open: boolean;
  onOpen: () => void;
}

/** The Switch button: your face (not in the teacher and DJ areas), the area you are in, and the word Switch. */
export const SwitchButton = forwardRef<HTMLButtonElement, SwitchButtonProps>(function SwitchButton({ current, name, photo, dot, open, onOpen }, ref) {
  // The teacher and DJ bar, as drawn: the area's name over "Switch", no face.
  const plain = current === 'teacher' || current === 'dj';
  return (
    <button ref={ref} type="button" className={plain ? 'th3-rolepill' : 'th-pill'} data-role={current} onClick={onOpen} data-testid="profile-switcher-button"
      aria-haspopup="dialog" aria-expanded={open} aria-label={`You are in the ${AREAS[current].area}. Switch area${dot ? ', answers left' : ''}`}>
      {plain ? null : <Face photo={photo} name={name.trim() || AREAS[current].word} className="th-pill-face" testid="switch-pill-avatar" />}
      <span className="th-pill-words">
        <span className="th-pill-area" data-testid="switch-area">{AREAS[current].area}</span>
        <span className="th-pill-do">{plain ? null : <ArrowLeftRight size={13} aria-hidden="true" />}<span data-testid="profile-switcher-label">Switch</span>{plain ? <ChevronDown size={13} aria-hidden="true" /> : null}</span>
      </span>
      {dot ? <span className="th-pill-dot" aria-hidden="true" data-testid="switch-pill-dot" /> : null}
    </button>
  );
});

export interface SwitchSheetProps {
  state: 'ready' | 'loading' | 'error';
  current: Area;
  rows: AreaRow[];
  /** A row with an address: a real link, so the app's own leave guards see it. */
  onGo: (to: string, e: MouseEvent) => void;
  onAdd: (role: 'teacher' | 'dj') => void;
  allTo: string;
  onClose: () => void;
  onRetry: () => void;
}

const RowLink = ({ to, onGo, children, ...rest }: { to: string; onGo: SwitchSheetProps['onGo']; children: ReactNode; className: string; 'data-testid': string; 'data-role'?: string; 'data-add'?: string; 'aria-current'?: 'true' }) => (
  <a href={to} onClick={(e) => onGo(to, e)} {...rest}>{children}</a>
);

export function SwitchSheet(p: SwitchSheetProps) {
  const mine = p.rows.filter((r) => r.have === 'added');
  const more = p.rows.filter((r) => r.have !== 'added');
  return (
    <Sheet title="Your areas" sub="One account. Each area is its own space, with its own page." onClose={p.onClose} testid="switch-sheet-v2" role={p.current}
      overlayTestid="switch-sheet-v2-backdrop" closeTestid="switch-sheet-v2-close">
      {p.state === 'loading' ? <><Skeleton rows={2} label="Loading your areas" /><p className="th-note" style={{ textAlign: 'center' }}>Loading your areas&hellip;</p></> : null}
      {p.state === 'error' ? (
        <div className="th-card th-state" data-testid="switch-sheet-v2-failed">
          <p style={{ margin: '0 0 6px' }}>We could not load your areas. Check your connection, then try again.</p>
          <Quiet center onClick={p.onRetry}>Try again</Quiet>
        </div>
      ) : null}
      {p.state === 'ready' ? (
        <>
          <div className="th-stack">
            {mine.map((r) => {
              const Icon = AREA_ICON[r.role];
              const body = (
                <>
                  {r.photo ? <Face photo={r.photo} name={r.name} className="th-area-face" testid="switch-sheet-v2-avatar" /> : <span className="th-area-ico"><Icon size={22} aria-hidden="true" /></span>}
                  <span className="th-area-text">
                    <span className="th-area-name">{AREAS[r.role].area}</span>
                    <span className="th-area-who">{r.name}</span>
                    <span className="th-area-what">{AREAS[r.role].what}</span>
                    {r.left ? <span className="th-area-left" data-testid={`switch-sheet-v2-left-${r.key}`}><i aria-hidden="true" />{r.left} &middot; Finish your profile</span> : null}
                  </span>
                  {r.current ? <span data-testid="switch-sheet-v2-showing"><Tag tone="here">You are here</Tag></span> : <span className="th-area-act">Go<ChevronRight size={18} aria-hidden="true" /></span>}
                </>
              );
              const id = `switch-sheet-v2-card-${r.key}`;
              return r.current || !r.to
                ? <button key={r.key} type="button" className="th-area" data-role={r.role} aria-current="true" onClick={p.onClose} data-testid={id}>{body}</button>
                : <RowLink key={r.key} to={r.to} onGo={p.onGo} className="th-area" data-role={r.role} data-testid={id}>{body}</RowLink>;
            })}
          </div>
          {more.length ? (
            <section data-testid="switch-sheet-v2-add">
              <p className="th-label" style={{ margin: '20px 0 4px' }}>Add another area</p>
              <p className="th-note" style={{ margin: '0 0 10px' }}>Only if it is you. Your {p.current === 'dj' ? 'DJ area' : AREAS[p.current].area.toLowerCase()} stays as it is.</p>
              <div className="th-stack">
                {more.map((r) => {
                  const Icon = AREA_ICON[r.role];
                  const body = (
                    <>
                      <span className="th-area-ico"><Icon size={22} aria-hidden="true" /></span>
                      <span className="th-area-text">
                        <span className="th-area-name">{AREAS[r.role].add}</span>
                        <span className="th-area-what">{AREAS[r.role].area}: {AREAS[r.role].benefit.toLowerCase()}{r.have === 'no' ? '. You said no before.' : ''}</span>
                      </span>
                      <span className="th-area-act" data-kind="add"><Plus size={16} aria-hidden="true" />Add</span>
                    </>
                  );
                  const id = `switch-sheet-v2-benefit-${r.role}`;
                  return r.to
                    ? <RowLink key={r.key} to={r.to} onGo={p.onGo} className="th-area" data-add="true" data-role={r.role} data-testid={id}>{body}</RowLink>
                    // A link to the area, so the dancer shell's leave guard sees the tap; allowed, it asks here instead.
                    : <RowLink key={r.key} to={AREA_PATHS[r.role as 'teacher' | 'dj']} onGo={(_to, e) => { if (e.defaultPrevented) return p.onClose(); e.preventDefault(); p.onAdd(r.role as 'teacher' | 'dj'); }} className="th-area" data-add="true" data-role={r.role} data-testid={id}>{body}</RowLink>;
                })}
              </div>
            </section>
          ) : null}
          <a href={p.allTo} onClick={(e) => p.onGo(p.allTo, e)} className="th-quiet th-center" data-testid="switch-sheet-v2-all">See all your areas</a>
        </>
      ) : null}
    </Sheet>
  );
}

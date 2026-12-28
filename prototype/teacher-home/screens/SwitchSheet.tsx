// The area bar, the Switch button and its sheet: shows only what it is given.
// The idea: one account, separate areas. The button always says which area you are in;
// the sheet says who each area is for, so "Dancer" and "Teacher" read as two places.
import type { ReactNode } from 'react';
import { ArrowLeftRight, ArrowUpRight, Calendar, CalendarDays, ChevronRight, GraduationCap, Headphones, Plus, User, X } from 'lucide-react';
import { Face, Quiet, Sheet, Skeleton, Tag } from '../parts';
import { AREAS, areaStatus, type AreaRow, type Role } from '../data';

export const AREA_ICON = { dancer: User, organiser: CalendarDays, teacher: GraduationCap, dj: Headphones } as const;

export interface SwitchButtonProps {
  current: Role;
  name: string;
  photo?: string;
  /** Another area has answers left: the gold dot. */
  dot: boolean;
  onOpen: () => void;
}

/** The Switch button: your face, the area you are in, and the word Switch. */
export function SwitchButton({ current, name, photo, dot, onOpen }: SwitchButtonProps) {
  return (
    <button type="button" className="th-pill" data-role={current} onClick={onOpen} data-testid="switch"
      aria-label={`You are in the ${AREAS[current].area}. Switch area${dot ? ', answers left' : ''}`}>
      <Face photo={photo} name={name} className="th-pill-face" />
      <span className="th-pill-words">
        <span className="th-pill-area" data-testid="switch-area">{AREAS[current].area}</span>
        <span className="th-pill-do"><ArrowLeftRight size={13} aria-hidden="true" />Switch</span>
      </span>
      {dot ? <span className="th-pill-dot" aria-hidden="true" /> : null}
    </button>
  );
}

export interface AreaBarProps extends SwitchButtonProps {
  onSiteHome: () => void;
  /** First visit after gaining a second area: one line that points at the button. */
  hint?: { text: string; strong: string } | null;
  onHintClose?: () => void;
  signedOut?: boolean;
  /** The alerts bell, where the live bar has one (the dancer area). The caller hands in the real part. */
  bell?: ReactNode;
}

/** The white bar on top of every area screen: the way back to the calendar, and the Switch button. */
export function AreaBar(p: AreaBarProps) {
  return (
    <div className="th-bar" data-role={p.current} style={{ position: 'relative' }} data-testid="area-bar">
      <div className="th-bar-in">
        <button type="button" className="th-home" onClick={p.onSiteHome} aria-label="Bachata Calendar"><Calendar size={22} aria-hidden="true" /><ArrowUpRight size={14} aria-hidden="true" /></button>
        <span className="th-grow" />
        {p.signedOut ? null : p.bell}
        {p.signedOut ? null : <SwitchButton {...p} />}
      </div>
      {p.hint && !p.signedOut ? (
        <div className="th-hint" role="status" data-testid="switch-hint">
          <span>{p.hint.text} <b>{p.hint.strong}</b></span>
          <button type="button" onClick={p.onHintClose} aria-label="Close this tip"><X size={18} aria-hidden="true" /></button>
        </div>
      ) : null}
    </div>
  );
}

export interface SwitchSheetProps {
  state: 'ready' | 'loading' | 'error';
  current: Role;
  rows: AreaRow[];
  /** While a form has unsaved edits the rows ask before leaving (the caller shows the prompt). */
  onGo: (role: Role) => void;
  onAdd: (role: Role) => void;
  onAllAreas: () => void;
  onClose: () => void;
  onRetry: () => void;
}

export function SwitchSheet(p: SwitchSheetProps) {
  const mine = p.rows.filter((r) => r.have === 'added');
  const more = p.rows.filter((r) => r.have !== 'added');
  return (
    <Sheet title="Your areas" sub="One account. Each area is its own space, with its own page." onClose={p.onClose} testid="switch-sheet" role={p.current}>
      {p.state === 'loading' ? <><Skeleton rows={2} label="Loading your areas" /><p className="th-note" style={{ textAlign: 'center' }}>Loading your areas&hellip;</p></> : null}
      {p.state === 'error' ? (
        <div className="th-card th-state" data-testid="sheet-error">
          <p style={{ margin: '0 0 6px' }}>We could not load your areas. Check your connection, then try again.</p>
          <Quiet center onClick={p.onRetry}>Try again</Quiet>
        </div>
      ) : null}
      {p.state === 'ready' ? (
        <>
          <div className="th-stack">
            {mine.map((r) => {
              const here = r.role === p.current;
              const Icon = AREA_ICON[r.role];
              return (
                <button key={r.role} type="button" className="th-area" data-role={r.role} aria-current={here ? 'true' : undefined} onClick={() => (here ? p.onClose() : p.onGo(r.role))} data-testid={`go-${r.role}`}>
                  {r.photo ? <Face photo={r.photo} name={r.name} className="th-area-face" /> : <span className="th-area-ico"><Icon size={22} aria-hidden="true" /></span>}
                  <span className="th-area-text">
                    <span className="th-area-name">{AREAS[r.role].area}</span>
                    <span className="th-area-who">{r.name}</span>
                    <span className="th-area-what">{AREAS[r.role].what}</span>
                    {r.left ? <span className="th-area-left"><i aria-hidden="true" />{areaStatus(r)?.words} &middot; Finish your profile</span> : null}
                  </span>
                  {here ? <Tag tone="here">You are here</Tag> : <span className="th-area-act">Go<ChevronRight size={18} aria-hidden="true" /></span>}
                </button>
              );
            })}
          </div>
          {more.length ? (
            <>
              <p className="th-label" style={{ margin: '20px 0 4px' }}>Add another area</p>
              <p className="th-note" style={{ margin: '0 0 10px' }}>Only if it is you. Your {AREAS[p.current].area.toLowerCase()} stays as it is.</p>
              <div className="th-stack">
                {more.map((r) => {
                  const Icon = AREA_ICON[r.role];
                  return (
                    <button key={r.role} type="button" className="th-area" data-add="true" data-role={r.role} onClick={() => p.onAdd(r.role)} data-testid={`add-${r.role}`}>
                      <span className="th-area-ico"><Icon size={22} aria-hidden="true" /></span>
                      <span className="th-area-text">
                        <span className="th-area-name">{AREAS[r.role].add}</span>
                        <span className="th-area-what">{AREAS[r.role].area}: {AREAS[r.role].benefit.toLowerCase()}{r.have === 'no' ? '. You said no before.' : ''}</span>
                      </span>
                      <span className="th-area-act" data-kind="add"><Plus size={16} aria-hidden="true" />Add</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : null}
          <Quiet center onClick={p.onAllAreas} testid="all-areas">See all your areas</Quiet>
        </>
      ) : null}
    </Sheet>
  );
}

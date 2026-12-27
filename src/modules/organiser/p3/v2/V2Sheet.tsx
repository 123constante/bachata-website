import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { flags } from '@/lib/featureFlags';
import './v2.css';
import './look.css';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * Editor v2 bottom sheet (prototype G-09..G-12): slides up from the bottom, portalled to the body, focus kept
 * inside, Escape / scrim tap / the round close button all close it. Closing never saves anything.
 */
export function V2Sheet({ open, title, onClose, children, closeWord, className, page }: {
  open: boolean; title: string; onClose: () => void; children?: ReactNode;
  /** A text Close button in the header (no grab handle). Absent: the round x and the grab handle, as before. */
  closeWord?: string;
  /** Extra class on the sheet root. */
  className?: string;
  /** Full page (frames 28-33): no scrim, no grab handle, a "‹ Back" link and a centred title. */
  page?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });
  useEffect(() => {
    if (!open) return undefined;
    const before = document.activeElement as HTMLElement | null;
    const first = panel.current?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? panel.current)?.focus();
    const onKey = (e: KeyboardEvent) => {
      // A sheet opened over this one (the link sheet over "Price and joining") owns the keys until it closes.
      const sheets = document.querySelectorAll('.ev2-sheet');
      if (sheets.length > 1 && sheets[sheets.length - 1] !== root.current) return;
      if (e.key === 'Escape') { e.stopPropagation(); onCloseRef.current(); return; }
      if (e.key !== 'Tab' || !panel.current) return;
      const els = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (els.length === 0) { e.preventDefault(); return; }
      const a = els[0];
      const z = els[els.length - 1];
      const cur = document.activeElement;
      if (e.shiftKey && (cur === a || !panel.current.contains(cur))) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && (cur === z || !panel.current.contains(cur))) { e.preventDefault(); a.focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => { document.removeEventListener('keydown', onKey, true); before?.focus?.(); };
  }, [open]);
  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div className={`${flags.organiserLookNight ? 'ev2-sheet ev2-look' : 'ev2-sheet'}${page ? ' ev2-sheet-page' : ''}${className ? ` ${className}` : ''}`} data-testid="v2-sheet" ref={root}>
      {!page && <div className="ev2-sheet-scrim" data-testid="v2-sheet-scrim" onClick={onClose} />}
      <div className="ev2-sheet-panel" role="dialog" aria-modal="true" aria-label={title} ref={panel} tabIndex={-1}>
        {!closeWord && !page && <div className="ev2-sheet-grab" aria-hidden="true" />}
        <div className="ev2-sheet-head">
          {page && <button type="button" className="ev2-sheet-back" data-testid="v2-sheet-close" onClick={onClose}>&lsaquo; Back</button>}
          <h2 className="ev2-sheet-title">{title}</h2>
          {page ? null : closeWord
            ? <button type="button" className="ev2-sheet-close-word" data-testid="v2-sheet-close" onClick={onClose}>{closeWord}</button>
            : <button type="button" className="ev2-sheet-x" aria-label="Close" data-testid="v2-sheet-close" onClick={onClose}>&times;</button>}
        </div>
        <div className="ev2 ev2-sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

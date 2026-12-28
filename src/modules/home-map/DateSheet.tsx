// The Pick date sheet: today to today+90, days with no events greyed.
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { MapCategory } from './mapTypes';
import { PICK_DAYS, dayWord } from './pickedDay';
import { addDaysToKey } from '@/lib/londonDate';

export function DateSheet({ days, today, picked, onPick, onClose, feed = null, onRetry }: {
  days: Map<string, MapCategory[]>;
  today: string;
  picked: string | null;
  onPick: (day: string) => void;
  onClose: () => void;
  /** 'loading': days without dots. 'error': no days, Try again. */
  feed?: 'loading' | 'error' | null;
  onRetry?: () => void;
}) {
  const start = picked ?? today;
  const [view, setView] = useState({ y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) - 1 });
  const last = addDaysToKey(today, PICK_DAYS);
  const monthKey = (y: number, m: number) => `${y}-${String(m + 1).padStart(2, '0')}`;
  const here = monthKey(view.y, view.m);
  const step = (n: number) => setView((v) => {
    const d = new Date(v.y, v.m + n, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  // One history entry while open, so phone Back closes the sheet, not the page. Every way out steps
  // back over that entry first; a picked day is applied only then, onto the page's own entry.
  const box = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const pick = useRef<string | null>(null);
  const done = useRef({ onPick, onClose });
  useEffect(() => {
    done.current = { onPick, onClose };
  });
  const leave = useCallback((day: string | null) => {
    if (closing.current) return;
    closing.current = true;
    pick.current = day;
    window.history.back();
  }, []);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    if (!window.history.state?.dateSheet) window.history.pushState({ ...window.history.state, dateSheet: true }, '');
    box.current?.focus({ preventScroll: true });
    const pop = () => (pick.current ? done.current.onPick(pick.current) : done.current.onClose());
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && leave(null);
    window.addEventListener('popstate', pop);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('popstate', pop);
      window.removeEventListener('keydown', esc);
      from?.focus?.({ preventScroll: true });
    };
  }, [leave]);
  const arrow = 'flex h-[44px] w-[44px] items-center justify-center rounded-full text-foreground disabled:opacity-25';
  return createPortal(
    <div className="fixed inset-0 z-[2000] flex items-end bg-black/60" onClick={() => leave(null)}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Pick a date" className="w-full outline-none rounded-t-2xl bg-[#1c1c1f] p-3 pb-5 md:mx-auto md:max-w-sm" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Previous month" disabled={here <= today.slice(0, 7)} onClick={() => step(-1)} className={arrow}><ChevronLeft className="h-5 w-5" /></button>
          <h2 className="flex-1 text-center text-sm font-bold text-foreground">
            {new Date(view.y, view.m, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
          </h2>
          <button type="button" aria-label="Next month" disabled={here >= last.slice(0, 7)} onClick={() => step(1)} className={arrow}><ChevronRight className="h-5 w-5" /></button>
          <button type="button" aria-label="Close" onClick={() => leave(null)} className={arrow}><X className="h-5 w-5" /></button>
        </div>
        {feed === 'error' ? (
          <div role="alert" className="flex flex-col items-center gap-2 py-6 text-center text-sm text-foreground">
            Could not load dates
            <button type="button" onClick={onRetry} className="inline-flex min-h-[44px] items-center px-3 font-bold text-primary underline">Try again</button>
          </div>
        ) : (
        <>
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-muted-foreground">
          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => <span key={d}>{d}</span>)}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: (new Date(view.y, view.m, 1).getDay() + 6) % 7 }, (_, i) => <span key={`gap-${i}`} />)}
          {Array.from({ length: new Date(view.y, view.m + 1, 0).getDate() }, (_, i) => {
            const key = `${here}-${String(i + 1).padStart(2, '0')}`;
            const on = !feed && days.has(key) && key >= today && key <= last;
            return (
              <button
                key={key}
                type="button"
                disabled={!on}
                aria-pressed={key === picked}
                aria-label={dayWord(key)}
                onClick={() => leave(key)}
                className={cn('flex h-[46px] flex-col items-center justify-center rounded-xl text-sm font-bold',
                  key === picked ? 'bg-primary text-primary-foreground' : on ? 'bg-white/10 text-foreground' : 'text-muted-foreground/40',
                  key === today && key !== picked && 'ring-1 ring-primary')}
              >
                {i + 1}
                <span className={cn('h-[5px] w-[5px] rounded-full', on ? (key === picked ? 'bg-primary-foreground' : 'bg-primary') : 'bg-transparent')} />
              </button>
            );
          })}
        </div>
        </>
        )}
      </div>
    </div>,
    document.body,
  );
}

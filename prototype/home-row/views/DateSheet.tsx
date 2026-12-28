// The Pick date sheet: today to today+90, days with no events greyed.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { MapCategory } from '@/modules/home-map/mapTypes';
import { addDaysToKey } from '@/lib/londonDate';

export function dayWord(key: string): string {
  return new Date(`${key}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
}

export function DateSheet({ days, today, picked, onPick, onClose }: {
  days: Map<string, MapCategory[]>;
  today: string;
  picked: string | null;
  onPick: (day: string) => void;
  onClose: () => void;
}) {
  const start = picked ?? today;
  const [view, setView] = useState({ y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) - 1 });
  const last = addDaysToKey(today, 90);
  const monthKey = (y: number, m: number) => `${y}-${String(m + 1).padStart(2, '0')}`;
  const here = monthKey(view.y, view.m);
  const step = (n: number) => setView((v) => {
    const d = new Date(v.y, v.m + n, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  const arrow = 'flex h-[44px] w-[44px] items-center justify-center rounded-full text-foreground disabled:opacity-25';
  return createPortal(
    <div className="fixed inset-0 z-[2000] flex items-end bg-black/60" onClick={onClose}>
      <div role="dialog" aria-label="Pick a date" className="w-full rounded-t-2xl bg-[#1c1c1f] p-3 pb-5 md:mx-auto md:max-w-sm" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Previous month" disabled={here <= today.slice(0, 7)} onClick={() => step(-1)} className={arrow}><ChevronLeft className="h-5 w-5" /></button>
          <h2 className="flex-1 text-center text-sm font-bold text-foreground">
            {new Date(view.y, view.m, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
          </h2>
          <button type="button" aria-label="Next month" disabled={here >= last.slice(0, 7)} onClick={() => step(1)} className={arrow}><ChevronRight className="h-5 w-5" /></button>
          <button type="button" aria-label="Close" onClick={onClose} className={arrow}><X className="h-5 w-5" /></button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-muted-foreground">
          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => <span key={d}>{d}</span>)}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: (new Date(view.y, view.m, 1).getDay() + 6) % 7 }, (_, i) => <span key={`gap-${i}`} />)}
          {Array.from({ length: new Date(view.y, view.m + 1, 0).getDate() }, (_, i) => {
            const key = `${here}-${String(i + 1).padStart(2, '0')}`;
            const on = days.has(key) && key >= today && key <= last;
            return (
              <button
                key={key}
                type="button"
                disabled={!on}
                aria-pressed={key === picked}
                onClick={() => onPick(key)}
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
      </div>
    </div>,
    document.body,
  );
}

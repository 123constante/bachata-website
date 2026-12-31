// "Choose a city" sheet: only shows things. The list and its state come from the caller.
import { useState } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import '@/modules/teachers-directory/teachers.css';

export type City = { slug: string; name: string; country: string };
type Props = {
  open: boolean; onOpenChange: (open: boolean) => void; cities: City[]; current: string;
  state: 'ready' | 'loading' | 'error'; onPick: (slug: string) => void; onRetry: () => void;
};

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function CitySheet({ open, onOpenChange, cities, current, state, onPick, onRetry }: Props) {
  const [query, setQuery] = useState('');
  const asked = fold(query.trim());
  const shown = asked ? cities.filter((c) => fold(`${c.name} ${c.country}`).includes(asked)) : cities;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" aria-describedby={undefined} overlayClassName="bg-black/65" className="tcd cm-page tc-sheethost" onOpenAutoFocus={(e) => e.preventDefault()}>
        <div className="tc-sheet" style={{ height: '75dvh', display: 'flex', flexDirection: 'column' }}>
          <SheetHeader className="space-y-0 text-left"><SheetTitle asChild><h3>Choose a city</h3></SheetTitle></SheetHeader>
          <p className="tc-note">Every city with something coming up.</p>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search city or country" aria-label="Search city or country" enterKeyHint="search" autoComplete="off"
            style={{ width: '100%', minHeight: 48, flexShrink: 0, margin: '4px 0 8px', padding: '0 14px', fontSize: 16, color: '#fff', background: 'transparent', border: '1px solid var(--ring)', borderRadius: 12 }} />
          <div style={{ overflowY: 'auto', flex: 1 }}>
            {state === 'loading' && <p className="tc-note" role="status">Loading cities&hellip;</p>}
            {state === 'error' && (
              <>
                <p className="tc-note" role="alert">We could not load the cities.</p>
                <button type="button" className="tc-chip" onClick={onRetry}>Try again</button>
              </>
            )}
            {state === 'ready' && shown.map((c) => (
              <button key={c.slug} type="button" className={c.slug === current ? 'tc-row on' : 'tc-row'} style={{ justifyContent: 'space-between', gap: 12 }} onClick={() => onPick(c.slug)}>
                <span>{c.slug === current && <>&#10003;&nbsp; </>}{c.name}</span>
                <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 400 }}>{c.country}</span>
              </button>
            ))}
            {state === 'ready' && !shown.length && <p className="tc-note" role="status">Nothing listed in &ldquo;{query.trim()}&rdquo; yet. Try another city.</p>}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

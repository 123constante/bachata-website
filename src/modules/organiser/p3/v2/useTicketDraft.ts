import { useCallback, useEffect, useRef } from 'react';
import { currentPersonId } from '@/lib/personScopedStorage';

/** What the ticket sheet keeps on the phone: the typed fields only. */
export interface TicketDraft { name: string; free: boolean; price: string; qty: string; birds: unknown[]; early?: unknown; base: string; /** the sales state the price fields were built in (sheet: formSoldShape) */ sold?: boolean; /** sale dates as typed (London datetime-local text); stored only once touched */ opensAt?: string; closesAt?: string }

export const ticketDraftKey = (seriesId: string, ticketId: string | null): string => `tixdraft:${seriesId}:${ticketId ?? 'new'}`;

const read = (key: string): TicketDraft | null => {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<TicketDraft> | null;
    if (!v || typeof v !== 'object' || typeof v.name !== 'string' || typeof v.price !== 'string' || typeof v.qty !== 'string' || typeof v.free !== 'boolean' || !Array.isArray(v.birds) || typeof v.base !== 'string') return null;
    // each early-bird row and the early tier (when present) must be objects, or the draft is ignored
    if (!v.birds.every((b) => !!b && typeof b === 'object' && !Array.isArray(b))) return null;
    if (v.early !== undefined && (!v.early || typeof v.early !== 'object' || Array.isArray(v.early))) return null;
    // sale dates are optional (an older draft has none); when present they must be text
    if ((v.opensAt !== undefined && typeof v.opensAt !== 'string') || (v.closesAt !== undefined && typeof v.closesAt !== 'string')) return null;
    return v as TicketDraft;
  } catch { return null; }
};

const write = (key: string, d: TicketDraft | null) => {
  try { if (d) window.localStorage.setItem(key, JSON.stringify(d)); else window.localStorage.removeItem(key); } catch { /* private window or full: no draft, no crash */ }
};

/**
 * A draft copy of the ticket form in localStorage, one key per (series, ticket or 'new').
 * `base` is a fingerprint of the server row the form started from: a draft made against another row is ignored and dropped.
 * `initial()` is read once, on first render: the draft if it fits this row, else null (the caller keeps the server values).
 * `save` is called on every change with the current form; a form equal to the untouched start stores nothing.
 */
export function useTicketDraft(seriesId: string, ticketId: string | null, base: string, untouched: string) {
  const key = ticketDraftKey(seriesId, ticketId);
  const restored = useRef<TicketDraft | null | undefined>(undefined);
  if (restored.current === undefined) {
    const d = read(key);
    if (d && d.base !== base) { write(key, null); restored.current = null; } else restored.current = d;
  }
  const dead = useRef(false);
  const typedBy = useRef(currentPersonId());
  useEffect(() => { dead.current = false; return () => { dead.current = true; }; }, []);
  const save = useCallback((d: Omit<TicketDraft, 'base'>) => {
    if (dead.current) return;
    // Somebody else signed in while the form was open: this typing is not theirs.
    const now = currentPersonId();
    if (now && typedBy.current && now !== typedBy.current) return;
    // an untouched form is not a draft
    const core = JSON.stringify({ name: d.name, free: d.free, price: d.price, qty: d.qty, birds: d.birds });
    write(key, d.early === undefined && d.opensAt === undefined && d.closesAt === undefined && core === untouched ? null : { ...d, base });
  }, [key, base, untouched]);
  const clear = useCallback(() => write(key, null), [key]);
  return { restored: restored.current ?? null, save, clear };
}

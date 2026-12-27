import { DRAFT_STORE_KEY, type CreateKind } from './model';

/** The When sheet's choices that are not saved yet, kept in this tab so a reload or a new sign-in comes back to them. */
export interface KeptWhen { seriesId: string; kind: CreateKind; date: string; extra: string[]; addDate: string }

const KEY = `${DRAFT_STORE_KEY}:when`;

export function keepWhen(k: KeptWhen): void {
  try { window.sessionStorage.setItem(KEY, JSON.stringify(k)); } catch { /* storage off */ }
}
export function keptWhen(seriesId: string): KeptWhen | null {
  try {
    const k = JSON.parse(window.sessionStorage.getItem(KEY) ?? 'null') as KeptWhen | null;
    return k?.seriesId === seriesId && Array.isArray(k.extra) ? k : null;
  } catch { return null; }
}
export function forgetWhen(): void {
  try { window.sessionStorage.removeItem(KEY); } catch { /* storage off */ }
}

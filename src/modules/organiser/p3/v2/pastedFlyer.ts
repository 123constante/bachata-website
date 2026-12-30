import { useEffect, useRef, useState } from 'react';

/** The admin app (this computer only) opens the editor or the create page with ?pasted=1 and hands over the flyer it was given. */
export const PASTED_PARAM = 'pasted';
const HOSTS = ['localhost', '127.0.0.1'];
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const PASTED_MAX_BYTES = 5 * 1024 * 1024;
export const PASTED_WAIT_MS = 10_000;

const fromAdminApp = (origin: string): boolean => { try { return HOSTS.includes(new URL(origin).hostname); } catch { return false; } };

/** The picture as a File the savers take, or null when it is not one we accept. */
export function flyerFileOf(blob: unknown): File | null {
  if (!(blob instanceof Blob) || !TYPES.includes(blob.type) || blob.size <= 0 || blob.size > PASTED_MAX_BYTES) return null;
  return blob instanceof File ? blob : new File([blob], `flyer.${blob.type === 'image/jpeg' ? 'jpg' : blob.type.slice(6)}`, { type: blob.type });
}

/** `on`: ask the opener once and wait. `lost`: no opener, nothing in 10 seconds, or a bad file; `choose` takes a picked one instead. */
export function usePastedFlyer(on: boolean): { file: File | null; lost: boolean; choose: (f: File | undefined) => void } {
  const [file, setFile] = useState<File | null>(null);
  const [lost, setLost] = useState(false);
  const have = useRef(false);
  const take = (blob: unknown) => {
    const f = flyerFileOf(blob);
    have.current = !!f;
    setFile(f);
    setLost(!f);
  };
  useEffect(() => {
    if (!on || have.current) return undefined;
    const opener = window.opener as Window | null;
    if (!opener) return undefined;
    const onMessage = (e: MessageEvent) => {
      if (have.current || e.source !== opener || !fromAdminApp(e.origin)) return;
      const d = e.data as { type?: unknown; file?: unknown } | null;
      if (d?.type === 'bc-flyer') take(d.file);
    };
    window.addEventListener('message', onMessage);
    // no data in it, so any origin may read it
    opener.postMessage({ type: 'bc-flyer-ready' }, '*');
    const t = setTimeout(() => { if (!have.current) setLost(true); }, PASTED_WAIT_MS);
    return () => { clearTimeout(t); window.removeEventListener('message', onMessage); };
  }, [on]);
  // no opener: nothing can arrive, so it is lost without waiting
  const noOpener = on && !file && typeof window !== 'undefined' && !window.opener;
  return { file, lost: lost || noOpener, choose: (f) => { if (f) take(f); } };
}

// The create flow: the picture waits here from the first question until the form is on screen.
let waiting: File | null = null;
const listeners = new Set<() => void>();
export const holdPasted = (f: File | null): void => { waiting = f; listeners.forEach((l) => l()); };

/** A create form takes the waiting picture as its flyer, as if it was chosen there. */
export function useTakePasted(put: (f: File) => void, off = false): void {
  const latest = useRef(put);
  useEffect(() => { latest.current = put; });
  useEffect(() => {
    if (off) return undefined;
    const take = () => { if (!waiting) return; const f = waiting; waiting = null; latest.current(f); };
    take();
    listeners.add(take);
    return () => { listeners.delete(take); };
  }, [off]);
}

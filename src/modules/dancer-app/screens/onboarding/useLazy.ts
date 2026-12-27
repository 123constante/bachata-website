import { useEffect, useState } from 'react';
import { safeDynamicImport } from '@/lib/lazyWithRetry';

const RETRY_MS = [1000, 3000, 8000];

/**
 * Load a small module on demand and give back its exports (null while loading). The /app first load is
 * ratcheted (perf-budgets.json), and a static import of these would add a chunk to every /app route.
 * A failed load is retried after each RETRY_MS wait, and again whenever the phone comes back online.
 * A new `attempt` number starts over (a Try again button).
 */
export function useLazy<T>(load: () => Promise<T>, attempt = 0): T | null {
  const [mod, setMod] = useState<T | null>(null);
  useEffect(() => {
    let live = true;
    let busy = false;
    let again = false; // `online` landed while a load was in flight
    let tries = 0;
    let timer: number | undefined;
    const run = () => {
      window.clearTimeout(timer);
      if (busy) {
        again = true;
        return;
      }
      busy = true;
      again = false;
      safeDynamicImport(load).then(
        (m) => {
          window.removeEventListener('online', run);
          if (live) setMod(m);
        },
        () => {
          busy = false;
          if (live && again) run();
          else if (live && tries < RETRY_MS.length) timer = window.setTimeout(run, RETRY_MS[tries++]);
        },
      );
    };
    window.addEventListener('online', run);
    run();
    return () => {
      live = false;
      window.clearTimeout(timer);
      window.removeEventListener('online', run);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);
  return mod;
}

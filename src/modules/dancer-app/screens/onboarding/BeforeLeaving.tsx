import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { safeDynamicImport } from '@/lib/lazyWithRetry';
import type { MoreBeforeLeavingProps } from './MoreBeforeLeaving';

const LOADING = <p role="status" className="py-[40px] text-center text-[15px]">Loading&hellip;</p>;

/**
 * Between the last onboarding screen and wherever it goes next: asks nationality, languages and start year when
 * missing, then calls onOver(true). Loaded on demand, as /app's first load is budgeted; if it cannot load, the
 * person carries on.
 */
export const BeforeLeaving = ({ onOver, loading = LOADING }: { onOver: (over: true) => void; loading?: ReactNode }) => {
  const [mod, setMod] = useState<{ View: ComponentType<MoreBeforeLeavingProps> } | null>(null);
  useEffect(() => {
    let live = true;
    safeDynamicImport(() => import('./MoreBeforeLeaving')).then(
      (m) => { if (live) setMod({ View: m.MoreBeforeLeaving }); },
      () => { if (live) onOver(true); },
    );
    return () => { live = false; };
  }, [onOver]);
  return mod ? <mod.View onOver={onOver} loading={loading} /> : <>{loading}</>;
};

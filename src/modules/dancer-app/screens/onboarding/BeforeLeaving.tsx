import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { safeDynamicImport } from '@/lib/lazyWithRetry';
import type { MoreBeforeLeavingProps } from './MoreBeforeLeaving';

const LOADING = <p role="status" className="py-[40px] text-center text-[15px]">Loading&hellip;</p>;

/**
 * Between the last onboarding screen and wherever it goes next: asks the must-answer questions still
 * missing (and, right after sign-up or with `everyExtra`, the others), then calls onOver; false = left with a must unanswered. Loaded on demand, as /app's first load is budgeted; if it cannot load, the
 * person carries on. `onFailed` (steady identity): told of either failure instead, so the page can say so.
 */
export const BeforeLeaving = ({ onOver, target, mustsOnly = false, before, everyExtra, onFailed, loading = LOADING }: { onOver: (finished: boolean) => void; target: string | null; mustsOnly?: boolean; before?: number; everyExtra?: boolean; onFailed?: () => void; loading?: ReactNode }) => {
  const [mod, setMod] = useState<{ View: ComponentType<MoreBeforeLeavingProps> } | null>(null);
  useEffect(() => {
    let live = true;
    safeDynamicImport(() => import('./MoreBeforeLeaving')).then(
      (m) => { if (live) setMod({ View: m.MoreBeforeLeaving }); },
      () => { if (live) (onFailed ?? (() => onOver(true)))(); },
    );
    return () => { live = false; };
  }, [onOver, onFailed]);
  return mod ? <mod.View onOver={onOver} target={target} mustsOnly={mustsOnly} before={before} everyExtra={everyExtra} onFailed={onFailed} loading={loading} /> : <>{loading}</>;
};

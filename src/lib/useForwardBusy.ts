import { useEffect } from 'react';

/**
 * Tells the page around a photo step whether the photo is busy (checked or uploaded).
 * Unmounted mid-check, it reports not-busy so the page never stays locked.
 */
export function useForwardBusy(busy: boolean, onBusyChange?: (busy: boolean) => void) {
  useEffect(() => {
    if (!onBusyChange) return;
    onBusyChange(busy);
    return () => onBusyChange(false);
  }, [busy, onBusyChange]);
}

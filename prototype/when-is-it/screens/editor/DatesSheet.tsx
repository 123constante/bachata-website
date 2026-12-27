// MOCKUP ONLY. Stands in for src/modules/organiser/p3/v2/DatesSheet.tsx (vite.config.mjs swaps).
// It draws nothing itself: when the real page opens the dates list, the drawn "When is it?" sheet opens instead.
import { createContext, useContext, useEffect } from 'react';

/** EventPageDraw answers this. `closeDates` tells the real page its dates list is shut again. */
export const OpenWhen = createContext<(closeDates: () => void) => void>(() => {});

export function DatesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const openWhen = useContext(OpenWhen);
  // Only the change of `open` matters; onClose and openWhen are new on every render.
  useEffect(() => { if (open) openWhen(onClose); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

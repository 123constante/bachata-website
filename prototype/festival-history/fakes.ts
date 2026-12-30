// MOCKUP ONLY: stands in for the history read and the status save, so nothing is sent to a server.
import { useState } from 'react';

export const store = { flip: () => {} };

export const useP3History = () => ({
  data: { pages: [{ items: [{ at: '2026-12-29T14:32:00Z', who: 'you', label: 'Cancelled', date: '2027-03-05', fields: [] }], hasMore: false, nextBefore: null }] },
  isError: false,
});

export const useFestivalSales = () => ({ sold: 12, checking: false });

export function useSaveNow() {
  const [busy, setBusy] = useState(false);
  const saveNow = async () => {
    setBusy(true);
    await new Promise((r) => setTimeout(r, 500));
    setBusy(false);
    store.flip();
    return { ok: true, error: null, raw: null };
  };
  return { saveNow, busy, toast: null, onToastDone: () => {} };
}

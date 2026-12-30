import { CANCELLED_TEXT } from '@/lib/utils';

/** The "Cancelled" pill on a festival search row, styled like the list cards' pill. Nothing unless cancelled. */
export function festivalCancelledLabel(cancelled: boolean | undefined) {
  if (!cancelled) return null;
  return (
    <span className="mt-0.5 block">
      <span data-testid="festival-cancelled" className="inline-block rounded bg-[#E2415C] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
        {CANCELLED_TEXT}
      </span>
    </span>
  );
}

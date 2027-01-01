import type { CourseBookingView } from './courseBooking';

// The price boxes and the joining line of a course. Shown on the course card and, as a preview,
// on the organiser's "Price and joining" screen. Only shows what courseBooking.ts decided.
export function CourseBookingFacts({ booking }: { booking: Pick<CourseBookingView, 'prices' | 'join'> }) {
  const { prices, join } = booking;
  if (prices.length === 0 && !join) return null;
  return (
    <>
      {prices.length > 0 && (
        <div className="flex gap-2 text-center" data-testid="course-prices">
          {prices.map((p) => (
            <div key={p.label} className="min-w-0 flex-1 rounded-[14px] border px-2 py-[10px]" style={{ borderColor: 'hsl(var(--bento-accent) / 0.3)' }}>
              <p className="text-[24px] font-black leading-none" style={{ color: 'hsl(var(--bento-fg))' }}>{p.amount}</p>
              <p className="mt-[6px] text-[11px] font-extrabold uppercase tracking-[0.08em]" style={{ color: 'hsl(var(--bento-accent))' }}>{p.label}</p>
              {p.note && <p className="mt-[2px] text-[11px] font-semibold" style={{ color: 'hsl(var(--bento-fg-muted))' }}>{p.note}</p>}
            </div>
          ))}
        </div>
      )}
      {join && (
        <div className="rounded-[14px] px-3 py-[10px] text-center" data-testid="course-join" style={{ background: join.open ? 'hsl(var(--bento-accent) / 0.16)' : 'hsl(var(--bento-fg-muted) / 0.12)' }}>
          <p className="text-[13px] font-extrabold leading-snug" style={{ color: join.open ? 'hsl(var(--bento-fg))' : 'hsl(var(--bento-fg-muted))' }}>{join.words}</p>
          {join.note && <p className="mt-[3px] text-[12px] font-semibold leading-snug" style={{ color: join.open ? 'hsl(var(--bento-fg-muted))' : 'hsl(var(--bento-fg))' }}>{join.note}</p>}
        </div>
      )}
    </>
  );
}

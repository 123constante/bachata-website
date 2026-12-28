// City map screen: only shows things. Data and map logic live beside it.
import { useEffect, useRef, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { focusRing } from '@/modules/home-map/cards/controls';

interface DayButton {
  key: string;
  top: string;
  bottom: string;
  empty: boolean;
}

interface CardEvent {
  id: string;
  name: string;
  time: string;
  cancelled: boolean;
  flyer: string | null;
  href: string;
}

export interface CityMapScreenProps {
  emptyTown: boolean;
  emptyText: string;
  emptyLabel: string;
  emptyHref: string;
  days: DayButton[];
  dayKey: string;
  onDay: (key: string) => void;
  status: string;
  map: ReactNode;
  card: { venue: string; events: CardEvent[] } | null;
  hint: string;
}

const see =
  'inline-flex min-h-[44px] flex-none items-center whitespace-nowrap rounded-[10px] bg-[#FFA600] px-[12px] text-[14px] font-bold text-black';

export function CityMapScreen(p: CityMapScreenProps) {
  // The card sits under the map: bring it on screen when a pin is tapped.
  const cardRef = useRef<HTMLDivElement>(null);
  const openVenue = p.card?.venue;
  useEffect(() => {
    if (!openVenue) return;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    cardRef.current?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
  }, [openVenue]);

  // Home's Open map for a day past these ten lands on today (pickedDay.bigMapHref): say why.
  const [params] = useSearchParams();
  const tooFar = params.get('from') === 'later' && p.dayKey === p.days[0]?.key;

  if (p.emptyTown) {
    return (
      <div className="mx-auto w-full max-w-[1100px] pb-[14px] pt-[10px]">
        <div className="mx-[12px] rounded-[14px] border border-[#2a2d38] bg-[#171920] px-[12px] py-[14px]">
          <p className="mb-[10px] text-[14px] text-[#c9cbd3]">{p.emptyText}</p>
          <Link to={p.emptyHref} className={cn(see, focusRing)}>
            {p.emptyLabel}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1100px] pb-[14px] pt-[10px]">
      <div className="grid grid-cols-5 gap-[6px] px-[12px]" role="group" aria-label="Choose a day">
        {p.days.map((d) => {
          const on = d.key === p.dayKey;
          return (
            <button
              key={d.key}
              type="button"
              aria-pressed={on}
              onClick={() => p.onDay(d.key)}
              className={cn(
                'flex min-h-[44px] flex-col items-center justify-center rounded-[10px] border text-[12px] leading-[15px]',
                on
                  ? 'border-[#FFA600] bg-[#FFA600] text-black'
                  : d.empty
                    ? 'border-dashed border-[#3a3e4c] text-[#8b8e99]'
                    : 'border-[#3a3e4c] bg-[#171920] text-[#c9cbd3]',
                focusRing,
              )}
            >
              <span>{d.top}</span>
              <b
                className={cn(
                  'text-[14px] leading-[17px]',
                  on ? 'text-black' : d.empty ? 'font-semibold text-[#8b8e99]' : 'text-white',
                )}
              >
                {d.bottom}
              </b>
            </button>
          );
        })}
      </div>

      <p className="px-[12px] py-[9px] text-[13px] leading-[17px] text-[#c9cbd3]" aria-live="polite">
        {tooFar && <b className="block text-white">The map shows the next 10 days</b>}
        {p.status}
      </p>

      <div className="md:grid md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-start">
        <div className="relative isolate h-[400px] overflow-hidden bg-[#47474a]">{p.map}</div>

        {(p.card || p.hint) && (
        <div ref={cardRef} className="mx-[12px] mt-[10px] rounded-[14px] border border-[#2a2d38] bg-[#171920] px-[12px] py-[10px] md:mt-0">
          {p.card ? (
            <>
              <h2 className="mb-[6px] text-[16px] font-bold [overflow-wrap:anywhere]">{p.card.venue}</h2>
              {p.card.events.map((e) => (
                <div key={e.id} className="flex min-w-0 items-center gap-[10px] border-t border-[#2a2d38] py-[6px]">
                  {e.flyer && (
                    <Link to={e.href} aria-label={e.name} className={cn('flex-none rounded-[8px]', focusRing)}>
                      <img
                        src={e.flyer}
                        alt=""
                        loading="lazy"
                        onError={(ev) => ev.currentTarget.closest('a')?.setAttribute('hidden', '')}
                        className="h-[80px] w-[64px] rounded-[8px] object-cover"
                      />
                    </Link>
                  )}
                  <div className="flex min-h-[44px] min-w-0 flex-1 flex-col justify-center gap-[1px]">
                    <b className="text-[14px] font-semibold [overflow-wrap:anywhere]">{e.name}</b>
                    <span className="text-[13px] text-[#c9cbd3]">{e.time}</span>
                    {e.cancelled && <em className="text-[13px] font-bold not-italic text-[#ff8a80]">Cancelled</em>}
                  </div>
                  <Link to={e.href} className={cn(see, focusRing)}>
                    See event
                  </Link>
                </div>
              ))}
            </>
          ) : (
            <p className="py-[6px] text-[14px] text-[#c9cbd3]">{p.hint}</p>
          )}
        </div>
        )}
      </div>
    </div>
  );
}

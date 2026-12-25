// City map screen: only shows things. Data and map logic live beside it.
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { focusRing } from '@/modules/home-map/cards/controls';

export interface DayButton {
  key: string;
  top: string;
  bottom: string;
  empty: boolean;
}

export interface CardEvent {
  id: string;
  name: string;
  time: string;
  cancelled: boolean;
  href: string;
}

export interface CityMapScreenProps {
  cityName: string;
  emptyTown: boolean;
  londonHref: string;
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
  const title = (
    <h1 className="px-[12px] pb-[8px] pt-[10px] text-[18px] font-bold leading-[23px] [overflow-wrap:anywhere]">
      Bachata in {p.cityName}
    </h1>
  );

  if (p.emptyTown) {
    return (
      <div className="mx-auto w-full max-w-[1100px] pb-[14px]">
        {title}
        <div className="mx-[12px] rounded-[14px] border border-[#2a2d38] bg-[#171920] px-[12px] py-[14px]">
          <p className="mb-[10px] text-[14px] text-[#c9cbd3]">No bachata listed in {p.cityName} yet.</p>
          <Link to={p.londonHref} className={cn(see, focusRing)}>
            See London
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1100px] pb-[14px]">
      {title}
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
        {p.status}
      </p>

      <div className="md:grid md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-start">
        <div className="relative isolate h-[400px] overflow-hidden bg-[#47474a]">{p.map}</div>

        <div className="mx-[12px] mt-[10px] rounded-[14px] border border-[#2a2d38] bg-[#171920] px-[12px] py-[10px] md:mt-0">
          {p.card ? (
            <>
              <h2 className="mb-[6px] text-[16px] font-bold [overflow-wrap:anywhere]">{p.card.venue}</h2>
              {p.card.events.map((e) => (
                <div key={e.id} className="flex min-w-0 items-center gap-[10px] border-t border-[#2a2d38] py-[6px]">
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
      </div>
    </div>
  );
}

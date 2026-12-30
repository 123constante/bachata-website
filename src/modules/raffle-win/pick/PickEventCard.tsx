// S2, one event on the pick list. It only shows things: the dates are handed in by the pick screen.
// Today's card with one change: when an event's dates do not share one venue, flyer and title,
// each date is a row with its own flyer, title and venue (today the first date's are shown for all).
// A date with no flyer (none added, or hidden after a venue change) shows its title where the flyer would be.
import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { classOf } from '@/modules/raffle-win/model';
import { DATES_HEAD, DATES_HEAD_ONE } from '@/modules/raffle-win/pick/pickCopy';
import type { PickDate, PickEvent, PickSelection } from '@/modules/raffle-win/pick/pickModel';

type Props = {
  event: PickEvent;
  open: boolean;
  selection: PickSelection;
  onToggle: (event: PickEvent) => void;
  onPickDate: (event: PickEvent, occurrenceId: string) => void;
};

const initialsOf = (t: string) => t.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
const distinct = (xs: Array<string | null>) => new Set(xs.map((x) => x ?? '')).size;

function Flyer({ url, title, asTitle }: { url: string | null; title: string; asTitle?: boolean }) {
  const [broken, setBroken] = useState(false);
  return url && !broken ? (
    <img src={url} alt="" loading="lazy" onError={() => setBroken(true)} className="h-[50px] w-[40px] flex-none rounded-[8px] object-cover" />
  ) : asTitle ? (
    <span data-testid="pick-flyer-title" className="grid h-[50px] w-[40px] flex-none place-items-center overflow-hidden rounded-[8px] p-[2px] text-center text-[8px] font-extrabold leading-[1.1] text-white break-words" style={{ background: 'linear-gradient(160deg,#5b1636 0%,#dc4433 55%,#f2b544 100%)' }}>{title}</span>
  ) : (
    <span data-testid="pick-flyer-fallback" className="grid h-[50px] w-[40px] flex-none place-items-center rounded-[8px] bg-[#3a2f42] text-[14px] font-bold text-white/60">{initialsOf(title)}</span>
  );
}

export function EventCard({ event, open, selection, onToggle, onPickDate }: Props) {
  const picked = selection?.eventKey === event.key ? event.dates.find((d) => d.occurrenceId === selection.occurrenceId) : undefined;
  const venues = distinct(event.dates.map((d) => d.night.venueName));
  // Each date gets its own row as soon as one date differs from the others in venue, flyer or title.
  const mixed = venues > 1 || distinct(event.dates.map((d) => d.night.posterUrl)) > 1 || distinct(event.dates.map((d) => d.night.title)) > 1;
  // The top line follows the picked date, so the flyer and venue shown are the ones the person will get.
  const top: PickDate | undefined = picked ?? event.dates[0];
  const poster = top ? top.night.posterUrl : event.posterUrl;
  const venueLine = picked || venues <= 1 ? (top ? top.night.venueName : event.venueName) : `${venues} venues: see each date`;
  return (
    <div data-testid="pick-event" className={`rounded-[18px] border-[1.5px] ${picked ? 'border-[#ff5470] bg-[#ff5470]/20' : 'border-white/15 bg-white/10'}`}>
      <button type="button" aria-expanded={open} onClick={() => onToggle(event)} className="flex min-h-[62px] w-full items-center gap-3 py-[9px] pl-[10px] pr-[10px] text-left">
        <Flyer key={poster ?? 'none'} url={poster} title={event.title} />
        <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
          {event.dates.some((d) => d.night.featured === true) ? (
            <span data-testid="pick-featured" className="w-fit rounded-full bg-[#f7ecd9] px-2 py-[1px] text-[12px] font-bold text-[#24121f]">&#9733; Featured</span>
          ) : null}
          <strong className="text-[17px] font-extrabold leading-tight break-words">{event.title}</strong>
          {top?.night.isCourse ? (
            <span data-testid="pick-course" className="text-[13px] font-semibold leading-snug">
              Course &middot; {classOf(top.night) ?? 'one free class'}
              <span className="block font-normal opacity-70">One free class. The rest of the course is not included.</span>
            </span>
          ) : null}
          {venueLine ? <small data-testid="pick-venue" className="text-[13px] opacity-70">{venueLine}</small> : null}
          {picked && !open ? <em data-testid="pick-date-line" className="mt-[3px] text-[13px] font-bold not-italic">{picked.label}</em> : null}
        </span>
        <span className={`grid h-[28px] w-[28px] flex-none place-items-center rounded-full ${picked ? 'bg-[#ff5470] text-white' : 'opacity-70'} ${open && !picked ? 'rotate-180' : ''}`}>
          {picked ? <Check className="h-[16px] w-[16px]" aria-hidden="true" /> : <ChevronDown className="h-[20px] w-[20px]" aria-hidden="true" />}
        </span>
      </button>
      {open ? (
        <div role="group" aria-label={`Upcoming dates for ${event.title}`} className="grid grid-cols-2 gap-2 px-[10px] pb-3">
          <p className="col-span-2 pl-[6px] text-[13px] font-semibold opacity-70">{event.dates.length > 1 ? DATES_HEAD : DATES_HEAD_ONE}</p>
          {event.dates.map((d) => {
            const on = picked?.occurrenceId === d.occurrenceId;
            const look = on ? 'bg-[#ff5470] text-white' : 'bg-[#f7ecd9] text-[#24121f]';
            if (!mixed) {
              return (
                <button key={d.occurrenceId} type="button" aria-pressed={on} onClick={() => onPickDate(event, d.occurrenceId)} className={`min-h-[46px] rounded-[12px] text-[14.5px] font-bold ${look}`}>
                  {d.label}
                </button>
              );
            }
            return (
              <button key={d.occurrenceId} type="button" data-testid="pick-date-row" aria-pressed={on} onClick={() => onPickDate(event, d.occurrenceId)}
                className={`col-span-2 flex min-h-[66px] items-center gap-3 rounded-[12px] px-[8px] py-[8px] text-left ${look}`}>
                <Flyer url={d.night.posterUrl} title={d.night.title} asTitle />
                <span className="flex min-w-0 flex-1 flex-col">
                  <strong className="text-[15px] font-extrabold leading-tight">{d.label}</strong>
                  {d.night.title !== event.title ? <span data-testid="pick-date-title" className="text-[13.5px] font-bold leading-tight break-words">{d.night.title}</span> : null}
                  {d.night.venueName ? <span data-testid="pick-date-venue" className="text-[13.5px] leading-tight break-words">{d.night.venueName}</span> : null}
                </span>
                {on ? <Check className="h-[18px] w-[18px] flex-none" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

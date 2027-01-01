import { useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { optimizedImageUrl } from '@/lib/imageCdn';
import { useListImpressions } from '@/lib/listImpressions';
import { useLondonToday } from '@/hooks/useLondonToday';
import RowLines from '@/components/course/RowLines';

export interface VenueWhatsOnEvent {
  event_id: string;
  occurrence_id: string;
  slug?: string | null;
  instance_start: string;
  instance_end?: string | null;
  name: string;
  poster_url: string | null;
  type: string | null;
  /** Course facts, left out on other rows. */
  course?: unknown;
}

interface VenueWhatsOnListProps {
  events: VenueWhatsOnEvent[];
  venueName: string;
}

const POSTER_FALLBACKS = [
  'linear-gradient(135deg,#c42b7a,#7a1f6a)',
  'linear-gradient(135deg,#7c3fd0,#3a2160)',
  'linear-gradient(135deg,#2e73b8,#1f3a6a)',
  'linear-gradient(135deg,#1f8a6b,#0e5e47)',
];

const noSubscribe = () => () => {};

function buildHref(ev: VenueWhatsOnEvent): string {
  const base = `/event/${ev.slug || ev.event_id}`;
  return `${base}?occurrenceId=${ev.occurrence_id}`;
}

function dayParts(iso: string): { day: string; mon: string; weekday: string } {
  try {
    // The date as written (London wall clock), so server and every browser agree.
    const d = parseISO(iso.slice(0, 10));
    return {
      day: format(d, 'dd'),
      mon: format(d, 'MMM'),
      weekday: format(d, 'EEEE'),
    };
  } catch {
    return { day: '?', mon: '', weekday: '' };
  }
}

function countdown(iso: string): string {
  try {
    const diff = differenceInCalendarDays(parseISO(iso.slice(0, 10)), new Date());
    if (diff < 0) return 'Past';
    if (diff === 0) return 'Tonight';
    if (diff === 1) return 'Tomorrow';
    if (diff < 7) return `in ${diff} days`;
    if (diff < 14) return 'next week';
    const weeks = Math.round(diff / 7);
    return `in ${weeks} weeks`;
  } catch {
    return '';
  }
}

export default function VenueWhatsOnList({
  events,
  venueName,
}: VenueWhatsOnListProps) {
  const track = useListImpressions('venue');
  const [showAll, setShowAll] = useState(false);
  const todayKey = useLondonToday();
  // Server HTML can be a day old: words that depend on today wait until hydration is done.
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  if (events.length === 0) return null;

  return (
    <div
      className="overflow-hidden rounded-[18px] border p-4"
      style={{
        background: 'var(--va-surface)',
        borderColor: 'var(--va-accent-line)',
        boxShadow:
          '0 0 0 1px color-mix(in srgb, var(--va-halo) 10%, transparent), 0 18px 44px -22px color-mix(in srgb, var(--va-halo) 32%, transparent)',
      }}
    >
      <div className="flex flex-col gap-2.5">
        {/* Every row is in the HTML so each event has a link; 4th onwards hidden until See all. */}
        {events.map((ev, i) => {
          const hidden = !showAll && i >= 3;
          const dp = dayParts(ev.instance_start);
          const grad = POSTER_FALLBACKS[i % POSTER_FALLBACKS.length];
          return (
            <Link
              key={ev.occurrence_id}
              ref={track(ev.event_id, ev.occurrence_id)}
              to={buildHref(ev)}
              hidden={hidden}
              // `flex` would beat the hidden attribute, so swap the class too.
              className={`${hidden ? 'hidden' : 'flex'} items-center gap-3 rounded-2xl border p-2.5 no-underline`}
              style={{
                background: 'var(--va-surface2)',
                borderColor: 'var(--va-line)',
              }}
            >
              <div
                className="relative h-[58px] w-[58px] flex-shrink-0 overflow-hidden rounded-xl text-white"
                style={{ background: ev.poster_url ? '#0E0F13' : grad }}
              >
                {ev.poster_url ? (
                  hidden ? null : <img
                    src={optimizedImageUrl(ev.poster_url, 160)}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(160deg,rgba(0,0,0,0.05),rgba(0,0,0,0.35))',
                    }}
                  />
                )}
                <div
                  className="absolute left-1 top-1 z-[2] flex h-7 w-7 flex-col items-center justify-center rounded-lg border"
                  style={{
                    background: 'rgba(10,11,14,0.78)',
                    borderColor: 'rgba(255,255,255,0.18)',
                    boxShadow: '0 4px 10px -4px rgba(0,0,0,0.6)',
                  }}
                >
                  <span
                    className="text-[12px] font-extrabold leading-none text-white"
                    style={{ fontFamily: 'var(--va-display)' }}
                  >
                    {dp.day}
                  </span>
                  <span
                    className="mt-px text-[6.5px] font-bold uppercase tracking-[0.1em]"
                    style={{ color: 'var(--va-ink-gold)' }}
                  >
                    {dp.mon}
                  </span>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <div
                  className="truncate text-[14.5px] font-bold leading-tight"
                  style={{ color: 'var(--va-text)' }}
                >
                  {ev.name}
                </div>
                {mounted ? <RowLines course={ev.course} today={todayKey} inkInherit /> : null}
                <div
                  className="mt-0.5 text-[12px]"
                  style={{ color: 'var(--va-text3)' }}
                >
                  {mounted ? countdown(ev.instance_start) : '\u00a0'}
                </div>
              </div>
              <ChevronRight
                className="h-[18px] w-[18px] flex-shrink-0"
                style={{ color: 'var(--va-text3)' }}
              />
            </Link>
          );
        })}
      </div>
      {events.length > 3 && !showAll ? (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="mt-3 flex h-[46px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[13px] border text-[14px] font-bold"
          style={{
            background: 'var(--va-surface2)',
            borderColor: 'var(--va-line)',
            color: 'var(--va-text)',
          }}
          aria-label={`See all events at ${venueName}`}
        >
          See all events at this venue
          <ChevronRight className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}

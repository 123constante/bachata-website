import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSearchResults, type SearchResultEvent } from '@/hooks/useSearchResults';
import { FAVORITE_STYLE_OPTIONS } from '@/components/profile/dancerConstants';
import { optimizedImageUrl } from '@/lib/imageCdn';
import { cityFromSlug, eventResultSubtitle } from '@/lib/searchEventSubtitle';
import {
  BROWSE_TILES, EMPTY_EXPLORE, LEVEL_SEGMENTS, RESULTS_CAP, RESULTS_PAGE, TYPE_TILES, WHEN_CHIPS,
  eventHref, groupByDay, hasAnyLevel, pillsFor, removePill, resultsHeading, showButton, toSearchOpts,
  toggleStyle, toggleType, type ExploreState,
} from './exploreFilters';

// Explore filters page + results page (flags.searchExplore, phones only).
// Values copied from the locked prototype docs/design/search-prototype-v6.html.md
// (.fp .sec .seg .tl .rowc/.pl .city .brw .sfoot .chips .day .g .empty).

const DEBOUNCE_MS = 300;
const GRADIENTS = [
  'linear-gradient(135deg,#b3202f,#4a1530)',
  'linear-gradient(135deg,#6b1b8a,#1c1030)',
  'linear-gradient(135deg,#1f6f8b,#0e2a3a)',
  'linear-gradient(135deg,#8a5a1b,#2a1a08)',
  'linear-gradient(135deg,#2f5a1c,#101c0a)',
];

const SEC = 'mb-[6px] mt-[12px] text-[12px] font-extrabold uppercase tracking-[.07em] text-[#b4bbc6]';
const PL = 'h-[40px] rounded-full border px-[14px] text-[14px] font-semibold';
const PL_OFF = 'border-[#ffffff1f] text-[#f5f0fa]';
const PL_ON = 'border-[#ffa800] bg-[#ffa800] text-[#1a1200]';
const TILE = 'flex h-[66px] flex-col items-center justify-center gap-[4px] rounded-[12px] border';
const TILE_OFF = 'border-[#ffffff1f] bg-[#141a22] text-[#f5f0fa]';
const H2 = 'text-[24px] font-extrabold leading-[1.15] tracking-[-.01em] text-[#f5f0fa]';

export type ExploreView = 'filters' | 'results';

export interface ExplorePanelProps {
  citySlug: string | null;
  view: ExploreView;
  onShowResults: () => void;
  /** Navigate to a result or a Browse page (the overlay closes itself). */
  onNavigate: (to: string, ev?: { event: SearchResultEvent; position: number; query: string }) => void;
  className?: string;
}

export function ExplorePanel({ citySlug, view, onShowResults, onNavigate, className }: ExplorePanelProps) {
  const [picks, setPicks] = useState<ExploreState>(EMPTY_EXPLORE);
  const [debounced, setDebounced] = useState<ExploreState>(EMPTY_EXPLORE);
  const [limit, setLimit] = useState(RESULTS_PAGE);

  useEffect(() => {
    if (debounced === picks) return;
    const t = setTimeout(() => setDebounced(picks), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [picks, debounced]);

  // Probe: no filters, current city. Same key as the count with no picks, so one request.
  const probe = useSearchResults('', citySlug, toSearchOpts(EMPTY_EXPLORE));
  const count = useSearchResults('', citySlug, toSearchOpts(debounced));
  // On the filters page this is the count query again (same key, no extra request).
  const results = useSearchResults('', citySlug, view === 'results' ? toSearchOpts(picks, new Date(), limit) : toSearchOpts(debounced));

  const showLevel = hasAnyLevel(probe.data?.events);
  const pending = debounced !== picks;
  const status = pending || count.isLoading ? 'loading' : count.isError ? 'error' : 'ready';
  const btn = showButton(status, count.data?.event_count ?? 0);
  const pills = useMemo(() => pillsFor(picks), [picks]);

  const reset = () => { setPicks(EMPTY_EXPLORE); setLimit(RESULTS_PAGE); };
  const change = (next: ExploreState) => { setPicks(next); setLimit(RESULTS_PAGE); };

  if (view === 'results') {
    const total = results.data?.event_count ?? 0;
    const events = results.data?.events ?? [];
    const groups = groupByDay(events);
    const query = pills.map((p) => p.label).join(', ') || 'explore';
    let position = 0;
    return (
      <div className={cn('flex flex-col bg-[#1c2430] text-[#f5f0fa]', className)} data-testid="explore-results">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[30px]">
          <h2 className={cn(H2, 'mx-[12px] mb-[4px] mt-[14px]')}>{results.isLoading ? 'Events' : resultsHeading(total)}</h2>
          {pills.length > 0 ? (
            <div className="flex gap-[8px] overflow-x-auto px-[12px] py-[6px] [scrollbar-width:none]">
              {pills.map((p) => (
                <button key={p.id} type="button" onClick={() => change(removePill(picks, p.id))} aria-label={`Remove ${p.label}`}
                  className="inline-flex h-[34px] flex-none items-center gap-[6px] whitespace-nowrap rounded-full border border-[#ffa800] bg-[#ffa800] px-[13px] text-[13px] font-bold text-[#1a1200]">
                  {p.label} <X className="h-[14px] w-[14px]" aria-hidden="true" />
                </button>
              ))}
            </div>
          ) : null}
          {results.isError ? (
            <div className="px-[20px] py-[28px] text-center text-[14px] text-[#b4bbc6]" role="alert">
              <b className="mb-[4px] block text-[16px] text-[#f5f0fa]">Could not load events</b>
              Check your connection and try again.<br />
              <button type="button" onClick={() => void results.refetch()} className="mt-[12px] h-[40px] rounded-full border border-[#ffa80088] px-[18px] font-bold text-[#ffa800]">Retry</button>
            </div>
          ) : results.isLoading ? (
            <p className="px-[12px] py-[12px] text-[14px] text-[#b4bbc6]">Loading events&hellip;</p>
          ) : events.length === 0 ? (
            <div className="px-[20px] py-[28px] text-center text-[14px] text-[#b4bbc6]">
              <b className="mb-[4px] block text-[16px] text-[#f5f0fa]">No events match</b>
              Try removing a filter.<br />
              <button type="button" onClick={reset} className="mt-[12px] h-[40px] rounded-full border border-[#ffa80088] px-[18px] font-bold text-[#ffa800]">Reset filters</button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-[8px] gap-y-[10px] px-[12px] pb-[8px]" data-testid="explore-grid">
              {groups.map((g, gi) => (
                <div key={`${g.key}:${gi}`} className="contents">
                  <div className="col-span-2 px-[2px] pt-[8px] text-[12px] font-extrabold uppercase tracking-[.07em] text-[#ffa800]">
                    {g.label}{g.sub ? <span className="ml-[6px] font-semibold normal-case tracking-[.02em] text-[#b4bbc6]">{g.sub}</span> : null}
                  </div>
                  {g.events.map((e) => {
                    const pos = ++position;
                    return (
                      <button key={e.id} type="button" onClick={() => onNavigate(eventHref(e), { event: e, position: pos, query })}
                        className="block w-full overflow-hidden rounded-[12px] border border-[#ffa80040] bg-[#141a22] text-left active:opacity-75">
                        <div className="relative aspect-[4/3]" style={{ background: GRADIENTS[(e.name.length + pos) % GRADIENTS.length] }}>
                          {e.poster_url ? <img src={optimizedImageUrl(e.poster_url, 400)} alt="" loading="lazy" onError={(ev) => { ev.currentTarget.style.display = 'none'; }} className="absolute inset-0 h-full w-full object-cover" /> : null}
                        </div>
                        <p className="m-0 px-[9px] pb-[9px] pt-[7px] text-[14px] font-bold leading-[1.25]">
                          {e.name}
                          <small className="mt-[2px] block text-[12px] font-medium text-[#b4bbc6]">{eventResultSubtitle(e)}</small>
                        </p>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
          {!results.isError && events.length > 0 && total > events.length ? (
            limit < RESULTS_CAP ? (
              <div className="px-[12px] py-[8px] text-center">
                <button type="button" onClick={() => setLimit((l) => Math.min(RESULTS_CAP, l + RESULTS_PAGE))} className="h-[40px] rounded-full border border-[#ffa80088] px-[18px] text-[14px] font-bold text-[#ffa800]">Show more</button>
              </div>
            ) : (
              <p className="px-[12px] py-[8px] text-center text-[13px] text-[#b4bbc6]">Showing the first {events.length}</p>
            )
          ) : null}
        </div>
      </div>
    );
  }

  const cityName = picks.allCities ? 'All cities' : (cityFromSlug(citySlug) ?? 'All cities');

  return (
    <div className={cn('flex flex-col bg-[#1c2430] text-[#f5f0fa]', className)} data-testid="explore-filters">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[16px] pb-[12px]">
        <h2 className={cn(H2, 'mt-[14px]')}>Explore</h2>

        {showLevel ? (
          <>
            <div className={SEC}>Level</div>
            <div className="flex rounded-full border border-[#ffffff1f] bg-[#141a22] p-[3px]" role="group" aria-label="Level">
              {LEVEL_SEGMENTS.map((l) => (
                <button key={l.value} type="button" aria-pressed={picks.level === l.value} onClick={() => change({ ...picks, level: l.value })}
                  className={cn('flex-1 rounded-full py-[9px] text-center text-[13px] font-bold', picks.level === l.value ? 'bg-[#ffffff1c] text-[#f5f0fa]' : 'text-[#b4bbc6]')}>
                  {l.label}
                </button>
              ))}
            </div>
          </>
        ) : null}

        <div className={SEC}>Type</div>
        <div className="grid grid-cols-3 gap-[8px]">
          {TYPE_TILES.map((t) => {
            const on = picks[t.axis].includes(t.token);
            return (
              <button key={t.token} type="button" aria-pressed={on} onClick={() => change(toggleType(picks, t.token))} className={cn(TILE, on ? PL_ON : TILE_OFF)}>
                <span className="text-[24px] leading-none" aria-hidden="true">{t.emoji}</span>
                <b className="text-[11px]">{t.label}</b>
              </button>
            );
          })}
        </div>

        <div className={SEC}>Style</div>
        <div className="flex flex-wrap gap-[8px]">
          {FAVORITE_STYLE_OPTIONS.map((s) => {
            const on = picks.styles.includes(s);
            return <button key={s} type="button" aria-pressed={on} onClick={() => change(toggleStyle(picks, s))} className={cn(PL, on ? PL_ON : PL_OFF)}>{s}</button>;
          })}
        </div>

        <div className={SEC}>When</div>
        <div className="flex flex-wrap gap-[8px]">
          {WHEN_CHIPS.map((w) => (
            <button key={w.value} type="button" aria-pressed={picks.when === w.value} onClick={() => change({ ...picks, when: w.value, dateFrom: null, dateTo: null })} className={cn(PL, picks.when === w.value ? PL_ON : PL_OFF)}>{w.label}</button>
          ))}
          <button type="button" aria-pressed={picks.when === 'dates'} onClick={() => change({ ...picks, when: 'dates' })} className={cn(PL, picks.when === 'dates' ? PL_ON : PL_OFF)}>Pick dates&hellip;</button>
        </div>
        {picks.when === 'dates' ? (
          // The same two native date fields as the /search Filters drawer.
          <div className="mt-[8px] flex gap-[8px]">
            <label className="flex-1 text-[12px] text-[#b4bbc6]">From
              <input type="date" value={picks.dateFrom ?? ''} onChange={(e) => change({ ...picks, dateFrom: e.target.value || null })} className="mt-[4px] w-full rounded-[12px] border border-[#ffffff1f] bg-[#141a22] px-[8px] py-[8px] text-[14px] text-[#f5f0fa]" />
            </label>
            <label className="flex-1 text-[12px] text-[#b4bbc6]">To
              <input type="date" value={picks.dateTo ?? ''} onChange={(e) => change({ ...picks, dateTo: e.target.value || null })} className="mt-[4px] w-full rounded-[12px] border border-[#ffffff1f] bg-[#141a22] px-[8px] py-[8px] text-[14px] text-[#f5f0fa]" />
            </label>
          </div>
        ) : null}

        <div className={SEC}>City</div>
        <button type="button" onClick={() => change({ ...picks, allCities: !picks.allCities })} aria-label={`City: ${cityName}. Change`}
          className="flex w-full items-center justify-between rounded-[12px] border border-[#ffffff1f] px-[14px] py-[12px] text-[14px] font-semibold">
          {cityName}<span className="text-[13px] text-[#ffa800]">Change</span>
        </button>

        <div className={SEC}>Browse</div>
        <div className="grid grid-cols-3 gap-[8px]">
          {BROWSE_TILES.map((b) => (
            <a key={b.to} href={b.to} onClick={(e) => { e.preventDefault(); onNavigate(b.to); }} className={cn(TILE, TILE_OFF)}>
              <span className="text-[22px] leading-none" aria-hidden="true">{b.emoji}</span>
              <b className="text-[10.5px]">{b.label}</b>
            </a>
          ))}
        </div>
      </div>

      <div className="flex-none border-t border-[#ffffff1f] px-[16px] pb-[calc(16px+env(safe-area-inset-bottom))] pt-[12px]">
        {btn.reason ? <p className="mb-[8px] text-center text-[13px] text-[#b4bbc6]" data-testid="explore-reason">{btn.reason}</p> : null}
        <div className="flex gap-[10px]">
          <button type="button" onClick={reset} className="h-[48px] flex-[0_0_32%] rounded-[12px] border border-[#ffffff1f] text-[14px]">Reset</button>
          <button type="button" onClick={onShowResults} disabled={btn.disabled} data-testid="explore-go"
            className="h-[48px] flex-1 rounded-[12px] bg-[#ffa800] text-[15px] font-extrabold text-[#1a1200] disabled:opacity-50">
            {btn.label}
          </button>
        </div>
      </div>
    </div>
  );
}

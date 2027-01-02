// Festival Map -- shared "All Events" list body for both the mobile sheet and
// the desktop rail, so the today-emphasis treatment stays in sync across
// surfaces. Festivals in other cities show only for a picked day or a search.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigation } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PAGE_SCROLL_MQ, type UseMapListResult } from '../useMapList';
import {
  windowGroups,
  INITIAL_FEED_DAYS,
  FEED_DAYS_CHUNK,
} from '../mapListDerivations';
import { distanceMiles, type MapEvent } from '../mapTypes';
import { dayWord, feedGroups } from '../pickedDay';
import { DateSheet } from '../DateSheet';
import { addDaysToKey } from '@/lib/londonDate';
import { EventRow, EmptyState, ListSkeleton, RetryNotice } from './cards';
import { useListImpressions } from '@/lib/listImpressions';
import { focusRing } from './controls';
import { resolvePageCity } from '@/lib/pageCity';
import EmptyCityNote from '@/components/listing/LazyEmptyCityNote';
import { flags } from '@/lib/featureFlags';
import { recordHomeTap } from '@/lib/homeTaps';
import { HomeChipRow } from '@/modules/home-polish/HomeChipRow';
import { PosterRow, type PosterSel } from '@/modules/home-polish/PosterRow';
import {
  FAR_MI,
  matchesCats,
  readNearestPref,
  writeNearestPref,
  locationAlreadyGranted,
  type ChipCat,
} from '@/modules/home-polish/chips';

/** Computer only (index.css): the big day number beside that day's rows. */
function BigDate({ day, today, tomorrow, count }: { day: string; today: string; tomorrow: string; count: number }) {
  // The undated group has key '' (groupByDate): say so rather than "NaN".
  if (!day) return <div className="hm-bigdate" aria-hidden="true">Date TBC</div>;
  const d = new Date(`${day}T12:00:00`);
  const part = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('en-GB', o);
  const near = day === today ? 'Today' : day === tomorrow ? 'Tomorrow' : null;
  return (
    <div className="hm-bigdate" aria-hidden="true">
      <div className="hm-bigdate-w">{near ?? part({ weekday: 'short' })}</div>
      <div className="hm-bigdate-n">{d.getDate()}</div>
      <div>{near ? part({ weekday: 'short' }) : part({ month: 'short' })}</div>
      <div className="hm-bigdate-c">{count} {count === 1 ? 'event' : 'events'}</div>
    </div>
  );
}

/** Date-group header. Today's group is dominant (amber TODAY pill + foreground
 *  label + amber rule/count); every later day is muted, so the eye lands on
 *  tonight first and future dates read as "scroll down for more". */
function GroupHeader({
  label,
  count,
  isToday,
  isTomorrow,
  sticky,
}: {
  label: string;
  count: number;
  isToday: boolean;
  isTomorrow?: boolean;
  sticky?: boolean;
}) {
  // Opaque bg + sticky so the day label pins to the top of the long scroll and
  // the user never loses which day they're scanning. Rows below are transparent
  // over the same bg, so nothing bleeds through while it's stuck.
  const base = cn(
    'flex items-center gap-2 px-1 pb-1.5 pt-1',
    // Opaque bg + a pseudo strip directly above it so the sticky header covers
    // the feed's top padding / inter-group gap (no previous row peeks through).
    // The colour is the SHELL's (#11121a), not --background (pure black): the feed
    // has no background of its own and shows .home-map-fill through, so a
    // bg-background header would stick out as a black band against it.
    sticky &&
      "sticky top-0 z-10 bg-[#11121a] before:absolute before:inset-x-0 before:bottom-full before:h-3 before:bg-[#11121a] before:content-['']",
  );
  if (flags.homeFeedLook) {
    // homeFeedLook: poster day header, big word + date + count on ONE baseline.
    return (
      <header className={cn('flex items-baseline gap-2 px-1 pb-1.5 pt-1', sticky && "hm-look-sticky sticky top-0 z-10 before:absolute before:inset-x-0 before:bottom-full before:h-3 before:content-['']")}>
        {isToday ? (
          <span className="hm-look-day shrink-0 text-[34px] tracking-[.03em] text-[hsl(var(--hm-look-amber))]">Today</span>
        ) : isTomorrow ? (
          <span className="hm-look-day shrink-0 text-[min(26px,7vw)] tracking-[.03em] text-[hsl(var(--hm-look-dim))]">Tomorrow</span>
        ) : null}
        <span className="truncate text-[13px] font-bold text-[hsl(var(--hm-look-dim))]">{isToday || isTomorrow ? label.replace(/^(\w{3})\w*(,? \d+ \w{3})\w*/, '$1$2') : label}</span>
        <span className="ml-auto shrink-0 text-[13px] font-extrabold tabular-nums text-[hsl(var(--hm-look-amber))]">{count} {count === 1 ? 'event' : 'events'}</span>
      </header>
    );
  }
  if (isToday) {
    return (
      <header className={base}>
        <span className="shrink-0 rounded-md bg-primary px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-primary-foreground">
          Today
        </span>
        <span className="truncate text-xs font-bold text-foreground">{label}</span>
        <span className="h-px flex-1 bg-primary/30" />
        <span className="shrink-0 text-[11px] font-extrabold tabular-nums text-primary">{count} {count === 1 ? 'event' : 'events'}</span>
      </header>
    );
  }
  return (
    <header className={base}>
      {isTomorrow && (
        <span className="shrink-0 rounded-md border border-border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
          Tomorrow
        </span>
      )}
      <span className="truncate text-xs font-bold text-muted-foreground">{label}</span>
      <span className="h-px flex-1 bg-border" />
      <span className="shrink-0 text-[10px] font-bold text-muted-foreground">{count} {count === 1 ? 'event' : 'events'}</span>
    </header>
  );
}

/** Discreet prompt to share location on the default view, so granting it pays
 *  off here (rows gain a distance chip) and the feature is discoverable without
 *  digging into the Tonight tab or the unlabelled map compass. Shown only while
 *  the request hasn't been made; once granted/denied it gives way to distances. */
function LocationStrip({ onUse }: { onUse: () => void }) {
  return (
    <button
      type="button"
      data-home-tap="near_me"
      onClick={onUse}
      className={cn(
        'flex w-full items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2 text-left text-sm font-bold text-primary',
        focusRing,
      )}
    >
      <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>See what&rsquo;s nearest</span>
      <span className="font-semibold text-primary/70">&middot; use my location</span>
    </button>
  );
}

/** The "All Events" body: the filter row, then date-grouped rows, today highlighted. Shared by
 *  mobile + desktop. */
export function AllEventsList({
  state,
  showSearchEmpty,
  stickyHeaders,
  feed = null,
  onRetry,
}: {
  state: UseMapListResult;
  showSearchEmpty?: boolean;
  /** Pin each day's header to the top of the scroll as you pass it. Safe at every
   *  viewport now: the feed is the one scroller and the tabs/heading sit OUTSIDE
   *  it, so a stuck header has nothing to collide with. */
  stickyHeaders?: boolean;
  /** The rows are not here yet, or failed: the filter row stays, the list says so. */
  feed?: 'loading' | 'error' | null;
  onRetry?: () => void;
}) {
  // NOT todayStr(): this list server-renders, and a render-time clock read would
  // let the client derive a different "today" from hour-old cached HTML and
  // discard the server tree. state.today is pinned to the server's day for the
  // first render, then rolls over (see useMapList / homeClock).
  const today = state.today;
  const trackImpression = useListImpressions('home');
  // Home tap counter: onSelect fires only for the row link, never the row's stamp toggle.
  const { fromCard } = state;
  const openRow = useCallback(
    (occurrenceId: string) => {
      recordHomeTap('event_row');
      fromCard(occurrenceId);
    },
    [fromCard],
  );
  const [nearest, setNearestRaw] = useState(false);
  const coords = state.geo.coords;
  // homePolish: Party/Class/Fest filters (multi) + a remembered Nearest preference.
  const polish = flags.homePolish;
  // The word row (All, Pick date, Near me, Festivals) replaces the chip row; home needs all three flags for it.
  const look = polish && flags.homeFeedLook && flags.homeOneRow;
  const { pickedDay: day, setPickedDay: setDay } = state;
  const [sheet, setSheet] = useState(false);
  const [cats, setCats] = useState<ReadonlySet<ChipCat>>(() => new Set());
  const toggleCat = (c: ChipCat) =>
    setCats((prev) => {
      const next = new Set(prev);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return next;
    });
  const setNearest = (on: boolean) => {
    setNearestRaw(on);
    if (polish) writeNearestPref(on);
  };
  // Restore Nearest only if the browser ALREADY says granted -- never an auto-prompt.
  // In an effect (post-hydration): the server and first client render both start at false.
  const geoRequest = state.geo.request;
  const geoStatusRef = useRef(state.geo.status);
  geoStatusRef.current = state.geo.status;
  const dayRef = useRef(day);
  useEffect(() => {
    dayRef.current = day;
  }, [day]);
  useEffect(() => {
    if (!polish || !readNearestPref()) return;
    let live = true;
    void locationAlreadyGranted().then((ok) => {
      // A day in the address wins: one word at a time.
      if (!live || !ok || dayRef.current) return;
      setNearestRaw(true);
      // Cached coordinates already restored a fix: do not force a fresh one.
      if (geoStatusRef.current === 'idle') geoRequest();
    });
    return () => {
      live = false;
    };
    // Mount-only on purpose: a restore, not a subscription.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const tomorrow = addDaysToKey(today, 1);
  // Memoised: feedGroups (partitionRemote -> localFeedGroups) is real work
  // over the whole feed (up to ~380 rows), and this component re-renders on
  // every hover/selection change. state.listEvents is already identity-stable
  // (only changes when the query result changes), so keying on it here skips
  // the chain on every hover-driven render.
  const citySlug = state.citySlug ?? null;
  const city = useMemo(() => resolvePageCity(citySlug), [citySlug]);
  const everywhere = !!day || !!state.q;
  const groups = useMemo(
    () => feedGroups(state.listEvents, { citySlug, everywhere, today, keep: polish && cats.size > 0 ? (e: MapEvent) => matchesCats(e, cats) : undefined }),
    [state.listEvents, citySlug, everywhere, today, polish, cats],
  );

  // Windowed SSR (see mapListDerivations.INITIAL_FEED_DAYS). The server and the
  // client's FIRST render must agree exactly or React #421 blanks the page, so the
  // window starts at the same constant on both and only ever grows in the effect
  // below (post-hydration). Searching shows every match: q is '' on the server and
  // first client render, so this stays hydration-identical -- a query is only ever
  // set by a keystroke, long after hydration.
  const searching = state.q.trim().length > 0;
  const [visibleDays, setVisibleDays] = useState(INITIAL_FEED_DAYS);
  // Memoised so the sort below has a stable input to key on: windowGroups
  // slices, i.e. returns a fresh array every call.
  const { visible: shownGroups, hasMore } = useMemo(
    () =>
      searching
        ? { visible: groups, hasMore: false }
        : windowGroups(groups, visibleDays),
    [searching, groups, visibleDays],
  );

  // Grow the window when the reader reaches the end of it. Below 1024 the
  // IntersectionObserver is rooted on the FEED scroller (state.listRef): the feed is
  // an overflow-y-auto container, so a viewport-rooted observer would never fire for
  // a sentinel nested inside it. From 1024 the page scrolls instead, so the root is
  // the viewport (null). Re-armed on crossing 1024 and on each expansion, and torn
  // down once every day-group is shown (hasMore false).
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (searching || !hasMore) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const mq = window.matchMedia?.(PAGE_SCROLL_MQ);
    let io: IntersectionObserver;
    const arm = () => {
      io?.disconnect();
      io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setVisibleDays((v) => v + FEED_DAYS_CHUNK);
          }
        },
        { root: mq?.matches ? null : state.listRef.current ?? null, rootMargin: '600px 0px' },
      );
      io.observe(node);
    };
    arm();
    mq?.addEventListener('change', arm);
    return () => {
      mq?.removeEventListener('change', arm);
      io.disconnect();
    };
  }, [searching, hasMore, visibleDays, state.listRef]);
  // When located, optionally re-order each day's rows nearest-first -- kept
  // WITHIN the day so the date timeline is preserved (not a global distance sort).
  //
  // Memoised, and each row's distance is computed ONCE up front rather than
  // twice per comparison: this ran a pair of haversines per compare, for every
  // visible group, on every render -- including the hover-driven re-renders the
  // memos above exist to make cheap.
  //
  // Distances for the rows actually on screen. Keyed on the VISIBLE window, not
  // on the whole local set: only the first INITIAL_FEED_DAYS of day-groups
  // render up front (~25-30 rows of ~380), so haversining everything meant ~92%
  // of the work was for rows nobody had scrolled to yet -- on the first render
  // after coords resolve, which is exactly the path this module tries to keep
  // cheap.
  const distances = useMemo(() => {
    const m = new Map<string, number | null>();
    if (!coords) return m;
    for (const g of shownGroups) {
      for (const e of g.items) m.set(e.occurrence_id, distanceMiles(e, coords));
    }
    return m;
  }, [shownGroups, coords]);

  // Whether "Nearest" could actually reorder anything. Holding coords is not
  // enough: a feed can be entirely coordless (every remote festival is, and a
  // local feed can be), in which case the comparator returns 0 for every pair
  // and the control renders inert -- the dead-sort-control defect an earlier
  // review round already flagged on this component.
  const hasDistances = useMemo(
    () => [...distances.values()].some((mi) => mi != null),
    [distances],
  );

  // The rows each group renders, nearest-first when asked, each carrying the
  // distance its chip needs so EventRow does not recompute the same haversine.
  //
  // Deliberately NOT cached across renders. A per-group-key cache lived here
  // briefly and was wrong twice over: it validated only on the group's items
  // identity, so flipping Nearest/Time -- which changes neither the groups nor
  // their rows -- hit the cache and returned the previous order, making the sort
  // control silently inert; and it wrote to a ref during the render phase, which
  // React can populate from an abandoned concurrent render. It was optimising
  // scroll-expansion work whose cost never showed above the measurement noise on
  // this feed, so the correct trade is to not have it.
  // homePolish: when even the NEAREST row is over ~60 mi away, say so and keep date order.
  const far = useMemo(() => {
    if (!polish || !nearest || !hasDistances) return false;
    let min = Infinity;
    for (const mi of distances.values()) if (mi != null && mi < min) min = mi;
    return min > FAR_MI;
  }, [polish, nearest, hasDistances, distances]);

  const orderedGroups = useMemo(
    () =>
      shownGroups.map((g) => {
        const items = g.items.map((e) => ({ e, mi: distances.get(e.occurrence_id) ?? null }));
        if (nearest && coords && !far) {
          items.sort((a, b) => {
            if (a.mi == null && b.mi == null) return 0;
            if (a.mi == null) return 1;
            if (b.mi == null) return -1;
            return a.mi - b.mi;
          });
        }
        return { ...g, items };
      }),
    [shownGroups, nearest, coords, distances, far],
  );

  // A new city with nothing of its own: say so with an action (owner: "Coming soon" + "Tell us").
  const cityNote = !city.isLondon && groups.length === 0 && !state.q && !day ? (
    <EmptyCityNote cityName={city.name} citySlug={city.slug} />
  ) : null;
  const posterSel: PosterSel = day ? 'date' : nearest ? 'near' : 'all';
  // Shuffle (homeFeedLook): rows slide out (~0.2s), the filter applies, rows slide in staggered (CSS, keyed on posterSel).
  // Skipped under prefers-reduced-motion. The location request is never delayed.
  const [leaving, setLeaving] = useState(false);
  const leaveTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);
  const applyAfterOut = (apply: () => void) => {
    const still = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.clearTimeout(leaveTimer.current);
    if (still) {
      apply();
      return;
    }
    setLeaving(true);
    leaveTimer.current = window.setTimeout(() => {
      apply();
      setLeaving(false);
    }, 200);
  };
  const onPosterSelect = (next: PosterSel) => {
    if (next === 'date') {
      setSheet(true);
      return;
    }
    if (next === 'near') {
      recordHomeTap('near_me');
      // Location is asked for ONLY on this tap (a no-op if already granted / in flight).
      if (state.geo.status !== 'granted' && state.geo.status !== 'loading') state.geo.request();
      applyAfterOut(() => {
        setDay(null);
        setNearest(true);
      });
      return;
    }
    if (state.geo.status === 'loading') state.geo.clear();
    applyAfterOut(() => {
      setNearest(false);
      if (day) setDay(null);
    });
  };
  // A picked date clears Near me, and a location request still in flight with it.
  const onPickDay = (d: string) => {
    recordHomeTap('date_picked');
    window.clearTimeout(leaveTimer.current);
    setLeaving(false);
    if (state.geo.status === 'loading') state.geo.clear();
    setNearest(false);
    setDay(d);
    setSheet(false);
  };
  const chipRow = look ? (
    <>
      <PosterRow geo={state.geo} sel={posterSel} onSelect={onPosterSelect} dayLabel={day ? dayWord(day) : null} />
      {sheet && (
        <DateSheet
          days={state.allDays}
          today={today}
          picked={day}
          feed={feed}
          onRetry={onRetry}
          onClose={() => setSheet(false)}
          onPick={onPickDay}
        />
      )}
    </>
  ) : polish ? (
    <HomeChipRow
      geo={state.geo}
      nearest={nearest}
      onNearest={(on) => {
        if (on) recordHomeTap('near_me');
        setNearest(on);
      }}
      cats={cats}
      onToggleCat={toggleCat}
    />
  ) : null;
  if (feed) {
    return (
      <div className="space-y-3">
        {chipRow}
        {feed === 'error' ? <RetryNotice onRetry={onRetry} /> : <ListSkeleton />}
      </div>
    );
  }
  if (cats.size > 0 && groups.length === 0) {
    return (
      <div className="space-y-3">
        {chipRow}
        <EmptyState>
          No events match these filters.{' '}
          <button
            type="button"
            onClick={() => setCats(new Set())}
            className={cn('inline-flex min-h-[44px] items-center font-bold text-primary underline', focusRing)}
          >
            Clear filters
          </button>
        </EmptyState>
      </div>
    );
  }
  if (groups.length === 0) {
    return (
      <div className="space-y-3">
        {chipRow}
        {cityNote ?? (
          <EmptyState>
            {state.q && showSearchEmpty ? 'No events match your search.' : day ? `Nothing on ${dayWord(day)}` : 'Nothing on right now.'}
            {day && (
              <button type="button" onClick={() => setDay(null)} className={cn('inline-flex min-h-[44px] items-center px-2 font-bold text-primary underline', focusRing)}>
                {state.q ? 'Search all dates' : 'Show all dates'}
              </button>
            )}
          </EmptyState>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {chipRow}
      {far && (
        <div role="status" className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-1 text-sm text-muted-foreground">
          <span>These events are far from you.</span>
          <button type="button" onClick={() => setNearest(false)} className={cn('inline-flex min-h-[44px] items-center font-bold text-primary underline', focusRing)}>
            Clear
          </button>
        </div>
      )}
      {flags.nearMe && polish && nearest && coords && !hasDistances && (
        <div role="status" className="rounded-xl border border-border px-3 py-2 text-sm text-muted-foreground">
          No events with a place on the map to measure from here yet. The chip still works as events are added.
        </div>
      )}
      {!polish && state.geo.status === 'idle' && <LocationStrip onUse={state.geo.request} />}
      {!polish && coords && hasDistances && (
        <div className="flex items-center justify-end gap-1.5 text-[11px] font-bold">
          <span className="text-muted-foreground">Sort</span>
          <div className="inline-flex overflow-hidden rounded-full border border-border">
            <button
              type="button"
              aria-pressed={!nearest}
              onClick={() => setNearest(false)}
              className={cn('px-2.5 py-1', !nearest ? 'bg-primary text-primary-foreground' : 'text-muted-foreground', focusRing)}
            >
              Time
            </button>
            <button
              type="button"
              aria-pressed={nearest}
              onClick={() => setNearest(true)}
              className={cn('px-2.5 py-1', nearest ? 'bg-primary text-primary-foreground' : 'text-muted-foreground', focusRing)}
            >
              Nearest
            </button>
          </div>
        </div>
      )}
      <div key={look ? day ?? posterSel : 'static'} className={cn(look && 'hm-shuffle', look && leaving && 'is-leaving', 'space-y-3')} data-shuffle={look ? posterSel : undefined}>
      {orderedGroups.map((g) => (
        <section key={g.key} className="hm-daygroup">
          <BigDate day={g.key} today={today} tomorrow={tomorrow} count={g.items.filter((i) => !i.e.is_cancelled).length} />
          <GroupHeader label={g.label} count={g.items.filter((i) => !i.e.is_cancelled).length} isToday={g.key === today} isTomorrow={g.key === tomorrow} sticky={stickyHeaders} />
          <div className="space-y-1">
            {g.items.map(({ e, mi }) => (
              <EventRow
                key={e.occurrence_id}
                event={e}
                trackRef={trackImpression(e.event_id, g.key)}
                selected={state.selected === e.occurrence_id}
                onSelect={openRow}
                onHover={state.setHovered}
                showFreshness
                today={today}
                distanceMi={mi}
              />
            ))}
          </div>
        </section>
      ))}
      </div>
      {hasMore && <div ref={sentinelRef} aria-hidden="true" className="h-px w-full" />}
    </div>
  );
}

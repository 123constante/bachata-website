import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { useAuth } from '@/hooks/useAuth';
import { LEVEL_OPTIONS, MY_LEVELS_KEY, isProfileIncompleteError, type SeriesLevel } from '@/hooks/useSeriesLevelRating';
import { addDaysToKey, londonDayRangeUtc, londonTodayKey } from '@/lib/londonDate';
import { useMyDancerEdit } from '../../api/useMyDancerEdit';
import { useViewOnly } from '../../gate/viewOnly';
import { useFinishHref } from '../../shell/profileSheet';
import { HELD_RATINGS_KEY, RATE_PANEL_ENABLED, heldRatingsFor, holdRating } from './heldRatings';
import { RatePanel } from './RatePanel';
import './rateList.css';

export const MAX_WEEKS = 4;
const EDIT_CITY = '/app/me/edit?focus=city';
const OWN_EVENT = 'organisers cannot rate their own event';

type EventRow = { id: string; name: string };
type Msg = 'saved' | 'held' | 'own' | 'fail';
type RowState = { saving: boolean; msg: Msg | null };
type Page = { rows: EventRow[]; levels: Record<string, SeriesLevel | null> };

const LEVELS = LEVEL_OPTIONS.map((o) => o.value) as readonly string[];
const asLevel = (v: unknown): SeriesLevel | null => (typeof v === 'string' && LEVELS.includes(v) ? (v as SeriesLevel) : null);

/** A held answer for this series is dropped once a save succeeds, so it can never overwrite it later. */
const dropHeld = (userId: string, seriesId: string) => {
  try {
    const mine = heldRatingsFor(userId).filter((e) => e.seriesId !== seriesId);
    const others = JSON.parse(localStorage.getItem(HELD_RATINGS_KEY) ?? '[]') as Array<{ userId?: string; seriesId?: string }>;
    const keep = others.filter((e) => e.userId !== userId);
    const next = [...keep, ...mine];
    if (next.length === 0) localStorage.removeItem(HELD_RATINGS_KEY);
    else localStorage.setItem(HELD_RATINGS_KEY, JSON.stringify(next));
  } catch {
    /* storage blocked */
  }
};

/** Week `week` (1 = the 7 London days before today): the events, then my level for each. Throws on any failure. */
const loadWeek = async (slug: string, week: number): Promise<Page> => {
  const today = londonTodayKey();
  const first = addDaysToKey(today, -7 * week);
  const { start, end } = { start: londonDayRangeUtc(first, 7).start, end: londonDayRangeUtc(first, 7).end };
  const { data, error } = await supabase.rpc('get_calendar_events_v2', {
    range_start: start.toISOString(),
    range_end: end.toISOString(),
    city_slug_param: slug,
    p_include_past: true,
  });
  if (error) throw error;
  const byId = new Map<string, EventRow>();
  for (const r of data ?? []) {
    if (r.is_cancelled || !r.event_id || byId.has(r.event_id)) continue;
    byId.set(r.event_id, { id: r.event_id, name: r.name ?? '' });
  }
  const rows = [...byId.values()];
  const levels: Page['levels'] = {};
  for (let i = 0; i < rows.length; i += 200) {
    const ids = rows.slice(i, i + 200).map((r) => r.id);
    const res = await rpcLoose('series_my_levels_p5_v1', { p_series_ids: ids });
    const body = res.data as { ok?: boolean; levels?: Record<string, unknown> } | null;
    if (res.error || !body || body.ok !== true || !body.levels) throw new Error('levels_failed');
    for (const [id, lv] of Object.entries(body.levels)) levels[id] = asLevel(lv);
  }
  // Not public: left out.
  return { rows: rows.filter((r) => r.id in levels), levels };
};

const byName = (a: EventRow, b: EventRow) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });

type Props = { hasPast: boolean; onSeePast: () => void };

export const RateList = ({ hasPast, onSeePast }: Props) => {
  const finishHref = useFinishHref();
  const { user } = useAuth();
  const userId = !user || user.is_anonymous ? null : user.id;
  const viewOnly = useViewOnly();
  const profile = useMyDancerEdit();
  const qc = useQueryClient();
  const cityId = profile.data?.based_city_id ?? null;
  const profileKnownIncomplete = profile.data?.complete === false;

  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');
  const [rows, setRows] = useState<EventRow[]>([]);
  const [mine, setMine] = useState<Record<string, SeriesLevel>>({});
  const [weeks, setWeeks] = useState(0);
  const [more, setMore] = useState<'idle' | 'loading' | 'failed'>('idle');
  const [rowState, setRowState] = useState<Record<string, RowState>>({});
  const [reload, setReload] = useState(0);

  const slugRef = useRef<string | null>(null);
  const epoch = useRef(0);
  const liveUser = useRef<string | null>(userId);
  liveUser.current = userId;
  const busy = useRef(new Set<string>());
  const fetchingMore = useRef(false);

  const merge = useCallback((page: Page, uid: string | null) => {
    setRows((prev) => {
      const seen = new Set(prev.map((r) => r.id));
      return [...prev, ...page.rows.filter((r) => !seen.has(r.id))].sort(byName);
    });
    setMine((prev) => {
      const next = { ...prev };
      const held = uid ? heldRatingsFor(uid) : [];
      for (const r of page.rows) {
        const h = held.find((e) => e.seriesId === r.id);
        const lv = h ? h.level : page.levels[r.id];
        if (lv && !next[r.id]) next[r.id] = lv;
      }
      return next;
    });
  }, []);

  // First week, and again for a new person, a new city, or "Try again".
  useEffect(() => {
    const mineEpoch = ++epoch.current;
    busy.current = new Set();
    fetchingMore.current = false;
    setRows([]);
    setMine({});
    setWeeks(0);
    setMore('idle');
    setRowState({});
    if (!userId || !profile.isFetched || !cityId || hasPast) return;
    setStatus('loading');
    void (async () => {
      try {
        const { data, error } = await supabase.from('cities').select('slug').eq('id', cityId).maybeSingle();
        if (error || !data?.slug) throw error ?? new Error('no_city');
        slugRef.current = data.slug;
        const page = await loadWeek(data.slug, 1);
        if (epoch.current !== mineEpoch) return;
        merge(page, userId);
        setWeeks(1);
        setStatus('ready');
      } catch {
        if (epoch.current === mineEpoch) setStatus('error');
      }
    })();
  }, [userId, cityId, profile.isFetched, hasPast, reload, merge]);

  const showMore = async () => {
    const slug = slugRef.current;
    if (fetchingMore.current || !slug || weeks >= MAX_WEEKS) return;
    fetchingMore.current = true;
    const mineEpoch = epoch.current;
    setMore('loading');
    try {
      const page = await loadWeek(slug, weeks + 1);
      if (epoch.current !== mineEpoch) return;
      merge(page, userId);
      setWeeks((w) => w + 1);
      setMore('idle');
    } catch {
      if (epoch.current === mineEpoch) setMore('failed');
    } finally {
      fetchingMore.current = false;
    }
  };

  const tap = async (seriesId: string, level: SeriesLevel) => {
    if (viewOnly || !userId || busy.current.has(seriesId)) return;
    const mineEpoch = epoch.current;
    const setRow = (s: RowState) => {
      if (epoch.current === mineEpoch) setRowState((p) => ({ ...p, [seriesId]: s }));
    };
    const hold = () => {
      holdRating(userId, seriesId, level);
      if (epoch.current === mineEpoch) setMine((p) => ({ ...p, [seriesId]: level }));
      setRow({ saving: false, msg: 'held' });
    };
    if (profileKnownIncomplete) return hold();
    busy.current.add(seriesId);
    setRow({ saving: true, msg: null });
    try {
      const { error } = await supabase.rpc('rate_series_level_p5_v1', { p_series_id: seriesId, p_level: level });
      // A saved answer beats any held one for this person, even if the reply is late.
      if (!error) dropHeld(userId, seriesId);
      // Signed out or another account meanwhile: paint nothing.
      if (epoch.current !== mineEpoch || liveUser.current !== userId) return;
      if (!error) {
        setMine((p) => ({ ...p, [seriesId]: level }));
        setRow({ saving: false, msg: 'saved' });
        void qc.invalidateQueries({ queryKey: ['series-level-summary', seriesId] });
        void qc.invalidateQueries({ queryKey: MY_LEVELS_KEY });
      } else if (isProfileIncompleteError(error)) hold();
      else if ((error.message ?? '').includes(OWN_EVENT)) setRow({ saving: false, msg: 'own' });
      else setRow({ saving: false, msg: 'fail' });
    } catch {
      if (epoch.current === mineEpoch && liveUser.current === userId) setRow({ saving: false, msg: 'fail' });
    } finally {
      if (epoch.current === mineEpoch) busy.current.delete(seriesId);
    }
  };

  const intro = (
    <div className="rl-intro" data-testid="rate-list-intro">
      <h4>Went out lately?</h4>
      <p>Rate the dancing at the events you went to.</p>
      {hasPast && (
        <button type="button" className="rl-btn rl-primary" data-testid="rate-past" onClick={onSeePast}>
          Rate your past events
        </button>
      )}
    </div>
  );

  if (!userId) return null;
  if (hasPast) return <section className="rl" data-testid="rate-list">{intro}</section>;

  let body;
  let panelShown = false;
  if (!profile.isFetched) body = <p className="rl-note" role="status">Loading&hellip;</p>;
  else if (profile.isError && !profile.data)
    body = (
      <div>
        <p className="rl-note rl-bad" role="alert">Couldn&rsquo;t load the events. Please try again.</p>
        <button type="button" className="rl-btn rl-second" data-testid="rate-profile-retry" onClick={() => void profile.refetch()}>Try again</button>
      </div>
    );
  else if (!cityId)
    body = (
      <p className="rl-note" data-testid="rate-no-city">
        Add your city to see events. <Link to={EDIT_CITY} className="rl-link">Add my city</Link>
      </p>
    );
  else if (status === 'loading') body = <p className="rl-note" role="status">Loading&hellip;</p>;
  else if (status === 'error')
    body = (
      <div>
        <p className="rl-note rl-bad" role="alert">Couldn&rsquo;t load the events. Please try again.</p>
        <button type="button" className="rl-btn rl-second" onClick={() => setReload((n) => n + 1)}>Try again</button>
      </div>
    );
  else {
    panelShown = RATE_PANEL_ENABLED;
    body = (
      <>
        {rows.length === 0 && <p className="rl-note" data-testid="rate-empty">No events to rate that week.</p>}
        {RATE_PANEL_ENABLED ? (
          <RatePanel rows={rows} mine={mine} rowState={rowState} tap={tap} weeks={weeks} showMore={showMore} more={more} />
        ) : (
          <ul className="rl-list">
            {rows.map((r) => {
              const st = rowState[r.id];
              const cur = mine[r.id];
              return (
                <li key={r.id} className="rl-row" data-testid="rate-row" data-series={r.id}>
                  <span className="rl-name">{r.name}</span>
                  <div role="radiogroup" aria-label={`Level at ${r.name}`} className="rl-levels">
                    {LEVEL_OPTIONS.map(({ value, label }) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={cur === value}
                        data-level={value}
                        data-testid={`rate-${r.id}-${value}`}
                        disabled={st?.saving === true}
                        onClick={() => void tap(r.id, value)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {st?.msg === 'saved' && <p className="rl-msg">Rated. Tap another to change it.</p>}
                  {st?.msg === 'held' && (
                    <p className="rl-msg" data-testid="rate-held">
                      Finish your profile to rate. Your answer is saved and will be sent when you finish.{' '}
                      <Link to={finishHref} className="rl-link">Finish my profile</Link>
                    </p>
                  )}
                  {st?.msg === 'own' && <p className="rl-msg rl-bad" role="alert">You can&rsquo;t rate your own event.</p>}
                  {st?.msg === 'fail' && <p className="rl-msg rl-bad" role="alert">Couldn&rsquo;t save your answer. Please try again.</p>}
                </li>
              );
            })}
          </ul>
        )}
        {more === 'failed' && <p className="rl-note rl-bad" role="alert">Couldn&rsquo;t load the events. Please try again.</p>}
        {!RATE_PANEL_ENABLED && weeks < MAX_WEEKS && (
          <button type="button" className="rl-btn rl-second" data-testid="rate-more" disabled={more === 'loading'} onClick={() => void showMore()}>
            {more === 'loading' ? <>Loading&hellip;</> : 'Show more events'}
          </button>
        )}
      </>
    );
  }

  return (
    <section className={panelShown ? 'rl rl-panel' : 'rl'} data-testid="rate-list" aria-label="Rate events">
      {!panelShown && intro}
      {body}
    </section>
  );
};

export default RateList;

import { useEffect, useRef, useState } from 'react';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useMyDancerEdit } from '../../api/useMyDancerEdit';
import { dateParts } from './nightsDates';
import { UNREAD_KEY, fetchActiveCities, fetchPartyUnreadBatched } from './partyChatApi';
import { DANCER_GROUP_BOX_ENABLED, NIGHTS_POSTER_CARD_ENABLED, PARTY_WEEK_ENABLED, defaultDay, fetchPartyWeek, joinPartyDate, leavePartyDate, weekMoved } from './partyWeekApi';
import type { PartyDay, PartyWeek } from './partyWeekApi';
import { DANCER_RATE_ENABLED } from './heldRatings';
import PartyPosterCard from './PartyPosterCard';
import PartyQuietRow from './PartyQuietRow';
import { HOME_QUIET_ENABLED } from '../home/homeQuiet';
import type { PosterCityPick } from './partyCardParts';
import './partyWeekPicker.css';

type Props = { where: 'home' | 'nights'; ticketDates?: string[]; startDate?: string | null };

const MONTHS: Record<string, string> = {
  Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', May: 'May', Jun: 'June',
  Jul: 'July', Aug: 'August', Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December',
};
/** "Saturday 5 December". */
const longDate = (key: string): string => {
  const p = dateParts(key);
  return `${p.fullWeekday} ${p.day} ${MONTHS[p.month] ?? p.month}`;
};

const CITIES_KEY = ['party-week-cities'] as const;
/** fetchActiveCities answers [] on error; an empty list means nothing to join, so it is treated as a failure (retry). */
const loadCities = async () => {
  const c = await fetchActiveCities();
  if (!c.length) throw new Error('no cities');
  return c;
};

const Shell = ({ children, gb = false }: { children: React.ReactNode; gb?: boolean }) => (
  <section className="pwk" aria-label="After-party: pick a night" data-testid="party-week">
    {gb ? (
      <>
        <h4>Pre-party or after-party?</h4>
        <p>Pick a day this week</p>
      </>
    ) : (
      <>
        <span className="kick">Pre-party or after-party?</span>
        <h4>Pick a night this week</h4>
      </>
    )}
    {children}
  </section>
);

const NEED = 7;
const CONFETTI_COLOURS = ['#e23b26', '#f0a51e', '#1f7a4d', '#151311'];
const reducedMotion = (): boolean => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const weekdayOf = (d: Date, tz: string): string => new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: tz }).format(d);
/** The chat closes at noon the day AFTER the picked date: "tomorrow" for tonight, else that weekday (from closesAt in London when present). */
const closesWord = (day: PartyDay, today: string): string => {
  if (day.date === today) return 'tomorrow';
  if (day.closesAt) {
    const t = new Date(day.closesAt);
    if (!Number.isNaN(t.getTime())) return weekdayOf(t, 'Europe/London');
  }
  const d = new Date(`${day.date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return weekdayOf(d, 'UTC');
};

const Confetti = () => (
  <div aria-hidden="true" data-testid="party-confetti">
    {Array.from({ length: 36 }, (_, i) => (
      <i
        key={i}
        className="c"
        style={{ background: CONFETTI_COLOURS[i % 4], '--x': `${Math.round(Math.sin(i * 2.4) * 180)}px`, '--y': `${Math.round(((i * 37) % 300) - 220)}px` } as React.CSSProperties}
      />
    ))}
  </div>
);

/** After-party 7-day picker (W1: component only, not mounted). Flag off = nothing, no RPC call. */
const PartyWeekPicker = (props: Props) => (PARTY_WEEK_ENABLED() ? <Picker {...props} /> : null);
export default PartyWeekPicker;

const Picker = ({ where, ticketDates = [], startDate = null }: Props) => {
  const gb = DANCER_GROUP_BOX_ENABLED();
  const poster = NIGHTS_POSTER_CARD_ENABLED();
  const quiet = where === 'home' && HOME_QUIET_ENABLED();
  const [more, setMore] = useState(false);
  const { user } = useAuth();
  const uid = user?.id;
  const qc = useQueryClient();
  const nav = useNavigate();
  const profile = useMyDancerEdit();
  const [sel, setSel] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState<null | 'join' | 'leave'>(null);
  const [err, setErr] = useState<string | null>(null);
  const sending = useRef(false);
  const [burst, setBurst] = useState(false);
  const [pop, setPop] = useState<string | null>(null);
  const seenOpen = useRef(false);
  const burstTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fire = () => {
    if (reducedMotion()) return;
    if (burstTimer.current) clearTimeout(burstTimer.current);
    setBurst(true);
    burstTimer.current = setTimeout(() => setBurst(false), 1400);
  };
  useEffect(() => () => { if (burstTimer.current) clearTimeout(burstTimer.current); }, []);

  const week = useQuery({
    queryKey: ['party-week', user?.id ?? null],
    queryFn: async () => {
      const w = await fetchPartyWeek();
      if (!w) throw new Error('week failed');
      return w;
    },
    enabled: !!user,
    retry: false,
    staleTime: 30_000,
  });
  const w = week.data;
  const openDays = (w?.days ?? []).filter((d, i, all) => d.state === 'open' && d.chatId && all.findIndex((x) => x.chatId === d.chatId) === i);
  const unread = useQueries({
    queries: openDays.map((d) => ({
      queryKey: [...UNREAD_KEY, d.chatId, uid ?? null],
      queryFn: () => fetchPartyUnreadBatched(d.chatId as string),
      retry: false,
      staleTime: 0,
    })),
  });
  const shownDate = w && !w.hidden ? (sel && w.days.some((d) => d.date === sel) ? sel : defaultDay(w, startDate)) : null;
  const day: PartyDay | null = w?.days.find((d) => d.date === shownDate) ?? null;
  const cities = useQuery({ queryKey: CITIES_KEY, queryFn: loadCities, enabled: !!user && (gb || day?.state === 'none'), retry: false, staleTime: 300_000 });

  const shownOpen = gb && day?.state === 'open';
  // First time this mount shows a day in state open: one burst.
  useEffect(() => {
    if (shownOpen && !seenOpen.current) {
      seenOpen.current = true;
      fire();
    }
  }, [shownOpen]);

  if (!user) return null;
  if (week.isPending) {
    return (
      <Shell gb={gb}>
        <div className="days" aria-hidden="true">
          {Array.from({ length: 7 }, (_, i) => <span key={i} className="day ghost" data-testid="party-week-ghost" />)}
        </div>
        <p>Loading this week&hellip;</p>
      </Shell>
    );
  }
  if (week.isError || !w) {
    if (where === 'home') return null;
    return (
      <Shell gb={gb}>
        <p>Could not load this week.</p>
        <button type="button" className="btn ghost" disabled={week.isFetching} onClick={() => void week.refetch()}>Try again</button>
      </Shell>
    );
  }
  if (w.hidden || !day) return null;

  const unreadFor = (chatId: string | null): number => {
    const i = openDays.findIndex((d) => d.chatId === chatId);
    const u = i >= 0 ? unread[i]?.data : null;
    return u && !u.muted ? u.unread : 0;
  };

  const refresh = async () => {
    void qc.invalidateQueries({ queryKey: ['party-card'] });
    void qc.invalidateQueries({ queryKey: UNREAD_KEY });
    await qc.invalidateQueries({ queryKey: ['party-week'] });
  };

  const join = async (cityId: string) => {
    if (sending.current) return;
    sending.current = true;
    setBusy('join');
    setErr(null);
    const date = day.date;
    const r = await joinPartyDate(cityId, date);
    await refresh();
    sending.current = false;
    setBusy(null);
    if (weekMoved(r.error)) {
      setSel(null);
      setPicking(false);
      setErr('That night has passed. Pick another.');
      return;
    }
    if (!r.ok) {
      // Ricky approved these two lines (2026-12-10); they match PartyChatCard.
      setErr(r.error === 'full' ? 'This chat is full right now.'
        : r.error === 'paused' ? 'Party chat is paused for a little while. Try again later.'
        : 'Could not join. Try again.');
      return;
    }
    setPicking(false);
    if (gb) { setPop(date); fire(); }
    // Drawn from the refetched week, never the join reply: already in that night in another city (no move).
    const after = qc.getQueryData<PartyWeek>(['party-week', user.id])?.days.find((d) => d.date === date);
    if (after && after.cityId && after.cityId !== cityId && after.cityName) setErr(`You\u2019re already in the ${after.cityName} group that night.`);
  };

  const leave = async () => {
    if (sending.current) return;
    sending.current = true;
    setBusy('leave');
    setErr(null);
    const r = await leavePartyDate(day.date);
    await refresh();
    sending.current = false;
    setBusy(null);
    if (r.ok || r.error === 'chat_open') return;
    if (weekMoved(r.error)) {
      setSel(null);
      setErr('That night has passed. Pick another.');
      return;
    }
    setErr('Could not leave. Try again.');
  };

  const pickDay = (date: string) => {
    if (date === day.date) return;
    setSel(date);
    setPicking(false);
    setPop(null);
    setErr(null);
  };

  const home = profile.data?.based_city_id ?? null;
  const homeName = profile.data?.city_name ?? null;
  const list = cities.data ?? [];
  const only = cities.isSuccess && list.length === 1 ? list[0] : null;
  // A city name is only worth showing once the list is known to have more than one.
  const showCity = !DANCER_RATE_ENABLED() || (cities.isSuccess && list.length > 1);
  const homeOk = !!home && !!homeName && !only && (!cities.isSuccess || list.some((c) => c.id === home));
  const groupName = only?.name ?? (homeOk ? homeName : null);
  const p = dateParts(day.date);
  const tonight = day.date === w.today;
  const oneCity = gb && !!only;
  const live = day.state === 'none' || day.state === 'in' || day.state === 'open';
  const joined = day.joined;
  const chatOpen = day.state === 'open' || day.chatExists || (joined !== null && joined >= NEED);
  const filled = joined === null ? 0 : Math.min(joined, NEED);
  const mine = day.state === 'in' || day.state === 'open';
  const when = tonight ? 'tonight' : p.fullWeekday;

  if (poster || quiet) {
    // Join silently uses the home city (or the only city). No home city, home city not in the
    // active list, or the cities query failed: the inline city picker, so nobody is stuck.
    const silent = only?.id ?? (home && cities.isSuccess && list.some((c) => c.id === home) ? home : null);
    const cityPick: PosterCityPick | undefined = silent
      ? undefined
      : {
          cities: cities.isSuccess && !profile.isPending ? list : null,
          error: cities.isError,
          retrying: cities.isFetching,
          onPick: (id) => void join(id),
          onRetry: () => void cities.refetch(),
        };
    const away = w.days
      .filter((d) => d.date !== day.date && (d.state === 'in' || d.state === 'open'))
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d) => dateParts(d.date).fullWeekday);
    if (quiet) {
      return (
        <PartyQuietRow
          day={day}
          days={w.days}
          tonight={tonight}
          more={more}
          busy={!!busy}
          away={away}
          err={err}
          onJoin={() => { if (silent) void join(silent); }}
          onLeave={() => void leave()}
          onToggleMore={() => setMore((m) => !m)}
          onPickDay={pickDay}
          cityPick={cityPick}
        />
      );
    }
    return (
      <>
        <PartyPosterCard
          day={day}
          days={w.days}
          tonight={tonight}
          more={more}
          busy={!!busy}
          away={away}
          onJoin={() => { if (silent) void join(silent); }}
          onLeave={() => void leave()}
          onToggleMore={() => setMore((m) => !m)}
          onPickDay={pickDay}
          cityPick={cityPick}
        />
        {err && <p className="m-0 text-[13px] font-bold text-[color:var(--b-red)]" role="alert" data-testid="party-week-error">{err}</p>}
      </>
    );
  }

  return (
    <Shell gb={gb}>
      <div className="days" role="group" aria-label="Pick a night">
        {w.days.map((d) => {
          const dp = dateParts(d.date);
          const n = d.state === 'open' ? unreadFor(d.chatId) : 0;
          const tix = ticketDates.includes(d.date);
          let label = longDate(d.date);
          if (d.state === 'in') label += oneCity || !showCity ? ", you're in" : d.cityName ? `, you're in ${d.cityName}` : ", you're in";
          if (d.state === 'open') label += `, chat open${n > 0 ? `, ${n >= 99 ? '99+' : n} new message${n === 1 ? '' : 's'}` : ''}`;
          if (d.state === 'left' || d.state === 'closed') label += ', chat closed';
          if (tix) label += ', you have a ticket';
          const cls = ['day', d.date === day.date ? 'sel' : '', d.state === 'in' || d.state === 'open' ? 'in' : ''].filter(Boolean).join(' ');
          return (
            <button key={d.date} type="button" className={cls} aria-label={label} aria-pressed={d.date === day.date} disabled={!!busy} data-testid={`party-day-${d.date}`} onClick={() => pickDay(d.date)}>
              {dp.weekday}
              <b>{dp.day}</b>
              {n > 0 ? <span className="ct" data-testid="party-day-unread">{n >= 99 ? '99+' : n}</span> : tix ? <span className="tk">TIX</span> : null}
            </button>
          );
        })}
      </div>
      <div className="pick" data-testid={`party-pick-${day.state}`}>
        <div className="d">{tonight ? <>Tonight &middot; </> : null}{`${p.fullWeekday} ${p.day} ${MONTHS[p.month] ?? p.month}`}</div>
        {gb && live && (
          <>
            <span className="tag">&#x23F3; Temporary chat &middot; closes {closesWord(day, w.today)} at 12 noon</span>
            {day.state === 'in' && <span className={`in2${pop === day.date ? ' pop' : ''}`}>You&rsquo;re in</span>}
            {!oneCity && showCity && day.cityName && day.state === 'in' && <p>{day.cityName} group.</p>}
            {!oneCity && showCity && day.cityName && day.state === 'open' && <p>{day.cityName} group is open</p>}
            {chatOpen ? (
              <div className="big"><em>Chat is open!</em></div>
            ) : joined === null ? (
              <p>The chat opens when 7 dancers join.</p>
            ) : joined === 0 ? (
              <div className="big">Be the <em>first</em> in</div>
            ) : (
              <div className="big">Only <em>{NEED - joined} more</em> and it opens</div>
            )}
            {joined !== null && (
              <>
                <div className="seg" aria-hidden="true" data-testid="party-blocks">
                  {Array.from({ length: NEED }, (_, i) => {
                    const cls = i < filled ? (mine && i === filled - 1 ? `f me${pop === day.date ? ' pop' : ''}` : 'f') : i === filled && !chatOpen ? 'next' : '';
                    return <i key={i} className={cls} />;
                  })}
                </div>
                <div className="sub" data-testid="party-count">{joined > NEED || (chatOpen && joined < NEED) ? `${joined} joined` : `${joined} of ${NEED} joined`}</div>
              </>
            )}
            <p>Plan your pre-party or after-party for {when}.{day.state === 'in' ? <> We&rsquo;ll email you when the chat opens.</> : null}</p>
            {day.state === 'none' && (
              <>
                {cities.isPending && (
                  <button type="button" className="btn" disabled data-testid="party-join-loading">Join the group</button>
                )}
                {oneCity && only && (
                  <button type="button" className="btn" disabled={!!busy} onClick={() => void join(only.id)} data-testid="party-join-only">
                    {busy === 'join' ? <>Joining&hellip;</> : <>Join the group</>}
                  </button>
                )}
                {!cities.isPending && !oneCity && homeOk && home && (
                  <button type="button" className="btn" disabled={!!busy} onClick={() => void join(home)} data-testid="party-join-home">
                    {busy === 'join' ? <>Joining&hellip;</> : <>Join {homeName} group</>}
                  </button>
                )}
                {!cities.isPending && !oneCity && !picking && (
                  <button type="button" className="btn ghost" disabled={!!busy} onClick={() => setPicking(true)} data-testid="party-other-city">Other city</button>
                )}
                {!oneCity && picking && cities.isError && (
                  <>
                    <p className="err">Could not load cities. Try again</p>
                    <button type="button" className="btn ghost" disabled={cities.isFetching} onClick={() => void cities.refetch()} data-testid="party-cities-retry">Try again</button>
                  </>
                )}
                {!oneCity && picking && cities.isSuccess && list.map((c) => (
                  <button key={c.id} type="button" className="btn ghost" disabled={!!busy} onClick={() => void join(c.id)} data-testid="party-city-row">{c.name}</button>
                ))}
                {!oneCity && picking && (
                  <button type="button" className="btn ghost" disabled={!!busy} onClick={() => setPicking(false)} data-testid="party-city-back">Back</button>
                )}
              </>
            )}
            {day.state === 'in' && !day.chatExists && (
              <button type="button" className="btn ghost" disabled={!!busy} onClick={() => void leave()} data-testid="party-leave">
                {busy === 'leave' ? <>Leaving&hellip;</> : <>Leave the group</>}
              </button>
            )}
            {day.state === 'open' && (
              <button type="button" className="btn" onClick={() => nav(`/app/party-chat/${day.chatId}`)} data-testid="party-open-chat">Open the chat</button>
            )}
          </>
        )}
        {!gb && day.state === 'none' && (
          <>
            <p>
              {groupName ? <>Join the {groupName} group.</> : <>Join your city&rsquo;s group.</>} The chat opens when 7 dancers join, then you plan where to go together.
            </p>
            {only && (
              <button type="button" className="btn" disabled={!!busy} onClick={() => void join(only.id)} data-testid="party-join-only">
                {busy === 'join' ? <>Joining&hellip;</> : <>Join {only.name} group</>}
              </button>
            )}
            {homeOk && home && (
              <button type="button" className="btn" disabled={!!busy} onClick={() => void join(home)} data-testid="party-join-home">
                {busy === 'join' ? <>Joining&hellip;</> : <>Join {homeName} group</>}
              </button>
            )}
            {!only && !picking && (
              <button type="button" className="btn ghost" disabled={!!busy} onClick={() => setPicking(true)} data-testid="party-other-city">Other city</button>
            )}
            {!only && picking && cities.isError && (
              <>
                <p className="err">Could not load cities. Try again</p>
                <button type="button" className="btn ghost" disabled={cities.isFetching} onClick={() => void cities.refetch()} data-testid="party-cities-retry">Try again</button>
              </>
            )}
            {!only && picking && cities.isSuccess && list.map((c) => (
              <button key={c.id} type="button" className="btn ghost" disabled={!!busy} onClick={() => void join(c.id)} data-testid="party-city-row">
                {c.name}
              </button>
            ))}
            {!only && picking && (
              <button type="button" className="btn ghost" disabled={!!busy} onClick={() => setPicking(false)} data-testid="party-city-back">Back</button>
            )}
          </>
        )}
        {!gb && day.state === 'in' && (
          <>
            <span className="in2">You&rsquo;re in</span>
            <p>{showCity && day.cityName ? <>{day.cityName} group.</> : null} The chat opens when 7 dancers have joined. We&rsquo;ll email you when it does.</p>
            <button type="button" className="btn ghost" disabled={!!busy} onClick={() => void leave()} data-testid="party-leave">
              {busy === 'leave' ? <>Leaving&hellip;</> : <>Leave this night</>}
            </button>
          </>
        )}
        {!gb && day.state === 'open' && (
          <>
            <h4>{showCity && day.cityName ? <>{day.cityName} group is open</> : <>Your group is open</>}</h4>
            <p>Plan your pre-party or after-party with the group.</p>
            <button type="button" className="btn" onClick={() => nav(`/app/party-chat/${day.chatId}`)} data-testid="party-open-chat">Open the chat</button>
          </>
        )}
        {(day.state === 'left' || day.state === 'closed') && <p>This night&rsquo;s chat has closed for you.</p>}
        {err && <p className="err" role="alert" data-testid="party-week-error">{err}</p>}
      </div>
      {burst && <Confetti />}
    </Shell>
  );
};

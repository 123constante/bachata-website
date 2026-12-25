import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { fetchNightCountBatched } from '@/modules/organiser/p3/dash/pastNights';
import { fetchRaffleNights, raffleNightsQueryKey } from '@/modules/organiser/p3/events/raffle/raffleApi';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { useLinkedEventChoice } from '@/modules/organiser/p3/r4/useLinkedEventChoice';
import { pastToReadOf, r4CompareMoneyOf, r4CompareOf } from '@/modules/organiser/p3/r4/r4CompareModel';
import { fetchNightMoney, nightMoneyQueryKey } from '@/modules/organiser/p3/r4/r4MoneyApi';
import { R4_MONEY_COPY } from '@/modules/organiser/p3/r4/r4MoneyModel';
import { WeekShell } from '@/modules/organiser/p3/v2/WeekShell';

/** The board's People / Money switch. Money ranks by net (refunds taken off, booking fees left out). */
function BySwitch({ by, setBy }: { by: 'people' | 'money'; setBy: (b: 'people' | 'money') => void }) {
  return (
    <div className="nb-chips" role="group" aria-label="Rank nights by" data-testid="r4-compare-switch">
      <button type="button" className="nb-chip" aria-pressed={by === 'people'} onClick={() => setBy('people')} data-testid="r4-compare-by-people">People</button>
      <button type="button" className="nb-chip" aria-pressed={by === 'money'} onClick={() => setBy('money')} data-testid="r4-compare-by-money">Money</button>
    </div>
  );
}

/** The best night's line ("2 came, 5 tickets" / "£40 in, 5 tickets") as big number tiles. */
function bestTiles(line: string) {
  return line.split(/, (?=\d)/).map((part) => {
    const [num, ...words] = part.split(' ');
    return { num, lab: words.join(' ') === 'came' ? 'Came, best night' : words.join(' ') === 'in' ? 'In, best night' : 'Tickets' };
  });
}

/** Board R4Compare (flag organiserR4): the chosen event's past nights, ranked by people who came or by money in. Read only. */
export function R4Compare() {
  const c = useLinkedEventChoice();
  const { user } = useAuth();
  const ev = c.event;
  const today = c.today;
  const nightsRead = useQuery({
    queryKey: raffleNightsQueryKey(ev?.id ?? ''),
    queryFn: () => fetchRaffleNights(ev!.id),
    enabled: !!ev && !!user?.id,
    staleTime: 60_000,
  });
  const nights = useMemo(() => (nightsRead.data?.kind === 'ok' ? nightsRead.data.read.nights : []), [nightsRead.data]);
  const toRead = useMemo(() => (ev && today ? pastToReadOf(nights, today) : []), [ev, nights, today]);
  const counts = useQueries({
    queries: toRead.map((n) => ({
      // the same key as usePastNights, so Home's last-night count is shared
      queryKey: ['p3-dash-night-count', user?.id ?? null, ev?.id ?? '', n.occurrenceId] as const,
      queryFn: () => fetchNightCountBatched(ev!.id, n.occurrenceId), enabled: !!ev && !!user?.id, staleTime: 60_000, retry: 1,
    })),
  });
  const countMap = useMemo(() => new Map(toRead.map((n, i) => [n.occurrenceId, counts[i]?.data])), [toRead, counts]);
  const [by, setBy] = useState<'people' | 'money'>('people');
  const moneyRead = useQuery({
    queryKey: nightMoneyQueryKey(user?.id ?? null, ev?.id ?? ''),
    queryFn: () => fetchNightMoney(ev!.id),
    enabled: flags.organiserTicketing && !!ev && !!user?.id,
    staleTime: 60_000,
    retry: 1,
  });
  // The switch shows only for a seat that has a money view; a failed money read still shows it, so Money can say so.
  const canMoney = flags.organiserTicketing && (moneyRead.data?.kind === 'ok' || moneyRead.isError);
  const mode = canMoney ? by : 'people';

  const frame = (small: string | undefined, testId: string, body: React.ReactNode, busy?: boolean) => (
    <WeekShell back="Home" to={P3_PATHS.home} backTestId="r4-compare-back" title="Compare nights" small={small} data-testid={testId} aria-busy={busy || undefined}>
      {body}
    </WeekShell>
  );

  if (c.loading || (ev && nightsRead.isPending) || counts.some((q) => q.isPending)) {
    return frame(undefined, 'r4-compare-loading', <><div className="r4-skel" /><div className="r4-skel" /></>, true);
  }
  const failed = c.error || nightsRead.isError || counts.some((q) => q.isError);
  const nightsOk = !!ev && nightsRead.data?.kind === 'ok';
  const m = !nightsOk ? null
    : mode === 'money' ? (moneyRead.data?.kind === 'ok' ? r4CompareMoneyOf({ nights, today, money: moneyRead.data }) : null)
    : r4CompareOf({ nights, today, counts: countMap });
  const moneyFailed = mode === 'money' && moneyRead.isError;
  const name = ev ? ev.name.trim() || 'No name yet' : null;
  const small = [name, m?.sub].filter(Boolean).join(' \u00b7 ') || undefined;

  return frame(small, 'r4-compare', failed ? (
    <div>
      <p className="nb-why wk-problem" role="alert" data-testid="r4-compare-error">We couldn&rsquo;t load your nights. Nothing was changed.</p>
      <button type="button" className="wk-wide" onClick={() => { c.retry(); void nightsRead.refetch(); counts.forEach((q) => void q.refetch()); }}>Try again</button>
    </div>
  ) : !ev ? (
    <p className="nb-why" data-testid="r4-compare-noevent">You have no events yet. Add a night and, once it has happened, it shows here.</p>
  ) : moneyFailed ? (
    <>
      {canMoney && <BySwitch by={mode} setBy={setBy} />}
      <p className="nb-why wk-problem" role="alert" data-testid="r4-compare-money-error">{R4_MONEY_COPY.error}</p>
      <button type="button" className="wk-wide" onClick={() => void moneyRead.refetch()} data-testid="r4-compare-money-retry">{R4_MONEY_COPY.retry}</button>
    </>
  ) : mode === 'money' && moneyRead.isFetching && !m ? (
    <div className="r4-skel" data-testid="r4-compare-money-loading" aria-busy="true" />
  ) : !m ? (
    <p className="nb-why" data-testid="r4-compare-noaccess">Only this page&rsquo;s team can see how its nights went.</p>
  ) : (
    <>
      {canMoney && <BySwitch by={mode} setBy={setBy} />}
      {m.empty ? (
        <p className="nb-why" data-testid="r4-compare-empty">{m.empty}</p>
      ) : (
        <>
          <div className="nh-tiles" data-cols={bestTiles(m.rows[0].line).length}>
            {bestTiles(m.rows[0].line).map((t) => <div key={t.lab} className="nh-tile"><span className="nh-num">{t.num}</span><span className="nh-lab">{t.lab}</span></div>)}
          </div>
          <h3 className="wk-head" id="r4-rank-label">{mode === 'money' ? 'Ranked by money in' : 'Ranked by people who came'}</h3>
          <ol className="nb-facts" style={{ listStyle: 'none', padding: 0 }} aria-labelledby="r4-rank-label" data-testid="r4-compare-list">
            {m.rows.map((r, i) => (
              <li key={r.key} data-testid="r4-compare-row">
                <Link to={P3_PATHS.whoCame(ev.id, r.occurrenceId, 'compare')} className="nb-fact" style={{ textDecoration: 'none' }}
                  aria-label={`${i + 1}. ${r.day}, ${r.line}. Who came`} data-testid="r4-compare-who">
                  <span className="nb-fact-main">
                    <span className="nb-fact-l">{i + 1} {'\u00b7'} {r.line}</span>
                    <span className="nb-fact-v">{r.day}</span>
                    {r.quiet && <span className="nb-fact-l" data-testid="r4-compare-quiet">{r.quiet}</span>}
                  </span>
                  <span className="nb-fact-go">{'\u203a'}</span>
                </Link>
              </li>
            ))}
          </ol>
        </>
      )}
      <p className="nb-why" data-testid="r4-compare-foot">{m.foot}</p>
    </>
  ));
}

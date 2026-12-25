import { useQuery } from '@tanstack/react-query';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { useP3Home } from '@/modules/organiser/p3/data/useP3Data';
import { organiserOfSeries } from '@/modules/organiser/p3/tickets/data';
import { fetchRaffleNights, raffleNightsQueryKey } from '@/modules/organiser/p3/events/raffle/raffleApi';
import { dayWord } from '@/modules/organiser/p3/model';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { fetchDoorNight } from '@/modules/organiser/p3/dash/pastNights';
import { isSignedOut } from '@/modules/organiser/p3/door/data';
import { fromOf, sheetBackOf, whoCameOf, whoIsInOf, type SheetModel } from '@/modules/organiser/p3/sheets/sheetsModel';
import { WeekShell } from '@/modules/organiser/p3/v2/WeekShell';

/** Slice 3: the read-only sheets' routes, on the Weekly screen's frame. Back = where the sheet was opened from. */
type Back = { to: string; label: string };

function useDoorNight(seriesId: string, occurrenceId: string | null) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['p3-sheet-door', user?.id ?? null, seriesId, occurrenceId] as const,
    queryFn: () => fetchDoorNight(seriesId, occurrenceId),
    enabled: !!user?.id && !!seriesId,
    staleTime: 30_000,
    retry: (n: number, e: unknown) => !isSignedOut(e) && n < 1,
  });
}

function useSheetFrame(home: Back) {
  const { seriesId = '' } = useParams();
  const [params] = useSearchParams();
  const back = sheetBackOf(fromOf(params.get('from')), seriesId, home);
  const p3 = useP3Home();
  const name = organiserOfSeries(p3.data, seriesId)?.series.name ?? null;
  return { seriesId, back, name, today: p3.data?.today ?? '' };
}

/** Who is in: tonight's door (the server picks the night that has not ended). */
export function WhoIsInRoute({ home }: { home: Back }) {
  const f = useSheetFrame(home);
  const q = useDoorNight(f.seriesId, null);
  const doorTo = flags.organiserTicketing ? P3_PATHS.eventDoor(f.seriesId) : null;
  const model = q.data ? whoIsInOf(q.data, { doorOnScreen: !!doorTo }) : null;
  return (
    <main className="p3-main" data-testid="sheet-who-in">
      <WeekShell back={f.back.label} to={f.back.to} backTestId="org-back" title="Who is in" small={f.name ?? undefined}>
        <WhoListView model={model} failed={q.isError} signedOut={isSignedOut(q.error)} onRetry={() => void q.refetch()} />
        {doorTo && model?.state === 'ok' && (
          <div className="evs-foot"><div className="evs-btns wk-one">
            <Link className="evs-btn evs-share wk-go" to={doorTo} data-testid="sheet-open-door">Open Door</Link>
          </div></div>
        )}
      </WeekShell>
    </main>
  );
}

/** Who came / did not come: one past night by its occurrence id. */
export function WhoCameRoute({ home }: { home: Back }) {
  const f = useSheetFrame(home);
  const { occurrenceId = '' } = useParams();
  const q = useDoorNight(f.seriesId, occurrenceId || null);
  // the night's date: the same cached read Compare nights / Home already made
  const nights = useQuery({ queryKey: raffleNightsQueryKey(f.seriesId), queryFn: () => fetchRaffleNights(f.seriesId), enabled: !!f.seriesId, staleTime: 60_000 });
  const night = nights.data?.kind === 'ok' ? nights.data.read.nights.find((x) => x.occurrenceId === occurrenceId) ?? null : null;
  const sub = night && f.today ? dayWord(night.date, f.today, null) : null;
  const small = [f.name, sub].filter(Boolean).join(' \u00b7 ');
  return (
    <main className="p3-main" data-testid="sheet-who-came">
      <WeekShell back={f.back.label} to={f.back.to} backTestId="org-back" title="Who came" small={small || undefined}>
        <WhoListView model={q.data ? whoCameOf(q.data) : null} failed={q.isError} signedOut={isSignedOut(q.error)} onRetry={() => void q.refetch()} />
      </WeekShell>
    </main>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Presentational, read only: no control here changes anything. */
export function WhoListView({ model, failed = false, signedOut = false, onRetry }: { model: SheetModel | null; failed?: boolean; signedOut?: boolean; onRetry?: () => void }) {
  // positive only: a zero headline is never drawn, the list's empty sentence says it instead
  const big = model && model.big !== null && model.big > 0 ? model.big : null;
  const under = model?.under ? model.under.split(' \u00b7 ').map((part) => {
    const [num, ...words] = part.split(' ');
    return { num, lab: cap(words.join(' ')) };
  }) : [];
  const count = (big !== null ? 1 : 0) + under.length;
  return (
    <div className="nb-root" data-testid="sheet">
      {signedOut ? (
        <p className="nb-why wk-problem" role="alert" data-testid="sheet-signed-out">You&rsquo;re signed out. Sign in again to see this list.</p>
      ) : failed ? (
        <div role="alert" data-testid="sheet-error">
          <p className="nb-why wk-problem">We couldn&rsquo;t load this list. Check your connection, then try again.</p>
          <button type="button" className="wk-wide" onClick={onRetry} data-testid="sheet-retry">Try again</button>
        </div>
      ) : !model ? (
        <p className="nb-why" aria-busy="true" data-testid="sheet-loading">Loading the list&hellip;</p>
      ) : (
        <>
          {count > 0 && (
            <div className="nh-tiles" data-cols={count} data-testid="sheet-head">
              {big !== null && (
                <div className="nh-tile"><span className="nh-num" data-testid="sheet-big">{big.toLocaleString('en-GB')}</span><span className="nh-lab">{cap(model.bigWord)}</span></div>
              )}
              {under.map((u) => <div key={u.lab} className="nh-tile" data-testid="sheet-under"><span className="nh-num">{u.num}</span><span className="nh-lab">{u.lab}</span></div>)}
            </div>
          )}
          {model.note && <p className="nb-why" data-testid="sheet-note">{model.note}</p>}
          {model.lists.map((l) => (
            <section key={l.testId} aria-label={l.title} data-testid={l.testId}>
              <h3 className="wk-head">{l.title}</h3>
              {l.empty ? <p className="nb-why" data-testid={`${l.testId}-empty`}>{l.empty}</p> : l.people.length > 0 && (
                <div className="nb-facts">
                  {l.people.map((p) => (
                    <div key={p.key} className="nb-fact" data-testid="sheet-person">
                      <span className="nb-fact-main">{p.type && <span className="nb-fact-l">{p.type}</span>}<span className="nb-fact-v">{p.name}</span></span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </>
      )}
    </div>
  );
}

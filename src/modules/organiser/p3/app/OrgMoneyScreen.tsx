import { useRef, useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { londonTodayKey } from '@/lib/londonDate';
import { KitLoading } from '../../ui/StateKit';
import { fetchOrders, fetchSeriesTypes } from '../../tickets/ticketsApi';
import { nightEndsOf, orgDay } from '../data/home';
import { useP3Home } from '../data/useP3Data';
import { P3_PATHS } from '../shell/paths';
import { useEventChoice } from '../r4/EventChoice';
import { fetchNightMoney, nightMoneyQueryKey } from '../r4/r4MoneyApi';
import { gbp, hasSales } from '../r4/r4MoneyModel';
import { useStripe } from '../tickets/data';
import { getPaidRowTag } from '../tickets/model';
import { P3_TICKET_PATHS } from '../tickets/paths';
import { csvFileName, downloadGuestCsv, guestListCsv } from '../tickets/salesReportModel';
import { Li, LoadError, MORE, OwnerOnly } from './parts';
import { askWords, useRefundAsks } from './useRefundAsks';

interface MoneyRow { key: string; seriesId: string; name: string; date: string | null; over: boolean; pence: number }
const PAST_SHOWN = 8;

/** The Money tab (owner only): refund asks, payouts, then each night that sold. No all-events total (D3). */
export function OrgMoneyScreen() {
  const c = useEventChoice();
  const { user } = useAuth();
  const home = useP3Home();
  const owner = c.page?.role === 'owner';
  const on = owner && flags.organiserTicketing;
  const today = c.today || londonTodayKey();
  const { asks, failed: asksFailed, retry: retryAsks } = useRefundAsks({ rows: c.rows, today, on: owner });
  const events = c.rows.filter((r) => r.lifecycle !== 'draft');
  const reads = useQueries({
    queries: events.map((r) => ({
      queryKey: nightMoneyQueryKey(user?.id ?? null, r.id), queryFn: () => fetchNightMoney(r.id), enabled: on && !!user?.id, staleTime: 30_000, retry: 1,
    })),
  });
  const stripe = useStripe(on ? c.page?.id : undefined);
  const [allPast, setAllPast] = useState(false);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const lock = useRef(false);

  const title = <div className="oa-h"><h1>Money</h1></div>;
  if (c.loading) return <div className="oa"><KitLoading layout="list" onRetry={c.retry} testId="oa-money-loading" /></div>;
  if (c.error && c.rows.length === 0) return <div className="oa" data-testid="oa-money">{title}<LoadError onRetry={c.retry} /></div>;
  if (!owner) return <div className="oa" data-testid="oa-money">{title}<OwnerOnly /></div>;
  if (!flags.organiserTicketing) return <div className="oa" data-testid="oa-money">{title}<p className="oa-note">Selling tickets is not switched on for your page yet.</p></div>;
  const failed = reads.some((q) => q.isError);
  const retry = () => { for (const q of reads) if (q.isError) void q.refetch(); };
  if (failed && !reads.some((q) => q.data)) return <div className="oa" data-testid="oa-money">{title}<LoadError onRetry={retry} /></div>;

  const rows: MoneyRow[] = [];
  const ends = nightEndsOf(home.data);
  let cut = false;
  events.forEach((r, i) => {
    const d = reads[i]?.data;
    if (d?.kind !== 'ok') return;
    if (d.truncated) cut = true;
    for (const n of d.nights) if (hasSales(n)) rows.push({ key: n.occurrenceId, seriesId: r.id, name: r.name, date: n.date, over: (ends.get(n.occurrenceId) ?? n.date) < today, pence: n.netPence });
    if (d.noNight && hasSales(d.noNight)) rows.push({ key: `${r.id}-any`, seriesId: r.id, name: r.name, date: null, over: false, pence: d.noNight.netPence });
  });
  // Upcoming first, soonest first (tickets for no one night with them); then the past, newest first.
  const coming = rows.filter((r) => !r.over).sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || a.name.localeCompare(b.name));
  const past = rows.filter((r) => r.over).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || a.name.localeCompare(b.name));
  const shownPast = allPast ? past : past.slice(0, PAST_SHOWN);
  const sellers = events.filter((e) => rows.some((r) => r.seriesId === e.id));
  const loading = reads.some((q) => q.isLoading);

  const download = async (id: string, name: string) => {
    if (lock.current || !c.page) return;
    lock.current = true;
    setBusy(id); setNote(null);
    try {
      const types = await fetchSeriesTypes(c.page.id, id);
      const orders = await fetchOrders(types.map((t) => t.id), { money: true, organiserId: c.page.id });
      const list = guestListCsv(types, orders);
      if (list.rows === 0) setNote('No buyers to download yet.');
      else downloadGuestCsv(list.csv, csvFileName(name, today));
    } catch {
      setNote('Could not download the list. Try again.');
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };
  const onDownload = () => { if (sellers.length === 1) void download(sellers[0].id, sellers[0].name); else setPicking((v) => !v); };
  const row = (r: MoneyRow) => (
    <Li key={r.key} to={P3_PATHS.moneyOf(r.seriesId)} title={r.name} sub={r.date ? orgDay(r.date) : 'Tickets for any night'} end={gbp(r.pence)} testId="oa-money-row" />
  );

  return (
    <div className="oa" data-testid="oa-money">
      {title}
      {asks.length > 0 && <Li hot to={P3_PATHS.refunds} title={askWords(asks.length)} end="Answer" testId="oa-asks" />}
      {asksFailed && <p className="oa-note" role="alert">Could not check for refund requests. <button type="button" className="oa-chip" onClick={retryAsks}>Try again</button></p>}
      <Li to={P3_TICKET_PATHS.getPaid(c.page?.id)} title="Payouts to your bank" end={stripe.state === null ? MORE : stripe.state === 'none' ? 'Set up' : getPaidRowTag(stripe.state)?.label ?? MORE} testId="oa-payouts" />
      {loading && <KitLoading layout="list" onRetry={retry} testId="oa-money-loading" />}
      {coming.map(row)}
      {past.length > 0 && <small className="oa-lab">PAST</small>}
      {shownPast.map(row)}
      {past.length > shownPast.length && <Li onClick={() => setAllPast(true)} title={`Show all ${past.length} past nights`} end={MORE} testId="oa-money-all" />}
      {!loading && !failed && rows.length === 0 && <p className="oa-note" data-testid="oa-money-none">No ticket money yet. It shows here after your first sale.</p>}
      {failed && <p className="oa-note" role="alert">Some events did not load. <button type="button" className="oa-chip" onClick={retry}>Try again</button></p>}
      {cut && <p className="oa-note">Showing up to 400 nights of each event.</p>}
      {sellers.length > 0 && <Li onClick={onDownload} disabled={busy !== null} title="Download buyer list" end={busy ? 'Getting it\u2026' : MORE} testId="oa-buyers" />}
      {picking && sellers.length > 1 && (
        <div className="oa-sheet" data-testid="oa-buyers-pick">
          <small className="oa-lab">WHICH EVENT?</small>
          {sellers.map((e) => <Li key={e.id} onClick={() => void download(e.id, e.name)} disabled={busy !== null} title={e.name} end={busy === e.id ? 'Getting it\u2026' : 'Download'} />)}
        </div>
      )}
      {note && <p className="oa-note" role="status">{note}</p>}
    </div>
  );
}

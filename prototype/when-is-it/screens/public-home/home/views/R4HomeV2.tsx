import { useState, type CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import { flags } from '@/lib/featureFlags';
import { dayWord } from '@/modules/organiser/p3/model';
import { fetchDoorNight } from '@/modules/organiser/p3/dash/pastNights';
import { captionOf, nightLinkOf, shareText } from '@/modules/organiser/p3/dash/shareLinks';
import { useP3Home } from '@/modules/organiser/p3/data/useP3Data';
import { useP3RefLink } from '@/modules/organiser/p3/data/useP3RefLink';
import { organiserOfSeries, useStripe } from '@/modules/organiser/p3/tickets/data';
import { P3_TICKET_PATHS } from '@/modules/organiser/p3/tickets/paths';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { canSetUpPayouts, stripeStateOf } from '@/modules/organiser/tickets/ticketModel';
import type { EventChoice } from '@/modules/organiser/p3/r4/EventChoice';
import { r4EventsOf } from '@/modules/organiser/p3/r4/r4EventsModel';
import { r4HomeV2Of, V2_COPY, type V2Last, type V2Night } from '@/modules/organiser/p3/r4/r4HomeV2Model';
import { usePaidTicket } from '@/modules/organiser/p3/r4/usePaidTicket';
import { DraftsBox } from '@/modules/organiser/p3/r4/DraftsBox';
import { DetailsRow } from '@/modules/organiser/p3/r4/DetailsRow';
import { EventNameLink } from '@/modules/organiser/p3/r4/R4HomeMatch';
// NEW (home prompt, approved grid row 6): the "When is it?" sheet from the editor drawing, and the made-up scene for it.
import { WhenSheet } from '../../../editor/WhenSheet';
import { homeSceneOf } from '../data';

/** Organiser Home v2 (flag organiserHomeV2). All styles inline, light only (.claude/rules/dashboard-look.md). */
const CARD: CSSProperties = { background: '#fff', border: '1px solid #e4dbd2', borderRadius: 20, padding: 20, color: '#1d0a03' };
const BTN: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 52, border: 0, borderRadius: 99, background: '#1d0a03', color: '#ffffff', fontSize: 17, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' };
const KICKER: CSSProperties = { color: '#a8461a', fontSize: 15, fontWeight: 600, margin: 0 };
const NOTE: CSSProperties = { fontSize: 15, color: '#6b5a50', margin: '8px 0 0' };

export function R4HomeV2({ c, last, clock }: { c: EventChoice; last: V2Last | null; clock: 'before' | 'night' | 'after' }) {
  const navigate = useNavigate();
  const [said, setSaid] = useState<string | null>(null);
  // S2.5b: drafts deleted this visit stay hidden everywhere on Home while home_v1 re-reads (as My events).
  const [gone, setGone] = useState<ReadonlySet<string>>(() => new Set());
  // NEW (home prompt): the first listed event with no coming date gets the one "When is your next one?" prompt.
  const [askWhen, setAskWhen] = useState(false);
  const { today, page } = c;
  const rows = gone.size ? c.rows.filter((r) => !gone.has(r.id)) : c.rows;
  const askRow = rows.find((r) => r.next === null && r.lifecycle !== 'draft') ?? null;
  const orgId = page?.id ?? null;
  const home = useP3Home();
  const refLink = useP3RefLink(orgId);
  const stripe = useStripe(orgId ?? undefined);
  const sales = stripe.query.isSuccess ? (stripeStateOf(stripe.query.data) === 'connected' ? 'on' : 'off') : 'unknown';
  const canPayouts = canSetUpPayouts(page?.role ?? null);
  const seriesIds = (home.data?.organisers.find((o) => o.id === orgId)?.series ?? page?.series ?? []).map((s) => s.id);
  const paidTicket = usePaidTicket(orgId, seriesIds, sales === 'off' && canPayouts);
  // Next nights across ALL events: every dated night of every listed series (home next_dates), soonest first.
  const nights0 = rows.flatMap((r) => {
    const raw = organiserOfSeries(home.data, r.id)?.series.next_dates;
    const dates = raw
      ? raw.map((d) => ({ occ: d.occurrence_id as string | null, date: d.occurrence_date as string, cancelled: d.lifecycle_status === 'cancelled' }))
      : r.next ? [{ occ: null, date: r.next.date, cancelled: r.next.status === 'cancelled' }] : [];
    return dates.filter((d) => !d.cancelled && d.date >= today).map((d) => ({ r, ...d }));
  }).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  // One door read per listed night (max 3, drafts have nothing to read); same call as the Tickets count.
  const readable = nights0.filter((n) => n.r.lifecycle !== 'draft').slice(0, 3);
  const reads = useQueries({
    queries: readable.map((n) => ({
      queryKey: ['r4-door', n.r.id, n.occ ?? n.date],
      queryFn: () => fetchDoorNight(n.r.id, n.occ),
      enabled: flags.organiserTicketing && sales !== 'off',
      retry: false,
    })),
  });
  const soldOf = (n: (typeof nights0)[number]): number | null => {
    const i = readable.indexOf(n);
    const d = i >= 0 ? reads[i]?.data : undefined;
    return d?.result === 'ok' ? d.totalCount : null;
  };
  const whenOf = new Map<string, string>();
  const nights: V2Night[] = nights0.map((n) => {
    const first = n.r.next?.date === n.date;
    if (!whenOf.has(n.r.id)) whenOf.set(n.r.id, `${dayWord(n.date, today, first ? n.r.nextStart : null)}, ${first ? n.r.nextTime : ''}`.replace(/, $/, ''));
    return {
      seriesId: n.r.id, occurrenceId: n.occ, name: n.r.name, date: n.date, time: first && n.r.nextStart ? n.r.nextTime : null, draft: n.r.lifecycle === 'draft',
      link: typeof window === 'undefined' ? null : (() => { const l = nightLinkOf(window.location.origin, n.r.publicEventRef); return l ? refLink(l) : null; })(), sold: soldOf(n),
    };
  });
  const m = r4HomeV2Of({ clock, today, nights, last, sales, canPayouts, paidTicket, orgId, hadPast: r4EventsOf(rows, today).past.length > 0 });
  const b = m.card.button;
  // The event the kicker names (last night's after a night, else the next one): its name opens it.
  const kickId = m.face === 'after' ? last?.seriesId ?? null : m.face === 'tonight' || m.face === 'selling' ? m.card.seriesId : null;
  const go = async () => {
    if (b.disabled) return;
    if (b.kind === 'add') { navigate(P3_PATHS.createFor(orgId)); return; }
    if (b.kind === 'payouts') { navigate(P3_TICKET_PATHS.getPaid(orgId)); return; }
    if (b.kind === 'door' && m.card.seriesId) { navigate(P3_PATHS.eventDoor(m.card.seriesId)); return; }
    const n = nights.find((x) => x.seriesId === m.card.seriesId);
    if (b.kind === 'share' && n?.link) {
      setSaid(null);
      const out = await shareText(n.name, captionOf(n.name, whenOf.get(n.seriesId) ?? '', n.link), n.link);
      setSaid(out === 'copied' ? 'Link copied. Paste it wherever your group chats.' : null);
    }
  };
  if (c.error && rows.length === 0) {
    return (
      <div data-testid="r4-home" data-face="error" data-v2="1" style={{ background: '#fff', color: '#1d0a03', padding: '8px 0' }}>
        <section style={CARD} role="alert" data-testid="r4-home-error">
          <h1 style={{ fontSize: 26, fontWeight: 700, margin: 0 }}>We could not load your nights</h1>
          <p style={NOTE}>Nothing was changed.</p>
          <button type="button" style={{ ...BTN, marginTop: 20 }} onClick={c.retry} data-testid="r4-home-primary" data-kind="retry">Try again</button>
        </section>
      </div>
    );
  }
  if (orgId && stripe.query.isPending) {
    return <div data-testid="r4-home-skeleton" aria-busy="true" style={{ ...CARD, minHeight: 220, background: '#f4eee8' }} />;
  }
  return (
    <div data-testid="r4-home" data-face={m.face} data-v2="1" style={{ display: 'flex', flexDirection: 'column', gap: 28, background: '#fff', color: '#1d0a03', padding: '8px 0' }}>
      {c.error && <p role="alert" style={NOTE} data-testid="r4-home-error">We could not load your nights. <button type="button" onClick={c.retry} style={{ minHeight: 44, minWidth: 44, border: 0, background: 'none', color: '#a8461a', textDecoration: 'underline', fontSize: 15, fontFamily: 'inherit' }}>Try again</button></p>}
      {/* NEW COPY: one prompt button; its words are the approved page's. The line under it names the event. */}
      {askRow && (
        <section style={CARD} data-testid="home-when-prompt">
          <p style={NOTE}>{askRow.name} has no dates coming up.</p>
          <button type="button" style={{ ...BTN, marginTop: 12 }} onClick={() => setAskWhen(true)} data-testid="home-when-open">When is your next one?</button>
        </section>
      )}
      {askWhen && askRow && <WhenSheet scene={homeSceneOf()} onClose={() => setAskWhen(false)} />}
      <section style={CARD} data-testid="r4-home-card">
        {m.card.kicker && <p style={KICKER} data-testid="r4-home-kicker">{kickId ? <EventNameLink seriesId={kickId}>{m.card.kicker}</EventNameLink> : m.card.kicker}</p>}
        {m.card.title && <h1 style={{ fontSize: 26, fontWeight: 700, margin: 0 }} data-testid="r4-home-title">{m.card.title}</h1>}
        {m.card.big !== null && (
          <p style={{ margin: '8px 0 0', display: 'flex', alignItems: 'baseline', gap: 12 }}>
            <span style={{ fontSize: 72, fontWeight: 700, lineHeight: 1 }} data-testid="r4-home-big">{m.card.big}</span>
            <span style={{ fontSize: 17, color: '#6b5a50' }}>{m.card.label}</span>
          </p>
        )}
        {m.card.sub && <p style={NOTE} data-testid="r4-home-sub">{m.card.sub}</p>}
        <button type="button" style={{ ...BTN, marginTop: 20, opacity: b.disabled ? 0.5 : 1 }} onClick={() => void go()} disabled={b.disabled} data-testid="r4-home-primary" data-kind={b.kind}>{b.label}</button>
        {b.reason && <p style={NOTE} data-testid="r4-home-reason">{b.reason}</p>}
        {said && <p style={NOTE} role="status">{said}</p>}
      </section>
      <DetailsRow page={page} />
      {flags.organiserDraftV2 && <DraftsBox rows={rows} home={home.data ?? (page ? { organisers: [page] } : undefined)} today={today} pageId={orgId} onDeleted={(id) => setGone((g) => new Set(g).add(id))} />}
      <section aria-labelledby="r4v2-list-h">
        <h2 id="r4v2-list-h" style={{ ...KICKER, marginBottom: 8 }}>{V2_COPY.listTitle}</h2>
        {m.rows.length === 0 ? (
          <p style={NOTE} data-testid="r4v2-empty">{m.empty ?? V2_COPY.empty}</p>
        ) : (
          <div style={{ ...CARD, padding: 0, overflow: 'hidden' }} data-testid="r4v2-list">
            {m.rows.map((r, i) => (
              <Link key={r.key} to={P3_PATHS.event(r.seriesId)} data-testid="r4v2-row" style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, padding: '8px 20px', color: 'inherit', textDecoration: 'none', borderTop: i ? '1px solid #e4dbd2' : 0 }}>
                <span style={{ width: 64, flex: 'none', fontWeight: 700, fontSize: 15 }}>{r.day}</span>
                <span style={{ flex: 1, minWidth: 0, fontSize: 16, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</span>
                {r.tag && <span style={{ fontSize: 14, color: '#a8461a', fontWeight: 600 }}>{r.tag}</span>}
                {r.sold && <span style={{ fontSize: 15, color: '#6b5a50' }}>{r.sold}</span>}
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

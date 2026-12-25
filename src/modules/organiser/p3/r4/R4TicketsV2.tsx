import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { fullDate } from '@/modules/organiser/shared/dateWords';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import type { EventChoice } from '@/modules/organiser/p3/r4/EventChoice';
import type { R4TicketsModel } from '@/modules/organiser/p3/r4/r4TicketsModel';
import '@/modules/organiser/p3/v2/eventShell.css';
import '@/modules/organiser/p3/v2/nightBody.css';
import '@/modules/organiser/p3/v2/nightHub.css';
import '@/modules/organiser/p3/theme';

/** Tickets tab, new look (flag organiserLookTickets). Same data and commands as R4Tickets.tsx; all styles inline, light only (.claude/rules/dashboard-look.md). Money screen: look only. */
const INK = '#1d0a03';
const MUTED = '#5f5248';
const LINE = '#e4dbd2';
export const TIX_CARD: CSSProperties = { background: '#fff', border: `1px solid ${LINE}`, borderRadius: 20, padding: '22px 20px 20px', color: INK };
export const TIX_BTN: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 52, marginTop: 20, border: 0, borderRadius: 99, background: '#1d0a03', color: '#ffffff', fontSize: 17, fontWeight: 600, fontFamily: 'inherit', textDecoration: 'none', boxSizing: 'border-box', cursor: 'pointer' };
const QUIET: CSSProperties = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 44, minWidth: 44, padding: '0 16px', border: `1px solid ${LINE}`, borderRadius: 15, background: '#fff', color: INK, fontSize: 16, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer', boxSizing: 'border-box' };
const NOTE: CSSProperties = { fontSize: 16, color: MUTED, margin: '8px 0 0' };
const KICKER: CSSProperties = { color: '#a8461a', fontSize: 14, fontWeight: 600, margin: '0 0 6px' };
const H1: CSSProperties = { fontSize: 28, fontWeight: 700, lineHeight: 1.15, margin: 0, color: INK };
const ROW: CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, padding: '6px 20px', color: INK, textDecoration: 'none', boxSizing: 'border-box', width: '100%', background: 'none', border: 0, borderTop: `1px solid ${LINE}`, fontFamily: 'inherit', fontSize: 17, textAlign: 'left', cursor: 'pointer' };
const PAGE: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 28, background: '#fff', color: INK, padding: '8px 0' };
const TAG_OK: CSSProperties = { background: '#e2f4ea', color: '#17663f' };
const TAG_WARN: CSSProperties = { background: '#fde8dc', color: '#8a3510' };

function TixPage({ children, testId, id, face }: { children: ReactNode; testId?: string; id?: string; face: string }) {
  return <div style={PAGE} data-v2="1" data-face={face} data-testid={testId} data-id={id}>{children}</div>;
}

/** A white card with a heading, one short line and (optionally) the one big button. */
function TixHero({ title, children, testId, role, h1 }: { title: string; children?: ReactNode; testId?: string; role?: 'alert'; h1?: boolean }) {
  return (
    <section style={TIX_CARD} data-testid={testId} role={role}>
      {h1 ? <h1 style={H1}>{title}</h1> : <h2 style={H1}>{title}</h2>}
      {children}
    </section>
  );
}
const TixNote = ({ children, testId }: { children: ReactNode; testId?: string }) => <p style={NOTE} data-testid={testId}>{children}</p>;
const TixBig = ({ children, testId, ...rest }: { children: ReactNode; testId?: string; disabled?: boolean; onClick?: () => void }) => (
  <button type="button" style={{ ...TIX_BTN, opacity: rest.disabled ? 0.5 : 1 }} data-testid={testId} {...rest}>{children}</button>
);
const TixQuiet = ({ children, ...rest }: { children: ReactNode; 'data-testid'?: string; disabled?: boolean; onClick?: () => void }) => (
  <button type="button" style={{ ...QUIET, opacity: rest.disabled ? 0.5 : 1 }} {...rest}>{children}</button>
);

/** The "Change night" box: still a real select, drawn as a quiet row. */
export function NightPickV2({ c }: { c: EventChoice }) {
  const ev = c.event;
  if (!ev) return null;
  const day = ev.next ? fullDate(ev.next.date, c.today) : 'No date yet';
  return (
    <label style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, padding: '6px 20px', border: `1px solid ${LINE}`, borderRadius: 20, background: '#fff', color: INK, boxSizing: 'border-box' }} data-testid="r4-tix-pick">
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 17 }}>{ev.name.trim() || 'No name yet'}</span>
        <span style={{ display: 'block', fontSize: 14, color: MUTED }}>{day}</span>
      </span>
      <span aria-hidden="true" style={{ color: MUTED }}>&#9662;</span>
      <select aria-label={`Change night, now showing ${ev.name}`} value={c.eventId ?? ''} onChange={(e) => c.choose(e.target.value)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }}>
        {c.rows.map((r) => <option key={r.id} value={r.id}>{r.name.trim() || 'No name yet'}</option>)}
      </select>
    </label>
  );
}

export function TicketsFailedV2({ retry }: { retry: () => void }) {
  return (
    <div data-v2="1" style={PAGE}>
      <TixHero title="We could not load tickets" testId="r4-tix-error" role="alert">
        <TixNote>Nothing was changed. Your live nights are still on the calendar for dancers.</TixNote>
        <TixBig onClick={retry} testId="r4-tix-retry">Try again</TixBig>
      </TixHero>
    </div>
  );
}

export function TicketsLoadingV2({ pick }: { pick?: ReactNode }) {
  const bar: CSSProperties = { height: 72, borderRadius: 20, background: '#f3eee9' };
  return <div style={PAGE} data-v2="1" data-testid="r4-tix-loading">{pick}<div style={bar} /><div style={bar} /></div>;
}

export function TicketsNoEventV2({ noPage }: { noPage: boolean }) {
  return (
    <div style={PAGE} data-v2="1">
      <TixHero title={noPage ? 'Set up your page' : 'Add your first night'} testId="r4-tix-noevent">
        <TixNote>{noPage ? 'You don\u2019t have an organiser page yet.' : 'This page has no events yet. Add a night to sell tickets for it.'}</TixNote>
        <Link style={TIX_BTN} to={noPage ? P3_PATHS.start : P3_PATHS.create}>{noPage ? 'Find or create a page' : 'Add a night'}</Link>
      </TixHero>
    </div>
  );
}

export function TicketsOffV2() {
  return (
    <div style={PAGE} data-v2="1">
      <TixHero title="Tickets are not on yet" testId="r4-tix-off"><TixNote>Selling tickets is not switched on for your page yet.</TixNote></TixHero>
    </div>
  );
}

/** The Weekly screen's frame for a tab: pill, centred title and small name, arrows to change event, sticky bar above the tabs. */
function TixWeek({ c, title, small, pill, testId, id, face, foot, children }: {
  c: EventChoice; title: string; small: ReactNode; pill?: R4TicketsModel['pill']; testId: string; id?: string; face: string; foot: ReactNode; children: ReactNode;
}) {
  const at = c.rows.findIndex((r) => r.id === c.eventId);
  const arrow = (step: -1 | 1) => c.rows.length > 1 && (
    <button type="button" className="evs-arrow" aria-label={step < 0 ? 'Previous event' : 'Next event'} disabled={!c.rows[at + step]}
      onClick={() => c.choose(c.rows[at + step].id)}>{step < 0 ? '\u2039' : '\u203a'}</button>
  );
  return (
    <div className="ev2 ev2-look ev2-page evs-page wk wk-tab" data-v2="1" data-face={face} data-testid={testId} data-id={id}>
      <div className="evs-top">
        <span />
        {pill && <span className="evs-pill" data-tone={pill.tone} data-testid="r4-tix-pill">{pill.word}</span>}
      </div>
      <div className="evs-date">
        {arrow(-1)}
        <div className="evs-mid"><h1 className="evs-l1">{title}</h1>{small}</div>
        {arrow(1)}
      </div>
      <div className="nb-root">{children}</div>
      <div className="evs-foot"><div className="evs-btns wk-one">{foot}</div></div>
    </div>
  );
}

export function TicketsEmptyV2({ c, m, stripe, draftCard, onAdd, sheet }: { c: EventChoice; m: R4TicketsModel; stripe: ReactNode; draftCard: ReactNode | null; onAdd: () => void; sheet: ReactNode }) {
  const row = c.event;
  const date = row?.next?.date ?? null;
  return (
    <TixWeek c={c} title={date ? fullDate(date, c.today) : 'No date yet'} small={<div className="evs-l2">{row?.name.trim() || 'No name yet'}</div>} testId="r4-tix-empty" face="empty"
      foot={<button type="button" className="evs-btn evs-share" disabled={!!m.addWhy} onClick={onAdd} data-testid="r4-tix-add">Add a ticket</button>}>
      {stripe}
      <p className="nb-why">Add your first ticket and it goes on sale on the event page.</p>
      {!draftCard && m.addWhy && <p className="nb-why" data-testid="r4-tix-add-why">{m.addWhy}</p>}
      {draftCard}
      {sheet}
    </TixWeek>
  );
}

export interface TicketsReadyV2Props {
  c: EventChoice;
  m: R4TicketsModel;
  stripe: ReactNode;
  opening: boolean;
  openMsg: string | null;
  onOpenNow: () => void;
  onWho: () => void;
  onMoney: () => void;
  sheets: ReactNode;
}

export function TicketsReadyV2({ c, m, stripe, opening, openMsg, onOpenNow, onWho, onMoney, sheets }: TicketsReadyV2Props) {
  const row = c.event!;
  const date = row.next?.date ?? null;
  const prices = P3_PATHS.eventPrices(row.id);
  // m.when starts with the date already shown as the title.
  const place = date ? m.when?.split(', ').slice(1).join(', ') : m.when;
  const small = [m.title, place].filter(Boolean).join(' \u00b7 ');
  const [orders, ...ordersWord] = (m.who ?? '').split(' ');
  const [money, ...moneyWord] = (m.money ?? '').split(' ');
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const tiles = [
    m.big && { key: 'sold', num: String(m.big.sold), lab: m.big.of !== null ? `of ${m.big.of} sold` : date === c.today ? 'Sold tonight' : 'Sold', go: null },
    m.who && { key: 'orders', num: orders, lab: cap(ordersWord.join(' ')), go: onWho },
    m.money && { key: 'money', num: money, lab: cap(moneyWord.join(' ')), go: onMoney },
  ].filter((t): t is { key: string; num: string; lab: string; go: (() => void) | null } => !!t);
  return (
    <TixWeek c={c} title={date ? fullDate(date, c.today) : m.title} small={<div className="evs-l2" data-testid="r4-tix-when">{date ? small : place}</div>}
      pill={m.pill} testId="r4-tix" id={row.id} face="ready"
      foot={<Link to={prices} className="evs-btn evs-share" data-testid="r4-tix-primary">Price and batches</Link>}>
      {stripe}
      {tiles.length > 0 && (
        <div className="nh-tiles" data-cols={tiles.length} data-testid="r4-tix-big">
          {tiles.map((t) => <button key={t.key} type="button" className="nh-tile" disabled={!t.go} onClick={t.go ?? undefined}><span className="nh-num">{t.num}</span><span className="nh-lab">{t.lab}</span></button>)}
        </div>
      )}
      <div className="nb-chips">
        <button type="button" className="nb-chip" onClick={onWho} data-testid="r4-tix-who">Who bought</button>
        {m.money && <button type="button" className="nb-chip" onClick={onMoney} data-testid="r4-tix-money">Money and payouts</button>}
      </div>
      {m.batch && (
        <div className="nb-facts" data-testid="r4-tix-batch-line">
          <Link to={prices} className="nb-fact" data-testid="r4-tix-batches">
            <span className="nb-fact-main"><span className="nb-fact-l">{m.batch.openWhy ?? m.batch.line}</span><span className="nb-fact-v">Price and batches</span></span>
            <span className="nb-fact-go">{'\u203a'}</span>
          </Link>
        </div>
      )}
      {m.batch?.open && (
        <button type="button" className="wk-wide" disabled={!!m.batch.openWhy || opening} onClick={onOpenNow} data-testid="r4-tix-open-now">{opening ? 'Opening\u2026' : 'Open now'}</button>
      )}
      {openMsg && <p role="alert" className="nb-why wk-problem">{openMsg}</p>}
      {!m.money && <p className="nb-why">You see counts. The owner sees the money.</p>}
      {sheets}
    </TixWeek>
  );
}

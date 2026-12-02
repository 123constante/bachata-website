import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { fullDate } from '../../shared/dateWords';
import { P3_PATHS } from '../shell/paths';
import type { EventChoice } from './EventChoice';
import type { R4TicketsModel } from './r4TicketsModel';

/** Tickets tab, new look (flag organiserLookTickets). Same data and commands as R4Tickets.tsx; all styles inline, light only (.claude/rules/dashboard-look.md). Money screen: look only. */
const INK = '#1d0a03';
const MUTED = '#5f5248';
const LINE = '#e4dbd2';
export const TIX_CARD: CSSProperties = { background: '#fff', border: `1px solid ${LINE}`, borderRadius: 20, padding: '22px 20px 20px', color: INK };
export const TIX_BTN: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 52, marginTop: 20, border: 0, borderRadius: 15, background: '#f0703a', color: INK, fontSize: 17, fontWeight: 600, fontFamily: 'inherit', textDecoration: 'none', boxSizing: 'border-box', cursor: 'pointer' };
const QUIET: CSSProperties = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 44, minWidth: 44, padding: '0 16px', border: `1px solid ${LINE}`, borderRadius: 15, background: '#fff', color: INK, fontSize: 16, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer', boxSizing: 'border-box' };
const NOTE: CSSProperties = { fontSize: 16, color: MUTED, margin: '8px 0 0' };
const KICKER: CSSProperties = { color: '#a8461a', fontSize: 14, fontWeight: 600, margin: '0 0 6px' };
const H1: CSSProperties = { fontSize: 28, fontWeight: 700, lineHeight: 1.15, margin: 0, color: INK };
const ROW: CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, padding: '6px 20px', color: INK, textDecoration: 'none', boxSizing: 'border-box', width: '100%', background: 'none', border: 0, borderTop: `1px solid ${LINE}`, fontFamily: 'inherit', fontSize: 17, textAlign: 'left', cursor: 'pointer' };
const PAGE: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 28, background: '#fff', color: INK, padding: '8px 0' };
const TAG_OK: CSSProperties = { background: '#e2f4ea', color: '#17663f' };
const TAG_WARN: CSSProperties = { background: '#fde8dc', color: '#8a3510' };

export function TixPage({ children, testId, id, face }: { children: ReactNode; testId?: string; id?: string; face: string }) {
  return <div style={PAGE} data-v2="1" data-face={face} data-testid={testId} data-id={id}>{children}</div>;
}

/** A white card with a heading, one short line and (optionally) the one big button. */
export function TixHero({ title, children, testId, role, h1 }: { title: string; children?: ReactNode; testId?: string; role?: 'alert'; h1?: boolean }) {
  return (
    <section style={TIX_CARD} data-testid={testId} role={role}>
      {h1 ? <h1 style={H1}>{title}</h1> : <h2 style={H1}>{title}</h2>}
      {children}
    </section>
  );
}
export const TixNote = ({ children, testId }: { children: ReactNode; testId?: string }) => <p style={NOTE} data-testid={testId}>{children}</p>;
export const TixBig = ({ children, testId, ...rest }: { children: ReactNode; testId?: string; disabled?: boolean; onClick?: () => void }) => (
  <button type="button" style={{ ...TIX_BTN, opacity: rest.disabled ? 0.5 : 1 }} data-testid={testId} {...rest}>{children}</button>
);
export const TixQuiet = ({ children, ...rest }: { children: ReactNode; 'data-testid'?: string; disabled?: boolean; onClick?: () => void }) => (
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

export function TicketsEmptyV2({ c, m, stripe, draftCard, onAdd, sheet }: { c: EventChoice; m: R4TicketsModel; stripe: ReactNode; draftCard: ReactNode | null; onAdd: () => void; sheet: ReactNode }) {
  return (
    <TixPage testId="r4-tix-empty" face="empty">
      {stripe}
      <NightPickV2 c={c} />
      <TixHero title="Add your first ticket" h1>
        <TixNote>Add your first ticket and it goes on sale on the event page.</TixNote>
        <TixBig disabled={!!m.addWhy} onClick={onAdd} testId="r4-tix-add">+ Add a ticket</TixBig>
        {!draftCard && m.addWhy && <TixNote testId="r4-tix-add-why">{m.addWhy}</TixNote>}
      </TixHero>
      {draftCard}
      {sheet}
    </TixPage>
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
  const heading = date ? fullDate(date, c.today) : m.title;
  const tag = m.pill ? (m.pill.tone === 'ok' ? TAG_OK : TAG_WARN) : null;
  const prices = P3_PATHS.eventPrices(row.id);
  const chev = <span aria-hidden="true" style={{ color: MUTED }}>&rsaquo;</span>;
  return (
    <TixPage testId="r4-tix" id={row.id} face="ready">
      {stripe}
      <section style={TIX_CARD} data-testid="r4-tix-card">
        <p style={KICKER}>
          {heading !== m.title && <span>{m.title}</span>}
          {m.pill && tag && <span style={{ ...tag, marginLeft: heading !== m.title ? 8 : 0, padding: '2px 10px', borderRadius: 99, fontSize: 13 }} data-testid="r4-tix-pill">{m.pill.word}</span>}
        </p>
        <h1 style={H1}>{heading}</h1>
        {m.when && <p style={NOTE} data-testid="r4-tix-when">{m.when}</p>}
        {m.big && (
          <div data-testid="r4-tix-big">
            <p style={{ margin: '16px 0 0', display: 'flex', alignItems: 'baseline', gap: 12 }}>
              <span style={{ fontSize: 72, fontWeight: 700, lineHeight: 1 }}>{m.big.sold}</span>
              <span style={{ fontSize: 17, color: MUTED }}>tickets sold</span>
            </p>
            {m.big.of !== null && <p style={NOTE}>{`of ${m.big.of} sold`}</p>}
            {m.big.pct !== null && (
              <div role="img" aria-label={m.big.label} data-testid="r4-tix-bar" style={{ height: 6, borderRadius: 3, background: '#efe8e1', margin: '10px 0 0', overflow: 'hidden' }}>
                <div style={{ width: `${m.big.pct}%`, height: 6, background: '#f0703a' }} />
              </div>
            )}
          </div>
        )}
        <Link to={prices} style={TIX_BTN} data-testid="r4-tix-primary">Price and batches</Link>
      </section>
      {c.rows.length > 1 && <NightPickV2 c={c} />}
      <div style={{ ...TIX_CARD, padding: 0, overflow: 'hidden' }} data-testid="r4-tix-rows">
        <div>
          <Link to={prices} style={{ ...ROW, borderTop: 0 }} data-testid="r4-tix-batches">
            <span style={{ flex: 1 }}>Price and batches</span>{chev}
          </Link>
          {m.batch && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '0 20px 12px' }} data-testid="r4-tix-batch-line">
              <p style={{ ...NOTE, margin: 0, flex: 1, fontSize: 14 }}>{m.batch.openWhy ?? m.batch.line}</p>
              {m.batch.open && (
                <TixQuiet disabled={!!m.batch.openWhy || opening} onClick={onOpenNow} data-testid="r4-tix-open-now">{opening ? 'Opening\u2026' : 'Open now'}</TixQuiet>
              )}
            </div>
          )}
          {openMsg && <p role="alert" style={{ margin: 0, padding: '0 20px 12px', fontSize: 14, color: '#9a1c1c' }}>{openMsg}</p>}
        </div>
        <button type="button" style={ROW} onClick={onWho} data-testid="r4-tix-who">
          <span style={{ flex: 1 }}>Who bought</span>
          {m.who && <span style={{ color: MUTED, fontSize: 16 }}>{m.who}</span>}{chev}
        </button>
        {m.money && (
          <button type="button" style={ROW} onClick={onMoney} data-testid="r4-tix-money">
            <span style={{ flex: 1 }}>Money and payouts</span>
            <span style={{ color: MUTED, fontSize: 16 }}>{m.money}</span>{chev}
          </button>
        )}
      </div>
      {!m.money && <p style={{ ...NOTE, margin: 0 }}>You see counts. The owner sees the money.</p>}
      {sheets}
    </TixPage>
  );
}

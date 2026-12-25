import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { HUB_COPY, hubSteps } from './model';
import { nextTicketTarget } from './connectReturn';
import type { HomeOrganiser } from '../../shared/selfServeApi';
import type { StripeState } from '../../tickets/ticketModel';
import type { StartView } from './GetPaid';

/** Get paid, new look (flag organiserLookTickets). LOOK ONLY: every prop is computed by GetPaid.tsx, no read or command lives here. All styles inline, light only. */
const INK = '#1d0a03'; const MUTED = '#5f5248'; const LINE = '#e4dbd2'; const ACC = '#a8461a';
const TAG_OK: CSSProperties = { background: '#e2f4ea', color: '#17663f' };
const TAG_WARN: CSSProperties = { background: '#fde8dc', color: '#8a3510' };
const TAG_QUIET: CSSProperties = { background: '#fff', color: MUTED, border: `1px solid ${LINE}` };
const TAG_BY_STATE: Record<StripeState, CSSProperties> = { none: TAG_QUIET, started: TAG_WARN, waiting: TAG_WARN, connected: TAG_OK };

const PAGE: CSSProperties = { background: '#fff', color: INK, fontFamily: "'Inter Variable', system-ui, sans-serif", minHeight: '100vh', boxSizing: 'border-box' };
const STACK: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 28, padding: '20px 16px 40px' };
const CARD: CSSProperties = { background: '#fff', border: `1px solid ${LINE}`, borderRadius: 20, padding: 20, color: INK, boxSizing: 'border-box' };
const HEAD: CSSProperties = { color: INK, fontSize: 28, fontWeight: 700, lineHeight: 1.15, margin: 0 };
const SUB: CSSProperties = { fontSize: 16, color: MUTED, margin: '8px 0 0' };
const BTN: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 52, marginTop: 16, border: 0, borderRadius: 99, background: '#1d0a03', color: '#ffffff', fontSize: 17, fontWeight: 600, fontFamily: 'inherit', textDecoration: 'none', boxSizing: 'border-box', cursor: 'pointer' };
const LINKBTN: CSSProperties = { minHeight: 44, padding: '0 4px', border: 0, background: 'none', color: ACC, textDecoration: 'underline', fontSize: 16, fontFamily: 'inherit', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', textAlign: 'left' };
const TAG: CSSProperties = { display: 'inline-block', fontSize: 14, fontWeight: 600, padding: '4px 10px', borderRadius: 999 };
const NOTE: CSSProperties = { fontSize: 16, color: MUTED, margin: '8px 0 0' };
const WARN: CSSProperties = { fontSize: 16, color: '#8a3510', background: '#fde8dc', borderRadius: 15, padding: '12px 14px', margin: 0 };
const ERR: CSSProperties = { fontSize: 16, color: '#9a1c1c', margin: '12px 0 0' };

export function FrameV2({ title, back, children, testId }: { title?: string; back: { to: string; label: string }; children: ReactNode; testId?: string }) {
  return (
    <div data-look="v2" data-testid={testId} style={PAGE}>
      <header style={{ padding: '14px 16px 0' }}>
        <Link to={back.to} data-testid={title ? 'org-back' : undefined} style={{ ...LINKBTN, textDecoration: 'none' }}>&larr; {back.label}</Link>
        {title && <h1 style={{ ...HEAD, marginTop: 4 }}>{title}</h1>}
      </header>
      <main style={STACK}>{children}</main>
    </div>
  );
}

/** Loading / error / empty states. */
export function StateV2({ title, testId, children }: { title: string; testId: string; children?: ReactNode }) {
  return (
    <section data-look="v2" data-testid={testId} role={testId.endsWith('error') ? 'alert' : undefined} style={CARD}>
      <h2 style={{ ...HEAD, fontSize: 22 }}>{title}</h2>
      {children && <div style={NOTE}>{children}</div>}
    </section>
  );
}
export const RetryV2 = ({ onClick }: { onClick: () => void }) => <button type="button" onClick={onClick} style={{ ...BTN, background: '#fff', color: '#1d0a03', border: `1px solid ${LINE}` }}>Try again</button>;
export const LinkV2 = ({ to, testId, children }: { to: string; testId?: string; children: ReactNode }) => <Link to={to} data-testid={testId} style={LINKBTN}>{children}</Link>;

export function BackToV2({ to, label, big }: { to: string | null; label: string; big?: boolean }) {
  if (!to) return null;
  return <Link to={to} data-testid="tix-getpaid-back-to" style={big ? { ...BTN, marginTop: 0 } : { ...LINKBTN, textDecoration: 'none' }}>{label}</Link>;
}

export function AddTicketV2({ org, idPrefix }: { org: HomeOrganiser; idPrefix: string }) {
  const next = nextTicketTarget(org);
  return (
    <>
      {next.why && <p style={NOTE} data-testid={`${idPrefix}-why`}>{next.why}</p>}
      <Link to={next.to} style={BTN} data-testid={idPrefix}>Add a ticket</Link>
    </>
  );
}

const Tick = ({ done }: { done: boolean }) => <span aria-hidden="true" data-done={done} style={{ width: 20, height: 20, borderRadius: 999, flex: '0 0 20px', boxSizing: 'border-box', border: `2px solid ${done ? '#17663f' : LINE}`, background: done ? '#e2f4ea' : '#fff' }} />;
export function StepsV2({ steps, testId }: { steps: readonly { key: string; label: string; done: boolean }[]; testId?: (k: string) => string | undefined }) {
  return (
    <ul style={{ listStyle: 'none', margin: '12px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
      {steps.map((s) => (
        <li key={s.key} data-done={s.done} data-testid={testId?.(s.key)} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 44, fontSize: 16 }}>
          <Tick done={s.done} />
          <span>{s.label}<span style={{ position: 'absolute', left: -9999 }}>{s.done ? ': done' : ': not yet'}</span></span>
        </li>
      ))}
    </ul>
  );
}

export function MoneyV2({ sold, gross, note }: { sold: string; gross: string; note: string }) {
  const stat = (label: string, n: string, id: string) => (
    <div data-testid={id} style={{ ...CARD, flex: 1 }}>
      <span style={{ display: 'block', fontSize: 16, color: MUTED }}>{label}</span>
      <span style={{ display: 'block', fontSize: 40, fontWeight: 700, lineHeight: 1.1 }}>{n}</span>
    </div>
  );
  return (
    <section aria-label="Money so far" data-testid="tix-money">
      <h2 style={{ ...HEAD, fontSize: 22 }}>Money so far</h2>
      <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>{stat('Sold', sold, 'tix-money-sold')}{stat('Sales', gross, 'tix-money-gross')}</div>
      <p data-testid="tix-money-note" style={NOTE}>{note}</p>
    </section>
  );
}

/** organiserGuardsB (P371): payouts still off = the last step ("you're done") is not ticked. */
export const hubStepsOf = (state: StripeState, more?: boolean) =>
  hubSteps(state).map((s) => (more && s.key === 'done' ? { ...s, label: hubSteps('none')[2].label, done: false } : s));

export interface GetPaidCtx {
  org: HomeOrganiser; state: StripeState; tag: string; title: string; body: string;
  owner: boolean; manager: boolean; canGo: boolean; more?: boolean; switchedOff: boolean; busy: boolean; note: string | null; hub: boolean;
  backNote: string | null; still: boolean; backWords: { off: string; leave: string; ownerAsk: string; open: string; open2: string };
  go: () => void; again: () => void; check: () => void;
  backLink: ReactNode; extra: ReactNode;
}

export function GetPaidBodyV2(c: GetPaidCtx) {
  const connected = c.state === 'connected' && !c.more; // payouts still off (guards B): not yet "done", keep the Stripe button
  const live = c.state === 'connected';
  const big = (label: string, onClick: () => void, id: string, disabled = false) => (
    <button type="button" style={{ ...BTN, opacity: disabled ? 0.6 : 1 }} disabled={disabled} aria-busy={c.busy || undefined} onClick={onClick} data-testid={id}>{label}</button>
  );
  return (
    <>
      {c.backLink}
      {c.backNote && !c.still && <p style={WARN} role="status" data-testid="tix-getpaid-back">{c.backNote}</p>}
      {c.still && (
        <div data-testid="tix-getpaid-still">
          <p style={WARN} role="status" data-testid="tix-getpaid-back">Still checking.</p>
          {big('Check again', c.again, 'tix-getpaid-check-again')}
        </div>
      )}
      {c.hub ? (
        <section style={CARD} data-testid="tix-hub" data-state={c.state}>
          {connected && <p role="status" data-testid="tix-hub-connected" style={{ ...TAG, ...TAG_OK, margin: 0 }}>{HUB_COPY.connected}</p>}
          <h2 style={{ ...HEAD, fontSize: 22, marginTop: connected ? 12 : 0 }}>{HUB_COPY.label}</h2>
          <StepsV2 steps={hubStepsOf(c.state, c.more)} testId={(k) => `tix-hub-step-${k}`} />
          {c.more && c.switchedOff && <p style={{ ...WARN, marginTop: 12 }} role="status" data-testid="tix-getpaid-off">{c.backWords.off}</p>}
          {!connected && !(c.more && c.switchedOff) && big(c.busy ? 'Opening Stripe\u2026' : c.more ? c.backWords.open : c.state === 'started' ? HUB_COPY.finish : HUB_COPY.connect, c.go, 'tix-hub-go', c.busy)}
          {c.note && <p role="alert" style={ERR} data-testid="tix-getpaid-note">{c.note}</p>}
          <p style={NOTE} data-testid="tix-hub-note">{HUB_COPY.note}</p>
          {live && c.manager && <AddTicketV2 org={c.org} idPrefix="tix-getpaid-add" />}
        </section>
      ) : (
        <section style={CARD} data-testid="tix-getpaid-card" data-state={c.state}>
          <span style={{ ...TAG, ...TAG_BY_STATE[c.state] }} data-testid="tix-getpaid-tag">{c.tag}</span>
          <h2 data-testid="tix-getpaid-title" style={{ ...HEAD, marginTop: 12 }}>{c.title}</h2>
          <p style={SUB}>{c.body}</p>
          {c.switchedOff && <p style={{ ...WARN, marginTop: 12 }} role="status" data-testid="tix-getpaid-off">{c.backWords.off}</p>}
          {!connected && !c.owner && <p style={NOTE} id="tix-getpaid-why" data-testid="tix-getpaid-why">{c.backWords.ownerAsk}</p>}
          {c.owner && !connected && !c.switchedOff && big(c.busy && c.state !== 'waiting' ? 'Opening Stripe\u2026' : c.backWords.open, c.state === 'waiting' ? c.check : c.go, 'tix-getpaid-go', !c.canGo || c.busy)}
          {c.owner && c.state === 'waiting' && !c.switchedOff && (
            <button type="button" style={LINKBTN} disabled={!c.canGo || c.busy} aria-busy={c.busy || undefined} onClick={c.go} data-testid="tix-getpaid-open">{c.busy ? 'Opening Stripe\u2026' : c.backWords.open2}</button>
          )}
          {c.note && <p role="alert" style={ERR} data-testid="tix-getpaid-note">{c.note}</p>}
          {live && c.manager && <AddTicketV2 org={c.org} idPrefix="tix-getpaid-add" />}
          {c.canGo && <p style={NOTE}>{c.backWords.leave}</p>}
        </section>
      )}
      {c.extra}
    </>
  );
}


export function StartBodyV2({ v, state, busy, note, switchedOff, go, again, add }: { v: StartView; state: StripeState; busy: boolean; note: string | null; switchedOff: boolean; go: () => void; again: () => void; add: ReactNode }) {
  return (
    <section style={CARD} data-testid="getpaid-start-card" data-state={state}>
      <h1 data-testid="getpaid-start-title" style={HEAD}>{v.heading}</h1>
      {v.asks && (
        <div data-testid="getpaid-start-asks" style={{ marginTop: 16 }}>
          <strong style={{ fontSize: 16 }}>What Stripe will ask you</strong>
          <ul style={{ margin: '8px 0 0', paddingLeft: 20, listStyle: 'disc', fontSize: 16, color: MUTED }}>{STRIPE_ASKS.map((a) => <li key={a}>{a}</li>)}</ul>
          <p style={NOTE}>Stripe asks. We never see it.</p>
        </div>
      )}
      {v.status && <p style={{ ...WARN, marginTop: 12 }} role="status" data-testid="getpaid-start-status">{v.status}</p>}
      {v.note && v.ownerOnly && (
        <div style={{ ...NOTE, marginTop: 12 }} data-testid="getpaid-start-note" data-owner-only="true">
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: INK }}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
            Owner only
          </strong>
          <p style={{ margin: '4px 0 0' }}>{v.note}</p>
        </div>
      )}
      {v.note && !v.ownerOnly && <p style={switchedOff ? { ...WARN, marginTop: 12 } : NOTE} role={switchedOff ? 'status' : undefined} data-testid="getpaid-start-note">{v.note}</p>}
      {v.primary?.kind === 'connect' && <button type="button" style={BTN} disabled={busy} aria-busy={busy || undefined} onClick={go} data-testid="getpaid-start-go">{busy ? 'Opening Stripe\u2026' : v.primary.label}</button>}
      {v.primary?.kind === 'check' && <button type="button" style={BTN} onClick={again} data-testid="getpaid-start-check">{v.primary.label}</button>}
      {v.primary?.kind === 'add' && add}
      {v.secondary && <button type="button" style={{ ...LINKBTN, marginTop: 8 }} disabled={busy} aria-busy={busy || undefined} onClick={go} data-testid="getpaid-start-open">{busy ? 'Opening Stripe\u2026' : v.secondary.label}</button>}
      {note && <p role="alert" style={ERR} data-testid="getpaid-start-error-note">{note}</p>}
    </section>
  );
}
const STRIPE_ASKS = ['Your name and date of birth', 'Your bank details, so it can pay you', 'A few words on what you sell'] as const;

export function RowV2({ to, tag, tone }: { to: string; tag: string | null; tone: StripeState | null }) {
  return (
    <Link to={to} data-testid="tix-you-getpaid" style={{ ...CARD, display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, textDecoration: 'none' }}>
      <span style={{ flex: 1 }}>
        <span style={{ display: 'block', fontSize: 17, fontWeight: 600, color: INK }}>Get paid</span>
        <span style={{ display: 'block', fontSize: 16, color: MUTED }}>Stripe pays ticket money into your bank</span>
      </span>
      {tag && <span style={{ ...TAG, ...TAG_BY_STATE[tone ?? "none"] }} data-testid="tix-you-getpaid-tag">{tag}</span>}
      <span aria-hidden="true" style={{ color: MUTED }}>&rsaquo;</span>
    </Link>
  );
}

import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { hubSteps } from './model';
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

export function AddTicketV2({ org, idPrefix }: { org: HomeOrganiser; idPrefix: string }) {
  const next = nextTicketTarget(org);
  return (
    <>
      {next.why && <p style={NOTE} data-testid={`${idPrefix}-why`}>{next.why}</p>}
      <Link to={next.to} style={BTN} data-testid={idPrefix}>Add a ticket</Link>
    </>
  );
}

/** organiserGuardsB (P371): payouts still off = the last step ("you're done") is not ticked. */
export const hubStepsOf = (state: StripeState, more?: boolean) =>
  hubSteps(state).map((s) => (more && s.key === 'done' ? { ...s, label: hubSteps('none')[2].label, done: false } : s));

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

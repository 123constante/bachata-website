import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { flags } from '@/lib/featureFlags';
import {
  PAYOUTS_ASK_OWNER,
  isOwner,
  NOT_SWITCHED_ON,
  STRIPE_COPY,
  OPEN_STRIPE_LABEL,
  canManage,
  canSetUpPayouts,
  formatCount,
  formatPence,
  reasonMessage,
  setupLine,
  setupSteps,
  totalsOf,
  type StripeState,
  type TypeSales,
} from '@/modules/organiser/tickets/ticketModel';
import type { HomeOrganiser } from '@/modules/organiser/shared/selfServeApi';
import { isListedSeries } from '@/modules/organiser/shared/homeModel';
import { teamOf } from '@/modules/organiser/shared/selfServeApi';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { P3Link, RetryButton as OldRetry, StateCard as OldState } from '@/modules/organiser/p3/screens/parts';
import { AddTicketV2, FrameV2, LinkV2, RetryV2, RowV2, StartBodyV2, StateV2, hubStepsOf } from '@/modules/organiser/p3/tickets/GetPaidV2';
import { hasLiveEvent, payingOrganiser, useP3Home, useStartOnboarding, useStripe, useSummary } from '@/modules/organiser/p3/tickets/data';
import { HUB_COPY, TONE_CLASS, getPaidRowTag, stripeNudgeV2On } from '@/modules/organiser/p3/tickets/model';
import { P3_TICKET_PATHS } from '@/modules/organiser/p3/tickets/paths';
import { GO_BACK_LABEL, backToEventLabel, readReturnTo, returnToSeriesId, withReturnTo } from '@/modules/organiser/flows/doneState';
import { CONNECT_RETURN_EVERY_MS, CONNECT_RETURN_FOR_MS, nextTicketTarget, returnKindOf, useConnectReturn } from '@/modules/organiser/p3/tickets/connectReturn';

import '@/modules/organiser/p3/v2/eventShell.css';
import '@/modules/organiser/p3/v2/nightBody.css';
import '@/modules/organiser/p3/v2/nightHub.css';
// New look (flag organiserLookTickets): the same parts, drawn by GetPaidV2.tsx; flag OFF is the old markup untouched.
const StateCard = (p: { title: string; children: React.ReactNode; testId: string }) => (flags.organiserLookTickets ? <StateV2 {...p} /> : <OldState {...p} />);
const RetryButton = ({ onClick }: { onClick: () => void }) => (flags.organiserLookTickets ? <RetryV2 onClick={onClick} /> : <OldRetry onClick={onClick} />);

const BACK_NOTE = {
  return: 'Back from Stripe. We are checking it now; it can take a minute to show as connected.',
  refresh: 'That Stripe link ran out. Tap the button to carry on where you left off.',
} as const;
/** Back from Stripe (or a link that ran out) while Stripe is checking: nothing is left to fill in. */
const BACK_NOTE_WAITING = 'Back from Stripe. It is checking your details, which is usually quick. Tap Check again in a minute.';

/** The Get paid card's title and body on the Get paid screen (the shipped STRIPE_COPY; "none" names no event). */
const screenCopy = (s: StripeState, switchedOff: boolean): { title: string; body: string } => {
  if (s === 'none') return { title: STRIPE_COPY.none.action as string, body: switchedOff ? STRIPE_COPY.none.body : `${STRIPE_COPY.none.body} Free tickets work without it.` };
  return { title: STRIPE_COPY[s].title(''), body: STRIPE_COPY[s].body };
};

/** Sold and Sales as two big number tiles, with the rarer counts on one line under them (the shipped NumberCards' words). */
export function MoneySoFar({ types }: { types: readonly TypeSales[] }) {
  const t = totalsOf(types);
  const extra = [
    t.ordersPending > 0 ? `${formatCount(t.ordersPending)} waiting for payment` : null,
    t.discountsPence > 0 ? `${formatPence(t.discountsPence)} off with promo codes` : null,
    t.refundedPence > 0 ? `${formatPence(t.refundedPence)} refunded` : null,
    t.ordersDisputed > 0 ? `${formatCount(t.ordersDisputed)} disputed` : null,
  ].filter(Boolean);
  return (
    <section aria-label="Money so far" className="wk-gp-part" data-testid="tix-money">
      <div className="nh-tiles" data-cols={2}>
        <div className="nh-tile" data-testid="tix-money-sold"><span className="nh-num">{formatCount(t.ticketsSold)}</span><span className="nh-lab">Sold</span></div>
        <div className="nh-tile" data-testid="tix-money-gross"><span className="nh-num">{formatPence(t.grossPence)}</span><span className="nh-lab">Sales</span></div>
      </div>
      <p className="nb-why wk-say" data-testid="tix-money-note">
        Ticket money before Stripe&rsquo;s fees.{extra.length > 0 ? ` ${extra.join(', ')}.` : ''}
      </p>
    </section>
  );
}

/** You > Get paid (route you/get-paid): Stripe state, the Connect button, setup and money so far. */
/** True when a path (before `?`) is the Get paid route itself: a returnTo there would draw a link back to this screen. */
function isGetPaidPath(path: string): boolean {
  const base = P3_TICKET_PATHS.getPaid().split('?')[0];
  const p = path.split('?')[0].split('#')[0].replace(/\/+$/, '');
  return p === base;
}

/** The way back to where the organiser came from: a round chip, or a bar button when it is the main way on. */
function BackToLink({ returnTo, className = 'nb-chip wk-go' }: { returnTo: string | null; className?: string }) {
  if (!returnTo) return null;
  const label = returnToSeriesId(returnTo) ? backToEventLabel(null) : GO_BACK_LABEL;
  return <Link className={className} to={returnTo} data-testid="tix-getpaid-back-to">{label}</Link>;
}

/**
 * Get paid in the Weekly layout (owner 2026-12-23): back to You, the Stripe state as the pill, one centred
 * title with a small line, the parts in one column, and the main action in the sticky bar.
 * No './week.css' import here (css order, see week.css).
 */
function WeekFrame({ testId, pill, small, see, main, children }: { testId?: string; pill?: React.ReactNode; small?: React.ReactNode; see?: React.ReactNode; main?: React.ReactNode; children: React.ReactNode }) {
  return (
    <main className="p3-main" data-testid={testId}>
      <div className="ev2 ev2-look ev2-page evs-page wk wk-getpaid">
        <div className="evs-top">
          <Link className="evs-back" to={P3_PATHS.you} data-testid="org-back">{'\u2039'} You</Link>
          {pill ?? <span />}
        </div>
        <div className="evs-date">
          <div className="evs-mid">
            <h1 className="evs-l1">Get paid</h1>
            {small}
          </div>
        </div>
        <div className="nb-root">{children}</div>
        {main && (
          <div className="evs-foot">
            <div className={see ? 'evs-btns' : 'evs-btns wk-one'}>{see}{main}</div>
          </div>
        )}
      </div>
    </main>
  );
}

/** Loading, error and empty faces: a heading, a line, and round chips for what to do next. */
function WeekState({ title, testId, children }: { title: string; testId: string; children?: React.ReactNode }) {
  return (
    <div className="wk-gp-state" data-testid={testId} role={testId.endsWith('error') ? 'alert' : undefined}>
      <h3 className="wk-head">{title}</h3>
      {children}
    </div>
  );
}
const Say = ({ children }: { children: React.ReactNode }) => <p className="nb-why wk-say">{children}</p>;
const TryAgain = ({ onClick }: { onClick: () => void }) => (
  <div className="nb-chips"><button type="button" className="nb-chip wk-go" onClick={onClick}>Try again</button></div>
);

/** Steps as blocks, one per step, each saying Done or Not yet. */
function WeekSteps({ steps, testId }: { steps: readonly { key: string; label: string; done: boolean }[]; testId?: (k: string) => string | undefined }) {
  return (
    <ul className="wk-blocks wk-gp-steps">
      {steps.map((s) => (
        <li key={s.key} className="nnt-block wk-block" data-done={s.done} data-testid={testId?.(s.key)}>
          <b>{s.label}</b>
          <small>{s.done ? 'Done' : 'Not yet'}</small>
        </li>
      ))}
    </ul>
  );
}

function GetPaidContent() {
  const home = useP3Home();
  const [params, setParams] = useSearchParams();
  const org = payingOrganiser(home.data, params.get('o'));
  const stripeParam = params.get('stripe');
  // Read once on arrival, then dropped from the URL so a reload does not repeat the note.
  const [back] = useState(() => returnKindOf(stripeParam));
  // The screen the organiser came from (Go live's payouts row): kept across Stripe and offered as the way back.
  const rawReturnTo = readReturnTo(params.toString());
  const returnTo = rawReturnTo && !isGetPaidPath(rawReturnTo) ? rawReturnTo : null;
  useEffect(() => {
    if (!stripeParam) return;
    const next = new URLSearchParams(params);
    next.delete('stripe');
    setParams(next, { replace: true });
  }, [stripeParam, params, setParams]);

  const backChip = returnTo ? <div className="nb-chips"><BackToLink returnTo={returnTo} /></div> : null;
  if (home.isPending) {
    return <WeekFrame>{backChip}<WeekState title={'Loading\u2026'} testId="tix-getpaid-loading"><Say>This takes a second.</Say></WeekState></WeekFrame>;
  }
  if (home.isError) {
    return (
      <WeekFrame>
        {backChip}
        <WeekState title={'We couldn\u2019t load your page'} testId="tix-getpaid-home-error">
          <Say>Check your connection, then try again.</Say>
          <TryAgain onClick={() => void home.refetch()} />
        </WeekState>
      </WeekFrame>
    );
  }
  if (!org) {
    return (
      <WeekFrame>
        <WeekState title="No organiser page yet" testId="tix-getpaid-nopage">
          <Say>Set up your organiser page first, then come back here to get paid for tickets.</Say>
          <div className="nb-chips"><Link className="nb-chip wk-go" to={P3_PATHS.start} data-testid="tix-getpaid-setup">Set up your page</Link></div>
        </WeekState>
      </WeekFrame>
    );
  }
  return <GetPaidBody org={org} back={back} returnTo={returnTo} />;
}

/** You > Get paid (route you/get-paid): the Weekly layout, the same frame the other You screens use. */
export function GetPaidScreen() {
  return <GetPaidContent />;
}

const MORE_LABEL = 'Finish setting up with Stripe';
const OPENING = 'Opening Stripe\u2026';

function GetPaidBody({ org, back, returnTo }: { org: HomeOrganiser; back: 'return' | 'refresh' | null; returnTo: string | null }) {
  const { query, state } = useStripe(org.id);
  // Review 1520-r1 F3: only the owner's summary keeps pence once parsed.
  const summary = useSummary(org.id, isOwner(org.role));
  const { go, busy, note, switchedOff } = useStartOnboarding(org.id, undefined, returnTo ? withReturnTo(P3_TICKET_PATHS.getPaid(org.id), returnTo) : undefined);
  const manager = canManage(org.role);
  const { phase, again } = useConnectReturn(back === 'return' && canSetUpPayouts(org.role), state === 'connected', () => query.refetch());
  const backChip = returnTo ? <div className="nb-chips"><BackToLink returnTo={returnTo} /></div> : null;
  if (query.isPending && query.fetchStatus !== 'idle') {
    return <WeekFrame testId="tix-getpaid">{backChip}<WeekState title={'Loading your payment set-up\u2026'} testId="tix-getpaid-stripe-loading"><Say>This takes a second.</Say></WeekState></WeekFrame>;
  }
  if (query.isError || !state) {
    return (
      <WeekFrame testId="tix-getpaid">
        {backChip}
        <WeekState title="We could not read your payment set-up." testId="tix-getpaid-error">
          <Say>Check your connection, then try again.</Say>
          <TryAgain onClick={() => void query.refetch()} />
        </WeekState>
      </WeekFrame>
    );
  }
  const copy = screenCopy(state, switchedOff);
  const tag = STRIPE_COPY[state];
  const types = summary.data?.ok ? summary.data.types : null;
  const steps = types ? setupSteps(state, types) : null;
  // Slice 2 (PQ1): payouts are the owner's. Anyone else is told to ask the owner, with no button and no amounts.
  const owner = isOwner(org.role);
  // organiserGuardsB (P371): a connected account whose payouts are off keeps a way into Stripe.
  // Depends on stripeNudgeV2 (the V2 hub owns the Finish button); with V2 off the old card stays exactly as today.
  const more = flags.organiserGuardsB && stripeNudgeV2On() && owner && state === 'connected' && (query.data as { payouts_enabled?: unknown } | null | undefined)?.payouts_enabled === false;
  const canGo = owner && (state !== 'connected' || more) && !switchedOff;
  const hub = stripeNudgeV2On() && (state === 'connected' || (owner && !switchedOff && (state === 'none' || state === 'started')));
  // payouts still off (guards B): not yet "done", keep the Stripe button
  const connected = state === 'connected' && !more;
  const still = !!back && state !== 'connected' && phase === 'timeout';
  const backNote = back && state !== 'connected' && phase !== 'timeout' ? (state === 'waiting' ? BACK_NOTE_WAITING : BACK_NOTE[back]) : null;
  const next = state === 'connected' && manager ? nextTicketTarget(org) : null;

  // The sticky bar holds two buttons at most: the main one, and one more beside it. Any other action is a round chip above.
  const hasGo = hub ? !connected && !(more && switchedOff) : owner && !connected && !switchedOff;
  const hasOpen = !hub && owner && state === 'waiting' && !switchedOff;
  const backMain = state === 'connected' && !!returnTo;
  const order = [hasGo && 'go', backMain && 'back', hasOpen && 'open', next && 'add'].filter(Boolean) as string[];
  const place = (k: string) => (k === order[0] ? 'evs-btn evs-share' : k === order[1] ? 'evs-btn evs-see' : 'nb-chip wk-go');
  const acts: Record<string, React.ReactNode> = {
    go: hub ? (
      <button key="go" type="button" className={place('go')} disabled={busy} aria-busy={busy || undefined} onClick={() => void go()} data-testid="tix-hub-go">
        {busy ? OPENING : more ? MORE_LABEL : state === 'started' ? HUB_COPY.finish : HUB_COPY.connect}
      </button>
    ) : (
      <button key="go" type="button" className={place('go')} disabled={!canGo || busy} aria-busy={busy || undefined} onClick={() => void (state === 'waiting' ? query.refetch() : go())} data-testid="tix-getpaid-go">
        {busy && state !== 'waiting' ? OPENING : more ? MORE_LABEL : tag.action ?? ''}
      </button>
    ),
    back: <BackToLink key="back" returnTo={returnTo} className={place('back')} />,
    open: (
      <button key="open" type="button" className={place('open')} disabled={!canGo || busy} aria-busy={busy || undefined} onClick={() => void go()} data-testid="tix-getpaid-open">
        {busy ? OPENING : OPEN_STRIPE_LABEL}
      </button>
    ),
    add: next ? <Link key="add" className={place('add')} to={next.to} data-testid="tix-getpaid-add">Add a ticket</Link> : null,
  };
  const rest = order.slice(2);

  const below = (
    <>
      {owner && hasLiveEvent(org) && steps && steps.some((s) => !s.done) && (
        <section className="wk-gp-part" aria-label={setupLine(steps)} data-testid="tix-setup">
          <h3 className="wk-head" data-testid="tix-setup-line">{setupLine(steps)}</h3>
          <WeekSteps steps={steps} />
        </section>
      )}
      {owner && summary.isError && (
        <WeekState title="We could not load your sales." testId="tix-money-error">
          <TryAgain onClick={() => void summary.refetch()} />
        </WeekState>
      )}
      {owner && summary.data && !summary.data.ok && <p className="nb-why wk-say" data-testid="tix-money-refused">{reasonMessage(summary.data.reason)}</p>}
      {owner && summary.data?.moneyVisible === true && types && types.length > 0 && <MoneySoFar types={types} />}
    </>
  );
  const small = hub
    ? (connected ? <div className="evs-l2" role="status" data-testid="tix-hub-connected">{HUB_COPY.connected}</div> : <div className="evs-l2">{HUB_COPY.label}</div>)
    : <div className="evs-l2" data-testid="tix-getpaid-title">{copy.title}</div>;
  return (
    <WeekFrame
      testId="tix-getpaid"
      pill={<span className="evs-pill" data-tone={state === 'connected' ? undefined : state === 'none' ? 'grey' : 'warn'} data-testid="tix-getpaid-tag">{tag.tag}</span>}
      small={small}
      see={order[1] ? acts[order[1]] : null}
      main={order[0] ? acts[order[0]] : null}
    >
      {!backMain && backChip}
      {rest.length > 0 && <div className="nb-chips">{rest.map((k) => acts[k])}</div>}
      {backNote && !still && <p className="nb-why wk-say wk-gp-warn" role="status" data-testid="tix-getpaid-back">{backNote}</p>}
      {still && (
        <div className="wk-gp-state" data-testid="tix-getpaid-still">
          <p className="nb-why wk-say wk-gp-warn" role="status" data-testid="tix-getpaid-back">Still checking.</p>
          <div className="nb-chips"><button type="button" className="nb-chip wk-go" onClick={() => again()} data-testid="tix-getpaid-check-again">Check again</button></div>
        </div>
      )}
      {connected && below}
      {hub ? (
        <section className="wk-gp-part" data-testid="tix-hub" data-state={state}>
          {!connected && <WeekSteps steps={hubStepsOf(state, more)} testId={(k) => `tix-hub-step-${k}`} />}
          {more && switchedOff && <p className="nb-why wk-say wk-gp-warn" role="status" data-testid="tix-getpaid-off">{NOT_SWITCHED_ON}</p>}
          {note && <p role="alert" className="nb-why wk-say wk-problem" data-testid="tix-getpaid-note">{note}</p>}
          {next?.why && <p className="nb-why wk-say" data-testid="tix-getpaid-add-why">{next.why}</p>}
          <p className="nb-why wk-say" data-testid="tix-hub-note">{HUB_COPY.note}</p>
        </section>
      ) : (
        <section className="wk-gp-part" data-testid="tix-getpaid-card" data-state={state}>
          <p className="nb-why wk-say">{copy.body}</p>
          {switchedOff && <p className="nb-why wk-say wk-gp-warn" role="status" data-testid="tix-getpaid-off">{NOT_SWITCHED_ON}</p>}
          {!connected && !owner && <p className="nb-why wk-say" id="tix-getpaid-why" data-testid="tix-getpaid-why">{PAYOUTS_ASK_OWNER}</p>}
          {note && <p role="alert" className="nb-why wk-say wk-problem" data-testid="tix-getpaid-note">{note}</p>}
          {next?.why && <p className="nb-why wk-say" data-testid="tix-getpaid-add-why">{next.why}</p>}
          {canGo && <p className="nb-why wk-say">You leave Bachata Calendar for Stripe and come back here when you finish.</p>}
        </section>
      )}
      {!connected && below}
    </WeekFrame>
  );
}


/** You's Get paid row: its right side states the Stripe state. Its own component so the You hub (W4a) mounts it as is. */
export function GetPaidRow() {
  const home = useP3Home();
  const org = payingOrganiser(home.data, null);
  const { state } = useStripe(org?.id);
  if (!org) return null;
  const tag = getPaidRowTag(state);
  if (flags.organiserLookTickets) return <RowV2 to={P3_TICKET_PATHS.getPaid(org.id)} tag={tag?.label ?? null} tone={state} />;
  return (
    <Link className="p3-card p3-status-row" to={P3_TICKET_PATHS.getPaid(org.id)} data-testid="tix-you-getpaid">
      <span className="p3-grow">
        <span className="p3-row-t p3-block">Get paid</span>
        <span className="p3-row-s">Stripe pays ticket money into your bank</span>
      </span>
      {tag && <span className={TONE_CLASS[tag.tone]} data-testid="tix-you-getpaid-tag">{tag.label}</span>}
      <span aria-hidden="true">&rsaquo;</span>
    </Link>
  );
}

/** Connected: the real next step, Add a ticket, opening the Tickets sheet of the right event. */
function AddTicketNext({ org, idPrefix }: { org: HomeOrganiser; idPrefix: string }) {
  const next = nextTicketTarget(org);
  if (flags.organiserLookTickets) return <AddTicketV2 org={org} idPrefix={idPrefix} />;
  return (
    <>
      {next.why && <p className="p3-note" data-testid={`${idPrefix}-why`}>{next.why}</p>}
      <Link className="p3-btn" style={BIG} to={next.to} data-testid={idPrefix}>Add a ticket</Link>
    </>
  );
}

/* ------------------------------------------------------------------------------------------
 * The single Get paid screen (route /account/p3/get-paid?o=<organiserId>): the page a WhatsApp
 * link lands on. ONE mapping (startView) decides the heading, the notes and the one primary
 * button for every role x Stripe state x arrival; the markup only draws it.
 * ---------------------------------------------------------------------------------------- */

const POLL_EVERY_MS = CONNECT_RETURN_EVERY_MS;
export const POLL_FOR_MS = CONNECT_RETURN_FOR_MS;
const STRIPE_ASKS = [
  'Your name and date of birth',
  'Your bank details, so it can pay you',
  'A few words on what you sell',
] as const;

export type StartArrival = 'fresh' | 'return' | 'refresh';
export type StartPhase = 'checking' | 'timeout' | null;
export interface StartView {
  heading: string;
  asks: boolean;
  status: string | null;
  note: string | null;
  /** A manager (not the owner) on an unconnected page: the note is drawn as an "Owner only" block, no button. */
  ownerOnly?: boolean;
  primary: { kind: 'connect' | 'add' | 'check'; label: string } | null;
  /** Waiting only: the plain way on to Stripe under Check again. */
  secondary: { kind: 'connect'; label: string } | null;
}

/** The ask-the-owner line: the owner's name when the home payload carries it, else "the page owner". */
export const askOwner = (org: HomeOrganiser): string => `${teamOf(org).find((m) => m.role === 'owner')?.displayName ?? 'The owner'} connects payments. Tickets stay off sale until then.`;

export function startView(i: { manager: boolean; owner: boolean; state: StripeState; arrival: StartArrival; phase: StartPhase; switchedOff: boolean; org: HomeOrganiser }): StartView {
  const ready = i.state === 'connected';
  if (ready) {
    return { heading: 'You\u2019re ready to sell tickets', asks: false, status: null, note: null, primary: i.manager ? { kind: 'add', label: 'Add a ticket' } : null, secondary: null };
  }
  const base = { heading: 'Get paid for your tickets', asks: true };
  if (!i.owner) return { ...base, status: null, note: askOwner(i.org), ownerOnly: true, primary: null, secondary: null };
  if (i.switchedOff) return { ...base, asks: false, status: null, note: NOT_SWITCHED_ON, primary: null, secondary: null };
  if (i.arrival === 'return' && i.phase === 'checking') return { ...base, asks: false, status: 'Checking with Stripe\u2026', note: null, primary: null, secondary: null };
  if (i.arrival === 'return' && i.phase === 'timeout') {
    return { ...base, asks: false, status: 'Stripe is still finishing. This can take a minute.', note: null, primary: { kind: 'check', label: 'Check again' }, secondary: i.state === 'waiting' ? { kind: 'connect', label: OPEN_STRIPE_LABEL } : null };
  }
  if (i.state === 'waiting') {
    return { ...base, asks: false, status: STRIPE_COPY.waiting.title('') + '.', note: STRIPE_COPY.waiting.body, primary: { kind: 'check', label: 'Check again' }, secondary: { kind: 'connect', label: OPEN_STRIPE_LABEL } };
  }
  const label = i.state === 'started' ? 'Carry on with Stripe' : 'Connect Stripe';
  return { ...base, status: null, note: i.arrival === 'refresh' ? 'That Stripe link ran out. Tap the button to carry on where you left off.' : null, primary: { kind: 'connect', label }, secondary: null };
}

const BIG = { minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' } as const;

function StartFrame({ children }: { children: React.ReactNode }) {
  if (flags.organiserLookTickets) return <FrameV2 testId="getpaid-start" back={{ to: P3_PATHS.home, label: 'Home' }}>{children}</FrameV2>;
  return (
    <div className="p3-theme p3-frame" data-testid="getpaid-start">
      <header className="p3-top">
        <Link className="p3-link" to={P3_PATHS.home} data-testid="getpaid-start-home" style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center' }}>&larr; Home</Link>
      </header>
      <main className="p3-main"><div className="p3-stack">{children}</div></main>
    </div>
  );
}

function StartBody({ org, arrival }: { org: HomeOrganiser; arrival: StartArrival }) {
  const { query, state } = useStripe(org.id);
  const { go, busy, note, switchedOff } = useStartOnboarding(org.id, 'start');
  const manager = canManage(org.role);
  const { phase, again } = useConnectReturn(arrival === 'return' && canSetUpPayouts(org.role), state === 'connected', () => query.refetch());
  if (query.isPending && query.fetchStatus !== 'idle') return <StateCard title="Loading&hellip;" testId="getpaid-start-loading">This takes a second.</StateCard>;
  if (query.isError || !state) {
    return (
      <StateCard title="We could not read your payment set-up." testId="getpaid-start-error">
        <p>Check your connection, then try again.</p>
        <RetryButton onClick={() => void query.refetch()} />
      </StateCard>
    );
  }
  const v = startView({ manager, owner: canSetUpPayouts(org.role), state, arrival, phase, switchedOff, org });
  if (flags.organiserLookTickets) {
    return <StartBodyV2 v={v} state={state} busy={busy} note={note} switchedOff={switchedOff} go={() => void go()} again={() => again()} add={<AddTicketNext org={org} idPrefix="getpaid-start-add" />} />;
  }
  return (
    <section className="p3-card p3-stack-s" data-testid="getpaid-start-card" data-state={state}>
      <h1 data-testid="getpaid-start-title" style={{ margin: 0, fontSize: 'var(--fs-title)' }}>{v.heading}</h1>
      {v.asks && (
        <div data-testid="getpaid-start-asks">
          <strong>What Stripe will ask you</strong>
          <ul className="p3-note" style={{ margin: '4px 0 0', paddingLeft: 20, listStyle: 'disc' }}>{STRIPE_ASKS.map((a) => <li key={a}>{a}</li>)}</ul>
          <p className="p3-note">Stripe asks. We never see it.</p>
        </div>
      )}
      {v.status && <p className="p3-warn" role="status" data-testid="getpaid-start-status">{v.status}</p>}
      {v.note && v.ownerOnly && (
        <div className="p3-note" data-testid="getpaid-start-note" data-owner-only="true">
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
            Owner only
          </strong>
          <p style={{ margin: '4px 0 0' }}>{v.note}</p>
        </div>
      )}
      {v.note && !v.ownerOnly && <p className={switchedOff ? 'p3-warn' : 'p3-note'} role={switchedOff ? 'status' : undefined} data-testid="getpaid-start-note">{v.note}</p>}
      {v.primary?.kind === 'connect' && (
        <button type="button" className="p3-btn" style={BIG} disabled={busy} aria-busy={busy || undefined} onClick={() => void go()} data-testid="getpaid-start-go">
          {busy ? 'Opening Stripe\u2026' : v.primary.label}
        </button>
      )}
      {v.primary?.kind === 'check' && (
        <button type="button" className="p3-btn" style={BIG} onClick={() => again()} data-testid="getpaid-start-check">{v.primary.label}</button>
      )}
      {v.primary?.kind === 'add' && (
        <AddTicketNext org={org} idPrefix="getpaid-start-add" />
      )}
      {v.secondary && (
        <button type="button" className="p3-link" style={{ minHeight: 44, textAlign: 'left' }} disabled={busy} aria-busy={busy || undefined} onClick={() => void go()} data-testid="getpaid-start-open">
          {busy ? 'Opening Stripe\u2026' : v.secondary.label}
        </button>
      )}
      {note && <p role="alert" className="p3-error" data-testid="getpaid-start-error-note">{note}</p>}
    </section>
  );
}

/** Route get-paid: its own full-screen frame, behind flags.organiserTicketing and AuthGuard. */
export function GetPaidStart() {
  const home = useP3Home();
  const [params, setParams] = useSearchParams();
  const wanted = params.get('o');
  const stripeParam = params.get('stripe');
  const [arrival] = useState<StartArrival>(() => returnKindOf(stripeParam) ?? 'fresh');
  useEffect(() => {
    if (!stripeParam) return;
    const next = new URLSearchParams(params);
    next.delete('stripe');
    setParams(next, { replace: true });
  }, [stripeParam, params, setParams]);

  if (home.isPending) return <StartFrame><StateCard title="Loading&hellip;" testId="getpaid-start-home-loading">This takes a second.</StateCard></StartFrame>;
  if (home.isError) {
    return (
      <StartFrame>
        <StateCard title="We couldn&rsquo;t load your page" testId="getpaid-start-home-error">
          <p>Check your connection, then try again.</p>
          <RetryButton onClick={() => void home.refetch()} />
        </StateCard>
      </StartFrame>
    );
  }
  const orgs = home.data?.organisers ?? [];
  if (orgs.length === 0) {
    return (
      <StartFrame>
        <StateCard title="No organiser page yet" testId="getpaid-start-nopage">
          <p>Set up your organiser page first, then come back here to get paid for tickets.</p>
          {flags.organiserLookTickets ? <LinkV2 to={P3_PATHS.start} testId="getpaid-start-setup">Set up your page</LinkV2> : <P3Link to={P3_PATHS.start} testId="getpaid-start-setup">Set up your page</P3Link>}
        </StateCard>
      </StartFrame>
    );
  }
  // A link for a page that is not on this account never quietly shows another page.
  if (wanted && !orgs.some((o) => o.id === wanted)) {
    return (
      <StartFrame>
        <StateCard title="This link is for a page that is not on your account" testId="getpaid-start-wrong">
          <p>You may be signed in with a different email. Go to your own pages from Home.</p>
          {flags.organiserLookTickets ? <LinkV2 to={P3_PATHS.home} testId="getpaid-start-wrong-home">Go to Home</LinkV2> : <P3Link to={P3_PATHS.home} testId="getpaid-start-wrong-home">Go to Home</P3Link>}
        </StateCard>
      </StartFrame>
    );
  }
  const org = payingOrganiser(home.data, wanted);
  if (!org) return null;
  return <StartFrame><StartBody org={org} arrival={arrival} /></StartFrame>;
}


import type { ComponentProps, CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { fullDate } from '../../shared/dateWords';
import { RaffleRow } from '../events/raffle/RaffleParts';
import { P3NightGoing } from '../screens/P3Going';
import { P3_BASE, P3_PATHS } from '../shell/paths';
import { EVENT_PARAM } from './eventChoiceModel';
import { R4GuestList, useGuestListLine } from './R4GuestList';
import { R4NightRefund } from './R4NightRefund';
import type { R4Door, R4Tile } from './r4Model';
import type { R4NightModel } from './r4NightModel';
import { R4_MONEY_COPY } from './r4MoneyModel';

/** Night page, new look (flag organiserLookNight). Same data as `Night` in R4Night.tsx; all styles inline, light only (.claude/rules/dashboard-look.md). */
const CARD: CSSProperties = { background: '#fff', border: '1px solid #e4dbd2', borderRadius: 20, padding: '22px 20px 20px', color: '#1d0a03' };
const BTN: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 52, marginTop: 20, border: 0, borderRadius: 15, background: '#f0703a', color: '#1d0a03', fontSize: 17, fontWeight: 600, fontFamily: 'inherit', textDecoration: 'none', boxSizing: 'border-box', cursor: 'pointer' };
const KICKER: CSSProperties = { color: '#a8461a', fontSize: 14, fontWeight: 600, margin: '0 0 6px' };
const NOTE: CSSProperties = { fontSize: 16, color: '#5f5248', margin: '8px 0 0' };
const LINK: CSSProperties = { minHeight: 44, minWidth: 44, padding: 0, border: 0, background: 'none', color: '#a8461a', textDecoration: 'underline', fontSize: 16, fontFamily: 'inherit', cursor: 'pointer' };
const ROW: CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, padding: '6px 20px', color: '#1d0a03', textDecoration: 'none', boxSizing: 'border-box', width: '100%', background: 'none', border: 0, borderTop: '1px solid #e4dbd2', fontFamily: 'inherit', fontSize: 17, textAlign: 'left', cursor: 'pointer' };

export interface R4NightV2Props {
  id: string;
  m: R4NightModel;
  door: R4Door | null;
  today: string;
  nightOn: boolean;
  nightDate: string | null;
  ticketing: boolean;
  moneyTile: R4Tile | null;
  moneyQuiet: string | null;
  /** the door read errored (not pending): only then do we say ticket sales could not be read */
  doorError: boolean;
  moneyError: boolean;
  onMoneyRetry: () => void;
  refundNights: ReadonlyArray<{ occurrenceId: string; date: string }>;
  raffleNight: ComponentProps<typeof RaffleRow>['night'] | null;
  onRaffleOpen: () => void;
  shareWhy: string | null;
  said: string | null;
  onShare: () => void;
  cancelOpen: boolean;
  onCancelOpen: () => void;
  cancelSheet: ReactNode;
  toast: ReactNode;
  /** festival with flag festivalHeadliners on: show the Headliners row */
  headliners?: boolean;
  /** Festival top (flags organiserMatchEventPage + festival): replaces the back link and the card's name, date, repeat and share lines. */
  festivalTop?: ReactNode;
}

function RowLink({ to, label, sub, testId }: { to: string; label: string; sub?: string; testId: string }) {
  return (
    <Link to={to} style={ROW} data-testid={testId}>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block' }}>{label}</span>
        {sub && <span style={{ display: 'block', fontSize: 14, color: '#5f5248' }}>{sub}</span>}
      </span>
      <span aria-hidden="true" style={{ color: '#5f5248' }}>&rsaquo;</span>
    </Link>
  );
}

export function R4NightV2(p: R4NightV2Props) {
  const { id, m } = p;
  const sold = m.tiles.find((t) => t.key === 'sold') ?? null;
  const cameIn = m.tiles.find((t) => t.key === 'in') ?? null;
  const heading = p.nightOn && p.nightDate ? fullDate(p.nightDate, p.today) : m.title;
  const tonight = p.nightOn && p.nightDate === p.today && !!p.door;
  const guestsOn = p.ticketing && p.nightOn;
  // The embedded guest list says "N of M checked in" or "No tickets yet" itself; only then drop our copy of that line.
  const guestLine = useGuestListLine(id, guestsOn);
  const fest = !!p.festivalTop;
  // Festival: the white card shows only when it has something to say.
  const cardHas = !fest || tonight || !!(p.nightOn && (sold || cameIn)) || !!p.moneyTile || p.moneyError || !p.nightOn || (p.nightOn && p.ticketing && p.doorError && !sold);
  const shareBtnStyle: CSSProperties = { ...BTN, opacity: p.shareWhy ? 0.5 : 1 };
  return (
    <div data-testid="r4-night" data-id={id} data-v2="1" className={fest ? 'ev2 ev2-page v2-page evs-page' : undefined} data-face={!p.nightOn ? 'no-night' : tonight ? 'tonight' : 'upcoming'} style={{ display: 'flex', flexDirection: 'column', gap: 28, background: '#fff', color: '#1d0a03', padding: fest ? '10px 16px 110px' : '8px 0' }}>
      {fest ? <div>{p.festivalTop}</div> : <Link to={P3_PATHS.events} style={{ ...LINK, display: 'inline-flex', alignItems: 'center', textDecoration: 'none', alignSelf: 'flex-start' }} data-testid="r4-night-back">&larr; Events</Link>}
      {cardHas && <section style={CARD} data-testid="r4-night-card">
        {!fest && <p style={KICKER}>
          {heading !== m.title && <span data-testid="r4-night-name">{m.title}</span>}
          {m.pill && <span style={{ marginLeft: heading !== m.title ? 8 : 0, padding: '2px 10px', borderRadius: 99, background: '#fde8dc', color: '#8a3510', fontSize: 13 }} data-testid="r4-night-pill">{m.pill.word}</span>}
        </p>}
        {!fest && <h1 style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.15, margin: 0 }} data-testid="r4-night-title">{heading}</h1>}
        {!fest && m.when && <p style={NOTE} data-testid="r4-night-when">{m.when}</p>}
        {!fest && m.repeat && <p style={NOTE} data-testid="r4-night-repeat">{m.repeat}</p>}
        {p.nightOn && sold && (
          <p style={{ margin: '16px 0 0', display: 'flex', alignItems: 'baseline', gap: 12 }}>
            <span style={{ fontSize: 72, fontWeight: 700, lineHeight: 1 }} data-testid="r4-night-big">{sold.value}</span>
            <span style={{ fontSize: 17, color: '#5f5248' }}>tickets sold</span>
          </p>
        )}
        {p.nightOn && sold && sold.value === '0' && guestLine !== 'empty' && <p style={NOTE} data-testid="r4-night-empty">No tickets sold yet</p>}
        {p.nightOn && cameIn && guestLine !== 'checked' && <p style={NOTE} data-testid="r4-night-checked">{cameIn.value} checked in</p>}
        {p.nightOn && !sold && p.ticketing && p.doorError && <p style={NOTE} data-testid="r4-night-nocount">We could not read ticket sales just now. Everything else here still works.</p>}
        {p.moneyTile && (
          <p style={NOTE} data-testid="r4-night-money">{p.moneyTile.label} {p.moneyTile.value}{p.moneyQuiet && <> &middot; <span data-testid="r4-night-money-quiet">{p.moneyQuiet}</span></>}</p>
        )}
        {p.moneyError && (
          <p style={NOTE} role="alert" data-testid="r4-night-money-error">{R4_MONEY_COPY.error} <button type="button" style={LINK} onClick={p.onMoneyRetry}>{R4_MONEY_COPY.retry}</button></p>
        )}
        {!p.nightOn && <p style={NOTE} data-testid="r4-night-nonight">No live night to show here. Use Edit this night to change the dates or go live.</p>}
        {p.nightOn && (tonight ? (
          <Link to={P3_PATHS.eventDoor(id)} style={BTN} data-testid="r4-night-primary">Open door scanner</Link>
        ) : fest ? null : (
          <button type="button" style={{ ...BTN, minHeight: 52 }} onClick={p.onShare} disabled={!!p.shareWhy} data-testid="r4-night-primary">Share this night</button>
        ))}
        {!fest && p.nightOn && !tonight && p.shareWhy && <p style={NOTE} data-testid="r4-night-share-why">{p.shareWhy}</p>}
        {!fest && p.said && <p style={NOTE} role="status">{p.said}</p>}
      </section>}

      {p.nightOn && <P3NightGoing seriesId={id} seriesName={m.title} nightKey={{ date: p.nightDate ?? '' }} testId="r4-night-going" />}
      {p.refundNights.map((n) => <R4NightRefund key={n.occurrenceId} seriesId={id} occurrenceId={n.occurrenceId} date={n.date} />)}
      {guestsOn && <div id="r4-night-guests" data-testid="r4-night-guests"><R4GuestList seriesId={id} embedded /></div>}
      {p.raffleNight && <section aria-label="Raffle" data-testid="r4-night-raffle"><RaffleRow night={p.raffleNight} onOpen={p.onRaffleOpen} /></section>}

      <div style={{ ...CARD, padding: 0, overflow: 'hidden' }} data-testid="r4-night-rows">
        {guestsOn && (
          <button type="button" style={{ ...ROW, borderTop: 0 }} data-testid="r4-night-guests-row" onClick={() => document.getElementById('r4-night-guests')?.scrollIntoView?.({ behavior: 'smooth' })}>
            <span style={{ flex: 1 }}>Guest list</span><span aria-hidden="true" style={{ color: '#5f5248' }}>&rsaquo;</span>
          </button>
        )}
        {!fest && (tonight || !p.nightOn) && (
          <button type="button" style={guestsOn ? ROW : { ...ROW, borderTop: 0 }} onClick={p.onShare} disabled={!!p.shareWhy} data-testid="r4-night-share-row">
            <span style={{ flex: 1 }}>Share this night{p.shareWhy && <span style={{ display: 'block', fontSize: 14, color: '#5f5248' }} data-testid="r4-night-share-why">{p.shareWhy}</span>}</span>
          </button>
        )}
        {!fest && p.ticketing && <RowLink to={`${P3_BASE}/tickets?${EVENT_PARAM}=${encodeURIComponent(id)}`} label="Tickets" testId="r4-night-tickets" />}
        <RowLink to={P3_PATHS.eventEdit(id)} label="Edit this night" sub="Name, date, place, price, repeats" testId="r4-night-edit" />
        {!fest && p.headliners && <RowLink to={`${P3_PATHS.event(id)}/headliners`} label="Headliners" sub="Up to 6 names dancers see first" testId="r4-night-headliners" />}
        {!fest && <RowLink to={P3_PATHS.eventDetails(id)} label="Description and pictures" testId="r4-night-details" />}
        <RowLink to={P3_PATHS.eventDates(id)} label="All dates" testId="r4-night-dates" />
        <RowLink to={P3_PATHS.eventAll(id)} label="More settings" sub="Prices, repeats, status, organisers" testId="r4-night-more" />
        <button type="button" style={{ ...ROW, color: '#b3261e', opacity: m.cancel.on ? 1 : 0.5 }} onClick={p.onCancelOpen} disabled={!m.cancel.on} data-testid="r4-night-cancel">Cancel this night</button>
      </div>
      {!m.cancel.on && <p style={{ ...NOTE, marginTop: -20 }} data-testid="r4-night-cancel-why">{m.cancel.why}</p>}
      {p.cancelOpen && p.cancelSheet}
      {p.toast}
    </div>
  );
}

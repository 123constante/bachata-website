// @vitest-environment jsdom
/** Home ticket as one card (VITE_ENABLE_HOME_ONE_CARD): table-driven over the 11 mockup cases. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { cleanup, render, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({ view: { kind: 'loading' } as unknown }));
vi.mock('@/modules/organiser/p3/door/doorFlags', () => ({ ticketDoorCode: true }));
vi.mock('@/modules/tickets/TicketQrCode', () => ({ default: () => <svg data-testid="ticket-qr" role="img" /> }));
vi.mock('../../../nights/partyWeekApi', () => ({ PARTY_WEEK_ENABLED: () => false }));
vi.mock('../../../nights/partyWeekPickerLazy', () => ({ PartyWeekPicker: () => null }));
vi.mock('../../../tickets/useTicketCard', () => ({ useTicketCard: () => ({ view: h.view, retry: () => undefined }) }));
vi.mock('../../../nights/useMyNights', () => ({
  useMyNights: () => ({ on: false, isLoading: false, isError: false, retry: () => undefined, todayKey: '2099-01-01', nights: { upcoming: [], past: [] }, goingCount: 0 }),
}));

import PosterStubs from '../PosterStubs';
import PosterHome from '../PosterHome';
import PosterHomePlain from '../PosterHomePlain';
import { CITY_LONDON, makeProfile } from '../../../../api/fixtures';
import type { CardTicket } from '../../../tickets/model';

const mk = (n: number, o: Partial<CardTicket> = {}): CardTicket => ({
  ticketId: `t${n}`, typeName: 'General entry', qrToken: `tok${n}`, shortCode: `ABC${n}XYZ`, checkedIn: false, eventTitle: 'Bachata Night', eventDate: '2099-01-05', ...o,
} as CardTicket);
const many = (n: number, o: Partial<CardTicket> = {}) => Array.from({ length: n }, (_, i) => mk(i + 1, o));
const on = () => vi.stubEnv('VITE_ENABLE_HOME_ONE_CARD', 'true');
const txt = () => document.body.textContent ?? '';
const PROFILE = makeProfile({ first_name: 'Ana', based_city_id: CITY_LONDON.id });

type Row = { name: string; tickets: CardTicket[]; today?: string; booked?: boolean; check: () => void };
const rows: Row[] = [
  { name: 'one valid', tickets: many(1), check: () => {
    expect(screen.getByText('Bachata Night')).toBeTruthy();
    expect(screen.getByText('Mon 5 Jan')).toBeTruthy();
    expect(screen.getByText('Door code')).toBeTruthy();
    expect(txt()).not.toMatch(/Admit one|for you|1\/1|\d of \d/);
  } },
  { name: 'spread 3', tickets: many(3).map((t, i) => ({ ...t, checkedIn: i === 0 })), check: () => {
    // a used ticket forces the fan; red lines count 1..3
    for (const s of ['1 of 3', '2 of 3', '3 of 3']) expect(screen.getByText(s)).toBeTruthy();
  } },
  { name: 'pile 3', tickets: many(3), check: () => {
    expect(txt()).toMatch(/3 tickets \u00b7 this one\u2019s yours/);
    expect(screen.getAllByTestId('ticket-qr')).toHaveLength(1);
  } },
  { name: 'mixed names', tickets: [mk(1, { typeName: 'Full pass' })], check: () => expect(screen.getByText('Full pass')).toBeTruthy() },
  { name: 'long title', tickets: [mk(1, { eventTitle: 'Bachata Sensual Social Night with Live DJ at The Loft' })], check: () => expect(document.querySelector('.stub.one .ev')).toBeTruthy() },
  { name: 'tonight', tickets: [mk(1)], today: '2099-01-05', check: () => expect(screen.getByText('Tonight')).toBeTruthy() },
  { name: 'not tonight', tickets: [mk(1)], today: '2099-01-04', check: () => expect(screen.queryByText('Tonight')).toBeNull() },
  { name: 'refunded', tickets: [mk(1, { qrToken: null })], check: () => {
    expect(screen.getByText('Refunded')).toBeTruthy(); expect(screen.queryByTestId('ticket-qr')).toBeNull(); expect(screen.getByText('Bachata Night')).toBeTruthy();
  } },
  { name: 'cancelled', tickets: [mk(1, { eventCancelled: true })], check: () => expect(screen.getByText('Cancelled')).toBeTruthy() },
  { name: 'used', tickets: [mk(1, { checkedIn: true })], check: () => expect(document.querySelector('.q > .vstamp.ink')?.textContent).toBe('Checked in') },
  { name: 'passed', tickets: [mk(1, { eventDate: '2020-01-05' })], check: () => { expect(screen.getByText('Past')).toBeTruthy(); expect(screen.queryByText('Tonight')).toBeNull(); } },
  { name: 'booked line', tickets: many(1), booked: true, check: () => expect(screen.getByText('You\u2019re booked.')).toBeTruthy() },
  { name: 'booked line sits above Show all', tickets: many(3), booked: true, check: () => { const b = screen.getByText('You\u2019re booked.'); const btn = screen.getByText(/Show all 3 tickets/); expect(b.compareDocumentPosition(btn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy(); } },
  { name: 'no booked line unless asked', tickets: many(1), check: () => expect(screen.queryByText(/booked/)).toBeNull() },
  { name: 'missing date', tickets: [mk(1, { eventDate: null })], check: () => expect(txt()).not.toMatch(/Invalid|NaN|undefined/) },
  { name: 'garbage date', tickets: [mk(1, { eventDate: 'soon' })], check: () => expect(txt()).not.toMatch(/Invalid|NaN|undefined/) },
];

describe('PosterStubs one card (flag ON)', () => {
  afterEach(() => { cleanup(); vi.unstubAllEnvs(); });
  it.each(rows)('$name', (r) => {
    on();
    render(<PosterStubs tickets={r.tickets} todayKey={r.today} youreBooked={r.booked} />);
    r.check();
  });
  it('loading ghost has no words', () => {
    on();
    render(<PosterStubs tickets={[]} ghost />);
    expect(screen.getByTestId('poster-stubs-ghost')).toBeTruthy();
    expect(txt()).toBe('');
    expect(screen.getByTestId('poster-stubs-ghost').querySelector('.bar0')).toBeNull();
  });
});

describe('flag unset keeps today\u2019s markup', () => {
  afterEach(() => { cleanup(); vi.unstubAllEnvs(); });
  it('old stub and old ghost', () => {
    render(<PosterStubs tickets={many(1)} />);
    expect(screen.getByText('Admit one')).toBeTruthy();
    expect(txt()).not.toMatch(/\d of \d/);
    cleanup();
    render(<PosterStubs tickets={[]} ghost />);
    expect(txt()).toMatch(/Admit one/);
  });
});

describe('Home screens (flag ON)', () => {
  afterEach(() => { cleanup(); vi.unstubAllEnvs(); });
  it('plain Home: no hero over a ticket, loading is the ghost', () => {
    on();
    h.view = { kind: 'tickets', tickets: many(1) };
    const p = () => <MemoryRouter><PosterHomePlain profile={PROFILE} went={3} night={null} goingCount={0} focusLoading={false} rate={null} /></MemoryRouter>;
    const { container, rerender } = render(p());
    expect(container.querySelector('.hero')).toBeNull();
    expect(screen.getByText('Bachata Night')).toBeTruthy();
    h.view = { kind: 'loading' };
    rerender(p());
    expect(screen.getByTestId('poster-plain-loading').getAttribute('role')).toBe('status');
    expect(screen.getByTestId('poster-stubs-ghost')).toBeTruthy();
  });
  it('after-pay Home: "You\u2019re booked." under the card, no hero name', () => {
    on();
    h.view = { kind: 'tickets', tickets: many(1) };
    const { container } = render(<MemoryRouter><PosterHome profile={PROFILE} went={3} rate={null} /></MemoryRouter>);
    expect(screen.getByText('You\u2019re booked.')).toBeTruthy();
    expect(container.querySelector('.hero')).toBeNull();
  });
  it('after-pay Home, all finished: only "Last night out"', () => {
    on();
    h.view = { kind: 'tickets', tickets: many(1, { eventDate: '2020-01-05' }) };
    const { container } = render(<MemoryRouter><PosterHome profile={PROFILE} went={3} rate={null} /></MemoryRouter>);
    expect(container.querySelector('.hero .kick')?.textContent).toBe('Last night out');
    expect(container.querySelector('.hero .ename')).toBeNull();
    expect(screen.queryByText(/booked/)).toBeNull();
  });
});

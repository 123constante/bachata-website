// @vitest-environment jsdom
/**
 * Sign-up poster S7: the ticket screen for a buyer with an unfinished profile
 * (flags.dancerSignupPoster ON + incomplete). Flag OFF = today's screen. All mocked at the API edge.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const h = vi.hoisted(() => ({ poster: true, onboarding: true, postpay: true }));
const fetchMyTickets = vi.hoisted(() => vi.fn());
const fetchOrderQr = vi.hoisted(() => vi.fn());
const readOrderStatus = vi.hoisted(() => vi.fn());

vi.mock('@/lib/featureFlags', () => ({ flags: { publicTicketing: true, get dancerSignupPoster() { return h.poster; } } }));
vi.mock('@/lib/postpayTicketsTabFlag', () => ({ get POSTPAY_TICKETS_TAB_ENABLED() { return h.postpay; } }));
vi.mock('@/lib/buyerOnboardingFlag', () => ({ get BUYER_ONBOARDING_ENABLED() { return h.onboarding; } }));
vi.mock('@/modules/tickets/myTicketsApi', () => ({ fetchMyTickets, fetchOrderQr }));
vi.mock('@/modules/tickets/ticketCheckoutApi', () => ({ readOrderStatus }));
vi.mock('@/modules/tickets/TicketQrCode', () => ({ default: () => <svg data-testid="ticket-qr" /> }));
// The lead/follow card reads the profile (needs a query client); its own file is TicketRoleCard.test.tsx.
const left = vi.hoisted(() => ({ now: null as unknown, asked: [] as boolean[] }));
// The box's two reads have their own file (screens/__tests__/questionDoors.test.tsx); here only what they answer.
vi.mock('../useThingsLeft', () => ({ useThingsLeft: (enabled: boolean) => { left.asked.push(enabled); return enabled ? left.now : null; } }));
vi.mock('../TicketRoleCard', () => ({ TicketRoleCard: () => null }));

import TicketsScreen, { FINISH_BAR } from '../TicketsScreen';
import { POSTER_COPY, moreTicketsLine, posterPlan, type CardTicket } from '../model';
import { ProfileSheetProvider } from '../../../shell/profileSheet';

const TOKEN = 'tok_secret_should_never_render';
const addDays = (n: number) => {
  const d = new Date(Date.now() + n * 86400000);
  return d.toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
};
const row = (id: string, over: Record<string, unknown> = {}) => ({
  ticketId: id, typeName: 'Full pass', qrToken: TOKEN, checkedIn: false, shortCode: null, title: `Night ${id}`, date: addDays(5), occurrenceId: `o${id}`,
  nightCancelled: false, refunded: false, refundedPence: 0, ...over,
});
const own = (tickets: unknown[]) => fetchMyTickets.mockResolvedValue({ kind: 'ok', reply: { tickets, truncated: false, totalCount: tickets.length } });

const Where = () => { const l = useLocation(); return <div data-testid="where">{`${l.pathname}${l.search}`}</div>; };
const SEVEN = { kind: 'box', left: 7, next: 'What do we call you?' };
const mount = (incomplete = true, url = '/app/tickets', viewOnly = false, things: unknown = incomplete ? SEVEN : null) => {
  left.now = things;
  return render(
    <MemoryRouter initialEntries={[url]}>
      <ProfileSheetProvider incomplete={incomplete} viewOnly={viewOnly}>
        <Routes>
          <Route path="/app/tickets" element={<TicketsScreen />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </ProfileSheetProvider>
    </MemoryRouter>,
  );
};
const settle = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

beforeEach(() => {
  h.poster = true;
  h.onboarding = true;
  h.postpay = true;
  sessionStorage.clear();
  fetchMyTickets.mockReset();
  own([]);
  fetchOrderQr.mockReset();
  readOrderStatus.mockReset();
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('flag OFF: today\u2019s screen exactly', () => {
  it('shows the amber bar and the old card, no poster box', async () => {
    h.poster = false;
    own([row('1')]);
    mount();
    expect(await screen.findByTestId('tickets-card-qr')).toBeTruthy();
    expect(screen.getByText(FINISH_BAR)).toBeTruthy();
    expect(screen.queryByTestId('tickets-profile-box')).toBeNull();
    expect(screen.queryByTestId('tickets-mini')).toBeNull();
  });
});

describe('flag ON + complete profile: unchanged', () => {
  it('keeps the old card and no poster box', async () => {
    own([row('1')]);
    mount(false);
    expect(await screen.findByTestId('tickets-card-qr')).toBeTruthy();
    expect(screen.queryByTestId('tickets-profile-box')).toBeNull();
    expect(screen.queryByTestId('tickets-finish-bar')).toBeNull();
  });
});

describe('flag ON: the box follows what is left', () => {
  it('basics done, musts missing: small QR, then the box; no locked Home', async () => {
    own([row('1')]);
    mount(false, '/app/tickets?o=order-1', false, { kind: 'box', left: 1, next: 'Looking for a dance partner?' });
    readOrderStatus.mockResolvedValue({ kind: 'error' });
    expect(screen.getByText('1 thing left')).toBeTruthy();
    expect(screen.getByText('Looking for a dance partner?')).toBeTruthy();
    expect(screen.queryByTestId('tickets-home-peek')).toBeNull();
    fireEvent.click(screen.getByTestId('tickets-profile-start'));
    expect(screen.getByTestId('where').textContent).toBe('/app/welcome?returnTo=%2Fapp%2Ftickets%3Fo%3Dorder-1&ask=1');
  });
  it('read pending or failed: the ticket, no box', async () => {
    own([row('1')]);
    mount(true, '/app/tickets', false, null);
    expect(await screen.findByTestId('tickets-mini')).toBeTruthy();
    expect(screen.queryByTestId('tickets-profile-box')).toBeNull();
  });
  it('view-only: the ticket, no box, nothing read', async () => {
    left.asked = [];
    own([row('1')]);
    mount(true, '/app/tickets', true);
    expect(await screen.findByTestId('tickets-mini')).toBeTruthy();
    expect(screen.queryByTestId('tickets-profile-box')).toBeNull();
    expect(left.asked.every((x) => !x)).toBe(true);
  });
});

describe('flag ON + unfinished profile', () => {
  it('one ticket: small QR, then the box; one tap opens the door view, nothing asked first', async () => {
    own([row('1')]);
    mount();
    const mini = await screen.findByTestId('tickets-mini');
    expect(screen.getByText(POSTER_COPY.tapToShow)).toBeTruthy();
    expect(screen.getByText('Your ticket is ready')).toBeTruthy();
    expect(screen.getByTestId('tickets-profile-box').textContent).toContain('(7 quick questions)');
    expect(mini.compareDocumentPosition(screen.getByTestId('tickets-profile-box')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByTestId('tickets-finish-bar')).toBeNull();
    fireEvent.click(mini);
    expect(screen.getByTestId('tickets-door-view')).toBeTruthy();
    expect(document.body.textContent).not.toContain(TOKEN);
    fireEvent.click(screen.getByTestId('tickets-big-close'));
    expect(screen.queryByTestId('tickets-door-view')).toBeNull();
  });

  it('Start goes to the welcome flow and back to tickets', async () => {
    mount();
    fireEvent.click(await screen.findByTestId('tickets-profile-start'));
    expect(screen.getByTestId('where').textContent).toBe('/app/welcome?returnTo=%2Fapp%2Ftickets&ask=1');
  });

  it('several tickets: nearest night first, "+N more tickets" shows the others', async () => {
    own([row('far', { date: addDays(20), title: 'Far night' }), row('near', { date: addDays(2), title: 'Near night' }), row('mid', { date: addDays(9), title: 'Mid night' })]);
    mount();
    const mini = await screen.findByTestId('tickets-mini');
    expect(mini.textContent).toContain('Near night');
    const more = screen.getByTestId('tickets-more');
    expect(more.textContent).toBe('+2 more tickets');
    fireEvent.click(more);
    expect(screen.queryByTestId('tickets-more')).toBeNull();
    expect(screen.getByTestId('tickets-mini-mid').textContent).toContain('Mid night');
    expect(screen.getByTestId('tickets-mini-far').textContent).toContain('Far night');
    expect(screen.getByTestId('tickets-profile-box')).toBeTruthy();
  });

  it('night over: the list read drops the ticket, the box stays', async () => {
    own([row('1', { date: '2020-01-01', title: 'Old night' })]);
    mount();
    expect(await screen.findByText(POSTER_COPY.none)).toBeTruthy();
    expect(screen.queryByTestId('tickets-mini')).toBeNull();
    expect(screen.getByTestId('tickets-profile-box')).toBeTruthy();
  });

  it('refunded: no QR, says so, box stays', async () => {
    own([row('1', { refunded: true, qrToken: null })]);
    mount();
    expect(await screen.findByText(POSTER_COPY.refunded)).toBeTruthy();
    expect(screen.queryByTestId('ticket-qr')).toBeNull();
    expect(screen.getByTestId('tickets-profile-box')).toBeTruthy();
  });

  it('buyer onboarding OFF: a passed night is simply not listed (no QR), box stays', async () => {
    h.onboarding = false;
    own([row('1', { date: '2020-01-01' })]);
    mount();
    expect(await screen.findByText(POSTER_COPY.none)).toBeTruthy();
    expect(screen.queryByTestId('ticket-qr')).toBeNull();
    expect(screen.getByTestId('tickets-profile-box')).toBeTruthy();
  });

  it('cancelled night: no QR, box stays', async () => {
    own([row('1', { nightCancelled: true })]);
    mount();
    expect(await screen.findByText(POSTER_COPY.cancelled)).toBeTruthy();
    expect(screen.queryByTestId('tickets-mini')).toBeNull();
  });

  it('no tickets: says what happens, box stays', async () => {
    mount();
    expect(await screen.findByText(POSTER_COPY.none)).toBeTruthy();
    expect(screen.getByText(POSTER_COPY.noneLine)).toBeTruthy();
    expect(screen.getByTestId('tickets-profile-box')).toBeTruthy();
  });

  it('ticket with no date still shows its QR, without a date', async () => {
    own([row('1', { date: null })]);
    mount();
    const mini = await screen.findByTestId('tickets-mini');
    expect(mini.textContent).toBe(`Night 1${POSTER_COPY.tapToShow}`);
    fireEvent.click(mini);
    expect(screen.getByTestId('tickets-door-view')).toBeTruthy();
  });

  it('ticket with no QR token never draws a QR', async () => {
    own([row('1', { qrToken: null })]);
    mount();
    await settle();
    expect(screen.queryByTestId('ticket-qr')).toBeNull();
    expect(screen.queryByTestId('tickets-mini')).toBeNull();
    expect(screen.getByTestId('tickets-profile-box')).toBeTruthy();
  });

  it('still loading: skeleton and line, then the slow line after 8s, box visible throughout', async () => {
    vi.useFakeTimers();
    fetchMyTickets.mockReturnValue(new Promise(() => {}));
    mount();
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByText(POSTER_COPY.loading)).toBeTruthy();
    expect(screen.getByTestId('tickets-profile-box')).toBeTruthy();
    await act(async () => { vi.advanceTimersByTime(8100); });
    expect(screen.getByText(POSTER_COPY.slow)).toBeTruthy();
  });

  it('error + offline: says offline, Try again re-reads, box stays', async () => {
    const online = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    fetchMyTickets.mockResolvedValue({ kind: 'error' });
    mount();
    expect(await screen.findByText(POSTER_COPY.offline)).toBeTruthy();
    expect(screen.getByText(POSTER_COPY.offlineLine)).toBeTruthy();
    own([row('1')]);
    fireEvent.click(screen.getByTestId('tickets-card-retry'));
    expect(await screen.findByTestId('tickets-mini')).toBeTruthy();
    online.mockRestore();
  });

  it('signed out (no tickets readable): the empty card and the box, nothing breaks', async () => {
    fetchMyTickets.mockResolvedValue({ kind: 'signed_out' });
    mount();
    expect(await screen.findByText(POSTER_COPY.none)).toBeTruthy();
    expect(screen.getByTestId('tickets-profile-box')).toBeTruthy();
  });

  it('the locked Home peek opens the existing sheet (after-payment URL only)', async () => {
    mount(true, '/app/tickets?o=order-1');
    fireEvent.click(await screen.findByTestId('tickets-home-peek'));
    expect(screen.getByTestId('profile-sheet')).toBeTruthy();
  });

  it('no after-payment URL: no Home peek', async () => {
    mount();
    await screen.findByTestId('tickets-profile-box');
    expect(screen.queryByTestId('tickets-home-peek')).toBeNull();
  });

  it('small card: title, bare date text and last line sit in ONE span, no separate date span', async () => {
    own([row('1', { date: '2099-12-19', title: 'Example night' })]);
    mount();
    const mini = await screen.findByTestId('tickets-mini');
    const spans = mini.querySelectorAll('span:not(.dt-mini-qr)');
    expect(spans.length).toBe(1);
    expect(spans[0].querySelector('span')).toBeNull();
    expect(spans[0].textContent).toBe(`Example nightSat 19 Dec${POSTER_COPY.tapToShow}`);
    expect(screen.queryByTestId('tickets-mini-date')).toBeNull();
  });

  it('door view from the small card is a light card with Close, moves focus to Close on open, returns focus on close', async () => {
    own([row('1', { date: '2099-12-19', title: 'Example night' })]);
    mount();
    const mini = await screen.findByTestId('tickets-mini');
    mini.focus();
    fireEvent.click(mini);
    const door = screen.getByTestId('tickets-door-view');
    expect(door.getAttribute('role')).toBe('dialog');
    expect(door.className).toContain('dt-door-poster');
    expect(door.textContent).toContain('Show this at the door');
    expect(screen.getByTestId('tickets-big-close').textContent).toBe('Close');
    expect(document.activeElement).toBe(screen.getByTestId('tickets-big-close'));
    fireEvent.click(screen.getByTestId('tickets-big-close'));
    expect(screen.queryByTestId('tickets-door-view')).toBeNull();
    expect(document.activeElement).toBe(mini);
    fireEvent.click(mini);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('tickets-door-view')).toBeNull();
  });
});

describe('posterPlan (pure)', () => {
  const t = (id: string, date: string | null, extra: Partial<CardTicket> = {}): CardTicket => ({ ticketId: id, typeName: 'Pass', qrToken: 'q', checkedIn: false, shortCode: null, eventTitle: id, eventDate: date, ...extra } as CardTicket);
  it('puts undated tickets last and keeps ties in list order', () => {
    const p = posterPlan([t('nodate', null), t('b', '2030-01-02'), t('a', '2030-01-02')], () => 'valid');
    expect(p.kind === 'live' && [p.first.ticketId, ...p.others.map((x) => x.ticketId)]).toEqual(['b', 'a', 'nodate']);
  });
  it('a passed night (order path) becomes the "has passed" card, never a QR', () => {
    const p = posterPlan([t('Old night', '2020-01-01')], () => 'passed');
    expect(p).toEqual({ kind: 'quiet', title: 'Old night has passed', line: POSTER_COPY.over });
  });
  it('counts the +N line', () => {
    expect(moreTicketsLine(1)).toBe('+1 more ticket');
    expect(moreTicketsLine(2)).toBe('+2 more tickets');
  });
});

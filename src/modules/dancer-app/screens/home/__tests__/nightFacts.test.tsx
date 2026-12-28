// @vitest-environment jsdom
/** Night facts: the winner card shows that date's venue, address, map, event page, flyer and title. */
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { setTestUser } from '@/modules/dancer-app/shell/testAuth';
import { parseCurrentWins, RAFFLE_FRESH_KEY } from '../raffleWinModel';

vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
const rpc = vi.fn();
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => rpc(...a) }));
vi.mock('canvas-confetti', () => ({ default: () => undefined }));
vi.mock('../../../../tickets/TicketQrCode', () => ({ default: ({ token }: { token: string }) => <svg data-testid="ticket-qr" data-token={token} /> }));
vi.mock('../../../api/useMyDancerEdit', () => ({ useMyDancerEdit: () => ({ data: { first_name: 'Maya', avatar_url: null } }) }));
vi.mock('@/lib/featureFlags', () => ({ flags: { homeGoldenLook: true } }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...(await orig<typeof import('@/lib/londonDate')>()), londonTodayKey: () => '2026-12-28' }));

import HomeRaffleWin from '../homeRaffleWin';

const NIGHT = {
  occurrence_id: 'o1', public_event_id: 'e1', title: 'Birthday Special', series_title: 'Bachata Fridays', start_local: '2027-01-15T20:00:00',
  venue_name: 'The Loft', venue_address: '14 Example Road, London', venue_postcode: 'E1 1AA', venue_map_url: 'https://maps.example/loft',
  event_path: '/event/e1?occurrenceId=o1', poster_url: 'https://x/own.jpg', flyer_url: 'https://x/own.jpg',
};
const win = (night: unknown = NIGHT, extra: object = {}) => ({ id: 'w1', state: 'locked', occurrence_id: 'o1', qr_token: 'tok1', can_give_back: true, night, ...extra });
const LATER = win({ ...NIGHT, occurrence_id: 'o2', title: 'Bachata Fridays', series_title: null, start_local: '2027-01-29T20:00:00', venue_name: 'Bar Luna' }, { id: 'w2', occurrence_id: 'o2', qr_token: 'tok2' });
const show = async (...wins: unknown[]) => {
  rpc.mockResolvedValue({ data: { ok: true, wins }, error: null });
  const r = render(<MemoryRouter><QueryClientProvider client={new QueryClient()}><HomeRaffleWin /></QueryClientProvider></MemoryRouter>);
  await screen.findAllByTestId('raffle-win-card');
  return r;
};
const href = (id: string) => screen.getByTestId(id).getAttribute('href');
const text = (id: string) => screen.getByTestId(id).textContent;

beforeEach(() => { setTestUser({ id: 'u1' }); sessionStorage.clear(); rpc.mockReset(); });
afterEach(cleanup);

describe('winner card', () => {
  it('shows the date\u2019s own facts, with the series name and no time', async () => {
    await show(win());
    expect(text('raffle-win-title')).toBe('Birthday Special');
    expect(text('raffle-win-series')).toBe('Bachata Fridays');
    expect(text('raffle-win-date')?.trim()).toBe('Friday 15 Jan');
    expect(text('nf-venue')).toBe('The Loft');
    expect(text('nf-address')).toBe('14 Example Road, London E1 1AA');
    expect(href('nf-map')).toBe('https://maps.example/loft');
    expect(href('nf-event')).toBe('/event/e1?occurrenceId=o1');
    expect(text('gt-heading')).toBe('Your free night is in 18 days');
    expect(href('gt-cant-come')).toBe('/dashboard/cant-come?win=w1&night=o1');
  });
  it('no address, map or flyer: postcode only, a map search, the title in the flyer\u2019s place', async () => {
    await show(win({ ...NIGHT, venue_address: null, venue_map_url: null, poster_url: null }));
    expect(text('nf-address')).toBe('E1 1AA');
    expect(href('nf-map')).toBe('https://www.google.com/maps/search/?api=1&query=The%20Loft%20E1%201AA');
    expect(text('gt-flyer-title')).toBe('Birthday Special');
  });
  it('a flyer that fails to load shows the title', async () => {
    await show(win());
    fireEvent.error(screen.getByTestId('raffle-win-flyer'));
    expect(text('gt-flyer-title')).toBe('Birthday Special');
  });
  it('an old reply without the new keys: no empty rows, no dead button', async () => {
    const { container } = await show(win({ title: 'Noche', start_local: '2027-01-15T20:00', venue_name: 'Copper', poster_url: null }));
    expect(screen.queryByTestId('nf-address')).toBeNull();
    expect(screen.queryByTestId('nf-event')).toBeNull();
    expect(screen.queryByTestId('raffle-win-series')).toBeNull();
    expect(container.textContent).not.toMatch(/null|undefined/);
    cleanup();
    await show(win({ title: 'Noche', start_local: '2027-01-15T20:00' }));
    expect(screen.queryByTestId('night-facts')).toBeNull();
    expect(screen.getByTestId('raffle-win-qr')).toBeTruthy();
  });
  it.each(['javascript:alert(1)', 'data:text/html,x', '//evil.test', 42])('refuses the map link %s', async (venue_map_url) => {
    await show(win({ ...NIGHT, venue_map_url }));
    expect(href('nf-map')).toMatch(/^https:\/\/www\.google\.com\/maps\/search\//);
  });
  it.each(['https://evil.test', '//evil.test', '/\\evil.test', 'javascript:alert(1)', {}])('refuses the event path %s', async (event_path) => {
    await show(win({ ...NIGHT, event_path }));
    expect(href('nf-event')).toBe('/event/e1?occurrenceId=o1');
  });
  it('two wins: one ticket each, soonest first, each with its own line, door code and I can\u2019t come', async () => {
    await show(LATER, win());
    expect(text('gt-heading')).toBe('You have 2 free nights');
    expect(screen.getAllByTestId('gt-when').map((e) => e.textContent)).toEqual(['In 18 days', 'In 32 days']);
    expect(screen.getAllByTestId('nf-venue').map((e) => e.textContent)).toEqual(['The Loft', 'Bar Luna']);
    expect(screen.getAllByTestId('gt-cant-come').map((e) => e.getAttribute('href'))).toEqual(['/dashboard/cant-come?win=w1&night=o1', '/dashboard/cant-come?win=w2&night=o2']);
    fireEvent.click(screen.getAllByTestId('raffle-win-qr')[1]);
    expect(await screen.findByText('Free entry, Bachata Fridays')).toBeTruthy();
    expect((await screen.findByTestId('ticket-qr')).getAttribute('data-token')).toContain('tok2');
  });
  it('a win with no known night keeps its code beside the others', async () => {
    await show(win(null, { id: 'w3', qr_token: 'tok3' }), win());
    expect(screen.getByTestId('gt-lockbox')).toBeTruthy();
    expect((await screen.findAllByTestId('ticket-qr')).map((e) => e.getAttribute('data-token')?.slice(-4))).toEqual(['tok1', 'tok3']);
  });
  it('just won: the winning words stay, with the facts', async () => {
    sessionStorage.setItem(RAFFLE_FRESH_KEY, '1');
    await show(win());
    expect(text('gt-heading')).toBe('You won, Maya!');
    expect(screen.getByText('Free entry to Birthday Special. This is your ticket.')).toBeTruthy();
    expect(screen.getByTestId('gt-confetti')).toBeTruthy();
    expect(text('nf-venue')).toBe('The Loft');
  });
  it('scanned, cancelled and code-less wins are not current', () => {
    expect(parseCurrentWins([win(NIGHT, { attended: true }), win(NIGHT, { state: 'cancelled' }), win(NIGHT, { qr_token: null }), LATER]).map((c) => c.qrToken)).toEqual(['tok2']);
    expect(parseCurrentWins(null)).toEqual([]);
  });
});

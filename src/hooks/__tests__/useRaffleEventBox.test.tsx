// @vitest-environment jsdom
// The per-date raffle read, and the event page tile on top of it (real query, faked server).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.rpc }));
vi.mock('@/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));
vi.mock('@/lib/featureFlags', () => ({ flags: { raffleV2: true } }));
vi.mock('@/hooks/useRaffleBoard', () => ({ useRaffleBoard: () => ({ data: undefined }) }));
vi.mock('@/lib/raffleWinnersWall', () => ({ useWinnersStrip: () => ({ data: undefined }) }));
vi.mock('@/hooks/useEventRaffleConfig', () => ({ useEventRaffleConfig: () => ({ config: null }) }));
vi.mock('@/modules/event-page/bento/BentoGrid', () => ({ BLOCK_COLORS: {}, BLOCK_TITLES: {} }));
vi.mock('@/modules/event-page/bento/BentoTile', () => ({ BentoTile: ({ children }: { children: ReactNode }) => <section>{children}</section> }));
vi.mock('@/components/forms/PhoneInput', () => ({
  PhoneInput: ({ value, onChange }: { value: string; onChange: (e: string, v: boolean) => void }) => (
    <input data-testid="phone" value={value} onChange={(e) => onChange(e.target.value, true)} />
  ),
}));

import { RAFFLE_BOARD_NIGHT_KEYS } from '@/lib/raffleBoard';
import { RaffleBlock } from '@/modules/event-page/bento/blocks/RaffleBlock';
import { parseRaffleEventBox, raffleBoxShows, useRaffleEventBox } from '../useRaffleEventBox';

const wireNight = {
  occurrence_id: 'o1', public_event_id: 'e1', title: 'Fri', start_local: '2099-11-06T19:00:00', venue_name: null, winner_first_name: 'Ana',
  poster_url: null, series_slug: 'fri', winners_count: 2, seats_left: 1, winners: [{ first_name: 'Ana', avatar_url: 'https://x.test/a.jpg', profile_slug: 'ana' }],
};
const on = { on: true, past: false, night: wireNight, pastWinners: [] };
const off = { on: false, past: false, night: null, pastWinners: [] };
const past = (pastWinners: unknown[]) => ({ on: true, past: true, night: null, pastWinners });

describe('parseRaffleEventBox: every shape prod answers with', () => {
  it.each([
    ['on', on, true],
    ['off', off, false],
    ['cancelled (answers off)', off, false],
    ['off and past (switched off after a win)', { ...off, past: true }, false],
    ['past, one winner', past([{ firstName: 'Ana', avatarUrl: null, profileSlug: null }]), true],
    ['past, nobody', past([]), false],
    ['past, a winner without a name', past([{ firstName: ' ', avatarUrl: 'x', profileSlug: null }]), false],
    ['on with a date that does not parse', { ...on, night: { ...wireNight, start_local: null } }, false],
  ])('%s', (_n, raw, shows) => expect(raffleBoxShows(parseRaffleEventBox(raw))).toBe(shows));
  it('the night is read by the board parser, with the board keys', () => {
    expect(RAFFLE_BOARD_NIGHT_KEYS.filter((k) => !(k in wireNight))).toEqual([]);
    expect(parseRaffleEventBox(on).night).toMatchObject({ occurrenceId: 'o1', start: '2099-11-06T19:00:00Z', winnersCount: 2, seatsLeft: 1, winnerChips: [{ firstName: 'Ana', avatarUrl: 'https://x.test/a.jpg', profileSlug: 'ana' }] });
  });
  it.each([[null], ['on'], [[]], [{ past: false }]])('%j is not an answer: throws', (raw) => expect(() => parseRaffleEventBox(raw)).toThrow());
});

let client: QueryClient;
const Tile = ({ occ }: { occ: string | null }) => <RaffleBlock eventId="e1" box={useRaffleEventBox('e1', occ)} />;
const ui = (occ: string | null) => <MemoryRouter><QueryClientProvider client={client}><Tile occ={occ} /></QueryClientProvider></MemoryRouter>;

// Reduced motion: the lever opens the entry dialog at once, with no spin to wait for.
const reducedMotion = () => {
  window.matchMedia = ((q: string) => ({ matches: q.includes('prefers-reduced-motion'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
};
beforeEach(() => {
  reducedMotion();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  window.localStorage.clear(); window.sessionStorage.clear();
  h.rpc.mockReset();
});
afterEach(() => { cleanup(); onlineManager.setOnline(true); });

describe('useRaffleEventBox on the tile', () => {
  it('sends both ids', async () => {
    h.rpc.mockResolvedValue({ data: on, error: null });
    render(ui('occ-9'));
    expect(await screen.findByTestId('raffle-box')).toBeTruthy();
    expect(h.rpc).toHaveBeenCalledWith('raffle_event_box_v1', { p_event_id: 'e1', p_occurrence_id: 'occ-9' });
    expect(client.getQueryData(['raffle-box', 'e1', 'occ-9'])).toBeTruthy();
  });

  it.each([['off', { data: off, error: null }], ['failed', { data: null, error: { message: 'x' } }], ['not this shape', { data: null, error: null }]])('%s: nothing on the page', async (_n, answer) => {
    h.rpc.mockResolvedValue(answer);
    const { container } = render(ui('o1'));
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(h.rpc).toHaveBeenCalledTimes(1);
    expect(container.textContent).toBe('');
  });

  it('no signal: hidden, then shown once the read answers', async () => {
    onlineManager.setOnline(false);
    h.rpc.mockResolvedValue({ data: on, error: null });
    const { container } = render(ui('o1'));
    expect(container.textContent).toBe('');
    act(() => onlineManager.setOnline(true));
    expect(await screen.findByTestId('raffle-box')).toBeTruthy();
  });

  it('a failed re-read keeps the open entry screen and the typed number', async () => {
    h.rpc.mockResolvedValue({ data: on, error: null });
    render(ui('o1'));
    fireEvent.click(await screen.findByTestId('raffle-enter'));
    fireEvent.change(await screen.findByTestId('phone'), { target: { value: '0770' } });
    h.rpc.mockResolvedValue({ data: null, error: { message: 'offline' } });
    await act(() => client.refetchQueries({ queryKey: ['raffle-box'] }));
    expect(client.getQueryState(['raffle-box', 'e1', 'o1'])?.status).toBe('error');
    expect((screen.getByTestId('phone') as HTMLInputElement).value).toBe('0770');
  });

  it('another date: the box follows the date by id and never shows the last one meanwhile', async () => {
    let answer: (v: unknown) => void = () => {};
    h.rpc.mockImplementation((_fn: string, a: { p_occurrence_id: string }) => (a.p_occurrence_id === 'o1'
      ? Promise.resolve({ data: on, error: null })
      : new Promise((r) => { answer = r; })));
    const { rerender, container } = render(ui('o1'));
    await screen.findByTestId('raffle-enter');
    rerender(ui('o2'));
    expect(container.textContent).toBe('');
    await waitFor(() => expect(h.rpc).toHaveBeenCalledTimes(2));
    await act(async () => answer({ data: past([{ firstName: 'Zoe', avatarUrl: null, profileSlug: null }]), error: null }));
    expect((await screen.findByTestId('raffle-winner-strip')).textContent).toContain('Zoe');
    expect(screen.queryByTestId('raffle-enter')).toBeNull();
    expect(screen.queryByText('Ana')).toBeNull();
  });
});

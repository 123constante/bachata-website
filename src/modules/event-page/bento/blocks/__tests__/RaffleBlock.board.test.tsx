// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { parseRaffleBoard } from '@/lib/raffleBoard';
import { rafflePoolJoinedKey } from '@/lib/raffleSession';
import type { RaffleBoard } from '@/lib/raffleBoard';
import type { RaffleEventBox } from '@/hooks/useRaffleEventBox';
import { BOARD_SHAPES, boxFromBoard, EVENT_ID, openBox } from '@/lib/__tests__/raffleBoardFixtures';

const h = vi.hoisted(() => ({
  flag: { raffleV2: true, rafflesPage: false } as Record<string, boolean>,
  board: { data: undefined as unknown, isError: false, isLoading: false, refetch: vi.fn() },
}));

vi.mock('@/lib/featureFlags', () => ({ flags: h.flag }));
vi.mock('@/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));
vi.mock('@/hooks/useRaffleBoard', () => ({ useRaffleBoard: () => h.board }));
// The always-on winners strip (its own tests: RaffleBlock.winnersStrip.test) needs no RPC here.
vi.mock('@/lib/raffleWinnersWall', () => ({ useWinnersStrip: () => ({ data: undefined }) }));
vi.mock('@/hooks/useEventRaffleConfig', () => ({
  useEventRaffleConfig: () => ({ config: null, loading: false, refresh: vi.fn() }),
}));
vi.mock('@/modules/event-page/bento/modals/RaffleEntryDialog', () => ({ RaffleEntryDialog: ({ nightName }: { nightName?: string }) => <i data-testid="dialog-night">{nightName}</i> }));
vi.mock('@/modules/event-page/bento/BentoGrid', () => ({
  BLOCK_COLORS: { raffle: 'x' }, BLOCK_TITLES: { raffle: 'Raffle' },
}));
vi.mock('@/modules/event-page/bento/BentoTile', () => ({
  BentoTile: ({ children }: { children: React.ReactNode }) => <section>{children}</section>,
}));

import { RaffleBlock } from '../RaffleBlock';

// The date's own read (raffle_event_box_v1) decides the box; the board only feeds "Recent winners".
const mount = (box: RaffleEventBox | null = boxFromBoard(h.board.data as RaffleBoard | undefined)) =>
  render(<MemoryRouter><RaffleBlock eventId={EVENT_ID} box={box} /></MemoryRouter>);

beforeEach(() => {
  cleanup();
  window.sessionStorage.clear();
  window.localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  h.flag.raffleV2 = true;
});

afterEach(() => { vi.useRealTimers(); });

describe('RaffleBlock board tile: shape x screen', () => {
  for (const s of BOARD_SHAPES) {
    it(`${s.name}`, () => {
      h.board = { ...h.board, data: s.json === null ? undefined : parseRaffleBoard(s.json), isError: s.json === null, isLoading: false };
      vi.setSystemTime(new Date('2026-11-05T12:00:00Z'));
      mount();
      // Owner: the box shows only when this date is in the raffle. An event with no raffle shows nothing,
      // also when no raffle is open anywhere (the per-date read says off).
      const shown = s.tileInRaffle;
      expect(screen.queryByTestId('raffle-box') !== null).toBe(shown);
      if (shown) expect(screen.getByTestId('raffle-box').textContent).toContain('WIN \u2014 a free night');
      expect(screen.queryByTestId('raffle-elsewhere-heading')).toBeNull();
      expect(screen.queryByText(/elsewhere/i)).toBeNull();
      const strip = screen.queryByTestId('raffle-winner-strip');
      if (s.tileWinner) expect(strip?.textContent).toContain(s.tileWinner);
      else expect(strip).toBeNull();
      expect(screen.queryByTestId('raffle-see-who-won')).toBeNull(); // flag on: link removed
      expect(screen.queryByTestId('raffle-board-empty')).toBeNull();
      expect(screen.queryByTestId('raffle-board-error')).toBeNull(); // not read = no raffle box
    });
  }
  it('loading: nothing about the raffle is shown', () => {
    h.board = { ...h.board, data: undefined, isError: false, isLoading: true };
    const { container } = mount();
    expect(screen.queryByTestId('raffle-elsewhere-heading')).toBeNull();
    expect(container.textContent).toBe('');
  });
  it('error: nothing about the raffle is shown; old sheet keeps its 44px targets', () => {
    h.board = { ...h.board, data: undefined, isError: true, isLoading: false };
    const { container } = mount();
    expect(screen.queryByTestId('raffle-elsewhere-heading')).toBeNull();
    expect(container.textContent).toBe('');
    const css = readFileSync('src/modules/event-page/bento/blocks/RaffleBlock.css', 'utf8');
    expect(css).toMatch(/\.rsb-board-note button \{[^}]*min-height: 44px/);
    expect(css).toMatch(/\.rsb-see-who-won \{[^}]*min-height: 44px/);
  });
  it('the date is on but the public board failed: the box stays, without recent winners', () => {
    h.board = { ...h.board, data: undefined, isError: true, isLoading: false };
    mount(openBox());
    expect(screen.getByTestId('raffle-enter')).toBeTruthy();
    expect(screen.queryByText('Recent winners')).toBeNull();
  });
  it('You are in from localStorage (a later visit, sessionStorage empty)', () => {
    window.localStorage.setItem(rafflePoolJoinedKey, '1');
    h.board = { ...h.board, data: parseRaffleBoard(BOARD_SHAPES[1].json), isError: false, isLoading: false };
    vi.setSystemTime(new Date('2026-11-05T12:00:00Z'));
    mount();
    expect(screen.getByTestId('raffle-youre-in')).toBeTruthy();
  });
});

describe('a past date of a running event', () => {
  const past = (pastWinners: RaffleEventBox['pastWinners'], on = true) => {
    h.board = { ...h.board, data: parseRaffleBoard(BOARD_SHAPES[1].json), isError: false, isLoading: false };
    vi.setSystemTime(new Date('2026-11-05T12:00:00Z'));
    return render(<MemoryRouter><RaffleBlock eventId={EVENT_ID} box={{ on, past: true, night: null, pastWinners }} /></MemoryRouter>);
  };
  it('shows that date\u2019s winner and no way to enter', () => {
    past([{ firstName: 'Ana', avatarUrl: null, profileSlug: null }]);
    expect(screen.getByTestId('raffle-winner-strip').textContent).toContain('Ana');
    expect(screen.queryByTestId('raffle-enter')).toBeNull();
  });
  it('a winner with no photo shows the initial; a photo that fails to load does the same, with the name', () => {
    past([{ firstName: 'Ana', avatarUrl: null, profileSlug: null }, { firstName: 'Ben', avatarUrl: 'https://x.test/gone.jpg', profileSlug: 'ben' }]);
    const strip = screen.getByTestId('raffle-winner-strip');
    expect(strip.querySelectorAll('[data-face="initial"]')).toHaveLength(1);
    fireEvent.error(strip.querySelector('img')!);
    expect(strip.querySelector('img')).toBeNull();
    expect([...strip.querySelectorAll('[data-face="initial"]')].map((e) => e.textContent)).toEqual(['A', 'B']);
    expect(strip.textContent).toContain('Ben');
  });
  it('switched off after a win: no box', () => {
    expect(past([], false).container.textContent).toBe('');
  });
  it('no winner that date: no box', () => {
    expect(past([]).container.textContent).toBe('');
  });
});

describe('how far away the date is (London days)', () => {
  const NOW = '2026-11-05T12:00:00Z';
  it.each([
    ['today', '2026-11-05T20:00:00', false],
    ['day 60', '2027-01-04T20:00:00', false],
    ['day 61', '2027-01-05T20:00:00', true],
    ['day 90', '2027-02-03T20:00:00', true],
  ])('%s: the box and Enter show; the far line only over 60 days', (_n, start, far) => {
    vi.setSystemTime(new Date(NOW));
    h.board = { ...h.board, data: undefined, isError: false, isLoading: false };
    const box = openBox();
    mount({ ...box, night: { ...box.night!, start: `${start}Z` } });
    expect(screen.getByTestId('raffle-enter')).toBeTruthy();
    expect(screen.queryByTestId('far-date-line')?.textContent ?? null).toBe(far ? 'Winners can pick this event once it is less than 60 days away.' : null);
    expect(screen.queryByText(/closed/i)).toBeNull();
  });
});

describe("You're in x key", () => {
  it('key set -> persistent You are in, no lever', () => {
    window.sessionStorage.setItem(rafflePoolJoinedKey, '1');
    h.board = { ...h.board, data: parseRaffleBoard(BOARD_SHAPES[1].json), isError: false, isLoading: false };
    vi.setSystemTime(new Date('2026-11-05T12:00:00Z'));
    mount();
    expect(screen.getByTestId('raffle-youre-in')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pull the lever to enter the raffle' })).toBeNull();
  });
  it('key absent -> no You are in, lever present', () => {
    h.board = { ...h.board, data: parseRaffleBoard(BOARD_SHAPES[1].json), isError: false, isLoading: false };
    vi.setSystemTime(new Date('2026-11-05T12:00:00Z'));
    mount();
    expect(screen.queryByTestId('raffle-youre-in')).toBeNull();
    expect(screen.getByRole('button', { name: 'Pull the lever to enter the raffle' })).toBeTruthy();
  });
});

describe('flag OFF renders as main', () => {
  it('no v2 copy (legacy block renders nothing without a config)', () => {
    h.flag.raffleV2 = false;
    h.board = { ...h.board, data: parseRaffleBoard(BOARD_SHAPES[1].json), isError: false, isLoading: false };
    const { container } = mount();
    expect(container.textContent).toBe('');
    expect(screen.queryByTestId('raffle-see-who-won')).toBeNull();
  });
});

const nightWith = (winners: Record<string, unknown>[]) => ({
  pool_count: 5, winners_this_month: 1, total_winners: 1,
  nights: [{ occurrence_id: 'o1', public_event_id: EVENT_ID, title: 'Fri', start_local: '2026-11-06T19:00:00', venue_name: 'V',
    winner_first_name: winners[0]?.first_name ?? null, winners_count: 5, seats_left: 1, winners }],
});
const show = (json: unknown) => {
  h.board = { ...h.board, data: parseRaffleBoard(json), isError: false, isLoading: false };
  vi.setSystemTime(new Date('2026-11-05T12:00:00Z'));
  mount();
};

describe('the entry dialog is told the picked date', () => {
  it('passes the full London date of the night on screen', () => {
    const box = openBox();
    mount({ ...box, night: { ...box.night!, start: '2027-01-08T20:00:00Z' } });
    expect(screen.getByTestId('dialog-night').textContent).toBe('Friday 8 January');
  });
});

describe('winner chips (flag on)', () => {
  it('1 winner: name, link to dancer profile, line once, no See who won', () => {
    show(nightWith([{ first_name: 'Ana', avatar_url: 'https://x.test/a.jpg', profile_slug: 'ana' }]));
    const chip = screen.getByTestId('raffle-winner-chip');
    expect(chip.getAttribute('href')).toBe('/dancers/ana');
    expect(chip.querySelector('img')?.getAttribute('src')).toBe('https://x.test/a.jpg');
    expect(chip.textContent).toContain('Ana');
    expect(screen.getAllByText('Won this event')).toHaveLength(1);
    expect(screen.queryByTestId('raffle-see-who-won')).toBeNull();
  });
  it('3 winners: three chips; one without slug is not a link; no first name = no chip', () => {
    show(nightWith([
      { first_name: 'Ana', avatar_url: 'https://x.test/a.jpg', profile_slug: 'ana' },
      { first_name: 'Ben', avatar_url: 'https://x.test/b.jpg', profile_slug: null },
      { first_name: null, avatar_url: 'https://x.test/g.jpg', profile_slug: 'ghost' },
      { first_name: 'Cleo', avatar_url: 'https://x.test/c.jpg' },
    ]));
    const chips = screen.getAllByTestId('raffle-winner-chip');
    expect(chips.map((c) => c.tagName)).toEqual(['A', 'SPAN', 'SPAN']);
    expect(chips.map((c) => c.textContent)).toEqual(['Ana', 'Ben', 'Cleo']);
    expect(screen.getAllByText('Won this event')).toHaveLength(1);
  });
  it('keep-list still present', () => {
    show(nightWith([{ first_name: 'Ana' }]));
    expect(screen.getByText('Free to enter')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pull the lever to enter the raffle' })).toBeTruthy();
    expect(screen.getByTestId('raffle-box').textContent).toContain('WIN \u2014 a free night');
  });
  it('no winners: no strip', () => {
    show(nightWith([]));
    expect(screen.queryByTestId('raffle-winner-strip')).toBeNull();
  });
});

describe('winner strip (See who won needs rafflesPage)', () => {
  it('old text strip and See who won link', () => {
    vi.stubEnv('VITE_ENABLE_RAFFLE_MULTI_WINNER', 'false');
    h.flag.rafflesPage = true;
    show(nightWith([{ first_name: 'Ana', avatar_url: 'https://x.test/a.jpg', profile_slug: 'ana' }]));
    expect(screen.getByTestId('raffle-winner-strip').textContent).toBe('Won this eventAna');
    expect(screen.queryByTestId('raffle-winner-chip')).toBeNull();
    expect(screen.getByTestId('raffle-see-who-won').getAttribute('href')).toBe('/raffles');
    h.flag.rafflesPage = false;
    vi.unstubAllEnvs();
  });
});

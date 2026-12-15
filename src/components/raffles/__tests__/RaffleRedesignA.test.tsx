// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { parseRaffleBoard } from '@/lib/raffleBoard';
import { rafflePoolJoinedKey } from '@/lib/raffleSession';
import { flags } from '@/lib/featureFlags';

const h = vi.hoisted(() => ({ board: { data: undefined as unknown, isError: false, isLoading: false, refetch: vi.fn() } }));

vi.mock('@/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));
vi.mock('@/hooks/useRaffleBoard', () => ({ useRaffleBoard: () => h.board }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/lib/breadcrumbs', () => ({ buildBreadcrumbs: () => [] }));
vi.mock('@/lib/seo', () => ({ buildSeoForRoute: () => ({}), useSeo: () => {} }));
vi.mock('@/modules/event-page/bento/modals/RaffleEntryDialog', () => ({
  RaffleEntryDialog: ({ open, onSubmitted }: { open: boolean; onSubmitted: () => void }) => (
    open ? <div data-testid="entry-dialog"><button type="button" data-testid="fake-submit" onClick={onSubmitted} /></div> : null
  ),
}));

import { RaffleRedesignA } from '../RaffleRedesignA';

const night = (o: Record<string, unknown> = {}) => ({
  occurrence_id: 'o1', public_event_id: 'e1', title: 'Friday Social', start_local: '2026-11-27T20:00:00',
  venue_name: 'The Cellar', winner_first_name: null, ...o,
});
const board = (winners: unknown[]) => parseRaffleBoard({
  pool_count: 1234, winners_this_month: 1, total_winners: 766,
  nights: [night(), night({ occurrence_id: 'o2', public_event_id: 'e2', winner_first_name: 'Maya', start_local: '2026-11-22T20:00:00' })],
  winners,
});
const mount = () => render(<MemoryRouter><RaffleRedesignA /></MemoryRouter>);

// Fixture nights are dated Nov/Dec 2026; the page hides nights before today, so pin "today".
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-05T12:00:00Z'));
  cleanup();
  window.sessionStorage.clear();
  window.localStorage.clear();
  // reduced motion: counts final at once, reveal immediate
  window.matchMedia = ((q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
});

afterEach(() => { vi.useRealTimers(); });

describe('RaffleRedesignA keep-list', () => {
  it('hero, orbs, steps, carousel, winners, footer, bar', () => {
    h.board = { ...h.board, data: board([{ first_name: 'Maya', last_initial: 'R', night_title: 'Bachata Sensual Fridays' }]) };
    mount();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Win a free night');
    expect(screen.getByTestId('raffles-count-pool').textContent).toBe('1,234');
    expect(screen.getByTestId('raffles-count-open').textContent).toBe('1');
    expect(screen.getByTestId('raffles-count-winners').textContent).toBe('1');
    for (const s of ['Pick a night', 'Add your phone', 'Win a free entry']) expect(screen.getAllByText(s).length).toBeGreaterThan(0);
    expect(document.querySelector('.rd-car')).toBeTruthy();

    expect(screen.getByRole('heading', { level: 2, name: /This week.s winners/ })).toBeTruthy();
    const wins = screen.getByTestId('raffles-recent-winners');
    expect(wins.textContent).toContain('Maya R.');
    expect(wins.textContent).toContain('Bachata Sensual Fridays');
    expect(wins.textContent).toContain('won a free entry');
    expect(wins.querySelectorAll('a')).toHaveLength(0);
    expect(wins.textContent).not.toContain('View profile');

    const foot = document.querySelector('footer') as HTMLElement;
    expect(Array.from(foot.querySelectorAll('a')).map((a) => a.textContent)).toEqual(['Rules', 'Contact']);
    expect(foot.textContent).toContain('Free to enter · one phone number per night. We only use it to message winners.');
    expect(foot.textContent).not.toMatch(/Privacy|Reset/);

    expect(screen.queryByTestId('raffles-youre-in')).toBeNull();
    fireEvent.click(screen.getByTestId('raffles-enter'));
    expect(screen.getByTestId('entry-dialog')).toBeTruthy();
  });

  it('hero totals: entries_ever / winners_ever win; label Winners ever; +1 after own entry; fallback when absent', () => {
    const withTotals = (extra: Record<string, unknown>) => parseRaffleBoard({
      pool_count: 521, winners_this_month: 1, total_winners: 766,
      nights: [night(), night({ occurrence_id: 'o2', public_event_id: 'e2', winner_first_name: 'Maya', start_local: '2026-11-22T20:00:00' })],
      winners: [], ...extra,
    });
    h.board = { ...h.board, data: withTotals({ entries_ever: 1400, winners_ever: 786 }) };
    mount();
    expect(screen.getByTestId('raffles-count-pool').textContent).toBe('1,400');
    expect(screen.getByTestId('raffles-count-winners').textContent).toBe('786');
    expect(screen.getByTestId('raffles-count-winners').parentElement?.textContent).toContain('Winners ever');
    expect(screen.getByTestId('raffles-count-winners').parentElement?.textContent).not.toContain('Prizes won');
    fireEvent.click(screen.getByTestId('raffles-enter'));
    fireEvent.click(screen.getByTestId('fake-submit'));
    expect(screen.getByTestId('raffles-count-pool').textContent).toBe('1,401');
    cleanup();
    window.sessionStorage.clear();
    window.localStorage.clear();
    h.board = { ...h.board, data: withTotals({}) };
    mount();
    expect(screen.getByTestId('raffles-count-pool').textContent).toBe('521');
    expect(screen.getByTestId('raffles-count-winners').textContent).toBe('1');
  });

  it('one card per event (its next night), no 13 cap', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-05T12:00:00Z')); // fixture nights are dated Nov/Dec 2026
    const nights: unknown[] = [];
    for (let e = 0; e < 20; e++) {
      const d = String(10 + (e % 18)).padStart(2, '0');
      nights.push(night({ occurrence_id: `late${e}`, public_event_id: `ev${e}`, title: `Event ${e}`, start_local: `2026-12-${d}T20:00:00` }));
      nights.push(night({ occurrence_id: `soon${e}`, public_event_id: `ev${e}`, title: `Event ${e}`, start_local: `2026-11-${d}T20:00:00` }));
    }
    h.board = { ...h.board, data: parseRaffleBoard({ pool_count: 5, winners_this_month: 0, total_winners: 0, nights, winners: [] }) };
    mount();
    expect(document.querySelectorAll('.rd-car > li')).toHaveLength(20);
    expect(screen.getByTestId('raffles-carousel-count').textContent).toMatch(/ of 20$/); // jsdom has no layout, so the active index is not 1
    expect(screen.getByTestId('raffles-count-open').textContent).toBe('20');
    vi.useRealTimers();
  });

  it('broken flyer falls back to the initials tile', () => {
    h.board = { ...h.board, data: parseRaffleBoard({ pool_count: 5, winners_this_month: 0, total_winners: 0, nights: [night({ title: 'El Grande', poster_url: 'https://x.test/missing.webp' })], winners: [] }) };
    mount();
    const img = document.querySelector('.rd-car img.rd-flyer') as HTMLImageElement;
    expect(img).toBeTruthy();
    fireEvent.error(img);
    expect(document.querySelector('.rd-car img.rd-flyer')).toBeNull();
    expect(document.querySelector('.rd-car .rd-flyer-tile')?.textContent).toBe('EG');
  });

  it('winner without last_initial or profile_slug shows the first name only; section hidden with none', () => {
    h.board = { ...h.board, data: board([{ first_name: 'Tom', night_title: 'Luna' }]) };
    mount();
    const b = screen.getByTestId('raffles-recent-winners').querySelector('b');
    expect(b?.textContent).toBe('Tom');
    cleanup();
    h.board = { ...h.board, data: board([]) };
    mount();
    expect(screen.queryByTestId('raffles-recent-winners')).toBeNull();
  });

  it('winner photo (flag on): public photo + slug = photo in the ring, trophy coin, photo + name one link; else trophy, no link', () => {
    const f = flags as { raffleWinnerPhoto: boolean };
    const was = f.raffleWinnerPhoto;
    f.raffleWinnerPhoto = true;
    try {
      h.board = { ...h.board, data: board([
        { first_name: 'Ishaan', last_initial: 'K', night_title: 'Luna', avatar_url: 'https://x.test/i.webp', profile_slug: 'ishaan-k' },
        { first_name: 'Tom', night_title: 'Sol' },
        { first_name: 'Ana', night_title: 'Mar', profile_slug: 'ana' },
      ]) };
      mount();
      const wins = screen.getByTestId('raffles-recent-winners');
      expect(screen.getByRole('heading', { level: 2, name: /This week.s winners/ })).toBeTruthy();
      const links = screen.getAllByTestId('raffles-winner-link');
      expect(links).toHaveLength(1);
      expect(links[0].getAttribute('href')).toBe('/dancers/ishaan-k');
      expect(links[0].textContent).toBe('Ishaan K.');
      const img = screen.getByTestId('raffles-winner-photo');
      expect(img.getAttribute('src')).toBe('https://x.test/i.webp');
      expect(links[0].contains(img)).toBe(true);
      expect(links[0].querySelector('.rd-medal__coin svg')).toBeTruthy();
      expect(links[0].querySelector('.rd-medal__disc i')).toBeTruthy();
      // keep-list: night + WON A FREE ENTRY on every medal, outside the link
      expect(wins.querySelectorAll('em')).toHaveLength(3);
      for (const t of ['Luna', 'Sol', 'Mar', 'Tom', 'Ana']) expect(wins.textContent).toContain(t);
      expect(links[0].textContent).not.toContain('Luna');
      // no photo, or slug without photo: trophy disc, not a link
      expect(wins.querySelectorAll('a')).toHaveLength(1);
      expect(wins.querySelectorAll('.rd-medal__disc:not(.rd-medal__disc--photo) svg')).toHaveLength(2);
      // photo fails to load: falls back to the trophy disc, no link
      fireEvent.error(img);
      expect(screen.queryByTestId('raffles-winner-link')).toBeNull();
      expect(wins.querySelectorAll('a')).toHaveLength(0);
      cleanup();
      f.raffleWinnerPhoto = false;
      mount();
      expect(screen.queryByTestId('raffles-winner-photo')).toBeNull();
      expect(screen.getByTestId('raffles-recent-winners').querySelectorAll('a')).toHaveLength(0);
    } finally {
      f.raffleWinnerPhoto = was;
    }
  });

  it('sticky bar entered state: tick, copy, no Reset, no enter button', () => {
    window.sessionStorage.setItem(rafflePoolJoinedKey, '1');
    window.localStorage.setItem(rafflePoolJoinedKey, '1');
    h.board = { ...h.board, data: board([]) };
    mount();
    const bar = screen.getByTestId('raffles-sticky-bar');
    expect(screen.getByTestId('raffles-youre-in').textContent).toContain('You’re in for every night');
    expect(bar.querySelector('svg')).toBeTruthy();
    expect(screen.queryByTestId('raffles-enter')).toBeNull();
    expect(bar.textContent).not.toMatch(/Reset/);
  });
});

describe('RaffleRedesignA gap-close B: entered cards, orb, party', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('not-entered card: Enter, no seal; tapping opens the dialog', () => {
    h.board = { ...h.board, data: board([]) };
    mount();
    const btn = screen.getByRole('button', { name: 'Enter Friday Social' });
    expect(btn.textContent).toBe('Enter');
    expect(screen.queryByTestId('raffles-card-seal')).toBeNull();
    expect(screen.queryByText(/You.re in$/)).toBeNull();
    fireEvent.click(btn);
    expect(screen.getByTestId('entry-dialog')).toBeTruthy();
  });

  it('entered card: You\u2019re in + seal; tapping does not open the dialog', () => {
    window.sessionStorage.setItem(rafflePoolJoinedKey, '1');
    window.localStorage.setItem(rafflePoolJoinedKey, '1');
    h.board = { ...h.board, data: board([]) };
    mount();
    const btn = screen.getByTestId('raffles-card-in');
    expect(btn.textContent).toBe('You\u2019re in');
    expect(btn.querySelector('svg')).toBeTruthy();
    expect(screen.getByTestId('raffles-card-seal')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Enter / })).toBeNull();
    fireEvent.click(btn);
    expect(screen.queryByTestId('entry-dialog')).toBeNull();
  });

  it('successful entry: orb n -> n+1, party class set then cleared after 4500ms, card flips to entered', () => {
    vi.useRealTimers(); // drop the Date-only fake from beforeEach, then fake every timer
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-05T12:00:00Z'));
    h.board = { ...h.board, data: board([]) };
    mount();
    expect(screen.getByTestId('raffles-count-pool').textContent).toBe('1,234');
    const root = screen.getByTestId('raffles-redesign');
    expect(root.className).not.toContain('rd-party');
    fireEvent.click(screen.getByTestId('raffles-enter'));
    fireEvent.click(screen.getByTestId('fake-submit'));
    expect(screen.getByTestId('raffles-count-pool').textContent).toBe('1,235');
    expect(root.className).toContain('rd-party');
    expect(screen.getByTestId('raffles-card-seal')).toBeTruthy();
    act(() => { vi.advanceTimersByTime(4400); });
    expect(root.className).toContain('rd-party');
    act(() => { vi.advanceTimersByTime(200); });
    expect(root.className).not.toContain('rd-party');
  });
});

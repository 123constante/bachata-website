// @vitest-environment jsdom
/**
 * Gig Poster S6: Nights in the poster look. Flag on / off x the going shapes. Flag on adds the counts
 * in the headings and the 05B empty words (no find-a-night link); flag off is today's screen. Every
 * existing testid keeps its text and href; the QR button keeps its handler.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createElement, useEffect, type ReactNode } from 'react';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';

const h = vi.hoisted(() => ({
  poster: true,
  reply: { upcoming: [], past: [] } as unknown,
  rpc: null as unknown as (fn: string, args?: Record<string, unknown>) => Promise<unknown>,
}));
vi.mock('@/lib/goingCheckin', () => ({ GOING_CHECKIN_ENABLED: true }));
vi.mock('../../../shell/gigPosterFlag', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../shell/gigPosterFlag')>()),
  get GIG_POSTER_ENABLED() { return h.poster; },
}));
vi.mock('../nightsTicketFlag', () => ({ NIGHTS_TICKET_QR_ENABLED: true }));
vi.mock('../NightTicketQr', () => ({
  default: ({ nights, onTickets }: { nights: { occurrenceId: string }[]; onTickets: (m: Map<string, unknown[]>) => void }) => {
    useEffect(() => { onTickets(new Map(nights.map((n) => [n.occurrenceId, [{ id: 't1' }]]))); }, [nights, onTickets]);
    return null;
  },
  NightQrBody: () => createElement('div', { 'data-testid': 'qr-body' }),
}));
vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
h.rpc = async (fn: string, args?: Record<string, unknown>) => {
  if (fn === 'get_my_going_v1') return { data: h.reply, error: null };
  if (fn === 'series_level_summary_p5_v1') {
    return { data: { series_id: String(args?.p_series_id), vote_count: 0, threshold: 7, counts: null, derived_level: null, my_level: null }, error: null };
  }
  return { data: null, error: { message: `unexpected rpc ${fn}` } };
};
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ rpc: h.rpc }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (f: string, a?: Record<string, unknown>) => h.rpc(f, a) } }));
vi.mock('@/contexts/CityContext', () => ({
  CityProvider: ({ children }: { children: ReactNode }) => children,
  useCity: () => ({ citySlug: 'london-gb', setCitySlug: () => {} }),
}));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { cancelled, night, type MyGoingReply } from './goingShapes';

const lounge = (id: string, d: number, over = {}) => night(id, 'Bachata Lounge', d, { venue_name: 'Magdalen Hall', ...over });
const walk = (id: string, d: number, over = {}) => night(id, 'WALK Friday Social', d, { venue_name: 'Cocktail Club Canary Wharf', ...over });

const SHAPES: Record<string, { reply: MyGoingReply; up: number; past: number }> = {
  mixed: { reply: { upcoming: [lounge('a', 2), walk('b', 9)], past: [lounge('c', -3), walk('d', -10), lounge('e', -17)] }, up: 2, past: 3 },
  empty: { reply: { upcoming: [], past: [] }, up: 0, past: 0 },
  onlyPast: { reply: { upcoming: [], past: [lounge('c', -3), walk('d', -10)] }, up: 0, past: 2 },
  cancelledNight: { reply: { upcoming: [cancelled('x', 'Cancelled Social', 3), lounge('a', 5)], past: [] }, up: 2, past: 0 },
  noVenue: { reply: { upcoming: [walk('v', 4, { venue_id: null, venue_name: null })], past: [] }, up: 1, past: 0 },
};

beforeEach(() => { h.poster = true; localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { cleanup(); resetShell(); });

const open = async (shape: string) => {
  h.reply = SHAPES[shape].reply;
  renderInShell({ path: '/app/nights' });
  await screen.findByTestId(shape === 'empty' ? 'nights-empty' : 'nights-upcoming');
};

describe.each([true, false])('Nights, poster flag %s', (poster) => {
  it.each(Object.keys(SHAPES))('%s', async (shape) => {
    h.poster = poster;
    await open(shape);
    const s = SHAPES[shape];
    if (shape === 'empty') {
      const empty = screen.getByTestId('nights-empty');
      expect(within(empty).queryAllByRole('link')).toHaveLength(0);
      if (poster) {
        expect(empty.textContent).toContain('No nights yet.');
        expect(empty.textContent).toContain('Buy a ticket or tap “Going” on any night on the calendar and it shows up here — upcoming at the top, past ones below.');
        expect(empty.textContent).not.toMatch(/Find a night/i);
      } else {
        expect(empty.textContent).toMatch(/Bachata Calendar link at the top left/);
      }
      return;
    }
    for (const [id, n] of [['nights-upcoming', s.up], ['nights-past', s.past]] as const) {
      const sec = screen.getByTestId(id);
      expect(within(sec).queryAllByTestId('night-row')).toHaveLength(id === 'nights-past' ? s.past : s.up);
      const em = sec.querySelector('[data-section-title] em');
      if (poster) expect(em?.textContent).toBe(String(n));
      else expect(em).toBeNull();
    }
    if (shape === 'noVenue') expect(screen.getByTestId('nights-upcoming').textContent).toContain('WALK Friday Social');
    if (shape === 'cancelledNight') expect(screen.getByTestId('nights-upcoming').textContent).toContain('Cancelled Social');
    if (shape === 'mixed') {
      const t = screen.getByTestId('nights-upcoming').textContent ?? '';
      expect(t).toContain('Bachata Lounge');
      expect(t).toContain('Magdalen Hall');
      expect(screen.getByTestId('nights-past').textContent).toContain('Cocktail Club Canary Wharf');
      expect(within(screen.getByTestId('nights-upcoming')).getAllByRole('link')[0].getAttribute('href')).toBeTruthy();
    }
  });
});

describe('QR button', () => {
  it.each([true, false])('night-qr still opens the sheet (poster %s)', async (poster) => {
    h.poster = poster;
    await open('mixed');
    const btn = (await screen.findAllByTestId('night-qr'))[0];
    expect(btn.className).toContain('qrb');
    fireEvent.click(btn);
    expect(await screen.findByTestId('night-qr-sheet')).toBeTruthy();
  });
});

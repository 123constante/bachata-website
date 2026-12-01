// @vitest-environment jsdom
/** W2a: the picker replaces the party card on both Nights screens when VITE_ENABLE_PARTY_WEEK is on. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/react';

const h = vi.hoisted(() => ({ going: true, calls: [] as string[], tix: false }));
vi.mock('../nightsTicketFlag', () => ({ NIGHTS_TICKET_QR_ENABLED: true }));
vi.mock('@/lib/goingCheckin', () => ({ get GOING_CHECKIN_ENABLED() { return h.going; } }));
vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
const DATES = [0, 1, 2, 3, 4, 5, 6].map(day);
const TOKEN = 'b'.repeat(64);
const rpc = async (fn: string) => {
  h.calls.push(fn);
  if (fn === 'get_my_going_v1') return { data: { upcoming: h.tix ? [night('a', 'Alpha', 2)] : [], past: [] }, error: null };
  if (fn === 'my_tickets_v1') {
    const tickets = h.tix ? [{ order_id: 'o1', event_series_id: 's1', event_id: 'ev-a', occurrence_id: 'occ-a', event_title: 'Alpha', occurrence_date: day(2), start_time: '21:00', ticket_type_name: 'General', ticket_id: 't1', qr_token: TOKEN, short_code: null, checked_in: false }] : [];
    return { data: { tickets, truncated: false, total_count: tickets.length }, error: null };
  }
  if (fn === 'get_party_card_v1') return { data: { state: 'none', city_id: null, chat_id: null, closes_at: null }, error: null };
  if (fn === 'get_party_week_v1') {
    return { data: { ok: true, hidden: false, today: DATES[0], days: DATES.map((date) => ({ date, state: 'none', city_id: null, city_name: null, chat_id: null, closes_at: null })) }, error: null };
  }
  return { data: null, error: { message: `unexpected ${fn}` } };
};
const supa = vi.hoisted(() => ({ rpc: null as unknown, from: null as unknown }));
Object.assign(supa, { rpc, from: () => ({ select: () => ({ eq: () => ({ order: async () => ({ data: [{ id: 'c-lon', name: 'London' }], error: null }) }) }) }) });
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => supa }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: supa }));
vi.mock('@/contexts/CityContext', () => ({
  CityProvider: ({ children }: { children: React.ReactNode }) => children,
  useCity: () => ({ citySlug: 'london-gb', setCitySlug: () => {} }),
}));
vi.mock('../../../api/useMyDancerEdit', async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  useMyDancerEdit: () => ({ data: { complete: true, based_city_id: 'c-lon', city_name: 'London' } }),
}));

import { day, night } from './goingShapes';
import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';

beforeEach(() => { h.calls = []; h.tix = false; });
afterEach(() => { cleanup(); resetShell(); vi.unstubAllEnvs(); });

describe.each([['NightsScreen', true], ['NightsOff', false]] as const)('%s', (_name, going) => {
  it.each([[true], [false]])('PARTY_WEEK %s', async (week) => {
    h.going = going;
    vi.stubEnv('VITE_ENABLE_PARTY_CHAT', 'true');
    vi.stubEnv('VITE_ENABLE_PARTY_WEEK', week ? 'true' : 'false');
    renderInShell({ path: '/app/nights' });
    if (week) {
      await screen.findByRole('region', { name: 'After-party: pick a night' });
      expect(screen.queryByText('Pre-party or after-party tonight?')).toBeNull();
      expect(h.calls).not.toContain('get_party_card_v1');
    } else {
      await screen.findByText('Pre-party or after-party tonight?');
      expect(screen.queryByRole('region', { name: 'After-party: pick a night' })).toBeNull();
      expect(h.calls).not.toContain('get_party_week_v1');
    }
  });
});

describe('NightsScreen hands the picker its ticket nights', () => {
  it('marks exactly the ticket night TIX when the QR flag is on and a ticket exists', async () => {
    h.going = true; h.tix = true;
    vi.stubEnv('VITE_ENABLE_PARTY_CHAT', 'true');
    vi.stubEnv('VITE_ENABLE_PARTY_WEEK', 'true');
    renderInShell({ path: '/app/nights' });
    const region = await screen.findByRole('region', { name: 'After-party: pick a night' });
    await waitFor(() => expect(within(region).getAllByText('TIX')).toHaveLength(1));
  });
});

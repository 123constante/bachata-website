// @vitest-environment jsdom
/** W2a: the picker replaces the party card on both Nights screens when VITE_ENABLE_PARTY_WEEK is on. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({ going: true, calls: [] as string[] }));
vi.mock('@/lib/goingCheckin', () => ({ get GOING_CHECKIN_ENABLED() { return h.going; } }));
vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
const DATES = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'];
const rpc = async (fn: string) => {
  h.calls.push(fn);
  if (fn === 'get_my_going_v1') return { data: { upcoming: [], past: [] }, error: null };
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

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';

beforeEach(() => { h.calls = []; });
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

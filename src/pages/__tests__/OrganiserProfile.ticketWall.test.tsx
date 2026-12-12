// @vitest-environment jsdom
/**
 * Organiser lower section (ticket wall) at PAGE level, review fixes for PR #3041:
 * series with 20 dates, 5+ tickets, month/year dividers, day + time wording,
 * year chips (4 and 10), year jump, no-flyer look, owner create slot.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useEffect } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

interface Occ { ev: string; date: string; time?: string; name?: string; poster?: string | null }
const s = vi.hoisted(() => ({ upcoming: [] as Occ[], past: [] as Occ[], owner: false }));

const row = (o: Occ, past: boolean) => ({
  event_id: o.ev, name: o.name ?? `Night ${o.ev}`, occurrence_id: `occ-${o.ev}-${o.date}`, instance_date: o.date,
  start_time: `${o.date}T${o.time ?? '20:00'}:00`, photo_url: o.poster ?? null, cover_image_url: null,
  location: 'Casa Bachata', city_name: null, is_cancelled: false, is_past: past,
});

vi.mock('@/lib/seo', async (orig) => ({
  ...(await orig<typeof import('@/lib/seo')>()),
  useEntitySlugOrId: () => ({ id: 'org-1', slug: 'org', arrivedViaUuid: false }),
  useCanonicalReplaceState: () => {},
}));
vi.mock('@/lib/publicDancerNames', () => ({ withPublicNames: async <T,>(rows: T[]) => rows }));
vi.mock('@/modules/profile/organiserPublicProfile', async (orig) => ({
  ...(await orig<typeof import('@/modules/profile/organiserPublicProfile')>()),
  fetchOrganiserEntity: async () => ({
    id: 'org-1', name: 'Bachata Connect', avatar_url: null, bio: null, socials: {}, city_id: 'c1', instagram: null, website: null,
    organisation_category: 'Socials', founded_year: null, cities: { name: 'London', slug: 'london' },
  }),
  fetchOrganiserEvents: async () => [...new Set([...s.upcoming, ...s.past].map((o) => o.ev))].map((id) => ({ id, name: `Night ${id}`, date: null, start_time: null, is_active: true, poster_url: [...s.upcoming, ...s.past].find((o) => o.ev === id)?.poster ?? null, location: 'Casa Bachata', city: 'London' })),
  fetchOrganiserFutureOccEvents: async () => s.upcoming.map((o) => row(o, false)),
  fetchOrganiserPastOccEvents: async () => s.past.map((o) => row(o, true)),
}));
vi.mock('@/integrations/supabase/client', () => {
  const chain: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'in', 'order', 'not', 'maybeSingle']) chain[m] = () => chain;
  chain.then = (res: (v: unknown) => void) => res({ data: [], error: null });
  return { supabase: { from: () => chain, rpc: async (fn: string) => {
    if (fn === 'organiser_ownership_v1') return { data: s.owner ? { is_managed: true, i_own_it: true, my_role: 'owner' } : { is_managed: false, i_own_it: false, my_role: null }, error: null };
    return { data: fn === 'organiser_public_team_v1' ? [] : null, error: null };
  } } };
});
vi.mock('@/hooks/useAuth', async () => ({
  useAuth: () => (s.owner ? { user: { id: 'u-owner', email: 'o@example.com' }, session: {} } : { user: null, session: null }),
  ProfileGateContext: (await import('react')).createContext(null),
}));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-12-12' }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => {} }));
vi.mock('@/modules/organiser/edit-in-place/EditInPlaceLayer', () => ({
  default: function EipLayer({ onBridge }: { onBridge: (b: unknown) => void }) {
    useEffect(() => { onBridge({ overlay: {}, mark: () => '', slot: (k: string) => <i data-testid={`eip-${k}`} /> }); }, [onBridge]);
    return null;
  },
}));
vi.mock('@/lib/profileViewEmit', () => ({ emitProfileView: () => {} }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

import OrganiserProfile from '@/pages/OrganiserProfile';

if (!window.matchMedia) {
  window.matchMedia = ((q: string) => ({ matches: false, media: q, onchange: null, addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
}
beforeAll(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-12T12:00:00Z')); });
afterAll(() => { vi.useRealTimers(); });
afterEach(() => { cleanup(); s.upcoming = []; s.past = []; s.owner = false; });

async function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/organisers/org']}>
        <Routes><Route path="/organisers/:id" element={<OrganiserProfile />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByRole('heading', { level: 1, name: /Bachata Connect/ });
  for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0));
}

const pad = (n: number) => String(n).padStart(2, '0');
/** Weekly dates from a start (UTC arithmetic on plain dates). */
const weekly = (start: string, n: number): string[] => Array.from({ length: n }, (_, i) => {
  const d = new Date(`${start}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 7 * i);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
});
const tickets = () => screen.queryAllByTestId('nights-card-stub');
const monthDividers = () => Array.from(document.querySelectorAll('#next-nights-list [data-testid="upcoming-month"]')).map((e) => e.textContent);

describe('upcoming ticket wall (page level)', () => {
  it('a series with 20 dates is ONE ticket, no Show more, and the cap line', async () => {
    s.upcoming = weekly('2026-12-13', 20).map((date) => ({ ev: 'series', date, name: 'Sunday Sensual' }));
    await renderPage();
    expect(tickets()).toHaveLength(1);
    expect(screen.getByTestId('nights-card-dates').textContent).toBe('20 dates');
    expect(screen.queryByRole('button', { name: /show more events/i })).toBeNull();
    expect(screen.getByTestId('org-upcoming-cap-line').textContent).toBe('Showing the next 20 events');
  });

  it.each([[4, false], [5, true], [9, true]])('%i single tickets: Show more toggle = %s', async (n, toggle) => {
    s.upcoming = weekly('2026-12-13', n).map((date, i) => ({ ev: `e${i}`, date }));
    await renderPage();
    expect(tickets()).toHaveLength(Math.min(n, 4));
    const btn = screen.queryByTestId('org-upcoming-more');
    expect(!!btn).toBe(toggle);
    if (btn) {
      const st = (btn as HTMLElement).style;
      expect(st.minHeight).toBe('46px');
      expect(st.borderRadius).toBe('12px');
      expect(st.border).toContain('1px solid');
      fireEvent.click(btn);
      expect(tickets()).toHaveLength(n);
      expect(btn.textContent).toBe('Show fewer');
    }
  });

  it('month and year dividers appear where the month changes', async () => {
    s.upcoming = [
      { ev: 'a', date: '2026-12-13' }, { ev: 'b', date: '2026-12-31' }, { ev: 'c', date: '2027-01-02' }, { ev: 'd', date: '2027-02-06' },
    ];
    await renderPage();
    expect(monthDividers()).toEqual(['December 2026', 'January 2027', 'February 2027']);
  });

  it('day has no leading zero and the time is 24 hour', async () => {
    s.upcoming = [{ ev: 'a', date: '2026-12-19', time: '20:00' }, { ev: 'b', date: '2027-01-06', time: '09:30' }];
    await renderPage();
    const stubs = tickets();
    expect(within(stubs[0]).getByText('19')).toBeTruthy();
    expect(within(stubs[1]).getByText('6')).toBeTruthy();
    expect(within(stubs[1]).queryByText('06')).toBeNull();
    const body = document.body.textContent ?? '';
    expect(body).toContain('Saturday · 20:00');
    expect(body).toContain('Wednesday · 09:30');
    expect(body).not.toMatch(/\d(am|pm)\b/i);
  });

  it('a ticket with no flyer uses the no-flyer look (ring + gold initials), a flyer ticket does not', async () => {
    s.upcoming = [{ ev: 'a', date: '2026-12-13', name: 'Winter Ball' }, { ev: 'b', date: '2026-12-20', name: 'Pic Night', poster: 'https://example.com/p.jpg' }];
    await renderPage();
    const flyers = screen.getAllByTestId('nights-card-flyer');
    expect(flyers[0].getAttribute('data-fallback')).toBe('true');
    expect(flyers[0].style.boxShadow).toContain('inset');
    expect(flyers[0].style.background).toContain('linear-gradient');
    expect(flyers[1].getAttribute('data-fallback')).toBe('false');
    expect(flyers[1].style.boxShadow).toBe('');
  });

  it('owner with nothing upcoming sees the create-event slot under the empty ticket', async () => {
    s.owner = true;
    s.past = [{ ev: 'p', date: '2026-11-01' }];
    await renderPage();
    const empty = screen.getByTestId('org-public-empty');
    expect(empty.querySelector('[data-testid="eip-create-another-event"]')).toBeTruthy();
  });
});

describe('past events (page level)', () => {
  const pastIn = (years: number[], perYear = 2): Occ[] => years.flatMap((y, yi) =>
    Array.from({ length: perYear }, (_, i) => ({ ev: `p${yi}-${i}`, date: `${y}-0${i + 3}-14`, name: `Past ${y} ${i}` })));
  const newestFirst = (o: Occ[]) => [...o].sort((a, b) => (a.date < b.date ? 1 : -1));

  it.each([[4], [10]])('%i year chips: the row never widens the page (scrolls inside itself)', async (n) => {
    s.past = newestFirst(pastIn(Array.from({ length: n }, (_, i) => 2026 - i)));
    await renderPage();
    const chips = screen.getByTestId('past-year-shortcuts');
    expect(chips.querySelectorAll('button')).toHaveLength(n);
    expect(chips.style.overflowX).toBe('auto');
    expect(chips.style.minWidth).toBe('0px');
    const seeAll = screen.getByRole('button', { name: /see all events/i });
    expect(seeAll.parentElement?.style.minWidth).toBe('0px');
  });

  const pastIds = () => Array.from(document.querySelectorAll('[id^="past-"]')).map((e) => e.id);
  const pressed = (y: string) => screen.getByRole('button', { name: y }).getAttribute('aria-pressed');

  it('See all opens on the NEWEST year with its chip lit; a year chip switches the list to that year', async () => {
    s.past = newestFirst(pastIn([2026, 2025, 2024], 3));
    await renderPage();
    fireEvent.click(screen.getByRole('button', { name: /see all events/i }));
    expect(pressed('2026')).toBe('true');
    expect(pressed('2025')).toBe('false');
    expect(pastIds().length).toBeGreaterThan(0);
    expect(pastIds().every((id) => id.startsWith('past-2026-'))).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: '2025' }));
    expect(pressed('2025')).toBe('true');
    expect(pastIds().length).toBeGreaterThan(0);
    expect(pastIds().every((id) => id.startsWith('past-2025-'))).toBe(true);
  });

  it('hiding the list resets the year: tap 2025, hide, see all again => newest year lit', async () => {
    s.past = newestFirst(pastIn([2026, 2025, 2024], 3));
    await renderPage();
    fireEvent.click(screen.getByRole('button', { name: /see all events/i }));
    fireEvent.click(screen.getByRole('button', { name: '2025' }));
    fireEvent.click(screen.getByRole('button', { name: /hide the full list/i }));
    fireEvent.click(screen.getByRole('button', { name: /see all events/i }));
    expect(pressed('2026')).toBe('true');
    expect(pressed('2025')).toBe('false');
    expect(pastIds().every((id) => id.startsWith('past-2026-'))).toBe(true);
  });

  it('all-undated past list: See all opens and lists every row (no year filter)', async () => {
    s.past = Array.from({ length: 8 }, (_, i) => ({ ev: `u${i}`, date: '', name: `Undated ${i}` }));
    await renderPage();
    fireEvent.click(screen.getByRole('button', { name: /see all events/i }));
    expect(screen.getAllByTestId('past-full-row')).toHaveLength(8);
  });

  it('an event with no date makes no "Unknown" chip', async () => {
    s.past = [...newestFirst(pastIn([2026, 2025], 3)), { ev: 'nodate', date: '', name: 'Undated night' }];
    await renderPage();
    const chips = Array.from(screen.getByTestId('past-year-shortcuts').querySelectorAll('button')).map((b) => b.textContent);
    expect(chips).toEqual(['2026', '2025']);
    fireEvent.click(screen.getByRole('button', { name: /see all events/i }));
    expect(screen.queryByText(/unknown/i)).toBeNull();
  });
});

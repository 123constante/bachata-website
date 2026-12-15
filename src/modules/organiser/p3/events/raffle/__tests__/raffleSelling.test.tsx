// @vitest-environment jsdom
// organiserMatchSelling: flag on/off, role key absent, owner vs view only, refusal.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ on: true, rpc: vi.fn() }));
vi.mock('@/lib/featureFlags', async (orig) => ({ ...(await orig<object>()), flags: new Proxy({}, { get: (_t, k) => (k === 'organiserMatchSelling' ? h.on : false) }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a) } }));

import { RaffleSheet } from '../RaffleSheet';
import type { Night } from '../../eventsModel';

const night = { key: 'k', seriesId: 's1', name: 'Fridays', date: '2026-12-18', dayLabel: 'Fri 18 Dec', sub: '', status: 'live', cancel: { ok: true, why: null }, canEdit: true, canDelete: false, moreDates: 3, openId: 's1' } as unknown as Night;
const row = (o: Record<string, unknown> = {}) => ({ occurrence_id: 'o1', date: '2026-12-18', start_local: '2026-12-18T20:00:00', chip: 'open', raffle_on: true, entries_count: 12, locked: false, winner: null, can_set: true, refuse_reason: null, winner_role: null, winners_count: 1, ...o });
const read = (n: Record<string, unknown>, o: Record<string, unknown> = {}) => ({ ok: true, series_id: 's1', series_raffle_enabled: true, role: 'owner', can_edit: true, view_only_reason: null, nights: [n], ...o });
const serve = (data: unknown, set: unknown = { ok: true }) => h.rpc.mockImplementation((fn: string) => Promise.resolve({ data: fn === 'organiser_raffle_nights_v1' ? data : set, error: null }));
const wrap = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><RaffleSheet night={night} onClose={() => {}} /></MemoryRouter></QueryClientProvider>);
const sets = () => h.rpc.mock.calls.filter((c) => c[0] !== 'organiser_raffle_nights_v1');

afterEach(cleanup);
beforeEach(() => { h.on = true; h.rpc.mockReset(); });

describe('organiserMatchSelling', () => {
  it('flag off: today’s sheet, no choices', async () => {
    h.on = false; serve(read(row()));
    wrap();
    await screen.findByTestId('raffle-story');
    expect(screen.queryByTestId('raffle-winners')).toBeNull();
    expect(screen.queryByTestId('raffle-hero')).toBeNull();
  });
  it('flag on, owner: hero, choices, saves role and winners, tapping current sends nothing', async () => {
    serve(read(row()));
    wrap();
    expect((await screen.findByTestId('raffle-hero-n')).textContent).toBe('12');
    fireEvent.click(screen.getByText('Anyone'));
    expect(sets()).toHaveLength(0);
    fireEvent.click(screen.getByText('Leaders'));
    await waitFor(() => expect(h.rpc).toHaveBeenCalledWith('organiser_raffle_night_role_set_v1', { p_occurrence_id: 'o1', p_role: 'leader' }));
    await waitFor(() => expect((screen.getByLabelText('One more') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByLabelText('One more'));
    await waitFor(() => expect(h.rpc).toHaveBeenCalledWith('organiser_raffle_night_winners_set_v1', { p_occurrence_id: 'o1', p_count: 2 }));
    expect((screen.getByLabelText('One less') as HTMLButtonElement).disabled).toBe(true);
  });
  it('winner_role key absent: no role buttons at all', async () => {
    const r = row(); delete (r as Record<string, unknown>).winner_role;
    serve(read(r));
    wrap();
    await screen.findByTestId('raffle-winners');
    expect(screen.queryByTestId('raffle-role')).toBeNull();
    expect(screen.queryByText('Anyone')).toBeNull();
  });
  it('winner_role as the database stores it (Follower): Followers chip is selected', async () => {
    serve(read(row({ winner_role: 'Follower' })));
    wrap();
    await screen.findByTestId('raffle-winners');
    expect(screen.getByText('Followers').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Anyone').getAttribute('aria-pressed')).toBe('false');
  });
  it('manager: greyed, view only line, nothing sent', async () => {
    serve(read(row(), { role: 'manager' }));
    wrap();
    await screen.findByTestId('raffle-viewonly');
    expect(screen.getByTestId('raffle-viewonly').textContent).toBe('View only: ask the owner.');
    fireEvent.click(screen.getByText('Leaders'));
    expect(sets()).toHaveLength(0);
  });
  it('refusal: one plain line, control back to saved value', async () => {
    serve(read(row()), { ok: false, reason: 'raffle_locked' });
    wrap();
    fireEvent.click(await screen.findByText('Followers'));
    expect((await screen.findByTestId('raffle-failed')).textContent).toMatch(/Nothing was changed/);
    await waitFor(() => expect(screen.getByText('Anyone').getAttribute('aria-pressed')).toBe('true'));
  });
  it('switched off by us: greyed Off switch and message', async () => {
    serve(read(row({ chip: 'closed', raffle_on: false }), { series_raffle_locked: true }));
    wrap();
    expect((await screen.findByTestId('raffle-off-why')).textContent).toBe('Switched off by Bachata Calendar. Message us to change this.');
    expect((screen.getByTestId('raffle-off-switch') as HTMLButtonElement).disabled).toBe(true);
  });
});

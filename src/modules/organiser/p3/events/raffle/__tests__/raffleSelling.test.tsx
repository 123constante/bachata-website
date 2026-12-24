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
    const hero = await screen.findByTestId('raffle-hero');
    expect(hero.textContent).toBe('Raffle openDancers enter once and are in for every event. We pick one winner for this event.Winner: not picked yetYou can close it until we pick a winner.');
    expect(screen.getByTestId('raffle-sheet').textContent).not.toMatch(/entered|12/);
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
  it('refusal as prod raises it: one plain line, control back to saved value', async () => {
    h.rpc.mockImplementation((fn: string) => Promise.resolve(fn === 'organiser_raffle_nights_v1' ? { data: read(row()), error: null } : { data: null, error: { message: 'raffle_locked: the raffle for this event is locked' } }));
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
  it('entries in (chip locked): choices stay editable, steps on Winner, no story card', async () => {
    serve(read(row({ chip: 'locked', locked: true })));
    wrap();
    await screen.findByTestId('raffle-winners');
    expect(screen.queryByTestId('raffle-story')).toBeNull();
    expect(screen.getByTestId('raffle-track').getAttribute('data-step')).toBe('2');
    expect((screen.getByText('Leaders') as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByText('Leaders'));
    await waitFor(() => expect(h.rpc).toHaveBeenCalledWith('organiser_raffle_night_role_set_v1', { p_occurrence_id: 'o1', p_role: 'leader' }));
  });
  it('network error on a choice: one line, nothing lost', async () => {
    h.rpc.mockImplementation((fn: string) => fn === 'organiser_raffle_nights_v1' ? Promise.resolve({ data: read(row()), error: null }) : Promise.reject(new Error('net')));
    wrap();
    fireEvent.click(await screen.findByText('Leaders'));
    expect((await screen.findByTestId('raffle-failed')).textContent).toMatch(/Nothing changed/);
    await waitFor(() => expect(screen.getByText('Anyone').getAttribute('aria-pressed')).toBe('true'));
  });
  it('winners stop at 10', async () => {
    serve(read(row({ winners_count: 10 })));
    wrap();
    await screen.findByTestId('raffle-winners');
    expect((screen.getByLabelText('One more') as HTMLButtonElement).disabled).toBe(true);
  });
  it('can_edit false: no stepper, note under a disabled button', async () => {
    serve(read(row(), { can_edit: false, view_only_reason: 'ask an owner' }));
    wrap();
    await screen.findByTestId('raffle-viewonly');
    expect(screen.queryByTestId('raffle-winners')).toBeNull();
    expect((screen.getByTestId('raffle-button') as HTMLButtonElement).disabled).toBe(true);
  });
  it('spec look: step labels centred, ink is the literal brown rgb(29, 10, 3), not the page --fg', async () => {
    serve(read(row()));
    wrap();
    const hero = await screen.findByTestId('raffle-hero');
    expect(hero.style.color).toBe('rgb(29, 10, 3)');
    const steps = screen.getAllByTestId('raffle-step');
    expect(steps).toHaveLength(3);
    for (const li of steps) expect(li.style.textAlign).toBe('center');
    expect(steps[0].style.borderTop).toContain('rgb(29, 10, 3)');
    expect(steps[0].style.color).toBe('rgb(29, 10, 3)');
    expect((screen.getByTestId('raffle-button') as HTMLButtonElement).style.background).toBe('rgb(29, 10, 3)');
    expect(screen.getByText('Anyone').style.background).toBe('rgb(29, 10, 3)');
  });
  // Owner 2026-12-24: raffle screens write dates in full. Was 'Raffle, Fri 18 Dec' with the flag on.
  it('fix-d: the title writes the date in full with the flag on or off', async () => {
    const long = { ...night, dayLabel: 'Friday 18 December' } as Night;
    serve(read(row()));
    const { unmount } = render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><RaffleSheet night={long} onClose={() => {}} /></MemoryRouter></QueryClientProvider>);
    await screen.findByText('Raffle, Friday 18 December');
    unmount();
    h.on = false;
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><RaffleSheet night={long} onClose={() => {}} /></MemoryRouter></QueryClientProvider>);
    await screen.findByText('Raffle, Friday 18 December');
  });
});

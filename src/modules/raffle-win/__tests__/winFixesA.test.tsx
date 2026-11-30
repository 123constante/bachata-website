// @vitest-environment jsdom
// Raffle win fixes A: tick warning, honesty return, "just filled" banner, photo notice.
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const flagState = vi.hoisted(() => ({ on: false }));
vi.mock('@/lib/featureFlags', () => ({
  flags: { get raffleWinFixes() { return flagState.on; }, get raffleWinPolish() { return false; } },
}));
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: rpc }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', is_anonymous: false }, isLoading: false }) }));
vi.mock('@/hooks/useRaffleBoard', () => ({ fetchRaffleBoard: () => Promise.resolve({ poolCount: 0 }) }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: () => Promise.resolve({ functions: { invoke: vi.fn() } }) }));
vi.mock('@/modules/raffle-win/profile/ProfileSteps', () => ({
  ProfileSteps: (p: { onDone: () => void }) => <button onClick={p.onDone}>profile-done</button>,
}));

import HonestySheet from '../screens/HonestySheet';
import RaffleWin from '@/pages/RaffleWin';

afterEach(cleanup);
const night = { title: 'Friday Bachata', startLocal: '2026-12-04T20:00:00', venueName: 'Bar Luna' };
const sheet = (nudge: boolean, ticked = false) =>
  render(<HonestySheet night={night} ticked={ticked} busy={false} nudge={nudge} onTick={vi.fn()} onConfirm={vi.fn()} onBack={vi.fn()} />);

describe('HonestySheet', () => {
  it('flag OFF: old hint is the alert, no honesty-nudge', () => {
    flagState.on = false; sheet(true);
    expect(screen.queryByTestId('honesty-nudge')).toBeNull();
    expect(screen.getByText('Once you lock it, only the organiser can change it.').getAttribute('role')).toBe('alert');
  });
  it('flag ON: nudge shows line + red border; hint muted; ticking clears', () => {
    flagState.on = true; sheet(true);
    expect(screen.getByTestId('honesty-nudge').textContent).toBe('Tick the box to confirm.');
    expect(screen.getByRole('checkbox').className).toContain('border-[#ff5470]');
    expect(screen.getByText('Once you lock it, only the organiser can change it.').getAttribute('role')).toBeNull();
    cleanup(); sheet(true, true);
    expect(screen.queryByTestId('honesty-nudge')).toBeNull();
    cleanup(); sheet(false);
    expect(screen.queryByTestId('honesty-nudge')).toBeNull();
  });
});

const N = (id: string, extra: object = {}) => ({ occurrence_id: id, title: 'Friday Bachata', start_local: '2026-12-01T20:00:00', ...extra });
const claim = (nights: object[]) => ({ data: { ok: true, win: { id: 'w1', state: 'open' }, open_nights: nights, first_name: 'Ana' }, error: null });
const fullRow = { profile_id: 'p', avatar_url: 'https://x/a.jpg', first_name: 'Ana', dance_role: 'Lead', based_city_id: 'c', nationality: 'ES', languages: ['en'] };

type Handlers = { claims: object[]; profile?: object | 'fail'; lock?: object };
function setup(h: Handlers) {
  const claims = [...h.claims];
  rpc.mockImplementation(async (name: string) => {
    if (name === 'raffle_win_claim_link_v1') return claims.length > 1 ? claims.shift() : claims[0];
    if (name === 'my_dancer_edit_v1') { if (h.profile === 'fail') throw new Error('x'); return { data: h.profile ?? fullRow, error: null }; }
    if (name === 'raffle_win_lock_v2') return { data: h.lock, error: null };
    return { data: null, error: null };
  });
  sessionStorage.setItem('raffle_win_from_auth', '1');
  render(<MemoryRouter><RaffleWin /></MemoryRouter>);
}
const pickAndLock = async () => {
  fireEvent.click(await screen.findByRole('button', { name: /Friday Bachata/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Lock this night' }));
};

describe('RaffleWin page', () => {
  beforeEach(() => { rpc.mockReset(); sessionStorage.clear(); flagState.on = true; });

  it('honesty_required returns to the sheet with nudge, box visible even if needsTick was false', async () => {
    setup({ claims: [claim([N('o1', { needs_tick: false })])], lock: { ok: false, reason: 'honesty_required' } });
    await pickAndLock();
    expect(await screen.findByText('One last thing')).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm and get my QR' }));
    expect(await screen.findByTestId('honesty-nudge')).toBeTruthy();
    expect(screen.getByRole('checkbox')).toBeTruthy();
    expect(screen.queryByTestId('pick-banner')).toBeNull();
  });

  it('flag OFF: honesty_required goes back to pick with the banner (today)', async () => {
    flagState.on = false;
    setup({ claims: [claim([N('o1')])], lock: { ok: false, reason: 'honesty_required' } });
    await pickAndLock();
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm and get my QR' }));
    expect(await screen.findByTestId('pick-banner')).toBeTruthy();
  });

  it('night gone after profile shows the just-filled line with the weekday date', async () => {
    setup({ claims: [claim([N('o1'), N('o2', { title: 'Other', start_local: '2026-12-05T20:00:00' })]), claim([N('o2', { title: 'Other', start_local: '2026-12-05T20:00:00' })])], profile: { profile_id: 'p' } });
    await pickAndLock();
    fireEvent.click(await screen.findByText('profile-done'));
    expect((await screen.findByTestId('pick-banner-text')).textContent).toContain('Friday Bachata on Tuesday 1 Dec just filled. Pick another night.');
  });

  it('a night still present goes straight to the sheet', async () => {
    setup({ claims: [claim([N('o1')])], profile: { profile_id: 'p' } });
    await pickAndLock();
    fireEvent.click(await screen.findByText('profile-done'));
    expect(await screen.findByText('One last thing')).toBeTruthy();
    expect(screen.queryByTestId('pick-banner-text')).toBeNull();
  });

  it('photo note shows only with avatar_url set', async () => {
    setup({ claims: [claim([N('o1')])] });
    expect(await screen.findByTestId('pick-photo-note')).toBeTruthy();
  });
  it('no avatar = no note', async () => {
    setup({ claims: [claim([N('o1')])], profile: { profile_id: 'p', avatar_url: '' } });
    await screen.findByRole('button', { name: /Friday Bachata/ });
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('my_dancer_edit_v1'));
    expect(screen.queryByTestId('pick-photo-note')).toBeNull();
  });
  it('profile read failure = no note, no crash', async () => {
    setup({ claims: [claim([N('o1')])], profile: 'fail' });
    await screen.findByRole('button', { name: /Friday Bachata/ });
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('ensure_my_dancer_profile_v1'));
    expect(screen.queryByTestId('pick-photo-note')).toBeNull();
  });
});

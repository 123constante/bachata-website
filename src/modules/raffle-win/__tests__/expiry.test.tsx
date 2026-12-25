// @vitest-environment jsdom
// Raffle win expiry (switch VITE_ENABLE_RAFFLE_WIN_EXPIRY): ended screen + days-left pill. Off = today.
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: rpc }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', is_anonymous: false }, isLoading: false }) }));
vi.mock('@/hooks/useRaffleBoard', () => ({ fetchRaffleBoard: () => Promise.resolve({ poolCount: 0 }) }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: () => Promise.resolve({ functions: { invoke: vi.fn() } }) }));

import { daysLeftLabel, parseClaim, parseLock, screenForClaim, winExpiryOn } from '../model';
import WonScreen from '../screens/WonScreen';
import StatusScreen from '../screens/StatusScreen';
import RaffleWin from '@/pages/RaffleWin';

const on = () => { vi.stubEnv('VITE_ENABLE_RAFFLE_WIN_EXPIRY', 'true'); };
const off = () => { vi.stubEnv('VITE_ENABLE_RAFFLE_WIN_EXPIRY', ''); };
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

const N = (id: string) => ({ occurrence_id: id, title: 'Friday Bachata', start_local: '2026-12-01T20:00:00', needs_tick: false });
const ok = (win: object, nights: object[] = [N('o1')]) => ({ ok: true, win: { id: 'w1', state: 'open', ...win }, open_nights: nights, first_name: 'Ana' });
const expired = { ok: false, reason: 'link_expired' };
const first = (d: unknown) => screenForClaim(parseClaim(d), { fromAuth: false });

function page(claimData: object, lock?: object, fromAuth = false) {
  rpc.mockImplementation(async (name: string) => {
    if (name === 'raffle_win_claim_link_v1') return { data: claimData, error: null };
    if (name === 'my_dancer_edit_v1') return { data: { profile_id: 'p', avatar_url: 'a', first_name: 'Ana', dance_role: 'Lead', based_city_id: 'c', nationality: 'ES', languages: ['en'] }, error: null };
    if (name === 'raffle_win_lock_v2') return { data: lock, error: null };
    if (name === 'my_profile_missing_v2') return { data: { profile_id: 'p', missing: [], values: { surname: 'P', instagram: 'a', phone: '+44', dance_styles: ['Zouk'], bio: 'hi' } }, error: null };
    return { data: null, error: null };
  });
  if (fromAuth) sessionStorage.setItem('raffle_win_from_auth', '1');
  render(<MemoryRouter><RaffleWin /></MemoryRouter>);
}
beforeEach(() => { rpc.mockReset(); sessionStorage.clear(); });

describe('switch OFF = today', () => {
  beforeEach(off);
  it('reads off', () => expect(winExpiryOn()).toBe(false));
  it('claim link_expired -> cancel screen; lock link_expired -> cancel', () => {
    expect(first(expired)).toBe('cancel');
    expect(parseLock(expired)).toEqual({ kind: 'screen', screen: 'cancel' });
  });
  it('days_left from the claim shows no pill on won or none', async () => {
    render(<WonScreen onChoose={vi.fn()} daysLeft={50} />);
    expect(screen.queryByTestId('win-days-left')).toBeNull();
    cleanup();
    render(<MemoryRouter><StatusScreen kind="none" daysLeft={42} /></MemoryRouter>);
    expect(screen.queryByTestId('win-days-left')).toBeNull();
  });
  it('page: expired link shows the cancel screen, never ended', async () => {
    page(expired);
    expect(await screen.findByTestId('win-status-cancel')).toBeTruthy();
    expect(screen.queryByTestId('win-status-ended')).toBeNull();
  });
});

describe('switch ON', () => {
  beforeEach(on);
  it('claim link_expired -> ended; other refusals unchanged', () => {
    expect(first(expired)).toBe('ended');
    expect(first({ ok: false, reason: 'link_not_found' })).toBe('cancel');
    expect(first({ ok: false, reason: 'bound_to_other_account' })).toBe('other');
  });
  it('lock link_expired -> ended', () => expect(parseLock(expired)).toEqual({ kind: 'screen', screen: 'ended' }));
  it('locked win with a QR goes to qr, never ended', () => {
    expect(first(ok({ state: 'locked', qr_token: 'q', days_left: 0 }, []))).toBe('qr');
  });
  it('days_left parse: finite integer >= 0, else null', () => {
    const d = (v: unknown) => { const r = parseClaim(ok({ days_left: v })); return r.kind === 'ok' ? r.daysLeft : 'x'; };
    expect(d(50)).toBe(50); expect(d(0)).toBe(0);
    expect(d(undefined)).toBeNull(); expect(d(-1)).toBeNull(); expect(d(2.5)).toBeNull(); expect(d('5')).toBeNull(); expect(d(Infinity)).toBeNull();
  });
  it('label text + tone per mockup', () => {
    expect(daysLeftLabel(50, true)).toEqual({ text: '50 days left to pick a night', warn: false });
    expect(daysLeftLabel(42)).toEqual({ text: '42 days left', warn: false });
    expect(daysLeftLabel(8, true)).toEqual({ text: '8 days left to pick a night', warn: false });
    expect(daysLeftLabel(7, true)).toEqual({ text: '7 days left', warn: true });
    expect(daysLeftLabel(3, true)).toEqual({ text: '3 days left', warn: true });
    expect(daysLeftLabel(1, true)).toEqual({ text: '1 day left', warn: true });
    expect(daysLeftLabel(0, true)).toEqual({ text: 'Last day: pick a night today', warn: true });
  });
  it.each([
    [50, '50 days left to pick a night', 'normal'],
    [3, '3 days left', 'warn'],
    [1, '1 day left', 'warn'],
    [0, 'Last day: pick a night today', 'warn'],
  ])('won screen pill days_left=%s', (n, text, tone) => {
    render(<WonScreen onChoose={vi.fn()} daysLeft={n} />);
    const p = screen.getByTestId('win-days-left');
    expect(p.textContent).toBe(text);
    expect(p.getAttribute('data-tone')).toBe(tone);
  });
  it('no daysLeft prop / null -> no pill', () => {
    render(<WonScreen onChoose={vi.fn()} />);
    expect(screen.queryByTestId('win-days-left')).toBeNull();
    cleanup();
    render(<WonScreen onChoose={vi.fn()} daysLeft={null} />);
    expect(screen.queryByTestId('win-days-left')).toBeNull();
  });
  it('none screen shows the short pill', () => {
    render(<MemoryRouter><StatusScreen kind="none" daysLeft={42} /></MemoryRouter>);
    expect(screen.getByTestId('win-days-left').textContent).toBe('42 days left');
  });
  it('none screen with days_left 0 says plain Last day', () => {
    render(<MemoryRouter><StatusScreen kind="none" daysLeft={0} /></MemoryRouter>);
    expect(screen.getByTestId('win-days-left').textContent).toBe('Last day');
  });
  it('page: back from sign-in, pick screen shows the pill; no days_left -> none', async () => {
    page(ok({ days_left: 5 }), undefined, true);
    expect((await screen.findByTestId('win-days-left')).textContent).toBe('5 days left');
    expect(screen.getByRole('button', { name: /Friday Bachata/ })).toBeTruthy();
    cleanup(); rpc.mockReset(); sessionStorage.clear();
    page(ok({}), undefined, true);
    expect(await screen.findByRole('button', { name: /Friday Bachata/ })).toBeTruthy();
    expect(screen.queryByTestId('win-days-left')).toBeNull();
  });
  it('ended screen: mockup copy, See open nights -> /raffles, Message us via WhatsApp', () => {
    render(<MemoryRouter><StatusScreen kind="ended" /></MemoryRouter>);
    expect(screen.getByTestId('win-status-ended')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'This win has ended' })).toBeTruthy();
    expect(screen.getByText('Your free place ran out. You are not in trouble, and you are still in the draw. We will message you if you win again.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'See open nights' }).getAttribute('href')).toBe('/raffles');
    expect(screen.getByRole('link', { name: 'Message us' }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\//);
    expect(screen.queryByText(/organiser cancelled/)).toBeNull();
  });
  it('page: expired link -> ended screen', async () => {
    page(expired);
    expect(await screen.findByTestId('win-status-ended')).toBeTruthy();
  });
  it('page: claim days_left reaches the won screen; missing days_left -> no pill', async () => {
    page(ok({ days_left: 3 }));
    expect((await screen.findByTestId('win-days-left')).textContent).toBe('3 days left');
    cleanup(); rpc.mockReset();
    page(ok({}));
    expect(await screen.findByTestId('win-won')).toBeTruthy();
    expect(screen.queryByTestId('win-days-left')).toBeNull();
  });
  it('page: no open nights -> none screen with pill', async () => {
    page(ok({ days_left: 42 }, []));
    expect(await screen.findByTestId('win-status-none')).toBeTruthy();
    expect(screen.getByTestId('win-days-left').textContent).toBe('42 days left');
  });
  it('page: lock answers link_expired while picking -> ended', async () => {
    page(ok({ days_left: 1 }), expired, true);
    fireEvent.click(await screen.findByRole('button', { name: /Friday Bachata/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Lock this night' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm and get my QR' }));
    expect(await screen.findByTestId('win-status-ended')).toBeTruthy();
  });
});

// @vitest-environment jsdom
// "Joined" is saved on the phone only once the person really is in the draw. Real dialog inside
// both pages that open it (/raffles and the event tile); only the server and phone field are faked.
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { parseRaffleBoard } from '@/lib/raffleBoard';

const h = vi.hoisted(() => ({
  rpcLoose: vi.fn(), send: vi.fn(), poll: vi.fn(), toastError: vi.fn(), board: undefined as unknown,
}));

vi.mock('@/lib/featureFlags', () => ({ flags: { raffleV2: true, raffleRedesign: true } }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => h.rpcLoose(...a) }));
vi.mock('@/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));
vi.mock('@/lib/raffleWaVerify', () => ({
  sendWaConfirmation: vi.fn(), pollWaVerifyStatus: vi.fn(),
  sendPoolWaConfirm: () => h.send(), pollPoolWaStatus: () => h.poll(),
}));
vi.mock('sonner', () => ({ toast: { error: (m: string) => h.toastError(m), success: vi.fn() } }));
vi.mock('@/lib/confetti', () => ({ triggerMicroConfetti: vi.fn() }));
vi.mock('@/components/forms/PhoneInput', () => ({
  PhoneInput: ({ value, onChange }: { value: string; onChange: (e: string, v: boolean) => void }) => (
    <input data-testid="phone" value={value} onChange={(e) => onChange(e.target.value, true)} />
  ),
}));
vi.mock('@/hooks/useRaffleBoard', () => ({ useRaffleBoard: () => ({ data: h.board, isError: false, isLoading: false, refetch: vi.fn() }) }));
vi.mock('@/lib/raffleWinnersWall', () => ({ useWinnersStrip: () => ({ data: undefined }) }));
vi.mock('@/hooks/useEventRaffleConfig', () => ({ useEventRaffleConfig: () => ({ config: null, loading: false, refresh: vi.fn() }) }));
vi.mock('@/components/raffles/RaffleWinnersWall', () => ({ RaffleWinnersWall: () => null }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/lib/seo', () => ({ buildSeoForRoute: () => ({}), useSeo: () => {} }));
vi.mock('@/modules/event-page/bento/BentoGrid', () => ({ BLOCK_COLORS: { raffle: 'x' }, BLOCK_TITLES: { raffle: 'Raffle' } }));
vi.mock('@/modules/event-page/bento/BentoTile', () => ({ BentoTile: ({ children }: { children: React.ReactNode }) => <section>{children}</section> }));

import { RaffleRedesignA } from '@/components/raffles/RaffleRedesignA';
import { RaffleBlock } from '@/modules/event-page/bento/blocks/RaffleBlock';
import { isRafflePoolJoined, markRafflePoolJoined } from '@/lib/raffleSession';
import { RAFFLE_POOL_ENTRY_KEY } from '@/hooks/useRaffleEventBox';
import { openBox } from '@/lib/__tests__/raffleBoardFixtures';

// Reduced motion: the lever opens the entry dialog at once, with no spin to wait for.
const reducedMotion = () => {
  window.matchMedia = ((q: string) => ({ matches: q.includes('prefers-reduced-motion'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
};
const NUMBER = '+447700900123';
const PAGES = [
  { page: '/raffles', ui: <RaffleRedesignA />, enter: () => screen.queryByTestId('raffles-enter') },
  { page: 'event tile', ui: <RaffleBlock eventId="e1" box={openBox()} />, enter: () => screen.queryByTestId('raffle-enter') },
];
const reply = (data: unknown) => h.rpcLoose.mockResolvedValue({ data, error: null });

beforeEach(() => {
  cleanup();
  reducedMotion();
  window.localStorage.clear(); window.sessionStorage.clear();
  h.rpcLoose.mockReset(); h.toastError.mockReset();
  h.send.mockReset().mockResolvedValue('sent');
  h.poll.mockReset().mockResolvedValue('verified');
  h.board = parseRaffleBoard({ pool_count: 5, winners_this_month: 0, total_winners: 0, nights: [], winners: [] });
});

describe.each(PAGES)('joined mark on $page', ({ ui, enter }) => {
  const submit = async () => {
    render(<MemoryRouter>{ui}</MemoryRouter>);
    fireEvent.click(enter() as HTMLElement);
    fireEvent.change(await screen.findByTestId('phone'), { target: { value: NUMBER } });
    fireEvent.click(screen.getByRole('button', { name: 'Enter the raffle' }));
  };
  const reload = () => { cleanup(); render(<MemoryRouter>{ui}</MemoryRouter>); };
  const expectCannotReach = async () => {
    expect((await screen.findByTestId('raffle-wa-failed')).textContent).toBe('We cannot reach this number on WhatsApp. Check it, or use another number.');
    expect(screen.getByRole('button', { name: 'Enter' })).toBeTruthy();
    expect(((await screen.findByTestId('phone')) as HTMLInputElement).value).toBe(NUMBER);
    expect(screen.queryByTestId('raffle-already-in')).toBeNull();
    expect(screen.queryByTestId('raffle-done')).toBeNull();
    expect(isRafflePoolJoined()).toBe(false);
    reload();
    expect(enter()).toBeTruthy();
  };

  it('failed number entered again: cannot reach, number kept, Enter still offered after a reload', async () => {
    reply({ ok: true, already_in: true, pool_id: null, wa_failed: true });
    await submit();
    await expectCannotReach();
  });

  it.each([['on send', 'failed', 'verified'], ['on the delivery check', 'sent', 'failed']])('new number that fails %s is never saved as joined', async (_n, sent, verdict) => {
    h.send.mockResolvedValue(sent); h.poll.mockResolvedValue(verdict);
    reply({ ok: true, already_in: false, pool_id: 'p1' });
    await submit();
    await expectCannotReach();
  });

  it.each([['false', { wa_failed: false }], ['absent (older server)', {}]])('already in with wa_failed %s: You\'re in, saved', async (_n, extra) => {
    reply({ ok: true, already_in: true, pool_id: null, ...extra });
    await submit();
    expect((await screen.findByTestId('raffle-already-in')).textContent).toContain('You\u2019re in!');
    expect(isRafflePoolJoined()).toBe(true);
    reload();
    expect(enter()).toBeNull();
  });

  it.each([['verified', 'sent', 'verified'], ['skipped on the delivery check', 'sent', 'skipped'], ['skipped', 'skipped', 'timeout']])('new number %s: saved', async (_n, sent, verdict) => {
    h.send.mockResolvedValue(sent); h.poll.mockResolvedValue(verdict);
    reply({ ok: true, already_in: false, pool_id: 'p1' });
    await submit();
    expect(await screen.findByTestId('raffle-done')).toBeTruthy();
    expect(isRafflePoolJoined()).toBe(true);
  });

  it.each(['timeout', 'unavailable'])('no answer in time (%s): Almost in, not saved, Enter offered after a reload', async (verdict) => {
    h.poll.mockResolvedValue(verdict);
    reply({ ok: true, already_in: false, pool_id: 'p1' });
    await submit();
    expect((await screen.findByTestId('raffle-done-heading')).textContent).toBe('Almost in');
    expect(screen.getByTestId('raffle-done-text').textContent).toContain('When it arrives, you\u2019re in the draw.');
    expect(isRafflePoolJoined()).toBe(false);
    reload();
    expect(enter()).toBeTruthy();
  });

  it('not saved while confirming; closing then counts them in, as before', async () => {
    h.poll.mockReturnValue(new Promise(() => {}));
    reply({ ok: true, already_in: false, pool_id: 'p1' });
    await submit();
    await screen.findByText(/Sending your WhatsApp confirmation/);
    expect(isRafflePoolJoined()).toBe(false);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    await waitFor(() => expect(isRafflePoolJoined()).toBe(true));
  });

  it.each(['send', 'poll'])('closed while confirming, %s then fails: not saved, Enter offered after a reload', async (step) => {
    let fail: (v: string) => void = () => {};
    (step === 'send' ? h.send : h.poll).mockReturnValue(new Promise((r) => { fail = r; }));
    reply({ ok: true, already_in: false, pool_id: 'p1' });
    await submit();
    await screen.findByText(/Sending your WhatsApp confirmation/);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    await waitFor(() => expect(isRafflePoolJoined()).toBe(true));
    fail('failed');
    await waitFor(() => expect(isRafflePoolJoined()).toBe(false));
    reload();
    expect(enter()).toBeTruthy();
  });

  // The number fails after the entry screen stopped waiting: the next visit says why.
  const visit = async (answer: unknown) => {
    h.rpcLoose.mockReset().mockImplementation(async (fn: string) => (fn === 'get_raffle_pool_wa_status_v1' ? answer : { data: null, error: null }));
    reload();
    await waitFor(() => expect(h.rpcLoose).toHaveBeenCalledWith('get_raffle_pool_wa_status_v1', { p_pool_id: 'p1', p_session_id: expect.any(String) }));
    await act(async () => {});
  };
  const stored = () => window.localStorage.getItem(RAFFLE_POOL_ENTRY_KEY);
  const enterSlowly = async () => {
    h.poll.mockResolvedValue('timeout');
    reply({ ok: true, already_in: false, pool_id: 'p1' });
    await submit();
    await screen.findByTestId('raffle-done');
    expect(JSON.parse(stored()!)).toEqual({ poolId: 'p1', sessionId: window.sessionStorage.getItem('bcal_raffle_session'), phone: expect.any(String) });
    window.sessionStorage.clear(); // a later visit: only localStorage survives
  };

  it('no answer in time, then WhatsApp says no: the next visit says why and offers Enter again; so does the one after', async () => {
    await enterSlowly();
    for (const _visit of [1, 2]) {
      await visit({ data: { found: true, wa_status: 'failed' }, error: null });
      expect((await screen.findByTestId('raffle-unreachable')).textContent).toContain('We could not send a WhatsApp to that number, so it is not in the draw.');
      expect(isRafflePoolJoined()).toBe(false);
    }
    // Another number that works: in, and the note goes.
    h.poll.mockResolvedValue('verified');
    reply({ ok: true, already_in: false, pool_id: 'p2' });
    fireEvent.click(screen.getByRole('button', { name: /Try another number/ }));
    fireEvent.change(await screen.findByTestId('phone'), { target: { value: NUMBER } });
    fireEvent.click(screen.getByRole('button', { name: 'Enter the raffle' }));
    await screen.findByTestId('raffle-done');
    expect(isRafflePoolJoined()).toBe(true);
    expect(screen.queryByTestId('raffle-unreachable')).toBeNull();
    expect(stored()).toBeNull();
  });

  it.each([
    ['delivered', { data: { found: true, wa_status: 'verified' }, error: null }, false, true],
    ['skipped', { data: { found: true, wa_status: 'skipped' }, error: null }, false, true],
    ['another phone, or a removed row', { data: { found: false }, error: null }, false, false],
    ['still pending', { data: { found: true, wa_status: 'pending' }, error: null }, true, false],
    ['the read fails', { data: null, error: { message: 'x' } }, true, false],
  ])('next visit, %s: nothing shown', async (_n, answer, kept, joined) => {
    await enterSlowly();
    await visit(answer);
    expect(screen.queryByTestId('raffle-unreachable')).toBeNull();
    expect(isRafflePoolJoined()).toBe(joined);
    expect(stored() !== null).toBe(kept);
  });

  it('a failed number the entry screen already told them about is not kept', async () => {
    h.poll.mockResolvedValue('failed');
    reply({ ok: true, already_in: false, pool_id: 'p1' });
    await submit();
    await screen.findByTestId('raffle-wa-failed');
    expect(stored()).toBeNull();
  });

  it('a failed reply clears a mark saved meanwhile (another tab)', async () => {
    h.rpcLoose.mockImplementation(async () => { markRafflePoolJoined(); return { data: { ok: true, already_in: true, wa_failed: true }, error: null }; });
    await submit();
    await screen.findByTestId('raffle-wa-failed');
    expect(isRafflePoolJoined()).toBe(false);
  });

  it('a past winner sees You\'ve won!, not saved as in for every night', async () => {
    reply({ ok: false, reason: 'already_won_this_event' });
    await submit();
    expect(await screen.findByTestId('raffle-already-won')).toBeTruthy();
    expect(isRafflePoolJoined()).toBe(false);
  });

  it('no signal: message shown, number kept, not saved', async () => {
    h.rpcLoose.mockResolvedValue({ data: null, error: { message: 'x' } });
    await submit();
    // Timeline look: the message sits under the number (role alert), not in a passing toast.
    expect((await screen.findByTestId('raffle-form-error')).textContent).toBe('No internet. Check your connection and try again.');
    expect(screen.getByTestId('raffle-form-error').getAttribute('role')).toBe('alert');
    expect((screen.getByTestId('phone') as HTMLInputElement).value).toBe(NUMBER);
    expect(isRafflePoolJoined()).toBe(false);
  });
});

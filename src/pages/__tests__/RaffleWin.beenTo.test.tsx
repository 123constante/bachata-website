// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi, beforeEach } from 'vitest';
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RaffleWin from '../RaffleWin';

const h = vi.hoisted(() => ({
  rpc: vi.fn(), invoke: vi.fn(), navigate: vi.fn(),
  auth: { user: { id: 'u1', is_anonymous: false } as unknown, isLoading: false },
  been: false,
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig<typeof import('@/lib/featureFlags')>()).flags;
  return { flags: new Proxy(real, { get: (t, k) => (k === 'raffleBeenHereWinner' ? h.been : t[k as keyof typeof t]) }) };
});
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => h.rpc(...a) }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ functions: { invoke: h.invoke } }) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => h.auth }));
vi.mock('@/hooks/useRaffleBoard', () => ({ fetchRaffleBoard: async () => ({ poolCount: 7, nights: [] }) }));
vi.mock('react-router-dom', async (orig) => ({ ...(await orig<typeof import('react-router-dom')>()), useNavigate: () => h.navigate, useParams: () => ({ token: 'tok' }) }));
vi.mock('@/modules/raffle-win/profile/ProfileSteps', () => ({
  ProfileSteps: ({ onDone }: { onDone: () => void }) => <button onClick={onDone}>steps-done</button>,
}));

const N1 = { occurrence_id: 'o1', title: 'Friday Bachata', start_local: '2026-12-04T20:00:00', venue_name: 'Bar', public_event_id: 'e1' };
const N2 = { occurrence_id: 'o2', title: 'Saturday Sensual', start_local: '2026-12-05T20:00:00', venue_name: 'Club', public_event_id: 'e2' };
const claim = (nights: unknown[]) => ({ data: { ok: true, win: { id: 'w1', state: 'claimed' }, open_nights: nights, first_name: 'Ana' }, error: null });
const FULL = { profile_id: 'p', avatar_url: 'a', first_name: 'Ana', dance_role: 'Lead', based_city_id: 'c', nationality: 'ES', languages: ['en'] };
const INCOMPLETE = { ...FULL, avatar_url: null };
const BEEN_TO = /have been to that event/;

type Fn = () => unknown;
function setup(map: Record<string, unknown | Fn>) {
  h.rpc.mockImplementation(async (fn: string) => {
    const v = map[fn] ?? (fn === 'my_profile_missing_v2' ? { data: { profile_id: 'p', missing: [], values: { surname: 'P', instagram: 'a', phone: '+44', dance_styles: ['Zouk'], bio: 'hi' } }, error: null } : undefined);
    return typeof v === 'function' ? (v as Fn)() : v ?? { data: null, error: { message: 'x' } };
  });
}
const claimCalls = () => h.rpc.mock.calls.filter((c) => c[0] === 'raffle_win_claim_link_v1').length;
const go = () => render(<MemoryRouter><RaffleWin /></MemoryRouter>);
const pickAndLock = async () => {
  fireEvent.click(await screen.findByRole('button', { name: /choose my night/i }));
  fireEvent.click(await screen.findByRole('button', { name: /Friday Bachata/ }));
  fireEvent.click(await screen.findByRole('button', { name: 'Lock this night' }));
};
const afterProfile = async () => { await pickAndLock(); fireEvent.click(await screen.findByText('steps-done')); };
const sequence = (...r: unknown[]) => { let i = 0; return () => r[Math.min(i++, r.length - 1)]; };

afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); sessionStorage.clear(); h.auth = { user: { id: 'u1', is_anonymous: false }, isLoading: false }; h.been = false; });

describe('RaffleWin: been-to events after onboarding', () => {
  it('fresh claim still has the night -> honesty, claim called twice', async () => {
    setup({ raffle_win_claim_link_v1: claim([N1, N2]), my_dancer_edit_v1: { data: INCOMPLETE, error: null } });
    go(); await afterProfile();
    expect(await screen.findByRole('checkbox')).toBeTruthy();
    expect(screen.getByTestId('honesty-tick')).toBeTruthy();
    expect(claimCalls()).toBe(2);
  });
  it('fresh claim lacks the chosen event -> pick, event gone, no banner', async () => {
    setup({ raffle_win_claim_link_v1: sequence(claim([N1, N2]), claim([N2])), my_dancer_edit_v1: { data: INCOMPLETE, error: null } });
    go(); await afterProfile();
    expect(await screen.findByRole('button', { name: /Saturday Sensual/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Friday Bachata/ })).toBeNull();
    expect(screen.queryByTestId('pick-banner')).toBeNull();
    expect(screen.queryByText(BEEN_TO)).toBeNull();
    expect(screen.getByRole('button', { name: 'Lock this night' }).getAttribute('aria-disabled')).toBe('true'); // selection cleared
  });
  it('fresh claim errors -> honesty with the old night', async () => {
    setup({ raffle_win_claim_link_v1: sequence(claim([N1]), { data: null, error: { message: 'x' } }), my_dancer_edit_v1: { data: INCOMPLETE, error: null } });
    go(); await afterProfile();
    expect(await screen.findByRole('checkbox')).toBeTruthy();
  });
  it.each([['already_been_to_event', false], ['spot_taken', true]])('lock refusal %s -> pick, banner=%s', async (reason, banner) => {
    setup({ raffle_win_claim_link_v1: claim([N1, N2]), my_dancer_edit_v1: { data: FULL, error: null },
      raffle_win_lock_v2: { data: { ok: false, reason }, error: null } });
    go(); await pickAndLock();
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /confirm/i }));
    expect(await screen.findByRole('button', { name: /Saturday Sensual/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Friday Bachata/ })).toBeNull();
    await waitFor(() => expect(!!screen.queryByTestId('pick-banner')).toBe(banner));
    expect(screen.queryByText(BEEN_TO)).toBeNull();
  });
  const refuse = async (reason: string, nights: unknown[]) => {
    setup({ raffle_win_claim_link_v1: claim(nights), my_dancer_edit_v1: { data: FULL, error: null },
      raffle_win_lock_v2: { data: { ok: false, reason }, error: null } });
    go(); await pickAndLock();
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /confirm/i }));
  };
  it('one night, already_been_to_event -> none screen, no banner, no been-to text', async () => {
    await refuse('already_been_to_event', [N1]);
    expect(await screen.findByTestId('win-status-none')).toBeTruthy();
    expect(screen.queryByTestId('pick-banner')).toBeNull();
    expect(screen.queryByText(BEEN_TO)).toBeNull();
  });
  it('one night, spot_taken removes it -> none screen', async () => {
    await refuse('spot_taken', [N1]);
    expect(await screen.findByTestId('win-status-none')).toBeTruthy();
  });
  it('two events, already_been_to_event on one -> still pick with the other', async () => {
    await refuse('already_been_to_event', [N1, N2]);
    expect(await screen.findByRole('button', { name: /Saturday Sensual/ })).toBeTruthy();
    expect(screen.queryByTestId('win-status-none')).toBeNull();
  });
  it('reload after profile, chosen night present but needs_tick false -> fresh honesty, unticked', async () => {
    setup({ raffle_win_claim_link_v1: sequence(claim([N1]), claim([{ ...N1, needs_tick: false }])), my_dancer_edit_v1: { data: INCOMPLETE, error: null } });
    go(); await pickAndLock();
    fireEvent.click(await screen.findByText('steps-done'));
    await waitFor(() => expect(claimCalls()).toBe(2));
    await screen.findByRole('button', { name: /confirm/i });
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
  it('reload after profile with a tick given earlier -> tick starts cleared', async () => {
    setup({ raffle_win_claim_link_v1: claim([N1, N2]), my_dancer_edit_v1: { data: INCOMPLETE, error: null } });
    go(); await afterProfile();
    expect((await screen.findByRole('checkbox')).getAttribute('aria-checked')).toBe('false');
  });
  const lockArgs = () => h.rpc.mock.calls.find((c) => c[0] === 'raffle_win_lock_v2')?.[1];
  it('lock payload: needs_tick false -> p_never_been false (P98)', async () => {
    setup({ raffle_win_claim_link_v1: claim([{ ...N1, needs_tick: false }]), my_dancer_edit_v1: { data: FULL, error: null },
      raffle_win_lock_v2: { data: { ok: false, reason: 'night_not_open' }, error: null } });
    go(); await pickAndLock();
    fireEvent.click(await screen.findByRole('button', { name: /confirm/i }));
    await waitFor(() => expect(lockArgs()).toBeTruthy());
    expect(lockArgs()).toEqual(expect.objectContaining({ p_never_been: false }));
  });
  it('lock payload: needs_tick missing, ticked -> p_never_been true (P98)', async () => {
    setup({ raffle_win_claim_link_v1: claim([N1]), my_dancer_edit_v1: { data: FULL, error: null },
      raffle_win_lock_v2: { data: { ok: false, reason: 'night_not_open' }, error: null } });
    go(); await pickAndLock();
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /confirm/i }));
    await waitFor(() => expect(lockArgs()).toBeTruthy());
    expect(lockArgs()).toEqual(expect.objectContaining({ p_never_been: true }));
  });
});

describe('RaffleWin: been-here-before question (switch raffleBeenHereWinner)', () => {
  const MARK = 'raffle_win_been_before_v1';
  const calls = (fn: string) => h.rpc.mock.calls.filter((c) => c[0] === fn);
  const LOCK_OK = { data: { ok: true, win: { qr_token: 'qr1', night: N1 } }, error: null };
  const TWO = { data: { ok: false, reason: 'organisers_required', organisers: [{ organiser_id: 'g1', name: 'Mambo City' }, { organiser_id: 'g2', name: 'London Loves Bachata' }] }, error: null };
  const open = async (extra: Record<string, unknown | Fn>, nights: unknown[] = [N1, N2]) => {
    setup({ raffle_win_claim_link_v1: claim(nights), my_dancer_edit_v1: { data: FULL, error: null }, ...extra });
    go(); await pickAndLock();
    await screen.findByTestId('been-question');
  };
  const yes = () => screen.getByRole('button', { name: 'Yes, first time' });
  const no = () => screen.getByRole('button', { name: /No, I’ve been before/ });

  it('switch off -> the old tick sheet, no question', async () => {
    setup({ raffle_win_claim_link_v1: claim([N1]), my_dancer_edit_v1: { data: FULL, error: null } });
    go(); await pickAndLock();
    expect(await screen.findByRole('checkbox')).toBeTruthy();
    expect(screen.getByRole('button', { name: /confirm and get my QR/i })).toBeTruthy();
    expect(screen.queryByTestId('been-question')).toBeNull();
  });

  describe('switch on', () => {
    beforeEach(() => { h.been = true; });

    it('question: heading falls back without an organiser name, no tick box, neither answer pre-selected', async () => {
      await open({});
      expect(screen.getByRole('heading', { name: 'Been to this event before?' })).toBeTruthy();
      expect(screen.getByText('This night is only for new people.')).toBeTruthy();
      expect(screen.queryByRole('checkbox')).toBeNull();
      expect(yes().className).toBe(no().className);
    });
    it('heading names the organiser when known', async () => {
      await open({}, [{ ...N1, organiser_name: 'Bachazouk' }]);
      expect(screen.getByRole('heading', { name: 'Is this your first time at a Bachazouk event?' })).toBeTruthy();
    });
    it('first time -> lock with p_never_been true, share step, no mark RPC', async () => {
      await open({ raffle_win_lock_v2: LOCK_OK });
      fireEvent.click(yes());
      await waitFor(() => expect(calls('raffle_win_lock_v2')).toHaveLength(1));
      expect(calls('raffle_win_lock_v2')[0][1]).toEqual(expect.objectContaining({ p_never_been: true, p_occurrence_id: 'o1' }));
      expect(calls(MARK)).toHaveLength(0);
      await waitFor(() => expect(screen.queryByTestId('been-question')).toBeNull());
    });
    it('been before, one organiser -> mark with null ids, night gone, thanks line, not locked', async () => {
      await open({ [MARK]: { data: { ok: true, win_id: 'w1', marked: [{ organiser_id: 'g1', name: 'X' }], added: ['g1'] }, error: null } });
      fireEvent.click(no());
      expect(await screen.findByText('Thanks, pick another night.')).toBeTruthy();
      expect(calls(MARK)[0][1]).toEqual({ p_win_id: 'w1', p_occurrence_id: 'o1', p_organiser_ids: null });
      expect(screen.queryByRole('button', { name: /Friday Bachata/ })).toBeNull();
      expect(screen.getByRole('button', { name: /Saturday Sensual/ })).toBeTruthy();
      expect(calls('raffle_win_lock_v2')).toHaveLength(0);
    });
    it('been before on the last night -> none step', async () => {
      await open({ [MARK]: { data: { ok: true }, error: null } }, [N1]);
      fireEvent.click(no());
      expect(await screen.findByTestId('win-status-none')).toBeTruthy();
    });
    it('two organisers -> tick list, Done disabled until a tick, sends only ticked ids', async () => {
      await open({ [MARK]: sequence(TWO, { data: { ok: true }, error: null }) });
      fireEvent.click(no());
      await screen.findByTestId('been-which');
      const done = screen.getByRole('button', { name: 'Done' });
      expect(screen.getAllByRole('checkbox').map((c) => c.getAttribute('aria-checked'))).toEqual(['false', 'false']);
      expect(done.getAttribute('aria-disabled')).toBe('true');
      fireEvent.click(done);
      expect(calls(MARK)).toHaveLength(1);
      fireEvent.click(screen.getByRole('checkbox', { name: /London Loves Bachata/ }));
      expect(done.getAttribute('aria-disabled')).toBe('false');
      fireEvent.click(done);
      expect(await screen.findByText('Thanks, pick another night.')).toBeTruthy();
      expect(calls(MARK)[1][1]).toEqual(expect.objectContaining({ p_organiser_ids: ['g2'] }));
    });
    it('Back from the tick list sends nothing and keeps the chosen night', async () => {
      await open({ [MARK]: TWO });
      fireEvent.click(no());
      await screen.findByTestId('been-which');
      fireEvent.click(screen.getByRole('checkbox', { name: /Mambo City/ }));
      fireEvent.click(screen.getByRole('button', { name: 'Back to dates' }));
      expect(await screen.findByRole('button', { name: /Friday Bachata/ })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Lock this night' }).getAttribute('aria-disabled')).not.toBe('true');
      expect(calls(MARK)).toHaveLength(1);
    });
    it('RPC error -> stays on the sheet, retry line, both buttons usable', async () => {
      await open({ [MARK]: sequence({ data: null, error: { message: 'x' } }, { data: { ok: false, reason: 'no_phone' }, error: null }) });
      fireEvent.click(no());
      expect(await screen.findByText(/Couldn’t save, try again/)).toBeTruthy();
      expect(yes().getAttribute('aria-disabled')).toBe('false');
      expect(no().getAttribute('aria-disabled')).toBe('false');
      fireEvent.click(no());
      await waitFor(() => expect(calls(MARK)).toHaveLength(2));
      expect(await screen.findByTestId('been-retry')).toBeTruthy();
    });
    it('thrown RPC -> retry line', async () => {
      await open({ [MARK]: () => { throw new Error('net'); } });
      fireEvent.click(no());
      expect(await screen.findByTestId('been-retry')).toBeTruthy();
    });
    it('double tap sends one call (either answer)', async () => {
      let release: (v: unknown) => void = () => {};
      await open({ [MARK]: () => new Promise((r) => { release = r; }) });
      fireEvent.click(no()); fireEvent.click(no()); fireEvent.click(yes());
      expect(calls(MARK)).toHaveLength(1);
      expect(calls('raffle_win_lock_v2')).toHaveLength(0);
      expect(yes().getAttribute('aria-disabled')).toBe('true');
      release({ data: { ok: true }, error: null });
      expect(await screen.findByText('Thanks, pick another night.')).toBeTruthy();
    });
    it.each(['not_claimable', 'not_found'])('%s -> cancel screen', async (reason) => {
      await open({ [MARK]: { data: { ok: false, reason }, error: null } });
      fireEvent.click(no());
      expect(await screen.findByTestId('win-status-cancel')).toBeTruthy();
    });
    it('night_not_open -> night dropped, night-not-open banner', async () => {
      await open({ [MARK]: { data: { ok: false, reason: 'night_not_open' }, error: null } });
      fireEvent.click(no());
      expect(await screen.findByTestId('pick-banner')).toBeTruthy();
      expect(screen.queryByRole('button', { name: /Friday Bachata/ })).toBeNull();
    });
    it('no_organisers -> night dropped, back to pick, same path as night_not_open', async () => {
      await open({ [MARK]: { data: { ok: false, reason: 'no_organisers' }, error: null } });
      fireEvent.click(no());
      expect(await screen.findByTestId('pick-banner')).toBeTruthy();
      expect(screen.queryByRole('button', { name: /Friday Bachata/ })).toBeNull();
      expect(screen.getByRole('button', { name: /Saturday Sensual/ })).toBeTruthy();
      expect(screen.queryByTestId('been-retry')).toBeNull();
    });
    it('no_phone -> keeps the night and the retry line', async () => {
      await open({ [MARK]: { data: { ok: false, reason: 'no_phone' }, error: null } });
      fireEvent.click(no());
      expect(await screen.findByTestId('been-retry')).toBeTruthy();
      expect(screen.getByTestId('been-question')).toBeTruthy();
    });
    it('sign-in return (raffle_win_from_auth) -> pick, then her night opens the question', async () => {
      sessionStorage.setItem('raffle_win_from_auth', '1');
      setup({ raffle_win_claim_link_v1: claim([N1, N2]), my_dancer_edit_v1: { data: FULL, error: null } });
      go();
      fireEvent.click(await screen.findByRole('button', { name: /Friday Bachata/ }));
      fireEvent.click(await screen.findByRole('button', { name: 'Lock this night' }));
      expect(await screen.findByTestId('been-question')).toBeTruthy();
      expect(sessionStorage.getItem('raffle_win_from_auth')).toBeNull();
    });
    it('needs_tick false -> no question, straight to confirm', async () => {
      setup({ raffle_win_claim_link_v1: claim([{ ...N1, needs_tick: false }]), my_dancer_edit_v1: { data: FULL, error: null } });
      go(); await pickAndLock();
      expect(await screen.findByRole('button', { name: /confirm/i })).toBeTruthy();
      expect(screen.queryByTestId('been-question')).toBeNull();
    });
  });
});

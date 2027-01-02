// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
  DEBOUNCE_MS, GENERIC_FAILURE, outcomeCopy, parseNameMatches, parseOnboardError, parseOnboardResult, refusalView, shouldSearchMatches,
} from '../selfSignupModel';
import type { ProfileCompletionStatus, ProfileField } from '@/lib/profileCompletion';

const onboard = vi.fn();
const flag = vi.fn();
vi.mock('../selfSignupApi', () => ({
  fetchFlagOn: () => flag(),
  fetchNameMatches: vi.fn(async () => [{ organiserId: 'org1', displayName: 'Salsa Club', city: 'London', claimed: false, emailMatch: true }]),
  onboardOrganiser: (...a: unknown[]) => onboard(...a),
}));
const auth = vi.hoisted(() => ({ value: { user: { id: 'u1', email: 'a@b.co' } as unknown, authStatus: 'ready' } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth.value }));
const completion = vi.hoisted(() => ({ status: 'complete' as string, missing: [] as string[] }));
const refetchMock = vi.hoisted(() => vi.fn());
// An existing account: the server does not ask it to finish first (must_finish has its own tests).
vi.mock('@/modules/setup-profile/useMoreQuestions', async (original) => ({ ...(await original<object>()), useMustFinish: () => ({ mustFinish: false, left: false, waiting: false }) }));
vi.mock('@/hooks/useProfileCompletion', () => ({
  useProfileCompletion: () => ({ status: completion.status, missing: completion.missing, profileId: 'p1', refetch: refetchMock }),
}));
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a) } }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/lib/breadcrumbs', () => ({ buildBreadcrumbs: () => [] }));
vi.mock('@/modules/organiser/shared/components/EmailCodeProof', () => ({ EmailCodeProof: () => null }));
vi.mock('@/modules/organiser/claim-link/AboutYouScreen', () => ({ default: () => null }));
vi.mock('@/modules/organiser/home/onboarding/citySearch', () => ({ searchCities: vi.fn(async () => [{ id: 'c1', label: 'London, UK' }]) }));
vi.mock('@/pages/NotFound', () => ({ default: () => <div>not found</div> }));

describe('model', () => {
  it('debounce gating needs 2+ letters and a city', () => {
    expect(DEBOUNCE_MS).toBe(350);
    expect(shouldSearchMatches('a', 'c')).toBe(false);
    expect(shouldSearchMatches(' a ', 'c')).toBe(false);
    expect(shouldSearchMatches('ab', null)).toBe(false);
    expect(shouldSearchMatches('ab', 'c')).toBe(true);
  });
  it('matches: ok:false and junk show nothing; only safe fields kept', () => {
    expect(parseNameMatches({ ok: false, reason: 'flag_off' })).toEqual([]);
    expect(parseNameMatches(null)).toEqual([]);
    const [m] = parseNameMatches({ ok: true, items: [{ organiser_id: 'o', display_name: 'X', city: 'L', claimed: true, email_match: true, email: 'secret' }] });
    expect(m).toEqual({ organiserId: 'o', displayName: 'X', city: 'L', claimed: true, emailMatch: true });
  });
  it('outcome copy', () => {
    expect(outcomeCopy('claimed', 'X')).toBe('X is yours.');
    expect(outcomeCopy('created_claim_waiting', 'X')).toBe('Your page is live. The team is checking your claim of X; keep going.');
    expect(outcomeCopy('created', 'X')).toBe('Your page is live.');
  });
  it('parses onboard results', () => {
    expect(parseOnboardResult({ ok: true, outcome: 'created', organiser_id: 'o', slug: 's', display_name: 'X' })).toMatchObject({ kind: 'success', outcome: 'created' });
    expect(parseOnboardResult({ ok: false, reason: 'name_taken' })).toEqual({ kind: 'refused', reason: 'name_taken' });
    expect(parseOnboardResult({ ok: true, outcome: 'weird', organiser_id: 'o' })).toEqual({ kind: 'failed' });
    expect(parseOnboardResult(undefined)).toEqual({ kind: 'failed' });
  });
  it('refusal mapping', () => {
    expect(refusalView('flag_off').action).toBe('not_found');
    expect(refusalView('email_not_proven').action).toBe('back_to_email');
    expect(refusalView('name_taken').message).toBe('That name is taken in this city. Try adding a word.');
    expect(refusalView('already_owns_page').action).toBe('own_page');
    for (const r of ['limit_reached', 'suspended', 'not_live', 'page_already_owned', 'page_already_member', 'claim_target_not_found', 'not_publishable', 'city_not_found', 'name_or_city_missing', 'name_invalid']) {
      const v = refusalView(r);
      expect(v.action).toBe('back');
      expect(v.message).not.toContain(r);
      expect(v.message.length).toBeGreaterThan(0);
    }
    expect(refusalView('something_new')).toEqual({ action: 'retry', message: GENERIC_FAILURE });
  });
  it('profile_incomplete is the Finish refusal, as ok:false or as an rpc error; other errors stay generic', () => {
    expect(refusalView('profile_incomplete')).toEqual({ action: 'finish_profile', message: '' });
    expect(parseOnboardResult({ ok: false, reason: 'profile_incomplete' })).toEqual({ kind: 'refused', reason: 'profile_incomplete' });
    expect(parseOnboardError('ERROR: profile_incomplete')).toEqual({ kind: 'refused', reason: 'profile_incomplete' });
    expect(parseOnboardError('JWT expired')).toEqual({ kind: 'signed_out' });
    expect(parseOnboardError('not_authenticated')).toEqual({ kind: 'signed_out' });
    expect(parseOnboardError('deadlock detected')).toEqual({ kind: 'failed' });
  });
});

describe('api onboardOrganiser (real module, rpc mocked)', () => {
  beforeEach(() => rpc.mockReset());
  it.each([
    ['ok:false profile_incomplete', { data: { ok: false, reason: 'profile_incomplete' }, error: null }, { kind: 'refused', reason: 'profile_incomplete' }],
    ['rpc error profile_incomplete', { data: null, error: { message: 'profile_incomplete' } }, { kind: 'refused', reason: 'profile_incomplete' }],
    ['unrelated rpc error', { data: null, error: { message: 'boom' } }, { kind: 'failed' }],
  ])('%s', async (_n, reply, want) => {
    rpc.mockResolvedValue(reply);
    const api = await vi.importActual<typeof import('../selfSignupApi')>('../selfSignupApi');
    expect(await api.onboardOrganiser('Latin Nights', 'c1', null)).toEqual(want);
  });
});

describe('page', () => {
  afterEach(() => cleanup());
  beforeEach(async () => {
    (await import('../SelfSignupPage')).resetStartOrganiserGate();
    auth.value = { user: { id: 'u1', email: 'a@b.co' }, authStatus: 'ready' };
    completion.status = 'complete';
    completion.missing = [];
    refetchMock.mockReset();
    refetchMock.mockResolvedValue({ status: 'complete', missing: [], profileId: 'p1' });
    flag.mockReset();
    flag.mockResolvedValue(true);
    onboard.mockReset();
    onboard.mockResolvedValue({ kind: 'success', outcome: 'claimed', organiserId: 'org1', slug: 's', displayName: 'Salsa Club' });
  });

  async function fill() {
    const { default: Page } = await import('../SelfSignupPage');
    const { MemoryRouter } = await import('react-router-dom');
    render(<MemoryRouter><Page /></MemoryRouter>);
    fireEvent.change(await screen.findByTestId('signup-name'), { target: { value: 'Salsa Club' } });
    fireEvent.change(screen.getByTestId('signup-city'), { target: { value: 'Lon' } });
    fireEvent.click(await screen.findByTestId('signup-city-option'));
    await screen.findByTestId('signup-match-card');
  }

  async function mountAt(path = '/start-organiser') {
    const { default: Page } = await import('../SelfSignupPage');
    const { MemoryRouter, Routes, Route, useLocation } = await import('react-router-dom');
    const Finish = () => { const l = useLocation(); return <div data-testid="finish-screen">{l.pathname}{l.search}</div>; };
    return render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/start-organiser" element={<Page />} />
          <Route path="/finish-profile" element={<Finish />} />
        </Routes>
      </MemoryRouter>,
    );
  }

  it.each([
    ['no_profile', ['first_name', 'based_city_id', 'dance_role', 'avatar_url']],
    ['incomplete', ['avatar_url']],
    ['error', []],
  ] as [ProfileCompletionStatus, ProfileField[]][])('signed in, %s: sent to Finish before the who step', async (status, missing) => {
    completion.status = status;
    completion.missing = missing;
    await mountAt();
    expect((await screen.findByTestId('finish-screen')).textContent).toBe('/finish-profile?returnTo=%2Fstart-organiser');
    expect(screen.queryByTestId('signup-name')).toBeNull();
  });

  it('flag off stays NotFound even with no profile (no hop to Finish)', async () => {
    flag.mockResolvedValue(false);
    completion.status = 'no_profile';
    await mountAt();
    expect(await screen.findByText('not found')).toBeTruthy();
    expect(screen.queryByTestId('finish-screen')).toBeNull();
  });

  it('gate loading shows the checking skeleton', async () => {
    completion.status = 'loading';
    await mountAt();
    expect(await screen.findByTestId('dancer-gate-checking')).toBeTruthy();
    expect(screen.queryByTestId('signup-name')).toBeNull();
  });

  it('signed out: no change, the email step', async () => {
    auth.value = { user: null, authStatus: 'ready' };
    completion.status = 'signed_out';
    await mountAt();
    expect(await screen.findByTestId('signup-email')).toBeTruthy();
    expect(screen.queryByTestId('finish-screen')).toBeNull();
  });

  it('finished profile (admin included): the who step, new label, no step bar', async () => {
    auth.value = { user: { id: 'admin1', email: 'admin@b.co', app_metadata: { role: 'admin' } }, authStatus: 'ready' };
    await mountAt();
    const input = await screen.findByTestId('signup-name');
    expect(input.getAttribute('aria-label')).toBe('What do you call your events?');
    expect(input.getAttribute('placeholder')).toBe('For example: Latin Nights');
    expect(screen.getByText('What do you call your events?')).toBeTruthy();
    expect(screen.queryByText('Organiser name')).toBeNull();
    expect(screen.queryByTestId('signup-profile-done')).toBeNull();
    expect((screen.getByTestId('signup-submit') as HTMLButtonElement).disabled).toBe(true);
  });

  it('back after finishing: "profile is done", no step count', async () => {
    completion.status = 'no_profile';
    const a = await mountAt();
    await screen.findByTestId('finish-screen');
    a.unmount();
    completion.status = 'complete';
    await mountAt();
    expect((await screen.findByTestId('signup-profile-done')).textContent).toBe('Your dancer profile is done.');
    expect(screen.queryByText(/Step \d of \d/)).toBeNull();
  });

  it.each([
    ['ok:false profile_incomplete', { kind: 'refused', reason: 'profile_incomplete' }],
  ])('server refusal %s: the Finish-first screen, never the generic failure', async (_n, res) => {
    onboard.mockResolvedValue(res);
    completion.missing = [];
    await mountAt();
    fireEvent.change(await screen.findByTestId('signup-name'), { target: { value: 'Latin Nights' } });
    fireEvent.change(screen.getByTestId('signup-city'), { target: { value: 'Lon' } });
    fireEvent.click(await screen.findByTestId('signup-city-option'));
    fireEvent.click(screen.getByTestId('signup-submit'));
    fireEvent.click(screen.getByTestId('signup-event-skip'));
    fireEvent.click(screen.getByTestId('signup-social-skip'));
    const s = await screen.findByTestId('signup-finish-first');
    expect(s.textContent).not.toMatch(/Step \d of \d/);
    expect(screen.getByRole('heading').textContent).toBe('Finish your dancer profile first');
    expect(screen.getByTestId('signup-still-to-add').textContent).toBe('First nameCityDance rolePhoto');
    expect(s.textContent).toContain('You will come back here to create your page. You may need to type your details again.');
    expect(screen.queryByText(GENERIC_FAILURE)).toBeNull();
    refetchMock.mockResolvedValue({ status: 'incomplete', missing: ['avatar_url'], profileId: 'p1' });
    fireEvent.click(screen.getByTestId('signup-finish-profile'));
    expect((await screen.findByTestId('finish-screen')).textContent).toBe('/finish-profile?returnTo=%2Fstart-organiser');
  });

  async function refuseWithStaleCompletion() {
    onboard.mockResolvedValue({ kind: 'refused', reason: 'profile_incomplete' });
    await mountAt();
    fireEvent.change(await screen.findByTestId('signup-name'), { target: { value: 'Latin Nights' } });
    fireEvent.change(screen.getByTestId('signup-city'), { target: { value: 'Lon' } });
    fireEvent.click(await screen.findByTestId('signup-city-option'));
    fireEvent.click(screen.getByTestId('signup-submit'));
    fireEvent.click(screen.getByTestId('signup-event-skip'));
    fireEvent.click(screen.getByTestId('signup-social-skip'));
    await screen.findByTestId('signup-finish-first');
  }

  it('stale completion refusal: refetches once, still complete = the refusal screen stays (no redirect)', async () => {
    await refuseWithStaleCompletion();
    fireEvent.click(screen.getByTestId('signup-finish-profile'));
    await waitFor(() => expect(refetchMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect((screen.getByTestId('signup-finish-profile') as HTMLButtonElement).disabled).toBe(false));
    expect(screen.getByTestId('signup-finish-first')).toBeTruthy();
    expect(screen.queryByTestId('finish-screen')).toBeNull();
    expect(screen.queryByTestId('dancer-gate-checking')).toBeNull();
    // A second tap does not refetch again (refetchedOnce) and goes on to Finish.
    fireEvent.click(screen.getByTestId('signup-finish-profile'));
    expect((await screen.findByTestId('finish-screen')).textContent).toBe('/finish-profile?returnTo=%2Fstart-organiser');
    expect(refetchMock).toHaveBeenCalledTimes(1);
  });

  it('stale completion refusal: refetch says incomplete = goes to Finish', async () => {
    await refuseWithStaleCompletion();
    refetchMock.mockResolvedValue({ status: 'incomplete', missing: ['avatar_url'], profileId: 'p1' });
    fireEvent.click(screen.getByTestId('signup-finish-profile'));
    expect((await screen.findByTestId('finish-screen')).textContent).toBe('/finish-profile?returnTo=%2Fstart-organiser');
    expect(refetchMock).toHaveBeenCalledTimes(1);
  });

  it('sign-out clears the sent-to-Finish flag; another user never sees "profile is done"', async () => {
    completion.status = 'no_profile';
    const a = await mountAt();
    await screen.findByTestId('finish-screen');
    a.unmount();
    completion.status = 'complete';
    auth.value = { user: null, authStatus: 'ready' };
    const b = await mountAt();
    await screen.findByTestId('signup-email');
    b.unmount();
    auth.value = { user: { id: 'u1', email: 'a@b.co' }, authStatus: 'ready' };
    await mountAt();
    await screen.findByTestId('signup-name');
    expect(screen.queryByTestId('signup-profile-done')).toBeNull();
  });

  it('the flag is keyed by user id', async () => {
    const gate = await import('../startOrganiserGate');
    gate.resetStartOrganiserGate();
    gate.markSentToFinish('u1');
    expect(gate.wasSentToFinish('u1')).toBe(true);
    expect(gate.wasSentToFinish('u2')).toBe(false);
    expect(gate.wasSentToFinish(null)).toBe(false);
  });

  it('an unrelated failure is still the generic failure with Try again', async () => {
    onboard.mockResolvedValue({ kind: 'failed' });
    await fill();
    fireEvent.click(screen.getByTestId('signup-submit'));
    fireEvent.click(screen.getByTestId('signup-event-skip'));
    fireEvent.click(screen.getByTestId('signup-social-skip'));
    expect((await screen.findByTestId('signup-refusal')).textContent).toBe(GENERIC_FAILURE);
    expect(screen.getByTestId('signup-retry')).toBeTruthy();
  });

  it('double tap on Create my page sends one save', async () => {
    let resolve: (v: unknown) => void = () => {};
    onboard.mockImplementation(() => new Promise((r) => { resolve = r; }));
    await fill();
    fireEvent.click(screen.getByTestId('signup-yes'));
    const create = screen.getByTestId('signup-submit');
    fireEvent.click(create);
    const skip = screen.getByTestId('signup-social-skip');
    // Both taps land before React re-renders the step away: the second hits a LIVE button, so only the inFlight guard stops it.
    act(() => { skip.click(); skip.click(); });
    resolve({ kind: 'success', outcome: 'claimed', organiserId: 'org1', slug: 's', displayName: 'Salsa Club' });
    await screen.findByTestId('signup-outcome');
    expect(onboard).toHaveBeenCalledTimes(1);
  });

  it('flag off = NotFound; flag on = email step', async () => {
    const { default: Page } = await import('../SelfSignupPage');
    const { MemoryRouter } = await import('react-router-dom');
    flag.mockResolvedValue(false);
    const a = render(<MemoryRouter><Page /></MemoryRouter>);
    expect(await screen.findByText('not found')).toBeTruthy();
    expect(screen.queryByTestId('signup-step')).toBeNull();
    a.unmount();
    flag.mockResolvedValue(true);
    render(<MemoryRouter><Page /></MemoryRouter>);
    expect(await screen.findByTestId('signup-step')).toBeTruthy();
  });

  it('card shows; submit passes the claim target only after Yes', async () => {
    await fill();
    expect(screen.getByText(/Its contact email matches yours\./)).toBeTruthy();
    fireEvent.click(screen.getByTestId('signup-yes'));
    fireEvent.click(screen.getByTestId('signup-submit'));
    fireEvent.click(screen.getByTestId('signup-social-skip'));
    await waitFor(() => expect(onboard).toHaveBeenCalledWith('Salsa Club', 'c1', 'org1', null, null));
  });

  it('No, mine is different clears the claim target', async () => {
    await fill();
    fireEvent.click(screen.getByTestId('signup-yes'));
    fireEvent.click(screen.getByTestId('signup-no'));
    expect(screen.queryByTestId('signup-match-card')).toBeNull();
    fireEvent.click(screen.getByTestId('signup-submit'));
    fireEvent.click(screen.getByTestId('signup-event-skip'));
    fireEvent.click(screen.getByTestId('signup-social-skip'));
    await waitFor(() => expect(onboard).toHaveBeenCalledWith('Salsa Club', 'c1', null, null, null));
  });

  it('without Yes the claim target is null', async () => {
    await fill();
    fireEvent.click(screen.getByTestId('signup-submit'));
    fireEvent.click(screen.getByTestId('signup-event-skip'));
    fireEvent.click(screen.getByTestId('signup-social-skip'));
    await waitFor(() => expect(onboard).toHaveBeenCalledWith('Salsa Club', 'c1', null, null, null));
  });
});

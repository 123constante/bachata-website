// @vitest-environment jsdom
// P563 startOrganiserTerms: the /start-organiser email step shows the clickwrap line and a proven email records it.
import { StrictMode } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  user: null as { id: string; email: string } | null,
  otp: vi.fn(),
  verify: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock('../selfSignupApi', () => ({ fetchFlagOn: async () => true, fetchNameMatches: async () => [], onboardOrganiser: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, authStatus: 'ready' }) }));
// An existing account: the server does not ask it to finish first (must_finish has its own tests).
vi.mock('@/modules/setup-profile/useMoreQuestions', async (original) => ({ ...(await original<object>()), useMustFinish: () => ({ mustFinish: false, left: false, waiting: false }) }));
vi.mock('@/hooks/useProfileCompletion', () => ({
  useProfileCompletion: () => ({ status: h.user ? 'complete' : 'signed_out', missing: [], profileId: h.user ? 'p1' : null, refetch: vi.fn() }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { signInWithOtp: (...a: unknown[]) => h.otp(...a), verifyOtp: (...a: unknown[]) => h.verify(...a) },
    rpc: (...a: unknown[]) => h.rpc(...a),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
  },
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'severalEmails' ? false : Reflect.get(t, k)) }) };
});
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/modules/organiser/home/onboarding/citySearch', () => ({ searchCities: async () => [] }));
vi.mock('@/pages/NotFound', () => ({ default: () => <div>not found</div> }));

const EMAIL = 'Ana@Example.co';
const PROVEN = { id: 'u1', email: 'ana@example.co' };
const CODE = '12345678';
const termsCalls = () => h.rpc.mock.calls.filter(([fn]) => fn === 'accept_terms_v1');

async function mount() {
  const { default: Page, resetStartOrganiserGate } = await import('../SelfSignupPage');
  const { MemoryRouter } = await import('react-router-dom');
  resetStartOrganiserGate();
  return render(<StrictMode><MemoryRouter><Page /></MemoryRouter></StrictMode>);
}
/** Email step: type the address, tap "Email me a code". */
async function sendCode() {
  await mount();
  fireEvent.change(await screen.findByTestId('signup-email'), { target: { value: EMAIL } });
  fireEvent.click(screen.getByTestId('signup-send'));
  await screen.findByTestId('email-code-input');
}
/** Code step: type the code and confirm; a right code signs the person in (verifyOtp resolves no error). */
async function typeCode(code: string, ok: boolean) {
  h.verify.mockImplementation(async () => { if (ok) h.user = PROVEN; return { error: ok ? null : { message: 'Token has expired or is invalid' } }; });
  fireEvent.change(screen.getByTestId('email-code-input'), { target: { value: code } });
  await act(async () => { fireEvent.click(screen.getByTestId('email-code-verify')); });
}

afterEach(() => { cleanup(); localStorage.clear(); vi.useRealTimers(); });
beforeEach(() => {
  h.user = null;
  h.otp.mockReset().mockResolvedValue({ error: null });
  h.verify.mockReset();
  h.rpc.mockReset().mockResolvedValue({ data: null, error: null });
});

describe('the email step shows the consent line', () => {
  it('same words and links as Auth.tsx, above the send button', async () => {
    await mount();
    const line = await screen.findByTestId('auth-consent');
    expect(line.textContent).toBe('By continuing you accept our Terms and Privacy.');
    const [terms, privacy] = Array.from(line.querySelectorAll('a'));
    expect(terms.getAttribute('href')).toBe('/terms');
    expect(privacy.getAttribute('href')).toBe('/privacy');
    expect(terms.getAttribute('target')).toBe('_blank');
  });
});

describe('typed code path', () => {
  it('right code: consent recorded once (terms_privacy), then the who step', async () => {
    await sendCode();
    await typeCode(CODE, true);
    expect(await screen.findByTestId('signup-name')).toBeTruthy();
    expect(termsCalls()).toHaveLength(1);
    expect(termsCalls()[0][1]).toMatchObject({ p_kind: 'terms_privacy' });
  });
  it('wrong code: no consent record, still on the code step', async () => {
    await sendCode();
    await typeCode('87654321', false);
    expect(screen.getByTestId('email-code-input')).toBeTruthy();
    expect(termsCalls()).toHaveLength(0);
  });
  it('the consent save fails: the person still moves on, no error shown', async () => {
    h.rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });
    await sendCode();
    await typeCode(CODE, true);
    expect(await screen.findByTestId('signup-name')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('the consent save throws: the person still moves on', async () => {
    h.rpc.mockRejectedValue(new Error('offline'));
    await sendCode();
    await typeCode(CODE, true);
    expect(await screen.findByTestId('signup-name')).toBeTruthy();
  });
  it('the consent save never answers (timeout): the who step shows at once, not after it', async () => {
    h.rpc.mockImplementation(() => new Promise(() => {}));
    await sendCode();
    await typeCode(CODE, true);
    expect(screen.getByTestId('signup-name')).toBeTruthy();
    expect(termsCalls()).toHaveLength(1);
  });
  it('already accepted (the server answers ok again): no error, moves on', async () => {
    h.rpc.mockResolvedValue({ data: { already: true }, error: null });
    await sendCode();
    await typeCode(CODE, true);
    expect(await screen.findByTestId('signup-name')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('emailed link path (back to /start-organiser signed in)', () => {
  it('the line was shown here to this address: recorded once on return', async () => {
    await sendCode();
    cleanup();
    h.user = PROVEN;
    await mount();
    expect(await screen.findByTestId('signup-name')).toBeTruthy();
    expect(termsCalls()).toHaveLength(1);
    cleanup();
    await mount();
    await screen.findByTestId('signup-name');
    expect(termsCalls()).toHaveLength(1);
  });
  it('a code sent, used 70 minutes later (a resend in between): still recorded', async () => {
    await sendCode();
    cleanup();
    const later = Date.now() + 70 * 60 * 1000;
    vi.spyOn(Date, 'now').mockReturnValue(later);
    h.user = PROVEN;
    await mount();
    await screen.findByTestId('signup-name');
    expect(termsCalls()).toHaveLength(1);
    vi.restoreAllMocks();
  });
  it('another account signed in here first: no record for it, and the mark still records the right address later', async () => {
    await sendCode();
    cleanup();
    h.user = { id: 'u2', email: 'someone@else.co' };
    await mount();
    await screen.findByTestId('signup-name');
    expect(termsCalls()).toHaveLength(0);
    cleanup();
    h.user = PROVEN;
    await mount();
    await screen.findByTestId('signup-name');
    expect(termsCalls()).toHaveLength(1);
  });
  it('signed in on arrival, never saw the line: no record', async () => {
    h.user = PROVEN;
    await mount();
    await screen.findByTestId('signup-name');
    expect(termsCalls()).toHaveLength(0);
  });
  it('the line was shown to a different address: no record', async () => {
    await sendCode();
    cleanup();
    h.user = { id: 'u2', email: 'someone@else.co' };
    await mount();
    await screen.findByTestId('signup-name');
    expect(termsCalls()).toHaveLength(0);
  });
  it('the line was shown more than a day ago: no record', async () => {
    await sendCode();
    cleanup();
    const later = Date.now() + 25 * 60 * 60 * 1000;
    vi.spyOn(Date, 'now').mockReturnValue(later);
    h.user = PROVEN;
    await mount();
    await screen.findByTestId('signup-name');
    expect(termsCalls()).toHaveLength(0);
    vi.restoreAllMocks();
  });
});

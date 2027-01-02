// @vitest-environment jsdom
/**
 * Brief face-photo2-s2d: the organiser sign-up caller holds leaving while the photo block is busy, and the teacher
 * profile check passes allowCouple to the photo block. The teacher and DJ details form: RoleDetails.test.tsx.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  const own: Record<string, () => boolean> = {
    teacherShare: () => false, teacherAdminClaim: () => true,
    switchPillAreas: () => false,
  };
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (typeof k === 'string' && own[k] ? own[k]() : Reflect.get(t, k)) }) };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', email: 'me@x.example' }, authStatus: 'ready' }) }));
// The photo block stand-in: says busy/idle on tap and shows whether its caller asked for the couple option.
vi.mock('@/components/profile/AvatarUpload', () => ({
  AvatarUpload: ({ onBusyChange, allowCouple }: { onBusyChange?: (b: boolean) => void; allowCouple?: boolean }) => (
    <div data-testid="stub-photo" data-couple={String(!!allowCouple)}>
      <button type="button" onClick={() => onBusyChange?.(true)} data-testid="stub-busy">Pick another photo</button>
      <button type="button" onClick={() => onBusyChange?.(false)} data-testid="stub-idle">Check done</button>
    </div>
  ),
}));
// Teacher profile check.
// startOrganiserGate: the organiser sign-up only opens on a finished dancer profile, so its helper sets 'complete'.
const pc = vi.hoisted(() => ({ status: 'incomplete' }));
afterEach(() => { pc.status = 'incomplete'; });
// An existing account: the server does not ask it to finish first (must_finish has its own tests).
vi.mock('@/modules/setup-profile/useMoreQuestions', async (original) => ({ ...(await original<object>()), useMustFinish: () => ({ mustFinish: false, left: false, waiting: false }) }));
vi.mock('@/hooks/useProfileCompletion', () => ({
  useProfileCompletion: () => ({ status: pc.status, missing: ['avatar_url'], profileId: 'p1', refetch: vi.fn() }),
}));
// Organiser self sign-up.
vi.mock('@/modules/organiser/self-signup/selfSignupApi', () => ({
  fetchFlagOn: async () => true,
  fetchNameMatches: vi.fn(async () => []),
  onboardOrganiser: async () => ({ kind: 'success', outcome: 'created', organiserId: 'org1', slug: 's', displayName: 'Salsa Club' }),
}));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/modules/organiser/shared/components/EmailCodeProof', () => ({ EmailCodeProof: () => null }));
vi.mock('@/modules/organiser/home/onboarding/citySearch', () => ({ searchCities: vi.fn(async () => [{ id: 'c1', label: 'London, UK' }]) }));
vi.mock('@/modules/organiser/claim-link/AboutYouScreen', () => ({
  default: ({ onBusyChange }: { onBusyChange?: (b: boolean) => void }) => (
    <>
      <button type="button" onClick={() => onBusyChange?.(true)} data-testid="about-busy">busy</button>
      <button type="button" onClick={() => onBusyChange?.(false)} data-testid="about-idle">idle</button>
    </>
  ),
}));

import { TeacherAreaWithCheck } from '../teacherProfileCheck/TeacherProfileCheck';
import SelfSignupPage from '@/modules/organiser/self-signup/SelfSignupPage';

const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const signupAboutStep = async () => {
  pc.status = 'complete';
  render(<MemoryRouter><SelfSignupPage /></MemoryRouter>);
  fireEvent.change(await screen.findByTestId('signup-name'), { target: { value: 'Salsa Club' } });
  fireEvent.change(screen.getByTestId('signup-city'), { target: { value: 'Lon' } });
  fireEvent.click(await screen.findByTestId('signup-city-option'));
  fireEvent.click(screen.getByTestId('signup-submit'));
  fireEvent.click(await screen.findByTestId('signup-event-skip'));
  fireEvent.click(await screen.findByTestId('signup-social-skip'));
  fireEvent.click(await screen.findByTestId('signup-continue'));
  await screen.findByTestId('about-busy');
};

afterEach(cleanup);

describe('leaving waits while the photo is busy', () => {
  it('organiser sign-up: Save later is held while the About-you photo is busy', async () => {
    await signupAboutStep();
    fireEvent.click(screen.getByTestId('about-busy'));
    expect(screen.getByTestId('signup-save-later').getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(screen.getByTestId('about-idle'));
    expect(screen.getByTestId('signup-save-later').hasAttribute('aria-disabled')).toBe(false);
  });
});

describe('allowCouple: the teacher screen asks for the couple option', () => {
  it('teacher profile check', async () => {
    render(
      <QueryClientProvider client={qc()}>
        <MemoryRouter><TeacherAreaWithCheck><p>area</p></TeacherAreaWithCheck></MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('stub-photo').getAttribute('data-couple')).toBe('true'));
  });
});

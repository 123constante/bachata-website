// @vitest-environment jsdom
/**
 * Brief face-photo2-s2d: with ONLY flags.facePhoto2 on (facePhoto off), the teacher and organiser sign-up callers hold
 * leaving while the photo block is busy, exactly as facePhoto does; both teacher screens pass allowCouple to the photo
 * block; with both flags off nothing is held.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const w = vi.hoisted(() => ({ facePhoto: false, facePhoto2: true }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  const own: Record<string, () => boolean> = {
    facePhoto: () => w.facePhoto, facePhoto2: () => w.facePhoto2, teacherShare: () => false, teacherAdminClaim: () => true,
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
// Teacher area (RoleAreaPage + FinishYourPage).
vi.mock('@/modules/organiser/wizard/dancerApi', async (orig) => ({
  ...(await orig<typeof import('@/modules/organiser/wizard/dancerApi')>()),
  fetchWizardDancer: async () => ({ other_roles: [], bio: 'I teach', whatsapp: null, show_whatsapp_publicly: false, avatar_url: null, based_city_id: null }),
  saveWizardDancer: async (d: Record<string, unknown>) => d,
  afterDancerSave: () => undefined,
}));
vi.mock('@/modules/areas/shared/areaApi', async (orig) => ({
  ...(await orig<typeof import('@/modules/areas/shared/areaApi')>()),
  fetchMyRoleDetails: async () => ({ role: 'teacher', personId: 'p1', details: {} }),
  fetchMyLineup: async () => [{ seriesId: 's1', eventName: 'Salsa Night', slug: 'salsa-night', date: '2099-01-02', sessionTitle: null }],
}));
vi.mock('@/modules/areas/home/rolesApi', async (orig) => ({
  ...(await orig<typeof import('@/modules/areas/home/rolesApi')>()),
  fetchMyRoles: async () => [{ role: 'teacher', active: true, complete: false }],
}));
vi.mock('@/modules/organiser/shared/profileProgress', async (orig) => ({
  ...(await orig<typeof import('@/modules/organiser/shared/profileProgress')>()),
  useProfileProgress: () => ({ status: 'success', data: { steps: [] } }),
}));
// Teacher profile check.
// startOrganiserGate: the organiser sign-up only opens on a finished dancer profile, so its helper sets 'complete'.
const pc = vi.hoisted(() => ({ status: 'incomplete' }));
afterEach(() => { pc.status = 'incomplete'; });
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

import { RoleAreaPage } from '../shared/RoleAreaPage';
import { TeacherAreaWithCheck } from '../teacherProfileCheck/TeacherProfileCheck';
import SelfSignupPage from '@/modules/organiser/self-signup/SelfSignupPage';

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const off = (el: HTMLElement) => (el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true';
const PATHS = { profile: '/account/t/edit', back: '/account', blocked: { dancerProfile: '/account', signIn: '/login' } };

const teacherPhotoStep = async () => {
  render(
    <QueryClientProvider client={qc()}>
      <MemoryRouter initialEntries={['/account/t']}>
        <Routes>
          <Route path="/account/t" element={<RoleAreaPage role="teacher" paths={PATHS} />} />
          <Route path="*" element={<p data-testid="left">left</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await flush();
  await flush();
  fireEvent.click(await screen.findByTestId('finish-open'));
  fireEvent.click(await screen.findByTestId('finish-about-next'));
  await screen.findByTestId('finish-photo');
};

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

beforeEach(() => {
  w.facePhoto = false;
  w.facePhoto2 = true;
});
afterEach(cleanup);

describe('only facePhoto2 on: leaving waits while the photo is busy', () => {
  it.each([['edit-details'], ['lineup-row'], ['finish-back']])('teacher area: %s is held, then free once idle', async (id) => {
    await teacherPhotoStep();
    fireEvent.click(screen.getByTestId('stub-busy'));
    expect(off(screen.getByTestId(id))).toBe(true);
    fireEvent.click(screen.getByTestId(id));
    await flush();
    expect(screen.queryByTestId('left')).toBeNull();
    expect(screen.getByTestId('finish-photo')).toBeTruthy();
    fireEvent.click(screen.getByTestId('stub-idle'));
    expect(off(screen.getByTestId(id))).toBe(false);
  });

  it('organiser sign-up: Save later is held while the About-you photo is busy', async () => {
    await signupAboutStep();
    fireEvent.click(screen.getByTestId('about-busy'));
    expect(screen.getByTestId('signup-save-later').getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(screen.getByTestId('about-idle'));
    expect(screen.getByTestId('signup-save-later').hasAttribute('aria-disabled')).toBe(false);
  });
});

describe('both flags off: nothing is held (as main)', () => {
  beforeEach(() => { w.facePhoto2 = false; });
  it.each([['edit-details'], ['lineup-row'], ['finish-back']])('teacher area: %s stays live', async (id) => {
    await teacherPhotoStep();
    fireEvent.click(screen.getByTestId('stub-busy'));
    expect(off(screen.getByTestId(id))).toBe(false);
  });
  it('organiser sign-up: Save later stays live', async () => {
    await signupAboutStep();
    fireEvent.click(screen.getByTestId('about-busy'));
    expect(screen.getByTestId('signup-save-later').hasAttribute('aria-disabled')).toBe(false);
  });
});

describe('allowCouple: both teacher screens ask for the couple option', () => {
  it('Finish your page', async () => {
    await teacherPhotoStep();
    expect(screen.getByTestId('stub-photo').getAttribute('data-couple')).toBe('true');
  });
  it('teacher profile check', async () => {
    render(
      <QueryClientProvider client={qc()}>
        <MemoryRouter><TeacherAreaWithCheck><p>area</p></TeacherAreaWithCheck></MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('stub-photo').getAttribute('data-couple')).toBe('true'));
  });
});

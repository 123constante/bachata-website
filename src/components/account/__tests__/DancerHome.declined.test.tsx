// @vitest-environment jsdom
// N1 (review 3574): with the front door on, a declined access request still shows its answer on the dancer home.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { MyAccessRequest } from '@/modules/organiser/shared/selfServeApi';

const h = vi.hoisted(() => ({ door: true }));

vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: { ...m.flags, get organiserDoor() { return h.door; } } };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' }, authStatus: 'ready', isLoading: false, signOut: vi.fn() }) }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london' }) }));
vi.mock('@/hooks/useProfileCompletion', () => ({
  useProfileCompletion: () => ({ status: 'complete', missing: [], profileId: null, refetch: () => {} }),
}));
vi.mock('@/hooks/useMyDancerSummary', () => ({
  useMyDancerSummary: () => ({ data: null, isLoading: false, isError: false, isPending: false, isPaused: false, isSuccess: true, refetch: vi.fn() }),
}));
vi.mock('@/hooks/useMyProfileVisibility', () => ({ useMyProfileVisibility: () => ({ status: 'visible', refetch: vi.fn() }) }));
vi.mock('@/modules/areas/home/AccountAreasRow', () => ({ AccountAreasRow: () => null }));
vi.mock('../HideSurnameCard', () => ({ HideSurnameCard: () => null }));
vi.mock('../OrganiserOnboardingPanel', () => ({ default: () => null }));

import { DancerHome, type DancerHomeProps } from '../DancerHome';

const DAY = 86_400_000;
const request = (status: MyAccessRequest['status'], daysAgo = 1): MyAccessRequest => ({
  requestId: `r-${status}`,
  organiserId: `o-${status}`,
  organiserName: 'Ritmo',
  status,
  createdAt: new Date(Date.now() - daysAgo * DAY).toISOString(),
  resolvedAt: status === 'open' ? null : new Date(Date.now() - daysAgo * DAY).toISOString(),
  decisionNote: status === 'declined' ? 'Not this time' : null,
}) as MyAccessRequest;

const mount = (requests: MyAccessRequest[], section: DancerHomeProps['organiserSection'] = 'onboarding', failed = false) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/account']}>
        <DancerHome organiserSection={section} organiserCheckFailed={failed} requests={requests} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('DancerHome declined answer', () => {
  afterEach(() => { cleanup(); h.door = true; });

  it('door on: a declined request shows the card beside the door link', () => {
    mount([request('declined')]);
    expect(screen.getByTestId('onboarding-declined-row').textContent).toContain('Ritmo said no on');
    expect(screen.getByTestId('onboarding-declined').textContent).toContain('Not this time');
    expect(screen.getByTestId('declined-ask-again').textContent).toContain('ask to join a different page');
    expect(screen.getByTestId('dancer-home-organise-door')).toBeTruthy();
  });

  it.each([
    ['no requests', []],
    ['an open request only', [request('open')]],
  ])('door on: %s shows no card', (_n, requests) => {
    mount(requests);
    expect(screen.getByTestId('dancer-home-organise-door')).toBeTruthy();
    expect(screen.queryByTestId('onboarding-declined')).toBeNull();
  });

  it.each([
    ['organiser check failed', 'onboarding', true],
    ['an organiser', 'link', false],
    ['not known yet', 'hidden', false],
  ] as const)('door on, %s: no card', (_n, section, failed) => {
    mount([request('declined')], section, failed);
    expect(screen.queryByTestId('onboarding-declined')).toBeNull();
  });

  it('door off: no extra card', () => {
    h.door = false;
    mount([request('declined')]);
    expect(screen.getByTestId('dancer-home-organise-toggle')).toBeTruthy();
    expect(screen.queryByTestId('onboarding-declined')).toBeNull();
  });
});

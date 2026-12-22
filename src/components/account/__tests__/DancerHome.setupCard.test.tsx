// @vitest-environment jsdom
// P499: the no-dancer-profile state of the dancer home offers set-up, to dancers only.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({ status: 'no_profile' }));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' }, authStatus: 'ready', isLoading: false, signOut: vi.fn() }) }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london' }) }));
vi.mock('@/hooks/useProfileCompletion', () => ({
  useProfileCompletion: () => ({ status: h.status, missing: h.status === 'incomplete' ? ['first_name'] : [], profileId: null, refetch: () => {} }),
}));
vi.mock('@/hooks/useMyDancerSummary', () => ({
  useMyDancerSummary: () => ({ data: null, isLoading: false, isError: false, isPending: false, isPaused: false, isSuccess: true, refetch: vi.fn() }),
}));
vi.mock('@/hooks/useMyProfileVisibility', () => ({ useMyProfileVisibility: () => ({ status: 'visible', refetch: vi.fn() }) }));
vi.mock('@/modules/areas/home/AccountAreasRow', () => ({ AccountAreasRow: () => null }));
vi.mock('../HideSurnameCard', () => ({ HideSurnameCard: () => null }));
vi.mock('../OrganiserOnboardingPanel', () => ({ default: () => null }));

import { DancerHome, type DancerHomeProps } from '../DancerHome';

const mount = (organiserSection: DancerHomeProps['organiserSection'], organiserCheckFailed = false) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/account']}>
        <DancerHome organiserSection={organiserSection} organiserCheckFailed={organiserCheckFailed} requests={[]} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('DancerHome set-up card', () => {
  afterEach(() => { cleanup(); h.status = 'no_profile'; });

  it('a dancer with no profile gets the card, back to this page, and no WhatsApp', () => {
    mount('onboarding');
    expect(screen.getByTestId('setup-prompt-go').getAttribute('href')).toBe('/finish-profile?returnTo=%2Faccount');
    expect(screen.queryByRole('link', { name: /whatsapp/i })).toBeNull();
  });

  it.each([
    ['organiser', 'link', false],
    ['organiser not known yet', 'hidden', false],
    ['organiser check failed', 'onboarding', true],
  ] as const)('%s: keeps the message-us block', (_n, section, failed) => {
    mount(section, failed);
    expect(screen.queryByTestId('setup-prompt-card')).toBeNull();
    expect(screen.getByRole('link', { name: /whatsapp/i })).toBeTruthy();
  });

  it.each(['loading', 'signed_out', 'complete', 'incomplete', 'error'])('%s: no card', (status) => {
    h.status = status;
    mount('onboarding');
    expect(screen.queryByTestId('setup-prompt-card')).toBeNull();
  });
});

// @vitest-environment jsdom
/** P1030: Back on "Move the photo" (on screen or the phone's) goes back to picking a photo, not to the question before. */
import { useEffect, useState, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';

vi.hoisted(() => vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true'));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? true : Reflect.get(t, k)) }) };
});
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: async () => ({ data: { roles: ['dancer'], missing: [], values: {} }, error: null }) }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));
// The real uploader needs a picture decoder: this one only says which step it is on.
vi.mock('@/components/profile/FaceUploader', async (orig) => ({
  ...(await orig<object>()),
  FaceUploader: ({ frame, onStage }: { frame: (content: ReactNode, actions: ReactNode) => ReactNode; onStage: (stage: string) => void }) => {
    const [stage, setStage] = useState('idle');
    useEffect(() => { onStage(stage); }, [stage]);
    return <>{frame(<button type="button" data-testid="stub-photo" onClick={() => setStage('move')}>{stage}</button>, null)}</>;
  },
}));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';

const UID = 'u-photo-back';
const NO_PHOTO: Partial<MyDancerEdit> = { first_name: 'Ana', based_city_id: CITY_LONDON.id, city_name: 'London', dance_role: 'Follower', avatar_url: null, buyer_roles: ['dancer'], nationality: 'GB' };
const pickPhoto = async () => {
  localStorage.setItem(`poster_in_flow_v1:${UID}`, '1');
  renderInShell({ path: '/app/welcome', auth: { id: UID, created_at: new Date().toISOString() }, backend: { shape: 'emptyStub', profile: makeProfile(NO_PHOTO) } });
  fireEvent.click(await screen.findByTestId('stub-photo'));
  expect(screen.getByTestId('stub-photo').textContent).toBe('move');
};
const onPicker = () => {
  expect(screen.getByTestId('onboarding-photo')).toBeTruthy();
  expect(screen.getByTestId('stub-photo').textContent).toBe('idle');
};

afterEach(() => {
  cleanup();
  resetShell();
  localStorage.clear();
  sessionStorage.clear();
});

describe('Back on Move the photo', () => {
  it('the screen button goes back to picking a photo', async () => {
    await pickPhoto();
    fireEvent.click(screen.getByTestId('onboarding-back'));
    onPicker();
  });

  it('the phone button does the same', async () => {
    await pickPhoto();
    window.history.replaceState(null, '');
    act(() => { window.dispatchEvent(new PopStateEvent('popstate')); });
    onPicker();
  });
});

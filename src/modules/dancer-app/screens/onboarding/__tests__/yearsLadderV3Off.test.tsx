// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

vi.hoisted(() => { vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true'); vi.stubEnv('VITE_ENABLE_YEARS_LADDER', 'false'); });
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));
vi.mock('../neon/neonConfetti', () => ({ boom: vi.fn(() => 0) }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';

afterEach(async () => { await new Promise((r) => setTimeout(r, 150)); cleanup(); resetShell(); });
const BASE = { first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower', avatar_url: 'https://x.test/a.jpg', buyer_roles: ['dancer'], favorite_styles: ['Sensual'] } as Partial<MyDancerEdit>;

describe('onboarding years step, ladder off', () => {
  it('shows the old bands, no ladder, and Continue waits for a pick', async () => {
    renderInShell({ path: '/app/welcome', backend: { shape: 'emptyStub', profile: makeProfile({ ...BASE, dance_started_year: null }) } });
    await screen.findByTestId('onboarding-years-under-1');
    expect(screen.queryByTestId('years-ladder')).toBeNull();
    expect((screen.getByTestId('onboarding-continue') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('onboarding-years-under-1'));
    await waitFor(() => expect((screen.getByTestId('onboarding-continue') as HTMLButtonElement).disabled).toBe(false));
  });
});

// @vitest-environment jsdom
/** The new-account lock with the REAL question screens: reachable while locked, "Not now" leaves without a loop, the last answer opens Home. */
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ saved: 0, failSave: false }));
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: rpc }));
vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('../../screens/home/layoutCFlag', () => ({ DANCER_LAYOUT_C_ENABLED: true }));
vi.mock('../../screens/onboarding/onboardingV3Flag', async (importOriginal) => ({ ...(await importOriginal<object>()), DANCER_ONBOARDING_V3_ENABLED: true }));
vi.mock('../bellFlag', () => ({ DANCER_BELL_ENABLED: false }));
vi.mock('@/lib/featureFlags', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), flags: { publicTicketing: true, dancerSignupPoster: true, resumeOnSignIn: true } }));
vi.mock('../../screens/home/HomeScreen', () => ({ default: () => <div data-testid="screen-home" /> }));

import { renderInShell, resetShell } from '../renderInShell';
import { FAKE_USER_ID } from '../../api/fixtures';

const FULL = { languages: ['en'], dance_styles: ['x'], bio: 'b', instagram: 'i', surname: 's', phone: '1', display_name: 'd', favorite_songs: ['x'], achievements: ['x'], facebook: 'f', website_url: 'w' };
const OLDER = { id: FAKE_USER_ID, created_at: '2020-01-01T00:00:00Z' };
beforeEach(() => {
  h.saved = 0; h.failSave = false; localStorage.clear(); sessionStorage.clear();
  window.scrollTo = () => {};
  rpc.mockReset().mockImplementation(async (fn: string) => {
    if (fn === 'my_profile_finish_save_v2') {
      if (h.failSave) return { data: null, error: { message: 'offline' } };
      h.saved += 1;
    }
    return fn.startsWith('my_profile_') ? { data: { profile_id: 'p1', missing: h.saved ? [] : ['partner'], values: FULL, not_saved: [], must_finish: h.saved === 0 }, error: null } : { data: null, error: { message: 'not in this test' } };
  });
});
afterEach(() => { cleanup(); resetShell(); });

it('"Not now" on the real question: the site\'s home, once', async () => {
  const r = renderInShell({ path: '/app/home', auth: OLDER });
  await screen.findByTestId('onboarding-more');
  expect(r.location()).toContain('/app/welcome');
  fireEvent.click(await screen.findByText('Not now'));
  await waitFor(() => expect(r.location()).toBe('/'));
});
it('a save that fails keeps the answer on screen; a double tap on the next try writes once, then Home opens', async () => {
  h.failSave = true;
  const r = renderInShell({ path: '/app/home', auth: OLDER });
  fireEvent.click(await screen.findByTestId('poster-partner-no'));
  const next = () => screen.getByTestId('onboarding-continue');
  fireEvent.click(next());
  await screen.findByTestId('onboarding-error');
  expect(screen.getByTestId('poster-partner-no').getAttribute('aria-checked')).toBe('true');
  expect(r.location()).toContain('/app/welcome');
  h.failSave = false;
  fireEvent.click(next());
  fireEvent.click(next());
  await screen.findByTestId('screen-home');
  expect(h.saved).toBe(1);
  expect(r.location()).toBe('/app/home');
});

// @vitest-environment jsdom
// The front door's switch, on the site's real route table: where the three addresses go, off and on.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';

const h = vi.hoisted(() => ({ door: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserDoor' ? h.door : k === 'organiserSelfServe' ? true : Reflect.get(t, k)) }) };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc: vi.fn(async () => ({ data: null, error: null })), from: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null, isLoading: false, authStatus: 'ready', retryAuth: vi.fn() }) }));
vi.mock('@/modules/organiser/doors/DoorPage', () => ({ default: () => <p>the door</p> }));
vi.mock('@/modules/organiser/self-signup/SelfSignupPage', () => ({ default: () => <p>the old sign-up</p> }));
vi.mock('@/modules/organiser/shell/LegacyRedirect', async (orig) => ({ ...(await orig<object>()), LegacyAccountRedirect: () => <p>the old new-event redirect</p> }));

import { AnimatedRoutes } from '@/components/AnimatedRoutes';
import { CATCHALL_CLIENT_PATHS } from '@/components/catchallClientPaths';
import { oldPhotoSheetPathAllowed } from '@/components/profile/oldPhotoSheetModel';
import { ADD_EVENTS_PATH, START_ORGANISER_PATH } from '@/lib/accountRouting';

const Where = () => { const l = useLocation(); return <i data-testid="where">{l.pathname + l.search + l.hash}</i>; };
const go = async (to: string, text: string) => {
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[to]}><AnimatedRoutes /><Where /></MemoryRouter></QueryClientProvider>);
  await screen.findByText(text, {}, { timeout: 15_000 });
  return screen.getByTestId('where').textContent;
};
afterEach(cleanup);

describe('the switch', () => {
  it('off: /add-events opens the old sign-up, the other two are as they were', async () => {
    h.door = false;
    expect(await go('/add-events?a=1#b', 'the old sign-up')).toBe('/start-organiser?a=1#b'); cleanup();
    expect(await go('/start-organiser', 'the old sign-up')).toBe('/start-organiser'); cleanup();
    expect(await go('/account/new', 'the old new-event redirect')).toBe('/account/new');
  }, 40_000);
  it('on: all three open the door', async () => {
    h.door = true;
    expect(await go('/add-events', 'the door')).toBe('/add-events'); cleanup();
    expect(await go('/start-organiser?a=1', 'the door')).toBe('/add-events?a=1'); cleanup();
    expect(await go('/account/new', 'the door')).toBe('/add-events');
  }, 40_000);
  it('the address is registered next to the old one', () => {
    expect([ADD_EVENTS_PATH, START_ORGANISER_PATH]).toEqual(['/add-events', '/start-organiser']);
    expect(CATCHALL_CLIENT_PATHS).toContain('/add-events');
    expect([oldPhotoSheetPathAllowed('/add-events'), oldPhotoSheetPathAllowed('/start-organiser')]).toEqual([false, false]);
  });
});

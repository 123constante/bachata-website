// @vitest-environment jsdom
/**
 * signin-hint PR3 cleanup (tests only, no behaviour change):
 *  - useAuth with the flag OFF never reads or writes the bc_hint cookie, on a session or on none.
 *  - /account's sticky "old area" key is the same sessionStorage key OrganiserRoutes writes.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { cleanup, render } from '@testing-library/react';

const flagState = vi.hoisted(() => ({ signinHint: false }));
const session = vi.hoisted(() => ({ v: null as unknown }));
const sync = vi.hoisted(() => vi.fn());
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig<typeof import('@/lib/featureFlags')>()).flags as Record<string, unknown>;
  return {
    ...(await orig<typeof import('@/lib/featureFlags')>()),
    flags: new Proxy(real, { get: (t, k: string) => (k === 'signinHint' ? flagState.signinHint : t[k]) }),
  };
});
vi.mock('@/lib/signedInHint', async (orig) => ({ ...(await orig<typeof import('@/lib/signedInHint')>()), syncSignedInHint: sync }));
vi.mock('@/lib/authResolution', async (orig) => ({
  ...(await orig<typeof import('@/lib/authResolution')>()),
  startAuthResolution: (o: { onSession: (s: unknown) => void; onStatus: (s: string) => void }) => {
    o.onSession(session.v);
    o.onStatus('ready');
    return { cancel: () => {} };
  },
}));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({}) }));

import { AuthProvider } from '@/hooks/useAuth';

let reads = 0;
let writes = 0;
beforeEach(() => {
  reads = 0;
  writes = 0;
  sync.mockReset();
  vi.spyOn(document, 'cookie', 'get').mockImplementation(() => { reads += 1; return ''; });
  vi.spyOn(document, 'cookie', 'set').mockImplementation(() => { writes += 1; });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('useAuth and the bc_hint cookie', () => {
  it.each([
    ['signed in', { user: { id: 'u1' } }],
    ['signed out', null],
  ])('flag off, %s: never reads or writes it', (_n, s) => {
    flagState.signinHint = false;
    session.v = s;
    render(<AuthProvider><div /></AuthProvider>);
    expect(sync).not.toHaveBeenCalled();
    expect(reads).toBe(0);
    expect(writes).toBe(0);
  });

  it('flag on, signed in: keeps it in step (control for the test above)', () => {
    flagState.signinHint = true;
    session.v = { user: { id: 'u1' } };
    render(<AuthProvider><div /></AuthProvider>);
    expect(sync).toHaveBeenCalledTimes(1);
  });
});

describe('the organiser old-area key', () => {
  it('/account reads the same sessionStorage key OrganiserRoutes writes', () => {
    const key = (file: string, name: string) => {
      const m = new RegExp(`const ${name} = ["']([^"']+)["']`).exec(readFileSync(file, 'utf8'));
      return m?.[1];
    };
    const account = key('src/pages/Account.tsx', 'ORGANISER_LEGACY_KEY');
    expect(account).toBe('organiser.legacyArea');
    expect(account).toBe(key('src/modules/organiser/shell/OrganiserRoutes.tsx', 'LEGACY_KEY'));
  });
});

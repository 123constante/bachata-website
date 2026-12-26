import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

// D3b link swap: five more call sites point straight at the area home. With the P3 + self-serve
// flags ON that target is /account/p3 (the constant is read at module load, so stub then re-import).
const FILES = [
  'src/modules/dancer-app/screens/tickets/TicketsScreen.tsx',
  'src/modules/dancer-app/shell/profileSheet.tsx',
  'src/modules/organiser/claim-link/AboutYouScreen.tsx',
  'src/modules/organiser/claim-link/ClaimLinkPage.tsx',
  'src/modules/organiser/self-signup/SelfSignupPage.tsx',
];

describe('organiser link swap D3b', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('flags on: the area home is /account/p3', async () => {
    vi.stubEnv('VITE_ENABLE_ORGANISER_P3', 'true');
    vi.stubEnv('VITE_ENABLE_ORGANISER_SELF_SERVE', 'true');
    vi.resetModules();
    const m = await import('@/lib/accountRouting');
    expect(m.ORGANISER_AREA_HOME_PATH).toBe('/account/p3');
  });

  it.each(FILES)('%s links to the area home, not the redirect-only constant', (f) => {
    const src = readFileSync(f, 'utf8');
    expect(src).toMatch(/to=\{ORGANISER_AREA_HOME_PATH\}|navigate\(ORGANISER_AREA_HOME_PATH\)|organiserHref: ORGANISER_AREA_HOME_PATH/);
    expect(src).not.toMatch(/\bORGANISER_HOME_PATH\b/);
  });
});

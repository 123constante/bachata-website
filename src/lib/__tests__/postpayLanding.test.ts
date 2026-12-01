import { afterEach, describe, expect, it, vi } from 'vitest';

const ORDER = '3f2b8c1e-5a47-4d1b-9c2e-7a6b5c4d3e2f';

async function load(onboarding: boolean, tab: boolean) {
  vi.resetModules();
  vi.stubEnv('VITE_ENABLE_BUYER_ONBOARDING', onboarding ? 'true' : 'false');
  vi.stubEnv('VITE_ENABLE_POSTPAY_TICKETS_TAB', tab ? 'true' : 'false');
  return (await import('../postpayLanding')).postpayLandingPath;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('postpayLandingPath', () => {
  const rows: Array<[boolean, boolean, string]> = [
    [false, false, '/app/tickets'],
    [false, true, '/app/tickets'],
    [true, false, '/app/home'],
    [true, true, '/app/tickets'],
  ];
  for (const [onboarding, tab, base] of rows) {
    for (const free of [false, true]) {
      it(`onboarding=${onboarding} tab=${tab} free=${free} -> ${base}`, async () => {
        const fn = await load(onboarding, tab);
        expect(fn({ orderId: ORDER, free })).toBe(`${base}?o=${ORDER}${free ? '&free=1' : ''}`);
      });
    }
  }
  it('URL-encodes an order id that needs it', async () => {
    const fn = await load(false, false);
    expect(fn({ orderId: 'a b&c/d', free: false })).toBe('/app/tickets?o=a+b%26c%2Fd');
  });
});

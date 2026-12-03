import { defineConfig, devices } from '@playwright/test';

// Inspector runner (tests/e2e/inspect) -- signed-in, write-ALLOWED walk on ONE
// test account. Unlike playwright.live.config.ts (signed-out, read-only) this
// must never point at a real user's session. Both env vars are mandatory:
//   INSPECT_BASE_URL=https://<preview>  INSPECT_STATE=/path/state.json
//   INSPECT_STEPS=/path/steps.json  INSPECT_WALK_ACCOUNT=1
//   npm run test:e2e:inspect
const BASE_URL = process.env.INSPECT_BASE_URL;
const STATE = process.env.INSPECT_STATE;
if (!BASE_URL) throw new Error('INSPECT_BASE_URL is required (no default).');
if (!STATE) throw new Error('INSPECT_STATE is required (path to a storageState file).');

export default defineConfig({
  testDir: './tests/e2e/inspect',
  outputDir: 'test-results/inspect',
  timeout: 240_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: BASE_URL,
    storageState: STATE,
    trace: 'retain-on-failure',
    navigationTimeout: 45_000,
    actionTimeout: 15_000,
    timezoneId: 'Europe/London',
    locale: 'en-GB',
  },
  projects: [
    {
      name: 'inspect-390',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});

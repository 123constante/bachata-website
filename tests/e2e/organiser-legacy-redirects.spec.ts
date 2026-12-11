import { test, expect } from '@playwright/test';
import { FRIDAY, ORG, PHONE, openOrganiser } from './helpers/organiserFake';

// The old organiser URLs (/account, /account/new, /account/series/:id, /account/team/:organiserId,
// /account/o/*) redirect (replace) to the P3 screen that does the same job, keeping the query string
// and hash; an unknown /account/o/* path goes to P3 Home. Real router in the dev server, fake backend.
// Runs in the test:e2e:p3 gate step (P3 flags on), as p3-landing-redirect.spec.ts does.

const P3_ON = process.env.VITE_ENABLE_ORGANISER_P3 === 'true' && process.env.VITE_ENABLE_ORGANISER_SELF_SERVE !== 'false';

test.use({ viewport: PHONE });
test.skip(!P3_ON, 'VITE_ENABLE_ORGANISER_P3 is off in this server: /account/p3 is not mounted');

const cases: [string, RegExp][] = [
  ['/account?from=email#top', /\/account\/p3\?from=email#top$/],
  ['/account/o', /\/account\/p3$/],
  ['/account/o/events', /\/account\/p3\/events$/],
  ['/account/o/team/add', /\/account\/p3\/you\/team\/add$/],
  ['/account/o/go-live', /\/account\/p3\/start$/],
  ['/account/new?organiser=x', /\/account\/p3\/create\?organiser=x$/],
  [`/account/series/${FRIDAY}?tab=dates`, new RegExp(`/account/p3/events/${FRIDAY}\\?tab=dates$`)],
  [`/account/team/${ORG}`, new RegExp(`/account/p3/you/team\\?o=${ORG}$`)],
  ['/account/o/nope', /\/account\/p3$/],
];

for (const [from, to] of cases) {
  test(`${from} lands on the P3 screen`, async ({ page }) => {
    await openOrganiser(page, from);
    await expect(page).toHaveURL(to, { timeout: 30_000 });
  });
}

test('the redirect replaces history: Back does not return to the old URL', async ({ page }) => {
  await openOrganiser(page, '/auth');
  await page.goto('/account/o');
  await expect(page).toHaveURL(/\/account\/p3$/, { timeout: 30_000 });
  await page.goBack();
  await expect(page).not.toHaveURL(/\/account\/o$/);
});

test('signed out, /account/o/events goes to sign-in and the return path leads to the P3 address', async ({ page }) => {
  await openOrganiser(page, '/account/o/events', { signedOut: true });
  await expect(page).toHaveURL(/\/auth\?.*returnTo=%2Faccount%2Fp3%2Fevents/, { timeout: 30_000 });
  await expect(page.getByTestId('org-shell')).toHaveCount(0);
});

import { test, expect } from '@playwright/test';
// Needs both flags at dev-server start: VITE_ENABLE_PUBLIC_TICKETING=true VITE_ENABLE_DANCER_LAYOUT_C=true npx playwright test tests/e2e/postpay-landing.spec.ts --project=chromium
// Not in the test:e2e gate list yet (the planner adds it).
import { PHONE, OrganiserFake, expectNoHorizontalScroll, json } from './helpers/organiserFake';

const ORDER = '3f2b8c1e-5a47-4d1b-9c2e-7a6b5c4d3e2f';

test.use({ viewport: PHONE });

test.skip(
  process.env.VITE_ENABLE_PUBLIC_TICKETING !== 'true' || process.env.VITE_ENABLE_DANCER_LAYOUT_C !== 'true',
  'needs VITE_ENABLE_PUBLIC_TICKETING=true and VITE_ENABLE_DANCER_LAYOUT_C=true at dev-server start',
);

test('signed-in buyer returning from Stripe ends on /app/home?o= with the dancer area open', async ({ page }) => {
  await new OrganiserFake({ noOrganiser: true }).install(page);
  await page.route('**/rest/v1/rpc/dancer_area_gate_v1', (r) => json(r, { open: true, allowed: true }));
  await page.route('**/rest/v1/rpc/ticket_order_public_status_v1', (r) => json(r, { status: 'paid', ticket_count: 1, event_title: 'Friday Social', event_date: '2026-11-06' }));
  await page.route('**/rest/v1/rpc/my_ticket_order_qr_v1', (r) => json(r, {
    tickets: [{ ticket_id: '9a1c2d3e-4b5f-4a6b-8c7d-0e1f2a3b4c5d', ticket_type_name: 'General', qr_token: 'qr-token-1', checked_in: false, short_code: 'ABC123' }],
  }));
  await page.goto(`/tickets/thanks?o=${ORDER}`);
  await expect(page).toHaveURL(new RegExp(`/app/home\\?o=${ORDER}`), { timeout: 20000 });
  await expect(page.getByTestId('home-c-ticket')).toBeVisible({ timeout: 20000 });
  await expect(page).toHaveURL(new RegExp(`/app/home\\?o=${ORDER}`));
  await expectNoHorizontalScroll(page);
  await page.screenshot({ path: test.info().outputPath('postpay-landing-390x844.png') });
});

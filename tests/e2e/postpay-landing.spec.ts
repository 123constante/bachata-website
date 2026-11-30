import { test, expect } from '@playwright/test';
// Needs both flags at dev-server start: VITE_ENABLE_PUBLIC_TICKETING=true VITE_ENABLE_DANCER_LAYOUT_C=true npx playwright test tests/e2e/postpay-landing.spec.ts --project=chromium
// Manual spec (scripts/check-e2e-spec-coverage.mjs MANUAL); the gate runs with ticketing and Layout C off.
import { PHONE, OrganiserFake, expectNoHorizontalScroll, json } from './helpers/organiserFake';

const PROFILE = {
  profile_id: 'b1000000-0000-4000-8000-000000000001',
  user_id: 'a1000000-0000-4000-8000-000000000001',
  display_name: 'Ana', first_name: 'Ana', surname: null, hide_surname_publicly: false,
  based_city_id: 'c1000000-0000-4000-8000-000000000001', city_name: 'London', dance_role: 'Follower',
  nationality: null, languages: [], bio: null, instagram: null, facebook: null, website_url: null,
  whatsapp: null, show_whatsapp_publicly: true, avatar_url: null,
  dance_started_year: null, favorite_styles: [], favorite_songs: [], achievements: [],
  other_roles: [], is_active: true, erase_requested_at: null, linked_from_admin: false,
  complete: true, strength: { pct: 70, next_step: 'started_year', missing: ['started_year', 'styles', 'bio_social'] },
};

const ORDER = '3f2b8c1e-5a47-4d1b-9c2e-7a6b5c4d3e2f';

test.use({ viewport: PHONE });

test.skip(
  process.env.VITE_ENABLE_PUBLIC_TICKETING !== 'true' || process.env.VITE_ENABLE_DANCER_LAYOUT_C !== 'true',
  'needs VITE_ENABLE_PUBLIC_TICKETING=true and VITE_ENABLE_DANCER_LAYOUT_C=true at dev-server start',
);

test('signed-in buyer returning from Stripe ends on /app/home?o= with the dancer area open', async ({ page }) => {
  await new OrganiserFake({ noOrganiser: true }).install(page);
  await page.route('**/rest/v1/rpc/dancer_area_gate_v1', (r) => json(r, { open: true, allowed: true }));
  await page.route('**/rest/v1/rpc/my_dancer_edit_v1', (r) => json(r, PROFILE));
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

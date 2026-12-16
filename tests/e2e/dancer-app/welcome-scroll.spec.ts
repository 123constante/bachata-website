import { test, expect, type Locator, type Page } from '@playwright/test';
import { OrganiserFake, expectNoHorizontalScroll, json } from '../helpers/organiserFake';
import { CITY_LONDON, DANCER_SHAPES, withDerived } from '../../../src/modules/dancer-app/api/fixtures';
import type { MyDancerEdit } from '../../../src/modules/dancer-app/api/types';

// Sign-up screens on short phones (P487): the main button of every neon screen must be reachable by a
// real scroll. Wheel only: scrollIntoView would also scroll an overflow:hidden box and hide the bug.
// Runs with VITE_ENABLE_DANCER_ONBOARDING_V3 (e2e-smoke P3 step).

const V3 = process.env.VITE_ENABLE_DANCER_ONBOARDING_V3 === 'true';
const LADDER = process.env.VITE_ENABLE_YEARS_LADDER === 'true';
const RPC = '**/rest/v1/rpc/';
const SIZES = [
  { width: 390, height: 844 },
  { width: 390, height: 667 },
  { width: 320, height: 568 },
];

/** Fully inside the screen and the topmost thing at its centre. */
const onScreen = (el: Locator) =>
  el.evaluate((n) => {
    const r = n.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return r.top >= 0 && r.bottom <= window.innerHeight + 1 && r.left >= 0 && r.right <= window.innerWidth + 1 && !!hit && n.contains(hit);
  });

/** Swipe down the page (or over `over`) until the button is on screen. */
async function reach(page: Page, button: Locator, over?: Locator) {
  await expect(button).toBeVisible();
  const box = over ? await over.boundingBox() : null;
  const vp = page.viewportSize()!;
  await page.mouse.move(box ? box.x + box.width / 2 : 4, box ? box.y + box.height / 2 : vp.height / 2);
  await expect
    .poll(async () => {
      await page.mouse.wheel(0, 2000);
      return onScreen(button);
    })
    .toBe(true);
  await expectNoHorizontalScroll(page);
}

async function open(page: Page) {
  const fake = new OrganiserFake({ noOrganiser: true });
  let profile: MyDancerEdit = DANCER_SHAPES.emptyStub.profile!;
  await fake.install(page);
  await page.route(`${RPC}dancer_area_gate_v1`, (r) => json(r, { open: false, allowed: true }));
  await page.route(`${RPC}my_dancer_edit_v1`, (r) => json(r, profile));
  await page.route(`${RPC}search_cities`, (r) =>
    json(r, Array.from({ length: 20 }, (_, i) => ({ id: i === 0 ? CITY_LONDON.id : `00000000-0000-4000-8000-0000000000${10 + i}`, name: `London ${i}`, slug: `london-${i}`, country_name: 'United Kingdom', display_name: `London ${i}, United Kingdom` }))),
  );
  await page.route(`${RPC}save_my_dancer_profile_v2`, (r) => {
    const payload = (r.request().postDataJSON() as { p_payload: Record<string, unknown> }).p_payload;
    profile = withDerived({ ...profile, ...payload, ...(payload.based_city_id ? { city_name: 'London' } : {}) } as MyDancerEdit);
    return json(r, profile);
  });
  await page.route(`${RPC}set_my_buyer_roles_v1`, (r) => {
    profile = withDerived({ ...profile, buyer_roles: ['dancer'] });
    return json(r, ['dancer']);
  });
  await page.goto('/app/welcome');
  // The app tab bar shows once a photo is saved (the last required step).
  return () => {
    profile = withDerived({ ...profile, avatar_url: 'https://example.test/me.jpg' });
  };
}

for (const size of SIZES) {
  test.describe(`sign-up screens ${size.width}x${size.height}`, () => {
    test.skip(!V3, 'needs VITE_ENABLE_DANCER_ONBOARDING_V3=true');
    test.use({ viewport: size });

    test('name to bio: every main button can be reached', async ({ page }) => {
      const addPhoto = await open(page);
      const next = page.getByTestId('onboarding-continue');
      const step = async (testId: string) => {
        await expect(page.getByTestId(testId)).toBeVisible();
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
      };
      const press = async () => {
        await reach(page, next);
        await next.click();
      };

      await step('onboarding-name');
      await page.getByLabel('First name').fill('Bartholomew-Alexander');
      await press();
      await step('onboarding-city');
      await page.getByLabel('Search your city').fill('London');
      await page.getByTestId(`onboarding-city-${CITY_LONDON.id}`).click();
      await press();
      await step('onboarding-role');
      await page.getByTestId('onboarding-dance-role-Follower').click();
      await press();

      // "You're in" (timed), then the locked Home.
      const finish = page.getByTestId('peek-finish');
      await finish.click({ timeout: 15_000 });

      await step('onboarding-roles');
      await press();
      await step('onboarding-styles');
      await page.getByRole('checkbox').first().click();
      await press();
      await step('onboarding-years');
      if (LADDER) await page.getByTestId('years-ladder-scroll').getByRole('radio').first().click();
      else await page.getByRole('radio').first().click();
      await press();

      await step('onboarding-partner');
      await page.getByTestId('onboarding-partner-yes').click();
      const sheet = page.getByTestId('partner-sheet');
      await sheet.getByRole('checkbox').first().click();
      await sheet.getByTestId('partner-role-Leader').click();
      await sheet.getByRole('radiogroup', { name: 'Years dancing' }).getByRole('radio').first().click();
      const save = page.getByTestId('partner-sheet-save');
      await reach(page, save, sheet);
      await save.click();

      await step('onboarding-photo');
      await reach(page, page.getByTestId('onboarding-photo-tile'));
      await reach(page, next);

      await page.goto('/app/welcome?step=bio');
      await reach(page, page.getByTestId('onboarding-finish'));
      await reach(page, page.getByTestId('onboarding-skip'));

      // Back to the partner pop-up with the app tab bar showing: Save must not sit under it.
      addPhoto();
      await page.goto('/app/welcome');
      await step('onboarding-bio');
      await page.getByTestId('onboarding-back').click();
      await step('onboarding-photo');
      await page.getByTestId('onboarding-back').click();
      await step('onboarding-partner');
      await expect(page.getByTestId('dancer-app-tabs')).toBeVisible();
      await page.getByTestId('onboarding-partner-yes').click();
      await reach(page, save, sheet);
    });

    test('raffle winner: email and code screens', async ({ page }) => {
      await page.route('**/rest/v1/**', (r) => json(r, []));
      await page.route('**/auth/v1/otp**', (r) => json(r, {}));
      await page.goto('/auth?returnTo=%2Fraffle%2Fwin%2Fwalk-link-token');
      await page.getByLabel('Email').fill('winner@example.com');
      const send = page.getByRole('button', { name: 'Send my code' });
      await reach(page, send);
      await send.click();
      const code = page.getByTestId('neon-auth-code');
      await expect(code).toBeVisible();
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
      await reach(page, code.locator('button').last());
      // The form starts 215px down, as before the fix.
      expect(await code.locator('.neon-body').evaluate((n) => (n as HTMLElement).offsetTop)).toBe(215);
    });
  });
}

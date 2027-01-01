import { test, expect, type Page } from '@playwright/test';
import { OrganiserFake, expectNoHorizontalScroll, json, refuse } from '../helpers/organiserFake';
import { CITY_LONDON, DANCER_SHAPES, withDerived } from '../../../src/modules/dancer-app/api/fixtures';
import type { MyDancerEdit } from '../../../src/modules/dancer-app/api/types';

// The short join in the real app: the four, then the server's missing list, then "You're in". Loaded by onboarding.spec.ts; skips unless its switches are on:
// VITE_ENABLE_DANCER_ONBOARDING_V3=true VITE_ENABLE_DANCER_SIGNUP_POSTER=true VITE_ENABLE_GIG_POSTER=true npx playwright test tests/e2e/dancer-app/onboarding.spec.ts -g "short join" --project=chromium
const ON = process.env.VITE_ENABLE_DANCER_ONBOARDING_V3 === 'true' && process.env.VITE_ENABLE_DANCER_SIGNUP_POSTER === 'true';
const RPC = '**/rest/v1/rpc/';
const PHOTO = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/** `four`: already answered, photo included. */
async function open(page: Page, { four = false, path = '/app/welcome' } = {}) {
  let profile: MyDancerEdit = withDerived({ ...DANCER_SHAPES.emptyStub.profile!, ...(four ? { first_name: 'Ana', based_city_id: CITY_LONDON.id, city_name: 'London', dance_role: 'Follower', avatar_url: PHOTO } : {}) });
  const state = { missing: ['nationality', 'start_year', 'partner'], sent: [] as Record<string, unknown>[], lines: [] as unknown[], listDown: false, saveDown: false };
  await new OrganiserFake({ noOrganiser: true }).install(page);
  const answer = () => ({ profile_id: 'p1', missing: state.missing, finished: state.missing.length === 0, values: {}, not_saved: [] });
  await page.route(`${RPC}dancer_area_gate_v1`, (r) => json(r, { open: false, allowed: true }));
  await page.route(`${RPC}my_role_intent_v1`, (r) => json(r, { roles: ['dancer'], declined: [] }));
  await page.route(`${RPC}my_dancer_edit_v1`, (r) => json(r, profile));
  await page.route(`${RPC}search_cities_any_v1`, (r) => json(r, [{ city_id: CITY_LONDON.id, city_name: 'London', country_name: 'United Kingdom' }]));
  await page.route(`${RPC}my_profile_missing_v2`, (r) => (state.listDown ? refuse(r, 'offline') : json(r, answer())));
  await page.route(`${RPC}my_profile_finish_save_v2`, (r) => {
    if (state.saveDown) return refuse(r, 'offline');
    const p = (r.request().postDataJSON() as { p_payload: Record<string, unknown> }).p_payload;
    state.sent.push(p);
    const got = [p.nationality && 'nationality', 'looking_for_partner' in p && 'partner', (p.dance_started_year || p.not_dancing_yet) && 'start_year'];
    state.missing = state.missing.filter((m) => !got.includes(m));
    return json(r, answer());
  });
  await page.route(`${RPC}save_my_dancer_profile_v2`, (r) => {
    const p = (r.request().postDataJSON() as { p_payload: Record<string, unknown> }).p_payload;
    if ('partner_details' in p) state.lines.push(p.partner_details);
    profile = withDerived({ ...profile, ...p, ...(p.based_city_id ? { city_name: 'London' } : {}) } as MyDancerEdit);
    return json(r, profile);
  });
  await page.goto(path);
  return { state, addPhoto: () => { profile = withDerived({ ...profile, avatar_url: PHOTO }); } };
}

for (const size of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
  test.describe(`short join ${size.width}x${size.height}`, () => {
    test.skip(!ON, 'needs both sign-up switches on');
    test.use({ viewport: size });
    const shot = async (page: Page, name: string) => {
      await expectNoHorizontalScroll(page);
      await page.screenshot({ path: `test-results/short-join/${size.width}-${name}.png` });
    };
    const go = (page: Page) => page.getByTestId('onboarding-continue').click();

    test('the four, then the three left, then "You\u2019re in"', async ({ page }) => {
      const { state, addPhoto } = await open(page);
      await expect(page.getByTestId('poster-step')).toHaveText('1 of 7');
      await shot(page, '1-name');
      await page.getByLabel('First name').fill('Bartholomew-Alexander');
      await go(page);
      await page.getByRole('button', { name: 'London' }).click();
      await shot(page, '2-city');
      await go(page);
      await page.getByRole('button', { name: 'Both' }).click();
      await shot(page, '3-lead');
      await go(page);
      await expect(page.getByTestId('poster-step')).toHaveText('4 of 7');
      await shot(page, '4-photo');
      // The uploader has its own walk (photo.spec): the photo is saved elsewhere, then the join is opened again.
      addPhoto();
      await page.reload();
      await expect(page.getByText('5 of 7')).toBeVisible();
      await page.getByRole('button', { name: /United Kingdom/ }).click();
      await shot(page, '5-country');
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.getByRole('button', { name: '3 years ago' }).click();
      // The same edge as the country question before it.
      expect((await page.getByTestId('onboarding-continue').boundingBox())!.x).toBeGreaterThanOrEqual(12);
      await shot(page, '6-years');
      await go(page);
      await page.getByRole('button', { name: 'Yes, I am' }).click();
      await shot(page, '7-partner');
      await go(page);
      await page.getByTestId('partner-details').fill('I practise on Tuesdays');
      await shot(page, '7b-ideal');
      // Phone Back: the yes or no, then forward again with the line kept.
      await page.goBack();
      await expect(page.getByRole('button', { name: 'Yes, I am' })).toHaveAttribute('aria-pressed', 'true');
      await go(page);
      await expect(page.getByTestId('partner-details')).toHaveValue('I practise on Tuesdays');
      await page.getByRole('button', { name: 'Continue' }).click();
      await expect(page.getByTestId('youre-in')).toBeVisible();
      await shot(page, '8-youre-in');
      expect(state.missing).toEqual([]);
      expect(state.lines).toEqual(['I practise on Tuesdays']);
      expect(state.sent).toHaveLength(3);
      await page.getByRole('button', { name: 'Go to Home' }).click();
      await expect(page).toHaveURL(/\/app\/home$/);
    });

    test('no signal: the list says so with Try again; a failed answer stays picked', async ({ page }) => {
      const { state } = await open(page, { four: true, path: '/app/welcome?ask=1&returnTo=%2Fapp%2Fme' });
      await expect(page.getByText('Where are your roots?')).toBeVisible();
      state.listDown = true;
      await page.reload();
      await expect(page.getByTestId('onboarding-questions-error')).toBeVisible();
      await shot(page, '9-list-failed');
      state.listDown = false;
      await page.getByTestId('onboarding-questions-retry').click();
      await page.getByRole('button', { name: /United Kingdom/ }).click();
      state.saveDown = true;
      await page.getByRole('button', { name: 'Continue' }).click();
      await expect(page.getByRole('alert')).toContainText('Something went wrong. Check your connection and try again.');
      await expect(page.getByRole('button', { name: /United Kingdom/ })).toHaveAttribute('aria-pressed', 'true');
      await shot(page, '10-save-failed');
      state.saveDown = false;
      await page.getByRole('button', { name: /Continue|Try again/ }).click();
      await expect(page.getByText('How long have you danced?')).toBeVisible();
      // Reload: only what is left, typed place kept.
      await page.reload();
      await expect(page.getByText('How long have you danced?')).toBeVisible();
    });
  });
}

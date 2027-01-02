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

for (const size of [{ width: 390, height: 844 }, { width: 320, height: 568 }, { width: 1280, height: 800 }]) {
  test.describe(`short join ${size.width}x${size.height}`, () => {
    test.skip(!ON, 'needs both sign-up switches on');
    test.use({ viewport: size });
    const shot = async (page: Page, name: string) => {
      await expectNoHorizontalScroll(page);
      await page.screenshot({ path: `test-results/short-join/${size.width}-${name}.png` });
    };
    const go = (page: Page) => page.getByTestId('onboarding-continue').click();

    test('the four, the two left, the optional country, then "You\u2019re in"', async ({ page }) => {
      const { state, addPhoto } = await open(page);
      await expect(page.getByTestId('poster-step')).toHaveText('1 of 6');
      await shot(page, '1-name');
      await page.getByLabel('First name').fill('Bartholomew-Alexander');
      await go(page);
      await page.getByRole('radio', { name: 'London' }).click();
      await shot(page, '2-city');
      await go(page);
      await page.getByTestId('poster-lead-both').click();
      await shot(page, '3-lead');
      await go(page);
      await expect(page.getByTestId('poster-step')).toHaveText('4 of 6');
      await shot(page, '4-photo');
      // The uploader has its own walk (photo.spec): the photo is saved elsewhere, then the join is opened again.
      addPhoto();
      await page.reload();
      await expect(page.getByText('5 of 6')).toBeVisible();
      await page.getByTestId('poster-year').nth(3).click();
      // Never against the edge; on a wide screen, one 480px column.
      expect((await page.getByTestId('onboarding-continue').boundingBox())!.x).toBeGreaterThanOrEqual(12);
      expect((await page.getByTestId('onboarding-continue').boundingBox())!.width).toBeLessThanOrEqual(480);
      await shot(page, '6-years');
      await go(page);
      await page.getByTestId('poster-partner-yes').click();
      await shot(page, '7-partner');
      await go(page);
      await page.getByTestId('partner-details').fill('I practise on Tuesdays');
      await shot(page, '7b-ideal');
      // Phone Back: the yes or no, then forward again with the line kept.
      await page.goBack();
      await expect(page.getByTestId('poster-partner-yes')).toHaveAttribute('aria-checked', 'true');
      await go(page);
      await expect(page.getByTestId('partner-details')).toHaveValue('I practise on Tuesdays');
      await page.getByRole('button', { name: 'Continue' }).click();
      await expect(page.getByText('Last one, optional')).toBeVisible();
      await shot(page, '5-country');
      // A reload comes back to it; then it is left for later.
      await page.reload();
      await page.getByRole('button', { name: 'Skip for now' }).click();
      await expect(page.getByTestId('youre-in')).toBeVisible();
      await shot(page, '8-youre-in');
      // This (old) server list still names the country: nothing was sent for it.
      expect(state.missing).toEqual(['nationality']);
      expect(state.lines).toEqual(['I practise on Tuesdays']);
      expect(state.sent).toHaveLength(2);
      await page.getByRole('button', { name: 'Go to Home' }).click();
      await expect(page).toHaveURL(/\/app\/home$/);
    });

    test('no signal: the list says so with Try again; a failed answer stays picked', async ({ page }) => {
      const { state } = await open(page, { four: true, path: '/app/welcome?ask=1&returnTo=%2Fapp%2Fme' });
      await expect(page.getByText('When did you start dancing?')).toBeVisible();
      // A member: the counter stands between Back and "Not now", under neither.
      const at = async (name: 'onboarding-back' | 'poster-step' | 'onboarding-not-now') => (await page.getByTestId(name).boundingBox())!;
      await expect(page.getByTestId('poster-step')).toHaveText('1 of 2');
      const [back, count, later] = [await at('onboarding-back'), await at('poster-step'), await at('onboarding-not-now')];
      expect(count.x).toBeGreaterThanOrEqual(back.x + back.width);
      expect(count.x + count.width).toBeLessThanOrEqual(later.x);
      await shot(page, '8b-missing-only');
      state.listDown = true;
      await page.reload();
      await expect(page.getByTestId('onboarding-questions-error')).toBeVisible();
      await shot(page, '9-list-failed');
      state.listDown = false;
      await page.getByTestId('onboarding-questions-retry').click();
      await page.getByTestId('poster-year').nth(3).click();
      state.saveDown = true;
      await page.getByRole('button', { name: 'Continue' }).click();
      await expect(page.getByRole('alert')).toContainText('Something went wrong. Check your connection and try again.');
      await expect(page.getByTestId('poster-year').nth(3)).toHaveAttribute('aria-checked', 'true');
      await shot(page, '10-save-failed');
      state.saveDown = false;
      await page.getByRole('button', { name: /Continue|Try again/ }).click();
      await expect(page.getByTestId('poster-partner-no')).toBeVisible();
      // Reload: only what is left, typed place kept.
      await page.reload();
      await expect(page.getByTestId('poster-partner-no')).toBeVisible();
    });
  });
}

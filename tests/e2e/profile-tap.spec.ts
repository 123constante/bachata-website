import { test, expect, type Page, type Route } from '@playwright/test';
import { CITY, PHONE, OrganiserFake, expectNoHorizontalScroll, json } from './helpers/organiserFake';

// Tap Profile on a slow phone: ONE loading screen, then the person's own home. Every heading drawn
// between the tap and the home is recorded; the old "Your account" and "Finish your profile" pages
// must never be among them.

const SLOW = 400;
const FULL = { first_name: 'Ana', based_city_id: CITY.id, dance_role: 'leader', avatar_url: 'https://img.example/ana.jpg', archived_at: null };
const START = '/privacy';
const RPC = '**/rest/v1/rpc/';
const HOME = { organiser: /\/account\/(o|p3)(\/|\?|$)/, dancer: /\/app\/home/, questions: /\/app\/welcome/, photo: /\/app\/(me\/photo|welcome)/ };

type Who = { organiser?: boolean; row?: Partial<Record<keyof typeof FULL, null>>; allowed?: boolean; request?: boolean };

async function open(page: Page, who: Who, path = START) {
  const row = { ...FULL, ...who.row };
  const complete = Object.entries(row).every(([k, v]) => k === 'archived_at' || v !== null);
  const fake = new OrganiserFake({ noOrganiser: !who.organiser });
  await page.addInitScript(() => {
    const w = window as unknown as { seen: string[] };
    w.seen = [];
    const look = () => {
      for (const h of Array.from(document.querySelectorAll('h1'))) {
        const t = (h.textContent ?? '').trim();
        if (t && w.seen[w.seen.length - 1] !== t) w.seen.push(t);
      }
      if (document.querySelector('[data-testid="profile-loading"]') && w.seen[w.seen.length - 1] !== 'LOADING') w.seen.push('LOADING');
    };
    new MutationObserver(look).observe(document, { childList: true, subtree: true, characterData: true });
  });
  await fake.install(page);
  await page.route('**/rest/v1/**', async (r) => { await new Promise((done) => setTimeout(done, SLOW)); await r.fallback(); });
  const slow = async (route: Route, body: unknown) => { await new Promise((done) => setTimeout(done, SLOW)); await json(route, body); };
  await page.route(`${RPC}dancer_area_gate_v1`, (r) => slow(r, { open: false, allowed: who.allowed ?? true }));
  await page.route(`${RPC}_my_dancer_profile_id_v1`, (r) => slow(r, 'persona-1'));
  await page.route(`${RPC}profile_complete_v1`, (r) => slow(r, complete));
  if (who.request) await page.route(`${RPC}list_organiser_access_requests_v1`, (r) => slow(r, [{ request_id: 'r1', organiser_id: 'o1', organiser_name: 'Test', status: 'open', created_at: '2026-11-01T10:00:00Z' }]));
  await page.route('**/rest/v1/dancer_profiles**', (r) => {
    const out = { id: 'persona-1', ...row, city: { name: CITY.name } };
    return slow(r, (r.request().headers()['accept'] ?? '').includes('vnd.pgrst.object') ? out : [out]);
  });
  await page.goto(path);
}

const tapProfile = async (page: Page) => {
  const link = page.locator('header a[href="/account"]:visible').first();
  await expect(link).toBeVisible();
  await page.evaluate(() => { (window as unknown as { seen: string[] }).seen = []; });
  await link.click();
};
const seen = (page: Page) => page.evaluate(() => (window as unknown as { seen: string[] }).seen);
const loading = (page: Page) => page.getByTestId('profile-loading');

async function expectNoOldPage(page: Page) {
  const s = await seen(page);
  expect(s).toContain('LOADING');
  expect(s.filter((t) => /your account|finish your profile|your dancer profile/i.test(t))).toEqual([]);
}

test.describe('Profile tap, slow network, 390x844', () => {
  test.use({ viewport: PHONE });

  for (const [name, who, home] of [
    ['finished dancer', {}, HOME.dancer],
    ['unfinished dancer', { row: { dance_role: null } }, HOME.questions],
    ['only the photo missing', { row: { avatar_url: null } }, HOME.photo],
    ['organiser', { organiser: true }, HOME.organiser],
    ['open request', { request: true }, HOME.organiser],
  ] as [string, Who, RegExp][]) {
    test(`${name}: one loading screen, then home, and Back goes to the page before`, async ({ page }) => {
      await open(page, who);
      await tapProfile(page);
      await expect(loading(page)).toBeVisible();
      await expect(page).toHaveURL(home);
      await expect(loading(page)).toHaveCount(0);
      await expectNoOldPage(page);
      await page.goBack();
      await expect(page).toHaveURL(new RegExp(`${START}$`));
    });
  }

  test('a reload of /account decides afresh, never the old page', async ({ page }) => {
    await open(page, {}, '/account');
    await expect(page).toHaveURL(HOME.dancer);
    await expectNoOldPage(page);
  });

  test('gate refused: the account page, as today', async ({ page }) => {
    await open(page, { allowed: false });
    await tapProfile(page);
    await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible();
    await expect(loading(page)).toHaveCount(0);
  });

  test('failed reads: Try again, which works when the signal is back', async ({ page }) => {
    test.setTimeout(60_000);
    await open(page, {});
    let down = true;
    await page.route(`${RPC}dancer_area_gate_v1`, (r) => (down ? r.abort() : r.fallback()));
    await tapProfile(page);
    await expect(page.getByText('We could not load this')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('heading', { name: 'Your account' })).toHaveCount(0);
    down = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page).toHaveURL(HOME.dancer);
  });
});

for (const shape of ['organiser', 'dancer', 'unknown'] as const) {
  test(`320 wide: nothing spills sideways (${shape}, loading then failed), and the tabs work`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page, { organiser: shape === 'organiser' }, '/privacy');
    const id = await page.evaluate(() => {
      const k = Object.keys(localStorage).find((x) => /^sb-.*-auth-token$/.test(x));
      return JSON.parse(localStorage.getItem(k as string) as string).user.id as string;
    });
    await page.evaluate(([i, s]) => localStorage.setItem('bc_home_shape', JSON.stringify({ id: i, shape: s })), [id, shape]);
    await page.route(`${RPC}profile_complete_v1`, () => undefined); // never answers
    await page.goto('/account');
    await expect(loading(page)).toBeVisible();
    const wide = () => loading(page).evaluate((el) => el.scrollWidth - el.clientWidth);
    if (shape !== 'unknown') await expect(loading(page).locator('nav a')).not.toHaveCount(0);
    expect(await wide()).toBeLessThanOrEqual(0);
    await expectNoHorizontalScroll(page);
    await expect(page.getByText('We could not load this')).toBeVisible({ timeout: 25_000 });
    expect(await wide()).toBeLessThanOrEqual(0);
    if (shape === 'unknown') return;
    await loading(page).locator('nav a').nth(1).click();
    await expect(page).toHaveURL(shape === 'organiser' ? /\/account\/(p3|o)/ : /\/app\/(nights|home)/);
  });
}

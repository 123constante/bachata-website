import { test, expect, type Page } from '@playwright/test';
import { ORG, ORG_NAME, OrganiserFake, json } from './helpers/organiserFake';

// New event step 1, "How often?" (docs/briefs/admin-create-flow.md, which removed the nine kind tiles this spec used to
// measure): at 390x844, 360x640 and 320x640 every choice is >= 44x44 with its text inside it, no two choices overlap, Next
// waits for an answer, and the page is never wider than the viewport.
// Read-only: every RPC is fulfilled by the fake. P3 mounts only with BOTH flags:
//   VITE_ENABLE_ORGANISER_SELF_SERVE=true VITE_ENABLE_ORGANISER_P3=true npx playwright test tests/e2e/walk-p3-create-kinds.spec.ts --project=chromium
// Without VITE_ENABLE_ORGANISER_P3=true (the e2e gate's server today) each test skips at once, so in that gate
// this spec checks nothing. Screenshots are written only with WALK_SHOTS=1, so a routine run never rewrites
// the committed walk pictures.

const SHOTS = 'docs/design/p3-create-event/walk';
const SIZES = [
  { width: 390, height: 844 },
  { width: 360, height: 640 },
  { width: 320, height: 640 },
];

async function open(page: Page, path = `/account/p3/create?o=${ORG}`, ready = 'p3-ask-next', after: (page: Page) => Promise<void> = async () => undefined) {
  const fake = new OrganiserFake({});
  await fake.install(page);
  await after(page);
  await page.route('**/rest/v1/rpc/organiser_onboarding_status_v1*', (r) =>
    json(r, {
      v: 1, gate_on: false, is_admin: false, complete: true,
      person: { complete: true, missing: [] },
      organisers: [{ id: ORG, name: ORG_NAME, role: 'owner', lifecycle: 'live', complete: true, missing: [], about: { done: true, skipped: false } }],
    }));
  await page.goto(path);
  await page.waitForLoadState('networkidle').catch(() => undefined);
  const mounted = await page.getByTestId(ready).first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
  // In the CI geometry step (e2e-smoke.yml sets P3_GEOMETRY_REQUIRED and VITE_ENABLE_ORGANISER_P3) a missing mount is a FAILURE, never a skip (r4).
  if (process.env.P3_GEOMETRY_REQUIRED) expect(mounted, '/account/p3/create must mount in CI').toBe(true);
  test.skip(!mounted && process.env.VITE_ENABLE_ORGANISER_P3 !== 'true', 'organiserP3 is off in this server: /account/p3/create is not mounted');
  // the slide-in: measure only once no animation is still running
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'), undefined, { timeout: 5_000 }).catch(() => undefined);
}

for (const size of SIZES) {
  test(`How often at ${size.width}x${size.height}: choices fit, nothing overlaps or spills sideways`, async ({ page }) => {
    if (process.env.P3_GEOMETRY_REQUIRED) expect(process.env.VITE_ENABLE_ORGANISER_P3, 'e2e-smoke.yml must set VITE_ENABLE_ORGANISER_P3=true').toBe('true');
    test.skip(process.env.VITE_ENABLE_ORGANISER_P3 !== 'true', 'organiserP3 is off: /account/p3 is not mounted');
    await page.setViewportSize(size);
    await open(page);
    await expect(page.getByTestId('p3-new-for-line'), 'an organiser never sees the admin line').toHaveCount(0);
    await expect(page.getByTestId('p3-ask-next')).toBeDisabled();
    await page.getByRole('button', { name: 'Repeats' }).click();
    await expect(page.getByTestId('p3-ask-next')).toBeDisabled();
    const r = await page.evaluate(() => {
      const problems: string[] = [];
      const all = Array.from(document.querySelectorAll<HTMLElement>('.p3-ask-choice'));
      const boxes = all.map((c) => c.getBoundingClientRect());
      all.forEach((c, i) => {
        const id = c.textContent;
        const b = boxes[i];
        if (b.width < 43.5 || b.height < 43.5) problems.push(`${id} tap ${Math.round(b.width)}x${Math.round(b.height)}`);
        if (c.scrollWidth > c.clientWidth + 2 || c.scrollHeight > c.clientHeight + 2) problems.push(`${id} text spills`);
        boxes.slice(i + 1).forEach((o) => {
          if (b.left < o.right - 0.5 && o.left < b.right - 0.5 && b.top < o.bottom - 0.5 && o.top < b.bottom - 0.5) problems.push(`${id} overlaps`);
        });
      });
      return { count: all.length, problems, wide: document.documentElement.scrollWidth - window.innerWidth };
    });
    expect.soft(r.count, 'four answers (a course is one) and three gaps').toBe(7);
    expect.soft(r.wide, 'wider than the viewport').toBeLessThanOrEqual(0);
    expect.soft(r.problems).toEqual([]);
    if (process.env.WALK_SHOTS === '1') await page.screenshot({ path: `${SHOTS}/00-how-often-${size.width}x${size.height}.png`, fullPage: true });
    await page.getByRole('button', { name: 'Every 2 weeks' }).click();
    await page.getByTestId('p3-ask-next').click();
    await expect(page).toHaveURL(/kind=weekly/);
  });
}

// An admin: "Who is it for?" first, then "For X" on every step. Made-up organisers, one with a long name and one not live.
const LONG_NAME = 'The Very Long Example Name Latin Dance Collective of South East London';
const PICKER = [
  { id: 'a0000000-0000-4000-8000-0000000000b1', name: LONG_NAME, avatar_url: null, city_id: null, lifecycle_status: 'live', is_active: null },
  { id: 'a0000000-0000-4000-8000-0000000000b2', name: 'Demo Dance Co', avatar_url: null, city_id: null, lifecycle_status: 'draft', is_active: null },
  { id: ORG, name: ORG_NAME, avatar_url: null, city_id: null, lifecycle_status: 'live', is_active: true },
  ...Array.from({ length: 12 }, (_, i) => ({ id: `a0000000-0000-4000-8000-0000000001${String(i).padStart(2, '0')}`, name: `Example Club ${i}`, avatar_url: null, city_id: null, lifecycle_status: 'live', is_active: null })),
];
const openAdmin = (page: Page) => open(page, '/account/p3/create', 'p3-who-row', async (p) => {
  await p.route('**/rest/v1/rpc/admin_is_admin*', (r) => json(r, true));
  await p.route('**/rest/v1/organiser_profiles*', (r) => json(r, PICKER));
});
for (const size of SIZES) {
  test(`admin at ${size.width}x${size.height}: picker, For line, Change, nothing spills sideways`, async ({ page }) => {
    test.skip(process.env.VITE_ENABLE_ORGANISER_P3 !== 'true', 'organiserP3 is off: /account/p3 is not mounted');
    await page.setViewportSize(size);
    await openAdmin(page);
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const small = () => page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('.p3-who-row, .p3-who-search')).filter((b) => b.getBoundingClientRect().height < 44).length);
    const shot = async (n: string) => { if (process.env.WALK_SHOTS === '1') await page.screenshot({ path: `${SHOTS}/${n}-${size.width}x${size.height}.png` }); };
    await expect(page.getByTestId('p3-who-row')).toHaveCount(PICKER.length);
    await expect(page.getByTestId('p3-who-row').first()).toContainText('Your page');
    await expect(page.getByTestId('p3-who-row').filter({ hasText: 'Demo Dance Co' })).toBeDisabled();
    expect.soft(await wide(), 'picker').toBeLessThanOrEqual(0);
    expect.soft(await small(), 'rows under 44px').toBe(0);
    await shot('10-admin-who');
    await page.getByTestId('p3-who-row').filter({ hasText: LONG_NAME }).click();
    const line = page.getByTestId('p3-new-for-line');
    await expect(line).toContainText(LONG_NAME);
    expect.soft(await wide(), 'step 1').toBeLessThanOrEqual(0);
    await shot('11-admin-step1');
    await page.getByRole('button', { name: 'One day only' }).click();
    await page.getByTestId('p3-ask-next').click();
    await expect(page).toHaveURL(/kind=one_date/);
    await expect(line).toContainText(LONG_NAME);
    expect.soft(await wide(), 'the form').toBeLessThanOrEqual(0);
    await shot('12-admin-form');
    await line.getByRole('button', { name: 'Change' }).click();
    await page.getByTestId('p3-who-row').filter({ hasText: ORG_NAME }).click();
    await expect(line).toContainText(ORG_NAME);
    await expect(page).toHaveURL(new RegExp(`kind=one_date.*o=${ORG}`));
  });
}

// review r1 F7: the FORM at 360 wide (the narrowest), whose .p3-new-time grids hold date/time inputs with an
// intrinsic width: the page is never wider than the viewport, with the form and with the Sessions sheet open.
test('form at 360x740: no sideways scroll (form and Sessions sheet)', async ({ page }) => {
  test.skip(process.env.VITE_ENABLE_ORGANISER_P3 !== 'true', 'organiserP3 is off: /account/p3 is not mounted');
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, `/account/p3/create?at=form&kind=other_dates&o=${ORG}`, 'p3-new-name');
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect.soft(await page.getByTestId('p3-new-add-date').count(), 'the add-date grid is on the form').toBe(1);
  expect.soft(await wide(), 'form wider than the viewport').toBeLessThanOrEqual(0);
  if (process.env.WALK_SHOTS === '1') await page.screenshot({ path: `${SHOTS}/01-form-other-dates-360x740.png`, fullPage: true });
  await page.getByTestId('p3-new-row-sessions').click();
  await page.getByTestId('p3-new-sess-start').first().waitFor();
  expect.soft(await wide(), 'Sessions sheet wider than the viewport').toBeLessThanOrEqual(0);
});

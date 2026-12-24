import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { animationsDone, checkOverflow, fakeSupabase, settled } from './helpers';

/**
 * The public Teachers list at both phone sizes, from the fake's prod shapes:
 * London 46, Manchester 5, Leeds 0 (active, empty), Madrid (inactive, with
 * teachers under Other cities) and an unknown slug. Every state: the page names
 * the city, nothing spills sideways (at 320 too), the controls are >= 44px tall
 * and pass colour contrast.
 */
const SHAPES = [
  { slug: 'london-gb', city: 'London', faces: 46, note: null },
  { slug: 'manchester-gb', city: 'Manchester', faces: 5, note: null },
  { slug: 'leeds-gb', city: 'Leeds', faces: 0, note: 'No teachers listed in Leeds yet. Know one?' },
  { slug: 'madrid-es', city: 'London', faces: 46, note: "Madrid is not switched on yet. Teachers there are listed below London's." },
  { slug: 'nowhere-xx', city: 'London', faces: 46, note: 'No teachers listed in that city yet. Know one?' },
] as const;

const CONTROLS = '.tcd .tc-chip, .tcd .sb, .tcd .sb-done, .tcd .s5-in, .tcd .tc-row, .tcd .s2-strip a, .tcd .cm-btn, .tcd a.cm-card, .tc-sheethost button.tc-chip';
const faces = (page: Page) => page.locator('.tcd .cm-grid a.cm-card:not(.s1-you)');

async function shortControls(page: Page) {
  return page.$$eval(CONTROLS, (els) => els
    .filter((el) => el.getClientRects().length > 0)
    .map((el) => ({ text: (el.textContent ?? '').trim().slice(0, 40), h: Math.round(el.getBoundingClientRect().height) }))
    .filter((c) => c.h < 44));
}

async function contrast(page: Page, scope: string) {
  const r = await new AxeBuilder({ page }).options({ preload: false }).include(scope).withRules(['color-contrast']).analyze();
  return r.violations.flatMap((v) => v.nodes.map((n) => `${n.target.join(' ')} ${process.env.AXE_DEBUG ? n.failureSummary : ''}`.trim()));
}

for (const s of SHAPES) {
  test(`teachers /city/${s.slug}/teachers`, async ({ page }) => {
    await fakeSupabase(page);
    await page.goto(`/city/${s.slug}/teachers`);
    await expect(page.getByRole('button', { name: `Teachers in ${s.city}. Change city` })).toBeVisible();
    await expect(faces(page)).toHaveCount(s.faces);
    await expect(page).toHaveTitle(new RegExp(`Bachata Teachers in ${s.city}`));
    await settled(page);
    await animationsDone(page);
    await expect(page.locator('.tcd .s5b-cw')).toHaveText(s.city);
    await expect(page.locator('.tcd .s5b-cw')).toHaveCSS('opacity', '1');
    if (s.note) await expect(page.getByText(s.note)).toBeVisible();
    else await expect(page.getByRole('button', { name: 'Tell us' })).toHaveCount(0);
    expect(await checkOverflow(page)).toEqual([]);
    expect(await shortControls(page)).toEqual([]);
    expect(await contrast(page, '.tcd .cm-wrap')).toEqual([]);
    await page.screenshot({ path: `${process.env.AUTO_WALK_DIR ?? 'test-results/auto-walk'}/${test.info().project.name}-` + `teachers-${s.slug}` + '.png' });

    // Narrowest phone: nothing spills sideways.
    const size = page.viewportSize()!;
    await page.setViewportSize({ width: 320, height: size.height });
    expect(await checkOverflow(page)).toEqual([]);
    await page.setViewportSize(size);

    // The city sheet: active cities only, every row a full tap.
    await page.getByRole('button', { name: /Change city$/ }).click();
    await expect(page.locator('.tc-sheet .tc-row')).toHaveCount(3);
    expect(await shortControls(page)).toEqual([]);
  });
}

test('pick a style, search, open a teacher and come Back to the same place', async ({ page }) => {
  await fakeSupabase(page);
  await page.goto('/city/london-gb/teachers');
  await expect(faces(page)).toHaveCount(46);
  await settled(page);

  // The bar belongs to the screen, not to the end of the page.
  const fab = await page.locator('.tcd .sb-fab').boundingBox();
  const vh = page.viewportSize()!.height;
  expect(fab!.y + fab!.height).toBeLessThanOrEqual(vh);
  expect(fab!.y).toBeGreaterThan(vh - 100);

  // Search never covers the Dance style button.
  const apart = async () => {
    const [a, b] = [await page.locator('.tcd .tc-style').boundingBox(), await page.locator('.tcd .sb-fab').boundingBox()];
    return a!.x + a!.width <= b!.x;
  };
  expect(await apart()).toBe(true);

  await page.locator('.tcd .tc-style').click();
  const sheet = page.getByRole('dialog', { name: 'Which style?' });
  await expect(sheet).toBeVisible();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${process.env.AUTO_WALK_DIR ?? 'test-results/auto-walk'}/${test.info().project.name}-` + 'teachers-style-sheet' + '.png' });
  const drawn = await page.locator('.tc-sheethost .tc-sheet').boundingBox();
  expect(Math.abs(drawn!.y + drawn!.height - page.viewportSize()!.height)).toBeLessThanOrEqual(2);
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await page.locator('.tcd .tc-style').click();
  await sheet.getByRole('button', { name: 'Cha cha cha' }).click();
  await expect(faces(page)).toHaveCount(4);

  await page.getByRole('button', { name: /^Search by name/ }).click();
  const box = page.getByRole('textbox', { name: 'Search by name' });
  const dock = await page.locator('.tcd .sb-dock').boundingBox();
  expect(dock!.y + dock!.height).toBeLessThanOrEqual(vh);
  await box.fill('zzzz');
  await expect(page.getByRole('button', { name: 'Show all teachers' })).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${process.env.AUTO_WALK_DIR ?? 'test-results/auto-walk'}/${test.info().project.name}-` + 'teachers-no-match' + '.png' });
  await page.getByRole('button', { name: 'Show all teachers' }).click();
  await expect(faces(page)).toHaveCount(46);
  await page.getByRole('button', { name: 'Done' }).click();

  await page.evaluate(() => window.scrollTo(0, 600));
  await page.waitForTimeout(800);
  expect(await apart()).toBe(true);
  const y = await page.evaluate(() => window.scrollY);
  const face = faces(page).nth(14);
  const href = await face.getAttribute('href');
  // The click must not scroll first, or the place measured above is not the place left.
  await face.dispatchEvent('click');
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  await page.goBack();
  await expect(faces(page)).toHaveCount(46);
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(Math.round(y));
});

test('/teachers sends a new visitor to London', async ({ page }) => {
  await fakeSupabase(page);
  await page.goto('/teachers');
  await expect(page).toHaveURL(/\/city\/london-gb\/teachers$/);
  await expect(page.getByRole('button', { name: 'Teachers in London. Change city' })).toBeVisible();
});

test('Tell us opens the listing request form', async ({ page }) => {
  await fakeSupabase(page);
  await page.goto('/city/leeds-gb/teachers');
  await page.getByRole('button', { name: 'Tell us' }).click();
  await expect(page.locator('.tcd .cm-empty form')).toBeVisible();
  expect(await checkOverflow(page)).toEqual([]);
});

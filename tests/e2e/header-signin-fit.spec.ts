import { test, expect, type Route } from '@playwright/test';

// The signed-out header must keep "Sign in" fully on screen at every width
// where the desktop nav shows. At md widths the logo, five nav links and a
// fixed-width search box used to push the link off the right edge.
for (const width of [360, 390, 768, 820, 900, 1024, 1280]) {
  test(`Sign in stays inside the viewport @${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/vendors/header-signin-probe');
    const link = page.getByTestId('header-sign-in-link');
    // Auth resolves after the deferred Supabase client loads, or its 8s deadline.
    await expect(link).toBeVisible({ timeout: 30_000 });
    const box = await link.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
  });
}

const json = (route: Route, body: unknown) =>
  route.fulfill({ status: 200, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

// Moved here from organiser-onboarding.spec.ts (deleted in D1; login launch gate step 6): signed out,
// the header Sign in link is a 44px target and returns to the current page.
for (const width of [390, 1280]) {
  test(`signed out @${width}, the header Sign in link returns to the current page`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route('**/auth/v1/**', (route) => json(route, {}));
    await page.route('**/rest/v1/**', (route) => json(route, []));
    await page.goto('/for-organisers?q=1');
    const link = page.getByTestId('header-sign-in-link');
    await expect(link).toBeVisible();
    const box = (await link.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
    await link.click();
    await expect(page).toHaveURL(/\/auth\?mode=signin&returnTo=%2Ffor-organisers%3Fq%3D1$/);
  });
}

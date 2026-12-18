import { test, expect, type Page, type Route } from '@playwright/test';
import { ME, projectRef } from './helpers/organiserFake';

// Going faces C at phone sizes (390x844 and 360x640): the REAL RsvpBlock -> faces tile -> GoingSheet,
// mounted by tests/e2e/harness/goingFacesHarness.tsx in the dev server's module graph (/event is SSR and
// 500s with the placeholder key, so the route itself cannot be reached here). Every RPC is route-mocked
// with prod shapes (survey 2026-12-18, 200 live nights: max 50 going, 180 initial faces vs 33 dancer
// faces, longest dancer first name 26 characters). The going switch is OFF in dev builds, so the one
// module that holds it is served with the switch on.
//
// Asserts: tile faces + line sit inside the viewport and long names truncate (no sideways scroll);
// the sheet fits the screen and scrolls to its Close; the signed-out gate's two buttons are >= 44px
// tall and both open /auth sign-up returning to the same night.

const OCC = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const LONG = 'Maximiliana-Alessandrinaa'; // 25 chars; the survey's longest is 26
const SIZES = [{ width: 390, height: 844 }, { width: 360, height: 640 }];

type Face = { kind: 'dancer' | 'initial'; dancer_profile_id: string | null; first_name: string | null; photo_url: string | null };
const facesFor = (signedIn: boolean, n: number): Face[] =>
  Array.from({ length: n }, (_, i) => {
    const dancer = i % 6 === 0;
    if (!signedIn) return { kind: dancer ? 'dancer' : 'initial', dancer_profile_id: null, first_name: null, photo_url: null };
    return { kind: dancer ? 'dancer' : 'initial', dancer_profile_id: dancer ? `d000000${i}` : null, first_name: `${LONG}${i}`, photo_url: null };
  });

const json = (r: Route, body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

async function open(page: Page, signedIn: boolean, total = 50) {
  // The going switch, on (dev builds fold it off): the module as Vite serves it, one line flipped.
  await page.route('**/src/lib/goingCheckin.ts*', async (r) => {
    const res = await r.fetch();
    const body = (await res.text()).replace(/GOING_CHECKIN_ENABLED\s*=\s*readSwitch\(\)/, 'GOING_CHECKIN_ENABLED = true');
    await r.fulfill({ response: res, body });
  });
  if (signedIn) {
    const user = { id: ME, aud: 'authenticated', role: 'authenticated', email: 'dancer@example.test', user_metadata: {} };
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: ME, role: 'authenticated' })}.sig`;
    await page.addInitScript(
      ({ value, ref }) => localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify(value)),
      { value: { access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: 'r', user }, ref: projectRef },
    );
    await page.route('**/auth/v1/**', (r) => (r.request().url().includes('/auth/v1/user') ? json(r, user) : json(r, {})));
  } else {
    await page.route('**/auth/v1/**', (r) => json(r, { message: 'no session' }, 401));
  }
  await page.route('**/rest/v1/**', (r) => {
    const fn = new URL(r.request().url()).pathname.match(/\/rpc\/([a-z0-9_]+)$/)?.[1];
    const body = (r.request().postDataJSON?.() ?? {}) as { p_limit?: number };
    if (fn === 'get_nights_going_people_v1') {
      return json(r, [{ occurrence_id: OCC, going_count: total, people: facesFor(signedIn, Math.min(total, body.p_limit ?? 8)) }]);
    }
    if (fn === 'get_my_going_v1') return json(r, { upcoming: [], past: [] });
    return json(r, fn ? null : []);
  });
  await page.goto('/auth');
  await page.waitForLoadState('domcontentloaded');
  await page.evaluate(async ({ url, signedIn }) => {
    const mod = await import(/* @vite-ignore */ url);
    mod.mount(signedIn);
  }, { url: '/tests/e2e/harness/goingFacesHarness.tsx', signedIn });
  await expect(page.getByTestId('going-faces')).toBeVisible();
}

const noSidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

for (const size of SIZES) {
  test.describe(`going faces at ${size.width}x${size.height}`, () => {
    test.use({ viewport: size });

    test('signed in: tile inside the viewport, long names truncate, sheet scrolls to Close', async ({ page }) => {
      await open(page, true);
      const tile = page.getByTestId('going-faces');
      await expect(tile.getByTestId('face-initial')).toHaveCount(5);
      const line = page.getByTestId('going-names');
      await expect(line).toContainText(`${LONG}0`);
      const geo = await line.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, overflow: el.scrollWidth > el.clientWidth, ellipsis: getComputedStyle(el).textOverflow };
      });
      expect(geo.left).toBeGreaterThanOrEqual(0);
      expect(geo.right).toBeLessThanOrEqual(size.width);
      expect(geo.overflow).toBe(true); // the long line is cut, not wrapped or pushed off screen
      expect(geo.ellipsis).toBe('ellipsis');
      expect(await noSidewaysScroll(page)).toBe(true);
      const tb = await tile.boundingBox();
      expect(tb!.height).toBeGreaterThanOrEqual(44);

      await tile.click();
      const sheet = page.getByTestId('going-sheet');
      await expect(sheet).toBeVisible();
      await expect(page.getByTestId('sheet-name')).toHaveCount(50);
      const s = await sheet.evaluate((el) => ({ top: el.getBoundingClientRect().top, bottom: el.getBoundingClientRect().bottom, scrolls: el.scrollHeight > el.clientHeight }));
      expect(s.top).toBeGreaterThanOrEqual(0);
      expect(s.bottom).toBeLessThanOrEqual(size.height + 0.5);
      expect(s.scrolls).toBe(true);
      // Every name stays inside its own cell (ellipsis), none spills over a neighbour or off screen.
      const names = await page.getByTestId('sheet-name').evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          const cell = el.parentElement!.getBoundingClientRect();
          return { inCell: r.left >= cell.left - 0.5 && r.right <= cell.right + 0.5, right: r.right, ellipsis: getComputedStyle(el).textOverflow };
        }));
      for (const n of names) {
        expect(n.inCell).toBe(true);
        expect(n.right).toBeLessThanOrEqual(size.width);
        expect(n.ellipsis).toBe('ellipsis');
      }
      const close = page.getByTestId('sheet-close');
      await close.scrollIntoViewIfNeeded();
      const cb = await close.boundingBox();
      expect(cb!.y + cb!.height).toBeLessThanOrEqual(size.height + 0.5);
      expect(cb!.height).toBeGreaterThanOrEqual(44);
      expect(await noSidewaysScroll(page)).toBe(true);
      await close.click();
      await expect(sheet).toHaveCount(0);
    });

    for (const button of ['gate-google', 'gate-whatsapp'] as const) {
      test(`signed out: blurred names, gate fits, ${button} opens sign-up back to the same night`, async ({ page }) => {
        await open(page, false);
        await expect(page.getByTestId('going-name-blurred')).toHaveCount(2);
        expect(await noSidewaysScroll(page)).toBe(true);
        await page.getByTestId('going-faces').click();
        await expect(page.getByTestId('sheet-gate')).toBeVisible();
        await expect(page.getByTestId('sheet-name')).toHaveCount(0);
        const sheet = await page.getByTestId('going-sheet').boundingBox();
        expect(sheet!.y + sheet!.height).toBeLessThanOrEqual(size.height + 0.5);
        const btn = page.getByTestId(button);
        await btn.scrollIntoViewIfNeeded();
        const bb = await btn.boundingBox();
        expect(bb!.height).toBeGreaterThanOrEqual(44);
        expect(bb!.x).toBeGreaterThanOrEqual(0);
        expect(bb!.x + bb!.width).toBeLessThanOrEqual(size.width);
        expect(bb!.y + bb!.height).toBeLessThanOrEqual(size.height + 0.5);
        await btn.click();
        const landed = await page.getByTestId('harness-auth').textContent();
        const url = new URL(landed!, 'http://x');
        expect(url.pathname).toBe('/auth');
        expect(url.searchParams.get('mode')).toBe('signup');
        expect(url.searchParams.get('returnTo')).toContain(`occurrenceId=${OCC}`);
        expect(url.searchParams.get('returnTo')).toMatch(/^\/event\//);
      });
    }
  });
}

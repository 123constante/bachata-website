import { test, expect, type Page, type Route } from '@playwright/test';
import { deflateSync } from 'node:zlib';
import { projectRef } from './helpers/organiserFake';

// P311 walk at 390x844: a failed winner photo upload shows the red error, keeps what was typed on an earlier
// step, and fires exactly ONE report_client_error_v1 call with a fixed tag (no file name, user id or token).
// Every Supabase call is mocked by page.route; tokens are fake. NOT in the test:e2e list. Run (flag on):
//   VITE_ENABLE_RAFFLE_V2=true npx playwright test tests/e2e/raffle-photo-failure-walk.spec.ts --project=chromium
// NEEDS A PRODUCTION BUILD: the reporter is off when import.meta.env.DEV is true (the default `npm run dev` webServer), so the
// report assertion only holds against a built app served on 127.0.0.1:4173 (reuseExistingServer). Screenshots go to test-results/. The photo step is first, so "earlier step" input is made by uploading once,
// typing the name on step 2 and going Back to the photo step before the failing pick.

const WIN = '/raffle/win/photo-walk-token';
const ME = '11111111-1111-4111-8111-111111111111';
const FILE_NAME = 'secret-holiday-selfie.png';
const NIGHT = { occurrence_id: 'occ-a', title: 'Ritmo Friday', start_local: '2026-11-27T20:00:00' };
const WIN_OK = { ok: true, first_name: 'Maya', win: { id: 'win-1', state: 'claimed' }, open_nights: [NIGHT] };
// Photo and first name missing, so the steps are Photo then Name.
const ROW = { profile_id: 'p1', avatar_url: null, first_name: null, dance_role: 'Lead', based_city_id: 'c1', nationality: 'GB', languages: ['en'] };

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');

/** A 640x640 noisy RGB PNG: varied enough to pass the blank-photo check. */
function noisePng(): Buffer {
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t: string, d: Buffer) => { const body = Buffer.concat([Buffer.from(t), d]); const n = Buffer.alloc(4); n.writeUInt32BE(d.length); const s = Buffer.alloc(4); s.writeUInt32BE(crc(body)); return Buffer.concat([n, body, s]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(640, 0); ihdr.writeUInt32BE(640, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc(640 * (1 + 640 * 3));
  for (let i = 0; i < raw.length; i++) raw[i] = i % (1 + 640 * 3) === 0 ? 0 : (i * 7919 + (i >> 3) * 104729) & 255;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

async function setup(page: Page, upload: (route: Route, n: number) => Promise<void> | void) {
  const user = { id: ME, aud: 'authenticated', role: 'authenticated', email: 'walk@example.test', is_anonymous: false, user_metadata: {} };
  const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: ME, role: 'authenticated' })}.sig`;
  await page.addInitScript(
    ({ value, ref }) => localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify(value)),
    { value: { access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: 'r', user }, ref: projectRef },
  );
  await page.route('**/auth/v1/**', (route) => (route.request().url().includes('/auth/v1/user') ? json(route, user) : json(route, {})));
  const reports: Record<string, unknown>[] = [];
  const answers: Record<string, unknown> = { raffle_win_claim_link_v1: WIN_OK, my_profile_missing_v2: { profile_id: 'p1', missing: [], values: { surname: 'Reyes', instagram: 'maya', phone: '1', dance_styles: ['x'], bio: 'b' } }, my_dancer_edit_v1: ROW, save_my_dancer_profile_v2: {}, report_client_error_v1: null };
  await page.route('**/rest/v1/**', (route) => {
    const rpc = new URL(route.request().url()).pathname.match(/\/rpc\/([a-z0-9_]+)$/)?.[1];
    if (rpc === 'report_client_error_v1') reports.push(route.request().postDataJSON() as Record<string, unknown>);
    return json(route, rpc && rpc in answers ? answers[rpc] : []);
  });
  // The face model does not load here, so the check lets the noise photo pass.
  await page.route('**/mediapipe/**', (route) => route.abort());
  // The background removal, answered at once with the photo itself (the real model is not loaded in tests).
  await page.route('**/photo-cutout/worker.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "onmessage = (e) => { postMessage({ type: 'ready' }); postMessage({ type: 'done', photo: e.data.photo }); };" }));
  let n = 0;
  await page.route('**/functions/v1/storage-sign-upload', async (route) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    await upload(route, ++n);
  });
  return reports;
}

const CORS = { 'access-control-allow-origin': '*' };
const choose = async (page: Page) => {
  await page.getByTestId('face-input').setInputFiles({ name: FILE_NAME, mimeType: 'image/png', buffer: noisePng() });
  await page.getByTestId('face-next').click();
  await page.getByTestId('face-use').click({ timeout: 20_000 });
};

test.use({ viewport: { width: 390, height: 844 } });

for (const [label, fail] of [
  ['request aborted', (route: Route) => route.abort('failed')],
  ['server 500', (route: Route) => route.fulfill({ status: 500, headers: CORS, contentType: 'application/json', body: JSON.stringify({ reason: 'boom' }) })],
] as const) {
  test(`photo upload ${label}: error shown, input kept, one report`, async ({ page }) => {
    const reports = await setup(page, (route, n) => (n === 1
      ? route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify({ ok: true, publicUrl: 'https://img.test/a.png' }) })
      : fail(route)));
    await page.goto(WIN);
    await page.getByRole('button', { name: 'Choose my night' }).click();
    await page.getByRole('button', { name: /Ritmo Friday/ }).first().click();
    await page.getByRole('group', { name: /Upcoming dates/ }).getByRole('button').first().click();
    await page.getByRole('button', { name: 'Lock this night' }).click();

    // Step 1: first upload works, Continue, type the name on step 2, go Back.
    await expect(page.getByRole('heading', { name: 'Add a photo of you' })).toBeVisible({ timeout: 20_000 });
    await choose(page);
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByLabel('First name').fill('Zed');
    await page.getByRole('button', { name: 'Back' }).first().click();
    await expect(page.getByRole('heading', { name: 'Add a photo of you' })).toBeVisible();
    expect(reports).toHaveLength(0);

    // The second pick fails.
    await choose(page);
    const alert = page.getByRole('alert');
    await expect(alert).toBeVisible();
    await expect(alert).toHaveCSS('color', 'rgb(255, 122, 112)');
    await page.screenshot({ path: `test-results/raffle-photo-failure-${label.replace(/ /g, '-')}.png` });
    await expect.poll(() => reports.length).toBe(1);
    await page.waitForTimeout(500);
    expect(reports).toHaveLength(1);
    const message = String(reports[0].p_message);
    expect(message.startsWith('Error: raffle_photo:upload:')).toBe(true);
    // The win token stays in p_route: PRE-EXISTING for every client error, the server scrubs it to [token] (P311 review note).
    // So the token is checked in the message and fingerprint only; file name, "secret" and the user id are checked everywhere.
    for (const leak of [FILE_NAME, 'secret', ME]) expect(JSON.stringify(reports[0])).not.toContain(leak);
    expect(`${message} ${String(reports[0].p_fingerprint)}`).not.toContain('photo-walk-token');

    // The new photo is still in hand: Cancel drops it, the first photo stays.
    await page.getByTestId('face-cancel').click();
    // Earlier typed input survived the failure.
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByLabel('First name')).toHaveValue('Zed');
  });
}

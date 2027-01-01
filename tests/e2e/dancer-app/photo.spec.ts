import { test, expect, type Page } from '@playwright/test';
import { PHONE, OrganiserFake, expectNoHorizontalScroll, json, refuse } from '../helpers/organiserFake';

// /app/me/photo at 390x844 (W2d): pick -> crop -> preview -> upload -> save -> delete, with the
// gate, the profile read, the save RPC and the two storage functions mocked at the network layer.
// Asserts the ORDER of the network calls and takes a screenshot of every state.

const SHOTS = 'test-results/face-photo3-a3';
// The person's OWN upload (under avatars/u/<uid>/): the only kind the flow deletes (W2d fix d515401).
const UID = '11111111-1111-4111-8111-111111111111';
const OLD_KEY = `avatars/u/${UID}/old.jpg`;
const OLD = `https://img.example/${OLD_KEY}`;
// A legacy / admin-uploaded photo outside the own prefix: replaced, never deleted.
const LEGACY = 'https://img.example/old.jpg';
const NEW = 'https://img.example/new.jpg';

const profile = (avatar: string | null) => ({
  profile_id: 'b1000000-0000-4000-8000-000000000001', user_id: UID,
  display_name: null, first_name: 'Ana', surname: null, hide_surname_publicly: false,
  based_city_id: 'c1000000-0000-4000-8000-000000000001', city_name: 'London', dance_role: 'Follower',
  nationality: null, languages: [], bio: null, instagram: null, facebook: null, website_url: null, whatsapp: null,
  show_whatsapp_publicly: true, avatar_url: avatar, dance_started_year: null, favorite_styles: [], favorite_songs: [],
  achievements: [], other_roles: [], is_active: true, erase_requested_at: null, linked_from_admin: false,
  complete: avatar !== null, strength: { pct: avatar ? 70 : 55, next_step: avatar ? 'started_year' : 'photo', missing: avatar ? ['started_year'] : ['photo'] },
});

async function setup(page: Page, opts: { avatar?: string | null; uploadFails?: number; saveFails?: boolean } = {}) {
  const order: string[] = [];
  let uploads = 0;
  const avatar = opts.avatar === undefined ? OLD : opts.avatar;
  const fake = new OrganiserFake({ noOrganiser: true });
  await fake.install(page);
  // The test picture is a drawing, so the face model is kept from loading: the check answers "unchecked" and lets it through.
  await page.route('**/mediapipe/**', (r) => r.abort());
  // The background removal, answered at once with the photo itself (the real model is not loaded in tests).
  await page.route('**/photo-cutout/worker.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "onmessage = (e) => { postMessage({ type: 'ready' }); postMessage({ type: 'done', photo: e.data.photo }); };" }));
  await page.route('**/functions/v1/photo-face-check', (r) => json(r, { result: 'real' }));
  await page.route('**/rest/v1/rpc/dancer_area_gate_v1', (r) => json(r, { open: false, allowed: true }));
  await page.route('**/rest/v1/rpc/my_dancer_edit_v1', (r) => json(r, profile(avatar)));
  await page.route('**/rest/v1/rpc/save_my_dancer_profile_v2', (r) => {
    order.push(`save:${JSON.stringify(r.request().postDataJSON())}`);
    return opts.saveFails ? refuse(r, 'rate_limited') : json(r, profile(NEW));
  });
  await page.route('**/functions/v1/storage-sign-upload', (r) => {
    uploads += 1;
    order.push('upload');
    if (uploads <= (opts.uploadFails ?? 0)) return r.fulfill({ status: 500, body: 'x' });
    return json(r, { ok: true, publicUrl: NEW, key: 'avatars/u/x.jpg' });
  });
  await page.route('**/functions/v1/storage-delete-object', (r) => {
    order.push(`delete:${JSON.stringify(r.request().postDataJSON())}`);
    return json(r, { ok: true });
  });
  return { order };
}

/** A real JPEG made in the page (a 600x800 portrait gradient), as bytes. */
async function makeJpeg(page: Page, w = 600, h = 800, noise = 0) {
  const b64 = await page.evaluate(([W, H, N]) => {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#d58be6'); grad.addColorStop(1, '#ff7a66');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(W / 2, H * 0.38, W * 0.17, H * 0.2, 0, 0, 7); g.fill();
    if (N) { // grain, so the file weighs what a real phone photo does
      const d = g.getImageData(0, 0, W, H);
      for (let i = 0; i < d.data.length; i += 1) if (i % 4 !== 3) d.data[i] += (Math.random() - 0.5) * N;
      g.putImageData(d, 0, 0);
    }
    return c.toDataURL('image/jpeg', 0.9).split(',')[1];
  }, [w, h, noise]);
  return Buffer.from(b64, 'base64');
}

test.describe('photo screen 390x844', () => {
  test.use({ viewport: PHONE });

  test('replace: pick, crop, preview, upload -> save -> delete old, then back to Me', async ({ page }) => {
    const { order } = await setup(page);
    await page.goto('/app/me/photo');
    await expect(page.getByTestId('face-pick')).toBeVisible();
    // One "Upload photo" input, no capture: the phone's picker offers the camera and the library.
    await expect(page.locator('input[type=file]')).toHaveCount(1);
    await expect(page.getByTestId('face-input')).not.toHaveAttribute('capture', /./);
    await page.screenshot({ path: `${SHOTS}/1-pick.png` });
    await page.getByTestId('face-input').setInputFiles({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: await makeJpeg(page) });
    await expect(page.getByTestId('face-move-box')).toBeVisible();
    await expectNoHorizontalScroll(page);
    await page.screenshot({ path: `${SHOTS}/2-crop.png` });
    await page.getByTestId('face-move-box').focus();
    await page.keyboard.press('+');
    await page.keyboard.press('ArrowLeft');
    await page.getByTestId('face-next').click();
    await expect(page.getByTestId('face-preview')).toBeVisible();
    await expect(page.getByText('This is how people will see you.')).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/3-preview.png` });
    await page.getByTestId('face-use').click();
    await expect(page).toHaveURL(/\/app\/me$/);
    expect(order).toEqual(['upload', `save:${JSON.stringify({ p_payload: { avatar_url: NEW } })}`, `delete:${JSON.stringify({ keys: [OLD_KEY] })}`]);
  });

  test('replace a legacy foreign photo: upload -> save, and NO delete', async ({ page }) => {
    const { order } = await setup(page, { avatar: LEGACY });
    await page.goto('/app/me/photo');
    await page.getByTestId('face-input').setInputFiles({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: await makeJpeg(page) });
    await page.getByTestId('face-next').click();
    await page.getByTestId('face-use').click();
    await expect(page).toHaveURL(/\/app\/me$/);
    expect(order).toEqual(['upload', `save:${JSON.stringify({ p_payload: { avatar_url: NEW } })}`]);
  });

  test('refused file: reason shown, pick again', async ({ page }) => {
    await setup(page);
    await page.goto('/app/me/photo');
    await page.getByTestId('face-input').setInputFiles({ name: 'a.heic', mimeType: 'image/heic', buffer: Buffer.from('x') });
    await expect(page.getByTestId('face-wrong')).toContainText('This phone photo type (HEIC) cannot be opened here.');
    await expect(page.getByTestId('face-wrong')).toContainText('Pick another photo');
    await page.screenshot({ path: `${SHOTS}/4-refused.png` });
  });

  test('upload fails then retry keeps the crop; no save, no delete before success', async ({ page }) => {
    const { order } = await setup(page, { uploadFails: 1 });
    await page.goto('/app/me/photo');
    await page.getByTestId('face-input').setInputFiles({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: await makeJpeg(page) });
    await page.getByTestId('face-next').click();
    await page.getByTestId('face-use').click();
    await expect(page.getByTestId('face-failure')).toBeVisible();
    expect(order).toEqual(['upload']);
    await page.screenshot({ path: `${SHOTS}/5-upload-failed.png` });
    await page.getByTestId('face-use').click();
    await expect(page).toHaveURL(/\/app\/me$/);
    expect(order.map((o) => o.split(':')[0])).toEqual(['upload', 'upload', 'save', 'delete']);
  });

  test('sign-up with a real 8-12 MB photo: no signal keeps the crop, then a retry saves', async ({ page }) => {
    const { order } = await setup(page, { avatar: null });
    await page.goto('/app/me/photo?return=/app/welcome');
    const buffer = await makeJpeg(page, 3024, 4032, 180);
    expect(buffer.length / 1024 / 1024).toBeGreaterThan(8);
    expect(buffer.length / 1024 / 1024).toBeLessThan(12);
    await page.getByTestId('face-input').setInputFiles({ name: 'IMG_1.jpg', mimeType: 'image/jpeg', buffer });
    await page.getByTestId('face-next').click();
    const sent: number[] = [];
    await page.route('**/functions/v1/storage-sign-upload', (r) => {
      sent.push(r.request().postDataBuffer()?.length ?? 0);
      return sent.length === 1 ? r.abort('internetdisconnected') : r.fallback();
    });
    await page.getByTestId('face-use').click();
    await expect(page.getByTestId('face-failure')).toHaveText('Photo upload failed. Check your connection and try again.');
    await expect(page.getByTestId('face-preview')).toBeVisible();
    await expectNoHorizontalScroll(page);
    await page.screenshot({ path: `${SHOTS}/8-big-no-signal.png` });
    await page.getByTestId('face-use').click();
    await expect.poll(() => order.map((o) => o.split(':')[0])).toEqual(['upload', 'save']);
    expect(Math.max(...sent)).toBeLessThan(5 * 1024 * 1024);
  });

  test('save fails: INTERFACE copy, old photo never deleted', async ({ page }) => {
    const { order } = await setup(page, { saveFails: true });
    await page.goto('/app/me/photo');
    await page.getByTestId('face-input').setInputFiles({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: await makeJpeg(page) });
    await page.getByTestId('face-next').click();
    await page.getByTestId('face-use').click();
    await expect(page.getByTestId('face-failure')).toContainText('Wait a few minutes');
    await page.screenshot({ path: `${SHOTS}/6-save-failed.png` });
    expect(order.some((o) => o.startsWith('delete'))).toBe(false);
  });

  test('the background cannot be removed: once, try again; twice, the original is accepted and saved', async ({ page }) => {
    const { order } = await setup(page);
    await page.route('**/photo-cutout/worker.js', (r) => r.abort());
    await page.goto('/app/me/photo');
    await page.getByTestId('face-input').setInputFiles({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: await makeJpeg(page) });
    await page.getByTestId('face-next').click();
    await expect(page.getByRole('heading', { name: 'That did not work' })).toBeVisible();
    await expect(page.getByTestId('face-as-is')).toHaveCount(0);
    await page.getByTestId('face-cut-again').click();
    await page.getByTestId('face-as-is').click();
    await expectNoHorizontalScroll(page);
    expect(order).toEqual([]);
    await page.getByTestId('face-use').click();
    await expect(page).toHaveURL(/\/app\/me$/);
    expect(order.map((o) => o.split(':')[0])).toEqual(['upload', 'save', 'delete']);
  });

  test('first photo: no delete call; offline disables Use this photo', async ({ page, context }) => {
    const { order } = await setup(page, { avatar: null });
    await page.goto('/app/me/photo?return=/app/home');
    await page.getByTestId('face-input').setInputFiles({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: await makeJpeg(page, 800, 600) });
    await page.getByTestId('face-next').click();
    await expect(page.getByTestId('face-use')).toBeEnabled(); // the background is off before the signal goes
    await context.setOffline(true);
    await expect(page.getByTestId('face-use')).toBeDisabled();
    await page.screenshot({ path: `${SHOTS}/7-offline.png` });
    await context.setOffline(false);
    await page.getByTestId('face-use').click();
    // The pick URL also ends in /app/home (?return=), so wait for the calls and the path, not the string.
    await expect.poll(() => order.map((o) => o.split(':')[0])).toEqual(['upload', 'save']);
    await expect.poll(() => new URL(page.url()).pathname).toBe('/app/home');
  });
});

// The poster sign-up look needs VITE_ENABLE_DANCER_SIGNUP_POSTER and VITE_ENABLE_GIG_POSTER on the server; the rule holds in both looks.
for (const size of [{ width: 320, height: 568 }, { width: 320, height: 640 }, PHONE]) {
  test(`sign-up photo at ${size.width}x${size.height}: the main button of every step is on screen without scrolling`, async ({ page }) => {
    await page.setViewportSize(size);
    await setup(page, { avatar: null });
    await page.route('**/rest/v1/rpc/save_my_dancer_profile_v2', (r) => r.fulfill({ status: 500, body: 'x' })); // the longest failure words
    const shot = (n: string) => page.screenshot({ path: `${SHOTS}/signup-${size.width}x${size.height}-${n}.png` });
    const onScreen = async (id: string) => {
      await expect(page.getByTestId(id)).toBeInViewport({ ratio: 1 });
      await expectNoHorizontalScroll(page);
    };
    await page.goto('/app/me/photo?return=/app/welcome');
    await onScreen('face-pick');
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await shot('1-start');
    await page.getByTestId('face-input').setInputFiles({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: await makeJpeg(page) });
    await onScreen('face-next');
    await shot('2-move');
    await page.getByTestId('face-next').click();
    await expect(page.getByTestId('face-use')).toBeEnabled({ timeout: 30_000 });
    await onScreen('face-use');
    await shot('3-preview');
    await page.getByTestId('face-use').click();
    await expect(page.getByTestId('face-failure')).toBeVisible();
    await onScreen('face-use');
    await shot('4-failed');
    // The words are above the buttons, not behind them.
    const hidden = async () => {
      const words = await page.getByTestId('face-failure').boundingBox();
      const buttons = await page.getByTestId('photo-actions').boundingBox();
      return Math.max(0, words!.y + words!.height - buttons!.y);
    };
    await expect.poll(hidden).toBeLessThanOrEqual(1);
  });
}

test('sign-up step 4 on /app/welcome at 320x568: one "Upload photo", the main button on screen without scrolling', async ({ page }) => {
  test.skip(process.env.VITE_ENABLE_DANCER_SIGNUP_POSTER !== 'true', 'the poster questions are off on this server');
  await page.setViewportSize({ width: 320, height: 568 });
  await setup(page, { avatar: null });
  // Steps 1 to 3 answered: only the photo is missing.
  const upToPhoto = { ...profile(null), dance_started_year: 2020, favorite_styles: ['Sensual'], looking_for_partner: false, buyer_roles: ['dancer'] };
  await page.route('**/rest/v1/rpc/my_dancer_edit_v1', (r) => json(r, upToPhoto));
  await page.goto('/app/welcome');
  await expect(page.getByTestId('face-pick')).toHaveText('Upload photo');
  await expect(page.getByTestId('face-pick')).toBeInViewport({ ratio: 1 });
  await expectNoHorizontalScroll(page);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.screenshot({ path: `${SHOTS}/welcome-320x568.png` });
});

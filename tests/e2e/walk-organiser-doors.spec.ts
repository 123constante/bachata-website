import { test, expect, type Page } from '@playwright/test';
import { ME, OrganiserFake, expectNoHorizontalScroll, json } from './helpers/organiserFake';

// The organiser front door (/add-events): every one of its 12 screens and the add-venue sheet, at 390x844 and 320x568,
// with the server faked. Each screen: the drawn title, nothing wider than the phone, nothing cut off sideways, and every
// control at least 44px high. The door mounts only with its switch on:
//   VITE_ENABLE_ORGANISER_DOOR=true npx playwright test tests/e2e/walk-organiser-doors.spec.ts --project=chromium --trace off
// WALK_SHOTS=<folder> also saves a picture of each screen (to hold next to the prototype's spec pictures).

test.skip(process.env.VITE_ENABLE_ORGANISER_DOOR !== 'true', 'the front door is switched off in this server');
const SHOTS = process.env.WALK_SHOTS;
const LEEDS = { id: 'c-birm', name: 'Birmingham' };
const PIC = 'https://media.bachatacalendar.co.uk/walk/p.svg';
const LONG = 'The Extraordinarily Long Social Club and Ballroom of Greater Birmingham';
const FULL = {
  email: 'you@example.com', name: 'Latin Nights', townText: 'Birmingham', town: LEEDS, photoUrl: PIC, event: 'Bachata Tuesdays', date: '2027-01-12', starts: '19:30', ends: '23:30',
  venueText: '', venue: { id: 'v1', name: 'Revolution' }, flyerUrl: PIC, pay: ['door'], link: '', price: '10',
};
const VENUES = [
  { id: 'v1', name: 'Revolution', postcode: 'B1 2JB', city_name: 'Birmingham' }, { id: 'v2', name: LONG, postcode: 'B5 4BU', city_name: 'Birmingham' }, { id: 'v3', name: 'Bar Salsa', postcode: 'WC2H 0JG', city_name: 'London' },
];
type Save = Record<string, unknown> | 'down';

async function open(page: Page, step: string, a: Record<string, unknown> = {}, o: { out?: boolean; more?: Record<string, unknown>; save?: Save; upload?: number } = {}) {
  await new OrganiserFake({ noOrganiser: true, signedOut: o.out }).install(page);
  await page.route('**/rest/v1/rpc/search_cities_any_v1*', (r) => json(r, 'birmingham'.startsWith(String(r.request().postDataJSON().p_query).toLowerCase()) ? [{ city_id: 'c-birm', city_name: 'Birmingham', country_name: 'United Kingdom' }, { city_id: 'c-us', city_name: 'Birmingham AL', country_name: 'United States' }] : []));
  await page.route('**/rest/v1/rpc/organiser_setup_venue_check_v1*', (r) => {
    const q = String(r.request().postDataJSON().p_query ?? '').toLowerCase();
    return json(r, { ok: true, city_id: 'c-birm', nearby: [], venues: VENUES.filter((v) => v.name.toLowerCase().includes(q)) });
  });
  await page.route('**/rest/v1/rpc/organiser_setup_v1*', (r) => (o.save === 'down' ? json(r, { code: 'XX000', message: 'down' }, 500) : json(r, o.save ?? { ok: true, organiser_id: 'o1', slug: 'latin-nights', display_name: 'Latin Nights' })));
  await page.route('**/functions/v1/storage-sign-upload*', (r) => (o.upload ? json(r, { ok: false }, o.upload) : json(r, { ok: true, publicUrl: PIC })));
  await page.route('**/functions/v1/venue-lookup*', (r) => json(r, { ok: true, results: [{ name: LONG, street: '1 Broad Street', postcode: 'B1 2JB', city: 'Birmingham', lat: 52.478, lng: -1.91 }] }));
  await page.route('https://media.bachatacalendar.co.uk/walk/**', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="100"><rect width="80" height="100" fill="#a33"/></svg>' }));
  const stored = { v: 1, uid: o.out ? null : ME, step, a: { ...FULL, ...a }, key: '11111111-1111-4111-8111-111111111111', sentTo: '', fired: [], taken: '', resume: null, ...o.more };
  await page.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('bc.organiser-door.v1', s); } }, JSON.stringify(stored));
  await page.goto('/add-events');
}
const press = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).click();

async function check(page: Page, name: string, title: string) {
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await expectNoHorizontalScroll(page);
  const bad = await page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    const out: string[] = [];
    for (const e of document.querySelectorAll<HTMLElement>('.org-door *')) {
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height || e.closest('.p3-ob-sr, .sr-only, svg, .leaflet-container, .vam-mapbox') || getComputedStyle(e).visibility === 'hidden') continue;
      const what = `${e.tagName}.${e.className} "${(e.textContent ?? '').slice(0, 30)}"`;
      if (r.left < -0.5 || r.right > w + 0.5) out.push(`off the side: ${what} ${Math.round(r.left)}..${Math.round(r.right)}`);
      if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth && getComputedStyle(e).textOverflow !== 'ellipsis' && !/^(INPUT|B|SPAN|A)$/.test(e.tagName)) out.push(`wider than its box: ${what}`);
      if (/^(BUTTON|INPUT)$/.test(e.tagName) && r.height < 43.5 && !e.closest('[aria-hidden="true"]') && !e.classList.contains('p3-ob-lnk')) out.push(`under 44px: ${what} ${Math.round(r.height)}`);
    }
    return out;
  });
  expect(bad, name).toEqual([]);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${page.viewportSize()!.width}.png` });
}

for (const size of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
  test.describe(`${size.width} wide`, () => {
    test.use({ viewport: size, deviceScaleFactor: 1, isMobile: true, hasTouch: true });

    test('door, WhatsApp hand-off, email, code, wrong code', async ({ page, context }) => {
      await context.route(/wa\.me|whatsapp\.com/, (r) => r.fulfill({ status: 200, body: 'ok' }));
      await open(page, 'door', { email: '' }, { out: true });
      await check(page, '01-door', 'Put your dance events on Bachata Calendar');
      const popup = page.waitForEvent('popup');
      await press(page, 'Message us on WhatsApp'); await (await popup).close();
      await check(page, '02-whatsapp', 'WhatsApp opens');
      await press(page, 'Back'); await press(page, 'Add your events');
      await page.getByLabel('Your email').fill('you@example.com');
      await check(page, '03-email', 'What\u2019s your email?');
      await press(page, 'Email me a code');
      await page.getByTestId('email-code-input').fill('123456');
      await check(page, '04-code', 'Check your email');
      await page.route('**/auth/v1/verify*', (r) => json(r, { code: 403, error_code: 'otp_expired', msg: 'x' }, 403));
      await page.getByTestId('email-code-verify').click();
      await expect(page.getByText(/That code did not work/)).toBeVisible();
      await check(page, '05-code-wrong', 'Check your email');
    });
    test('name and its mistakes', async ({ page }) => {
      await open(page, 'name', { townText: 'Birm', town: null });
      await expect(page.getByRole('button', { name: 'Birmingham', exact: true })).toBeVisible();
      await check(page, '06-name', 'Name your page');
      await page.getByLabel('Town or city').fill('Qqqq');
      await expect(page.getByRole('alert')).toContainText('No town called');
      await check(page, '07-name-mistakes', 'Name your page');
    });
    test('photo: empty, needed, chosen, failed', async ({ page }) => {
      await open(page, 'photo', { photoUrl: '' }, { upload: 500 });
      await check(page, '15-photo', 'Your logo or photo');
      await press(page, 'Next'); await check(page, '16-photo-needed', 'Your logo or photo');
      await page.getByTestId('door-file').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('nope') });
      await expect(page.getByRole('alert')).toContainText('did not upload');
      await check(page, '18-photo-mistakes', 'Your logo or photo');
    });
    test('photo chosen', async ({ page }) => { await open(page, 'photo'); await check(page, '17-photo-chosen', 'Your logo or photo'); });
    test('first event and its mistakes', async ({ page }) => {
      await open(page, 'event');
      await check(page, '19-first-event', 'Your first event');
      // The phone's own pickers lie over the drawn boxes: a tap in the middle of the box reaches them.
      for (const l of ['Date', 'Starts', 'Ends']) {
        const hit = await page.getByLabel(l, { exact: true }).evaluate((e) => { const r = e.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e; });
        expect(hit, l).toBe(true);
      }
      await page.getByLabel('Event name').fill(''); await page.getByLabel('Date', { exact: true }).fill(''); await page.getByLabel('Ends', { exact: true }).fill('');
      await press(page, 'Next'); await expect(page.getByRole('alert')).toHaveCount(3);
      await check(page, '20-first-event-mistakes', 'Your first event');
    });
    test('venue: list, needed, picked, no match, add-venue sheet', async ({ page }) => {
      await open(page, 'venue', { venue: null });
      await expect(page.getByRole('button', { name: /Revolution/ })).toBeVisible();
      await check(page, '21-venue', 'Venue');
      await press(page, 'Next'); await check(page, '22-venue-needed', 'Venue');
      await press(page, /Revolution/); await check(page, '23-venue-picked', 'Venue');
      await page.getByLabel('Find it by name or area').fill('Nowhere');
      await expect(page.getByRole('alert')).toHaveText('No venue called Nowhere.');
      await check(page, '24-venue-no-match', 'Venue');
      await press(page, '+ Add a venue');
      await expect(page.getByTestId('venue-add-box')).toBeVisible();
      await check(page, '25-venue-add', 'Venue');
      await page.getByTestId('venue-add-box').fill('long club'); await page.getByText(LONG).last().click();
      await expect(page.getByTestId('venue-add-save')).toBeVisible();
      await check(page, '25b-venue-add-card', 'Venue');
      await page.getByTestId('venue-add-details').click(); await check(page, '25c-venue-add-details', 'Venue');
      await page.getByTestId('venue-add-save').click();
      await expect(page.getByRole('button', { name: LONG, pressed: true })).toBeVisible();
      await expect(page.getByText('No venue called')).toHaveCount(0);
      await check(page, '25d-venue-added', 'Venue');
    });
    test('flyer: empty, failed', async ({ page }) => {
      await open(page, 'flyer', { flyerUrl: '' }, { upload: 500 });
      await check(page, '26-flyer', 'Flyer');
      await page.getByTestId('door-file').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('nope') });
      await expect(page.getByRole('alert')).toContainText('did not upload');
      await check(page, '28-flyer-mistake', 'Flyer');
    });
    test('flyer chosen', async ({ page }) => { await open(page, 'flyer'); await check(page, '27-flyer-chosen', 'Flyer'); });
    test('pay: price, ticket link, free, mistakes, live, later', async ({ page }) => {
      await open(page, 'pay');
      await check(page, '29-pay', 'How do dancers pay?');
      await press(page, 'Ticket link'); await page.getByLabel('Ticket link', { exact: true }).last().fill('https://tickets.example/latin');
      await check(page, '30-pay-ticket-link', 'How do dancers pay?');
      await page.getByRole('textbox', { name: 'Ticket link' }).fill('tickets.example'); await press(page, 'Make my page live');
      await expect(page.getByRole('alert')).toHaveText('A ticket link must start with https://');
      await check(page, '32-pay-mistakes', 'How do dancers pay?');
      await press(page, 'Free'); await check(page, '31-pay-free', 'How do dancers pay?');
      await press(page, 'Make my page live');
      await check(page, '33-live', 'You\u2019re live');
      await press(page, 'Go to my home'); await check(page, '34-later', 'Latin Nights');
    });
    test('pay: the save answers name taken, venue nearby, nothing', async ({ page }) => {
      await open(page, 'pay', { venue: { id: null, name: 'New Hall', lat: 52.4, lng: -1.9, address: '', postcode: '', city_name: '' } }, { save: { ok: false, reason: 'name_taken' } });
      await press(page, 'Make my page live'); await expect(page.getByRole('button', { name: 'Change the name' })).toBeVisible();
      await check(page, '32b-pay-name-taken', 'How do dancers pay?');
      await page.route('**/rest/v1/rpc/organiser_setup_v1*', (r) => json(r, { ok: false, reason: 'venue_nearby', venues: [{ id: 'v2', name: LONG, address: '1 Broad Street', postcode: 'B1 2JB', city_name: 'Birmingham', distance_m: 20 }] }));
      await press(page, 'Make my page live'); await expect(page.getByText('Is it one of these?')).toBeVisible();
      await check(page, '32c-pay-nearby', 'How do dancers pay?');
      await page.route('**/rest/v1/rpc/organiser_setup_v1*', (r) => json(r, { code: 'XX000', message: 'x' }, 500));
      await press(page, 'Make my page live'); await expect(page.getByRole('alert')).toContainText('Something went wrong');
      await check(page, '32d-pay-failed', 'How do dancers pay?');
    });
  });
}

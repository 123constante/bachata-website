import { createServer } from 'node:http';
import { writeFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { ME, OrganiserFake, expectNoHorizontalScroll, json, refuse } from './helpers/organiserFake';

// The organiser front door, all 44 drawn cases at 390x844 and 320x568 with the server faked: /add-events and its add-venue
// sheet, the take-over screens, the sent link, the public page's card and the owner's yes or no list. Each screen: the drawn
// title, nothing wider than the phone, nothing cut off sideways, and every control at least 44px high. Switch on:
//   VITE_ENABLE_ORGANISER_DOOR=true npx playwright test tests/e2e/walk-organiser-doors.spec.ts --project=chromium --trace off
// Case 38 also needs VITE_ENABLE_ORGANISER_TICKETING=true. Cases 41 and 42 are on a page the SERVER draws, which page.route cannot
// fake: they need VITE_ENABLE_ORGANISER_DETAIL=true and VITE_SUPABASE_URL=http://127.0.0.1:54999, where the test puts a stub (run them on their own: the site's own security policy blocks that address for the other tests).
// WALK_SHOTS=<folder> also saves a picture and the box of every text of each screen (to hold next to the prototype's spec).

test.skip(process.env.VITE_ENABLE_ORGANISER_DOOR !== 'true', 'the front door is switched off in this server');
const SHOTS = process.env.WALK_SHOTS;
const LEEDS = { id: 'c-birm', name: 'Birmingham' };
const PIC = 'https://media.bachatacalendar.co.uk/walk/p.svg';
const TOWNS = [['geo:1', 'Birmingham', 'GB', 'United Kingdom'], ['geo:2', 'Birmingham', 'US', 'United States'], ['geo:1275339', 'Mumbai', 'IN', 'India']].map(([town_key, town_name, country_code, country_name]) => ({ town_key, town_name, country_code, country_name, big_city: null, city_id: null, city_slug: null }));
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
  await page.route('**/rest/v1/rpc/search_towns_v1*', (r) => { const q = String(r.request().postDataJSON().p_query).toLowerCase(); return json(r, TOWNS.filter((t) => t.town_name.toLowerCase().startsWith(q))); });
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
      if ((/^(BUTTON|INPUT)$/.test(e.tagName) || e.matches('a.inline-flex')) && r.height < 43.5 && !e.closest('[aria-hidden="true"]') && !e.classList.contains('p3-ob-lnk')) out.push(`under 44px: ${what} ${Math.round(r.height)}`);
    }
    return out;
  });
  expect(bad, name).toEqual([]);
  if (!SHOTS) return;
  await page.waitForTimeout(500); // the page's own fade-in
  const file = `${SHOTS}/${name}-${page.viewportSize()!.width}`;
  await page.screenshot({ path: `${file}.png` });
  writeFileSync(`${file}.json`, JSON.stringify(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.org-door *')].flatMap((e) => {
    const text = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').trim();
    const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
    return (text || /^(INPUT|TEXTAREA)$/.test(e.tagName)) && r.height ? [{ tag: e.tagName.toLowerCase(), text, x: r.x, y: r.y, w: r.width, h: r.height, fontSize: s.fontSize, fontWeight: s.fontWeight, color: s.color }] : [];
  }))));
}
/** One call answered: a body, or a refusal reason. */
const answer = (page: Page, fn: string, body: unknown) => page.route(`**/rest/v1/rpc/${fn}*`, (r) => (typeof body === 'string' ? refuse(r, body) : json(r, body)));
const LATIN = 'a0000000-0000-4000-8000-0000000000d1';
async function toMatch(page: Page, hint: string, claimed: boolean) {
  await open(page, 'name');
  await answer(page, 'organiser_name_matches_v1', { ok: true, items: [{ organiser_id: LATIN, display_name: 'Latin Nights', city: 'Birmingham', claimed }] });
  await answer(page, 'organiser_claim_hints_v1', [{ organiser_id: LATIN, hint }]);
  await press(page, 'Next');
}
const LINK = `/claim/${'a1'.repeat(32)}`;
async function sentLink(page: Page, redeemed: unknown, signedOut = false, path = LINK) {
  await new OrganiserFake({ noOrganiser: true, signedOut }).install(page);
  await answer(page, 'redeem_organiser_claim_link_v1', redeemed);
  await page.goto(path);
}
const ASK = { request_id: 'r1', organiser_id: LATIN, organiser_name: 'Latin Nights, Birmingham', user_id: 'u1', requester_email: 'sam@example.com', requester_name: null, message: 'I run the Tuesday classes', since: null, has_owner: false, asks_for: 'owner', grant_blocked: null, next_actions: ['grant', 'decline'] };
async function ownerList(page: Page, requests: unknown[]) {
  await new OrganiserFake({}).install(page);
  await answer(page, 'admin_is_admin', true);
  await answer(page, 'admin_needs_you_v1', { items: [], counts: {}, sources: {}, organiser_access_requests: requests });
  await page.goto('/admin/organisers/front-door');
  await page.getByTestId('fd-tab-needs').click();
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
      await expect(page.getByTestId('email-code-input')).toBeFocused();
      expect(await page.getByTestId('email-code-input').evaluate((e) => getComputedStyle(e).outlineStyle)).toBe('solid');
      await check(page, '05-code-wrong', 'Check your email');
    });
    test('is this you, who are you, its mistake, checking', async ({ page }) => {
      await toMatch(page, 'email_differs', false);
      await check(page, '08-is-this-you', 'Is this you?');
      await press(page, 'Yes, this is me'); await check(page, '09-who-are-you', 'Who are you?');
      await press(page, 'Send'); await expect(page.getByRole('alert')).toContainText('at least 3 characters');
      await check(page, '10-who-are-you-mistake', 'Who are you?');
      await page.getByLabel('A few words').fill('I run the Tuesday classes');
      await answer(page, 'request_organiser_access_v1', { request_id: 'r1' });
      await press(page, 'Send'); await check(page, '11-checking', 'We are checking');
    });
    test('has a manager, already asked', async ({ page }) => {
      await toMatch(page, 'managed', true);
      await expect(page.getByText(/Someone already manages this page/)).toBeVisible(); await check(page, '12-has-a-manager', 'Is this you?');
      await answer(page, 'request_organiser_access_v1', 'request_already_open');
      await press(page, 'Ask to join'); await expect(page.getByRole('alert')).toContainText('You already asked');
      await check(page, '13-has-a-manager-already-asked', 'Is this you?');
    });
    test('page is yours', async ({ page }) => { await toMatch(page, 'email_matches', false); await check(page, '14-page-is-yours', 'This page is yours'); });
    test('sent link: email, code, someone looks after it', async ({ page }) => {
      await sentLink(page, { ok: false, reason: 'already_owned' }, true);
      await page.getByLabel('Your email').fill('you@example.com');
      await check(page, '35-sent-link', 'Your page is ready');
      await press(page, 'Email me a code'); await expect(page.getByRole('button', { name: /Resend/ })).toBeVisible();
      await check(page, '36-sent-link-code', 'Check your email');
      await page.getByTestId('email-code-input').fill('123456'); await page.getByTestId('email-code-verify').click();
      await expect(page.getByText(/Someone already looks after this page/)).toBeVisible();
      await check(page, '37-sent-link-looked-after', 'Check your email');
    });
    test('sent link: get paid', async ({ page }) => {
      test.skip(process.env.VITE_ENABLE_ORGANISER_TICKETING !== 'true', 'get paid needs ticketing on');
      await sentLink(page, { ok: true, status: 'redeemed', organiser_id: LATIN, about_you_needed: false });
      await check(page, '38-get-paid', 'Get paid for your tickets');
    });
    test('old link, wrong link', async ({ page }) => {
      await sentLink(page, { ok: false, reason: 'expired' });
      await check(page, '39-old-link', 'This link has been used or has run out');
      await page.goto('/claim/abc'); await check(page, '40-old-link-wrong', 'This link isn\u2019t right');
    });
    test('the owner\u2019s list: a request, a refusal', async ({ page }) => {
      await ownerList(page, [ASK]);
      await expect(page.getByTestId('needs-approve')).toBeVisible(); await check(page, '43-owner-yes-no', 'Needs your yes or no');
      await answer(page, 'resolve_organiser_access_request_v1', 'team_full');
      await page.getByTestId('needs-approve').click(); await expect(page.getByTestId('needs-note')).toBeVisible();
      await check(page, '43b-owner-refused', 'Needs your yes or no');
    });
    test('the owner\u2019s list: nothing waiting', async ({ page }) => {
      await ownerList(page, []); await expect(page.getByTestId('needs-empty')).toBeVisible();
      await check(page, '44-owner-none', 'Needs your yes or no');
    });
    test('name and its mistakes', async ({ page }) => {
      await open(page, 'name', { townText: 'Birm', town: null });
      await expect(page.getByRole('button', { name: 'Birmingham, United Kingdom', exact: true })).toBeVisible();
      await check(page, '06-name', 'Name your page');
      await page.getByLabel('Town or city').fill('Qqqq');
      await expect(page.getByText('have that town in our list yet')).toBeVisible();
      await check(page, '07-name-mistakes', 'Name your page');
    });
    test('any country: Mumbai town, venue search, rupees, and the town question answered', async ({ page }) => {
      const FAR = { id: null, name: 'Far Barn', lat: 19.9, lng: 72.1, address: '1 Track', postcode: '', city_name: '' };
      const inMumbai = { town: { id: 'geo:1275339', name: 'Mumbai', code: 'IN', country: 'India' }, townText: 'Mumbai', price: '500' };
      await open(page, 'name', { ...inMumbai, townText: 'Mumb', town: null });
      await expect(page.getByRole('button', { name: 'Mumbai, India' })).toBeVisible();
      await check(page, 'w1-name-mumbai', 'Name your page');
      await page.evaluate((a) => { const k = 'bc.organiser-door.v1'; const s = JSON.parse(localStorage.getItem(k)!); s.step = 'venue'; s.a = { ...s.a, ...a, venue: null, venueText: '' }; localStorage.setItem(k, JSON.stringify(s)); }, inMumbai);
      await page.reload(); await expect(page.getByText('No venues in Mumbai, India yet. Add yours below.')).toBeVisible();
      await check(page, 'w2-venue-mumbai', 'Venue');
      await press(page, '+ Add a venue'); await page.getByTestId('venue-add-box').fill('ballroom');
      await expect(page.getByTestId('venue-add-results')).toBeVisible();
      expect(await page.locator('.p3-new-row').evaluateAll((rows) => rows.map((r) => getComputedStyle(r).textAlign))).not.toContain('center');
      await check(page, 'w3-venue-search', 'Venue');
      await page.evaluate((v) => { const k = 'bc.organiser-door.v1'; const s = JSON.parse(localStorage.getItem(k)!); s.step = 'pay'; s.a.venue = v; localStorage.setItem(k, JSON.stringify(s)); sessionStorage.removeItem('venue-add-draft'); }, FAR);
      await page.route('**/rest/v1/rpc/organiser_setup_v1*', (r) => json(r, r.request().postDataJSON().p_setup.venue.city_name === 'geo:1275339' ? { ok: true, organiser_id: 'o1', slug: 'latin-nights', display_name: 'Latin Nights' } : { ok: false, reason: 'town_needed' }));
      await page.reload(); await press(page, /Currency INR/); await check(page, 'w4-pay-rupees', 'How do dancers pay?');
      await press(page, 'Make my page live'); await expect(page.getByText('Which town is it in? Your event cannot go public without it.')).toBeVisible();
      await check(page, 'w5-town-needed', 'How do dancers pay?');
      await press(page, 'Add the town'); await expect(page.getByTestId('town-picks')).toBeVisible();
      await check(page, 'w6-town-picks', 'Venue');
      await page.getByTestId('town-picks').getByRole('button').first().click();
      await page.getByTestId('venue-add-save').click();
      await expect(page.getByRole('heading', { name: 'How do dancers pay?' })).toBeVisible();
      await press(page, 'Make my page live'); await check(page, 'w7-live', 'You\u2019re live');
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
      // The second line of a row starts where it is drawn (cases 21 to 23 and 34).
      if (size.width === 390) expect(await page.locator('.d-pick small').first().evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().y; })).toBeCloseTo(174.8, 0);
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

test('the public page card at both sizes: signed out, ask to join, its panel, claim, its code', async ({ browser }) => {
  test.skip(process.env.VITE_SUPABASE_URL !== 'http://127.0.0.1:54999' || process.env.VITE_ENABLE_ORGANISER_DETAIL !== 'true', 'the server draws this page: see the top of this file');
  const row = { id: LATIN, name: 'Latin Nights', slug: null, avatar_url: null, bio: null, city_id: 'c-birm', lifecycle_status: 'live', is_active: true };
  const stub = createServer((q, r) => {
    const one = q.url?.includes('organiser_profiles') ? row : q.url?.includes('/cities') ? { id: 'c-birm', name: 'Birmingham', slug: 'birmingham-gb' } : null;
    r.setHeader('content-type', 'application/json');
    r.end(JSON.stringify(one ? (q.headers.accept?.includes('vnd.pgrst.object') ? one : [one]) : []));
  });
  await new Promise<void>((ok) => { stub.listen(54999, '127.0.0.1', ok); });
  try {
    for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
      const visit = async (hint: string, o: { signedOut?: boolean; method?: 'password' } = {}) => {
        const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: true, hasTouch: true, bypassCSP: true, baseURL: process.env.WALK_BASE ?? 'http://127.0.0.1:4173' });
        const page = await ctx.newPage();
        const fake = new OrganiserFake({ noOrganiser: true, ...o });
        fake.claimable.push({ id: LATIN, name: 'Latin Nights', contact_email: 'other@example.com', claimed_by: null });
        await fake.install(page);
        await page.route('**/rest/v1/organiser_profiles*', (r) => json(r, r.request().headers().accept?.includes('vnd.pgrst.object') ? row : [row]));
        await answer(page, 'organiser_claim_hints_v1', [{ organiser_id: LATIN, hint }]);
        await page.goto(`/organisers/${LATIN}`);
        // The page shows one line; the card stands behind it and opens from it.
        await page.getByTestId('org-claim-line').scrollIntoViewIfNeeded();
        return page;
      };
      let page = await visit('email_differs', { signedOut: true });
      await expect(page.getByTestId('org-claim-go')).toHaveAttribute('href', /claim/); await expect(page.getByTestId('public-claim-card')).toBeHidden(); await check(page, '41-public-page', 'Latin Nights'); await page.context().close();
      page = await visit('email_differs');
      await expect(page.getByTestId('public-claim-open')).toHaveText('Ask to join'); await expect(page.getByTestId('org-claim-go')).toBeVisible(); await check(page, '42-public-page-signed-in', 'Latin Nights');
      await page.getByTestId('org-claim-go').click(); await expect(page.getByTestId('public-request-panel')).toBeVisible(); await expect(page.getByTestId('org-claim-line')).toBeHidden(); await check(page, '42b-public-ask', 'Latin Nights');
      await answer(page, 'request_organiser_access_v1', { request_id: 'r1' });
      await page.getByTestId('public-request-note').fill('I run the Tuesday classes'); await page.getByTestId('public-request-send').click();
      await expect(page.getByText('We are checking')).toBeVisible(); await check(page, '42c-public-asked', 'Latin Nights'); await page.context().close();
      page = await visit('email_matches');
      await page.getByTestId('org-claim-go').click(); await check(page, '42d-public-claim', 'Latin Nights'); await page.context().close();
      page = await visit('email_matches', { method: 'password' });
      await page.getByTestId('org-claim-go').click(); await expect(page.getByTestId('public-claim-proof')).toBeVisible(); await check(page, '42e-public-code', 'Latin Nights'); await page.context().close();
    }
  } finally { stub.closeAllConnections(); stub.close(); }
});

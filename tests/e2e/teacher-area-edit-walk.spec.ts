// Walk of the teacher and DJ area screens (home, classes, share, Edit details rows, profile check) on made-up data:
// nothing spills sideways at 320 or 390, and the flows send the right thing. Shots go to $SHOTS when it is set.
// Not on the gate list (test:e2e). Needs VITE_ENABLE_TEACHER_DANCER=true on the dev server.
import { expect, test, type Page } from '@playwright/test';
import { CITY, OrganiserFake, json } from './helpers/organiserFake';
const OUT = process.env.SHOTS;
const FACE = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#c96"/><circle cx="100" cy="90" r="50" fill="#fdb"/></svg>');
const T = { years_teaching: null, teaching_styles: [], offers_private: null, private_lesson_types: [], private_lesson_locations: [], private_travel_distance: null, partner_role: null, ask_choice: null, lessons_area: null, travel_miles: null, from_price_gbp: null, first_lesson_offer: null, first_lesson_text: null, beginners_welcome: null, no_partner_needed: null };
const DJ = { dj_name: 'DJ Luna', genres: ['Bachata'], soundcloud: null, mixcloud: null, pricing: null };
export async function open(page: Page, path: string, o: { missing?: string[]; held?: string[]; t?: object; photo?: string | null; fav?: string[]; fail?: string; gigs?: unknown[]; roleOff?: boolean } = {}) {
  const fake = new OrganiserFake({ noOrganiser: true });
  await fake.install(page);
  const held = o.held ?? ['dancer', 'teacher', 'dj'];
  const r = (fn: string, f: (b: any) => unknown) => page.route(`**/rest/v1/rpc/${fn}`, (x) => (o.fail === fn ? x.fulfill({ status: 400, json: { message: 'Failed to fetch' } }) : json(x, f(x.request().postDataJSON()) as never)));
  const photo = o.photo === undefined ? FACE : o.photo;
  let t: any = { ...T, ...o.t };
  let d: any = { profile_id: 'persona-1', first_name: 'Maria', surname: 'Example', display_name: 'Maria Example', avatar_url: photo, based_city_id: CITY.id, city_name: 'London', bio: null, instagram: null, website_url: null, whatsapp: null, show_whatsapp_publicly: false, hide_surname_publicly: false, favorite_styles: o.fav ?? [] };
  await r('_my_dancer_profile_id_v1', () => 'persona-1');
  await r('profile_complete_v1', () => !o.missing);
  await r('dancer_area_gate_v1', () => ({ open: false, allowed: false }));
  await r('my_roles_v1', () => ['dancer', 'organiser', 'teacher', 'dj'].map((role) => ({ role, active: held.includes(role), complete: false })));
  await r('my_profile_progress_v1', () => ({ percent: 60, required_left: 0, publish_ready: true, steps: [{ area: 'teacher', field: 'x', required: false, done: false }, { area: 'dj', field: 'x', required: false, done: false }], declined: [] }));
  await r('my_role_details_v1', (b) => ({ role: b?.p_role, person_id: 'persona-1', details: b?.p_role === 'dj' ? DJ : t }));
  await r('save_my_role_v1', (b) => { t = { ...t, ...b.p_patch }; return { role: b.p_role, person_id: 'persona-1', changed: true, changed_keys: Object.keys(b.p_patch), details: t }; });
  await r('my_teacher_lessons_save_v1', (b) => { t = { ...t, ...b.p_patch }; return { ok: true, changed_keys: Object.keys(b.p_patch) }; });
  await r('save_my_dancer_profile_v2', (b) => { d = { ...d, ...b.p_payload }; return d; });
  await r('ensure_my_teaching_role_v1', () => ({ ok: true, status: o.roleOff ? 'not_teacher' : 'exists' }));
  await r('my_dancer_edit_v1', () => d);
  await r('my_profile_missing_v2', () => ({ missing: [], steps: [] }));
  await r('my_lineup_appearances_v1', () => o.gigs ?? []);
  await r('search_cities_any_v1', () => [{ id: CITY.id, name: 'London', slug: 'london-gb', country_name: 'United Kingdom' }]);
  await page.route('**/rest/v1/dancer_profiles**', (x) => {
    const m = o.missing ?? [];
    const out = { id: 'persona-1', is_active: true, first_name: m.includes('first_name') ? null : 'Maria', dance_role: m.includes('dance_role') ? null : 'Leader', avatar_url: m.includes('avatar_url') ? null : 'https://media.bachatacalendar.co.uk/a.jpg', based_city_id: m.includes('based_city_id') ? null : CITY.id, city: { name: 'London' }, hide_surname_publicly: false };
    return json(x, ((x.request().headers()['accept'] ?? '').includes('vnd.pgrst.object') ? out : [out]) as never);
  });
  await page.goto(path);
}
const shot = async (page: Page, name: string, wait = 'back') => {
  await page.getByTestId(wait).first().waitFor({ timeout: 25000 });
  await page.waitForTimeout(700);
  await page.addStyleTag({ content: '[style*="opacity"]{opacity:1 !important}' });
  for (const w of [320, 390]) {
    await page.setViewportSize({ width: w, height: 844 });
    await page.waitForTimeout(80);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over, `${name} spills sideways at ${w}`).toBeLessThanOrEqual(0);
  }
  if (OUT) await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
};
test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' } as never);
const WHO = { private_lesson_types: ['Couple'], private_lesson_locations: ['Your home'], lessons_area: 'North London' };
const gig = (id: string, slug: string | null, date: string) => ({ series_id: id, event_name: `Example Social ${id}`, slug, date, session_title: 'Improvers class' });
const GIGS = [gig('a', 'night-a', '2027-02-06'), gig('a', 'night-a', '2027-02-13'), gig('b', null, '2027-02-20')];
const CASES: [string, string, Parameters<typeof open>[2], string?][] = [
  ['details', '/account/t/details', { t: { years_teaching: 6 } }],
  ['details-hidden', '/account/t/details', { photo: null }],
  ['dj-details', '/account/dj/details', {}],
  ...['photo', 'city', 'whatsapp', 'years', 'bio', 'dance', 'surname', 'website'].map((r) => [`r-${r}`, `/account/t/details/${r}`, { t: { years_teaching: 6 } }] as [string, string, object]),
  ['r-styles', '/account/t/details/styles', { fav: ['Bachata sensual'] }],
  ['r-lessons', '/account/t/details/lessons', { t: { offers_private: true } }],
  ['r-who', '/account/t/details/who', {}], ['r-area', '/account/t/details/area', { t: WHO }], ['r-ask', '/account/t/details/ask', { t: { ...WHO, ask_choice: 'whatsapp' } }],
  ['dj-name', '/account/dj/details/dj-name', {}], ['dj-music', '/account/dj/details/music', {}],
  ...(['t', 'dj'] as const).flatMap((a) => [
    [`${a}-home`, `/account/${a}`, { gigs: GIGS, t: { teaching_styles: ['Bachata'] } }, 'main'],
    [`${a}-home-none`, `/account/${a}`, { t: { teaching_styles: ['Bachata'] } }, 'main'],
    [`${a}-home-hidden`, `/account/${a}`, { photo: null, held: ['dancer'], gigs: GIGS }, 'main'],
    [`${a}-classes`, `/account/${a}/classes`, { gigs: GIGS }, 'my-classes'],
    [`${a}-share`, `/account/${a}/share`, {}, 'share-page'],
    [`${a}-share-hidden`, `/account/${a}/share`, { photo: null, held: ['dancer'] }, 'share-page'],
  ] as [string, string, Parameters<typeof open>[2], string][]),
  ['home-styles', '/account/t', {}, 'main'],
  ['r-instagram', '/account/t/details/instagram', {}],
  ...['photo', 'city', 'whatsapp', 'soundcloud', 'mixcloud', 'pricing', 'bio', 'instagram', 'website', 'surname'].map((r) => [`dj-${r}`, `/account/dj/details/${r}`, {}] as [string, string, object]),
  ['load-error', '/account/t/details/bio', { fail: 'my_role_details_v1' }, 'error'],
  ['check-name', '/account/t', { missing: ['first_name', 'avatar_url', 'based_city_id', 'dance_role'] }, 'teacher-check'],
  ['check', '/account/t', { missing: ['avatar_url', 'based_city_id', 'dance_role'] }, 'teacher-check'],
  ['check-city', '/account/t', { missing: ['based_city_id', 'dance_role'] }, 'teacher-check'],
  ['check-role', '/account/t', { missing: ['dance_role'] }, 'teacher-check'],
];
for (const [name, path, o, wait] of CASES) test(name, async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  await open(page, path, o);
  await shot(page, name, wait);
  expect(errors).toEqual([]);
});
const sent = (page: Page) => { const out: string[] = []; page.on('request', (r) => { const m = /rpc\/(save_my\w+|my_teacher_lessons_save_v1)/.exec(r.url()); if (m && r.method() === 'POST') out.push(m[1] + ' ' + r.postData()); }); return out; };
const save = (page: Page) => page.getByTestId('save').click();
test('flow lessons', async ({ page }) => {
  const s = sent(page);
  await open(page, '/account/t/details');
  await page.getByTestId('row-lessons').click();
  await page.getByText('Yes, I give private lessons').click();
  await page.getByTestId('row-who').click();
  await page.getByText('Couple', { exact: true }).click(); await page.getByText('My studio').click(); await save(page);
  await page.getByTestId('row-area').click(); await page.getByTestId('in-area').fill('North London'); await save(page);
  await page.getByTestId('back').click(); await page.getByTestId('discard-leave').click();
  await expect(page.getByTestId('row-lessons')).toContainText('Not finished');
  await page.getByTestId('row-lessons').click(); await page.getByText('Yes, I give private lessons').click();
  await page.getByTestId('row-ask').click(); await page.getByText('WhatsApp', { exact: true }).click(); await page.getByTestId('in-whatsapp').fill('07700 900124'); await save(page);
  await page.getByText('Private lessons are on').waitFor();
  await page.getByTestId('back').click(); await page.getByTestId('measure').waitFor();
  await expect(page.getByTestId('row-lessons')).toContainText('Yes');
  const lessons = s.filter((x) => x.startsWith('my_teacher')).map((x) => JSON.parse(x.slice(x.indexOf(' '))).p_patch);
  expect(lessons).toHaveLength(3);
  expect(lessons[0]).toEqual({ private_lesson_types: ['Couple'], private_lesson_locations: ['My studio'] });
  expect(lessons[1]).toMatchObject({ lessons_area: 'North London' });
  expect(lessons[2]).toEqual({ ask_choice: 'whatsapp', offers_private: true });
});
test('flow bio', async ({ page }) => {
  const s = sent(page);
  await open(page, '/account/t/details?returnTo=%2Faccount%2Fo');
  await page.getByTestId('row-bio').click(); await page.getByTestId('in-bio').fill('Hello there');
  page.on('dialog', (d) => d.accept()); await page.reload();
  await page.getByTestId('in-bio').waitFor(); await expect(page.getByTestId('in-bio')).toHaveValue('Hello there');
  await page.goBack(); await page.getByTestId('discard-keep').click(); await save(page);
  await page.getByText('Saved', { exact: true }).waitFor(); 
  expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe('/account/t/details?returnTo=%2Faccount%2Fo');
  expect(s).toHaveLength(1); expect(s[0]).toContain('"bio":"Hello there"');
  await page.goBack(); await page.waitForTimeout(400); expect(s).toHaveLength(1);
});
test('flow check', async ({ page }) => {
  const s = sent(page);
  await open(page, '/account/t', { missing: ['based_city_id', 'dance_role'] });
  await page.getByLabel('City').click(); await page.getByText('London').last().click();
  await page.getByTestId('teacher-check-next').click(); await page.getByText('Both').click();
  await page.goBack(); await page.getByText('Which city').waitFor(); await page.reload();
  await page.getByTestId('teacher-check-next').click(); await page.getByText('What do you dance?').waitFor();
  await expect(page.getByText('Both')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('teacher-check-next').click();
  await expect.poll(() => s.length).toBe(1);
  expect(s[0]).toContain('"dance_role":"Lead and Follow"'); expect(s[0]).toContain(CITY.id);
});
test('flow home to a row and back', async ({ page }) => {
  const s = sent(page);
  await open(page, '/account/t');
  await expect(page.getByTestId('main')).toHaveText('Add my styles'); await page.getByTestId('main').click();
  await expect(page).toHaveURL(/\/account\/t\/details\/styles$/);
  await page.getByTestId('back').click(); await expect(page).toHaveURL(/\/account\/t$/);
  await page.getByTestId('main').click(); await page.getByRole('button', { name: 'Bachata sensual' }).click(); await save(page);
  await expect(page).toHaveURL(/\/account\/t$/); await expect(page.getByTestId('main')).toHaveText('Share my page');
  expect(s).toHaveLength(1);
});
test('flow DJ save', async ({ page }) => {
  const s = sent(page);
  await open(page, '/account/dj/details');
  await page.getByTestId('row-dj-name').click(); await page.getByTestId('in-dj_name').fill('DJ Sol'); await save(page);
  await page.getByText('Saved', { exact: true }).waitFor();
  expect(s).toHaveLength(1); expect(s[0]).toContain('"dj_name":"DJ Sol"');
  expect(await page.getByTestId('teacher-details').innerText()).not.toMatch(/student/i);
});
test('flow no signal: kept, then saved', async ({ page }) => {
  await open(page, '/account/t/details/bio', { fail: 'save_my_dancer_profile_v2' });
  await page.getByTestId('in-bio').fill('Kept'); await save(page);
  await expect(page.getByTestId('save-error')).toContainText('Check your connection');
  await shot(page, 'r-bio-nosignal');
  await expect(page.getByTestId('in-bio')).toHaveValue('Kept'); await expect(page.getByTestId('save')).toBeEnabled();
});
test('flow switched off: told, with Message us', async ({ page }) => {
  await open(page, '/account/t/details/city', { held: ['dancer'], roleOff: true });
  await expect(page.getByTestId('save')).toHaveText('Save and show my page'); await save(page);
  await expect(page.getByTestId('save-error').getByRole('link', { name: 'Message us' })).toBeVisible();
  await shot(page, 'r-city-off');
});

// Walk helper for the Edit details rows and the profile check (made-up data). Shots go to $SHOTS; the flows log what was sent.
// NOT a gate yet: the flows still need expect() in place of console.log. Needs VITE_ENABLE_TEACHER_DANCER=true on the dev server.
import { test, type Page } from '@playwright/test';
import { CITY, OrganiserFake, json } from './helpers/organiserFake';
const OUT = process.env.SHOTS!;
const FACE = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#c96"/><circle cx="100" cy="90" r="50" fill="#fdb"/></svg>');
const T = { years_teaching: null, teaching_styles: [], offers_private: null, private_lesson_types: [], private_lesson_locations: [], private_travel_distance: null, partner_role: null, ask_choice: null, lessons_area: null, travel_miles: null, from_price_gbp: null, first_lesson_offer: null, first_lesson_text: null, beginners_welcome: null, no_partner_needed: null };
const DJ = { dj_name: 'DJ Luna', genres: ['Bachata'], soundcloud: null, mixcloud: null, pricing: null };
export async function open(page: Page, path: string, o: { missing?: string[]; held?: string[]; t?: object; photo?: string | null; fav?: string[]; fail?: string } = {}) {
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
  await r('ensure_my_teaching_role_v1', () => ({ ok: true, status: 'exists' }));
  await r('my_dancer_edit_v1', () => d);
  await r('my_profile_missing_v2', () => ({ missing: [], steps: [] }));
  await r('my_lineup_appearances_v1', () => []);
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
    if (over > 0) console.log(`SPILL ${name} ${w}: ${over}`);
  }
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
};
test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' } as never);
const WHO = { private_lesson_types: ['Couple'], private_lesson_locations: ['Your home'], lessons_area: 'North London' };
const CASES: [string, string, Parameters<typeof open>[2], string?][] = [
  ['details', '/account/t/details', { t: { years_teaching: 6 } }],
  ['details-hidden', '/account/t/details', { photo: null }],
  ['dj-details', '/account/dj/details', {}],
  ...['photo', 'city', 'whatsapp', 'years', 'bio', 'dance', 'surname', 'website'].map((r) => [`r-${r}`, `/account/t/details/${r}`, { t: { years_teaching: 6 } }] as [string, string, object]),
  ['r-styles', '/account/t/details/styles', { fav: ['Bachata sensual'] }],
  ['r-lessons', '/account/t/details/lessons', { t: { offers_private: true } }],
  ['r-who', '/account/t/details/who', {}], ['r-area', '/account/t/details/area', { t: WHO }], ['r-ask', '/account/t/details/ask', { t: { ...WHO, ask_choice: 'whatsapp' } }],
  ['dj-name', '/account/dj/details/dj-name', {}], ['dj-music', '/account/dj/details/music', {}],
  ['check', '/account/t', { missing: ['avatar_url', 'based_city_id', 'dance_role'] }, 'teacher-check'],
  ['check-city', '/account/t', { missing: ['based_city_id', 'dance_role'] }, 'teacher-check'],
  ['check-role', '/account/t', { missing: ['dance_role'] }, 'teacher-check'],
];
for (const [name, path, o, wait] of CASES) test(name, async ({ page }) => {
  page.on('pageerror', (e) => console.log(name, 'ERR', String(e).slice(0, 200)));
  await open(page, path, o);
  await shot(page, name, wait).catch(async (e) => { await page.screenshot({ path: `${OUT}/${name}-FAIL.png` }); throw e; });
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
  await page.getByTestId('measure').waitFor(); console.log('list', await page.getByTestId('row-lessons').innerText());
  await page.getByTestId('row-lessons').click(); await page.getByText('Yes, I give private lessons').click();
  await page.getByTestId('row-ask').click(); await page.getByText('WhatsApp', { exact: true }).click(); await page.getByTestId('in-whatsapp').fill('07700 900124'); await save(page);
  await page.getByText('Private lessons are on').waitFor();
  await page.getByTestId('back').click(); await page.getByTestId('measure').waitFor();
  console.log('list', await page.getByTestId('row-lessons').innerText(), '|', s.join('\n'));
});
test('flow bio', async ({ page }) => {
  const s = sent(page);
  await open(page, '/account/t/details?returnTo=%2Faccount%2Fo');
  await page.getByTestId('row-bio').click(); await page.getByTestId('in-bio').fill('Hello there');
  page.on('dialog', (d) => d.accept()); await page.reload();
  await page.getByTestId('in-bio').waitFor(); console.log('after reload:', await page.getByTestId('in-bio').inputValue());
  await page.goBack(); await page.getByTestId('discard-keep').click(); await save(page);
  await page.getByText('Saved', { exact: true }).waitFor(); console.log(page.url().slice(21), s.join('|'));
  await page.goBack(); await page.waitForTimeout(400); console.log('back sends nothing more:', s.length);
});
test('flow check', async ({ page }) => {
  const s = sent(page);
  await open(page, '/account/t', { missing: ['based_city_id', 'dance_role'] });
  await page.getByLabel('City').click(); await page.getByText('London').last().click();
  await page.getByTestId('teacher-check-next').click(); await page.getByText('Both').click();
  await page.goBack(); await page.getByText('Which city').waitFor(); await page.reload();
  await page.getByTestId('teacher-check-next').click(); await page.getByText('What do you dance?').waitFor();
  console.log('kept', await page.getByText('Both').getAttribute('aria-pressed'));
  await page.getByTestId('teacher-check-next').click(); await page.waitForTimeout(800); console.log(s.join('|'), await page.getByTestId('teacher-check').innerText());
});

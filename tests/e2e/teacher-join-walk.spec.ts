// Walk helper for the joining screens (made-up data, every answer faked in the browser). Shots go to $SHOTS.
// Needs on the dev server: VITE_ENABLE_ORGANISER_CLASS_INVITES, _TEACHER_ADMIN_CLAIM, _CLAIM_ANYONE, _SIGNIN_DOORS, _TEACHER_WAY_IN and _TEACHER_DANCER.
import { expect, test, type Page } from '@playwright/test';
import { CITY, OrganiserFake, json } from './helpers/organiserFake';

test.skip(!process.env.SHOTS, 'a walk, run by hand with SHOTS=<folder>');
test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' } as never);
const TOKEN = 'ab'.repeat(32);
const PEEK = { valid: true, status: 'open', display_name: 'Maria Example', event_name: 'Example Social', class_title: 'Example Class', night_date: '2027-01-13', forward: true };
const ADMIN = { valid: true, status: 'open', display_name: 'Maria Example', city: 'London', roles: ['teaching', 'djing', 'dancing'] };
type Answers = Record<string, unknown>;
const FAIL = Symbol('fail');

async function open(page: Page, path: string, signedIn: boolean, answers: Answers) {
  const fake = new OrganiserFake({ noOrganiser: true });
  await fake.install(page);
  const all: Answers = {
    peek_class_invite_v1: PEEK, peek_teacher_claim_link_v1: PEEK, peek_teacher_admin_claim_link_v1: ADMIN,
    ensure_my_dancer_profile_v1: { profile_id: 'persona-1' },
    my_dancer_edit_v1: { profile_id: 'persona-1', first_name: null, surname: null, buyer_roles: ['dancer'], favorite_styles: [], based_city_id: CITY.id, city_name: 'London' },
    search_cities_any_v1: [{ city_id: CITY.id, city_name: 'London', country_name: 'United Kingdom' }],
    ...answers,
  };
  for (const [fn, answer] of Object.entries(all)) {
    await page.route(`**/rest/v1/rpc/${fn}`, (r) => (answer === FAIL ? r.abort() : typeof answer === 'string' ? r.fulfill({ status: 400, json: { message: answer } }) : json(r, answer as never)));
  }
  if (!signedIn) await page.addInitScript(() => { for (const k of Object.keys(localStorage)) if (/^sb-/.test(k)) localStorage.removeItem(k); });
  await page.goto(path);
}
async function shot(page: Page, name: string) {
  await page.waitForTimeout(500);
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForTimeout(80);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${name} spills at ${width}`).toBeLessThanOrEqual(0);
  }
  // The main button is on the first screen, under the site's bar.
  const go = page.locator('.tj-go').first();
  if (await go.count()) await expect(go, `${name}: button below the fold`).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
}

const CLASS = '/join/class/tok';
const INVITE = '/claim/teacher/tok';
const LINK = `/claim/teacher-link/${TOKEN}`;
/** name, address, signed in, answers, the button to press first, the words that show it is there. */
const CASES: [string, string, boolean, Answers, string | null, string][] = [
  ['inviteout', INVITE, false, {}, null, 'Hi Maria'],
  ['invite-email', INVITE, false, {}, 'Claim my profile', 'Enter your email'],
  ['invite', INVITE, true, {}, null, 'Hi Maria'],
  ['yours', INVITE, true, { redeem_teacher_claim_link_v1: { status: 'linked' } }, 'Claim my profile', 'now on your account'],
  ['claimed', INVITE, true, { redeem_teacher_claim_link_v1: { status: 'taken' } }, 'Claim my profile', 'Already claimed'],
  ['requested', INVITE, true, { redeem_teacher_claim_link_v1: { status: 'requested' } }, 'Claim my profile', 'Thanks'],
  ['invite-nosignal', INVITE, true, { redeem_teacher_claim_link_v1: FAIL }, 'Claim my profile', 'Something went wrong'],
  ['dead', INVITE, false, { peek_teacher_claim_link_v1: { valid: false, status: 'expired' } }, null, 'work any more'],
  ['broke', INVITE, false, { peek_teacher_claim_link_v1: FAIL }, null, 'Check your signal'],
  ['classhi', CLASS, true, {}, null, 'Hi Maria'],
  ['classjoin', CLASS, true, { redeem_class_invite_v1: 'permission_denied: no_teacher_profile' }, 'Show me on the class', 'Last step'],
  ['onclass', CLASS, true, { redeem_class_invite_v1: { class_title: 'Example Class', event_name: 'Example Social', first_date: '2027-01-13' } }, 'Show me on the class', 'on the class'],
  ['used', CLASS, false, { peek_class_invite_v1: { valid: false, status: 'claimed' } }, null, 'already used'],
  ['adminlink', LINK, false, {}, null, 'Is this you?'],
  ['adminlink-email', LINK, false, {}, 'This is me', 'Enter your email'],
  ['hasprofile', LINK, true, { redeem_teacher_admin_claim_link_v1: { status: 'already_linked', ok: false } }, 'This is me', 'already has a profile'],
  ['toomany', LINK, true, { redeem_teacher_admin_claim_link_v1: { status: 'rate_limited', ok: false } }, 'This is me', 'Try again in an hour'],
  ['unproven', LINK, true, { redeem_teacher_admin_claim_link_v1: { status: 'email_unproven', ok: false } }, 'This is me', 'sign in with the email code'],
  ['find', '/teach', false, { search_unclaimed_teachers_v1: [] }, null, 'What is your name?'],
];
for (const [name, path, signedIn, answers, press, words] of CASES) {
  test(name, async ({ page }) => {
    await open(page, path, signedIn, answers);
    if (press) await page.getByRole('button', { name: press }).click({ timeout: 30000 });
    await expect(page.getByText(words).first()).toBeVisible({ timeout: 30000 });
    await shot(page, name);
  });
}

test('off: the role is switched off after the save', async ({ page }) => {
  await open(page, CLASS, true, { redeem_class_invite_v1: 'permission_denied: no_teacher_profile', save_my_role_v1: { role: 'teacher', person_id: 'persona-1', changed: true, changed_keys: ['levels_taught'], details: {} }, save_my_dancer_profile_v2: { profile_id: 'persona-1', first_name: 'Maria' } });
  await page.getByRole('button', { name: 'Show me on the class' }).click({ timeout: 30000 });
  await page.getByRole('checkbox', { name: 'Improver' }).click();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Improver' })).toHaveAttribute('aria-checked', 'true', { timeout: 30000 });
  await page.getByRole('button', { name: 'Save and show me on the class' }).click();
  await expect(page.getByText('Your teacher page is switched off')).toBeVisible({ timeout: 30000 });
  await shot(page, 'off');
});

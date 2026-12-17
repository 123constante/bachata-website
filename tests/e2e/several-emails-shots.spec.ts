import { test, expect, type Page, type Route } from '@playwright/test';
import { ME, PHONE, OrganiserFake, expectNoHorizontalScroll, json, projectRef } from './helpers/organiserFake';

// Several emails: one screenshot per website state at 390x844, server fully mocked (tests only).
// NOT in test:e2e and not in any CI list. Pictures land in test-results/several-emails/<Name>.png.
//
// Run (flags are read at dev-server start, so they must be in the env of the run):
//   VITE_ENABLE_SEVERAL_EMAILS=true VITE_ENABLE_PUBLIC_TICKETING=true VITE_ENABLE_BUYER_ONBOARDING=true \
//     npx playwright test tests/e2e/several-emails-shots.spec.ts
// The two extra flags are for the dancer-app Tickets tab (TicketsEmailEntry): publicTicketing opens
// /app/tickets, buyer onboarding shows the entry. Leave VITE_ENABLE_POSTPAY_TICKETS_TAB and
// VITE_ENABLE_DANCER_LAYOUT_C OFF (either one hides the entry or redirects the tab).
// If a dev server is already running on :4173 it is reused, so stop it first or start it with these flags.

const OUT = 'test-results/several-emails';
const MAIN = 'adriana.sample@hotmail.com';
const SECOND = 'adriana.sample@gmail.com';
const OTHER = '22222222-2222-4222-8222-222222222222';
const RPC = '**/rest/v1/rpc/';

type Reply = unknown | 'hang' | 'net';
interface Sc {
  /** The server's list of ADDED emails (the main one is the signed-in user's). */
  added: { user_id: string; email: string; joined_at: string }[];
  list: Reply;
  remove: Reply;
  request: Reply;
  confirm: Reply;
  login: Reply;
  preview: Reply;
  join: Reply;
  swap: Reply;
  verify: 'hang' | 'ok';
}

const JOINED_AT = '2026-12-16T09:00:00Z';
const SECOND_ROW = { user_id: OTHER, email: SECOND, joined_at: JOINED_AT };
const KEEP_PREVIEW = {
  ok: true, kept_user_id: ME, can_join: true, refusals: [],
  accounts: [
    { user_id: ME, is_me: true, kept: true, display_name: 'Adriana', last_used_at: '2026-12-15T10:00:00Z' },
    { user_id: OTHER, is_me: false, kept: false, display_name: 'Adriana', last_used_at: '2026-12-08T10:00:00Z' },
  ],
};

const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');

function scenario(over: Partial<Sc> = {}): Sc {
  return {
    added: [], list: 'live', remove: { ok: true }, request: { ok: true },
    confirm: { ok: true, other_user_id: OTHER }, login: { ok: true, other_user_id: OTHER },
    preview: KEEP_PREVIEW, join: { ok: true }, swap: { ok: true, joined: false }, verify: 'ok', ...over,
  };
}

/** Answer a mocked call: 'hang' is never fulfilled, 'net' is a dropped request, anything else is the JSON body. */
function reply(route: Route, r: Reply) {
  if (r === 'hang') return Promise.resolve();
  if (r === 'net') return route.abort('failed');
  return json(route, r);
}

/** Signed in as Adriana, every call of the feature mocked, nothing reaches Supabase. */
async function open(page: Page, path: string, s: Sc) {
  const fake = new OrganiserFake({ noOrganiser: true });
  await fake.install(page);
  // Later routes win: replace the fake's session user (Diego) with Adriana, and its clock with 16 Dec 12:00 London.
  const user = { id: ME, aud: 'authenticated', role: 'authenticated', email: MAIN, user_metadata: {} };
  const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: ME, role: 'authenticated', amr: [{ method: 'password', timestamp: 1 }] })}.sig`;
  const session = { access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: 'r', user };
  await page.addInitScript(({ v, ref }) => localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify(v)), { v: session, ref: projectRef });
  await page.clock.setFixedTime(new Date('2026-12-16T12:00:00Z'));
  await page.route('**/auth/v1/**', (route) => {
    const url = route.request().url();
    if (url.includes('/auth/v1/user')) return json(route, user);
    if (url.includes('/auth/v1/verify')) return s.verify === 'hang' ? Promise.resolve() : json(route, session);
    return json(route, {});
  });
  // Anything else that could leave the machine is refused loudly (the fake already answers /rest/v1).
  await page.route('**/functions/v1/**', (route) => route.abort('failed'));
  await page.route('**/functions/v1/account-signin-swap', (route) => {
    if (s.swap === 'forbidden') return json(route, { ok: false }, 403);
    return reply(route, s.swap);
  });
  await page.route('**/functions/v1/account-signin-add', (route) => reply(route, s.login));
  await page.route(`${RPC}my_signin_emails_v1`, (route) =>
    s.list === 'live' ? json(route, { ok: true, max_emails: 3, emails: s.added })
      : s.list === 'fail' ? json(route, { ok: false, error: 'boom' }) : reply(route, s.list));
  await page.route(`${RPC}remove_signin_email_v1`, (route) => {
    if (s.remove && (s.remove as { ok?: boolean }).ok === true) s.added = s.added.filter((e) => e.user_id !== route.request().postDataJSON()?.p_doorway_user_id);
    return reply(route, s.remove);
  });
  await page.route(`${RPC}request_signin_email_v1`, (route) => reply(route, s.request));
  await page.route(`${RPC}confirm_signin_email_v1`, (route) => reply(route, s.confirm));
  await page.route(`${RPC}join_preview_signin_email_v1`, (route) => reply(route, s.preview));
  await page.route(`${RPC}join_signin_email_v1`, (route) => {
    if ((s.join as { ok?: boolean }).ok === true && !s.added.some((e) => e.user_id === OTHER)) s.added = [...s.added, SECOND_ROW];
    return reply(route, s.join);
  });
  // Account settings / delete page + dancer-app reads, as account-settings.spec.ts mocks them.
  await page.route(`${RPC}_my_dancer_profile_id_v1`, (route) => json(route, 'persona-1'));
  await page.route(`${RPC}profile_complete_v1`, (route) => json(route, true));
  await page.route(`${RPC}my_account_erase_check_v1`, (route) => json(route, { can_erase: true, blockers: [], code: null }));
  await page.route(`${RPC}dancer_area_gate_v1`, (route) => json(route, { open: true, allowed: true }));
  await page.route(`${RPC}my_tickets_v1`, (route) => json(route, { tickets: [] }));
  await page.route('**/rest/v1/dancer_profiles**', (route) => {
    const single = (route.request().headers()['accept'] ?? '').includes('vnd.pgrst.object');
    const out = { id: 'persona-1', is_active: true, first_name: 'Adriana', dance_role: null, avatar_url: null, based_city_id: null, city: null };
    return json(route, single ? out : [out]);
  });
  await page.goto(path);
}

/** The fixed clock freezes the page fade part-way, so shots force it opaque (as account-settings.spec.ts does). */
async function solid(page: Page) {
  await page.evaluate(() => {
    for (let e: Element | null = document.querySelector('.max-w-md'); e; e = e.parentElement) (e as HTMLElement).style.opacity = '1';
  });
}

async function shot(page: Page, name: string) {
  await expectNoHorizontalScroll(page);
  await solid(page);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });
}

const SETTINGS = '/account/settings';
const ADD_BTN = () => 'settings-signin-email-add';

async function openAdd(page: Page, s: Sc, path = SETTINGS) {
  await open(page, path, s);
  await page.getByTestId(ADD_BTN()).click();
  await expect(page.getByTestId('add-email')).toBeVisible();
}

const typeEmail = async (page: Page, email = SECOND) => {
  await page.getByLabel('Your other email').fill(email);
  await page.getByRole('button', { name: 'Send code' }).click();
};
const typeCode = async (page: Page) => {
  await expect(page.getByLabel('Digit 1')).toBeVisible();
  await page.getByLabel('Digit 1').fill('123456'); // one box: the component spreads a whole code
  await expect(page.getByLabel('Digit 6')).toHaveValue('6');
  await page.getByRole('button', { name: 'Check code' }).click();
};
/** From Settings to the Keep screen (add, code, preview that can join). */
async function toKeep(page: Page, s: Sc) {
  await openAdd(page, s);
  await typeEmail(page);
  await typeCode(page);
  await expect(page.getByText('We keep this one')).toBeVisible();
}

test.describe('several emails shots @390', () => {
  test.skip(process.env.VITE_ENABLE_SEVERAL_EMAILS !== 'true', 'needs VITE_ENABLE_SEVERAL_EMAILS=true');
  test.use({ viewport: PHONE, deviceScaleFactor: 1, reducedMotion: 'reduce' });

  // ---- Settings: Your emails ----
  test('Main', async ({ page }) => {
    await open(page, SETTINGS, scenario());
    await expect(page.getByTestId('settings-signin-email-main')).toContainText('Main email');
    await expect(page.getByTestId('settings-signin-email-row')).toHaveCount(0);
    await shot(page, 'Main');
  });

  test('TwoEmails', async ({ page }) => {
    await open(page, SETTINGS, scenario({ added: [SECOND_ROW] }));
    await expect(page.getByTestId('settings-signin-email-row')).toContainText('Added 16 Dec');
    await shot(page, 'TwoEmails');
  });

  test('Remove', async ({ page }) => {
    await open(page, SETTINGS, scenario({ added: [SECOND_ROW] }));
    await page.getByTestId('settings-signin-email-remove').click();
    await expect(page.getByTestId('settings-signin-email-remove-sheet')).toBeVisible();
    await expect(page.getByText('Remove this email?')).toBeVisible();
    await page.waitForTimeout(500);
    await shot(page, 'Remove');
  });

  test('Removed', async ({ page }) => {
    await open(page, SETTINGS, scenario({ added: [SECOND_ROW] }));
    await page.getByTestId('settings-signin-email-remove').click();
    await page.getByTestId('settings-signin-email-remove-confirm').click();
    await expect(page.getByTestId('settings-signin-emails-removed')).toContainText('no longer opens this account');
    await expect(page.getByTestId('settings-signin-email-row')).toHaveCount(0);
    await page.waitForTimeout(500);
    await shot(page, 'Removed');
  });

  test('ListStates', async ({ page }) => {
    await open(page, SETTINGS, scenario({ list: 'fail' }));
    await expect(page.getByTestId('settings-signin-emails-error')).toContainText('We couldn\u2019t load your emails');
    await shot(page, 'ListStates');
  });

  test('ListLoading', async ({ page }) => {
    await open(page, SETTINGS, scenario({ list: 'hang' }));
    await expect(page.getByTestId('settings-signin-emails-loading')).toBeVisible();
    await shot(page, 'ListLoading');
  });

  // ---- Add another email ----
  test('AddType', async ({ page }) => {
    await openAdd(page, scenario());
    await expect(page.getByText('We\u2019ll send a 6-digit code to that email.')).toBeVisible();
    await shot(page, 'AddType');
  });

  test('AddSlow', async ({ page }) => {
    await openAdd(page, scenario({ request: 'net' }));
    await typeEmail(page);
    await expect(page.getByText('We couldn\u2019t send the code. Your email is still here. Try again.')).toBeVisible();
    await expect(page.getByLabel('Your other email')).toHaveValue(SECOND);
    await shot(page, 'AddSlow');
  });

  test('AddRefused', async ({ page }) => {
    await openAdd(page, scenario({ request: { ok: false, error: 'already_added' } }));
    await typeEmail(page);
    await expect(page.getByText('That email is already on this account.')).toBeVisible();
    await shot(page, 'AddRefused');
  });

  test('CodeWrong', async ({ page }) => {
    await openAdd(page, scenario({ confirm: { ok: false, error: 'wrong_code' } }));
    await typeEmail(page);
    await typeCode(page);
    await expect(page.getByText('That code isn\u2019t right. Change a digit and try again.')).toBeVisible();
    await shot(page, 'CodeWrong');
  });

  test('CodeExpired', async ({ page }) => {
    await openAdd(page, scenario({ confirm: { ok: false, error: 'expired' } }));
    await typeEmail(page);
    await typeCode(page);
    await expect(page.getByText('That code has run out. Nothing changed.')).toBeVisible();
    await shot(page, 'CodeExpired');
  });

  test('Added', async ({ page }) => {
    // needs_login: the email had no login yet, the edge function gives it one, then preview + join run unseen.
    await openAdd(page, scenario({ confirm: { ok: true, needs_login: true } }));
    await typeEmail(page);
    await typeCode(page);
    await expect(page.getByText('Email added')).toBeVisible();
    await expect(page.getByText('We sent a short notice to both.')).toBeVisible();
    await shot(page, 'Added');
  });

  // ---- Join your two profiles ----
  test('Keep', async ({ page }) => {
    await toKeep(page, scenario());
    await expect(page.getByRole('button', { name: 'Join my profiles' })).toBeVisible();
    await shot(page, 'Keep');
  });

  test('Joining', async ({ page }) => {
    await toKeep(page, scenario({ join: 'hang' }));
    await page.getByRole('button', { name: 'Join my profiles' }).click();
    await expect(page.getByText('Please keep this page open.')).toBeVisible();
    await shot(page, 'Joining');
  });

  test('JoinFailed', async ({ page }) => {
    await toKeep(page, scenario({ join: { ok: false, error: 'failed' } }));
    await page.getByRole('button', { name: 'Join my profiles' }).click();
    await expect(page.getByText('We couldn\u2019t join them. Nothing changed. Both accounts work as before.')).toBeVisible();
    await shot(page, 'JoinFailed');
  });

  test('Refused', async ({ page }) => {
    await openAdd(page, scenario({ preview: { ...KEEP_PREVIEW, can_join: false, refusals: ['both_sell_or_organise'] } }));
    await typeEmail(page);
    await typeCode(page);
    await expect(page.getByText('We can\u2019t join these here')).toBeVisible();
    await shot(page, 'Refused');
  });

  test('Joined', async ({ page }) => {
    await toKeep(page, scenario());
    await page.getByRole('button', { name: 'Join my profiles' }).click();
    await expect(page.getByTestId('settings-signin-emails-joined')).toContainText('Done. One profile now.');
    await expect(page.getByTestId('settings-signin-email-row')).toHaveCount(1);
    await page.waitForTimeout(500);
    await shot(page, 'Joined');
  });

  // ---- Sign-in swap ----
  test('SwapOpen', async ({ page }) => {
    await open(page, SETTINGS, scenario({ swap: { ok: true, joined: true, token_hash: 'hash', type: 'email' }, verify: 'hang' }));
    await expect(page.getByTestId('account-swap-opening')).toContainText('Opening your account');
    await shot(page, 'SwapOpen');
  });

  test('SwapFail', async ({ page }) => {
    await open(page, SETTINGS, scenario({ swap: 'forbidden' }));
    await expect(page.getByTestId('account-swap-failed')).toContainText('We couldn\u2019t open your account');
    await shot(page, 'SwapFail');
  });

  // ---- Change main email, delete page ----
  test('ChangeMain', async ({ page }) => {
    await open(page, SETTINGS, scenario());
    await page.getByTestId('settings-signin-email-change-main').click();
    await expect(page.getByTestId('change-main')).toBeVisible();
    await expect(page.getByTestId('change-main-input')).toHaveValue('');
    await shot(page, 'ChangeMain');
  });

  test('DeleteNote', async ({ page }) => {
    await open(page, `${SETTINGS}/delete`, scenario({ added: [SECOND_ROW] }));
    await expect(page.getByTestId('delete-signin-emails-note')).toContainText('Both emails are on this account');
    await shot(page, 'DeleteNote');
  });

  // ---- Tickets tab ----
  test('TicketsEntry', async ({ page }) => {
    await open(page, '/app/tickets', scenario());
    await expect(page.getByTestId('tickets-email-open')).toHaveText('Have tickets under another email? Add it');
    await shot(page, 'TicketsEntry');
  });

  test('TicketsAddType', async ({ page }) => {
    await open(page, '/app/tickets', scenario());
    await page.getByTestId('tickets-email-open').click();
    await expect(page.getByTestId('add-email')).toBeVisible();
    await expect(page.getByText('We\u2019ll send a 6-digit code to that email.')).toBeVisible();
    await shot(page, 'TicketsAddType');
  });
});

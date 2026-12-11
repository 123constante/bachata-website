import { test, expect, type Page } from '@playwright/test';
import { PHONE, OrganiserFake, expectNoHorizontalScroll, json } from '../helpers/organiserFake';
import { DANCER_SHAPES } from '../../../src/modules/dancer-app/api/fixtures';

// Party chat smoke at 390x844 (PR B: one get_party_chat_sync_v1 call per tick, cursor, paused state).
// Network-layer mocks only (organiser fake for the session, page.route for the chat RPCs).
// Needs the dev server to run with VITE_ENABLE_PARTY_CHAT=true (not set by playwright.config.ts on
// purpose: it would put the party card on every Nights spec); the test skips itself without it.
// Run: VITE_ENABLE_PARTY_CHAT=true npx playwright test tests/e2e/dancer-app/party-chat.spec.ts --project=chromium

const CHAT = 'c1c1c1c1-0000-4000-8000-000000000001';
const rpc = (name: string) => `**/rest/v1/rpc/${name}`;
const chat = { id: CHAT, city_id: 'x', city_name: 'London', party_date: '2026-10-08', closes_at: null, state: 'open' };
const msg = (id: string, body: string, at: string, mine = false) => ({ id, kind: 'user', profile_id: mine ? 'me' : 'p1', display_name: mine ? 'Me' : 'Ana', avatar_url: null, body, created_at: at, mine });

async function open(page: Page, mode: { paused?: boolean } = {}) {
  const syncBodies: Record<string, unknown>[] = [];
  const posted: string[] = [];
  const msgs = [msg('m1', 'Anyone up for Soho after?', '2026-10-08T20:00:00Z'), msg('m2', 'Yes, see you there', '2026-10-08T20:01:00Z', true)];
  const fake = new OrganiserFake({ noOrganiser: true });
  await fake.install(page);
  await page.route(rpc('dancer_area_gate_v1'), (r) => json(r, { open: true, allowed: true }));
  await page.route(rpc('my_dancer_edit_v1'), (r) => json(r, DANCER_SHAPES.fourFieldComplete.profile));
  await page.route(rpc('get_party_chat_sync_v1'), (r) => {
    syncBodies.push(r.request().postDataJSON());
    if (mode.paused) return json(r, { ok: false, error: 'paused' });
    return json(r, { ok: true, chat, snapshot: syncBodies.length === 1, messages: syncBodies.length === 1 ? msgs : [], removed_ids: [], has_older: false, more_since: false, cursor: `2026-10-08T20:0${syncBodies.length}:00Z`, member_count: 2, members_version: 'v1', next_poll_ms: 3000 });
  });
  await page.route(rpc('get_party_chat_members_v1'), (r) => json(r, { ok: true, member_count: 2, truncated: false, members: [
    { profile_id: 'p1', first_name: 'Ana', avatar_url: null, role: null, joined_at: '2026-10-08T19:00:00Z', is_me: false },
    { profile_id: 'me', first_name: 'Me', avatar_url: null, role: null, joined_at: '2026-10-08T19:30:00Z', is_me: true },
  ] }));
  await page.route(rpc('post_party_chat_message_v1'), (r) => { posted.push(String(r.request().postDataJSON().p_body)); return json(r, { ok: true }); });
  await page.route(rpc('mark_party_chat_read_v1'), (r) => json(r, { ok: true }));
  await page.route(rpc('get_party_chat_unread_v1'), (r) => json(r, { ok: true, muted: false, unread: 0 }));
  await page.goto(`/app/party-chat/${CHAT}`);
  return { syncBodies, posted };
}

test.describe('party chat 390x844', () => {
  test.use({ viewport: PHONE });
  test.skip(process.env.VITE_ENABLE_PARTY_CHAT !== 'true', 'dev server must run with VITE_ENABLE_PARTY_CHAT=true');

  test('opens, polls with the cursor, sends, no horizontal scroll', async ({ page }) => {
    const { syncBodies, posted } = await open(page);
    await expect(page.getByTestId('party-chat-msg')).toHaveCount(2);
    await expect(page.getByTestId('party-chat-strip-count')).toHaveText('2 here tonight');
    await expectNoHorizontalScroll(page);
    await expect.poll(() => syncBodies.length, { timeout: 15_000 }).toBeGreaterThanOrEqual(2);
    expect(syncBodies[0]).toEqual({ p_chat_id: CHAT, p_since: null });
    expect(syncBodies[1].p_since).toBe('2026-10-08T20:01:00Z');
    await page.getByTestId('party-chat-input').fill('On my way');
    await page.getByTestId('party-chat-send').click();
    await expect.poll(() => posted).toEqual(['On my way']);
    await page.screenshot({ path: 'test-results/dancer-app-party-chat.png' });
  });

  test('paused: calm screen, no composer', async ({ page }) => {
    await open(page, { paused: true });
    await expect(page.getByTestId('party-chat-paused')).toBeVisible();
    await expect(page.getByTestId('party-chat-input')).toHaveCount(0);
    await expectNoHorizontalScroll(page);
  });
});

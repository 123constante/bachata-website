// @vitest-environment jsdom
/** Bring-back (flags.resumeOnSignIn): the resumed questions with "Not now", and the reminder email's button (?r=). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => {
  vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true');
  return { on: true, link: vi.fn(), missing: [] as string[] | null };
});
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? true : k === 'resumeOnSignIn' ? h.on : Reflect.get(t, k)) }) };
});
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: (name: string, args: unknown) => (name === 'photo_nudge_resume_v1' ? h.link(args) : name === 'my_profile_missing_v2' && h.missing ? Promise.resolve({ data: { missing: h.missing, values: {} }, error: null }) : Promise.resolve({ data: null, error: { message: 'not in this test' } })),
}));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { testAuth } from '@/modules/dancer-app/shell/testAuth';
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';

type Over = Partial<MyDancerEdit>;
const BASE = { first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower', buyer_roles: ['dancer'], favorite_styles: ['Sensual'], dance_started_year: 2020, looking_for_partner: false } as Over;
const NO_NAME: Over = { ...BASE, first_name: null };
const NO_ROLE: Over = { ...BASE, dance_role: null };
const FULL: Over = { ...BASE, avatar_url: 'https://x.test/a.jpg' };
const R = '/app/welcome?r=tok';
const open = (path: string, over: Over) => renderInShell({ path, auth: { id: 'u-back', email: 'sam@example.com' }, backend: { shape: 'emptyStub', profile: makeProfile(over) } });
const answer = (data: unknown) => h.link.mockResolvedValue({ data, error: null });
const find = (id: string) => screen.findByTestId(id, undefined, { timeout: 4000 });
const at = (r: { location: () => string }, want: string) => waitFor(() => expect(r.location()).toBe(want), { timeout: 4000 });

beforeEach(() => { h.on = true; h.missing = []; h.link.mockReset(); answer({ ok: true, match: true, masked_email: 'm...@example.com' }); });
afterEach(async () => {
  await new Promise((r) => setTimeout(r, 50));
  cleanup(); resetShell(); localStorage.clear(); sessionStorage.clear();
});

describe('a resumed question', () => {
  it.each([
    ['the page they were heading to', '&returnTo=%2Fevent%2Fe1', '/event/e1'],
    ['the event bridge', '&returnTo=%2Fevent-return%3Fto%3Dhttps%253A%252F%252Fa.bachatacalendar.co.uk%252F', '/event-return?to=https%3A%2F%2Fa.bachatacalendar.co.uk%2F'],
    ['Home with nowhere to go', '', '/app/home'],
    ['Home, not a page that sends them back (no loop): Continue as', '&returnTo=%2Faccount%2Fcontinue', '/app/home'],
    ['Home, not a page that sends them back (no loop): organiser home', '&returnTo=%2Faccount%2Fo', '/app/home'],
    ['Home for an off-site address', '&returnTo=https%3A%2F%2Fevil.example', '/app/home'],
  ])('Not now goes to %s', async (_n, query, want) => {
    const r = open(`/app/welcome?resume=1${query}`, NO_NAME);
    await find('onboarding-name');
    fireEvent.click(screen.getByTestId('onboarding-not-now'));
    await at(r, want);
    expect(r.backend.calls.filter((c) => JSON.stringify(c).includes('save'))).toEqual([]);
  });

  it('opens straight on the question, not "Welcome back", after leaving half way; typed text is kept', async () => {
    open('/app/welcome?resume=1', NO_NAME);
    fireEvent.change((await find('onboarding-name')).querySelector('input')!, { target: { value: 'Mar' } });
    cleanup();
    open('/app/welcome?resume=1', NO_NAME);
    expect((await find('onboarding-name')).querySelector('input')!.value).toBe('Mar');
    expect(screen.queryByTestId('onboarding-back-again')).toBeNull();
  });

  it.each([['a sign-up', '/app/welcome', true], ['the switch off', '/app/welcome?resume=1', false]])('%s has no Not now', async (_n, path, on) => {
    h.on = on;
    open(path, NO_NAME);
    await find('onboarding-name');
    expect(screen.queryByTestId('onboarding-not-now')).toBeNull();
  });
});

describe('the reminder email\'s button', () => {
  it('welcomes back, says what is left, and Step in opens the first unanswered question', async () => {
    const r = open(R, NO_ROLE);
    const text = (await find('welcome-back')).textContent!;
    expect(text).toContain('Ana');
    expect(text).toContain('Left: lead or follow, your photo.');
    expect(h.link).toHaveBeenCalledWith({ p_resume: 'tok' });
    fireEvent.click(screen.getByTestId('welcome-step'));
    await find('onboarding-lead');
    expect(r.location()).toBe('/app/welcome?resume=1');
    expect(screen.getByTestId('onboarding-not-now')).toBeTruthy();
  });

  it('only the photo left: says so and opens the photo screen, with a way out', async () => {
    const r = open(R, BASE);
    expect((await find('welcome-back')).textContent).toContain('Only your photo is left.');
    fireEvent.click(screen.getByTestId('welcome-step'));
    await at(r, '/app/me/photo?return=%2Fapp%2Fhome');
    expect((await find('photo-back')).getAttribute('href')).toBe('/app/home');
  });

  it('Not now: Home', async () => {
    const r = open(R, NO_ROLE);
    await find('welcome-back');
    fireEvent.click(screen.getByTestId('welcome-not-now'));
    await at(r, '/app/home');
  });

  it('the cream badge says who it is, and the button reads as on every welcome back', async () => {
    open(R, NO_ROLE);
    const page = await find('welcome-back');
    expect(page.querySelector('.badge .name')?.textContent).not.toBe('Your name');
    expect(page.querySelector('.sub')?.textContent).toMatch(/^Your answers are saved\. About 2 minutes\. Left: /);
    expect(screen.getByTestId('welcome-step').textContent).toBe('Carry on where I was');
  });

  it('finished: Home, no welcome', async () => {
    const r = open(R, FULL);
    await at(r, '/app/home');
    expect(screen.queryByTestId('welcome-back')).toBeNull();
  });

  it('only must-answer questions left: says which, and Step in opens the first of them, never the four again', async () => {
    h.missing = ['start_year', 'partner'];
    const r = open(R, FULL);
    expect((await find('welcome-back')).textContent).toContain('Left: your years dancing, a dance partner.');
    fireEvent.click(screen.getByTestId('welcome-step'));
    expect((await screen.findAllByTestId('poster-year', undefined, { timeout: 4000 })).length).toBeGreaterThan(0);
    expect(r.location()).toBe('/app/welcome?ask=1');
    expect(screen.queryByTestId('onboarding-name')).toBeNull();
  });

  it('the four done but the list could not be read: never called finished, and never a blank "Left:"', async () => {
    h.missing = null;
    const r = open(R, FULL);
    expect((await find('welcome-back')).textContent).not.toMatch(/Left: ?\./);
    fireEvent.click(screen.getByTestId('welcome-step'));
    await find('onboarding-questions-error');
    expect(r.location()).toBe('/app/welcome?ask=1');
  });

  it('a forged or old token: no welcome, just what is left', async () => {
    answer({ ok: false, reason: 'link_not_valid' });
    const r = open(R, NO_NAME);
    await find('onboarding-name');
    expect(r.location()).toBe('/app/welcome?resume=1');
  });

  it('another account: both emails shown, no question drawn, and staying signed in opens the site', async () => {
    answer({ ok: true, match: false, masked_email: 'm...@example.com' });
    const r = open(R, NO_NAME);
    const text = (await find('wrong-account')).textContent!;
    expect(text).toContain('sam@example.com');
    expect(text).toContain('m...@example.com');
    expect(screen.queryByTestId('onboarding-name')).toBeNull();
    fireEvent.click(screen.getByTestId('wrong-home'));
    await at(r, '/');
  });

  it('a sign-out that fails says so and can be tried again', async () => {
    answer({ ok: true, match: false, masked_email: 'm...@example.com' });
    open(R, NO_NAME);
    await find('wrong-account');
    testAuth.signOut = 'failed';
    fireEvent.click(screen.getByTestId('wrong-switch'));
    await screen.findByRole('alert');
    expect((screen.getByTestId('wrong-switch') as HTMLButtonElement).disabled).toBe(false);
  });

  it('signed out: sign in, and the token comes back with them', async () => {
    const r = renderInShell({ path: R, auth: 'signed-out' });
    await at(r, '/auth?mode=signin&returnTo=%2Fapp%2Fwelcome%3Fr%3Dtok');
    expect(h.link).not.toHaveBeenCalled();
  });

  it('no signal: words and Try again, never the questions of an unknown account', async () => {
    h.link.mockRejectedValueOnce(new Error('Failed to fetch'));
    open(R, NO_ROLE);
    await find('reminder-link-error');
    expect(screen.queryByTestId('onboarding-lead')).toBeNull();
    fireEvent.click(screen.getByTestId('reminder-retry'));
    await find('welcome-back');
  });

  it('switch off: the link is not read and the questions open as today', async () => {
    h.on = false;
    open(R, NO_NAME);
    await find('onboarding-name');
    expect(h.link).not.toHaveBeenCalled();
  });
});

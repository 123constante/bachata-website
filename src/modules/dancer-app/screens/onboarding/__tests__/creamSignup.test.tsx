// @vitest-environment jsdom
/** The cream sign-up: what the drawing does not know (saves in flight, failed reads, leaving) and that it stays on its own screen. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

type Reply = { data: unknown; error: { message: string } | null };
const h = vi.hoisted(() => {
  vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true');
  return { missing: [] as string[], values: {} as Record<string, unknown>, saves: [] as Record<string, unknown>[], save: null as null | (() => Promise<Reply>), city: null as null | (() => Promise<Reply>) };
});
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? true : Reflect.get(t, k)) }) };
});
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async (fn: string, args?: { p_payload: Record<string, unknown> }) => {
    const answer = () => ({ data: { roles: ['dancer'], missing: h.missing, values: h.values }, error: null });
    if (fn === 'search_cities_any_v1') return h.city ? h.city() : { data: [], error: null };
    if (fn === 'my_profile_finish_save_v2') {
      h.saves.push(args!.p_payload);
      if (h.save) return h.save();
      h.missing = h.missing.slice(1);
    }
    return answer();
  },
}));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createFakeBackend } from '@/modules/dancer-app/api/fakeBackend';
import { DancerApiError } from '@/modules/dancer-app/api/errors';
import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';
import { creamCard, creamLine } from '../modelV3';
import { creamRules } from '../PosterSteps';

// Vitest empties css imports, so the file itself is read.
const creamCss = readFileSync(path.resolve(process.cwd(), 'src/modules/dancer-app/screens/cream/cream.css'), 'utf8');
const UID = 'u-cream';
const FOUR: Partial<MyDancerEdit> = { first_name: 'Ana', based_city_id: CITY_LONDON.id, city_name: 'London', dance_role: 'Follower', avatar_url: 'https://x.test/a.jpg', buyer_roles: ['dancer'], nationality: 'GB' };
const FULL = { languages: ['English'], dance_styles: ['Sensual'], bio: 'x', instagram: 'x', surname: 'x', phone: '1', display_name: 'x', favorite_songs: ['x'], achievements: ['x'], facebook: 'x', website_url: 'x' };
const open = (over: Partial<MyDancerEdit> = {}, { midway = true, path = '/app/welcome' } = {}) => {
  if (midway) localStorage.setItem(`poster_in_flow_v1:${UID}`, '1');
  return renderInShell({ path, auth: { id: UID, created_at: new Date().toISOString() }, backend: { shape: 'emptyStub', profile: makeProfile({ ...FOUR, ...over }) } });
};
const go = () => screen.getByTestId('onboarding-continue') as HTMLButtonElement;
const held = () => {
  let release!: (r: Reply) => void;
  const reply = new Promise<Reply>((r) => { release = r; });
  return { reply, release: (r: Reply) => act(async () => { release(r); }) };
};

beforeEach(() => { Object.assign(h, { missing: [], values: FULL, saves: [], save: null, city: null }); });
afterEach(() => {
  cleanup();
  resetShell();
  localStorage.clear();
  sessionStorage.clear();
});

describe('the drawing stays on its own screen', () => {
  it('only its own rules are used: nothing for the page, the toolbar, Me, or every p', () => {
    const rules = creamRules(creamCss);
    expect(creamCss).toMatch(/^html,body\{/m);
    expect(rules.split('\n').filter((l) => !/^(\.dc\.dc\.dc |@keyframes fall|@media \(prefers-reduced-motion)/.test(l))).toEqual([]);
    expect(rules).toContain('.dc.dc.dc .badge{');
    expect(rules).not.toMatch(/\bbody\b|\.me |@import/);
  });
});

describe('the badge', () => {
  it.each([
    ['nothing yet', { first_name: null, display_name: null, dance_role: null, city_name: null, avatar_url: null }, { name: '', line: '', photo: undefined }],
    ['only the page name', { first_name: null, display_name: 'DJ Ana', dance_role: null, city_name: null, avatar_url: null }, { name: 'DJ Ana', line: '', photo: undefined }],
    ['all of it', { first_name: ' Ana ', display_name: null, dance_role: 'Lead and Follow', city_name: 'London', avatar_url: 'a.jpg' }, { name: 'Ana', line: 'Both \u00b7 London', photo: 'a.jpg' }],
  ] as const)('%s', (_n, p, want) => expect(creamCard(p)).toEqual(want));
  it('half a line has no dot', () => expect([creamLine('Leader', null), creamLine(null, 'Leeds')]).toEqual(['Leader', 'Leeds']));
});

describe('a saved photo whose file no longer loads (P988)', () => {
  it('the badge falls back to what a dancer without a photo sees; another picture failing changes nothing', async () => {
    h.missing = ['start_year'];
    const { container } = open();
    await screen.findByRole('radio', { name: '2 years ago' });
    const photo = () => container.querySelector(`img[src="${FOUR.avatar_url}"]`);
    expect(photo()).toBeTruthy();
    const badge = photo()!.closest('.badge')!;
    const other = document.createElement('img');
    other.src = 'https://x.test/other.jpg';
    screen.getByTestId('onboarding-more').append(other);
    fireEvent.error(other);
    expect(photo()).toBeTruthy();
    fireEvent.error(photo()!);
    await waitFor(() => expect(photo()).toBeNull());
    expect(badge.textContent).toContain('A');
    expect(badge.textContent).toContain('Ana');
  });
});

describe('country, year, partner: one save at a time', () => {
  it('a held save: a second tap, another pick and Back change nothing; one write goes', async () => {
    h.missing = ['start_year'];
    const wait = held();
    h.save = () => wait.reply;
    open();
    fireEvent.click(await screen.findByRole('radio', { name: '2 years ago' }));
    fireEvent.click(go());
    expect(go().disabled).toBe(true);
    expect(screen.getByTestId('onboarding-why').textContent).toBe('Saving\u2026');
    fireEvent.click(go());
    fireEvent.click(screen.getByRole('radio', { name: '5 years ago' }));
    fireEvent.click(screen.getByTestId('onboarding-back'));
    expect(screen.getByRole('radio', { name: '2 years ago' }).getAttribute('aria-checked')).toBe('true');
    h.missing = [];
    await wait.release({ data: { missing: [], values: FULL }, error: null });
    await waitFor(() => expect(screen.getByTestId('youre-in')).toBeTruthy());
    expect(h.saves).toEqual([{ dance_started_year: new Date().getFullYear() - 2 }]);
  });

  it('a held "ideal partner" save: Skip and typing wait too', async () => {
    h.missing = ['partner'];
    const wait = held();
    h.save = () => wait.reply;
    open();
    fireEvent.click(await screen.findByRole('radio', { name: 'Yes, I am' }));
    fireEvent.click(go());
    fireEvent.click(screen.getByRole('button', { name: 'Classes' }));
    fireEvent.click(screen.getByRole('button', { name: '5+ years' }));
    fireEvent.click(go());
    fireEvent.click(screen.getByRole('button', { name: 'Skip for now' }));
    fireEvent.change(screen.getByTestId('partner-details'), { target: { value: 'late' } });
    expect((screen.getByTestId('partner-details') as HTMLInputElement).value).toBe('');
    h.missing = [];
    await wait.release({ data: { missing: [], values: FULL }, error: null });
    await waitFor(() => expect(screen.getByTestId('youre-in')).toBeTruthy());
    expect(h.saves).toEqual([{ looking_for_partner: true, partner_practice_goals: ['Practice'], partner_search_role: null, partner_years_min: 5, partner_years_max: null }]);
  });

  it('country: search, flags, nothing found, and the pick kept while searching', async () => {
    open({ nationality: null });
    fireEvent.click(await screen.findByRole('button', { name: /United Kingdom/ }));
    const search = screen.getByLabelText('Search countries');
    fireEvent.change(search, { target: { value: 'zzzz' } });
    expect(screen.getByText('Nothing found.')).toBeTruthy();
    expect(document.querySelector('.badge .slot')?.textContent).toBe('United Kingdom');
    fireEvent.change(search, { target: { value: 'pola' } });
    fireEvent.click(screen.getByRole('button', { name: /Poland/ }));
    fireEvent.click(go());
    await waitFor(() => expect(h.saves).toEqual([{ nationality: 'PL' }]));
  });

  it('WhatsApp: a refused number keeps the number and the server\u2019s words; an offline save offers help and Try again', async () => {
    h.missing = ['whatsapp'];
    h.save = async () => ({ data: null, error: { message: 'invalid_whatsapp' } });
    open();
    const box = (await screen.findByLabelText(/WhatsApp/)) as HTMLInputElement;
    expect(go().disabled).toBe(true);
    fireEvent.change(box, { target: { value: '12' } });
    fireEvent.click(go());
    expect((await screen.findByRole('alert')).textContent).toBe('That WhatsApp number does not look right. Check it and try again.');
    expect(go().textContent).toBe('Continue');
    expect(screen.queryByTestId('poster-save-help')).toBeNull();
    h.save = async () => { throw new TypeError('Failed to fetch'); };
    fireEvent.click(go());
    expect(await screen.findByTestId('poster-save-help')).toBeTruthy();
    expect(go().textContent).toBe('Try again');
    expect(box.value).toBe('12');
  });
});

describe('the city list', () => {
  const city = () => open({ based_city_id: null, city_name: null, avatar_url: null, strength: { ...makeProfile().strength, missing: ['city'] } as MyDancerEdit['strength'] }, { midway: false });
  const row = (id: string, name: string, country: string) => ({ city_id: id, city_name: name, country_name: country });
  it.each<[string, () => Promise<Reply>, string[], RegExp]>([
    ['two with one name', async () => ({ data: [row('1', 'Valencia', 'Spain'), row('2', 'Valencia', 'Venezuela')], error: null }), ['Valencia, Spain', 'Valencia, Venezuela'], /Big cities/],
    ['the same name twice in one country', async () => ({ data: [row('1', 'Newport', 'United Kingdom'), row('2', 'Newport', 'United Kingdom')], error: null }), ['Newport, United Kingdom', 'Newport, United Kingdom (2)'], /Big cities/],
    ['no answer', async () => ({ data: null, error: { message: 'offline' } }), [], /The city search did not load/],
    ['an empty list', async () => ({ data: [], error: null }), [], /The city search did not load/],
    ['a slow answer', () => new Promise<Reply>(() => {}), [], /Searching/],
  ])('%s', async (_n, reply, names, says) => {
    h.city = reply;
    city();
    await screen.findByTestId('onboarding-city');
    expect(await screen.findByText(says)).toBeTruthy();
    await waitFor(() => expect(screen.queryAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual(names));
    expect(screen.queryByTestId('poster-city-nomatch')).toBeNull();
    expect(go().disabled).toBe(true);
  });
});

describe('leaving and coming back', () => {
  it('"Welcome back": Not now leaves, and the next visit says welcome back again', async () => {
    const lead: Partial<MyDancerEdit> = { dance_role: null, avatar_url: null };
    const r = open(lead);
    await screen.findByTestId('onboarding-back-again');
    expect(screen.getByText('Ana', { selector: '.name' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    await waitFor(() => expect(r.location()).toBe('/app/home'));
    expect(localStorage.getItem(`poster_in_flow_v1:${UID}`)).toBe('1');
  });

  it('the page does not load: the drawn screen, and Try again reads it again', async () => {
    const backend = createFakeBackend({ shape: 'emptyStub', profile: makeProfile({ ...FOUR, avatar_url: null }) });
    const real = backend.fetchMyDancerEdit.bind(backend);
    let down = true;
    backend.fetchMyDancerEdit = () => (down ? Promise.reject(new DancerApiError('unknown', 'boom')) : real());
    const r = renderInShell({ path: '/app/welcome', auth: { id: UID }, backend });
    await screen.findByTestId('onboarding-load-error');
    expect(screen.getByRole('heading').textContent).toBe('That did not work');
    expect(screen.getByRole('alert').textContent).toBe('Something went wrong. Check your connection and try again.');
    expect(screen.getByTestId('onboarding-retry').textContent).toBe('Try again');
    expect(screen.getByRole('button', { name: 'Back to the calendar' })).toBeTruthy();
    down = false;
    fireEvent.click(screen.getByTestId('onboarding-retry'));
    await screen.findByTestId('onboarding-photo');
    expect(r.location()).toBe('/app/welcome');
  });
});

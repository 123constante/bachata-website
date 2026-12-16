// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

vi.hoisted(() => vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true'));
const posterFlag = vi.hoisted(() => ({ on: true }));
const rpc = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? posterFlag.on : Reflect.get(t, k)) }) };
});
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => rpc.fn(...a) }));
vi.mock('@/modules/dancer-app/screens/onboarding/neon/neonConfetti', () => ({ boom: vi.fn() }));
vi.mock('@/modules/dancer-app/shell/confetti', () => ({ daConfetti: vi.fn() }));
vi.mock('@/modules/dancer-app/screens/onboarding/useLazy', () => ({ useLazy: () => ({ FAVORITE_STYLE_OPTIONS: ['Zouk', 'Kizomba'] }) }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';
import { copyFor } from '@/modules/dancer-app/api/errors';
import { INSTAGRAM_PROBLEM_COPY } from '@/lib/instagramHandle';

const BAD_LINK = 'That link does not look right. Paste the full address, starting with https://';
const PHOTO_FLAG = 'da-onboarding-v3-photo';
const NOW = new Date().getFullYear();

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  rpc.fn.mockReset();
  rpc.fn.mockImplementation(async (fn: string) => {
    if (fn === 'my_role_intent_v1') return { data: { roles: ['dancer'], declined: [] }, error: null };
    return { data: { roles: ['dancer'], changed: true }, error: null };
  });
});
afterEach(() => {
  cleanup();
  resetShell();
  posterFlag.on = true;
});

/** A profile whose only gap is the photo (null) or, with a photo, parked on the photo step by the hand-off flag. */
const profileAt = (over: Partial<MyDancerEdit> = {}): MyDancerEdit => {
  const p = makeProfile({ buyer_roles: ['dancer'], favorite_styles: ['Zouk'], dance_started_year: NOW - 3, looking_for_partner: false, avatar_url: 'https://x.test/a.jpg', bio: null, instagram: null, website_url: null, ...over });
  return { ...p, strength: { ...p.strength, missing: p.avatar_url ? [] : ['photo'] } };
};
const open = (profile: MyDancerEdit, path = '/app/welcome') => {
  if (profile.avatar_url) sessionStorage.setItem(PHOTO_FLAG, '1');
  return renderInShell({ path, backend: { shape: 'emptyStub', profile } });
};
const saves = (r: ReturnType<typeof open>) => r.backend.calls.filter((c) => c.fn === 'saveMyDancerProfile').map((c) => c.args);
const go = () => screen.getByTestId('onboarding-continue') as HTMLButtonElement;
const finish = () => screen.getByTestId('onboarding-finish') as HTMLButtonElement;
const bioBox = () => screen.getByTestId('onboarding-bio-input') as HTMLTextAreaElement;
const linkBox = () => screen.getByTestId('onboarding-link-input') as HTMLInputElement;
const errLine = () => screen.queryByTestId('onboarding-error')?.textContent ?? null;
const toBio = async (over: Partial<MyDancerEdit> = {}) => {
  const r = open(profileAt(over));
  await screen.findByTestId('onboarding-photo');
  fireEvent.click(go());
  await screen.findByTestId('onboarding-bio');
  return r;
};

describe('photo (step 8)', () => {
  it('no photo: dashed face box, both buttons hand off as today, "Use this photo" disabled with the reason', async () => {
    const r = open(profileAt({ avatar_url: null }));
    await screen.findByTestId('onboarding-photo');
    expect(screen.getByRole('heading').textContent).toBe('Show us your face');
    expect(screen.getByTestId('poster-step').textContent).toBe('8 of 9');
    const face = screen.getByTestId('poster-photo-face');
    expect(face.className).toBe('poster-signup-face');
    expect(face.textContent).toBe('Your face,looking at the camera');
    expect(screen.getByTestId('onboarding-photo-tile').textContent).toBe('Take photo');
    expect(screen.getByTestId('poster-photo-choose').textContent).toBe('Choose from my photos');
    expect(go().textContent).toBe('Use this photo');
    expect(go().disabled).toBe(true);
    expect(screen.getByTestId('onboarding-why').textContent).toBe('Add a photo to continue.');
    fireEvent.click(screen.getByTestId('poster-photo-choose'));
    await waitFor(() => expect(r.location()).toContain('/app/me/photo'));
    expect(sessionStorage.getItem(PHOTO_FLAG)).toBe('1');
    expect(saves(r)).toEqual([]);
  });

  it('"Take photo" is the same hand-off', async () => {
    const r = open(profileAt({ avatar_url: null }));
    await screen.findByTestId('onboarding-photo');
    fireEvent.click(screen.getByTestId('onboarding-photo-tile'));
    await waitFor(() => expect(r.location()).toContain('/app/me/photo'));
  });

  it('with a photo: the real photo in the face box, "Take another", "Use this photo" moves on and saves nothing', async () => {
    const r = open(profileAt());
    await screen.findByTestId('onboarding-photo');
    expect(screen.getByTestId('poster-photo-face').className).toBe('poster-signup-face on');
    expect((screen.getByAltText('Your photo') as HTMLImageElement).src).toBe('https://x.test/a.jpg');
    expect(screen.getByTestId('onboarding-photo-tile').textContent).toBe('Take another');
    expect(screen.queryByTestId('poster-photo-choose')).toBeNull();
    expect(go().disabled).toBe(false);
    expect(screen.getByTestId('onboarding-why').textContent).toBe('');
    fireEvent.click(go());
    await screen.findByTestId('onboarding-bio');
    expect(saves(r)).toEqual([]);
  });
});

describe('bio (step 9)', () => {
  it('the drawn screen: boxes keep their labels, input modes and test ids; Finish and Skip', async () => {
    await toBio();
    expect(screen.getByRole('heading').textContent).toBe('Tell us about you');
    expect(screen.getByTestId('poster-step').textContent).toBe('9 of 9');
    expect(bioBox().getAttribute('aria-label')).toBe('A short bio (optional)');
    expect(linkBox().getAttribute('aria-label')).toBe('Instagram or other link (optional)');
    expect(linkBox().getAttribute('inputmode')).toBe('url');
    expect(linkBox().getAttribute('autocapitalize')).toBe('none');
    expect(linkBox().getAttribute('autocorrect')).toBe('off');
    expect(finish().textContent).toBe('Finish');
    expect(finish().disabled).toBe(false);
    expect(screen.getByTestId('onboarding-skip').textContent).toBe('Skip for now');
  });

  it('Finish saves bio and link exactly as today (handle to instagram, an address to website_url)', async () => {
    const r = await toBio();
    fireEvent.change(bioBox(), { target: { value: 'I love social dancing' } });
    fireEvent.change(linkBox(), { target: { value: 'amara.com' } });
    fireEvent.click(finish());
    await screen.findByTestId('onboarding-done');
    expect(saves(r)).toEqual([{ bio: 'I love social dancing', website_url: 'https://amara.com' }]);
  });

  it('a handle goes to instagram', async () => {
    const r = await toBio();
    fireEvent.change(linkBox(), { target: { value: '@amara_dances' } });
    fireEvent.click(finish());
    await screen.findByTestId('onboarding-done');
    expect(saves(r)).toHaveLength(1);
    expect(Object.keys(saves(r)[0] as object)).toEqual(['instagram']);
  });

  it('empty boxes send nothing', async () => {
    const r = await toBio();
    fireEvent.click(finish());
    await screen.findByTestId('onboarding-done');
    expect(saves(r)).toEqual([]);
  });

  it('an untouched prefilled link sends nothing', async () => {
    const r = await toBio({ instagram: 'amara.dance', bio: 'Hi' });
    expect(linkBox().value).toBe('amara.dance');
    expect(bioBox().value).toBe('Hi');
    fireEvent.click(finish());
    await screen.findByTestId('onboarding-done');
    expect(saves(r)).toEqual([]);
  });

  it.each([
    ['website only, no scheme (4 prod rows)', { website_url: 'amara.com' }, 'amara.com'],
    ['stored instagram today\u2019s rule would refuse (2 prod rows)', { instagram: 'insta amara' }, 'insta amara'],
    ['both stored: Instagram shows (15 prod rows)', { instagram: 'amara.dance', website_url: 'https://amara.com' }, 'amara.dance'],
  ] as const)('prefilled %s: untouched sends nothing and is not called a bad link', async (_n, over, shown) => {
    const r = await toBio(over);
    expect(linkBox().value).toBe(shown);
    fireEvent.click(finish());
    await screen.findByTestId('onboarding-done');
    expect(saves(r)).toEqual([]);
  });

  it('a 648-character stored bio (prod max) is kept whole and untouched sends nothing', async () => {
    const r = await toBio({ bio: 'b'.repeat(648) });
    expect(bioBox().value).toHaveLength(648);
    fireEvent.click(finish());
    await screen.findByTestId('onboarding-done');
    expect(saves(r)).toEqual([]);
  });

  it('Skip saves nothing', async () => {
    const r = await toBio();
    fireEvent.change(bioBox(), { target: { value: 'typed, then skipped' } });
    fireEvent.click(screen.getByTestId('onboarding-skip'));
    await screen.findByTestId('onboarding-done');
    expect(saves(r)).toEqual([]);
  });

  it('no double submit on Finish', async () => {
    const r = await toBio();
    fireEvent.change(bioBox(), { target: { value: 'Once' } });
    fireEvent.click(finish());
    fireEvent.click(finish());
    await screen.findByTestId('onboarding-done');
    expect(saves(r)).toEqual([{ bio: 'Once' }]);
  });

  it('Back then return keeps bio and link', async () => {
    await toBio();
    fireEvent.change(bioBox(), { target: { value: 'Kept' } });
    fireEvent.change(linkBox(), { target: { value: 'insta amara' } });
    fireEvent.click(finish());
    expect(errLine()).toBe(BAD_LINK);
    fireEvent.click(screen.getByTestId('onboarding-back'));
    await screen.findByTestId('onboarding-photo');
    fireEvent.click(go());
    await screen.findByTestId('onboarding-bio');
    expect(bioBox().value).toBe('Kept');
    expect(linkBox().value).toBe('insta amara');
    expect(errLine()).toBeNull();
    expect(screen.getByTestId('onboarding-skip')).toBeTruthy();
  });
});

describe('bad link and errors', () => {
  it('"insta amara" today gets the client rule\u2019s own line; on the poster it reaches the drawn line', async () => {
    await toBio();
    fireEvent.change(linkBox(), { target: { value: 'insta amara' } });
    fireEvent.click(finish());
    expect(errLine()).toBe(BAD_LINK);
    expect(screen.queryByText(INSTAGRAM_PROBLEM_COPY.characters)).toBeNull();
  });

  it('"insta amara" (refused by today\u2019s client rule) shows the drawn line, hides Skip, sends nothing; editing clears it', async () => {
    const r = await toBio();
    fireEvent.change(bioBox(), { target: { value: 'I love social dancing' } });
    fireEvent.change(linkBox(), { target: { value: 'insta amara' } });
    fireEvent.click(finish());
    expect(errLine()).toBe(BAD_LINK);
    expect(screen.queryByTestId('onboarding-skip')).toBeNull();
    expect(linkBox().getAttribute('aria-invalid')).toBe('true');
    expect(saves(r)).toEqual([]);
    fireEvent.change(bioBox(), { target: { value: 'I love social dancing!' } });
    expect(errLine()).toBeNull();
    expect(screen.getByTestId('onboarding-skip')).toBeTruthy();
    fireEvent.click(finish());
    expect(errLine()).toBe(BAD_LINK);
    fireEvent.change(linkBox(), { target: { value: 'https://amara.dance' } });
    expect(errLine()).toBeNull();
  });

  it('server invalid_handle shows the drawn line, no Skip', async () => {
    const r = await toBio();
    fireEvent.change(linkBox(), { target: { value: '@amara' } });
    r.backend.failNextWith('invalid_handle');
    fireEvent.click(finish());
    await waitFor(() => expect(errLine()).toBe(BAD_LINK));
    expect(screen.queryByTestId('onboarding-skip')).toBeNull();
    expect(screen.queryByTestId('onboarding-done')).toBeNull();
  });

  it('a bio with a link keeps today\u2019s bio message and Skip', async () => {
    const r = await toBio();
    fireEvent.change(bioBox(), { target: { value: 'see www.me.com' } });
    fireEvent.change(linkBox(), { target: { value: 'insta amara' } });
    fireEvent.click(finish());
    expect(errLine()).toBe(copyFor('bio_has_link'));
    expect(screen.getByTestId('onboarding-skip')).toBeTruthy();
    expect(saves(r)).toEqual([]);
  });

  it.each([
    ['bio save failed (bio_too_long)', 'bio_too_long'],
    ['rate limit', 'rate_limited'],
    ['save failed (unknown)', 'unknown'],
  ] as const)('%s: today\u2019s message, Skip kept, the typed text kept', async (_n, code) => {
    const r = await toBio();
    fireEvent.change(bioBox(), { target: { value: 'Mine' } });
    r.backend.failNextWith(code);
    fireEvent.click(finish());
    await waitFor(() => expect(errLine()).toBe(copyFor(code)));
    expect(screen.getByTestId('onboarding-skip')).toBeTruthy();
    expect(bioBox().value).toBe('Mine');
    expect(finish().disabled).toBe(false);
  });

  it('offline: the network failure keeps today\u2019s message and Skip', async () => {
    const r = await toBio();
    fireEvent.change(bioBox(), { target: { value: 'Mine' } });
    vi.spyOn(r.backend, 'saveMyDancerProfile').mockRejectedValueOnce(new TypeError('Failed to fetch'));
    fireEvent.click(finish());
    await waitFor(() => expect(errLine()).toBe(copyFor('unknown')));
    expect(screen.getByTestId('onboarding-skip')).toBeTruthy();
    expect(bioBox().value).toBe('Mine');
  });
});

describe('bio-only entry (?step=bio)', () => {
  it('no step counter; Back leaves as today; Skip leaves without the finished screen', async () => {
    const r = open(profileAt(), '/app/welcome?step=bio');
    await screen.findByTestId('onboarding-bio');
    expect(screen.queryByTestId('poster-step')).toBeNull();
    expect(screen.getByTestId('onboarding-skip')).toBeTruthy();
    fireEvent.click(screen.getByTestId('onboarding-back'));
    await waitFor(() => expect(r.location()).not.toContain('/app/welcome'));
    expect(saves(r)).toEqual([]);
  });
});

describe('partner sheet focus (S5b1 leftover)', () => {
  it('opening moves focus to Close; closing returns it to Continue', async () => {
    open(profileAt({ avatar_url: null, looking_for_partner: null }));
    await screen.findByTestId('onboarding-partner');
    fireEvent.click(screen.getByTestId('poster-partner-yes'));
    fireEvent.click(go());
    expect(document.activeElement).toBe(screen.getByTestId('partner-sheet-close'));
    fireEvent.click(screen.getByTestId('partner-sheet-close'));
    expect(screen.queryByTestId('partner-sheet')).toBeNull();
    expect(document.activeElement).toBe(go());
  });

  it('Escape closes and returns focus to Continue too', async () => {
    open(profileAt({ avatar_url: null, looking_for_partner: null }));
    await screen.findByTestId('onboarding-partner');
    fireEvent.click(screen.getByTestId('poster-partner-yes'));
    fireEvent.click(go());
    fireEvent.keyDown(screen.getByTestId('partner-sheet'), { key: 'Escape' });
    expect(document.activeElement).toBe(go());
  });
});

describe('flag OFF = today', () => {
  it('photo and bio are today\u2019s cards: no poster frame, today\u2019s tile and Continue', async () => {
    posterFlag.on = false;
    const r = open(profileAt());
    await screen.findByTestId('onboarding-photo');
    expect(screen.queryByTestId('poster-frame')).toBeNull();
    expect(screen.queryByTestId('poster-photo-face')).toBeNull();
    expect(screen.getByTestId('onboarding-photo-tile')).toBeTruthy();
    fireEvent.click(go());
    await screen.findByTestId('onboarding-bio');
    expect(screen.queryByTestId('poster-frame')).toBeNull();
    fireEvent.change(linkBox(), { target: { value: 'insta amara' } });
    fireEvent.click(finish());
    // Today: the link rule's own message, never the poster line, and Skip stays.
    expect(await screen.findByText(INSTAGRAM_PROBLEM_COPY.characters)).toBeTruthy();
    expect(screen.queryByText(BAD_LINK)).toBeNull();
    expect(screen.getByTestId('onboarding-skip')).toBeTruthy();
    expect(saves(r)).toEqual([]);
  });
});

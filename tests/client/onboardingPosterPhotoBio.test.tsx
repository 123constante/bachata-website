// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PosterPartnerSheet } from '@/modules/dancer-app/screens/onboarding/PosterSteps';

vi.hoisted(() => vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true'));
const posterFlag = vi.hoisted(() => ({ on: true, resume: false }));
const rpc = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? posterFlag.on : k === 'resumeOnSignIn' ? posterFlag.resume : Reflect.get(t, k)) }) };
});
const counts = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: counts.track }));
vi.mock('@/lib/signedInHint', async (orig) => ({ ...(await orig<typeof import('@/lib/signedInHint')>()), currentHost: () => 'www.bachatacalendar.co.uk' }));
// The check, the cut-out and the face finder belong to the shared uploader (its own tests cover them).
const uploader = vi.hoisted(() => ({ check: vi.fn(), cut: vi.fn() }));
vi.mock('@/lib/photoAiCheck', () => ({ checkFacePhoto: uploader.check }));
vi.mock('@/lib/photoCutout', () => ({ cutOutPhoto: uploader.cut }));
vi.mock('@/lib/faceFrame', () => ({ findFace: async () => null, warmFaceFinder: () => undefined }));
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => rpc.fn(...a) }));
vi.mock('@/modules/dancer-app/screens/onboarding/neon/neonConfetti', () => ({ boom: vi.fn() }));
vi.mock('@/modules/dancer-app/shell/confetti', () => ({ daConfetti: vi.fn() }));
vi.mock('@/modules/dancer-app/screens/onboarding/useLazy', () => ({ useLazy: () => ({ FAVORITE_STYLE_OPTIONS: ['Zouk', 'Kizomba'] }) }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';
import { DancerApiError, copyFor } from '@/modules/dancer-app/api/errors';
import { testAuth } from '@/modules/dancer-app/shell/testAuth';
import { resetPhotoCounts } from '@/modules/dancer-app/screens/photo/photoCount';
import { photoScreenDeps } from '@/modules/dancer-app/screens/photo/photoScreenDeps';
import { realPhotoDeps } from '@/modules/dancer-app/screens/photo/photoFlow';
import { decodePhoto } from '@/modules/dancer-app/screens/photo/decodeImage';
import { INSTAGRAM_PROBLEM_COPY } from '@/lib/instagramHandle';

const BAD_LINK = 'That link does not look right. Paste the full address, starting with https://';
const PHOTO_FLAG = 'da-onboarding-v3-photo';
const NOW = new Date().getFullYear();
/** The must-answer questions the server still lists after the four. */
let missing: string[] = [];

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  rpc.fn.mockReset();
  missing = ['nationality', 'start_year', 'partner'];
  rpc.fn.mockImplementation(async (fn: string) => {
    if (fn === 'my_profile_missing_v2') return { data: { missing, values: {} }, error: null };
    if (fn === 'my_role_intent_v1') return { data: { roles: ['dancer'], declined: [] }, error: null };
    return { data: { roles: ['dancer'], changed: true }, error: null };
  });
});
afterEach(() => {
  cleanup();
  resetShell();
  posterFlag.on = true;
  posterFlag.resume = false;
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
/** The bio screen left the join: Home's "Add" opens it (?step=bio), and it goes back there. */
const toBio = async (over: Partial<MyDancerEdit> = {}) => {
  const r = open(profileAt(over), '/app/welcome?step=bio');
  await screen.findByTestId('onboarding-bio');
  return r;
};
const backHome = (r: ReturnType<typeof open>) => waitFor(() => expect(r.location()).toBe('/app/home'));
/** What follows the photo: the first must-answer question. */
const mustsOpen = async () => {
  await screen.findByTestId('onboarding-more');
  expect(screen.getByText('When did you start dancing?')).toBeTruthy();
  expect(screen.queryByTestId('onboarding-done')).toBeNull();
};

describe('photo (step 4)', () => {
  it('no photo: the uploader inside the step, one "Upload photo" button that opens the picker here, and the reason under it', async () => {
    const r = open(profileAt({ avatar_url: null }));
    await screen.findByTestId('onboarding-photo');
    expect(screen.getByRole('heading').textContent).toBe('Show us your face');
    expect(screen.getByTestId('poster-step').textContent).toBe('4 of 6');
    expect(screen.getByTestId('face-empty')).toBeTruthy();
    const opened = vi.spyOn(screen.getByTestId('face-input') as HTMLInputElement, 'click');
    expect(screen.getByTestId('face-pick').textContent).toBe('Upload photo');
    expect(screen.queryByTestId('onboarding-continue')).toBeNull();
    expect(screen.getByText('Add a photo to continue.')).toBeTruthy();
    fireEvent.click(screen.getByTestId('face-pick'));
    expect(opened).toHaveBeenCalledTimes(1);
    expect(r.location()).toBe('/app/welcome');
    expect(screen.getByTestId('onboarding-photo')).toBeTruthy();
    expect(saves(r)).toEqual([]);
  });

  it('with a photo: the real photo, "Choose another photo", "Use this photo" moves on and saves nothing', async () => {
    const r = open(profileAt());
    await screen.findByTestId('onboarding-photo');
    expect((screen.getByAltText('Your photo') as HTMLImageElement).src).toBe('https://x.test/a.jpg');
    expect(screen.getByTestId('face-pick').textContent).toBe('Choose another photo');
    expect(go().textContent).toBe('Use this photo');
    expect(go().disabled).toBe(false);
    expect(screen.queryByText('Add a photo to continue.')).toBeNull();
    fireEvent.click(go());
    await mustsOpen();
    expect(saves(r)).toEqual([]);
  });
});

describe('the uploader inside step 4 (P772)', () => {
  const NEW = 'https://img.example/new.jpg';
  const upload = vi.fn();
  const scrolled: { el: Element; block?: ScrollLogicalPosition }[] = [];
  const realScroll = Element.prototype.scrollIntoView;
  beforeEach(() => {
    resetPhotoCounts();
    counts.track.mockReset();
    uploader.check.mockReset().mockResolvedValue({ kind: 'ok' });
    uploader.cut.mockReset().mockResolvedValue(new Blob(['cut']));
    upload.mockReset().mockResolvedValue(NEW);
    scrolled.length = 0;
    Element.prototype.scrollIntoView = function (this: Element, o?: boolean | ScrollIntoViewOptions) {
      scrolled.push({ el: this, block: typeof o === 'object' ? o.block : undefined });
    };
    photoScreenDeps.decode = vi.fn(async () => ({ source: {} as ImageBitmap, rawW: 800, rawH: 600, orientation: 1 as const, w: 800, h: 600 }));
    photoScreenDeps.flow = { ...realPhotoDeps, isSignedIn: async () => true, upload, deleteOld: async () => undefined, log: () => undefined };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ setTransform: vi.fn(), fillRect: vi.fn(), drawImage: vi.fn() } as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb: BlobCallback) => cb(new Blob(['jpeg'], { type: 'image/jpeg' })));
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    Element.prototype.scrollIntoView = realScroll;
    photoScreenDeps.flow = realPhotoDeps;
    photoScreenDeps.decode = decodePhoto;
  });

  const at = async (over: Partial<MyDancerEdit> = { avatar_url: null }, path = '/app/welcome') => {
    const r = open(profileAt(over), path);
    await screen.findByTestId('onboarding-photo');
    // The backend's save goes through the real fake backend, so the profile comes back with the new photo.
    photoScreenDeps.flow = { ...photoScreenDeps.flow, save: (url, current) => r.backend.saveMyDancerProfile({ avatar_url: url }, current) };
    return r;
  };
  const pick = (name = 'me.jpg') =>
    act(async () => { fireEvent.change(screen.getByTestId('face-input'), { target: { files: [new File(['x'], name, { type: 'image/jpeg' })] } }); });
  const next = async () => fireEvent.click(await screen.findByTestId('face-next'));
  const useIt = async () => {
    await waitFor(() => expect((screen.getByTestId('face-use') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByTestId('face-use'));
  };
  const stage = () => screen.getByTestId('face-uploader').getAttribute('data-stage');
  const tracked = (step: string) => counts.track.mock.calls.map((c) => c[0] as { step: string; outcome: string }).filter((c) => c.step === step).map((c) => c.outcome);

  it('one "Use this photo" saves once and reaches question 5; a reload stays there; Back shows the new photo', async () => {
    const r = await at();
    await pick();
    expect(stage()).toBe('move');
    await next();
    await useIt();
    await mustsOpen();
    expect(r.location()).toBe('/app/welcome');
    expect(saves(r)).toEqual([{ avatar_url: NEW }]);
    // The hand-off mark is gone, so a reload opens the next question, not the photo again.
    expect(sessionStorage.getItem(PHOTO_FLAG)).toBeNull();
    await waitFor(() => expect(tracked('v3_photo')).toEqual(['shown', 'ok']));
    expect(tracked('photo_reached')).toEqual(['ok']);
    expect(tracked('photo_picked')).toEqual(['ok']);
    expect(tracked('photo_saved')).toEqual(['ok']);

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await screen.findByTestId('onboarding-photo');
    expect((screen.getByAltText('Your photo') as HTMLImageElement).src).toBe(NEW);
    fireEvent.click(go());
    await mustsOpen();
    expect(saves(r)).toHaveLength(1);

    cleanup();
    const again = profileAt({ avatar_url: NEW });
    renderInShell({ path: '/app/welcome', backend: { shape: 'emptyStub', profile: again } });
    await mustsOpen();
  });

  it('Back and Not now are hidden while checking and saving, and nothing can be pressed twice', async () => {
    let checked: (v: unknown) => void = () => undefined;
    let landed: (v: string) => void = () => undefined;
    uploader.check.mockReturnValue(new Promise((res) => { checked = res; }));
    upload.mockReturnValue(new Promise((res) => { landed = res; }));
    posterFlag.resume = true;
    const r = await at({ avatar_url: null }, '/app/welcome?resume=1');
    const wayOut = () => [screen.queryByTestId('onboarding-back'), screen.queryByRole('button', { name: 'Not now' })].filter(Boolean).length;
    expect(wayOut()).toBe(2);
    await pick();
    await next();
    await waitFor(() => expect(stage()).toBe('checking'));
    expect(wayOut()).toBe(0);
    await act(async () => checked({ kind: 'ok' }));
    expect(wayOut()).toBe(2);
    await useIt();
    await waitFor(() => expect(stage()).toBe('saving'));
    expect(wayOut()).toBe(0);
    expect((screen.getByTestId('face-use') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('face-use'));
    await act(async () => landed(NEW));
    await mustsOpen();
    expect(upload).toHaveBeenCalledTimes(1);
    expect(saves(r)).toHaveLength(1);
  });

  it('a failed save keeps the photo, brings the reason above the buttons, and Try again does not upload twice', async () => {
    const r = await at();
    r.backend.failNextWith('unknown');
    await pick();
    await next();
    await useIt();
    const reason = await screen.findByTestId('face-failure');
    expect(reason.textContent).toContain('Your photo uploaded but we could not save it');
    expect(scrolled.some((s) => s.el === reason && s.block === 'center')).toBe(true);
    expect(screen.getByTestId('onboarding-photo')).toBeTruthy();
    expect(screen.queryByTestId('onboarding-continue')).toBeNull();
    expect(screen.getByTestId('face-use').textContent).toBe('Try again');
    fireEvent.click(screen.getByTestId('face-use'));
    await mustsOpen();
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it('a session that ended: a failed sign-out is told here, then Sign in keeps the whole /app/welcome address', async () => {
    const path = '/app/welcome?returnTo=%2Ftickets%3Fa%3D1&x=2';
    const r = await at({ avatar_url: null }, path);
    photoScreenDeps.flow = { ...photoScreenDeps.flow, save: async () => { throw new DancerApiError('not_signed_in'); } };
    await pick();
    await next();
    await useIt();
    testAuth.signOut = 'failed';
    fireEvent.click(await screen.findByTestId('face-sign-in'));
    expect((await screen.findByTestId('photo-sign-out-failed')).textContent).toBe('That did not work. Check your connection and press Sign in again.');
    expect(r.location()).toBe(path);
    testAuth.signOut = 'signed-out';
    fireEvent.click(screen.getByTestId('face-sign-in'));
    await waitFor(() => expect(r.location()).toMatch(/^\/auth\?/));
    expect(new URLSearchParams(r.location().split('?')[1]).get('returnTo')).toBe(path);
  });

  it('refused: the reason, no "Use this photo", counted once; the saved photo stays', async () => {
    uploader.check.mockResolvedValue({ kind: 'refused', reason: 'none' });
    const r = await at({});
    await pick();
    await next();
    await waitFor(() => expect(stage()).toBe('refused'));
    expect(screen.queryByTestId('onboarding-continue')).toBeNull();
    expect(screen.getByTestId('face-another').textContent).toBe('Choose another photo');
    fireEvent.click(screen.getByTestId('face-move'));
    await next();
    await waitFor(() => expect(stage()).toBe('refused'));
    expect(tracked('photo_refused')).toEqual(['refused']);
    expect(saves(r)).toEqual([]);
  });

  it('the daily limit: Upload photo is off and says why', async () => {
    uploader.check.mockResolvedValue({ kind: 'tomorrow' });
    await at();
    await pick();
    await next();
    await screen.findByTestId('face-tomorrow');
    expect((screen.getByTestId('face-pick') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('face-pick-off').textContent).toBe('Upload photo is off until tomorrow.');
    expect(screen.queryByTestId('onboarding-continue')).toBeNull();
  });

  it('far but sharp: the extra zoom confirmation, then background removal (no Skip), then question 5', async () => {
    uploader.check.mockResolvedValue({ kind: 'zoom', blob: new Blob(['sq'], { type: 'image/jpeg' }) });
    let finish!: (cut: Blob) => void;
    uploader.cut.mockReturnValue(new Promise((ok) => { finish = ok; }));
    const r = await at();
    await pick();
    await next();
    const confirm = await screen.findByTestId('zoom-confirm');
    expect(screen.queryByTestId('onboarding-continue')).toBeNull();
    fireEvent.click(confirm.querySelector(':scope > button') as HTMLButtonElement);
    await screen.findByTestId('face-cutting');
    expect((screen.getByTestId('face-use') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByText(/keep my photo|Keep original/)).toBeNull();
    await act(async () => { finish(new Blob(['cut'])); });
    await useIt();
    await mustsOpen();
    expect(saves(r)).toHaveLength(1);
  });

  it('cancelling the picker keeps the saved photo; offline says so and keeps the picked one', async () => {
    const online = (v: boolean) => { Object.defineProperty(window.navigator, 'onLine', { value: v, configurable: true }); fireEvent(window, new Event(v ? 'online' : 'offline')); };
    const r = await at({});
    await act(async () => { fireEvent.change(screen.getByTestId('face-input'), { target: { files: [] } }); });
    expect((screen.getByAltText('Your photo') as HTMLImageElement).src).toBe('https://x.test/a.jpg');
    expect(go().disabled).toBe(false);
    await pick();
    await next();
    await screen.findByAltText('Your new photo');
    try {
      online(false);
      expect(screen.getByTestId('face-offline')).toBeTruthy();
      expect((screen.getByTestId('face-use') as HTMLButtonElement).disabled).toBe(true);
    } finally {
      online(true);
    }
    await useIt();
    await mustsOpen();
    expect(saves(r)).toEqual([{ avatar_url: NEW }]);
  });

  it('a reload after the save landed but before its answer: step 4 with the saved photo, then question 5, not the finished screen', async () => {
    upload.mockReturnValue(new Promise(() => undefined));
    const r = await at();
    await pick();
    await next();
    await useIt();
    await waitFor(() => expect(stage()).toBe('saving'));
    r.unmount();
    renderInShell({ path: '/app/welcome', backend: { shape: 'emptyStub', profile: profileAt({ avatar_url: NEW }) } });
    await screen.findByTestId('onboarding-photo');
    fireEvent.click(go());
    await mustsOpen();
  });

  it('left during Saving: the late save moves nobody', async () => {
    let landed: (v: string) => void = () => undefined;
    upload.mockReturnValue(new Promise((res) => { landed = res; }));
    const r = await at();
    await pick();
    await next();
    await useIt();
    await waitFor(() => expect(stage()).toBe('saving'));
    r.unmount();
    await act(async () => landed(NEW));
    await waitFor(() => expect(saves(r)).toHaveLength(1));
    // Saved, but not counted as an answer here; coming back opens question 5, not the finished screen.
    expect(tracked('v3_photo')).toEqual(['shown']);
    renderInShell({ path: '/app/welcome', backend: { shape: 'emptyStub', profile: profileAt({ avatar_url: NEW }) } });
    await mustsOpen();
  });
});

describe('bio (from Home)', () => {
  it('the drawn screen: boxes keep their labels, input modes and test ids; Finish and Skip', async () => {
    await toBio();
    expect(screen.getByRole('heading').textContent).toBe('Tell us about you');
    expect(screen.queryByTestId('poster-step')).toBeNull();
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
    await backHome(r);
    expect(saves(r)).toEqual([{ bio: 'I love social dancing', website_url: 'https://amara.com' }]);
  });

  it('a handle goes to instagram', async () => {
    const r = await toBio();
    fireEvent.change(linkBox(), { target: { value: '@amara_dances' } });
    fireEvent.click(finish());
    await backHome(r);
    expect(saves(r)).toHaveLength(1);
    expect(Object.keys(saves(r)[0] as object)).toEqual(['instagram']);
  });

  it('empty boxes send nothing', async () => {
    const r = await toBio();
    fireEvent.click(finish());
    await backHome(r);
    expect(saves(r)).toEqual([]);
  });

  it('an untouched prefilled link sends nothing', async () => {
    const r = await toBio({ instagram: 'amara.dance', bio: 'Hi' });
    expect(linkBox().value).toBe('amara.dance');
    expect(bioBox().value).toBe('Hi');
    fireEvent.click(finish());
    await backHome(r);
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
    await backHome(r);
    expect(saves(r)).toEqual([]);
  });

  it('a 648-character stored bio (prod max) is kept whole and untouched sends nothing', async () => {
    const r = await toBio({ bio: 'b'.repeat(648) });
    expect(bioBox().value).toHaveLength(648);
    fireEvent.click(finish());
    await backHome(r);
    expect(saves(r)).toEqual([]);
  });

  it('Skip saves nothing', async () => {
    const r = await toBio();
    fireEvent.change(bioBox(), { target: { value: 'typed, then skipped' } });
    fireEvent.click(screen.getByTestId('onboarding-skip'));
    await backHome(r);
    expect(saves(r)).toEqual([]);
  });

  it('no double submit on Finish', async () => {
    const r = await toBio();
    fireEvent.change(bioBox(), { target: { value: 'Once' } });
    fireEvent.click(finish());
    fireEvent.click(finish());
    await backHome(r);
    expect(saves(r)).toEqual([{ bio: 'Once' }]);
  });

  it('Back then return keeps bio and link', async () => {
    const r = await toBio();
    fireEvent.change(bioBox(), { target: { value: 'Kept' } });
    fireEvent.change(linkBox(), { target: { value: 'insta amara' } });
    fireEvent.click(finish());
    expect(errLine()).toBe(INSTAGRAM_PROBLEM_COPY.characters);
    fireEvent.click(screen.getByTestId('onboarding-back'));
    await backHome(r);
    expect(saves(r)).toEqual([]);
    cleanup();
    await toBio();
    expect(bioBox().value).toBe('Kept');
    expect(linkBox().value).toBe('insta amara');
    expect(errLine()).toBeNull();
    expect(screen.getByTestId('onboarding-skip')).toBeTruthy();
  });
});

describe('bad link and errors', () => {
  // P777: a refused name gets the name rule's words (a "paste the full address" line cannot fix it), and Skip stays.
  it('"insta amara" gets the client rule\u2019s own line on the poster too', async () => {
    await toBio();
    fireEvent.change(linkBox(), { target: { value: 'insta amara' } });
    fireEvent.click(finish());
    expect(errLine()).toBe(INSTAGRAM_PROBLEM_COPY.characters);
    expect(screen.queryByText(BAD_LINK)).toBeNull();
  });

  it('a refused name keeps Skip, sends nothing; editing clears it', async () => {
    const r = await toBio();
    fireEvent.change(bioBox(), { target: { value: 'I love social dancing' } });
    fireEvent.change(linkBox(), { target: { value: 'insta amara' } });
    fireEvent.click(finish());
    expect(errLine()).toBe(INSTAGRAM_PROBLEM_COPY.characters);
    expect(screen.getByTestId('onboarding-skip')).toBeTruthy();
    expect(linkBox().getAttribute('aria-invalid')).toBe('true');
    expect(saves(r)).toEqual([]);
    fireEvent.change(bioBox(), { target: { value: 'I love social dancing!' } });
    expect(errLine()).toBeNull();
    fireEvent.click(finish());
    expect(errLine()).toBe(INSTAGRAM_PROBLEM_COPY.characters);
    fireEvent.change(linkBox(), { target: { value: 'https://amara.dance' } });
    expect(errLine()).toBeNull();
  });

  it('server invalid_handle shows its own words, Skip kept', async () => {
    const r = await toBio();
    fireEvent.change(linkBox(), { target: { value: '@amara' } });
    r.backend.failNextWith('invalid_handle');
    fireEvent.click(finish());
    await waitFor(() => expect(errLine()).toBe(copyFor('invalid_handle')));
    expect(screen.getByTestId('onboarding-skip')).toBeTruthy();
    expect(r.location()).toContain('/app/welcome');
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
  // The dancer sign-up no longer opens the sheet (P777); the teacher way in still does.
  const sheet = () => {
    const Host = () => {
      const [on, setOn] = useState(true);
      return (
        <section>
          <button type="button" data-testid="onboarding-continue">Continue</button>
          {on ? <PosterPartnerSheet draft={{ answer: 'yes', kinds: [], role: null, years: null, details: '' }} onChange={() => {}} onClose={() => setOn(false)} onSave={() => {}} /> : null}
        </section>
      );
    };
    render(<Host />);
  };

  it('opening moves focus to Close; closing returns it to Continue', () => {
    sheet();
    expect(document.activeElement).toBe(screen.getByTestId('partner-sheet-close'));
    fireEvent.click(screen.getByTestId('partner-sheet-close'));
    expect(screen.queryByTestId('partner-sheet')).toBeNull();
    expect(document.activeElement).toBe(go());
  });

  it('Escape closes and returns focus to Continue too', () => {
    sheet();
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

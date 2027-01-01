// @vitest-environment jsdom
/** The photo ask at sign-in, decided: what is read, and which address it gives. Addresses are literals on purpose. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: rpc }));
vi.mock('@/lib/featureFlags', () => ({ flags: { signinPhotoAsk: true, resumeOnSignIn: true, dancerSignupPoster: true } }));

import type { ProfileCompletion } from '@/lib/profileCompletion';
import { photoAskLanding, readPhotoAsk, type PhotoAskRead } from '@/lib/signinPhotoAsk';

const href = (ask: 'add' | 'redo', after: string, back: string) => `/app/me/photo?ask=${ask}&return=${encodeURIComponent(after)}&back=${encodeURIComponent(back)}`;
const ADD: PhotoAskRead = { ask: 'add', unfinished: true, othersLeft: false };
const ADD_MORE: PhotoAskRead = { ...ADD, othersLeft: true };
const REDO: PhotoAskRead = { ask: 'redo', unfinished: false, othersLeft: false };
const MORE = '/app/welcome?returnTo=%2Fevent%2Fe1&ask=signin';
type Resume = Parameters<typeof photoAskLanding>[2];

describe('where the ask sends them', () => {
  const ROWS: Array<[string, PhotoAskRead, string | null, Resume, string | null]> = [
    ['no photo, a page', ADD, '/event/e1', null, href('add', '/event/e1', '/event/e1')],
    ['no photo, a page with its own query', ADD, '/festival/f1?day=2', null, href('add', '/festival/f1?day=2', '/festival/f1?day=2')],
    ['no photo, the calendar', ADD, '/', null, href('add', '/', '/')],
    ['no photo, the dancer home: open to them without a photo', ADD, '/app/home', null, href('add', '/app/home', '/app/home')],
    ['no photo, a page behind the dancer gate: "Carry on" opens the calendar', ADD, '/account', null, href('add', '/account', '/')],
    ['no photo, "Continue as": the same', ADD, '/account/continue', null, href('add', '/account/continue', '/')],
    ['no photo, bring-back has the photo too: one ask', ADD, '/event/e1', 'photo', href('add', '/event/e1', '/event/e1')],
    ['no photo, questions left after it', ADD, '/event/e1', 'photo-more', href('add', MORE, '/event/e1')],
    ['other basics missing too, an open page', ADD_MORE, '/event/e1', null, href('add', '/event/e1', '/event/e1')],
    ['other basics missing too, a page that leads to the questions', ADD_MORE, '/account/continue', null, null],
    ['the setup, with its own way back', ADD, '/app/welcome?returnTo=%2Fevent%2Fe1', null, href('add', '/event/e1', '/event/e1')],
    ['finish-profile, with its own way back', REDO, '/finish-profile?returnTo=%2Fevent%2Fe1', null, href('redo', '/event/e1', '/event/e1')],
    ['the setup with nowhere to go on to', REDO, '/app/welcome', null, href('redo', '/app/home', '/app/home')],
    ['background, a page', REDO, '/event/e1', null, href('redo', '/event/e1', '/event/e1')],
    ['background, the dancer home: a finished dancer is let in', REDO, '/app/home', null, href('redo', '/app/home', '/app/home')],
    ['background, questions left: both ways go on to them', REDO, '/event/e1', 'more', href('redo', MORE, MORE)],
    ['background, bring-back has a photo screen', REDO, '/event/e1', 'photo', null],
    ['background, the same with questions after', REDO, '/event/e1', 'photo-more', null],
    ['nowhere that can be carried', ADD, null, null, null],
    ['bring-back shows the questions (they have a photo step)', ADD, '/event/e1', 'questions', null],
    ['the photo screen itself', ADD, '/app/me/photo?return=%2Fevent%2Fe1', null, null],
    ['the reminder email', ADD, '/app/welcome?r=tok', null, null],
    ['one named setup step', ADD, '/app/welcome?step=city', null, null],
  ];
  it.each(ROWS)('%s', (_n, read, target, resume, want) => expect(photoAskLanding(read, target, resume)).toBe(want));

  const SKIPS = ['/app/tickets', '/account/my-tickets', '/tickets/1', `/t/${'a'.repeat(64)}`, '/event/e1?buying=1', '/raffle/win/tok', '/dashboard/cant-come?w=1', '/account/o', '/account/p3?o=1', '/account/t/classes', '/account/dj', '/teach', '/admin', '/claim/teacher-link/abc', '/organisers/o1?claim=1', '/invite?token=t', '/join/class/t1', '/join/a/c1', '/add-events', '/finish-profile?returnTo=%2Faccount%2Fmy-tickets'];
  it.each(SKIPS.flatMap((to) => [['add', to, ADD], ['redo', to, REDO]] as const))('%s is never asked on the way to %s', (_k, to, read) => {
    for (const resume of [null, 'photo', 'photo-more', 'more'] as const) expect(photoAskLanding(read, to, resume)).toBeNull();
  });
});

describe('what is read', () => {
  const done = { status: 'complete', missing: [] } as unknown as ProfileCompletion;
  const half = (...missing: string[]) => ({ status: 'incomplete', missing }) as unknown as ProfileCompletion;
  const none = { status: 'no_profile', missing: [] } as unknown as ProfileCompletion;
  let ask: unknown;
  let gate: unknown;
  beforeEach(() => {
    ask = { data: { ask: 'add' }, error: null };
    gate = { data: { allowed: true }, error: null };
    rpc.mockReset().mockImplementation(async (fn: string) => {
      const answer = fn === 'my_photo_ask_v1' ? ask : gate;
      if (answer instanceof Error) throw answer;
      return answer;
    });
  });

  it.each([
    ['only the photo missing', half('avatar_url'), false, ADD],
    ['more missing', half('first_name', 'avatar_url'), false, ADD_MORE],
    ['finished, and the server says add: their photo is gone, so the gate would close', done, false, ADD],
    ['finished, a first sign-in', done, true, ADD],
    ['a first sign-in, unfinished: the sign-up asks', half('avatar_url'), true, null],
    ['no profile row', none, false, null],
  ])('add, %s', async (_n, completion, first, want) => expect(await readPhotoAsk(Promise.resolve(completion), first)).toEqual(want));

  it('redo, finished', async () => {
    ask = { data: { ask: 'redo' }, error: null };
    expect(await readPhotoAsk(Promise.resolve(done), false)).toEqual(REDO);
  });

  it.each<[string, () => void]>([
    ['nothing to ask', () => { ask = { data: { ask: null }, error: null }; }],
    ['the function is missing', () => { ask = { data: null, error: { message: 'function does not exist' } }; }],
    ['an answer this page does not know', () => { ask = { data: { ask: 'later' }, error: null }; }],
    ['no body', () => { ask = { data: null, error: null }; }],
    ['offline', () => { ask = new TypeError('Failed to fetch'); }],
    ['the dancer area closed to them', () => { gate = { data: { allowed: false }, error: null }; }],
    ['the gate read failed', () => { gate = { data: null, error: { message: 'boom' } }; }],
  ])('%s: no ask', async (_n, set) => {
    set();
    expect(await readPhotoAsk(Promise.resolve(done), false)).toBeNull();
  });
  it('the completeness read failed: no ask', async () => expect(await readPhotoAsk(Promise.reject(new Error('boom')), false)).toBeNull());
});

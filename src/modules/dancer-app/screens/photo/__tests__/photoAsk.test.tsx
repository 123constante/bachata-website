// @vitest-environment jsdom
/** The sign-in photo ask (flags.signinPhotoAsk): the three drawn screens, every button, and no dead end on the photo step. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';

const h = vi.hoisted(() => ({ on: true, ticketing: true, rpc: vi.fn(), check: vi.fn(), cut: vi.fn() }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'signinPhotoAsk' ? h.on : k === 'publicTicketing' ? h.ticketing : Reflect.get(t, k)) }) };
});
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.rpc }));
vi.mock('@/lib/photoAiCheck', () => ({ checkFacePhoto: h.check }));
vi.mock('@/lib/photoCutout', () => ({ cutOutPhoto: h.cut }));
vi.mock('@/lib/faceFrame', () => ({ findFace: async () => null, warmFaceFinder: () => undefined }));
vi.mock('@/hooks/useAuth', async (orig) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(orig));

import { oldPhotoSheetSeen, resetOldPhotoSheetSeenForTests } from '@/components/profile/oldPhotoSheetModel';
import { flush, pick, press, stubFaceBrowser } from '@/components/profile/__tests__/faceUploaderHarness';
import { CITY_LONDON, FAKE_USER_ID, makeProfile } from '@/modules/dancer-app/api/fixtures';
import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { decodePhoto } from '../decodeImage';
import { realPhotoDeps } from '../photoFlow';
import { photoScreenDeps } from '../photoScreenDeps';
import { PhotoAsk } from '../PhotoAsk';

const NEW = 'https://img.example/new.jpg';
const BASICS = { first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Leader' } as const;
const NONE = makeProfile({ ...BASICS, avatar_url: null });
const OLD = makeProfile({ ...BASICS, avatar_url: 'https://img.example/old.jpg' });
const at = (ask: 'add' | 'redo', step = '', back = '/event/e1') => `/app/me/photo?ask=${ask}&return=%2Fevent%2Fe1%3Fdone%3D1&back=${encodeURIComponent(back)}${step ? `&step=${step}` : ''}`;
const open = (path: string, profile = path.includes('ask=redo') ? OLD : NONE, auth?: 'signed-out') => renderInShell({ path, auth, backend: { profile } });
const words = () => ({
  title: screen.getByRole('heading').textContent,
  buttons: screen.getAllByRole('button').map((b) => b.textContent),
});
const tapOn = (name: string) => act(async () => { fireEvent.click(screen.getByRole('button', { name })); });
const rpcs = () => h.rpc.mock.calls.map(([fn]) => fn as string);
const online = (yes: boolean) => act(async () => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: yes });
  window.dispatchEvent(new Event(yes ? 'online' : 'offline'));
});

beforeEach(() => {
  Object.assign(h, { on: true, ticketing: true });
  h.rpc.mockReset().mockResolvedValue({ data: { ok: true }, error: null });
  h.check.mockReset().mockResolvedValue({ kind: 'ok' });
  h.cut.mockReset().mockResolvedValue(new Blob(['cut']));
  stubFaceBrowser();
  photoScreenDeps.flow = { ...realPhotoDeps, isSignedIn: async () => true, upload: async () => NEW, deleteOld: async () => {}, log: () => {} };
  sessionStorage.clear();
  resetOldPhotoSheetSeenForTests();
});
afterEach(async () => {
  await online(true);
  cleanup();
  resetShell();
  vi.useRealTimers();
  photoScreenDeps.flow = realPhotoDeps;
  photoScreenDeps.decode = decodePhoto;
});

describe('the three screens, as drawn', () => {
  it.each([
    ['add', at('add'), 'photo-ask-add', 'Add your photo', 'Every dancer has a photo. Add yours to carry on. Your tickets are still under Tickets.', ['Upload photo', 'My tickets']],
    ['used up', at('add', 'tomorrow'), 'photo-ask-tomorrow', 'Add your photo tomorrow', 'You have used all of today\u2019s photo tries. You can carry on for now. We will ask again next time you sign in.', ['Carry on', 'My tickets']],
    ['redo', at('redo'), 'photo-ask-redo', 'Take a new photo', 'Your photo still has a background. We now remove the background on every profile.', ['Upload photo', 'Not now']],
  ])('%s: its words and buttons, and nothing else on the page', async (_n, path, id, title, sub, buttons) => {
    open(path);
    await screen.findByTestId(id);
    expect(words()).toEqual({ title, buttons });
    expect(screen.getByText(sub)).toBeTruthy();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByRole('banner')).toBeNull();
  });

  it('public ticketing off: no "My tickets" that leads nowhere', async () => {
    h.ticketing = false;
    open(at('add'));
    await screen.findByTestId('photo-ask-add');
    expect(words().buttons).toEqual(['Upload photo']);
  });
});

it('the page css never restyles the drawn sentence (its own .sub rule sets the gap and the line height)', () => {
  const css = readFileSync(path.resolve(process.cwd(), 'src/modules/dancer-app/screens/photo/photoAsk.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const selectors = css.split('}').map((rule) => rule.split('{')[0].trim());
  expect(selectors.filter((sel) => /(^|[\s,>])(p|\.sub)([\s,:]|$)/.test(sel))).toEqual([]);
});

describe('every button', () => {
  it.each([
    ['add, My tickets', at('add'), 'My tickets', '/account/my-tickets'],
    ['used up, Carry on', at('add', 'tomorrow'), 'Carry on', '/event/e1'],
    ['used up, My tickets', at('add', 'tomorrow'), 'My tickets', '/account/my-tickets'],
    ['used up on a new photo, Carry on', at('redo', 'tomorrow'), 'Carry on', '/event/e1'],
    ['redo, Not now', at('redo'), 'Not now', '/event/e1'],
    ['add, Upload photo', at('add'), 'Upload photo', at('add', 'photo')],
    ['redo, Upload photo', at('redo'), 'Upload photo', at('redo', 'photo')],
    ['an address off this site is never opened', at('add', 'tomorrow', 'https://evil.example/x'), 'Carry on', '/'],
    ['the photo screen itself is never the way on', at('add', 'tomorrow', '/app/me/photo?ask=add'), 'Carry on', '/'],
  ])('%s', async (_n, path, button, want) => {
    const r = open(path);
    await screen.findByRole('button', { name: button });
    await tapOn(button);
    await waitFor(() => expect(new URLSearchParams(r.location().split('?')[1]).toString()).toBe(new URLSearchParams(want.split('?')[1]).toString()));
    expect(r.location().split('?')[0]).toBe(want.split('?')[0]);
  });

  it('only "Not now" tells the server, and once: a double tap is one call, and the page is locked while it runs', async () => {
    let answer!: (v: unknown) => void;
    h.rpc.mockReturnValue(new Promise((r) => { answer = r; }));
    const r = open(at('redo'));
    const no = await screen.findByRole('button', { name: 'Not now' });
    fireEvent.click(no);
    fireEvent.click(no);
    expect(rpcs()).toEqual(['decline_my_photo_redo_v1']);
    expect((no.closest('fieldset') as HTMLFieldSetElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Upload photo' }));
    expect(r.location()).toBe(at('redo'));
    await act(async () => { answer({ data: { ok: true }, error: null }); });
    await waitFor(() => expect(r.location()).toBe('/event/e1'));
  });

  it.each([
    ['refused', async () => ({ data: null, error: { message: 'function does not exist' } })],
    ['offline', async () => { throw new TypeError('Failed to fetch'); }],
  ])('"Not now", the call %s: they go on all the same', async (_n, call) => {
    h.rpc.mockImplementation(call);
    const r = open(at('redo'));
    await screen.findByTestId('photo-ask-redo');
    await tapOn('Not now');
    await waitFor(() => expect(r.location()).toBe('/event/e1'));
  });

  it('left during "Not now": a late answer moves nobody', async () => {
    let answer!: (v: unknown) => void;
    h.rpc.mockReturnValue(new Promise((r) => { answer = r; }));
    let leave!: (to: string) => void;
    const Probe = () => {
      leave = useNavigate();
      return <span data-testid="where">{useLocation().pathname}</span>;
    };
    render(
      <MemoryRouter initialEntries={['/ask']}>
        <Probe />
        <Routes>
          <Route path="/ask" element={<PhotoAsk kind="redo" tomorrow={false} carryOn="/event/e1" onUpload={() => {}} />} />
          <Route path="*" element={null} />
        </Routes>
      </MemoryRouter>,
    );
    await tapOn('Not now');
    await act(async () => { leave('/elsewhere'); });
    await act(async () => { answer({ data: { ok: true }, error: null }); });
    expect(screen.getByTestId('where').textContent).toBe('/elsewhere');
  });

  it('"Not now", the call never answers: on after 3 seconds', async () => {
    h.rpc.mockReturnValue(new Promise(() => {}));
    const r = open(at('redo'));
    await screen.findByTestId('photo-ask-redo');
    vi.useFakeTimers();
    await tapOn('Not now');
    await act(async () => { await vi.advanceTimersByTimeAsync(2900); });
    expect(r.location()).toBe(at('redo'));
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    expect(r.location()).toBe('/event/e1');
  });
});

describe('the photo step inside the ask', () => {
  const ready = async (path: string) => {
    const r = open(path);
    await screen.findByTestId('face-pick');
    return r;
  };
  const use = async () => {
    await pick();
    await press('face-next');
    await waitFor(() => expect((screen.getByTestId('face-use') as HTMLButtonElement).disabled).toBe(false));
    await press('face-use');
  };
  const carryOn = () => screen.queryByTestId('photo-carry-on');

  it.each([['add'], ['redo']] as const)('%s: a photo saved goes on to where they were heading, its background noted first', async (ask) => {
    const r = await ready(at(ask, 'photo'));
    expect(carryOn()).toBeNull();
    await use();
    await waitFor(() => expect(r.location()).toBe('/event/e1?done=1'));
    expect(h.rpc.mock.calls.filter(([fn]) => fn === 'note_my_photo_background_v1')).toEqual([['note_my_photo_background_v1', { p_url: NEW, p_background: 'removed' }]]);
    expect(r.backend.calls.filter((c) => c.fn === 'saveMyDancerProfile').map((c) => c.args)).toEqual([{ avatar_url: NEW }]);
  });

  it('the original, after two failed removals, is noted as it is', async () => {
    h.cut.mockResolvedValue(null);
    const r = await ready(at('add', 'photo'));
    await pick();
    await press('face-next');
    await waitFor(() => expect(screen.getByTestId('face-cut-again')).toBeTruthy());
    await press('face-cut-again');
    await press('face-as-is');
    await press('face-use');
    await waitFor(() => expect(r.location()).toBe('/event/e1?done=1'));
    expect(h.rpc.mock.calls.find(([fn]) => fn === 'note_my_photo_background_v1')?.[1]).toEqual({ p_url: NEW, p_background: 'as-is' });
  });

  it.each([
    ['refused', async () => ({ data: null, error: { message: 'no function' } })],
    ['throwing', async () => { throw new TypeError('Failed to fetch'); }],
  ])('a note %s never blocks the photo', async (_n, note) => {
    h.rpc.mockImplementation(note);
    const r = await ready(at('add', 'photo'));
    await use();
    await waitFor(() => expect(r.location()).toBe('/event/e1?done=1'));
  });

  it('a send that fails: "Carry on" appears and works; the old photo is untouched', async () => {
    photoScreenDeps.flow = { ...photoScreenDeps.flow, upload: async () => { throw new TypeError('Failed to fetch'); } };
    const r = await ready(at('redo', 'photo'));
    await use();
    await screen.findByTestId('face-failure');
    expect(r.backend.current()?.avatar_url).toBe(OLD.avatar_url);
    fireEvent.click(carryOn()!);
    await waitFor(() => expect(r.location()).toBe('/event/e1'));
  });

  it('offline: "Carry on" is there; back online it goes', async () => {
    await ready(at('add', 'photo'));
    expect((await screen.findByTestId('photo-signup-why')).textContent).toBe('Add a photo to continue.');
    await online(false);
    expect(carryOn()?.textContent).toBe('Carry on');
    expect(screen.queryByTestId('photo-signup-why')).toBeNull(); // never beside a button that says otherwise
    await online(true);
    expect(carryOn()).toBeNull();
  });

  it('the day\u2019s tries used up: the drawn screen, not the uploader\u2019s own words', async () => {
    h.check.mockResolvedValue({ kind: 'tomorrow' });
    const r = await ready(at('add', 'photo'));
    await pick();
    await press('face-next');
    await screen.findByTestId('photo-ask-tomorrow');
    expect(r.location()).toBe(at('add', 'tomorrow'));
  });

  it('Back returns to the ask, never to a second one', async () => {
    const r = await ready(at('add', 'photo'));
    await press('photo-back');
    await screen.findByTestId('photo-ask-add');
    expect(r.location()).toBe(at('add'));
  });

  it('a reload stays on the photo step', async () => {
    await ready(at('add', 'photo'));
    expect(screen.queryByTestId('photo-ask-add')).toBeNull();
  });
});

describe('the rest of the site', () => {
  it('the old-photo sheet stays away for this visit once an ask was shown', async () => {
    expect(oldPhotoSheetSeen(FAKE_USER_ID)).toBe(false);
    open(at('redo'));
    await screen.findByTestId('photo-ask-redo');
    await waitFor(() => expect(oldPhotoSheetSeen(FAKE_USER_ID)).toBe(true));
  });
  it('the photo screen opened any other way does not hold the sheet back, and never says "Carry on"', async () => {
    open('/app/me/photo', OLD);
    await screen.findByTestId('photo-pick');
    await online(false);
    await flush();
    expect(oldPhotoSheetSeen(FAKE_USER_ID)).toBe(false);
    expect(screen.queryByTestId('photo-carry-on')).toBeNull();
  });
  it.each([['switch off', false, at('add')], ['an ask this page does not know', true, '/app/me/photo?ask=later']])('%s: today\u2019s photo screen', async (_n, on, path) => {
    h.on = on;
    open(path);
    await screen.findByTestId('photo-pick');
    expect(screen.queryByTestId('photo-ask-add')).toBeNull();
  });
  it('signed out: sign-in first', async () => {
    const r = open(at('add'), NONE, 'signed-out');
    await waitFor(() => expect(r.location()).toMatch(/^\/auth\?/));
  });
});

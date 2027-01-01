// @vitest-environment jsdom
/**
 * Gig Poster live fix C: Edit my profile + Your photo in the paper look. The look is CSS scoped under
 * .dancer-app[data-look="poster"], so the DOM must be identical flag on and off, every class hook the css
 * selects must exist in some rendered DOM, and one click on Save / Use this photo must make one call.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({ on: false }));
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
// The check and the cut-out belong to the shared uploader (its own tests cover them): here they answer at once.
vi.mock('@/lib/photoAiCheck', () => ({ checkFacePhoto: async () => ({ kind: 'ok' }) }));
vi.mock('@/lib/photoCutout', () => ({ cutOutPhoto: async () => new Blob(['cut']) }));
vi.mock('@/lib/faceFrame', () => ({ findFace: async () => null, warmFaceFinder: () => undefined }));
vi.mock('@/components/ui/city-picker', () => ({ CityPicker: () => <button type="button">City</button> }));
vi.mock('../../../shell/gigPosterFlag', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  get GIG_POSTER_ENABLED() { return h.on; },
}));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { createFakeBackend } from '@/modules/dancer-app/api/fakeBackend';
import { DANCER_SHAPES, makeProfile, CITY_LONDON } from '@/modules/dancer-app/api/fixtures';
import { photoScreenDeps } from '../../photo/photoScreenDeps';
import { realPhotoDeps } from '../../photo/photoFlow';
import { decodePhoto } from '../../photo/decodeImage';

const EDIT_CSS = readFileSync('src/modules/dancer-app/screens/edit/posterEdit.css', 'utf8');
const PHOTO_CSS = readFileSync('src/modules/dancer-app/screens/photo/posterPhoto.css', 'utf8');

const ctxStub = { setTransform: vi.fn(), fillRect: vi.fn(), drawImage: vi.fn() };
const fakeDecoded = { source: {} as ImageBitmap, rawW: 800, rawH: 600, orientation: 1 as const, w: 800, h: 600 };

beforeEach(() => {
  photoScreenDeps.decode = vi.fn(async () => fakeDecoded);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctxStub as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (cb: BlobCallback) {
    cb(new Blob(['jpeg'], { type: 'image/jpeg' }));
  });
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
  photoScreenDeps.flow = { ...realPhotoDeps, isSignedIn: async () => true, upload: async () => 'https://img.example/new.jpg', deleteOld: async () => {}, log: () => {} };
});
afterEach(() => {
  cleanup();
  resetShell();
  vi.restoreAllMocks();
  h.on = false;
  photoScreenDeps.flow = realPhotoDeps;
  photoScreenDeps.decode = decodePhoto;
});

const norm = (html: string) => html.replace(/:r[0-9a-z]+:/g, ':rN:');
const saves = (b: ReturnType<typeof createFakeBackend>) => b.calls.filter((c) => c.fn === 'saveMyDancerProfile');

// ---- Edit ----
type EditShape = 'complete' | 'empty' | 'fieldError' | 'topError' | 'disabled' | 'saved';
const EDIT_SHAPES: EditShape[] = ['complete', 'empty', 'fieldError', 'topError', 'disabled', 'saved'];

const driveEdit = async (shape: EditShape) => {
  const profile = shape === 'empty'
    ? DANCER_SHAPES.emptyStub.profile!
    : makeProfile({ ...DANCER_SHAPES.completeAllExtras.profile!, other_roles: ['teacher'] as never });
  const backend = createFakeBackend({ profile });
  if (shape === 'topError') {
    const real = backend.saveMyDancerProfile.bind(backend);
    backend.saveMyDancerProfile = async (d) => { await real(d); throw new TypeError('Failed to fetch'); };
  }
  const r = renderInShell({ path: '/app/me/edit', backend, profileGate: shape === 'empty' ? 'incomplete' : undefined });
  const bio = (await screen.findByLabelText(/about me/i, undefined, { timeout: 5000 })) as HTMLTextAreaElement;
  // The lazy phone field and language picker must be loaded before the DOM is compared.
  await waitFor(() => {
    expect(document.querySelector('[data-testid="edit-going-photo"], [data-testid="field-languages"] button, [data-testid="field-languages"] input')).toBeTruthy();
    if (shape !== 'empty') expect(document.getElementById('whatsapp')).toBeTruthy();
  }, { timeout: 5000 });
  if (shape === 'fieldError') fireEvent.change(screen.getByLabelText(/first name/i), { target: { value: '' } });
  if (shape === 'topError' || shape === 'saved') fireEvent.change(bio, { target: { value: `${bio.value} more` } });
  if (shape === 'topError' || shape === 'saved') fireEvent.click(screen.getByTestId('edit-save'));
  if (shape === 'topError') await screen.findByTestId('edit-top-error');
  if (shape === 'saved') await screen.findByTestId('edit-saved');
  return { r, backend };
};
const editHtml = () => norm(screen.getByTestId('dancer-screen-edit').outerHTML);

describe.each(EDIT_SHAPES)('Edit poster look: %s', (shape) => {
  it('renders the same DOM with the flag on and off, and keeps the hooks', async () => {
    h.on = false;
    const off = await driveEdit(shape);
    const htmlOff = editHtml();
    off.r.unmount(); cleanup(); resetShell();
    h.on = true;
    await driveEdit(shape);
    expect(editHtml()).toBe(htmlOff);
    const root = screen.getByTestId('dancer-screen-edit');
    expect(root.className).toContain('edit-poster');
    expect(root.querySelector('.edit-poster-card')).toBeTruthy();
    expect(root.querySelector('.edit-poster-save')).toBeTruthy();
    expect(screen.getByTestId('edit-save')).toBeTruthy();
  });
});

describe('Edit poster look: state coverage', () => {
  it('shows each state it styles', async () => {
    await driveEdit('fieldError');
    expect(screen.getByTestId('error-first_name')).toBeTruthy();
    expect(screen.getByTestId('edit-save-reason')).toBeTruthy();
    expect((screen.getByTestId('edit-save') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('edit-hide-surname')).toBeTruthy();
  });
  it('one click on Save sends one save with the same args, poster on or off', async () => {
    const run = async (on: boolean) => {
      h.on = on;
      const { backend, r } = await driveEdit('saved');
      const calls = saves(backend).map((c) => JSON.stringify(c));
      r.unmount(); cleanup(); resetShell();
      return calls;
    };
    const off = await run(false);
    const on = await run(true);
    expect(off).toHaveLength(1);
    expect(on).toEqual(off);
  });
});

// ---- Photo ----
type PhotoPhase = 'pick' | 'refusal' | 'crop' | 'preview' | 'failure';
const PHOTO_PHASES: PhotoPhase[] = ['pick', 'refusal', 'crop', 'preview', 'failure'];
const HALF = makeProfile({ first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Leader', avatar_url: null });
const pickFile = async (file: File) => {
  await act(async () => { fireEvent.change(screen.getByTestId('face-input'), { target: { files: [file] } }); });
};
const jpg = () => new File(['x'], 'me.jpg', { type: 'image/jpeg' });

const drivePhoto = async (phase: PhotoPhase) => {
  if (phase === 'failure') photoScreenDeps.flow = { ...realPhotoDeps, isSignedIn: async () => true, upload: async () => { throw new Error('boom'); }, deleteOld: async () => {}, log: () => {} };
  const r = renderInShell({ path: '/app/me/photo?return=/app/me/edit', backend: { profile: HALF } });
  await screen.findByTestId('photo-pick');
  if (phase === 'refusal') {
    await pickFile(new File(['x'], 'a.txt', { type: 'text/plain' }));
    await screen.findByTestId('face-wrong');
  }
  if (phase === 'crop' || phase === 'preview' || phase === 'failure') {
    await pickFile(jpg());
    await screen.findByTestId('face-move-box');
  }
  if (phase === 'preview' || phase === 'failure') {
    fireEvent.click(screen.getByTestId('face-next'));
    await screen.findByTestId('face-preview');
    await waitFor(() => expect((screen.getByTestId('face-use') as HTMLButtonElement).disabled).toBe(false));
  }
  if (phase === 'failure') {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    fireEvent.click(screen.getByTestId('face-use'));
    await screen.findByTestId('face-failure');
  }
  return r;
};
describe.each(PHOTO_PHASES)('Photo poster look: %s', (phase) => {
  it('flag on: keeps the hooks', async () => {
    h.on = true;
    await drivePhoto(phase);
    const root = screen.getByTestId('dancer-screen-photo');
    expect(root.className).toContain('photo-poster');
    // The move box is drawn straight on the paper: the badge is on every step that shows the photo itself.
    expect(Boolean(root.querySelector('.photo-poster-card'))).toBe(phase !== 'crop');
    expect(root.querySelector('[data-sticky-actions]')).toBeTruthy();
  });
});

describe('Photo poster look: handler', () => {
  it('one click on Use this photo uploads once, poster on or off', async () => {
    const run = async (on: boolean) => {
      h.on = on;
      const upload = vi.fn(async () => 'https://img.example/new.jpg');
      photoScreenDeps.flow = { ...realPhotoDeps, isSignedIn: async () => true, upload, deleteOld: async () => {}, log: () => {} };
      const r = await drivePhoto('preview');
      fireEvent.click(screen.getByTestId('face-use'));
      await waitFor(() => expect(upload).toHaveBeenCalled());
      const n = upload.mock.calls.length;
      r.unmount(); cleanup(); resetShell();
      return n;
    };
    expect(await run(false)).toBe(1);
    expect(await run(true)).toBe(1);
  });
});

// ---- CSS ----
// An @media (width or height) wrapper is opened up, so the selectors INSIDE it are held to the same rule.
const rules = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media \((?:max|min)-(?:width|height): \d+px\) \{/g, '').split('}').map((r) => r.split('{')[0]!.trim()).filter(Boolean);

describe('poster css', () => {
  it.each([['posterEdit.css', EDIT_CSS], ['posterPhoto.css', PHOTO_CSS]])('%s: every selector starts with the poster scope, no dark overrides', (_n, css) => {
    for (const sel of rules(css).flatMap((r) => r.split(','))) {
      expect(sel.trim().startsWith('.dancer-app[data-look="poster"]')).toBe(true);
    }
    expect(css.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/prefers-color-scheme/);
  });
  it('every class hook the css selects exists in the source of its screen', () => {
    const edit = readFileSync('src/modules/dancer-app/screens/edit/EditScreen.tsx', 'utf8');
    const photo = readFileSync('src/modules/dancer-app/screens/photo/PhotoScreen.tsx', 'utf8');
    for (const [css, src] of [[EDIT_CSS, edit], [PHOTO_CSS, photo]] as const) {
      for (const m of css.matchAll(/\.((?:edit|photo)-poster[\w-]*)/g)) expect(src).toContain(m[1]);
    }
  });
});

// ---- fix round r1: text red, languages, whatsapp ----
const decls = (css: string) => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sel: m[1]!.trim(), body: m[2]! }));
const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.substr(i, 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};
const ratio = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const GP = readFileSync('src/modules/dancer-app/theme/gigPoster.css', 'utf8');
const tok = (css: string, n: string) => new RegExp(`${n}:\\s*(#[0-9a-fA-F]{6})`).exec(css)![1]!;

describe('poster css: r1 fixes', () => {
  it.each([['posterEdit.css', EDIT_CSS], ['posterPhoto.css', PHOTO_CSS]])('%s: red TEXT uses the text red token, never --b-red', (_n, css) => {
    for (const d of decls(css)) expect(d.body).not.toMatch(/(?<![-\w])color:\s*var\(--b-red\)/);
    expect(css).toMatch(/(?<![-\w])color:\s*var\(--b-red-text\)/);
  });
  it('text red and ok green are at least 4.5:1 on stub and bg', () => {
    const red = tok(EDIT_CSS, '--b-red-text');
    expect(tok(PHOTO_CSS, '--b-red-text')).toBe(red);
    for (const fg of [red, tok(GP, '--b-ok')]) for (const bg of [tok(GP, '--b-stub'), tok(GP, '--b-bg')]) expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
  it.each(['languages-list', 'languages-chips', 'edit-whatsapp', 'phone-feedback', 'phone-legacy'])('has rules for %s', (id) => {
    expect(EDIT_CSS).toContain(`[data-testid="${id}"]`);
  });
});

// ---- fix round r2: PhoneInput lines on paper ----
const colourOf = (css: string, needle: string) => {
  const hits = decls(css).filter((d) => d.sel.split(',').some((x) => x.trim().endsWith(needle)));
  const last = hits.map((h) => /(?<![-\w])color:\s*var\((--[\w-]+)\)/.exec(h.body)?.[1]).filter(Boolean).pop();
  return last;
};
describe('poster css: r2 PhoneInput lines', () => {
  it('phone-feedback is the text red', () => {
    expect(colourOf(EDIT_CSS, '[data-testid="phone-feedback"]')).toBe('--b-red-text');
  });
  it.each(['[data-testid="phone-legacy"]', '[data-testid="phone-legacy"] p', '[data-testid="phone-legacy-change"]'])('legacy %s is ink', (n) => {
    expect(colourOf(EDIT_CSS, n)).toBe('--b-ink');
  });
  it.each(['[data-testid="phone-legacy"] p span', '[role="listbox"] button > span:last-child', '[role="listbox"] li'])('%s is mute', (n) => {
    expect(colourOf(EDIT_CSS, n)).toBe('--b-mute');
  });
  it('listbox li rule comes after the row ink rule', () => {
    const order = decls(EDIT_CSS).map((d) => d.sel);
    const li = order.findIndex((s) => s.includes('[role="listbox"] li'));
    const row = order.findIndex((s) => s.includes('[role="listbox"] button') && !s.includes('span'));
    expect(row).toBeGreaterThan(-1);
    expect(li).toBeGreaterThan(row);
  });
  it('country menu wrapper is paper with an ink border', () => {
    const d = decls(EDIT_CSS).find((x) => x.sel.includes('.absolute.top-full'));
    expect(d?.body).toMatch(/background:\s*var\(--b-stub\)/);
    expect(d?.body).toMatch(/border:\s*2px solid var\(--b-ink\)/);
    expect(d?.body).toMatch(/border-radius:\s*4px/);
  });
  it('mute on stub is at least 4.5:1', () => {
    expect(ratio(tok(GP, '--b-mute'), tok(GP, '--b-stub'))).toBeGreaterThanOrEqual(4.5);
  });
});

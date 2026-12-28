// @vitest-environment jsdom
/** The photo card inside /app with the live switches: Home, Tickets, the locked-tab sheet, the padlocks. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('../gigPosterFlag', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), GIG_POSTER_ENABLED: true }));
vi.mock('../../screens/home/layoutCFlag', () => ({ DANCER_LAYOUT_C_ENABLED: true }));
// The ticket box's read of what is left: no musts.
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: async () => ({ data: { profile_id: 'p1', missing: [], values: {}, not_saved: [] }, error: null }) }));
vi.mock('../bellFlag', () => ({ DANCER_BELL_ENABLED: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'publicTicketing' || k === 'dancerSignupPoster' ? true : t[k as string]) }) };
});
vi.mock('../../screens/tickets/useTicketCard', () => ({ useTicketCard: () => ({ view: { kind: 'none' }, retry: () => undefined }) }));

import { clearPersonScopedStorage } from '@/lib/personScopedStorage';
import { DANCER_SHAPES } from '../../api/fixtures';
import { createFakeBackend } from '../../api/fakeBackend';
import { renderInShell, resetShell } from '../renderInShell';

type Shape = keyof typeof DANCER_SHAPES;
const mount = async (shape: Shape, path = '/app/home') => {
  const r = renderInShell({ path, backend: createFakeBackend({ shape } as never) });
  await screen.findByTestId('dancer-app-tabs');
  return r;
};
const tab = (id: string) => screen.getByTestId(`dancer-app-tab-${id}`);
const locked = async (id = 'nights') => { await waitFor(() => expect(tab(id).getAttribute('data-locked')).toBe('true')); return tab(id); };

beforeEach(() => clearPersonScopedStorage());
afterEach(() => { cleanup(); resetShell(); });

describe('Home', () => {
  it('only the photo missing: the card, no thin line; "Not now" swaps them; Finish opens the photo screen', async () => {
    await mount('noPhoto');
    const add = await screen.findByTestId('photo-nudge-add');
    expect(add.getAttribute('href')).toBe('/app/me/photo?return=%2Fapp%2Fhome');
    expect(screen.queryByTestId('poster-plain-nudge-slim')).toBeNull();
    expect(screen.getByTestId('poster-plain-share-off').textContent).toContain('Your page is not public yet. Add your photo first.');
    fireEvent.click(screen.getByTestId('photo-nudge-not-now'));
    expect(screen.queryByTestId('photo-nudge-card')).toBeNull();
    const line = await waitFor(() => screen.queryByTestId('poster-plain-nudge-slim') ?? screen.getByTestId('poster-plain-nudge-full'));
    expect(line.querySelector('a')?.getAttribute('href')).toBe('/app/me/photo?return=%2Fapp%2Fhome');
  });
  it.each(['nameCityOnly', 'fourFieldComplete', 'completeAllExtras'] as const)('%s: no card', async (shape) => {
    await mount(shape);
    await screen.findByTestId('poster-home-plain');
    expect(screen.queryByTestId('photo-nudge-card')).toBeNull();
  });
});

describe('Tickets', () => {
  it('only the photo missing: the card without "Not now"; a save goes Home, Back returns here', async () => {
    await mount('noPhoto', '/app/tickets');
    expect((await screen.findByTestId('photo-nudge-add')).getAttribute('href')).toBe('/app/me/photo?return=%2Fapp%2Fhome&back=%2Fapp%2Ftickets');
    expect(screen.queryByTestId('photo-nudge-not-now')).toBeNull();
    expect(screen.queryByTestId('tickets-profile-box')).toBeNull();
  });
  it('more missing: today\u2019s box', async () => {
    await mount('nameCityOnly', '/app/tickets');
    expect(await screen.findByTestId('tickets-profile-box')).toBeTruthy();
    expect(screen.queryByTestId('photo-nudge-card')).toBeNull();
  });
});

describe('locked tabs', () => {
  it.each([['/app/tickets', 'nights', '/app/nights'], ['/app/me/edit', 'me', '/app/me']])('from %s, tab %s: the sheet leads to the photo, then that tab; Back returns to the screen', async (path, id, after) => {
    await mount('noPhoto', path);
    fireEvent.click(await locked(id));
    const add = screen.getByTestId('photo-sheet').querySelector('[data-testid="photo-nudge-add"]')!;
    expect(add.getAttribute('href')).toBe(`/app/me/photo?return=${encodeURIComponent(after)}&back=${encodeURIComponent(path)}`);
    expect(screen.queryByText('What are you?')).toBeNull();
  });
  it('"Not now", Escape and a tap outside only close the sheet', async () => {
    const r = await mount('noPhoto', '/app/tickets');
    for (const close of [
      () => fireEvent.click(screen.getByTestId('photo-sheet').querySelector('[data-testid="photo-nudge-not-now"]')!),
      () => fireEvent.keyDown(window, { key: 'Escape' }),
      () => fireEvent.click(screen.getByTestId('profile-sheet-scrim')),
    ]) {
      fireEvent.click(await locked());
      expect(screen.getByTestId('photo-sheet')).toBeTruthy();
      act(() => { close(); });
      expect(screen.queryByTestId('photo-sheet')).toBeNull();
    }
    expect(document.cookie).not.toContain('bc_photo_later');
    expect(r.location()).toBe('/app/tickets');
  });
  it('every locked tab carries the padlock, off the Tickets screen too', async () => {
    await mount('noPhoto');
    for (const id of ['nights', 'me']) expect((await locked(id)).textContent).toContain('\u{1F512}');
  });
  it('more missing: today\u2019s "What are you?" sheet', async () => {
    await mount('nameCityOnly');
    fireEvent.click(await locked());
    expect(screen.getByText('What are you?')).toBeTruthy();
    expect(screen.queryByTestId('photo-sheet')).toBeNull();
  });
  it('a finished dancer has no locks', async () => {
    await mount('fourFieldComplete');
    await screen.findByTestId('poster-home-plain');
    expect(tab('nights').getAttribute('data-locked')).toBeNull();
    expect(tab('nights').textContent).toBe('Nights');
  });
});

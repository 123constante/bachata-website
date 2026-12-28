// @vitest-environment jsdom
/**
 * Sign-up poster walk fixes E: with Layout C on, an unfinished buyer stays on /app/tickets (no redirect to Home)
 * and gets Tickets + locked Home, Nights, Me. Poster flag OFF: as today (Home).
 * Nothing left to answer goes on to Home from the screen itself (stubbed here): screens/__tests__/questionDoors.test.tsx.
 */
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ poster: true }));

vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('../../screens/home/layoutCFlag', () => ({ DANCER_LAYOUT_C_ENABLED: true }));
vi.mock('../bellFlag', () => ({ get DANCER_BELL_ENABLED() { return false; } }));
vi.mock('../../screens/tickets/TicketsScreen', () => ({ default: () => <div data-testid="tickets-screen-stub" /> }));
vi.mock('@/lib/featureFlags', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  flags: { publicTicketing: true, get dancerSignupPoster() { return h.poster; } },
}));

import { renderInShell, resetShell } from '../renderInShell';
import { DancerApiError } from '../../api/errors';
import { createFakeBackend } from '../../api/fakeBackend';

afterEach(() => { cleanup(); resetShell(); h.poster = true; });

describe('/app/tickets, Layout C on', () => {
  it('poster ON + unfinished profile: stays, with Tickets and locked Home, Nights, Me', async () => {
    const r = renderInShell({ path: '/app/tickets', backend: { shape: 'nameCityOnly' } });
    await screen.findByTestId('tickets-screen-stub');
    expect(r.location()).toBe('/app/tickets');
    expect(screen.getByTestId('dancer-app-tab-tickets').getAttribute('data-locked')).toBeNull();
    for (const id of ['home', 'nights', 'me']) expect(screen.getByTestId(`dancer-app-tab-${id}`).getAttribute('data-locked')).toBe('true');
  });
  it('poster ON + the four basics done: the screen opens, to read whether a must is left; no Tickets tab', async () => {
    const r = renderInShell({ path: '/app/tickets' });
    await screen.findByTestId('tickets-screen-stub');
    expect(r.location()).toBe('/app/tickets');
    expect(screen.queryByTestId('dancer-app-tab-tickets')).toBeNull();
  });
  it('poster OFF + unfinished profile: today (Home)', async () => {
    h.poster = false;
    const r = renderInShell({ path: '/app/tickets', backend: { shape: 'nameCityOnly' } });
    await waitFor(() => expect(r.location()).toBe('/app/home'));
  });
});

const failProfileRead = (b: ReturnType<typeof createFakeBackend>) => {
  b.fetchMyDancerEdit = async () => { throw new DancerApiError('unknown', 'network'); };
};

describe('/app/home load error (poster look)', () => {
  it('poster ON: bottom tabs show, header hidden', async () => {
    const backend = createFakeBackend();
    failProfileRead(backend);
    renderInShell({ path: '/app/home', backend });
    await screen.findByTestId('home-error-poster', {}, { timeout: 8000 });
    expect(screen.getByTestId('dancer-app-tab-home')).toBeTruthy();
    expect(screen.queryByTestId('dancer-app-header')).toBeNull();
  });
  it('poster OFF: the old error screen, header and tabs as today', async () => {
    h.poster = false;
    const backend = createFakeBackend();
    failProfileRead(backend);
    renderInShell({ path: '/app/home', backend });
    await screen.findByTestId('dancer-app-header');
    expect(screen.queryByTestId('home-error-poster')).toBeNull();
    expect(screen.getByTestId('dancer-app-tab-home')).toBeTruthy();
  });
});

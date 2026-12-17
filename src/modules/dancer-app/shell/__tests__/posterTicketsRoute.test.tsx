// @vitest-environment jsdom
/**
 * Sign-up poster walk fixes E: with Layout C on, an unfinished buyer stays on /app/tickets (no redirect to Home)
 * and gets Tickets + locked Home, Nights, Me. Finished profile and poster flag OFF: as today (Home).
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

afterEach(() => { cleanup(); resetShell(); h.poster = true; });

describe('/app/tickets, Layout C on', () => {
  it('poster ON + unfinished profile: stays, with Tickets and locked Home, Nights, Me', async () => {
    const r = renderInShell({ path: '/app/tickets', backend: { shape: 'nameCityOnly' } });
    await screen.findByTestId('tickets-screen-stub');
    expect(r.location()).toBe('/app/tickets');
    expect(screen.getByTestId('dancer-app-tab-tickets').getAttribute('data-locked')).toBeNull();
    for (const id of ['home', 'nights', 'me']) expect(screen.getByTestId(`dancer-app-tab-${id}`).getAttribute('data-locked')).toBe('true');
  });
  it('poster ON + finished profile: today (Home)', async () => {
    const r = renderInShell({ path: '/app/tickets' });
    await waitFor(() => expect(r.location()).toBe('/app/home'));
    expect(screen.queryByTestId('dancer-app-tab-tickets')).toBeNull();
  });
  it('poster OFF + unfinished profile: today (Home)', async () => {
    h.poster = false;
    const r = renderInShell({ path: '/app/tickets', backend: { shape: 'nameCityOnly' } });
    await waitFor(() => expect(r.location()).toBe('/app/home'));
  });
});

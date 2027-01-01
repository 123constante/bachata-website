// @vitest-environment jsdom
/**
 * Fix pass on review slice B: S6 (one page-title style on every dancer screen), S8 (prototype section labels on
 * Nights and Me), N8 (Page and Photo pin their primary actions at the bottom; Page's checklist uses tick discs).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, screen, within, fireEvent } from '@testing-library/react';

vi.mock('@/lib/goingCheckin', () => ({ GOING_CHECKIN_ENABLED: true })); // S8 renders the Nights lists (behind the going switch)
vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));

const h = vi.hoisted(() => ({ reply: { upcoming: [], past: [] } as unknown }));
const rpc = async (fn: string, args?: Record<string, unknown>) => {
  if (fn === 'get_my_going_v1') return { data: h.reply, error: null };
  if (fn === 'series_level_summary_p5_v1') {
    return { data: { series_id: String(args?.p_series_id), vote_count: 0, threshold: 7, counts: null, derived_level: null, my_level: null }, error: null };
  }
  if (fn === 'my_nights_lineup_people_v1') return { data: { total: 0, people: [] }, error: null };
  return { data: null, error: { message: `unexpected rpc ${fn}` } };
};
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ rpc }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (f: string, a?: Record<string, unknown>) => rpc(f, a) } }));
vi.mock('@/contexts/CityContext', () => ({
  CityProvider: ({ children }: { children: ReactNode }) => children,
  useCity: () => ({ citySlug: 'london-gb', setCitySlug: () => {} }),
}));
vi.mock('@/components/account/profiles/useProfileSides', () => ({
  useProfileSides: () => ({ facts: {}, state: { status: 'ready', sides: [{ kind: 'dancer', key: 'dancer', firstName: 'Ana', avatarUrl: null, to: '/app/home' }] }, openRequestCount: 0 }),
}));

import { renderInShell, resetShell } from '../shell/renderInShell';
import { GOING_COPY } from '@/modules/going';
import { night } from '../screens/nights/__tests__/goingShapes';
import type { DancerShapeName } from '../api/fixtures';


beforeEach(() => { h.reply = { upcoming: [], past: [] }; localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { cleanup(); resetShell(); });

describe('S6: every dancer screen titles itself through ScreenTitle (28px/800)', () => {
  it.each([
    ['/app/me/edit', 'Edit my profile', 'fourFieldComplete'],
    ['/app/options', 'Options', 'fourFieldComplete'],
    ['/app/page', 'My page', 'fourFieldComplete'],
    ['/app/nights', 'Nights', 'fourFieldComplete'],
    ['/app/welcome', null, 'nameCityOnly'],
  ] as Array<[string, string | null, DancerShapeName]>)('%s', async (path, name, shape) => {
    renderInShell({ path, backend: { shape } });
    const title = await screen.findByRole('heading', { level: 1, ...(name ? { name } : {}) });
    expect(title.hasAttribute('data-screen-title')).toBe(true);
    expect(title.className).toContain('text-[28px]');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });
});

describe('S6: Me in the cream look has no screen title (the name badge is the head); its Settings page does', () => {
  it('no h1 on Me, one h1 "Settings" after the row', async () => {
    renderInShell({ path: '/app/me', backend: { shape: 'fourFieldComplete' } });
    await screen.findByTestId('me-card');
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Settings/ }));
    expect((await screen.findAllByRole('heading', { level: 1 })).map((h) => h.textContent)).toEqual(['Settings']);
  });
});

describe('S6: the photo screen titles itself once (face-photo3 drawing)', () => {
  it('one h1 "Show us your face"', async () => {
    renderInShell({ path: '/app/me/photo', backend: { shape: 'fourFieldComplete' } });
    await screen.findByTestId('face-pick');
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Show us your face']);
  });
});

describe('S8: section labels are sentence case 15px/700 (SectionTitle), not the organiser UPPERCASE label', () => {
  it('Nights: the upcoming and past titles (going module words)', async () => {
    h.reply = { upcoming: [night('a', 'Night a', 2)], past: [night('b', 'Night b', -6)] };
    renderInShell({ path: '/app/nights' });
    for (const text of [GOING_COPY.myUpcomingTitle, GOING_COPY.myPastTitle]) {
      const label = await screen.findByText(text);
      expect(label.hasAttribute('data-section-title'), text).toBe(true);
      expect(label.className).not.toContain('uppercase');
    }
  });
});

describe('N8: Page and Photo pin their primary actions at the bottom', () => {
  it('Page: View and Share sit in the sticky bar', async () => {
    renderInShell({ path: '/app/page' });
    const view = await screen.findByTestId('page-view');
    const bar = view.closest('[data-sticky-actions]') as HTMLElement;
    expect(bar).not.toBeNull();
    expect(within(bar).getByTestId('page-share')).toBeTruthy();
  });
  it('Photo (poster off): the pick button sits in the sticky bar', async () => {
    renderInShell({ path: '/app/me/photo' });
    const pick = await screen.findByTestId('face-pick');
    expect(pick.closest('[data-sticky-actions]')).not.toBeNull();
  });
  it('Page checklist: a tick disc per line, filled when done and an empty ring when not', async () => {
    // fourFieldComplete: name, photo, role + city are on the page; no bio.
    renderInShell({ path: '/app/page' });
    const items = within(await screen.findByTestId('page-look')).getAllByRole('listitem');
    expect(items.map((li) => li.getAttribute('data-done'))).toEqual(['true', 'true', 'true', 'false']);
    expect(items.map((li) => li.querySelector('[data-testid="page-look-tick"]') !== null)).toEqual([true, true, true, true]);
    expect(items.map((li) => li.querySelector('[data-testid="page-look-tick"] svg') !== null)).toEqual([true, true, true, false]);
  });
});

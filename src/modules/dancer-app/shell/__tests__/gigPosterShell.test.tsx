// @vitest-environment jsdom
/**
 * Gig Poster S1 (brief #2596): flag OFF = the shell as today (no data-look, no font link, type label
 * on the left); flag ON = poster top bar + torn word strip. Every tap-table row has an assertion.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ on: false, layoutC: false }));

vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('../gigPosterFlag', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  get GIG_POSTER_ENABLED() { return h.on; },
}));
vi.mock('../../screens/home/layoutCFlag', () => ({ get DANCER_LAYOUT_C_ENABLED() { return h.layoutC; } }));
vi.mock('../bellFlag', () => ({ get DANCER_BELL_ENABLED() { return false; } }));
vi.mock('@/lib/featureFlags', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  flags: { publicTicketing: true },
}));

import { GIG_POSTER_FONTS_HREF, loadGigPosterFonts } from '../gigPosterFlag';
import { renderInShell, resetShell } from '../renderInShell';

const fontLinks = () => document.head.querySelectorAll(`link[href="${GIG_POSTER_FONTS_HREF}"]`);

beforeEach(() => {
  document.head.querySelectorAll('link[rel="stylesheet"]').forEach((l) => l.remove());
});
afterEach(() => {
  cleanup();
  resetShell();
  h.on = false;
  h.layoutC = false;
});

describe('flag OFF: the shell as today', () => {
  it('has no data-look, no font link, and the type label sits on the left with the site link', async () => {
    renderInShell({ path: '/app/home' });
    const shell = await screen.findByTestId('dancer-app-shell');
    expect(shell.getAttribute('data-look')).toBeNull();
    expect(fontLinks()).toHaveLength(0);
    const header = screen.getByTestId('dancer-app-header');
    const left = header.firstElementChild as HTMLElement;
    expect(within(left).getByTestId('site-home-link')).toBeTruthy();
    expect(within(left).getByTestId('dancer-app-type-label').textContent).toBe('Dancer');
    expect(header.querySelector('.gp-site')).toBeNull();
    expect(document.querySelector('.gp-bbw')).toBeNull();
    expect(screen.getByTestId('dancer-app-tabs').className).toContain('da-tabs');
  });
});

describe('flag ON: poster top bar and torn strip', () => {
  it('marks the shell, adds ONE font link even when mounted twice', async () => {
    h.on = true;
    const first = renderInShell({ path: '/app/home' });
    expect((await screen.findByTestId('dancer-app-shell')).getAttribute('data-look')).toBe('poster');
    expect(fontLinks()).toHaveLength(1);
    first.unmount();
    cleanup();
    renderInShell({ path: '/app/home' });
    await screen.findByTestId('dancer-app-shell');
    expect(fontLinks()).toHaveLength(1);
    loadGigPosterFonts();
    expect(fontLinks()).toHaveLength(1);
  });

  it('top bar: site link left, the Dancer switch word on the right', async () => {
    h.on = true;
    renderInShell({ path: '/app/home' });
    const header = await screen.findByTestId('dancer-app-header');
    const left = header.firstElementChild as HTMLElement;
    const link = within(left).getByTestId('site-home-link');
    expect(link.getAttribute('href')).toBe('/');
    expect(link.getAttribute('aria-label')).toBe('Bachata Calendar home');
    expect((link.textContent ?? '').trim()).toBe('');
    expect(link.querySelectorAll('svg')).toHaveLength(2);
    expect(within(left).queryByTestId('dancer-app-type-label')).toBeNull();
    const right = header.lastElementChild as HTMLElement;
    expect(within(right).getByTestId('dancer-app-type-label').textContent).toBe('Dancer');
  });

  it('bottom strip: Home / Nights / Me as words only, active has aria-current, links go to /app/*', async () => {
    h.on = true;
    renderInShell({ path: '/app/nights' });
    const nav = await screen.findByTestId('dancer-app-tabs');
    expect(nav.className).toContain('gp-bb');
    expect(nav.parentElement?.className).toBe('gp-bbw');
    expect(nav.querySelector('svg')).toBeNull();
    const tab = (id: string) => screen.getByTestId(`dancer-app-tab-${id}`);
    expect(tab('home').textContent).toBe('Home');
    expect(tab('nights').textContent).toBe('Nights');
    expect(tab('me').textContent).toBe('Me');
    expect(tab('home').getAttribute('href')).toBe('/app/home');
    expect(tab('nights').getAttribute('href')).toBe('/app/nights');
    expect(tab('me').getAttribute('href')).toBe('/app/me');
    expect(tab('nights').getAttribute('aria-current')).toBe('page');
    expect(tab('home').getAttribute('aria-current')).toBeNull();
  });

  it('a locked tab still opens the profile sheet', async () => {
    h.on = true;
    renderInShell({ path: '/app/home', backend: { profile: null } });
    const me = await screen.findByTestId('dancer-app-tab-me');
    await waitFor(() => expect(screen.getByTestId('dancer-app-tab-me').getAttribute('data-locked')).toBe('true'));
    expect(me.textContent).toBe('Me');
    fireEvent.click(screen.getByTestId('dancer-app-tab-me'));
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  it('a view-only buyer keeps Tickets: the strip renders 4 tabs and the active one has aria-current', async () => {
    h.on = true;
    h.layoutC = true;
    renderInShell({ path: '/app/tickets', backend: { gate: { open: false, allowed: false } } });
    const nav = await screen.findByTestId('dancer-app-tabs');
    await waitFor(() => expect(nav.querySelectorAll('.da-tab')).toHaveLength(4));
    expect(screen.getByTestId('dancer-app-tab-tickets').getAttribute('aria-current')).toBe('page');
    expect(screen.getByTestId('dancer-app-tab-home').getAttribute('aria-current')).toBeNull();
    expect(nav.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  });
});

describe('poster CSS: tabs height, toast, 5-tab step (N1)', () => {
  const css = readFileSync(resolve(__dirname, '../../theme/gigPoster.css'), 'utf8');
  const P = '.dancer-app[data-look="poster"]';
  it('sets --da-tabs-h: 90px under the poster scope and drops the 110px padding override', () => {
    const block = css.slice(css.indexOf(`${P} {`), css.indexOf('}', css.indexOf(`${P} {`)));
    expect(block).toContain('--da-tabs-h: 90px');
    expect(css).not.toContain('110px');
  });
  it('lifts the toast above the strip under the poster scope', () => {
    expect(css).toContain(`${P} .da-toast {`);
    expect(css).toMatch(/\.da-toast \{\s*bottom: calc\(env\(safe-area-inset-bottom\) \+ 100px\);/);
  });
  it('has a 5-tab step with a readable (>= 11px) label size', () => {
    const m = css.match(/\.gp-bb:has\(> :nth-child\(5\)\) \.da-tab \{[^}]*font-size: (\d+)px/);
    expect(css).toContain(`${P} .gp-bb:has(> :nth-child(5)) .da-tab`);
    expect(m && Number(m[1])).toBeGreaterThanOrEqual(11);
    expect(css).toContain('text-overflow: clip');
  });
});

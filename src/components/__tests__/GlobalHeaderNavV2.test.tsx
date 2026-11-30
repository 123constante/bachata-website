// @vitest-environment jsdom
/**
 * navV2 top bar (mockup v6). jsdom does no layout, so phone/computer are
 * asserted through the responsive classes each control carries.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

type AuthStatus = 'resolving' | 'ready' | 'unavailable';
const auth = vi.hoisted(() => ({ value: { user: null as unknown, isLoading: false, authStatus: 'ready' as AuthStatus } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth.value }));
const flags = vi.hoisted(() => ({ organiserSelfServe: true, searchV5: true, rafflesPage: false, homePolish: false, navV2: false }));
vi.mock('@/lib/featureFlags', () => ({ flags }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london' }) }));
vi.mock('@/components/search/HeaderSearch', () => ({ HeaderSearch: () => null }));
vi.mock('@/components/search/SearchTrigger', () => ({ SearchTrigger: () => <div data-testid="search-trigger" /> }));
const openSearch = vi.hoisted(() => vi.fn());
vi.mock('@/components/search/SearchProvider', () => ({ useSearch: () => ({ openSearch }) }));
vi.mock('@/modules/home-polish/MenuSheet', () => ({ default: () => <div data-testid="menu-sheet" /> }));

import { GlobalHeader } from '../GlobalHeader';

const mount = (at = '/') => render(<MemoryRouter initialEntries={[at]}><GlobalHeader /></MemoryRouter>);
const q = (id: string) => screen.queryByTestId(id);

beforeEach(() => {
  auth.value = { user: null, isLoading: false, authStatus: 'ready' };
  Object.assign(flags, { organiserSelfServe: true, searchV5: true, homePolish: false, navV2: true });
  openSearch.mockClear();
});
afterEach(cleanup);

const states: [string, { user: unknown; authStatus: AuthStatus }][] = [
  ['signed out', { user: null, authStatus: 'ready' }],
  ['signed in', { user: { id: 'me' }, authStatus: 'ready' }],
  ['auth resolving', { user: null, authStatus: 'resolving' }],
];

describe('GlobalHeader navV2 on', () => {
  it.each(states)('phone: search + menu always, sign-in/account per auth (%s)', (name, a) => {
    auth.value = { ...a, isLoading: false };
    mount();
    expect(q('header-search-phone')?.className).toContain('md:hidden');
    const menu = q('header-menu-button');
    expect(menu).not.toBeNull();
    expect(menu?.className).not.toContain('md:hidden');
    expect(menu?.className).toContain('shrink-0');
    const signIn = q('header-sign-in-link');
    const account = q('header-account-link');
    expect(!!signIn).toBe(name === 'signed out');
    expect(!!account).toBe(name === 'signed in');
    for (const el of [signIn, account]) if (el) expect(el.className).not.toContain('max-md:hidden');
  });

  it('computer: Festivals, Sell tickets, search, menu; no Organisers', () => {
    mount();
    expect(screen.getByText('Festivals').closest('a')?.getAttribute('href')).toBe('/festivals');
    expect(screen.getByText('Tonight')).toBeTruthy();
    expect(screen.getByText('Venues')).toBeTruthy();
    expect(screen.getByText('Community')).toBeTruthy();
    expect(screen.queryByText('Organisers')).toBeNull();
    const sell = q('header-sell-tickets');
    expect(sell?.getAttribute('href')).toBe('/for-organisers');
    expect(sell?.className).toContain('hidden md:inline-flex');
    expect(q('search-trigger')?.parentElement?.className).toContain('max-md:hidden');
  });

  it('phone search icon opens search', () => {
    mount();
    fireEvent.click(q('header-search-phone')!);
    expect(openSearch).toHaveBeenCalledTimes(1);
  });

  it('menu click mounts MenuSheet', async () => {
    mount();
    expect(q('menu-sheet')).toBeNull();
    fireEvent.click(q('header-menu-button')!);
    expect(await screen.findByTestId('menu-sheet')).toBeTruthy();
  });

  it('with homePolish also on, sign-in and account stay visible on phone', () => {
    flags.homePolish = true;
    mount();
    expect(q('header-sign-in-link')?.className).not.toContain('max-md:hidden');
    expect(q('header-search-phone')).not.toBeNull();
  });

  it('/event/:id keeps the All events back link in place of the logo', () => {
    mount('/event/abc');
    expect(screen.getByText('All events')).toBeTruthy();
    expect(screen.queryByAltText('Bachata Calendar')).toBeNull();
    expect(q('header-menu-button')).not.toBeNull();
  });

  it('logo shrinks, buttons never do', () => {
    mount();
    expect(screen.getByLabelText('Bachata Calendar home').className).toContain('min-w-0');
  });
});

describe('GlobalHeader navV2 off', () => {
  it.each([false, true])('no v2 controls in the bar (homePolish=%s)', (hp) => {
    flags.navV2 = false;
    flags.homePolish = hp;
    mount();
    expect(screen.queryByText('Festivals')).toBeNull();
    expect(q('header-sell-tickets')).toBeNull();
    expect(q('header-search-phone')).toBeNull();
    expect(screen.getByText('Organisers')).toBeTruthy();
    expect(!!q('header-menu-button')).toBe(hp);
    if (hp) expect(q('header-menu-button')?.className).toContain('md:hidden');
  });
});

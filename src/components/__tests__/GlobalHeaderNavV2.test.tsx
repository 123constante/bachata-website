// @vitest-environment jsdom
/**
 * navV2 top bar (mockup v6). jsdom does no layout, so phone/computer are
 * asserted through the responsive classes each control carries.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const safeImport = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock('@/lib/lazyWithRetry', async (orig) => ({
  ...(await orig<typeof import('@/lib/lazyWithRetry')>()),
  safeDynamicImport: (f: () => Promise<unknown>) => safeImport.fn(f),
}));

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

import { GlobalHeader as GlobalHeaderStatic } from '../GlobalHeader';
let GlobalHeader = GlobalHeaderStatic;

const mount = (at = '/') => render(<MemoryRouter initialEntries={[at]}><GlobalHeader /></MemoryRouter>);
const q = (id: string) => screen.queryByTestId(id);

beforeEach(() => {
  auth.value = { user: null, isLoading: false, authStatus: 'ready' };
  Object.assign(flags, { organiserSelfServe: true, searchV5: true, homePolish: false, navV2: true });
  openSearch.mockClear();
  safeImport.fn.mockReset();
  safeImport.fn.mockResolvedValue({});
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

describe('GlobalHeader navV2 on, searchV5 off', () => {
  it('HeaderSearch wrapper shows on phone; no phone search button', () => {
    flags.searchV5 = false;
    const { container } = mount();
    expect(q('header-search-phone')).toBeNull();
    const wrap = Array.from(container.querySelectorAll('nav > div')).find((d) => d.className.split(' ').includes('contents'));
    expect(wrap).toBeTruthy();
    expect(wrap?.className).not.toContain('max-md:hidden');
  });
});

describe('GlobalHeader navV2 phone buttons and menu preload', () => {
  beforeEach(async () => {
    vi.resetModules();
    GlobalHeader = (await import('../GlobalHeader')).GlobalHeader;
  });
  afterEach(() => { GlobalHeader = GlobalHeaderStatic; });

  it('phone search and menu buttons never shrink', () => {
    mount();
    expect(q('header-search-phone')?.className).toContain('shrink-0');
    expect(q('header-menu-button')?.className).toContain('shrink-0');
  });

  it('pointerenter starts the preload once; repeats do nothing', () => {
    mount();
    const menu = q('header-menu-button')!;
    fireEvent.pointerEnter(menu);
    expect(safeImport.fn).toHaveBeenCalledTimes(1);
    fireEvent.pointerEnter(menu);
    fireEvent.focus(menu);
    expect(safeImport.fn).toHaveBeenCalledTimes(1);
  });

  it('focus alone starts the preload', () => {
    mount();
    fireEvent.focus(q('header-menu-button')!);
    expect(safeImport.fn).toHaveBeenCalledTimes(1);
  });

  it('a rejected preload does not throw or leave an unhandled rejection', async () => {
    safeImport.fn.mockImplementation(() => Promise.reject(new Error('chunk')));
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    mount();
    fireEvent.pointerEnter(q('header-menu-button')!);
    await new Promise((r) => setTimeout(r, 0));
    process.off('unhandledRejection', unhandled);
    expect(unhandled).not.toHaveBeenCalled();
    expect(safeImport.fn).toHaveBeenCalledTimes(1);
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

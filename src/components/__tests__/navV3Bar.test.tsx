// @vitest-environment jsdom
/**
 * navV3 two-row phone header. jsdom does no layout, so phone vs computer is
 * asserted through the md:hidden / max-md:hidden classes, and the header height
 * through the --app-header-h variable each consumer reads.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

type AuthStatus = 'resolving' | 'ready' | 'unavailable';
const auth = vi.hoisted(() => ({ value: { user: null as unknown, isLoading: false, authStatus: 'ready' as AuthStatus } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth.value }));
const flags = vi.hoisted(() => ({ organiserSelfServe: true, searchV5: true, homePolish: true, navV2: false, navV3: true, signinHint: false, menuV2: false, courseEveryone: false }));
vi.mock('@/lib/featureFlags', () => ({ flags }));
const city = vi.hoisted(() => ({ slug: 'london-gb' as string | null }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: city.slug }) }));
const host = vi.hoisted(() => {
  const st = { sub: false, hint: false };
  const apply = () => {
    vi.stubGlobal('location', { hostname: st.sub ? 'party.bachatacalendar.co.uk' : 'www.bachatacalendar.co.uk', protocol: 'https:' });
    document.cookie = `bc_hint=${st.hint ? '1' : ''}; Path=/; Max-Age=${st.hint ? 1000 : 0}`;
  };
  return {
    get sub() { return st.sub; }, set sub(v: boolean) { st.sub = v; apply(); },
    get hint() { return st.hint; }, set hint(v: boolean) { st.hint = v; apply(); },
  };
});
vi.mock('@/components/search/HeaderSearch', () => ({ HeaderSearch: () => null }));
vi.mock('@/components/search/SearchTrigger', () => ({ SearchTrigger: () => <div data-testid="search-trigger" /> }));
const openSearch = vi.hoisted(() => vi.fn());
vi.mock('@/components/search/SearchProvider', () => ({ useSearch: () => ({ openSearch }) }));
vi.mock('@/modules/home-polish/MenuSheet', () => ({ default: ({ onClose }: { onClose: () => void }) => <button data-testid="menu-sheet" onClick={onClose} /> }));

import { WHATSAPP_GROUP_URL } from '@/lib/contactLinks';
import { GlobalHeader } from '../GlobalHeader';
import { NAV_V3_CSS } from '../NavV3Bar';

const mount = (at = '/city/london-gb') => render(<MemoryRouter initialEntries={[at]}><GlobalHeader /></MemoryRouter>);
const bar = () => within(screen.getByTestId('nav-v3-bar'));
const src = (p: string) => readFileSync(resolve(__dirname, p), 'utf8');

beforeEach(() => {
  auth.value = { user: null, isLoading: false, authStatus: 'ready' };
  Object.assign(flags, { organiserSelfServe: true, searchV5: true, homePolish: true, navV2: false, navV3: true, signinHint: false });
  Object.assign(host, { sub: false, hint: false });
  city.slug = 'london-gb';
  openSearch.mockClear();
});
afterEach(cleanup);

describe('navV3 phone header', () => {
  it('flag OFF: no NavV3Bar, header stays 60px, nav row untouched', () => {
    flags.navV3 = false;
    const { container } = mount();
    expect(screen.queryByTestId('nav-v3-bar')).toBeNull();
    expect(container.querySelector('#app-header')?.className).toContain('h-[60px]');
    expect(container.querySelector('#app-header > nav')?.className).toBe('flex items-center gap-2 h-[58px] px-4');
  });

  it('courseEveryone: a fifth button to the type cards, after Profile; off = the bar as it was', () => {
    mount();
    expect(bar().queryByTestId('nav-v3-add-event')).toBeNull();
    cleanup();
    flags.courseEveryone = true;
    mount();
    flags.courseEveryone = false;
    const labels = Array.from(screen.getByTestId('nav-v3-bar').querySelectorAll('.nv3-btn b')).map((b) => b.textContent);
    expect(labels).toEqual(['Raffles', 'Dancers', 'Community', 'Profile', 'Add event']);
    expect(bar().getByTestId('nav-v3-add-event').getAttribute('href')).toBe('/add-course');
  });

  it('flag ON: four labelled buttons in C4 order, bar phone-only, old row computer-only', () => {
    const { container } = mount();
    expect(screen.getByTestId('nav-v3-bar').className).toContain('md:hidden');
    expect(container.querySelector('#app-header > nav')?.className).toContain('max-md:hidden');
    const labels = Array.from(screen.getByTestId('nav-v3-bar').querySelectorAll('.nv3-btn b')).map((b) => b.textContent);
    expect(labels).toEqual(['Raffles', 'Dancers', 'Community', 'Profile']);
    expect(bar().queryByTestId('nav-v3-tickets')).toBeNull();
    expect(bar().queryByTestId('nav-v3-map')).toBeNull();
    expect(bar().getByTestId('nav-v3-raffles').getAttribute('href')).toBe('/raffles');
    expect(bar().getByTestId('nav-v3-dancers').getAttribute('href')).toBe('/dancers');
    const wa = bar().getByTestId('nav-v3-community');
    expect(wa.getAttribute('href')).toBe(WHATSAPP_GROUP_URL);
    expect(wa.getAttribute('target')).toBe('_blank');
    expect(wa.getAttribute('rel')).toContain('noopener');
    expect(wa.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('#app-header')?.className).toContain('h-[var(--app-header-h,60px)]');
  });

  it('top row: Search left, logo centre, Menu right, 44px boxes', () => {
    mount();
    const row = screen.getByTestId('nav-v3-bar').children[1] as HTMLElement;
    expect(row.className).toContain('h-[44px]');
    const kids = Array.from(row.children);
    expect(kids[0].getAttribute('data-testid')).toBe('header-search-phone');
    expect(kids[1].getAttribute('aria-label')).toBe('Bachata Calendar home');
    expect(kids[2].getAttribute('data-testid')).toBe('header-menu-button');
    expect(kids[0].getAttribute('type')).toBe('button');
    expect(kids[2].getAttribute('aria-haspopup')).toBe('dialog');
  });

  it.each([
    ['signed in', { user: { id: 'me' }, authStatus: 'ready' as AuthStatus }, false, 'header-account-link', '/account'],
    ['signed out', { user: null, authStatus: 'ready' as AuthStatus }, false, 'header-sign-in-link', '/auth?mode=signin'],
    ['auth resolving', { user: null, authStatus: 'resolving' as AuthStatus }, false, 'nav-v3-profile', '/account'],
    ['auth unavailable', { user: null, authStatus: 'unavailable' as AuthStatus }, false, 'nav-v3-profile', '/account'],
    ['signinHint on event subdomain', { user: null, authStatus: 'resolving' as AuthStatus }, true, 'header-account-link', 'https://www.bachatacalendar.co.uk/account'],
  ])('Profile: %s', (_n, a, hint, testId, hrefStart) => {
    auth.value = { ...a, isLoading: false };
    if (hint) Object.assign(flags, { signinHint: true }), Object.assign(host, { sub: true, hint: true });
    mount();
    const link = bar().getByTestId(testId);
    expect(link.getAttribute('href')?.startsWith(hrefStart)).toBe(true);
    expect(link.textContent).toBe('\u{1F60E}Profile');
    if (testId !== 'header-sign-in-link') expect(bar().queryByTestId('header-sign-in-link')).toBeNull();
  });

  it('Search opens the overlay; Menu opens the sheet and it closes again', async () => {
    mount();
    fireEvent.click(bar().getByTestId('header-search-phone'));
    expect(openSearch).toHaveBeenCalledTimes(1);
    fireEvent.click(bar().getByTestId('header-menu-button'));
    const sheet = await screen.findByTestId('menu-sheet');
    expect(bar().getByTestId('header-menu-button').getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(sheet);
    expect(screen.queryByTestId('menu-sheet')).toBeNull();
  });

  it('CSS: mockup values, staggered bob, reduced motion off, 114px phone header', () => {
    expect(NAV_V3_CSS).toContain('flex:1 1 0;width:auto;min-width:0;height:58px');
    expect(NAV_V3_CSS).toContain('.nv3-top{width:44px;height:44px;display:grid;place-items:center;color:#f3ead2');
    expect(NAV_V3_CSS).toContain('fill:#25D366');
    // The server escapes these inside <style>: the rule breaks and hydration fails.
    expect(NAV_V3_CSS).not.toMatch(/["'&<>]/);
    expect(NAV_V3_CSS).toContain('font-size:11px;font-weight:700;letter-spacing:.01em');
    expect(NAV_V3_CSS).toContain('35%{transform:translateY(-5px)}60%{transform:translateY(0)}');
    expect(NAV_V3_CSS).toContain('animation:nv3-bob 1.1s ease-in-out infinite');
    expect(NAV_V3_CSS).toMatch(/\.nv3-d1 i\{animation-delay:\.18s\}.*\.nv3-d2 i\{animation-delay:\.36s\}.*\.nv3-d3 i\{animation-delay:\.54s\}/s);
    expect(NAV_V3_CSS).toMatch(/@media \(prefers-reduced-motion:reduce\)\{\.nv3-btn i\{animation:none\}\}/);
    expect(NAV_V3_CSS).toMatch(/@media \(max-width:767\.98px\)\{:root\{--app-header-h:114px\}\}/);
  });

  it('content clears the taller header: spacer, breadcrumb bar and sticky subheader follow --app-header-h', () => {
    expect(src('../AppChrome.tsx')).toContain('h-[var(--app-header-h,60px)] shrink-0');
    const layout = src('../layout/GlobalLayout.tsx');
    expect(layout).toContain('sticky top-[var(--app-header-h,60px)] z-10');
    expect(layout).toContain('top-[calc(var(--app-header-h,60px)+41px)]');
    expect(layout).not.toMatch(/sticky top-\[60px\]|sticky \$\{hero \? 'top-\[60px\]'/);
  });
});

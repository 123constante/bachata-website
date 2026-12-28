// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const st = vi.hoisted(() => ({ user: null as null | { id: string }, organisers: 0, status: 'ready' }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: st.user, authStatus: st.status }) }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london-gb' }) }));
vi.mock('@/modules/organiser/shared/selfServeApi', () => ({
  organiserHomeQueryKey: (id?: string) => ['org-home', id],
  fetchOrganiserHome: async () => ({ organisers: Array.from({ length: st.organisers }, (_, i) => ({ id: i })) }),
}));

const fl = vi.hoisted(() => ({ menuV2: false, navV2: false, navV3: false, searchV5: false }));
vi.mock('@/lib/featureFlags', async (orig) => ({ ...(await orig<Record<string, unknown>>()), flags: fl }));

import MenuSheetV2 from '../MenuSheetV2';
import { menuV2On } from '@/components/GlobalHeader';

afterEach(() => { cleanup(); fl.navV3 = false; st.user = null; st.organisers = 0; st.status = 'ready'; });

const EXPLORE = ['London parties', 'London classes', 'Dancers', 'Teachers', 'DJs', 'Organisers', 'Venues', 'For organisers', 'Festivals', 'City: London', 'Community'];
const txt = (a: Element) => a.querySelector('span:last-child')?.textContent;
const cases = [
  { name: 'signed out', user: null, org: 0, account: ['Sign in'] },
  { name: 'signed in', user: { id: 'u1' }, org: 0, account: ['My profile'] },
  { name: 'organiser', user: { id: 'u1' }, org: 1, account: ['My profile', 'Organiser dashboard', 'Sell tickets'] },
];

function mount(onClose = vi.fn()) {
  const qc = new QueryClient();
  render(<QueryClientProvider client={qc}><MemoryRouter><MenuSheetV2 onClose={onClose} /></MemoryRouter></QueryClientProvider>);
  return onClose;
}

describe('MenuSheetV2 role x rows', () => {
  for (const c of cases) {
    it(c.name, async () => {
      st.user = c.user; st.organisers = c.org;
      mount();
      const acct = await screen.findByRole('navigation', { name: 'Your account' });
      if (c.org) await screen.findByText('Sell tickets');
      const labels = Array.from(acct.querySelectorAll('a')).map(txt);
      expect(labels).toEqual(c.account);
      const links = Array.from(acct.querySelectorAll('a'));
      links.forEach((a, i) => expect(a.classList.contains('msv2-amber')).toBe(i === 0));
      const grid = screen.getByRole('navigation', { name: 'Explore' });
      const tiles = Array.from(grid.querySelectorAll('a'));
      expect(tiles.map(txt)).toEqual(EXPLORE);
      expect(tiles).toHaveLength(11);
      expect(tiles[10].getAttribute('target')).toBe('_blank');
      expect(tiles.slice(0, 8).some((a) => a.getAttribute('target') === '_blank')).toBe(false);
    });
  }
  it('auth resolving shows no Sign in row', () => {
    st.status = 'loading';
    mount();
    expect(screen.queryByText('Sign in')).toBeNull();
  });
});

describe('MenuSheetV2 behaviour', () => {
  it('is a modal dialog named Menu, with no search input and no footer', () => {
    mount();
    const d = screen.getByRole('dialog', { name: 'Menu' });
    expect(d.getAttribute('aria-modal')).toBe('true');
    expect(d.querySelector('input')).toBeNull();
    for (const w of ['Instagram', 'WhatsApp', 'Rate us', 'Support us', 'Light theme']) expect(screen.queryByText(new RegExp(w))).toBeNull();
  });
  it('Escape closes', () => {
    const close = mount();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(close).toHaveBeenCalled();
  });
  it('backdrop closes', () => {
    const close = mount();
    fireEvent.click(screen.getByRole('button', { name: 'Close menu' }));
    expect(close).toHaveBeenCalled();
  });
  it('a row tap closes', () => {
    const close = mount();
    fireEvent.click(screen.getByText('Dancers'));
    expect(close).toHaveBeenCalled();
  });
});

describe('MenuSheetV2 profile link and drag to close', () => {
  it('My profile goes to the dancer home, not the organiser dashboard, for every signed-in role', async () => {
    for (const org of [0, 1]) {
      st.user = { id: 'u1' }; st.organisers = org;
      mount();
      if (org) await screen.findByText('Sell tickets');
      expect(screen.getByTestId('menu-row-profile').getAttribute('href')).toBe('/account/dancer');
      if (org) expect(screen.getByTestId('menu-row-orgdash').getAttribute('href')).not.toBe('/account/dancer');
      cleanup();
    }
  });
  const drag = (to: number) => {
    const h = screen.getByTestId('menu-drag');
    fireEvent.pointerDown(h, { clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(h, { clientY: to, pointerId: 1 });
    fireEvent.pointerUp(h, { clientY: to, pointerId: 1 });
  };
  it('a long drag down closes', () => {
    const close = mount();
    drag(260);
    expect(close).toHaveBeenCalledTimes(1);
  });
  it('a short drag snaps back and does not close', () => {
    const close = mount();
    drag(130);
    expect(close).not.toHaveBeenCalled();
    expect((screen.getByTestId('menu-sheet') as HTMLElement).style.transform).toBe('');
  });
  it('dragging up does not move the sheet', () => {
    const close = mount();
    const h = screen.getByTestId('menu-drag');
    fireEvent.pointerDown(h, { clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(h, { clientY: 40, pointerId: 1 });
    expect((screen.getByTestId('menu-sheet') as HTMLElement).style.transform).toBe('translateY(0px)');
    fireEvent.pointerUp(h, { clientY: 40, pointerId: 1 });
    expect(close).not.toHaveBeenCalled();
  });
});

describe('MenuSheetV2 emoji motion and WhatsApp logo', () => {
  it('every row icon bobs with its own duration; Community shows the WhatsApp logo, not an emoji', async () => {
    st.user = { id: 'u1' }; st.organisers = 1;
    mount();
    await screen.findByText('Sell tickets');
    const rows = Array.from(document.querySelectorAll('[data-testid^="menu-row-"]'));
    expect(rows).toHaveLength(14);
    for (const r of rows) {
      const icon = r.querySelector('.msv2-emoji') as HTMLElement;
      expect(icon.classList.contains('chrome-bob-sm')).toBe(true);
      expect(icon.style.getPropertyValue('--bob-dur')).toMatch(/^\d(\.\d)?s$/);
    }
    const community = screen.getByTestId('menu-row-community');
    expect(community.querySelector('svg')).not.toBeNull();
    expect(community.textContent).toBe('Community');
    expect(screen.getAllByTestId('menu-wa-logo')).toHaveLength(1);
  });
});

describe('MenuSheetV2 CSS and stacking', () => {
  const css = () => document.querySelector('style')?.textContent ?? '';
  it('no inherit inside a font shorthand; longhands present', () => {
    mount();
    const c = css();
    expect(/font:[^;}]*inherit/.test(c)).toBe(false);
    expect(c).toContain('font-size:12px;font-weight:700;font-family:inherit');
    expect(c).toContain('font-size:13px;font-weight:600;font-family:inherit');
    expect(c).toContain('cursor:pointer');
    expect(c).toMatch(/\.msv2-h\{[^}]*line-height:normal/);
    expect(c).toMatch(/\.msv2-row\{[^}]*line-height:normal/);
  });
  it('wrapper z-index 80, covering the header z-60', () => {
    mount();
    const z = Number((screen.getByTestId('menu-sheet-v2-root') as HTMLElement).style.zIndex);
    expect(z).toBe(80);
    expect(z).toBeGreaterThan(60);
    expect(css()).toMatch(/\.msv2-backdrop\{[^}]*z-index:80/);
    expect(css()).toMatch(/\.msv2-sheet\{[^}]*z-index:81/);
  });
});

describe('MenuSheetV2 focus, scroll lock, route', () => {
  it('Tab wraps last->first and Shift+Tab first->last', () => {
    mount();
    const d = screen.getByRole('dialog');
    const f = Array.from(d.querySelectorAll<HTMLElement>('a[href],button:not([disabled])'));
    f[f.length - 1].focus();
    fireEvent.keyDown(f[f.length - 1], { key: 'Tab' });
    expect(document.activeElement).toBe(f[0]);
    fireEvent.keyDown(f[0], { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(f[f.length - 1]);
  });
  it('scroll lock set on open, restored and focus returned on close', () => {
    const btn = document.createElement('button');
    document.body.appendChild(btn);
    btn.focus();
    document.body.style.overflow = 'auto';
    mount();
    expect(document.body.style.overflow).toBe('hidden');
    cleanup();
    expect(document.body.style.overflow).toBe('auto');
    expect(document.activeElement).toBe(btn);
    btn.remove();
  });
  it('Escape calls onClose exactly once', () => {
    const close = mount();
    fireEvent.keyDown(screen.getByRole('button', { name: 'Close menu' }), { key: 'Escape' });
    expect(close).toHaveBeenCalledTimes(1);
  });
  it('closes on route change', async () => {
    const close = vi.fn();
    let go: (p: string) => void = () => {};
    const Nav = () => { const n = useNavigate(); go = n; return null; };
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><Nav /><MenuSheetV2 onClose={close} /></MemoryRouter></QueryClientProvider>);
    expect(close).not.toHaveBeenCalled();
    const { act } = await import('@testing-library/react');
    act(() => go('/elsewhere'));
    expect(close).toHaveBeenCalled();
  });
});

describe('flag matrix (real GlobalHeader selector)', () => {
  const rows: [boolean, boolean, boolean, boolean][] = [
    [true, true, true, true],
    [false, true, true, false],
    [true, false, true, false],
    [true, true, false, true],
  ];
  for (const [m, n, s5, v2] of rows) {
    it(`menuV2=${m} navV2=${n} searchV5=${s5} -> ${v2 ? 'V2' : 'old MenuSheet'}`, () => {
      Object.assign(fl, { menuV2: m, navV2: n, searchV5: s5 });
      expect(menuV2On()).toBe(v2);
    });
  }
});

describe('GlobalHeader mounts the right sheet per flag row', () => {
  const rows: [boolean, boolean, boolean, boolean][] = [
    [true, true, true, true],
    [false, true, true, false],
    [true, false, true, false],
    [true, true, false, true],
  ];
  for (const [m, n, s5, v2] of rows) {
    it(`menuV2=${m} navV2=${n} searchV5=${s5} -> ${v2 ? 'V2' : 'old MenuSheet'}, preload follows`, async () => {
      vi.resetModules();
      Object.assign(fl, { menuV2: m, navV2: n, searchV5: s5, homePolish: true });
      const loaded = { v2: 0, old: 0 };
      vi.doMock('../MenuSheetV2', () => { loaded.v2++; return { default: () => <div data-testid="sheet-v2" /> }; });
      vi.doMock('../MenuSheet', () => { loaded.old++; return { default: () => <div data-testid="sheet-old" /> }; });
      vi.doMock('@/components/search/HeaderSearch', () => ({ HeaderSearch: () => null }));
      vi.doMock('@/components/search/SearchTrigger', () => ({ SearchTrigger: () => null }));
      vi.doMock('@/components/search/SearchProvider', () => ({ useSearch: () => ({ open: () => {} }) }));
      const { GlobalHeader } = await import('@/components/GlobalHeader');
      render(<MemoryRouter><GlobalHeader /></MemoryRouter>);
      const btn = screen.getByTestId('header-menu-button');
      if (n) {
        fireEvent.pointerEnter(btn);
        await new Promise((r) => setTimeout(r, 0));
        expect(loaded.v2 > 0).toBe(v2);
        expect(loaded.old > 0).toBe(!v2);
      }
      fireEvent.click(btn);
      expect(await screen.findByTestId(v2 ? 'sheet-v2' : 'sheet-old')).toBeTruthy();
      expect(screen.queryByTestId(v2 ? 'sheet-old' : 'sheet-v2')).toBeNull();
    });
  }
});

describe('MenuSheetV2 My tickets (navV3 only)', () => {
  for (const user of [null, { id: 'u1' }]) {
    it(`navV3 on, ${user ? 'signed in' : 'signed out'}: My tickets links to /account/my-tickets`, async () => {
      fl.navV3 = true; st.user = user;
      mount();
      const acct = await screen.findByRole('navigation', { name: 'Your account' });
      const a = Array.from(acct.querySelectorAll('a')).find((x) => txt(x) === 'My tickets');
      expect(a?.getAttribute('href')).toBe('/account/my-tickets');
    });
    it(`navV3 off, ${user ? 'signed in' : 'signed out'}: no My tickets row`, async () => {
      st.user = user;
      mount();
      await screen.findByRole('navigation', { name: 'Your account' });
      expect(screen.queryByText('My tickets')).toBeNull();
    });
  }
});

describe('MenuSheetV2 Instagram replaces Community (navV3 only)', () => {
  for (const user of [null, { id: 'u1' }]) {
    const who = user ? 'signed in' : 'signed out';
    it(`navV3 on, ${who}: Instagram row, no Community or WhatsApp, My tickets present`, async () => {
      fl.navV3 = true; st.user = user;
      mount();
      await screen.findByRole('navigation', { name: 'Your account' });
      const ig = screen.getByTestId('menu-row-instagram');
      expect(ig.getAttribute('href')).toBe('https://www.instagram.com/bachata.calendar/');
      expect(ig.getAttribute('target')).toBe('_blank');
      expect(ig.getAttribute('rel')).toBe('noopener noreferrer');
      expect(screen.queryByTestId('menu-row-community')).toBeNull();
      expect(screen.queryByTestId('menu-wa-logo')).toBeNull();
      expect(screen.getByText('My tickets')).toBeTruthy();
    });
    it(`navV3 off, ${who}: Community WhatsApp row, no Instagram row`, async () => {
      st.user = user;
      mount();
      await screen.findByRole('navigation', { name: 'Your account' });
      expect(screen.getByTestId('menu-row-community').getAttribute('href')).toMatch(/whatsapp/);
      expect(screen.queryByTestId('menu-row-instagram')).toBeNull();
    });
  }
});

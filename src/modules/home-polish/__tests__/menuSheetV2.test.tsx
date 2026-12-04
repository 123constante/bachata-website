// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const st = vi.hoisted(() => ({ user: null as null | { id: string }, organisers: 0, status: 'ready' }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: st.user, authStatus: st.status }) }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london-gb' }) }));
vi.mock('@/modules/organiser/shared/selfServeApi', () => ({
  organiserHomeQueryKey: (id?: string) => ['org-home', id],
  fetchOrganiserHome: async () => ({ organisers: Array.from({ length: st.organisers }, (_, i) => ({ id: i })) }),
}));

import MenuSheetV2 from '../MenuSheetV2';

afterEach(() => { cleanup(); st.user = null; st.organisers = 0; st.status = 'ready'; });

const EXPLORE = ['Dancers', 'Teachers', 'DJs', 'Organisers', 'Venues', 'For organisers', 'Festivals', 'City: London', 'Community'];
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
      expect(tiles).toHaveLength(9);
      expect(tiles[8].getAttribute('target')).toBe('_blank');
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

describe('flag matrix', () => {
  const pick = (f: Record<string, boolean>) => !!(f.menuV2 && f.navV2 && f.searchV5);
  const rows: [Record<string, boolean>, boolean][] = [
    [{ menuV2: true, navV2: true, searchV5: true }, true],
    [{ menuV2: false, navV2: true, searchV5: true }, false],
    [{ menuV2: true, navV2: false, searchV5: true }, false],
    [{ menuV2: true, navV2: true, searchV5: false }, false],
  ];
  for (const [f, v2] of rows) it(JSON.stringify(f), () => expect(pick(f)).toBe(v2));
  it('GlobalHeader gates on exactly these three flags', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('src/components/GlobalHeader.tsx', 'utf8');
    expect(src).toContain('flags.menuV2 && flags.navV2 && flags.searchV5');
  });
});

// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const st = vi.hoisted(() => ({ user: null as null | { id: string }, host: 'www.bachatacalendar.co.uk', cookie: false }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: st.user, authStatus: 'ready' }) }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london-gb' }) }));
vi.mock('@/modules/organiser/shared/selfServeApi', () => ({
  organiserHomeQueryKey: (id?: string) => ['org-home', id],
  fetchOrganiserHome: async () => ({ organisers: [] }),
}));
const fl = vi.hoisted(() => ({ signinHint: false, navV3: false, searchV5: false }));
vi.mock('@/lib/featureFlags', async (orig) => ({ ...(await orig<Record<string, unknown>>()), flags: fl }));

import MenuSheetV2 from '@/modules/home-polish/MenuSheetV2';
import MenuSheet from '@/modules/home-polish/MenuSheet';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); document.cookie = 'bc_hint=; Path=/; Max-Age=0'; st.user = null; st.host = 'www.bachatacalendar.co.uk'; st.cookie = false; fl.signinHint = false; });

const SUB = 'bachataluxlounge.bachatacalendar.co.uk';
const WWW_ACCOUNT = 'https://www.bachatacalendar.co.uk/account/dancer';
const RETURN = `/auth?mode=signin&returnTo=${encodeURIComponent(`https://${SUB}/?occurrenceId=369b2eea-fca3-4495-8d02-e46c46935f64`)}`;

// flag x hint x session x host -> top row text + href
const table = [
  { flag: true, hint: true, user: false, host: SUB, text: 'Account', href: WWW_ACCOUNT },
  { flag: true, hint: false, user: false, host: SUB, text: 'Sign in', href: RETURN },
  { flag: false, hint: true, user: false, host: SUB, text: 'Sign in', href: '/auth?mode=signin&returnTo=%2F%3FoccurrenceId%3D369b2eea-fca3-4495-8d02-e46c46935f64' },
  { flag: true, hint: true, user: false, host: 'www.bachatacalendar.co.uk', text: 'Sign in', href: '/auth?mode=signin&returnTo=%2F%3FoccurrenceId%3D369b2eea-fca3-4495-8d02-e46c46935f64' },
  { flag: true, hint: true, user: true, host: SUB, text: 'My profile', href: null },
];

function mount(V: typeof MenuSheetV2) {
  const qc = new QueryClient();
  render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={['/?occurrenceId=369b2eea-fca3-4495-8d02-e46c46935f64']}><V onClose={vi.fn()} /></MemoryRouter></QueryClientProvider>);
}

describe('menus x signinHint', () => {
  for (const [name, V] of [['MenuSheetV2', MenuSheetV2], ['MenuSheet', MenuSheet]] as const) {
    for (const c of table) {
      it(`${name}: flag ${c.flag} hint ${c.hint} user ${c.user} ${c.host}`, async () => {
        fl.signinHint = c.flag; st.host = c.host;
        vi.stubGlobal('location', { hostname: c.host, protocol: 'https:' });
        if (c.hint) document.cookie = 'bc_hint=1; Path=/'; st.user = c.user ? { id: 'u1' } : null;
        mount(V as typeof MenuSheetV2);
        const nav = (await screen.findAllByRole('navigation', { name: 'Your account' }))[0];
        const first = nav.querySelector('a') as HTMLAnchorElement;
        expect(first.textContent).toContain(c.text);
        if (c.href) expect(first.getAttribute('href')).toBe(c.href);
        if (c.text === 'Account') expect(first.getAttribute('target')).toBeNull();
      });
    }
  }
});

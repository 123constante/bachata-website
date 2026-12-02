// @vitest-environment jsdom
/** You hub new look (flag organiserLookYou): flag off = today's markup; flag on = same markup + class + one big button. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { P3PushedShell } from '../surface';
import { P3_PATHS } from '../../shell/paths';

const h = vi.hoisted(() => ({ ctx: {} as Record<string, unknown>, flag: false, requests: [] as unknown[], status: null as unknown, legacy: false, share: vi.fn() }));
vi.mock('@/lib/featureFlags', () => ({ flags: { get organiserLookYou() { return h.flag; } } }));
vi.mock('../../../team/useTeamContext', () => ({ useTeamContext: () => h.ctx }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'me' } }) }));
vi.mock('@/modules/organiser/shared/useSeatKind', () => ({ useSeatKind: () => null }));
vi.mock('../../shell/youTickets', () => ({ YouTicketsRow: () => <div data-testid="tix-row" /> }));
vi.mock('../../onboarding/statusQuery', () => ({ onboardingStatusKey: () => ['s'], fetchOnboardingStatus: async () => h.status }));
vi.mock('../../dash/shareLinks', async () => ({ ...(await vi.importActual<object>('../../dash/shareLinks')), shareText: (...a: unknown[]) => h.share(...a) }));
vi.mock('@/lib/organiserAreaHome', () => ({ LEGACY_UNTIL_LABEL: '1 Jan', legacyAreaHref: () => (h.legacy ? '/old' : null) }));
vi.mock('@/modules/organiser/shared/selfServeApi', async () => ({ ...(await vi.importActual<object>('@/modules/organiser/shared/selfServeApi')), fetchIncomingAccessRequests: async () => h.requests }));

import { YouScreen } from '../YouScreen';

const page = (id: string, name: string) => ({ id, name, slug: id, avatar_url: null, city_id: null, lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [], team: [] });
function setCtx(over: Record<string, unknown>) {
  h.ctx = { organiser: page('p1', 'Salsa Nights'), organisers: [page('p1', 'Salsa Nights')], members: [{}, {}], loading: false, failed: false, retry: vi.fn(), ...over };
}
const mount = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><YouScreen /></MemoryRouter></QueryClientProvider>,
);
const FACES: Record<string, () => void> = {
  'no page': () => setCtx({ organiser: null, organisers: [], members: [] }),
  'one page': () => setCtx({}),
  '3 pages + join request': () => { setCtx({ organisers: [page('p1', 'A'), page('p2', 'B'), page('p3', 'C')] }); h.requests = [{ request_id: 'r' }]; },
  'team loading (null count)': () => setCtx({ failed: true }),
  'onboarding items left': () => { setCtx({}); h.status = { items: [] }; },
  'failed load': () => setCtx({ organiser: null, organisers: [], failed: true }),
  'loading': () => setCtx({ loading: true }),
};

beforeEach(() => { h.flag = false; h.requests = []; h.status = null; h.legacy = false; h.share.mockReset(); });
afterEach(cleanup);

describe('You hub look', () => {
  for (const [name, face] of Object.entries(FACES)) {
    it(`${name}: flag on = flag-off markup plus the class and the big button`, async () => {
      face(); h.flag = false;
      const off = mount(); await waitFor(() => expect(off.container.firstChild).toBeTruthy()); await new Promise((r) => setTimeout(r, 20));
      const offHtml = off.container.innerHTML; off.unmount();
      expect(offHtml).not.toContain('you-look');
      expect(offHtml).not.toContain('you-share');
      face(); h.flag = true;
      const on = mount(); await new Promise((r) => setTimeout(r, 20));
      const root = on.container.firstElementChild as HTMLElement;
      if (name === 'loading' || name === 'failed load') { expect(on.container.innerHTML).toBe(offHtml); return; }
      expect(root.className).toContain('you-look');
      // stripping what the look adds gives today's markup
      const clone = root.cloneNode(true) as HTMLElement;
      clone.classList.remove('you-look');
      clone.querySelectorAll('[data-you-look-add]').forEach((n) => n.remove());
      expect(clone.outerHTML.replace(/ class=""/g, '')).toBe(offHtml);
    });
  }

  it('big button shares the public page link; sub line and headline show', async () => {
    h.flag = true; setCtx({});
    mount();
    expect(screen.getByRole('heading', { level: 2, name: 'Salsa Nights' })).toBeTruthy();
    expect(screen.getByText('Your public page')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Share my page' }));
    expect(h.share.mock.calls[0][2]).toMatch(/\/organisers\/p1$/);
  });

  it('no page: no big button (nothing to share), the add-page link stays', async () => {
    h.flag = true; FACES['no page']();
    mount();
    expect(screen.queryByRole('button', { name: 'Share my page' })).toBeNull();
    expect(screen.getByTestId('p3-you-add-page-link')).toBeTruthy();
  });

  it('legacy link shown and hidden', () => {
    h.flag = true; setCtx({}); h.legacy = true;
    const a = mount(); expect(screen.getByTestId('p3-you-legacy-area')).toBeTruthy(); a.unmount();
    h.legacy = false; mount(); expect(screen.queryByTestId('p3-you-legacy-area')).toBeNull();
  });

  it('look.css: scoped, no important, no old accent, explicit headline colour, covers Add page and Account', () => {
    const css = readFileSync(resolve(__dirname, '../look.css'), 'utf8');
    expect(css).not.toMatch(/!important/);
    expect(css.toLowerCase()).not.toContain('#c2410c');
    for (const line of css.split('\n').filter((l) => /\{/.test(l) && !/^\s*(\/\*|@)/.test(l))) expect(line.trim().startsWith('.you-look')).toBe(true);
    expect(css).toMatch(/h2[^{]*\{[^}]*#1d0a03/);
  });

  it('P3PushedShell: you-look only on Switch, Add page, Account with the flag on; never Team, Create, Get paid, or flag off', () => {
    const at = (path: string) => {
      const { container, unmount } = render(<MemoryRouter initialEntries={[path]}><P3PushedShell title="T">x</P3PushedShell></MemoryRouter>);
      const on = container.innerHTML.includes('you-look');
      unmount();
      return on;
    };
    h.flag = true;
    for (const p of [P3_PATHS.youSwitch, P3_PATHS.youAdd, P3_PATHS.youAccount]) expect(at(p)).toBe(true);
    for (const p of [P3_PATHS.youTeam, P3_PATHS.youHandover, P3_PATHS.youHelp, '/organiser/new', '/organiser/tickets/get-paid']) expect(at(p)).toBe(false);
    h.flag = false;
    for (const p of [P3_PATHS.youSwitch, P3_PATHS.youAdd, P3_PATHS.youAccount]) expect(at(p)).toBe(false);
  });
});

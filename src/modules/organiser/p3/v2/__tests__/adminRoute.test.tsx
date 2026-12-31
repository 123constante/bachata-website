// @vitest-environment jsdom
// Admin editor job 1: who lands where on /events/:id, through the real routes, the real AuthGuard and the real workspace gate.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ user: { id: 'u1' } as { id: string } | null, admin: true, pending: false, popup: false, ws: {} as Record<string, unknown>, asked: vi.fn() }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserEditorV2' ? true : k === 'organiserMatchFinishedPopup' ? h.popup : t[k as string]) }) };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, isLoading: false, authStatus: 'ready', retryAuth: () => undefined }) }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: h.admin, isPending: h.pending }) }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('../../r4/R4Shell', () => ({ R4Shell: () => <Outlet /> }));
vi.mock('../../app/OrgEventsScreen', () => ({ OrgEventsScreen: () => <p data-testid="stub-home" /> }));
vi.mock('../ArchivedControl', () => ({ ArchivedControl: () => <p data-testid="p3-event-archived-admin" /> }));
vi.mock('../EditorV2', () => ({ EditorV2: () => <p data-testid="stub-editor" /> }));
vi.mock('../../screens/FinishedPopup', () => ({ FinishedPopup: () => <p data-testid="stub-popup" /> }));
vi.mock('../../onboarding/gate', async (orig) => ({ ...((await orig()) as object), KeptForward: () => null }));
vi.mock('../../data/useP3Data', async (orig) => ({ ...((await orig()) as object), useP3Home: () => ({ data: { organisers: [] }, isPending: false }) }));
vi.mock('../../../shared/runCommands', async (orig) => ({ ...((await orig()) as object), useEventWorkspace: (id: string) => { h.asked(id); return h.ws; } }));
import P3Routes from '../../shell/P3Routes';
import { P3_BASE, P3_PATHS } from '../../shell/paths';

const EVENT = P3_PATHS.event('s1');
const read = (life: string) => ({ isPending: false, isError: false, error: null, refetch: vi.fn(), data: { series: { id: 's1', format: 'recurring', name: 'Mondays', lifecycle_status: life, recurrence_rule: { mode: 'weekly' } }, dates: [], organiserIds: ['o1'] } });
function Where() { const l = useLocation(); return <output data-testid="where">{l.pathname + l.search}</output>; }
const at = (path: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { enabled: false, retry: false } } })}>
    <MemoryRouter initialEntries={[path]}>
      <Routes><Route path={`${P3_BASE}/*`} element={<P3Routes />} /><Route path="*" element={<p data-testid="elsewhere" />} /></Routes>
      <Where />
    </MemoryRouter>
  </QueryClientProvider>,
);
const where = () => screen.getByTestId('where').textContent;

beforeEach(() => { h.user = { id: 'u1' }; h.admin = true; h.pending = false; h.popup = false; h.ws = read('live'); h.asked.mockReset(); });
afterEach(cleanup);

describe('an admin who runs no page', () => {
  it.each([EVENT, P3_PATHS.eventEdit('s1'), P3_PATHS.eventNight('s1', 'd1')])('%s opens the editor and stays on the event', async (path) => {
    at(path);
    expect(await screen.findByTestId('stub-editor')).toBeTruthy();
    expect(where()).toMatch(new RegExp(`^${EVENT}(\\?(night=d1&)?edit=1)?$`));
  });
  it('without an event id: the ordinary organiser home, no event read', async () => {
    at(P3_PATHS.home);
    expect(await screen.findByTestId('stub-home')).toBeTruthy();
    expect(h.asked).not.toHaveBeenCalledWith('s1');
  });
  it.each([true, false])('archived (pop-up switch %s): the look-only admin screen, still on the event', async (popup) => {
    h.popup = popup;
    h.ws = read('archived');
    at(EVENT);
    expect(await screen.findByTestId('p3-event-archived-admin')).toBeTruthy();
    expect(screen.queryByTestId('p3-old-editor')).toBeNull();
    expect(screen.queryByTestId('stub-popup')).toBeNull();
    expect(where()).toBe(EVENT);
  });
  it('archived while the admin answer is on its way: never the pop-up that leads to My events', async () => {
    h.popup = true; h.admin = false; h.pending = true;
    h.ws = read('archived');
    at(EVENT);
    expect(await screen.findByTestId('p3-event-loading')).toBeTruthy();
    expect(screen.queryByTestId('stub-popup')).toBeNull();
  });
});

describe('everyone else, as today', () => {
  it('a member on an archived event keeps the pop-up', async () => {
    h.admin = false; h.popup = true; h.ws = read('archived');
    at(EVENT);
    expect(await screen.findByTestId('stub-popup')).toBeTruthy();
  });
  it('signed out: sign in, then back to the same event and night; nothing is read', async () => {
    h.user = null; h.admin = false;
    at(`${EVENT}?night=d1`);
    await waitFor(() => expect(where()).toContain('/auth'));
    expect(decodeURIComponent(where() ?? '')).toContain(`${EVENT}?night=d1`);
    expect(screen.queryByTestId('stub-editor')).toBeNull();
    expect(h.asked).not.toHaveBeenCalled();
  });
  it('not a member, not an admin: "not yours", no event on screen', async () => {
    h.admin = false;
    h.ws = { isPending: false, isError: true, data: undefined, refetch: vi.fn(), error: Object.assign(new Error('permission_denied: not an owner or manager of this series'), { code: 'P0001' }) };
    at(EVENT);
    expect(await screen.findByTestId('p3-event-notyours')).toBeTruthy();
    expect(screen.queryByTestId('stub-editor')).toBeNull();
    expect(document.body.textContent).not.toContain('Mondays');
  });
});

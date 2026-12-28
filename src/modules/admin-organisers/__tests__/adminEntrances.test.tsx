// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';

// Brief admin-create-entrances: Add event, the admin's unfinished drafts, and the New event path.
type Row = Record<string, unknown>;
const h = vi.hoisted(() => ({
  admin: 'yes' as 'yes' | 'no' | 'pending' | 'error',
  series: [] as Record<string, unknown>[],
  seriesFails: false,
  reads: [] as string[],
}));

const ORGANISERS: Row[] = [
  { id: 'o-live', name: 'Salsa Norte', lifecycle_status: 'live' },
  { id: 'o-draft', name: 'Bachata Sur', lifecycle_status: 'draft' },
  { id: 'o-own', name: 'My Own Page', lifecycle_status: 'live' },
];

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'me' }, authStatus: 'ready' }) }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/integrations/supabase/client', () => {
  // A tiny table reader that honours eq and in, so a dropped filter shows up as extra rows.
  const from = (table: string) => {
    h.reads.push(table);
    const filters: ((r: Record<string, unknown>) => boolean)[] = [];
    const run = () => {
      if (table === 'event_series_p5' && h.seriesFails) return { data: null, error: { message: 'offline' } };
      const rows = table === 'event_series_p5' ? h.series : ORGANISERS;
      return { data: rows.filter((r) => filters.every((f) => f(r))), error: null };
    };
    const q = {
      select: () => q,
      order: () => q,
      limit: () => q,
      eq: (k: string, v: unknown) => { filters.push((r) => r[k] === v); return q; },
      in: (k: string, v: unknown[]) => { filters.push((r) => v.includes(r[k])); return q; },
      then: (ok: (x: unknown) => unknown, no?: (e: unknown) => unknown) => Promise.resolve(run()).then(ok, no),
    };
    return q;
  };
  const rpc = (fn: string) => {
    if (fn === 'admin_is_admin') {
      if (h.admin === 'pending') return new Promise(() => undefined);
      if (h.admin === 'error') return Promise.resolve({ data: null, error: { message: 'boom' } });
      return Promise.resolve({ data: h.admin === 'yes', error: null });
    }
    if (fn === 'organiser_home_v1') return Promise.resolve({ data: { organisers: [{ id: 'o-own', role: 'manager' }, { id: 'o-live', role: 'viewer' }] }, error: null });
    return Promise.resolve({ data: [], error: null });
  };
  return { supabase: { from, rpc } };
});

import AdminOrganisersPage from '../AdminOrganisersPage';
import { startedLabel } from '../adminDraftsApi';
import { useNewEventPath } from '@/modules/organiser/p3/shell/useNewEventPath';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';

const series = (id: string, over: Row = {}): Row => ({
  id, name: `Event ${id}`, organiser_ids: ['o-live'], lifecycle_status: 'draft', created_by: 'me', created_at: new Date().toISOString(), ...over,
});

beforeEach(() => { h.admin = 'yes'; h.series = []; h.seriesFails = false; h.reads = []; });
afterEach(cleanup);

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 0 } } });
function Where() { const l = useLocation(); return <p data-testid="where">{l.pathname + l.search}</p>; }
const mount = () => render(
  <QueryClientProvider client={client()}>
    <MemoryRouter initialEntries={['/admin/organisers']}><AdminOrganisersPage /><Where /></MemoryRouter>
  </QueryClientProvider>,
);
const rowOf = async (name: string) => (await screen.findByText(name, { selector: 'li span' })).closest('li') as HTMLElement;

describe('useNewEventPath', () => {
  const path = () => renderHook(() => useNewEventPath(), {
    wrapper: ({ children }) => <QueryClientProvider client={client()}>{children}</QueryClientProvider>,
  });

  it('admin: the create flow with no page, so the picker asks', async () => {
    const { result } = path();
    await waitFor(() => expect(result.current('o-live')).toBe(P3_PATHS.create));
    expect(result.current('o-live')).not.toContain('o=');
  });

  it.each(['no', 'pending', 'error'] as const)('admin check %s: the page they are on', async (admin) => {
    h.admin = admin;
    const { result } = path();
    await new Promise((r) => setTimeout(r, 20));
    expect(result.current('o-live')).toBe(P3_PATHS.createFor('o-live'));
  });
});

describe('the admin organisers page', () => {
  it('a non-admin sees no Add event and no drafts, and no draft is read', async () => {
    h.admin = 'no';
    h.series = [series('s1')];
    mount();
    await screen.findByTestId('admin-not-available');
    expect(screen.queryByText('Add event')).toBeNull();
    expect(screen.queryByText('Unfinished drafts')).toBeNull();
    expect(h.reads).not.toContain('event_series_p5');
  });

  it('Add event sits on live organisers only and opens the create flow for that one', async () => {
    mount();
    expect(within(await rowOf('Bachata Sur')).queryByTestId('admin-add-event')).toBeNull();
    const button = within(await rowOf('Salsa Norte')).getByTestId('admin-add-event');
    expect(button.textContent).toBe('Add event');
    fireEvent.click(button);
    expect(screen.getByTestId('where').textContent).toBe(P3_PATHS.createFor('o-live'));
  });

  it('lists only my drafts for other people, each linking to its own event, above the search box', async () => {
    h.series = [
      series('s1'),
      series('s2', { organiser_ids: ['o-draft'], created_at: '2025-12-12T12:00:00Z' }),
      series('theirs', { created_by: 'someone-else' }),
      series('published', { lifecycle_status: 'published' }),
      series('own-page', { organiser_ids: ['o-own'] }),
      series('co-own', { organiser_ids: ['o-live', 'o-own'] }),
      series('no-page', { organiser_ids: [] }),
    ];
    mount();
    const box = await screen.findByTestId('admin-drafts');
    expect(within(box).getByRole('heading').textContent).toBe('Unfinished drafts');
    const links = within(box).getAllByRole('link');
    expect(links.map((a) => a.getAttribute('href'))).toEqual([P3_PATHS.event('s1'), P3_PATHS.event('s2')]);
    expect(links[0].textContent).toBe('Event s1For Salsa Norte \u00b7 Started today');
    expect(links[1].textContent).toBe('Event s2For Bachata Sur \u00b7 Started 12 Dec');
    expect(box.compareDocumentPosition(screen.getByTestId('admin-search')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows nothing when there are no drafts', async () => {
    mount();
    await rowOf('Salsa Norte');
    await waitFor(() => expect(h.reads).toContain('event_series_p5'));
    expect(screen.queryByTestId('admin-drafts')).toBeNull();
    expect(screen.queryByTestId('admin-drafts-error')).toBeNull();
  });

  it('says so when the drafts do not load, and Try again reads them', async () => {
    h.seriesFails = true;
    h.series = [series('s1')];
    mount();
    const box = await screen.findByTestId('admin-drafts-error', undefined, { timeout: 3000 });
    expect(box.textContent).toBe('We could not load your drafts.Try again');
    h.seriesFails = false;
    fireEvent.click(within(box).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('admin-drafts')).toBeTruthy();
  });
});

describe('startedLabel', () => {
  it('uses the London day', () => {
    const now = new Date('2026-07-10T23:30:00Z'); // 11 Jul in London
    expect(startedLabel('2026-07-10T23:05:00Z', now)).toBe('Started today');
    expect(startedLabel('2026-07-10T22:00:00Z', now)).toBe('Started 10 Jul');
  });
});

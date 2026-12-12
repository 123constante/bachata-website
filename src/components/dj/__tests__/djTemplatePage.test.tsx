// @vitest-environment jsdom
/**
 * /djs/:id on the person template (flags.personTemplate, ARC docs/person-page/ARC.md S3-2b): flag OFF is
 * today's page with no new read; flag ON shows TOP, tabs, DJ card, About. About is the dancer's own words
 * (public extras), never get_public_dj_v1.bio (the admin Description).
 */
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installJsdomPolyfills } from '../../../../tests/client/jsdomPolyfills';
import { flags } from '@/lib/featureFlags';

const h = vi.hoisted(() => ({ rpc: vi.fn(), extras: vi.fn(), gigs: [] as unknown[] }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (fn: string, args: unknown) => h.rpc(fn, args) } }));
vi.mock('@/modules/dancer-app/api/rpc', () => ({ fetchPublicExtras: (id: string) => h.extras(id) }));
vi.mock('@/lib/seo', async (orig) => ({
  ...(await orig<typeof import('@/lib/seo')>()),
  useEntitySlugOrId: () => ({ id: 'dj1', slug: 'roger', arrivedViaUuid: false, notFound: false }),
  useCanonicalReplaceState: () => undefined,
}));
vi.mock('@/hooks/useProfileProgramAppearances', () => ({ useProfileProgramAppearances: () => ({ data: h.gigs, isFetched: true, isLoading: false, isError: false }) }));
vi.mock('@/modules/person-page/AlsoRoles', () => ({ AlsoRoles: () => <div data-testid="also-stub" /> }));
vi.mock('@/modules/person-page/usePersonRoles', () => ({ usePersonSnapshot: () => ({ snapshot: null, answered: true }) }));

import DJProfile from '@/pages/DJProfile';

const ROW = {
  id: 'dj1', display_name: 'Julian', dj_name: 'Mr M', first_name: 'Julian', surname: null,
  photo_url: null, cover_url: null, bio: 'ADMIN DESCRIPTION', genres: ['Bachata'], nationality: null, city_id: null,
  city_name: 'London', city_slug: null, person_entity_id: null, instagram: null, facebook: null,
  website: null, soundcloud: null, mixcloud: null, pricing: null, faq: null, gallery_urls: null,
  languages: null, achievements: null, upcoming_events: [],
};
const gig = (i: number) => ({ event_id: `e${i}`, event_name: `Night ${i}`, event_start_time: `2099-10-${String(10 + i).padStart(2, '0')}T21:00:00`, event_location: 'Camden' });

const setTemplate = (on: boolean) => { (flags as { personTemplate: boolean }).personTemplate = on; };
const mount = (rpc: () => unknown) => {
  h.rpc.mockImplementation(rpc);
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/djs/roger']}>
        <Routes><Route path="/djs/:id" element={<DJProfile />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};
const row = (over: Record<string, unknown> = {}) => () => Promise.resolve({ data: { ...ROW, ...over }, error: null });

beforeEach(() => { installJsdomPolyfills(); h.rpc.mockReset(); h.extras.mockReset(); h.gigs = []; });
afterEach(() => { cleanup(); setTemplate(false); });

describe('DJProfile behind flags.personTemplate', () => {
  it('OFF: the role page, fetchPublicExtras never called, no DJ card', async () => {
    mount(row());
    await screen.findByTestId('dj-role-page');
    expect(h.extras).not.toHaveBeenCalled();
    expect(screen.queryByTestId('pt-dj-card')).toBeNull();
  });

  it('ON, Julian: 2 gigs, DJ name, 1 chip, About = own words and never the admin Description', async () => {
    setTemplate(true);
    h.gigs = [gig(1), gig(2)];
    h.extras.mockResolvedValue({ bio: 'My own words', languages: [], whatsapp: null });
    mount(row());
    await screen.findByTestId('pt-dj-card');
    expect(screen.getByTestId('pt-headline').textContent).toBe('2 gigs coming up');
    expect(screen.getByTestId('pt-dj-name').textContent).toBe('Mr M');
    expect(screen.getByTestId('pt-genres').querySelectorAll('li')).toHaveLength(1);
    expect(screen.getByTestId('pt-classes').querySelectorAll('a')).toHaveLength(2);
    await waitFor(() => expect(screen.getByTestId('pt-bio').textContent).toContain('My own words'));
    expect(document.body.textContent).not.toContain('ADMIN DESCRIPTION');
  });

  it.each([
    ['extras null (hidden profile)', () => h.extras.mockResolvedValue(null)],
    ['extras rejected', () => h.extras.mockRejectedValue(new Error('boom'))],
  ])('%s: page renders, no About bio, no error text', async (_n, arrange) => {
    setTemplate(true);
    arrange();
    mount(row());
    await screen.findByTestId('pt-dj-card');
    await waitFor(() => expect(h.extras).toHaveBeenCalled());
    expect(screen.queryByTestId('pt-bio')).toBeNull();
    expect(document.body.textContent).not.toContain('ADMIN DESCRIPTION');
    expect(screen.queryByText(/boom|could not load|error/i)).toBeNull();
  });

  it('no name, no genres, no gigs: the empty note', async () => {
    setTemplate(true);
    h.extras.mockResolvedValue(null);
    mount(row({ dj_name: null, genres: null }));
    expect((await screen.findByTestId('pt-empty-note')).textContent).toBe('No DJ details or gigs added yet.');
  });

  it('loading DJ row: skeleton boxes, no card', async () => {
    setTemplate(true);
    mount(() => new Promise(() => {}));
    expect(await screen.findByTestId('pt-loading')).toBeTruthy();
    expect(screen.queryByTestId('pt-dj-card')).toBeNull();
  });

  it('unknown DJ (rpc returns null): the existing not-found text', async () => {
    setTemplate(true);
    mount(() => Promise.resolve({ data: null, error: null }));
    expect(await screen.findByText(/doesn.t exist or has been removed/)).toBeTruthy();
    expect(screen.queryByTestId('pt-dj-card')).toBeNull();
  });
});

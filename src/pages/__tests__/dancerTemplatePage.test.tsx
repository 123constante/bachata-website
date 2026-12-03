// @vitest-environment jsdom
/**
 * /dancers/:id on the person template (flags.personTemplate, ARC docs/person-page/ARC.md S3-3b): flag OFF is
 * today's page; flag ON shows TOP, tabs, dancer card, About (bio and languages from the loader's extras).
 * Email and phone stay private.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installJsdomPolyfills } from '../../../tests/client/jsdomPolyfills';
import { flags } from '@/lib/featureFlags';

const h = vi.hoisted(() => ({ row: null as unknown, hang: false }));
vi.mock('@/integrations/supabase/client', () => {
  const b: Record<string, unknown> = {};
  b.select = () => b;
  b.eq = () => b;
  b.not = () => b;
  b.maybeSingle = () => (h.hang ? new Promise(() => {}) : Promise.resolve({ data: h.row, error: null }));
  return { supabase: { from: () => b, rpc: () => Promise.resolve({ data: null, error: null }) } };
});
vi.mock('@/lib/publicDancerNames', () => ({ withPublicNames: async (rows: unknown[]) => rows }));
vi.mock('@/lib/seo', async (orig) => ({
  ...(await orig<typeof import('@/lib/seo')>()),
  useEntitySlugOrId: () => ({ id: 'd1', slug: 'ana', arrivedViaUuid: false, notFound: false, isLoading: false }),
  useCanonicalReplaceState: () => undefined,
}));
vi.mock('@/lib/profileViewEmit', () => ({ emitProfileView: () => undefined }));
vi.mock('@/modules/person-page/AlsoRoles', () => ({ AlsoRoles: () => null }));
vi.mock('@/modules/dancer-app/public-page/roleBarModel', () => ({ useDancerRoleBar: () => null }));
vi.mock('@/modules/person-page/usePersonRoles', () => ({ usePersonSnapshot: () => ({ snapshot: null, answered: true }) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));

import DancerProfile from '@/pages/DancerProfile';

const ROLE = {
  dance_started_year: new Date().getFullYear() - 6,
  favorite_styles: ['Sensual'],
  favorite_songs: ['Obsesion'],
  achievements: ['Won a comp'],
  looking_for_partner: false,
  partner_search_role: null,
  partner_search_level: [],
  partner_practice_goals: [],
  partner_details: null,
};
const rowOf = (role: Record<string, unknown> = {}) => ({
  id: 'd1', first_name: 'Ana', display_name: 'Ana Lopez', nationality: 'Spain', dance_role: 'follower',
  instagram: null, facebook: null, avatar_url: null, website_url: null, gallery_urls: null,
  cities: { name: 'London' }, dancing_role_details: { ...ROLE, ...role },
});
const page = (over: Record<string, unknown> = {}) => ({ extras: { bio: 'My own words', languages: ['English'], whatsapp: null }, extrasOk: true, ...over });

const setFlag = (on: boolean) => { (flags as { personTemplate: boolean }).personTemplate = on; };
const mount = (props: Record<string, unknown> = { publicPage: page() }) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/dancers/ana']}>
        <Routes><Route path="/dancers/:id" element={<DancerProfile {...props} />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => { installJsdomPolyfills(); h.row = rowOf(); h.hang = false; });
afterEach(() => { cleanup(); setFlag(false); });

describe('DancerProfile behind flags.personTemplate', () => {
  it('OFF: today\'s page, no dancer card', async () => {
    mount();
    await screen.findByText('Ana Lopez');
    expect(screen.queryByTestId('pt-dancer-card')).toBeNull();
    expect(screen.queryByTestId('person-template')).toBeNull();
  });

  it('ON, full shape: card, About bio and languages, never the email', async () => {
    setFlag(true);
    // the row carries an email so the "never the email" check below can fail if the page ever renders it
    h.row = { ...rowOf(), facebook: null, email: 'ana@example.test', dancing_role_details: { ...ROLE } };
    mount();
    await screen.findByTestId('pt-dancer-card');
    expect(screen.getByTestId('pt-styles').textContent).toContain('Sensual');
    expect(screen.getByTestId('pt-bio').textContent).toContain('My own words');
    expect(screen.getByTestId('pt-about').textContent).toContain('English');
    expect(document.body.textContent).not.toMatch(/@example\.test|mailto/);
  });

  it('ON, publicPage null: renders, no About bio, no error text', async () => {
    setFlag(true);
    mount({ publicPage: null });
    await screen.findByTestId('pt-dancer-card');
    expect(screen.queryByTestId('pt-bio')).toBeNull();
    expect(screen.queryByText(/could not load|error/i)).toBeNull();
  });

  it('ON, looking for a partner with no years: partner title only', async () => {
    setFlag(true);
    h.row = rowOf({ looking_for_partner: true, partner_search_role: 'leader' });
    mount();
    await screen.findByText('Looking for a partner');
    expect(document.body.textContent).not.toContain('Partner experience');
  });

  it('embedded: today\'s page, not the template', async () => {
    setFlag(true);
    mount({ publicPage: page(), embedded: true });
    await screen.findByText(/Sensual/);
    expect(screen.queryByTestId('person-template')).toBeNull();
  });

  it('loading: skeleton boxes, no card', async () => {
    setFlag(true);
    h.hang = true;
    mount();
    expect(await screen.findByTestId('pt-loading')).toBeTruthy();
    expect(screen.queryByTestId('pt-dancer-card')).toBeNull();
  });

  it('unknown dancer: the existing not-found text', async () => {
    setFlag(true);
    h.row = null;
    mount();
    expect((await screen.findAllByText(/doesn.t exist or has been removed/)).length).toBeGreaterThan(0);
    expect(screen.queryByTestId('pt-dancer-card')).toBeNull();
  });
});

// @vitest-environment jsdom
/**
 * Organiser page new look, top half (docs: prototype/organiser-page/FEATURE.md).
 * The stats wording, the contact rows, and the claim line: every claim state still
 * reaches the place it reached before, through the same PublicClaimCard.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const s = vi.hoisted(() => ({ signedIn: false, managed: false, role: null as string | null, hint: 'email_differs', phone: null as string | null, failed: [] as string[], calls: [] as string[] }));

vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'organiserSelfServe' ? true : k === 'organiserDoor' ? false : Reflect.get(t, k)) }) };
});
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => true }));
vi.mock('@/lib/seo', async (orig) => ({
  ...(await orig<typeof import('@/lib/seo')>()),
  useEntitySlugOrId: () => ({ id: 'org-1', slug: 'org', arrivedViaUuid: false }),
  useCanonicalReplaceState: () => {},
}));
vi.mock('@/modules/profile/organiserPublicProfile', async (orig) => {
  const feed = (name: string) => async () => { s.calls.push(name); if (s.failed.includes(name)) throw new Error('boom'); return []; };
  return {
    ...(await orig<typeof import('@/modules/profile/organiserPublicProfile')>()),
    fetchOrganiserEntity: async () => ({ id: 'org-1', name: 'Example Dance Club', avatar_url: null, bio: null, socials: null, city_id: null, instagram: 'example_dance_club', website: 'https://www.example.co.uk/classes/', organisation_category: null, founded_year: 2025, cities: null }),
    fetchOrganiserEvents: feed('events'), fetchOrganiserFutureOccEvents: feed('future'), fetchOrganiserPastOccEvents: feed('past'),
  };
});
vi.mock('@/integrations/supabase/client', () => {
  const chain: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'in', 'order', 'not', 'maybeSingle']) chain[m] = () => chain;
  chain.then = (res: (v: unknown) => void) => res({ data: [], error: null });
  return { supabase: { from: () => chain, rpc: async (fn: string) => {
    s.calls.push(fn);
    if (fn === 'organiser_public_team_v1') return { data: [], error: null };
    if (fn === 'organiser_ownership_v1') return { data: { is_managed: s.managed, i_own_it: false, my_role: s.role }, error: null };
    if (fn === 'get_organiser_public_contact_v1') return s.failed.includes('contact') ? { data: null, error: { message: 'boom' } } : { data: { contact_email: 'hidden@example.com', contact_phone: s.phone }, error: null };
    return { data: null, error: null };
  } } };
});
vi.mock('@/modules/organiser/shared/selfServeApi', async (orig) => ({
  ...(await orig<typeof import('@/modules/organiser/shared/selfServeApi')>()),
  fetchClaimHint: async () => s.hint,
}));
vi.mock('@/hooks/useAuth', async () => ({
  useAuth: () => ({ user: s.signedIn ? { id: 'u1', email: 'a@example.com' } : null, session: null }),
  ProfileGateContext: (await import('react')).createContext(null),
}));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

import OrganiserProfile from '../OrganiserProfile';
import { organiserFullProfileQueryKey } from '@/modules/profile/organiserPublicProfile';
import { posterStats } from '@/modules/profile/OrganiserStatsStrip';
import { buildContactRows } from '@/modules/profile/OrganiserGetInTouch';

afterEach(() => { cleanup(); Object.assign(s, { signedIn: false, managed: false, role: null, hint: 'email_differs', phone: null, failed: [], calls: [] }); });

async function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/organisers/org']}><Routes><Route path="/organisers/:id" element={<OrganiserProfile />} /></Routes></MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByRole('heading', { level: 1 });
  for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
  return client;
}

describe('posterStats (FEATURE.md D4)', () => {
  const next = { key: 'next_night' as const, label: 'Next night' };
  const since = { key: 'running_since' as const, value: 'Since 2025', label: 'Running' };
  it.each([
    ['nothing at all', [], { count: 0, failed: false }, []],
    ['one past date counts', [], { count: 1, failed: false }, ['Events hosted=1']],
    ['the shared 5+ count is replaced', [{ key: 'nights_hosted' as const, value: '9', label: 'Nights hosted' }], { count: 11, failed: false }, ['Events hosted=11']],
    ['all three, in order, full weekday', [{ ...next, value: 'Wed 11 Nov' }, since], { count: 1200, failed: false }, ['Next night=Wednesday 11 Nov', 'Events hosted=1,200', 'Running=Since 2025']],
    ['Tonight stays', [{ ...next, value: 'Tonight' }], { count: 0, failed: false }, ['Next night=Tonight']],
    ['failed past feed is a dash, never the count so far', [since], { count: 3, failed: true }, ['Events hosted=\u2013', 'Running=Since 2025']],
    ['failed upcoming feed keeps its dash', [{ ...next, value: '\u2013', failed: true }], { count: 2, failed: false }, ['Next night=\u2013', 'Events hosted=2']],
  ])('%s', (_n, stats, past, want) => {
    expect(posterStats(stats, past).map((x) => `${x.label}=${x.value}`)).toEqual(want);
  });
});

describe('contact rows', () => {
  const none = { phone: null, whatsappHref: null, telHref: null, instagramUrl: null, instagramHandle: null, websiteUrl: null };
  it.each([
    ['nothing public', {}, []],
    ['hidden phone: no row even if a link was built', { whatsappHref: 'https://wa.me/1', telHref: 'tel:1' }, []],
    ['a phone that is not a number', { phone: 'TBA' }, []],
    ['website loses https and the last slash, keeps www and path', { websiteUrl: 'https://www.example.co.uk/classes/' }, ['www.example.co.uk/classes']],
    ['instagram post link: the address, not a name', { instagramUrl: 'https://www.instagram.com/p/abc', instagramHandle: 'Instagram' }, ['instagram.com/p/abc']],
  ])('%s', (_n, over, want) => {
    expect(buildContactRows({ ...none, ...over }).map((r) => r.display)).toEqual(want);
  });

  it('hidden phone: no number, WhatsApp or Call anywhere; the email is never on the page', async () => {
    await renderPage();
    expect(Array.from(document.querySelectorAll('[data-contact-row]')).map((r) => r.getAttribute('data-contact-row'))).toEqual(['instagram', 'website']);
    expect(document.querySelector('a[href^="tel:"]')).toBeNull();
    expect(document.body.innerHTML).not.toContain('hidden@example.com');
  });

  it('public phone: both rows; links open outside, the call does not ask for a new tab', async () => {
    s.phone = '07700 900123';
    await renderPage();
    const call = screen.getByRole('link', { name: 'Call, 07700 900123' });
    expect([call.getAttribute('href'), call.getAttribute('target')]).toEqual(['tel:07700 900123', null]);
    for (const name of ['Message on WhatsApp, 07700 900123', 'Instagram, @example_dance_club', 'Website, www.example.co.uk/classes']) {
      expect(screen.getByRole('link', { name }).getAttribute('target')).toBe('_blank');
    }
  });
});

describe('claim line', () => {
  it('signed out: Claim it is the same sign-in link the card offers', async () => {
    await renderPage();
    const line = await screen.findByTestId('org-claim-go');
    expect(line.getAttribute('href')).toBe(screen.getByTestId('public-claim-signin').getAttribute('href'));
  });

  it.each([
    ['email matches', 'email_matches', 'public-claim-panel'],
    ['different email', 'email_differs', 'public-request-panel'],
  ])('signed in, %s: Claim it opens the panel the card opened before', async (_n, hint, panel) => {
    s.signedIn = true; s.hint = hint;
    await renderPage();
    fireEvent.click(await screen.findByTestId('org-claim-go'));
    expect(await screen.findByTestId(panel)).toBeTruthy();
    // What the style sheet keys on to swap the line for the card.
    expect(screen.getByTestId(panel).closest('.org-claim-slot')!.querySelector('[data-panel]')).toBeTruthy();
  });

  it.each([['managed', true, null], ['already on the team', false, 'contributor']])('%s: no line and no card', async (_n, managed, role) => {
    s.signedIn = true; s.managed = managed; s.role = role;
    await renderPage();
    expect(screen.queryByTestId('org-claim-line')).toBeNull();
    expect(screen.queryByTestId('public-claim-card')).toBeNull();
  });

  it('comes after the event sections and before the report link', async () => {
    await renderPage();
    const line = await screen.findByTestId('org-claim-line');
    expect(line.compareDocumentPosition(document.getElementById('upcoming')!) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    expect(line.compareDocumentPosition(screen.getByTestId('report-problem')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('the whole page did not load', () => {
  it('one line; Try again asks every failed feed once more and the page recovers', async () => {
    s.failed = ['events', 'future', 'past', 'contact']; s.phone = '07700 900123';
    await renderPage();
    const line = screen.getByTestId('org-page-error');
    expect(line.textContent).toMatch(/This page didn\u2019t fully load/);
    expect(screen.getAllByRole('button', { name: 'Try again' }).length).toBe(1);
    expect(document.querySelectorAll('[data-contact-row]').length).toBe(2); // stored links did load
    s.failed = []; s.calls.length = 0;
    fireEvent.click(line.querySelector('button')!);
    await waitFor(() => expect(screen.queryByTestId('org-page-error')).toBeNull());
    for (const f of ['events', 'future', 'past', 'get_organiser_public_contact_v1']) expect(s.calls.filter((c) => c === f).length, f).toBe(1);
    await waitFor(() => expect(document.querySelectorAll('[data-contact-row]').length).toBe(4));
  });
});

it('the dropped "Full profile" mark costs no request any more (FEATURE.md D3)', async () => {
  const client = await renderPage();
  expect(client.getQueryState(organiserFullProfileQueryKey('org-1'))).toBeUndefined();
  expect(s.calls).not.toContain('organiser_full_profile_v1');
});

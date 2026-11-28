// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
const h = vi.hoisted(() => ({ venue: {} as Record<string, unknown>, rows: [] as Array<Record<string, unknown>> }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/lib/seo', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/seo')>()),
  useSeo: () => {},
  useEntitySlugOrId: (raw: string) => ({ id: raw, slug: null, arrivedViaUuid: false }),
  useCanonicalReplaceState: () => {},
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: vi.fn(async () => ({ data: h.rows, error: null })) },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/services/venuePublicService', () => ({ fetchPublicVenue: async () => h.venue }));

import VenueHeroMosaic from '@/components/venue/VenueHeroMosaic';
import VenueEntityPage, { pickHeroPhotos, buildVenueImageModel } from '@/pages/VenueEntity';
import { buildVenueJsonLd } from '@/lib/buildVenueJsonLd';

const ev = (poster_url: string | null, instance_start: string) => ({ poster_url, instance_start });

describe('pickHeroPhotos', () => {
  const table: Array<[string, string[], Parameters<typeof pickHeroPhotos>[1], string[]]> = [
    ['photos present, poster ignored', ['a.jpg'], [ev('p.jpg', '2026-12-01T20:00')], ['a.jpg']],
    ['no photos + poster -> poster', [], [ev('p.jpg', '2026-12-01T20:00')], ['p.jpg']],
    ['events without poster -> empty', [], [ev(null, '2026-12-01T20:00')], []],
    ['no events -> empty', [], [], []],
    ['undefined events -> empty', [], undefined, []],
    ['empty-string poster ignored', [], [ev('', '2026-12-01T20:00'), ev('  ', '2026-12-02T20:00')], []],
    ['empty poster skipped, next used', [], [ev('', '2026-12-01T20:00'), ev('q.jpg', '2026-12-05T20:00')], ['q.jpg']],
    ['earliest event wins', [], [ev('late.jpg', '2026-12-09T20:00'), ev('early.jpg', '2026-12-02T20:00')], ['early.jpg']],
  ];
  it.each(table)('%s', (_n, photos, events, want) => {
    expect(pickHeroPhotos(photos, events)).toEqual(want);
  });

  it('JSON-LD image stays null when only a poster exists (real page model)', () => {
    const m = buildVenueImageModel([], [ev('p.jpg', '2026-12-01T20:00')]);
    expect(m.heroPhotos).toEqual(['p.jpg']);
    const ld = buildVenueJsonLd({ name: 'V', description: null, image: m.jsonLdImage,
      address: null, postcode: null, city_name: null, country: null, telephone: null, url: 'https://x/y', opening_hours: null } as never);
    expect(JSON.stringify(ld)).not.toContain('p.jpg');
  });

  it('N1: from-event visit, its event is the only poster -> still picked (unfiltered rows)', () => {
    const all = [{ ...ev('only.jpg', '2026-12-01T20:00'), event_id: 'e1' }];
    expect(buildVenueImageModel([], all).heroPhotos).toEqual(['only.jpg']);
  });

  it('N2: flag only for flyer fallback', () => {
    expect(buildVenueImageModel([], [ev('p.jpg', '2026-12-01T20:00')]).isFlyerFallback).toBe(true);
    expect(buildVenueImageModel(['a.jpg'], [ev('p.jpg', '2026-12-01T20:00')]).isFlyerFallback).toBe(false);
    expect(buildVenueImageModel([], []).isFlyerFallback).toBe(false);
  });

  it('N2: mosaic cover alt', () => {
    const html = (fb?: boolean) =>
      renderToStaticMarkup(createElement(VenueHeroMosaic, { name: 'Club', photos: ['x.jpg'], onPhoto: () => {}, isFlyerFallback: fb }));
    expect(html(true)).toContain('Club event poster');
    expect(html(true)).not.toContain('Club cover photo');
    expect(html()).toContain('Club cover photo');
  });
});

// Full-page renders (real VenueEntity). Each assertion fails if the line it pins is changed.
const EVENT_ID = '11111111-2222-3333-4444-555555555555';
const venueRow = (over: Record<string, unknown>) => ({ id: 'v1', slug: 'v1', name: 'Salle Test', address: '12 Rue X', postcode: null, city_name: 'Paris', country: 'France', ...over });
const row = (over: Record<string, unknown>) => ({ event_id: EVENT_ID, occurrence_id: null, poster_url: 'https://img.test/poster.jpg', instance_start: '2026-12-01T20:00:00Z', ...over });

async function renderPage(search = '') {
  const { container } = render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/venue-entity/v1' + search]}>
        <Routes><Route path="/venue-entity/:id" element={<VenueEntityPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByRole('heading', { level: 1 });
  return container;
}
const jsonLd = (c: HTMLElement) => JSON.parse(c.ownerDocument.querySelector('script[type="application/ld+json"]')!.textContent ?? '{}');

describe('VenueEntity page: flyer fallback', () => {
  afterEach(cleanup);

  it('N1: visiting from the only event (filtered list empty) still shows its poster', async () => {
    h.venue = venueRow({});
    h.rows = [row({})];
    await renderPage(`?from=event:${EVENT_ID}`);
    await waitFor(() => expect(screen.getByAltText('Salle Test event poster')).toBeTruthy());
  });

  it('lightbox alt: flyer fallback says "Event poster"', async () => {
    h.venue = venueRow({});
    h.rows = [row({})];
    await renderPage();
    fireEvent.click((await screen.findByAltText('Salle Test event poster')).closest('button')!);
    expect(screen.getByRole('dialog', { name: 'Photo viewer' }).querySelector('img')!.getAttribute('alt')).toBe('Event poster');
  });

  it('lightbox alt: real photos say "Photo 1"', async () => {
    h.venue = venueRow({ image_url: ['https://img.test/a.jpg', 'https://img.test/b.jpg'] });
    h.rows = [row({})];
    await renderPage();
    fireEvent.click((await screen.findByAltText('Salle Test cover photo')).closest('button')!);
    expect(screen.getByRole('dialog', { name: 'Photo viewer' }).querySelector('img')!.getAttribute('alt')).toBe('Photo 1');
  });

  it('S1: JSON-LD image is the venue photos, never the poster (jsonLdImage, not heroPhotos)', async () => {
    h.venue = venueRow({});
    h.rows = [row({})];
    const c = await renderPage();
    await screen.findByAltText('Salle Test event poster'); // events loaded, hero shows the poster
    expect(JSON.stringify(jsonLd(c))).not.toContain('poster.jpg');
    cleanup();
    h.venue = venueRow({ image_url: ['https://img.test/a.jpg'] });
    expect(JSON.stringify(jsonLd(await renderPage()))).toContain('a.jpg');
  });
});

// @vitest-environment jsdom
// The real venue page with each saved fact: every station, the note, wheelchair words, hours, every video, no made-up photo labels.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type ReactNode } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const h = vi.hoisted(() => ({ venue: {} as Record<string, unknown>, rows: [] as Array<Record<string, unknown>> }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/lib/seo', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/seo')>()),
  useEntitySlugOrId: (raw: string) => ({ id: raw, slug: null, arrivedViaUuid: false }),
  useCanonicalReplaceState: () => {},
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(async () => ({ data: h.rows, error: null })) } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/services/venuePublicService', () => ({ fetchPublicVenue: async () => h.venue }));

import VenueEntity from '@/pages/VenueEntity';

async function page(over: Record<string, unknown> = {}) {
  h.venue = { id: 'v1', slug: 'v1', name: 'Salle Test', address: '12 Rue X', city_name: 'Paris', ...over };
  const { container } = render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/venue-entity/v1']}>
        <Routes><Route path="/venue-entity/:id" element={<VenueEntity />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByRole('heading', { level: 1 });
  return container;
}
const text = (c: HTMLElement) => c.textContent ?? '';
const station = (name: string, minutes: number | null) => ({ station: name, line_names: ['Central'], walking_distance_minutes: minutes, mode: 'metro' });

afterEach(() => { cleanup(); h.rows = []; });

describe('stations', () => {
  it('shows every station, nearest first, and the Getting here note', async () => {
    const c = await page({ transport_json: { nearest_stations: [station('Far Cross', 12), station('Near Cross', 3)], notes: 'Use the blue door.' } });
    const t = text(c.querySelector<HTMLElement>('.va-bento-directions')!);
    expect(t.indexOf('Near Cross')).toBeGreaterThan(-1);
    expect(t.indexOf('Far Cross')).toBeGreaterThan(t.indexOf('Near Cross'));
    expect(t).toContain('Getting here');
    expect(t).toContain('Use the blue door.');
    // The chip under the photos names the nearest one too.
    expect(text(c.querySelector<HTMLElement>('.va-bento-hero')!)).toContain('Near Cross, Underground, about 3 min walk');
  });
  it('no stations and no note: neither row', async () => {
    const t = text(await page({ transport_json: null }));
    expect(t).not.toContain('Getting here');
    expect(t).not.toContain('min walk');
  });
});

describe('wheelchair', () => {
  it.each([['yes', 'Step-free'], ['limited', 'Some steps'], ['no', 'Stairs only']])('%s reads %s, with the access note', async (wheelchair, words) => {
    expect(text(await page({ wheelchair, accessibility: 'Lift at the back.' }))).toContain(`${words}. Lift at the back.`);
  });
  it.each([['unknown', { wheelchair: 'unknown' }], ['null', { wheelchair: null }], ['not sent', {}]])('%s: nothing shows', async (_n, over) => {
    const t = text(await page(over));
    expect(t).not.toMatch(/Step-free|Some steps|Stairs only|Accessibility/);
  });
});

it('opening hours show while events are listed', async () => {
  h.rows = [{ event_id: 'e1', occurrence_id: null, instance_start: '2099-01-01T20:00:00', name: 'Night' }];
  const c = await page({ opening_hours: { tuesday: { open: '18:00', close: '23:00' } } });
  await waitFor(() => expect(text(c)).toContain('Night'));
  expect(text(c)).toContain('18:00 - 23:00');
  expect(text(c)).not.toContain('No upcoming events listed');
});

it('every saved video is on the page', async () => {
  const c = await page({ video_urls: ['https://youtu.be/aaaaaaaaaaa', 'not a video', 'https://youtu.be/bbbbbbbbbbb', 'https://youtu.be/ccccccccccc'] });
  expect([...c.querySelectorAll('iframe')].map((f) => f.src.match(/embed\/(\w+)/)?.[1])).toEqual(['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc']);
});

describe('photos', () => {
  it('no photos: one honest line and no made-up labels', async () => {
    const t = text(await page());
    expect(t).toContain('No photos yet');
    expect(t).not.toMatch(/Cover photo|Main studio|Mirrored hall|On-site cafe/);
  });
  it('one photo: one tile and no made-up labels', async () => {
    const c = await page({ image_url: ['https://img.test/a.jpg'] });
    expect(c.querySelectorAll('.va-bento-hero button')).toHaveLength(1);
    expect(text(c)).not.toMatch(/No photos yet|Mirrored hall|On-site cafe/);
  });
});

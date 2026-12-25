// @vitest-environment jsdom
/**
 * The five festival photos below the hero are real lazy <img>s, not CSS backgrounds (which the
 * browser fetches at first paint). Mounts the real FestivalDetail signed out against a fake
 * Supabase with seeded queries; the headliner avatar is mounted on its own component.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { installJsdomPolyfills } from '../../../tests/client/jsdomPolyfills';

const h = vi.hoisted(() => {
  const chain = (): unknown =>
    new Proxy(function () {}, {
      get: (_t, prop) =>
        prop === 'then' ? (resolve: (v: unknown) => void) => resolve({ data: null, error: null }) : chain(),
      apply: () => chain(),
    });
  const auth = {
    getSession: async () => ({ data: { session: null }, error: null }),
    getUser: async () => ({ data: { user: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  };
  const fakeClient = new Proxy({ auth } as Record<string | symbol, unknown>, {
    get: (t, prop) => (prop === 'then' ? undefined : prop in t ? t[prop] : chain()),
  });
  return { fakeClient };
});

vi.mock('@/integrations/supabase/client', () => ({ supabase: h.fakeClient }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => h.fakeClient }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: { ...m.flags, festivalHeadliners: false } };
});
vi.mock('@/hooks/useAuth', async (orig) => ({
  ...(await orig<typeof import('@/hooks/useAuth')>()),
  useAuth: () => ({ user: null, session: null, loading: false }),
}));
// Tag the requested width so the test can see it (tests run as DEV, where the URL is untouched).
vi.mock('@/lib/imageCdn', async (orig) => ({
  ...(await orig<typeof import('@/lib/imageCdn')>()),
  optimizedImageUrl: (url: string, width: number) => `${url}?w=${width}`,
}));

import { FestivalHeadliners } from '@/components/festival/FestivalHeadliners';

const UUID = '00000000-0000-4000-8000-0000000000a1';
const VENUE = '00000000-0000-4000-8000-0000000000c1';
const ORG = '00000000-0000-4000-8000-0000000000d1';
const P = 'https://cdn.example';

type Photos = { teacher: string | null; venue: string | null; extra: string | null; organiser: string | null };
const ALL: Photos = { teacher: `${P}/t.jpg`, venue: `${P}/v.jpg`, extra: `${P}/x.jpg`, organiser: `${P}/o.jpg` };
const NONE: Photos = { teacher: null, venue: null, extra: null, organiser: null };

async function mountPage(photos: Photos) {
  const { AppProviders, createQueryClient } = await import('@/App');
  const { parseFestivalDetail, festivalDetailQueryKey } = await import('@/modules/event-page/useFestivalDetailQuery');
  const { festivalEventQueryKey } = await import('@/modules/event-page/festivalEventQuery');
  const { default: FestivalDetail } = await import('@/pages/FestivalDetail');
  const qc = createQueryClient();
  qc.setQueryData(['entity-resolve', 'events', 'id', UUID], { id: UUID, slug: 'lazy-test' });
  qc.setQueryData(festivalEventQueryKey(UUID), {
    id: UUID, name: 'Lazy Test', city: 'London', date: null, start_time: null, poster_url: null,
    description: null, ticket_url: null, faq: null, meta_data: null,
  });
  qc.setQueryData(['festival-snapshot', UUID], {
    occurrence_effective: { is_cancelled: false, cancellation_reason_label: null },
    event: { lifecycle_status: 'live', ended_on: null, ran_from: null },
  });
  qc.setQueryData(['festival-venue-gallery', VENUE], photos.extra ? [photos.extra] : []);
  qc.setQueryData(
    festivalDetailQueryKey(UUID),
    parseFestivalDetail({
      event_id: UUID,
      identity: { name: 'Lazy Test' },
      dates: { local_start: '2099-03-01', local_end: '2099-03-03', timezone: 'Europe/London' },
      schedule: [],
      lineup: { teachers: [{ id: 't1', display_name: 'Ana', avatar_url: photos.teacher }] },
      location: { primary_venue: { id: VENUE, name: 'The Hall', image_url: photos.venue } },
      organiser: { id: ORG, display_name: 'Olu', avatar_url: photos.organiser },
    }),
  );
  const view = render(
    <AppProviders client={qc}>
      <MemoryRouter initialEntries={[`/festival/${UUID}`]}>
        <Routes>
          <Route path="/festival/:id" element={<FestivalDetail />} />
        </Routes>
      </MemoryRouter>
    </AppProviders>,
  );
  await waitFor(() => expect(view.container.querySelector('.o-avatar')).not.toBeNull(), { timeout: 4000 });
}

function mountHeadliner(avatarUrl: string | null) {
  render(
    <MemoryRouter>
      <FestivalHeadliners
        headliners={[{ id: 'p1', displayName: 'Bea', avatarUrl, href: '/teachers/p1', nationalityCode: null, role: 'teacher' }]}
        styleFor={() => 'Sensual'}
      />
    </MemoryRouter>,
  );
}

const BOXES = [
  { box: '.fh-av-clip', src: `${P}/h.jpg?w=160`, position: 'center center' },
  { box: '.nl-img', src: `${P}/t.jpg?w=160`, position: 'center top' },
  { box: '.v-img', src: `${P}/v.jpg?w=480`, position: 'center center' },
  { box: '.v-photo-extra', src: `${P}/x.jpg?w=320`, position: 'center center' },
  { box: '.o-avatar', src: `${P}/o.jpg?w=160`, position: 'center center' },
];

const mountFor = async (box: string, withPhoto: boolean) => {
  if (box === '.fh-av-clip') mountHeadliner(withPhoto ? `${P}/h.jpg` : null);
  else await mountPage(withPhoto ? ALL : NONE);
};
const el = (box: string) => document.querySelector<HTMLElement>(box);

beforeAll(() => installJsdomPolyfills());
afterEach(cleanup);

describe('festival photos below the hero load lazily', () => {
  it.each(BOXES)('$box: lazy <img> with the right width and crop', async ({ box, src, position }) => {
    await mountFor(box, true);
    await waitFor(() => expect(el(box)?.querySelector('img')).toBeTruthy());
    const img = el(box)!.querySelector('img')!;
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('decoding')).toBe('async');
    expect(img.getAttribute('alt')).toBe('');
    expect(img.getAttribute('src')).toBe(src);
    expect(img.style.objectPosition).toBe(position);
    expect(el(box)!.style.backgroundImage).toBe('');
  });

  it.each(BOXES)('$box: no photo, no <img>', async ({ box }) => {
    await mountFor(box, false);
    // The extra strip has no box at all without a second photo; the others keep a .no-photo box.
    if (box === '.v-photo-extra') expect(el(box)).toBeNull();
    else {
      expect(el(box)!.classList.contains('no-photo')).toBe(true);
      expect(el(box)!.querySelector('img')).toBeNull();
    }
  });

  it.each(BOXES)('$box: a photo that fails to load leaves the plain box', async ({ box }) => {
    await mountFor(box, true);
    await waitFor(() => expect(el(box)?.querySelector('img')).toBeTruthy());
    fireEvent.error(el(box)!.querySelector('img')!);
    expect(el(box)).not.toBeNull();
    expect(el(box)!.querySelector('img')).toBeNull();
  });
});

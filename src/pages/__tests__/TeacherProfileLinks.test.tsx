// @vitest-environment jsdom
/** The classic teacher page builds working links from whatever was typed. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { installJsdomPolyfills } from '../../../tests/client/jsdomPolyfills';

const row = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: async (fn: string) => ({ data: fn === 'get_public_teacher_detail_v1' ? [row.current] : null, error: null }) },
}));
vi.mock('@/lib/featureFlags', () => ({ flags: {} }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/components/profile/ProfileEventTimeline', () => ({ default: () => null }));
vi.mock('@/modules/person-page/AlsoRoles', () => ({ AlsoRoles: () => null }));
vi.mock('@/modules/ambassador/link/AmbassadorBadge', () => ({ AmbassadorBadge: () => null }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london-gb' }) }));
vi.mock('@/lib/seo', async (orig) => ({
  ...(await orig<typeof import('@/lib/seo')>()),
  useEntitySlugOrId: () => ({ id: 't1', slug: null, arrivedViaUuid: false, notFound: false }),
  useCanonicalReplaceState: () => undefined,
}));

import TeacherProfile from '../TeacherProfile';

afterEach(cleanup);

const hrefs = async (fields: Record<string, unknown>) => {
  installJsdomPolyfills();
  row.current = { entity_id: 't1', first_name: 'Ana', ...fields };
  const view = render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/teachers/t1']}>
        <Routes><Route path="/teachers/:id" element={<TeacherProfile />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await waitFor(() => expect(view.container.querySelector('a[target="_blank"]')).toBeTruthy());
  return [...view.container.querySelectorAll('a[target="_blank"]')].map((a) => a.getAttribute('href'));
};

describe('TeacherProfile external links', () => {
  it.each([
    ['website', 'Https://dance.co.uk', 'https://dance.co.uk/'],
    ['website', 'httpdance.co.uk', 'https://httpdance.co.uk/'],
    ['facebook', 'Https://facebook.com/ana', 'https://facebook.com/ana'],
    ['instagram', 'Https://instagram.com/ana', 'https://instagram.com/ana'],
    ['instagram', 'httpana', 'https://instagram.com/httpana'],
    ['instagram', '@ana', 'https://instagram.com/ana'],
  ])('%s %s', async (field, raw, href) => {
    expect(await hrefs({ [field]: raw })).toContain(href);
  });
});

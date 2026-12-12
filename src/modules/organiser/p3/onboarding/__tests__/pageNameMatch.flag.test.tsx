// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const f = vi.hoisted(() => ({ organiserMatchPageName: false }));
vi.mock('@/lib/featureFlags', () => ({ flags: f }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc: vi.fn(), from: vi.fn() } }));
vi.mock('@/modules/organiser/wizard/wizardCountries', () => ({ wizardCountries: () => Promise.resolve([]) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', email: 'sam@example.com' } }) }));
vi.mock('@/components/account/profiles/signOutToHome', () => ({ SIGN_OUT_FAILED: 'failed', useSignOutToHome: () => ({ signOutToHome: vi.fn(async () => 'ok'), busy: false }) }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: { organisers: [{ id: 'o1', role: 'owner' }] }, isPending: false, isError: false, refetch: vi.fn() }) }));

import OnboardingFlow from '../OnboardingFlow';
import { ObShell } from '../ObShell';
import type { PageReads, PageWrites } from '../pageApi';
import type { PersonReads, PersonWrites } from '../personApi';

const shell = (screenId: string) => render(
  <ObShell screen={screenId} dir="fwd" percent={50} onBack={() => {}} backLabel="Back" onEscape={() => {}} theme="light" foot={null}>x</ObShell>,
);
const rm = () => screen.getByTestId('p3-ob-shell').getAttribute('data-rm');

afterEach(() => { cleanup(); f.organiserMatchPageName = false; document.body.innerHTML = ''; });

describe('organiserMatchPageName data-rm', () => {
  it('flag off: none on name-page', () => { shell('name-page'); expect(rm()).toBeNull(); });
  it('flag on + name-page: on', () => { f.organiserMatchPageName = true; shell('name-page'); expect(rm()).toBe('on'); });
  it('flag on + other screen: none', () => { f.organiserMatchPageName = true; shell('review'); expect(rm()).toBeNull(); });
});

const PAGE = { name: 'Leeds Nights', city: 'Leeds', socials: null, instagram: 'leedsnights', website: '', organisation_category: 'Promoter', avatar_url: 'https://img/l.png' };
const PERSON_READS: PersonReads = {
  dancer: async () => ({ first_name: 'Sam', avatar_url: 'https://img/a.jpg', dance_role: 'Follower', nationality: 'GB', languages: ['English'] }),
  intent: async () => ({ roles: [], declined: ['teacher'] }) as never,
  teacher: async () => ({ teaching_styles: [], years_teaching: null }) as never,
  organiser: async () => ({ id: 'o1', name: 'Leeds Nights', bio: '', category: 'Promoter', city: 'Leeds' }),
};
async function openNameStep() {
  const reads: PageReads = {
    page: async () => PAGE, phone: async () => '+447700900123', findPages: async () => [], cities: async () => [],
    status: async (id: string) => ({ v: 1, is_admin: false, new_rules: true, person: { complete: true, missing: [] }, organisers: [{ id, name: PAGE.name, role: 'owner', lifecycle: 'draft', complete: false, missing: ['org_name'], about: { done: false, skipped: false } }] }),
  };
  const writes: PageWrites = { run: vi.fn(async () => undefined), create: vi.fn(async () => 'o1'), claim: vi.fn(async () => undefined), ask: vi.fn(async () => undefined), rename: vi.fn(async () => undefined) };
  const pw: PersonWrites = { run: async () => undefined, skipAbout: async () => undefined };
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/account/p3/start?o=o1&at=review']}>
        <Routes>
          <Route path="/account/p3/start" element={<OnboardingFlow reads={reads} writes={writes} personReads={PERSON_READS} personWrites={pw} goLive={{ deployed: true, complete: vi.fn(async () => 'live' as const) }} organiserDetail upload={async () => 'x'} />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('p3-ob-shell').getAttribute('data-screen')).toBe('review'));
  fireEvent.click(await screen.findByTestId('p3-ob-review-org_name'));
  await waitFor(() => expect(screen.getByTestId('p3-ob-shell').getAttribute('data-screen')).toBe('name-page'));
  fireEvent.change(screen.getByTestId('p3-ob-rename'), { target: { value: '' } });
}
const whys = () => document.querySelectorAll('#p3-ob-why');

describe('organiserMatchPageName reason line', () => {
  it('flag off: the reason is inside the foot', async () => {
    await openNameStep();
    expect(whys()).toHaveLength(1);
    expect(whys()[0].closest('.p3-ob-foot')).not.toBeNull();
  });
  it('flag on: the reason follows the input and is not in the foot', async () => {
    f.organiserMatchPageName = true;
    await openNameStep();
    expect(whys()).toHaveLength(1);
    expect(whys()[0].closest('.p3-ob-foot')).toBeNull();
    expect(screen.getByTestId('p3-ob-rename').nextElementSibling).toBe(whys()[0]);
    expect(screen.getByTestId('p3-ob-page-row-return').getAttribute('aria-describedby')).toBe('p3-ob-why');
  });
});

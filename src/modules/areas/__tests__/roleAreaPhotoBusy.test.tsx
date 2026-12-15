// @vitest-environment jsdom
/**
 * Brief face-photo-s4 fix 1 (review 3126 r1 blocker): on the teacher area page, while the Finish your page photo
 * is checked or uploaded, the body controls that leave the page wait (flag facePhoto on). Site header and area
 * tabs stay live (accepted). Flag off: they leave as on main.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ComponentProps } from 'react';

const w = vi.hoisted(() => ({ facePhoto: true, teacherShare: false, slug: 'salsa-night' as string | null }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  const own: Record<string, () => boolean> = {
    facePhoto: () => w.facePhoto, teacherShare: () => w.teacherShare, teacherAdminClaim: () => true,
    switchPillAreas: () => false,
  };
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (typeof k === 'string' && own[k] ? own[k]() : Reflect.get(t, k)) }) };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', email: 'me@x.example' }, authStatus: 'ready' }) }));
vi.mock('@/components/profile/AvatarUpload', async (orig) => {
  const real = await orig<typeof import('@/components/profile/AvatarUpload')>();
  const Stub = ({ onBusyChange }: ComponentProps<typeof real.AvatarUpload>) => (
    <>
      <button type="button" onClick={() => onBusyChange?.(true)} data-testid="stub-busy">Pick another photo</button>
      <button type="button" onClick={() => onBusyChange?.(false)} data-testid="stub-idle">Check done</button>
    </>
  );
  return { AvatarUpload: Stub };
});
vi.mock('@/modules/organiser/wizard/dancerApi', async (orig) => ({
  ...(await orig<typeof import('@/modules/organiser/wizard/dancerApi')>()),
  fetchWizardDancer: async () => ({ other_roles: [], bio: 'I teach', whatsapp: null, show_whatsapp_publicly: false, avatar_url: null, based_city_id: null }),
  saveWizardDancer: async (d: Record<string, unknown>) => d,
  afterDancerSave: () => undefined,
}));
vi.mock('@/modules/areas/shared/areaApi', async (orig) => ({
  ...(await orig<typeof import('@/modules/areas/shared/areaApi')>()),
  fetchMyRoleDetails: async () => ({ role: 'teacher', personId: 'p1', details: {} }),
  fetchMyLineup: async () => [{ seriesId: 's1', eventName: 'Salsa Night', slug: w.slug, date: '2099-01-02', sessionTitle: null }],
}));
vi.mock('@/modules/areas/home/rolesApi', async (orig) => ({
  ...(await orig<typeof import('@/modules/areas/home/rolesApi')>()),
  fetchMyRoles: async () => [{ role: 'teacher', active: true, complete: false }],
}));
vi.mock('@/modules/organiser/shared/profileProgress', async (orig) => ({
  ...(await orig<typeof import('@/modules/organiser/shared/profileProgress')>()),
  useProfileProgress: () => ({ status: 'success', data: { steps: [] } }),
}));

import { RoleAreaPage } from '../shared/RoleAreaPage';

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const PATHS = { profile: '/account/t/edit', back: '/account', blocked: { dancerProfile: '/account', signIn: '/login' } };
const mount = async (role: 'teacher' | 'dj' = 'teacher') => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/account/t']}>
        <Routes>
          <Route path="/account/t" element={<RoleAreaPage role={role} paths={PATHS} />} />
          <Route path="*" element={<p data-testid="left">left</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await flush();
  await flush();
};
const toPhotoBusy = async () => {
  await mount();
  fireEvent.click(await screen.findByTestId('finish-open'));
  fireEvent.click(await screen.findByTestId('finish-about-next'));
  await screen.findByTestId('finish-photo');
  fireEvent.click(screen.getByTestId('stub-busy'));
};
const off = (el: HTMLElement) => (el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true';

beforeEach(() => {
  w.facePhoto = true;
  w.teacherShare = false;
  w.slug = 'salsa-night';
});
afterEach(cleanup);

// Every leave control the area body renders beside the photo step, per teacherShare form (INVENTORY.md section 2).
const CASES = [
  { name: 'Edit details button (teacherShare off)', share: false, slug: 'salsa-night', id: 'edit-details', pick: () => screen.getByTestId('edit-details') },
  { name: 'line-up event link (teacherShare off)', share: false, slug: 'salsa-night', id: 'lineup-row', pick: () => screen.getByTestId('lineup-row') },
  { name: 'Edit details quiet link (teacherShare on)', share: true, slug: 'salsa-night', id: 'edit-details', pick: () => screen.getByTestId('details-card').querySelector('[data-testid="edit-details"]') as HTMLElement },
  { name: 'line-up event link (teacherShare on)', share: true, slug: 'salsa-night', id: 'lineup-row', pick: () => screen.getByTestId('lineup-row') },
  { name: 'Edit details in the share card (nothing shareable)', share: true, slug: null, id: 'edit-details', pick: () => screen.getByTestId('teacher-share-card').querySelector('[data-testid="edit-details"]') as HTMLElement },
];

describe.each(CASES)('teacher area, photo busy: $name', (c) => {
  it('flag on: inert while busy, leaves again once the check ends', async () => {
    w.teacherShare = c.share;
    w.slug = c.slug;
    await toPhotoBusy();
    expect(off(c.pick())).toBe(true);
    fireEvent.click(c.pick());
    await flush();
    expect(screen.queryByTestId('left')).toBeNull();
    expect(screen.getByTestId('finish-photo')).toBeTruthy();
    fireEvent.click(screen.getByTestId('stub-idle'));
    expect(off(c.pick())).toBe(false);
    fireEvent.click(c.pick());
    await flush();
    expect(screen.getByTestId('left')).toBeTruthy();
  });
});

describe('teacher area, photo busy, flag off (as main)', () => {
  it.each([['edit-details'], ['lineup-row']])('%s leaves at once', async (id) => {
    w.facePhoto = false;
    await toPhotoBusy();
    expect(off(screen.getByTestId(id))).toBe(false);
    expect(screen.getByTestId(id).hasAttribute('aria-disabled')).toBe(false);
    fireEvent.click(screen.getByTestId(id));
    await flush();
    expect(screen.getByTestId('left')).toBeTruthy();
  });
});

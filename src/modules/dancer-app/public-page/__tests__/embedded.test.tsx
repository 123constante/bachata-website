// @vitest-environment jsdom
/**
 * PublicDancerPageV2 standalone output: pinned by a snapshot taken before the (now deleted) `embedded` prop existed.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { mapDancerPublicProfile } from '@/modules/profile/dancerPublicProfile';
import { buildPublicDancerPage, NO_EXTRAS } from '../model';
import { PublicDancerPageV2 } from '../PublicDancerPageV2';
import { installJsdomPolyfills } from '../../../../../tests/client/jsdomPolyfills';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null, authStatus: 'ready' }) }));

const row = {
  id: 'id-x', first_name: 'Ricky', surname: null, display_name: 'Ricky Q', nationality: 'EC', dance_role: 'Leader', instagram: '@ricky', facebook: null,
  avatar_url: 'https://cdn.example.test/p.jpg', website_url: null, cities: { name: 'London' },
  dancing_role_details: { dance_started_year: 2015, favorite_styles: ['Sensual'], achievements: ['Won a thing'] },
};
const model = () =>
  buildPublicDancerPage(mapDancerPublicProfile(row as never), { bio: null, languages: ['en', 'es'], whatsapp: null });
const show = () =>
  render(
    <MemoryRouter>
      <PublicDancerPageV2 model={model()} profileId="id-x" pathname="/dancers/x" />
    </MemoryRouter>,
  );
const q = (id: string) => screen.queryByTestId(id);

beforeEach(() => {
  installJsdomPolyfills();
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], now: new Date('2026-10-18T12:00:00Z') });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('PublicDancerPageV2 embedded', () => {
  it('standalone keeps the photo, the h1 name, the DANCER label and the back link', () => {
    show();
    expect(q('dancer-name')?.tagName).toBe('H1');
    expect(q('dancer-portrait')?.textContent).toContain('DANCER');
    expect(q('dancer-back')).not.toBeNull();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('standalone markup is byte-for-byte what it was before the prop existed', () => {
    const { container } = show();
    expect(container.innerHTML).toMatchSnapshot();
  });

  it('role line carries the role and the city', () => {
    show();
    expect(q('dancer-role-line')?.textContent).toBe('Leader \u00b7 London');
  });
});

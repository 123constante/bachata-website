// @vitest-environment jsdom
/**
 * Gig Poster part 1b, S5: Me in the poster look. The look is CSS scoped under
 * .dancer-app[data-look="poster"], so the DOM must be identical flag on and off, and every class hook
 * the css relies on must be present. Table-driven over the real Me shapes.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { MemoryRouter } from 'react-router-dom';
import { cleanup, render, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({ profile: null as unknown }));
vi.mock('../../../api/useMyDancerEdit', () => ({
  useMyDancerEdit: () => ({ isPending: false, isError: false, data: h.profile, refetch: () => undefined }),
}));
vi.mock('../../home/layoutCFlag', () => ({ DANCER_LAYOUT_C_ENABLED: true }));

import MeScreen from '../MeScreen';
import { CITY_LONDON, makeProfile } from '../../../api/fixtures';

afterEach(cleanup);

const BASE = { first_name: 'Sofia', surname: 'Reyes', based_city_id: CITY_LONDON.id, dance_role: 'both' as const };
const SHAPES = {
  complete: { p: { ...BASE, avatar_url: 'https://example.test/a.jpg' }, active: true },
  sixtyPct: { p: { ...BASE, avatar_url: null }, active: true },
  hidden: { p: { ...BASE, avatar_url: null, is_active: false }, active: false },
  paused: { p: { ...BASE, avatar_url: 'https://example.test/a.jpg', is_active: false }, active: false },
  noPhoto: { p: { ...BASE, avatar_url: null }, active: true },
} as const;

const draw = (look: 'poster' | 'off', shape: keyof typeof SHAPES) => {
  h.profile = { ...makeProfile(SHAPES[shape].p as never), city_name: 'London' };
  return render(
    <MemoryRouter>
      <div className="dancer-app" data-look={look === 'poster' ? 'poster' : undefined}>
        <MeScreen />
      </div>
    </MemoryRouter>,
  );
};

describe.each(Object.keys(SHAPES) as (keyof typeof SHAPES)[])('Me poster look: %s', (shape) => {
  const snapshot = (look: 'poster' | 'off') => {
    const { container, unmount } = draw(look, shape);
    const html = container.querySelector('section')!.outerHTML;
    unmount();
    return html;
  };

  it('renders the same DOM with the flag on and off', () => {
    expect(snapshot('poster')).toBe(snapshot('off'));
  });

  it('keeps every testid, text, href and the class hooks', () => {
    draw('poster', shape);
    expect(screen.getByTestId('me-name').textContent).toContain('Sofia');
    expect(screen.getByTestId('me-role-city').textContent).toMatch(/London/);
    expect(screen.getByTestId('me-strength-pct').textContent).toMatch(/^\d+%$/);
    expect(screen.getByTestId('me-next-step')).toBeTruthy();
    expect(screen.getByTestId('me-main-action').getAttribute('href')).toBeTruthy();
    expect(screen.getByTestId('me-edit') ?? screen.getByTestId('me-main-action')).toBeTruthy();
    expect(screen.getByTestId('me-back-to-site').getAttribute('href')).toBe('/');
    expect(screen.getByTestId('me-settings-head').textContent).toBe('Settings');
    expect(screen.getByTestId('dancer-screen-me').className).toContain('me-poster');
    expect(screen.getByTestId('me-settings').querySelector('.me-poster-list')).toBeTruthy();
    expect(screen.getByTestId('me-back-to-site').closest('.me-poster-back')).toBeTruthy();
    expect(document.querySelector('.me-poster-meter .me-poster-meter-l')).toBeTruthy();
    const pub = screen.getByTestId('me-public-page');
    if (SHAPES[shape].active) {
      expect(pub.getAttribute('href')).toMatch(/^\/dancers\//);
      expect(screen.queryByTestId('me-paused')).toBeNull();
    } else {
      expect(pub.hasAttribute('disabled')).toBe(true);
      expect(screen.getByTestId('me-public-page-reason').textContent).toMatch(/hidden/);
      expect(screen.getByTestId('me-paused').getAttribute('role')).toBe('status');
    }
  });
});

describe('posterMe.css scope', () => {
  it('scopes every rule under the poster look', () => {
    const css = readFileSync('src/modules/dancer-app/screens/me/posterMe.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const selectors = css.split('}').map((r) => r.split('{')[0].trim()).filter(Boolean);
    expect(selectors.length).toBeGreaterThan(10);
    for (const group of selectors) {
      for (const sel of group.split(',')) expect(sel.trim().startsWith('.dancer-app[data-look="poster"]')).toBe(true);
    }
  });
});

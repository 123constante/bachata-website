// @vitest-environment jsdom
/**
 * Gig Poster part 1b, S5: Me in the poster look. The look is CSS scoped under
 * .dancer-app[data-look="poster"], so the DOM must be identical flag on and off, and every class hook
 * the css relies on must be present. Table-driven over the real Me shapes.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { MemoryRouter } from 'react-router-dom';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({ profile: null as unknown, isPending: false, isError: false, error: null as unknown, links: { ok: true, value: [] } as unknown }));
vi.mock('../../../api/useMyDancerEdit', () => ({
  useMyDancerEdit: () => ({ isPending: h.isPending, isError: h.isError, error: h.error, data: h.profile, refetch: () => undefined }),
}));
vi.mock('../../options/NoProfileWayOut', () => ({ default: () => <div data-testid="no-profile-way-out">way out</div> }));
vi.mock('@/lib/buyerOnboardingFlag', () => ({ BUYER_ONBOARDING_ENABLED: true }));
vi.mock('@/lib/postpayTicketsTabFlag', () => ({ POSTPAY_TICKETS_TAB_ENABLED: true }));
vi.mock('../../../api/accountLink', async (orig) => ({
  ...(await orig<typeof import('../../../api/accountLink')>()),
  fetchAccountLinks: () => Promise.resolve(h.links),
}));
vi.mock('../../home/layoutCFlag', () => ({ DANCER_LAYOUT_C_ENABLED: true }));

import MeScreen from '../MeScreen';
import { CITY_LONDON, makeProfile } from '../../../api/fixtures';

afterEach(() => { cleanup(); h.isPending = false; h.isError = false; h.error = null; h.links = { ok: true, value: [] }; });

const BASE = { first_name: 'Sofia', surname: 'Reyes', based_city_id: CITY_LONDON.id, dance_role: 'Leader' as const };
const SHAPES = {
  complete: { role: 'Leader', p: { ...BASE, avatar_url: 'https://example.test/a.jpg' }, active: true },
  sixtyPct: { role: 'Leader', p: { ...BASE, avatar_url: null }, active: true },
  hidden: { role: 'Follower', p: { ...BASE, dance_role: 'Follower' as const, avatar_url: null, is_active: false }, active: false },
  paused: { role: 'Leader', p: { ...BASE, avatar_url: 'https://example.test/a.jpg', is_active: false }, active: false },
  noPhoto: { role: 'Leader', p: { ...BASE, avatar_url: null }, active: true },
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
    expect(screen.getByTestId('me-role-city').textContent).toBe(`${SHAPES[shape].role} \u00b7 London`);
    expect(screen.getByTestId('me-strength-pct').textContent).toMatch(/^\d+%$/);
    expect(screen.getByTestId('me-next-step')).toBeTruthy();
    expect(screen.getByTestId('me-main-action').getAttribute('href')).toBeTruthy();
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

describe('Me poster look: other states', () => {
  it('loading shows the state card', () => {
    h.profile = undefined; h.isPending = true;
    render(<MemoryRouter><MeScreen /></MemoryRouter>);
    expect(screen.getByTestId('dancer-state-me')).toBeTruthy();
  });
  it('account-link panel idle: open link present', async () => {
    draw('poster', 'complete');
    expect((await screen.findByTestId('account-link-open')).textContent).toBe('Have tickets under another email?');
    expect(screen.getByTestId('account-link-panel')).toBeTruthy();
  });
  it('account-link panel with a linked account lists it', async () => {
    h.links = { ok: true, value: [{ userId: 'u1', email: 'a@b.test' }] };
    draw('poster', 'complete');
    expect((await screen.findByTestId('account-link-list')).textContent).toContain('Linked accounts');
    expect(screen.getByTestId('account-unlink')).toBeTruthy();
  });
  it('account-link panel error state', async () => {
    h.links = { ok: false, code: 'unknown' };
    draw('poster', 'complete');
    await waitFor(() => expect(screen.getByTestId('account-link-failed')).toBeTruthy());
    expect(screen.getByTestId('account-link-failed').textContent).toContain('check your linked accounts');
    expect(screen.getByTestId('account-link-retry').textContent).toBe('Try again');
  });
  it('error shows Try again', () => {
    h.profile = undefined; h.isError = true; h.error = new Error('boom');
    render(<MemoryRouter><MeScreen /></MemoryRouter>);
    expect(screen.getByRole('button', { name: /try again/i })).toBeTruthy();
  });
  it('no profile shows the way out', () => {
    h.profile = undefined; h.isError = true; h.error = new Error('no_profile');
    render(<MemoryRouter><MeScreen /></MemoryRouter>);
    expect(screen.getByTestId('no-profile-way-out')).toBeTruthy();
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

describe('posterMe.css text contrast (WCAG, from gigPoster.css tokens)', () => {
  const tokens = readFileSync('src/modules/dancer-app/theme/gigPoster.css', 'utf8');
  const hex = (n: string) => {
    const m = new RegExp(`--b-${n}:\\s*#([0-9a-f]{6})`, 'i').exec(tokens);
    expect(m, n).not.toBeNull();
    return [0, 2, 4].map((i) => parseInt(m![1].slice(i, i + 2), 16));
  };
  const lum = ([r, g, b]: number[]) => {
    const f = (c: number) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a: string, b: string) => {
    const [x, y] = [lum(hex(a)), lum(hex(b))].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  it.each([
    ['ink', 'bg'], ['ink', 'stub'], ['mute', 'bg'], ['mute', 'stub'],
  ])('%s on %s is >= 4.5', (fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
  it('red text on bg would fail, so the error line uses ink with a red rule', () => {
    const css = readFileSync('src/modules/dancer-app/screens/me/posterMe.css', 'utf8');
    const rule = /account-link-list"\] \.dt-link-bad \{([^}]*)\}/.exec(css)![1];
    expect(rule).toContain('color: var(--b-ink)');
    expect(rule).toContain('border-left: 3px solid var(--b-red)');
    expect(ratio('red', 'bg')).toBeLessThan(4.5); // spec red is a rule colour here, not text
  });
});

describe('no-profile way-out card: every label is ink on paper', () => {
  it('the ink rule exists for link and button label spans', () => {
    const css = readFileSync('src/modules/dancer-app/screens/me/posterMe.css', 'utf8');
    const sel = '.dancer-app[data-look="poster"] [data-testid="no-profile-way-out"] button > span > span';
    const m = css.split('}').map((r) => r.split('{')).find(([s]) => s?.split(',').map((x) => x.trim()).includes(sel));
    expect(m, 'ink rule for the Sign out label').toBeTruthy();
    expect(m![1]).toContain('color: var(--b-ink)');
  });
  it('the REAL NoProfileWayOut puts the Sign out label where that rule matches', async () => {
    const real = await vi.importActual<typeof import('../../options/NoProfileWayOut')>('../../options/NoProfileWayOut');
    const Real = real.default;
    const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter><div className="dancer-app" data-look="poster"><Real /></div></MemoryRouter>
      </QueryClientProvider>,
    );
    const card = screen.getByTestId('no-profile-way-out');
    const label = Array.from(card.querySelectorAll('button > span > span')).find((el) => /sign out/i.test(el.textContent ?? ''));
    expect(label, 'Sign out label span').toBeTruthy();
    expect(label!.closest('button')!.closest('[data-testid="no-profile-way-out"]')).toBe(card);
  });
});

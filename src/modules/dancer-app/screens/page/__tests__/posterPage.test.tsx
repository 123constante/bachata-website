// @vitest-environment jsdom
/**
 * Gig Poster live fix B: My page in the poster look. The look is CSS scoped under
 * .dancer-app[data-look="poster"], so the DOM must be identical flag on and off, and every class hook
 * the css selects must exist in the rendered DOM. Table-driven over the real page shapes.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { MemoryRouter } from 'react-router-dom';
import { cleanup, render, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({
  profile: null as unknown, isLoading: false, isError: false, error: null as unknown,
  nums: { isLoading: false, data: undefined as unknown, error: null as unknown },
}));
vi.mock('../../../api/useMyDancerEdit', () => ({
  useMyDancerEdit: () => ({ isLoading: h.isLoading, isError: h.isError, error: h.error, data: h.profile, refetch: () => undefined }),
}));
vi.mock('../../../api/useMyNumbers', () => ({
  useMyNumbers: () => ({ ...h.nums, refetch: () => undefined }),
}));
vi.mock('../../options/NoProfileWayOut', () => ({ default: () => <div data-testid="no-profile-way-out">way out</div> }));

import PageScreen from '../PageScreen';
import { CITY_LONDON, makeProfile } from '../../../api/fixtures';

const CSS_PATH = 'src/modules/dancer-app/screens/page/posterPage.css';
const OK_NUMS = { viewsWeek: 12, viewsPrev: 3 };

afterEach(() => {
  cleanup();
  h.isLoading = false; h.isError = false; h.error = null;
  h.nums = { isLoading: false, data: OK_NUMS, error: null };
});

const BASE = { first_name: 'Sofia', surname: 'Reyes', based_city_id: CITY_LONDON.id, dance_role: 'Leader' as const };
const PROFILES = {
  complete: { ...BASE, avatar_url: 'https://example.test/a.jpg' },
  incomplete: { ...BASE, first_name: '', avatar_url: null },
  paused: { ...BASE, avatar_url: 'https://example.test/a.jpg', is_active: false },
  noPhoto: { ...BASE, avatar_url: null },
} as const;
const NUMS = {
  ok: { isLoading: false, data: OK_NUMS, error: null },
  loading: { isLoading: true, data: undefined, error: null },
  error: { isLoading: false, data: undefined, error: new Error('boom') },
} as const;

const draw = (look: 'poster' | 'off', shape: keyof typeof PROFILES, nums: keyof typeof NUMS = 'ok') => {
  h.profile = { ...makeProfile(PROFILES[shape] as never), city_name: 'London' };
  h.nums = NUMS[nums] as never;
  return render(
    <MemoryRouter>
      <div className="dancer-app" data-look={look === 'poster' ? 'poster' : undefined}>
        <PageScreen />
      </div>
    </MemoryRouter>,
  );
};

const snapshot = (look: 'poster' | 'off', shape: keyof typeof PROFILES, nums: keyof typeof NUMS) => {
  const { container, unmount } = draw(look, shape, nums);
  const html = container.querySelector('[data-testid="dancer-screen-page"]')!.outerHTML;
  unmount();
  return html;
};

const cssSource = () => readFileSync(CSS_PATH, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const selectorList = () => cssSource().split('}').map((r) => r.split('{')[0].trim()).filter(Boolean).flatMap((g) => g.split(',').map((s) => s.trim()));

describe.each(Object.keys(PROFILES) as (keyof typeof PROFILES)[])('My page poster look: %s', (shape) => {
  describe.each(Object.keys(NUMS) as (keyof typeof NUMS)[])('numbers %s', (nums) => {
    it('renders the same DOM with the flag on and off', () => {
      expect(snapshot('poster', shape, nums)).toBe(snapshot('off', shape, nums));
    });
  });

  it('has every class hook and testid the css relies on', () => {
    draw('poster', shape);
    const root = screen.getByTestId('dancer-screen-page');
    expect(root.className).toContain('page-poster');
    expect(root.querySelector('.page-poster > h1')).toBeTruthy();
    expect(root.querySelector('.page-poster-h')).toBeTruthy();
    expect(root.querySelector('.page-poster-look [data-testid="page-look"] li')).toBeTruthy();
    expect(root.querySelector('.page-poster-look [data-testid="page-look-tick"]')).toBeTruthy();
    expect(root.querySelector('.page-poster-views')).toBeTruthy();
    expect(screen.getByTestId('page-actions').className).toContain('page-poster-actions');
    expect(screen.getByTestId('page-view')).toBeTruthy();
    expect(screen.getByTestId('page-share')).toBeTruthy();
  });
});

describe('My page poster look: ready vs not ready', () => {
  it('complete + active: View is a link, Share is enabled, no reason line', () => {
    draw('poster', 'complete');
    expect(screen.getByTestId('page-view').getAttribute('href')).toMatch(/\/dancers\//);
    expect(screen.getByTestId('page-share').hasAttribute('disabled')).toBe(false);
    expect(screen.queryByTestId('page-why')).toBeNull();
  });
  it('incomplete: both pills disabled, reason and Edit my profile shown', () => {
    draw('poster', 'incomplete');
    expect(screen.getByTestId('page-view').hasAttribute('disabled')).toBe(true);
    expect(screen.getByTestId('page-share').hasAttribute('disabled')).toBe(true);
    const why = screen.getByTestId('page-why');
    expect(why.className).toContain('page-poster-why');
    expect(why.querySelector('a')?.textContent).toBe('Edit my profile');
  });
  it('paused: reason with Account settings link', () => {
    draw('poster', 'paused');
    expect(screen.getByTestId('page-view').hasAttribute('disabled')).toBe(true);
    expect(screen.getByTestId('page-why').querySelector('a')).toBeTruthy();
  });
  it('look list has done and not-done rows', () => {
    draw('poster', 'noPhoto');
    const rows = Array.from(screen.getByTestId('page-look').querySelectorAll('li'));
    expect(rows.some((r) => r.getAttribute('data-done') === 'false')).toBe(true);
    expect(rows.some((r) => r.getAttribute('data-done') === 'true')).toBe(true);
  });
  it('views tile: ok shows count, loading shows text, error shows retry', () => {
    draw('poster', 'complete', 'ok');
    expect(screen.getByTestId('page-views-count').textContent).toBe('12');
    cleanup();
    draw('poster', 'complete', 'loading');
    expect(screen.getByTestId('page-views').textContent).toContain('Loading');
    cleanup();
    draw('poster', 'complete', 'error');
    expect(screen.getByTestId('page-views-error')).toBeTruthy();
  });
});

describe('My page poster look: other states', () => {
  it('loading card carries the state hook', () => {
    h.profile = undefined; h.isLoading = true;
    render(<MemoryRouter><PageScreen /></MemoryRouter>);
    expect(screen.getByTestId('dancer-screen-page').className).toContain('page-poster-state');
  });
  it('error card: title, Try again, state hook', () => {
    h.profile = undefined; h.isError = true; h.error = new Error('boom');
    render(<MemoryRouter><PageScreen /></MemoryRouter>);
    const card = screen.getByTestId('dancer-screen-page');
    expect(card.className).toContain('page-poster-state');
    expect(card.querySelector('h1')).toBeTruthy();
    expect(screen.getByRole('button', { name: /try again/i })).toBeTruthy();
  });
  it('no profile shows the way out', () => {
    h.profile = undefined; h.isError = true; h.error = new Error('no_profile');
    render(<MemoryRouter><PageScreen /></MemoryRouter>);
    expect(screen.getByTestId('no-profile-way-out')).toBeTruthy();
  });
});

describe('posterPage.css', () => {
  it('scopes every rule under the poster look', () => {
    const sels = selectorList();
    expect(sels.length).toBeGreaterThan(15);
    for (const sel of sels) expect(sel.startsWith('.dancer-app[data-look="poster"]'), sel).toBe(true);
  });
  it('every page-poster class it selects is in PageScreen.tsx', () => {
    const src = readFileSync('src/modules/dancer-app/screens/page/PageScreen.tsx', 'utf8');
    const classes = new Set(cssSource().match(/\.page-poster[\w-]*/g) ?? []);
    expect(classes.size).toBeGreaterThan(5);
    for (const c of classes) expect(src.includes(c.slice(1)), c).toBe(true);
  });
  it('every data-testid it selects is in PageScreen.tsx', () => {
    const src = readFileSync('src/modules/dancer-app/screens/page/PageScreen.tsx', 'utf8');
    const ids = new Set([...cssSource().matchAll(/data-testid="([\w-]+)"/g)].map((m) => m[1]));
    for (const id of ids) expect(src.includes(id), id).toBe(true);
  });
  it('pill rule hits only the error state own direct actions, not the way-out rows', () => {
    h.profile = undefined; h.isError = true; h.error = new Error('no_profile');
    render(<MemoryRouter><PageScreen /></MemoryRouter>);
    const wayOut = screen.getByTestId('no-profile-way-out');
    expect(wayOut.closest('.page-poster-state')).toBeTruthy();
    expect(wayOut.parentElement?.classList.contains('page-poster-state')).toBe(true);
    const sels = selectorList().filter((s) => s.includes('.page-poster-state') && /\ba\b|button/.test(s.replace(/\[[^\]]*\]/g, '')));
    expect(sels.length).toBeGreaterThan(0);
    for (const s of sels) {
      expect(s).toMatch(/\.page-poster-state > (a|button)$/);
      expect(s).not.toMatch(/\.page-poster-state (a|button)$/);
    }
  });
  it('views detail rule is scoped under .page-poster-views so the mute beats the span ink', () => {
    expect(selectorList()).toContain('.dancer-app[data-look="poster"] .page-poster-views [data-testid="page-views-detail"]');
    expect(selectorList()).not.toContain('.dancer-app[data-look="poster"] [data-testid="page-views-detail"]');
  });
  it('does not use prefers-color-scheme (poster stays light)', () => {
    expect(cssSource()).not.toContain('prefers-color-scheme');
  });
});

describe('disabled pill contrast (from gigPoster.css tokens)', () => {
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
  it.each([['ink', 'bg'], ['ink', 'stub'], ['mute', 'bg'], ['stub', 'ink']])('%s on %s is >= 4.5', (fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
  it('disabled pills use mute text on the paper bar, transparent background', () => {
    const css = readFileSync(CSS_PATH, 'utf8');
    const rule = /\[data-testid="page-share"\]:disabled \{([^}]*)\}/.exec(css)![1];
    expect(rule).toContain('color: var(--b-mute)');
    expect(rule).toContain('background: transparent');
    expect(rule).toContain('opacity: 1');
  });
});

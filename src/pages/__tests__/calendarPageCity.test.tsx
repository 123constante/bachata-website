// @vitest-environment jsdom
/**
 * B9 (hunt_w3_pages_b9_fixed): the calendar on /parties and /classes loads the
 * city the page's words name, never the visitor's stored city.
 */
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const h = vi.hoisted(() => ({ stored: null as string | null, calls: [] as Array<{ citySlug?: string | null; enabled?: boolean }> }));
vi.mock('@/hooks/useCalendarEventsRpc', () => ({
  useCalendarEvents: (args: { citySlug?: string | null; enabled?: boolean }) => {
    h.calls.push(args);
    return { data: [], isLoading: false };
  },
}));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: h.stored }) }));
vi.mock('@/lib/seo', async (orig) => ({ ...(await orig<object>()), useSeo: () => undefined }));
vi.mock('@/components/layout/GlobalLayout', () => ({
  default: ({ children, hero }: { children: ReactNode; hero: { titleWhite: string; titleOrange: ReactNode } }) => (
    <div><h1>{hero.titleWhite} {hero.titleOrange}</h1>{children}</div>
  ),
}));
vi.mock('@/components/JoinAsk', () => ({ default: () => null }));

import Parties from '../Parties';
import Classes from '../Classes';

afterEach(() => { cleanup(); h.calls.length = 0; h.stored = null; window.localStorage.clear(); });

const open = (path: string, pattern: string, page: ReactNode) =>
  render(<MemoryRouter initialEntries={[path]}><Routes><Route path={pattern} element={page} /></Routes></MemoryRouter>);

describe('B9: the calendar city is the page city', () => {
  it.each([
    ['/parties', '/parties', <Parties />, 'birmingham-gb', 'london-gb', 'London'],
    ['/classes', '/classes', <Classes />, 'birmingham-gb', 'london-gb', 'London'],
    ['/parties', '/parties', <Parties />, null, 'london-gb', 'London'],
    ['/city/bristol-gb/parties', '/city/:slug/parties', <Parties />, 'birmingham-gb', 'bristol-gb', 'Bristol'],
    ['/city/bristol-gb/classes', '/city/:slug/classes', <Classes />, 'birmingham-gb', 'bristol-gb', 'Bristol'],
  ])('%s with stored city: loads and subscribes to the heading city', (path, pattern, page, stored, slug, name) => {
    h.stored = stored;
    open(path, pattern, page);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(name);
    expect(h.calls.at(-1)).toMatchObject({ citySlug: slug, enabled: true });
    fireEvent.click(screen.getByRole('button', { name: 'Subscribe to calendar' }));
    expect(screen.getByRole('link', { name: 'Apple / Outlook' }).getAttribute('href')).toContain(`city_slug=${slug}`);
  });
});

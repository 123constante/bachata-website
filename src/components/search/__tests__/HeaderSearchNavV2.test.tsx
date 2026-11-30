// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({ flags: { navV2: true }, mobile: false }));

vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => h.mobile }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london' }) }));
vi.mock('@/hooks/usePublicSearch', () => ({
  usePublicSearch: () => ({ results: [], isLoading: false, term: '', hasQuery: false }),
}));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: () => Promise.resolve({}) }));

import { HeaderSearch } from '../HeaderSearch';

beforeEach(() => {
  window.matchMedia = window.matchMedia || ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList);
});
afterEach(() => cleanup());

describe('HeaderSearch focus on expand', () => {
  it.each([
    ['navV2 on, phone: not focused', true, true, false],
    ['navV2 on, computer: focused', true, false, true],
    ['navV2 off, phone: focused (today)', false, true, true],
    ['navV2 off, computer: focused (today)', false, false, true],
  ])('%s', (_n, navV2, mobile, focused) => {
    h.flags.navV2 = navV2; h.mobile = mobile;
    render(<MemoryRouter><HeaderSearch expanded onExpandedChange={() => undefined} /></MemoryRouter>);
    const input = screen.getAllByRole('combobox')[0] as HTMLInputElement;
    expect(document.activeElement === input).toBe(focused);
  });
});

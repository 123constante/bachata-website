// @vitest-environment jsdom
/** P687: a first visit has no stored city; the calendar must still load London. */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const calls = vi.hoisted(() => [] as Array<{ citySlug?: string | null; enabled?: boolean }>);
vi.mock('@/hooks/useCalendarEventsRpc', () => ({
  useCalendarEvents: (args: { citySlug?: string | null; enabled?: boolean }) => {
    calls.push(args);
    return { data: [], isLoading: false };
  },
}));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: null }) }));

import { resolvePageCity } from '@/lib/pageCity';
import { EventCalendar } from '../EventCalendar';

afterEach(cleanup);

it('asks for London events when no city is chosen', () => {
  // The pages pass resolvePageCity(url slug).querySlug: London when nothing names a city.
  render(<MemoryRouter><EventCalendar citySlug={resolvePageCity(undefined).querySlug} /></MemoryRouter>);
  expect(calls.at(-1)).toMatchObject({ citySlug: 'london-gb', enabled: true });
});

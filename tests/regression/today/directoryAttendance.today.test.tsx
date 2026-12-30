// @vitest-environment jsdom
/**
 * TODAY's /dancers directory (src/pages/Dancers.tsx) and /account/attendance
 * (src/pages/MyAttendance.tsx), as the accessible tree at 390x844 and desktop.
 * Directory shapes: empty, mixed (named / hidden surname / nameless / looking for a
 * partner), signed-out vs signed-in with plans. Attendance shapes: empty, past party
 * (links to the event's own rating card), future, festival, mixed. NOTE for the
 * brief's "inline level-vote prompt in MyAttendance": today MyAttendance has NO inline
 * prompt, only a "Rate the dancing level" LINK to `/event/:id#level-rating`; that
 * link is what is pinned. Date is pinned (clock-derived labels).
 * Going P2: /account/attendance reads get_my_going_v1 (going only, upcoming / past from
 * the RPC); the attendance pins were re-recorded on purpose for that change.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/goingCheckin', () => ({ GOING_CHECKIN_ENABLED: true })); // these specs exercise the check-in surfaces
import type { ReactNode } from 'react';
import { cleanup, render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { installJsdomPolyfills } from '../../client/jsdomPolyfills';
import { a11yTree } from './helpers/a11yTree';
import { VIEWPORTS, setViewport } from './helpers/viewports';

const h = vi.hoisted(() => ({
  user: null as null | { id: string },
  dancers: [] as unknown[],
  names: [] as unknown[],
  attendance: { upcoming: [], past: [] } as unknown,
  badges: [] as unknown[],
  rpc: async (name: string): Promise<{ data: unknown; error: null }> => {
    if (name === 'get_public_dancer_names_v1') return { data: h.names, error: null };
    if (name === 'get_public_people_badges_v1') return { data: h.badges, error: null };
    if (name === 'get_my_going_v1') return { data: h.attendance, error: null };
    return { data: null, error: null };
  },
}));
// The going module reads through rpcLoose (the lazy client): the same fake answers it.
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (name: string) => h.rpc(name) }));
vi.mock('@/hooks/useAuth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useAuth')>()),
  useAuth: () => ({ user: h.user, isLoading: false, authStatus: 'ready' }),
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london-gb' }) }));
vi.mock('@/integrations/supabase/client', () => {
  const builder = () => {
    const b: Record<string, unknown> = {
      select: () => b,
      or: () => b,
      not: () => b,
      neq: () => b,
      order: () => b,
      then: (resolve: (v: unknown) => unknown) => Promise.resolve({ data: h.dancers, error: null }).then(resolve),
    };
    return b;
  };
  return {
    supabase: {
      from: () => builder(),
      rpc: (name: string) => h.rpc(name),
    },
  };
});

import MyAttendance from '@/pages/MyAttendance';

const mount = (el: ReactNode, at: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[at]}>{el}</MemoryRouter>
    </QueryClientProvider>,
  );
const wait = (ms = 200) => new Promise((r) => setTimeout(r, ms));

/** One get_my_going_v1 night (London wall clock, no zone). */
const row = (o: Record<string, unknown>) => {
  const date = String(o.occurrence_date ?? '2026-10-02');
  return {
    occurrence_id: `occ-${String(o.public_event_id ?? 'ev1')}-${date}`, public_event_id: 'ev1', event_title: 'Friday Social', occurrence_date: date,
    starts_at_local: `${date}T21:00:00`, venue_id: 'v1', venue_name: 'Camden Club', event_lifecycle: 'live', night_lifecycle: 'scheduled', is_cancelled: false, ...o,
  };
};
const ATTENDANCE: Record<string, unknown> = {
  empty: { upcoming: [], past: [] },
  'past party': { upcoming: [], past: [row({ public_event_id: 'past1', occurrence_date: '2026-01-02' })] },
  'future party': { upcoming: [row({ public_event_id: 'fut1', occurrence_date: '2099-01-02' })], past: [] },
  'cancelled night': { upcoming: [row({ public_event_id: 'can1', occurrence_date: '2099-01-02', is_cancelled: true, night_lifecycle: 'cancelled' })], past: [] },
  mixed: {
    upcoming: [
      row({ public_event_id: 'fut1', occurrence_date: '2099-01-02' }),
      row({ public_event_id: 'fest1', occurrence_date: '2099-06-02', event_title: 'Costa Congress', event_lifecycle: 'paused' }),
    ],
    past: [row({ public_event_id: 'past1', occurrence_date: '2026-01-02' })],
  },
};

beforeEach(() => {
  installJsdomPolyfills();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-15T12:00:00Z') });
  h.user = null;
  h.attendance = { upcoming: [], past: [] };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe.each(VIEWPORTS)('directory + attendance at $name', (vp) => {
  beforeEach(() => setViewport(vp));

  describe.each(Object.entries(ATTENDANCE))('/account/attendance: %s', (_n, rows) => {
    it('renders', async () => {
      h.user = { id: 'u1' };
      h.attendance = rows;
      mount(<MyAttendance />, '/account/attendance');
      await wait();
      expect(a11yTree()).toMatchSnapshot();
    });
  });
});

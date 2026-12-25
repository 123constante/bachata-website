// @vitest-environment jsdom
/** P692: Tickets, Door invite and Compare opened by a link for an event of another page. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';

const hq = vi.hoisted(() => ({ v: {} as Record<string, unknown> }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => hq.v }));
import { EventChoiceProvider } from '../EventChoice';
import { useLinkedEventChoice } from '../useLinkedEventChoice';

const series = (id: string) => ({
  id, name: id, slug: id, format: 'social', category: 'social', lifecycle_status: 'live', default_local_start_time: '20:00', default_cover_image_url: null,
  created_at: '2026-12-01T10:00:00Z', default_venue_name: 'The Studio', upcoming_count: 1, cancelled_upcoming_count: 0, latest_decision: null,
  next_dates: [{ occurrence_id: `${id}-d`, occurrence_date: '2026-12-13', lifecycle_status: 'scheduled', materialised_start_utc: '2026-12-13T20:00:00', has_own_changes: false }],
});
const page = (id: string, name: string, s: string) => ({ id, name, role: 'owner', series: [series(s)] });
// The first page by name is the selected one.
hq.v = { data: { today: '2026-12-10', organisers: [page('a', 'Aaa', 's1'), page('b', 'Bbb', 's2')] }, isPending: false, isError: false, refetch: () => undefined };

const open = (url: string) => renderHook(() => useLinkedEventChoice(), {
  wrapper: ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[url]}><EventChoiceProvider>{children}</EventChoiceProvider></MemoryRouter>,
}).result.current;
afterEach(() => { cleanup(); window.sessionStorage.clear(); });

describe('useLinkedEventChoice', () => {
  it('uses the other page and its events', () => {
    const c = open('/?e=s2');
    expect([c.page?.id, c.event?.id, c.eventId, c.rows.map((r) => r.id)]).toEqual(['b', 's2', 's2', ['s2']]);
  });
  it.each([['no link', '/'], ['own event', '/?e=s1'], ['unknown event', '/?e=nope']])('%s: keeps the selected page', (_n, url) => {
    const c = open(url);
    expect([c.page?.id, c.event?.id]).toEqual(['a', 's1']);
  });
});

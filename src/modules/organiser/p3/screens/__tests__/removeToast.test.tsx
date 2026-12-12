// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { SHAPES, ws } from './wsFixtures';
import { P3_PATHS } from '../../shell/paths';

/* Keep the past: removing an event that keeps past dates says so on a second line. */

const wsQ = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: { ...m.flags, organiserKeepPast: true } };
});
vi.mock('@/lib/londonDate', async (orig) => ({ ...(await orig<typeof import('@/lib/londonDate')>()), londonTodayKey: () => '2026-10-25' }));
vi.mock('../../../shared/runCommands', () => ({
  useEventWorkspace: () => wsQ.value,
  useRunCommands: () => async () => 9,
  useSendOnce: () => async () => 9,
}));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ isPending: true, data: undefined }) }));
vi.mock('../../../shared/goLiveCheck', async (orig) => ({
  ...(await orig<typeof import('../../../shared/goLiveCheck')>()),
  useGoLiveCheck: () => ({ data: undefined, refetch: () => Promise.resolve() }),
}));

import { EventPage } from '../EventPage';

function EventsStub() {
  const c = (useLocation().state as { p3Toast?: unknown } | null)?.p3Toast;
  return typeof c === 'string' && c ? <p data-testid="p3-toast">{c}</p> : null;
}

async function removeShape(k: keyof typeof SHAPES) {
  wsQ.value = { isPending: false, isError: false, data: ws(k), error: null, refetch: vi.fn() };
  render(<MemoryRouter initialEntries={[P3_PATHS.event('ser-1')]}><Routes>
    <Route path="/account/p3/events/:seriesId" element={<EventPage />} />
    <Route path="/account/p3/events" element={<EventsStub />} />
  </Routes></MemoryRouter>);
  fireEvent.click(screen.getByTestId('p3-open-status'));
  fireEvent.click(screen.getByTestId('p3-status-row-remove'));
  fireEvent.click(screen.getByTestId('p3-remove-confirm'));
  return (await screen.findByTestId('p3-toast')).textContent;
}

afterEach(cleanup);

describe('keep the past: the remove toast', () => {
  it('an event with a past date passes the two-line text', async () => {
    expect(await removeShape('weekly')).toBe('Moved to Finished.\nPast dates stay on your page.');
  });
  it('an event with no past date passes the one-line text', async () => {
    expect(await removeShape('oneoff')).toBe('Removed from your events.');
  });
});

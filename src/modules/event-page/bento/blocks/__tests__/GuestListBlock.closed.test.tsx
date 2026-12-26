// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, act, fireEvent } from '@testing-library/react';
import { asWallClock } from '@/lib/time/wallClock';

const h = vi.hoisted(() => ({ cutoffPassed: false, names: ['Aisha'] as string[] }));
vi.mock('@/modules/event-page/hooks/useEventGuestList', () => ({
  useEventGuestList: () => ({
    data: {
      enabled: true,
      cutoff_passed: h.cutoffPassed,
      night_date: '2026-12-26',
      config: { regular_party_price: 12, guest_list_party_price: 8 },
      entries: h.names.map((first_name) => ({ first_name, status: 'active' })),
    },
  }),
}));
vi.mock('@/modules/event-page/hooks/useSubmitGuestListEntry', () => ({
  useSubmitGuestListEntry: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import { GuestListBlock } from '../GuestListBlock';

type Props = Partial<Parameters<typeof GuestListBlock>[0]>;
const mount = (props: Props = {}) =>
  render(
    <GuestListBlock
      eventId="e1"
      occurrenceId="o1"
      readNameDraft={() => ''}
      saveNameDraft={() => undefined}
      eventStartIso={asWallClock('2026-12-26T20:00:00')}
      eventTimezone="Europe/London"
      eventEndIso={asWallClock('2026-12-27T02:00:00')}
      cancelled={false}
      {...props}
    />,
  );

const formShown = () => screen.queryByRole('button', { name: 'Add My Name' }) !== null;

function expectClosed() {
  expect(formShown()).toBe(false);
  expect(screen.getByText('Guest list is now closed')).toBeTruthy();
  expect(screen.queryByText('How to claim your discount')).toBeNull();
  expect(screen.queryByText(/when you\u2019re on the list/)).toBeNull();
}

describe('GuestListBlock: a night that takes no more names', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-26T21:00:00Z'));
    h.cutoffPassed = false;
    h.names = ['Aisha'];
  });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it('live night: the form is there, past midnight too', () => {
    vi.setSystemTime(new Date('2026-12-27T01:59:00Z'));
    mount();
    expect(formShown()).toBe(true);
    expect(screen.queryByText('Guest list is now closed')).toBeNull();
  });

  it('ended: closed line, names stay', () => {
    vi.setSystemTime(new Date('2026-12-27T02:01:00Z'));
    mount();
    expectClosed();
    expect(screen.getByText('Aisha')).toBeTruthy();
  });

  it('ends while open: the form goes on the next tick', () => {
    vi.setSystemTime(new Date('2026-12-27T01:59:30Z'));
    mount();
    fireEvent.change(screen.getByPlaceholderText('Enter your first name'), { target: { value: 'Sam' } });
    act(() => { vi.advanceTimersByTime(60_000); });
    expectClosed();
  });

  it('no end time: open for 6 hours from the start, then closed', () => {
    vi.setSystemTime(new Date('2026-12-27T01:59:00Z'));
    mount({ eventEndIso: null });
    expect(formShown()).toBe(true);
    cleanup();
    vi.setSystemTime(new Date('2026-12-27T02:01:00Z'));
    mount({ eventEndIso: null });
    expectClosed();
  });

  it('summer night: the end is read in the event\'s time zone', () => {
    vi.setSystemTime(new Date('2026-07-04T01:01:00Z'));
    mount({ eventStartIso: asWallClock('2026-07-03T20:00:00'), eventEndIso: asWallClock('2026-07-04T02:00:00') });
    expectClosed();
  });

  it('cancelled: closed line, and no "Be the first" on an empty list', () => {
    h.names = [];
    mount({ cancelled: true });
    expectClosed();
    expect(screen.queryByText(/Be the first on the list/)).toBeNull();
  });
});

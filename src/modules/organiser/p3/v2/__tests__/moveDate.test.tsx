// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? true : t[k as string]) }) };
});
import { WhenSheet } from '../WhenSheet';
import { isPeopleRefusal } from '../MoveDateSheet';

afterEach(cleanup);

describe('move a date', () => {
  it('one-off with people: the shared runner line is read as the people refusal', () => {
    expect(isPeopleRefusal('Some people are on this date. Open the date and confirm the move to go ahead.')).toBe(true);
    expect(isPeopleRefusal('date_has_people: 3 guest-list, 4 going, 2 tickets')).toBe(true);
    expect(isPeopleRefusal('network')).toBe(false);
  });
});

const oneOffDate = { id: 'a', occurrence_date: '2026-12-18', lifecycle_status: 'scheduled', version: 3 };

describe('one-off date change with people', () => {
  it('shows the confirm step instead of an error, then resends with acknowledge_people', async () => {
    const onSave = vi.fn()
      .mockResolvedValueOnce({ ok: false, error: 'Some people are on this date. Open the date and confirm the move to go ahead.' })
      .mockResolvedValueOnce({ ok: true, error: null });
    const onClose = vi.fn();
    render(<QueryClientProvider client={new QueryClient()}><WhenSheet date={oneOffDate as never} oneOff today="2026-12-01" onSave={onSave} onClose={onClose} /></QueryClientProvider>);
    fireEvent.change(document.getElementById('w-date') as HTMLInputElement, { target: { value: '2027-01-15' } });
    fireEvent.click(screen.getByText(/save date|save the date|^save$/i));
    await waitFor(() => screen.getByTestId('md-people'));
    expect(screen.queryByTestId('when-problem')).toBeNull();
    expect(onSave.mock.calls[0][0][0].command).toEqual({ kind: 'occurrence.move_date', payload: { to_date: '2027-01-15' } });
    fireEvent.click(screen.getByTestId('md-anyway'));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onSave.mock.calls[1][0][0].command).toEqual({ kind: 'occurrence.move_date', payload: { to_date: '2027-01-15', acknowledge_people: true } });
  });
});
